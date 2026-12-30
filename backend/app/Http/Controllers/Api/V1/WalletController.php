<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\FluxPayGatewayException;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\WalletTopup;
use App\Services\FluxPayService;
use App\Services\PlayIntegrityService;
use App\Services\WalletService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class WalletController extends Controller
{
    public function __construct(
        private readonly FluxPayService $fluxPay,
        private readonly WalletService $walletService,
        private readonly PlayIntegrityService $playIntegrity,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $topups = $user->walletTopups()
            ->latest('id')
            ->limit(20)
            ->get();

        // Sync pending transactions (crucial for Sandbox where FluxPay does not send webhooks)
        $syncedCount = 0;
        foreach ($topups as $idx => $item) {
            $isDueForSync = $item->status === 'pending'
                && (
                    ($item->expires_at !== null && $item->expires_at->isPast())
                    || ($syncedCount === 0 && $item->updated_at !== null && $item->updated_at->lte(now()->subSeconds(10)))
                );

            if ($isDueForSync && $syncedCount < 3) {
                $topups[$idx] = $this->syncPendingTopup($item);
                $syncedCount++;
            }
        }

        $freshUser = $user->fresh() ?? $user;

        $transactions = $freshUser->walletTransactions()
            ->latest('id')
            ->limit(25)
            ->get();

        return response()->json([
            'wallet_balance' => (int) $freshUser->wallet_balance,
            'min_topup' => max(1000, (int) config('services.fluxpay.min_topup', 2000)),
            'max_topup' => (int) config('services.fluxpay.max_topup', 10000000),
            'qris_only_below' => max(2000, (int) config('services.fluxpay.qris_only_below', 10000)),
            'order_window_hours' => max(1, (int) config('services.fluxpay.order_window_hours', 24)),
            'fluxpay_configured' => $this->fluxPay->isConfigured(),
            'fluxpay_env' => $this->fluxPay->environment(),
            'fluxpay_key_mismatch' => $this->fluxPay->hasEnvironmentKeyMismatch(),
            'transactions' => $transactions,
            'topups' => $topups->values(),
        ]);
    }

    public function paymentMethods(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['nullable', Rule::in(FluxPayService::ALLOWED_TYPES)],
        ]);

        if (! $this->fluxPay->isConfigured()) {
            return response()->json([
                'message' => 'Payment gateway belum dikonfigurasi.',
            ], 503);
        }

        try {
            $data = $this->fluxPay->getPaymentMethods($validated['type'] ?? null);
            $data['rules'] = [
                'min_topup' => max(1000, (int) config('services.fluxpay.min_topup', 2000)),
                'max_topup' => (int) config('services.fluxpay.max_topup', 10000000),
                'qris_only_below' => max(2000, (int) config('services.fluxpay.qris_only_below', 10000)),
                'order_window_hours' => max(1, (int) config('services.fluxpay.order_window_hours', 24)),
                'charge_ttl_minutes' => 30,
                'fluxpay_env' => $this->fluxPay->environment(),
            ];

            return response()->json($data);
        } catch (Throwable $e) {
            return response()->json([
                'message' => 'Gagal memuat metode pembayaran dari gateway.',
            ], 502);
        }
    }

    public function storeTopup(Request $request): JsonResponse
    {
        if ($this->playIntegrity->isEnabled() && ($request->input('client_platform') === 'android' || $request->filled('play_integrity_token'))) {
            $this->playIntegrity->verify(
                $request->input('play_integrity_token'),
                $request->input('play_integrity_nonce'),
                $request->ip(),
                true
            );
        }

        $user = $request->user();

        if ($user->account_status !== 'active') {
            return response()->json([
                'message' => 'Akun Anda tidak aktif dan tidak dapat melakukan top-up.',
            ], 403);
        }

        if (! $this->fluxPay->isConfigured()) {
            return response()->json([
                'message' => 'Payment gateway belum dikonfigurasi.',
            ], 503);
        }

        $minTopup = max(1000, (int) config('services.fluxpay.min_topup', 2000));
        $maxTopup = (int) config('services.fluxpay.max_topup', 10000000);
        $qrisOnlyBelow = max(2000, (int) config('services.fluxpay.qris_only_below', 10000));
        $orderWindowHours = max(1, (int) config('services.fluxpay.order_window_hours', 24));

        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:'.$minTopup, 'max:'.$maxTopup],
            'method_type' => ['nullable', Rule::in(FluxPayService::ALLOWED_METHOD_TYPES)],
            'method_code' => ['nullable', 'string', 'alpha_dash:ascii', 'max:32'],
            'customer_phone' => ['nullable', 'string', 'regex:/^\+?[0-9]{8,15}$/'],
            'return_url' => ['nullable', 'url:http,https', 'max:255'],
        ]);

        $amount = (int) $validated['amount'];
        $rawMethodType = $validated['method_type'] ?? null;

        // Rule: nominal < Rp 10.000 ONLY allows QRIS (auto-direct to QRIS when omitted)
        if ($amount < $qrisOnlyBelow) {
            if ($rawMethodType !== null && $rawMethodType !== 'qris') {
                throw ValidationException::withMessages([
                    'method_type' => [
                        sprintf(
                            'Untuk nominal di bawah Rp %s, hanya metode pembayaran QRIS yang tersedia.',
                            number_format($qrisOnlyBelow, 0, ',', '.')
                        ),
                    ],
                ]);
            }
            $methodType = 'qris';
            $methodCode = 'QRIS';
        } else {
            if ($rawMethodType === null) {
                throw ValidationException::withMessages([
                    'method_type' => ['Silakan pilih metode pembayaran terlebih dahulu.'],
                ]);
            }
            $methodType = $rawMethodType;
            $methodCode = isset($validated['method_code'])
                ? strtoupper(trim((string) $validated['method_code']))
                : ($methodType === 'qris' ? 'QRIS' : null);

            if (in_array($methodType, ['va', 'ewallet', 'retail'], true) && empty($methodCode)) {
                throw ValidationException::withMessages([
                    'method_code' => ['Kode bank, e-wallet, atau gerai retail wajib dipilih.'],
                ]);
            }
        }

        if ($methodType === 'ewallet' && empty($validated['customer_phone']) && empty($user->phone)) {
            throw ValidationException::withMessages([
                'customer_phone' => ['Nomor HP terdaftar e-wallet wajib diisi.'],
            ]);
        }

        $this->assertMethodAmountBounds($amount, $methodType, $methodCode);

        // Prevent open-redirect abuse via return_url by pinning to configured frontend origin
        $returnUrl = $this->resolveSafeReturnUrl($validated['return_url'] ?? null);

        $referenceId = 'TOPUP-'.strtoupper((string) Str::ulid());
        $idempotencyKey = (string) Str::uuid7();

        $payload = $this->buildChargePayload(
            user: $user,
            referenceId: $referenceId,
            amount: $amount,
            methodType: $methodType,
            methodCode: $methodCode,
            customerPhone: $validated['customer_phone'] ?? null,
            returnUrl: $returnUrl,
        );

        try {
            $gatewayData = $this->fluxPay->createCharge($methodType, $payload, $idempotencyKey);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage() ?: 'Gagal membuat transaksi pembayaran.',
            ], 422);
        }

        $topup = WalletTopup::create([
            'user_id' => $user->id,
            'reference_id' => $referenceId,
            'fluxpay_transaction_id' => isset($gatewayData['id']) ? (string) $gatewayData['id'] : null,
            'idempotency_key' => $idempotencyKey,
            'method_type' => $methodType,
            'method_code' => $methodCode,
            'amount' => $amount,
            'fee' => (int) ($gatewayData['fee'] ?? 0),
            'total_payment' => (int) ($gatewayData['total_payment'] ?? $amount),
            'net_amount' => (int) ($gatewayData['net_amount'] ?? $amount),
            'status' => strtolower((string) ($gatewayData['status'] ?? 'pending')),
            'attempt_count' => 1,
            'payment_payload' => is_array($gatewayData['payment'] ?? null) ? $gatewayData['payment'] : null,
            'checkout_url' => $gatewayData['checkout_url'] ?? ($gatewayData['payment']['checkout_url'] ?? null),
            'expires_at' => ! empty($gatewayData['expires_at'])
                ? Carbon::parse((string) $gatewayData['expires_at'])
                : now()->addMinutes(30),
            'order_expires_at' => now()->addHours($orderWindowHours),
            'ip_address' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 512, ''),
        ]);

        AuditLog::create([
            'actor_id' => $user->id,
            'entity_type' => 'wallet_topup',
            'entity_id' => $topup->id,
            'action' => 'topup_created',
            'from_status' => null,
            'to_status' => $topup->status,
            'metadata' => [
                'reference_id' => $referenceId,
                'method_type' => $methodType,
                'method_code' => $methodCode,
                'amount' => $amount,
                'fluxpay_env' => $this->fluxPay->environment(),
            ],
        ]);

        return response()->json([
            'topup' => $topup->fresh(),
            'wallet_balance' => (int) $user->wallet_balance,
        ], 201);
    }

    public function showTopup(Request $request, WalletTopup $walletTopup): JsonResponse
    {
        abort_unless($walletTopup->user_id === $request->user()->id, 403, 'Forbidden');

        // Respect FluxPay 10s poll throttle or past-expiry sync
        if (
            $walletTopup->status === 'pending'
            && (
                ($walletTopup->expires_at !== null && $walletTopup->expires_at->isPast())
                || ($walletTopup->updated_at !== null && $walletTopup->updated_at->lte(now()->subSeconds(10)))
            )
        ) {
            $walletTopup = $this->syncPendingTopup($walletTopup);
        }

        $user = $request->user()->fresh() ?? $request->user();

        return response()->json([
            'topup' => $walletTopup,
            'wallet_balance' => (int) $user->wallet_balance,
        ]);
    }

    public function retryTopup(Request $request, WalletTopup $walletTopup): JsonResponse
    {
        abort_unless($walletTopup->user_id === $request->user()->id, 403, 'Forbidden');

        $user = $request->user();

        if ($user->account_status !== 'active') {
            return response()->json([
                'message' => 'Akun Anda tidak aktif dan tidak dapat melanjutkan top-up.',
            ], 403);
        }

        if (! $this->fluxPay->isConfigured()) {
            return response()->json([
                'message' => 'Payment gateway belum dikonfigurasi.',
            ], 503);
        }

        $lock = Cache::lock('wallet_topup_retry:'.$walletTopup->id, 15);
        if (! $lock->get()) {
            return response()->json([
                'message' => 'Permintaan pembaruan kode pembayaran sedang diproses, coba beberapa detik lagi.',
            ], 429);
        }

        try {
            $walletTopup = $walletTopup->fresh();

            if ($walletTopup->status === 'paid') {
                return response()->json([
                    'topup' => $walletTopup,
                    'wallet_balance' => (int) ($user->fresh()?->wallet_balance ?? $user->wallet_balance),
                    'renewed' => false,
                    'message' => 'Pembayaran Anda sudah berhasil dan saldo telah masuk.',
                ]);
            }

            if ($walletTopup->status === 'cancelled') {
                return response()->json([
                    'message' => 'Transaksi yang sudah dibatalkan tidak dapat diperbarui. Silakan buat top-up baru.',
                ], 422);
            }

            $orderDeadline = $walletTopup->orderWindowExpiresAt();
            if ($orderDeadline !== null && $orderDeadline->isPast()) {
                if ($walletTopup->status === 'pending') {
                    $walletTopup = $this->walletService->applyGatewayTransactionUpdate($walletTopup, [
                        'status' => 'expired',
                    ], 'order_window_expired');
                }

                return response()->json([
                    'message' => 'Batas waktu pesanan 24 jam telah berakhir. Silakan buat transaksi top-up baru.',
                ], 422);
            }

            // Always sync existing gateway charge first (covers late settlement OR confirms 30-min expiry)
            if ($walletTopup->status === 'pending' && ! empty($walletTopup->fluxpay_transaction_id)) {
                $walletTopup = $this->syncPendingTopup($walletTopup, forceGatewayPoll: true);
            }

            if ($walletTopup->status === 'paid') {
                return response()->json([
                    'topup' => $walletTopup,
                    'wallet_balance' => (int) ($user->fresh()?->wallet_balance ?? $user->wallet_balance),
                    'renewed' => false,
                    'message' => 'Pembayaran Anda ternyata sudah lunas! Saldo sudah ditambahkan.',
                ]);
            }

            if (
                $walletTopup->status === 'pending'
                && $walletTopup->expires_at !== null
                && $walletTopup->expires_at->gt(now()->addSeconds(15))
            ) {
                return response()->json([
                    'topup' => $walletTopup,
                    'wallet_balance' => (int) ($user->fresh()?->wallet_balance ?? $user->wallet_balance),
                    'renewed' => false,
                    'message' => 'Tagihan pembayaran masih aktif dan siap dibayar.',
                ]);
            }

            // Within 24h order window & gateway charge expired/failed -> issue new charge with SAME reference_id & amount
            $methodType = $walletTopup->method_type;
            $methodCode = $walletTopup->method_code;
            $qrisOnlyBelow = max(2000, (int) config('services.fluxpay.qris_only_below', 10000));
            if ($walletTopup->amount < $qrisOnlyBelow) {
                $methodType = 'qris';
                $methodCode = 'QRIS';
            }

            $idempotencyKey = (string) Str::uuid7();
            $returnUrl = $this->resolveSafeReturnUrl($request->input('return_url'));
            $customerPhone = is_array($walletTopup->payment_payload)
                ? ($walletTopup->payment_payload['phone'] ?? null)
                : null;

            $payload = $this->buildChargePayload(
                user: $user,
                referenceId: $walletTopup->reference_id,
                amount: (int) $walletTopup->amount,
                methodType: $methodType,
                methodCode: $methodCode,
                customerPhone: is_string($customerPhone) ? $customerPhone : null,
                returnUrl: $returnUrl,
            );

            try {
                $gatewayData = $this->fluxPay->createCharge($methodType, $payload, $idempotencyKey);
            } catch (FluxPayGatewayException $e) {
                if ($e->gatewayCode === 'duplicate_reference_id' && ! empty($walletTopup->fluxpay_transaction_id)) {
                    $synced = $this->syncPendingTopup($walletTopup, forceGatewayPoll: true);
                    if ($synced->status === 'paid' || $synced->status === 'pending') {
                        return response()->json([
                            'topup' => $synced,
                            'wallet_balance' => (int) ($user->fresh()?->wallet_balance ?? $user->wallet_balance),
                            'renewed' => false,
                            'message' => $synced->status === 'paid'
                                ? 'Pembayaran sudah berhasil dikonfirmasi.'
                                : 'Tagihan sebelumnya masih aktif di gateway, silakan selesaikan pembayaran.',
                        ]);
                    }
                }

                return response()->json([
                    'message' => $e->getMessage() ?: 'Gagal memperbarui kode pembayaran di gateway.',
                ], 422);
            } catch (Throwable $e) {
                return response()->json([
                    'message' => $e->getMessage() ?: 'Gagal memperbarui kode pembayaran di gateway.',
                ], 422);
            }

            $renewedTopup = $this->walletService->renewTopupCharge($walletTopup, $gatewayData, $idempotencyKey);

            return response()->json([
                'topup' => $renewedTopup,
                'wallet_balance' => (int) ($user->fresh()?->wallet_balance ?? $user->wallet_balance),
                'renewed' => true,
                'message' => 'Kode pembayaran baru berhasil dibuat dengan ID pesanan & nominal yang sama.',
            ]);
        } finally {
            $lock->release();
        }
    }

    public function receipt(Request $request, WalletTopup $walletTopup): JsonResponse
    {
        abort_unless($walletTopup->user_id === $request->user()->id, 403, 'Forbidden');

        if (
            $walletTopup->status === 'pending'
            && $walletTopup->updated_at !== null
            && $walletTopup->updated_at->lte(now()->subSeconds(10))
        ) {
            $walletTopup = $this->syncPendingTopup($walletTopup);
        }

        $user = $request->user()->fresh() ?? $request->user();

        return response()->json([
            'receipt' => $walletTopup->toReceiptArray($user, $this->fluxPay->environment()),
            'topup' => $walletTopup,
        ]);
    }

    public function cancelTopup(Request $request, WalletTopup $walletTopup): JsonResponse
    {
        abort_unless($walletTopup->user_id === $request->user()->id, 403, 'Forbidden');

        if ($walletTopup->status !== 'pending') {
            return response()->json([
                'message' => 'Hanya transaksi berstatus pending yang dapat dibatalkan.',
            ], 422);
        }

        if (! empty($walletTopup->fluxpay_transaction_id) && $this->fluxPay->isConfigured()) {
            try {
                $this->fluxPay->cancelTransaction($walletTopup->fluxpay_transaction_id);
            } catch (Throwable $e) {
                return response()->json([
                    'message' => $e->getMessage() ?: 'Gagal membatalkan transaksi di gateway.',
                ], 422);
            }
        }

        $updated = $this->walletService->applyGatewayTransactionUpdate($walletTopup, [
            'status' => 'cancelled',
        ], 'user_cancel');

        return response()->json([
            'topup' => $updated,
            'wallet_balance' => (int) $request->user()->wallet_balance,
        ]);
    }

    private function syncPendingTopup(WalletTopup $walletTopup, bool $forceGatewayPoll = false): WalletTopup
    {
        $gatewayChecked = false;
        if (! empty($walletTopup->fluxpay_transaction_id) && $this->fluxPay->isConfigured()) {
            $eligible = $forceGatewayPoll
                || ($walletTopup->expires_at !== null && $walletTopup->expires_at->isPast())
                || ($walletTopup->updated_at === null || $walletTopup->updated_at->lte(now()->subSeconds(10)));

            if ($eligible) {
                try {
                    $txData = $this->fluxPay->getTransaction($walletTopup->fluxpay_transaction_id);
                    $walletTopup = $this->walletService->applyGatewayTransactionUpdate($walletTopup, $txData, 'poll');
                    $gatewayChecked = true;
                } catch (Throwable) {
                    $gatewayChecked = false;
                }
            }
        }

        if (
            $walletTopup->status === 'pending'
            && $walletTopup->expires_at !== null
            && $walletTopup->expires_at->lte(now()->subSeconds($gatewayChecked ? 2 : 10))
        ) {
            return $this->walletService->applyGatewayTransactionUpdate($walletTopup, [
                'status' => 'expired',
            ], 'charge_ttl_elapsed');
        }

        return $walletTopup;
    }

    private function assertMethodAmountBounds(int $amount, string $methodType, ?string $methodCode): void
    {
        $env = $this->fluxPay->environment();
        $cached = Cache::get(sprintf('fluxpay:payment-methods:%s:all', $env));
        $matchedMethod = null;

        if (is_array($cached) && is_array($cached['methods'] ?? null)) {
            $normalized = $this->fluxPay->normalizeMethods($cached['methods']);
            foreach ($normalized as $m) {
                if (
                    strtolower((string) ($m['type'] ?? '')) === strtolower($methodType)
                    && (
                        $methodType === 'qris'
                        || strtoupper((string) ($m['code'] ?? '')) === strtoupper((string) $methodCode)
                    )
                ) {
                    $matchedMethod = $m;
                    break;
                }
            }
        }

        $rules = $matchedMethod ?? $this->fluxPay->documentedMethodRules($methodType, $methodCode);
        $minAmount = (int) ($rules['min_amount'] ?? 2000);
        $maxAmount = (int) ($rules['max_amount'] ?? 10000000);

        if ($amount < $minAmount) {
            throw ValidationException::withMessages([
                'amount' => [
                    sprintf(
                        'Minimal top-up untuk metode %s adalah Rp %s.',
                        strtoupper($methodCode ?: $methodType),
                        number_format($minAmount, 0, ',', '.')
                    ),
                ],
            ]);
        }

        if ($amount > $maxAmount) {
            throw ValidationException::withMessages([
                'amount' => [
                    sprintf(
                        'Maksimal top-up untuk metode %s adalah Rp %s.',
                        strtoupper($methodCode ?: $methodType),
                        number_format($maxAmount, 0, ',', '.')
                    ),
                ],
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildChargePayload(
        User $user,
        string $referenceId,
        int $amount,
        string $methodType,
        ?string $methodCode,
        ?string $customerPhone,
        ?string $returnUrl,
    ): array {
        $customer = array_filter([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $customerPhone ?: $user->phone,
        ], fn ($value) => ! empty($value));

        $payload = [
            'reference_id' => $referenceId,
            'amount' => $amount,
            'description' => sprintf('Top-up Saldo Gratoz #%s', $referenceId),
            'customer' => $customer,
            'metadata' => [
                'user_id' => (string) $user->id,
                'user_uid' => (string) $user->uid,
                'purpose' => 'wallet_topup',
                'env' => $this->fluxPay->environment(),
            ],
        ];

        if ($methodType === 'va') {
            $payload['bank'] = strtolower((string) $methodCode);
        } elseif ($methodType === 'ewallet') {
            $payload['provider'] = strtolower((string) $methodCode);
        } elseif ($methodType === 'retail') {
            $payload['retailer'] = strtolower((string) $methodCode);
        } elseif ($methodType === 'payment_link') {
            if ($returnUrl !== null) {
                $payload['return_url'] = $returnUrl;
            }
            if ($methodCode !== null) {
                $payload['methods'] = [strtolower($methodCode)];
            }
        }

        return $payload;
    }

    private function resolveSafeReturnUrl(?string $candidate): ?string
    {
        $frontendUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', '')), '/');
        if ($candidate === null || $candidate === '') {
            return $frontendUrl !== '' ? $frontendUrl : null;
        }

        if ($frontendUrl === '') {
            return null;
        }

        $candidateHost = parse_url($candidate, PHP_URL_HOST);
        $allowedHost = parse_url($frontendUrl, PHP_URL_HOST);

        if (! empty($candidateHost) && ! empty($allowedHost) && strcasecmp($candidateHost, $allowedHost) === 0) {
            return $candidate;
        }

        return $frontendUrl;
    }
}
