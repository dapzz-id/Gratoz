<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\WalletTopup;
use App\Services\FluxPayService;
use App\Services\PlayIntegrityService;
use App\Services\WalletService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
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

        $transactions = $user->walletTransactions()
            ->latest('id')
            ->limit(25)
            ->get();

        $topups = $user->walletTopups()
            ->latest('id')
            ->limit(15)
            ->get();

        return response()->json([
            'wallet_balance' => (int) $user->wallet_balance,
            'min_topup' => (int) config('services.fluxpay.min_topup', 10000),
            'max_topup' => (int) config('services.fluxpay.max_topup', 10000000),
            'fluxpay_configured' => $this->fluxPay->isConfigured(),
            'transactions' => $transactions,
            'topups' => $topups,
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

        $minTopup = (int) config('services.fluxpay.min_topup', 10000);
        $maxTopup = (int) config('services.fluxpay.max_topup', 10000000);

        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:'.$minTopup, 'max:'.$maxTopup],
            'method_type' => ['required', Rule::in(FluxPayService::ALLOWED_METHOD_TYPES)],
            'method_code' => [
                Rule::requiredIf(fn () => in_array($request->input('method_type'), ['va', 'ewallet', 'retail'], true)),
                'nullable',
                'string',
                'alpha_dash:ascii',
                'max:32',
            ],
            'customer_phone' => [
                Rule::requiredIf(fn () => $request->input('method_type') === 'ewallet' && empty($user->phone)),
                'nullable',
                'string',
                'regex:/^\+?[0-9]{8,15}$/',
            ],
            'return_url' => ['nullable', 'url:http,https', 'max:255'],
        ]);

        // Prevent open-redirect abuse via return_url by pinning to configured frontend origin
        $returnUrl = $this->resolveSafeReturnUrl($validated['return_url'] ?? null);

        $referenceId = 'TOPUP-'.strtoupper((string) Str::ulid());
        $idempotencyKey = (string) Str::uuid7();
        $methodType = $validated['method_type'];
        $methodCode = isset($validated['method_code']) ? strtoupper(trim((string) $validated['method_code'])) : null;
        $amount = (int) $validated['amount'];

        $customer = array_filter([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $validated['customer_phone'] ?? $user->phone,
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
            ],
        ];

        if ($methodType === 'va') {
            $payload['bank'] = $methodCode;
        } elseif ($methodType === 'ewallet') {
            $payload['provider'] = $methodCode;
        } elseif ($methodType === 'retail') {
            $payload['retailer'] = $methodCode;
        } elseif ($methodType === 'payment_link') {
            if ($returnUrl !== null) {
                $payload['return_url'] = $returnUrl;
            }
            if ($methodCode !== null) {
                $payload['methods'] = [strtolower($methodCode)];
            }
        }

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
            'payment_payload' => is_array($gatewayData['payment'] ?? null) ? $gatewayData['payment'] : null,
            'checkout_url' => $gatewayData['checkout_url'] ?? ($gatewayData['payment']['checkout_url'] ?? null),
            'expires_at' => ! empty($gatewayData['expires_at']) ? Carbon::parse((string) $gatewayData['expires_at']) : now()->addMinutes(30),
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
            ],
        ]);

        return response()->json([
            'topup' => $topup,
            'wallet_balance' => (int) $user->wallet_balance,
        ], 201);
    }

    public function showTopup(Request $request, WalletTopup $walletTopup): JsonResponse
    {
        abort_unless($walletTopup->user_id === $request->user()->id, 403, 'Forbidden');

        // Respect FluxPay 10s poll throttle when syncing pending transactions
        if (
            $walletTopup->status === 'pending'
            && ! empty($walletTopup->fluxpay_transaction_id)
            && $this->fluxPay->isConfigured()
            && $walletTopup->updated_at->lte(now()->subSeconds(10))
        ) {
            try {
                $txData = $this->fluxPay->getTransaction($walletTopup->fluxpay_transaction_id);
                $walletTopup = $this->walletService->applyGatewayTransactionUpdate($walletTopup, $txData, 'poll');
            } catch (Throwable) {
                // Return last known DB state on transient gateway read errors
            }
        }

        $user = $request->user()->fresh();

        return response()->json([
            'topup' => $walletTopup,
            'wallet_balance' => (int) $user->wallet_balance,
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
