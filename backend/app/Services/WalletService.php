<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\Voucher;
use App\Models\WalletTopup;
use App\Models\WalletTransaction;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class WalletService
{
    private const VALID_STATUSES = ['pending', 'paid', 'expired', 'cancelled', 'failed'];

    /**
     * Charge the claim fee for a voucher. Must run inside the transaction that creates the
     * voucher, so an insufficient balance rolls the whole claim back.
     */
    public function chargeVoucherClaim(Voucher $voucher, int $fee): void
    {
        if ($fee <= 0) {
            return;
        }

        /** @var User $user */
        $user = User::query()->whereKey($voucher->user_id)->lockForUpdate()->firstOrFail();

        if ((int) $user->wallet_balance < $fee) {
            throw ValidationException::withMessages([
                'wallet' => [sprintf(
                    'Saldo tidak cukup. Klaim voucher membutuhkan Rp%s, saldo Anda Rp%s. Silakan top-up terlebih dahulu.',
                    number_format($fee, 0, ',', '.'),
                    number_format((int) $user->wallet_balance, 0, ',', '.')
                )],
            ]);
        }

        $this->recordVoucherMovement($user, $voucher, 'debit', -$fee, "Klaim voucher {$voucher->voucher_code}");
    }

    /**
     * Return the claim fee of a voucher once. Returns the refunded amount, or 0 when the
     * voucher was never charged or has already been refunded.
     */
    public function refundVoucherClaim(Voucher $voucher): int
    {
        return DB::transaction(function () use ($voucher): int {
            /** @var User $user */
            $user = User::query()->whereKey($voucher->user_id)->lockForUpdate()->firstOrFail();

            $movements = WalletTransaction::query()
                ->where('reference_type', 'voucher')
                ->where('reference_id', $voucher->id)
                ->get();
            $charge = $movements->firstWhere('type', 'debit');

            if (! $charge || $movements->contains('type', 'refund')) {
                return 0;
            }

            $amount = abs($charge->amount);
            $this->recordVoucherMovement($user, $voucher, 'refund', $amount, "Refund voucher {$voucher->voucher_code} ditolak mitra");

            return $amount;
        });
    }

    private function recordVoucherMovement(User $lockedUser, Voucher $voucher, string $type, int $amount, string $description): void
    {
        $before = (int) $lockedUser->wallet_balance;
        $lockedUser->wallet_balance = $before + $amount;
        $lockedUser->save();

        WalletTransaction::create([
            'user_id' => $lockedUser->id,
            'type' => $type,
            'amount' => $amount,
            'balance_before' => $before,
            'balance_after' => $before + $amount,
            'description' => $description,
            'reference_type' => 'voucher',
            'reference_id' => $voucher->id,
        ]);
    }

    /**
     * Atomically apply a FluxPay transaction state update and credit wallet balance once on paid.
     *
     * @param  array<string, mixed>  $txData
     */
    public function applyGatewayTransactionUpdate(WalletTopup $topup, array $txData, string $source = 'webhook'): WalletTopup
    {
        return DB::transaction(function () use ($topup, $txData, $source): WalletTopup {
            /** @var WalletTopup $lockedTopup */
            $lockedTopup = WalletTopup::query()
                ->whereKey($topup->id)
                ->lockForUpdate()
                ->firstOrFail();

            $incomingStatus = strtolower((string) ($txData['status'] ?? $lockedTopup->status));
            if (! in_array($incomingStatus, self::VALID_STATUSES, true)) {
                throw new RuntimeException('Invalid payment status from gateway.');
            }

            if (isset($txData['amount']) && (int) $txData['amount'] !== $lockedTopup->amount) {
                Log::critical('FluxPay amount mismatch detected', [
                    'topup_id' => $lockedTopup->id,
                    'reference_id' => $lockedTopup->reference_id,
                    'expected_amount' => $lockedTopup->amount,
                    'received_amount' => (int) $txData['amount'],
                    'source' => $source,
                ]);
                throw new RuntimeException('Transaction amount mismatch.');
            }

            $previousStatus = $lockedTopup->status;

            $lockedTopup->fluxpay_transaction_id = $lockedTopup->fluxpay_transaction_id
                ?? (isset($txData['id']) ? (string) $txData['id'] : null);
            $lockedTopup->fee = isset($txData['fee']) ? (int) $txData['fee'] : $lockedTopup->fee;
            $lockedTopup->total_payment = isset($txData['total_payment']) ? (int) $txData['total_payment'] : $lockedTopup->total_payment;
            $lockedTopup->net_amount = isset($txData['net_amount']) ? (int) $txData['net_amount'] : $lockedTopup->net_amount;

            if (isset($txData['payment']) && is_array($txData['payment'])) {
                $lockedTopup->payment_payload = $txData['payment'];
            }
            if (! empty($txData['checkout_url'])) {
                $lockedTopup->checkout_url = (string) $txData['checkout_url'];
            } elseif (! empty($txData['payment']['checkout_url'])) {
                $lockedTopup->checkout_url = (string) $txData['payment']['checkout_url'];
            }
            if (! empty($txData['expires_at'])) {
                $lockedTopup->expires_at = Carbon::parse((string) $txData['expires_at']);
            }

            // Never double-credit an already paid top-up
            if ($previousStatus === 'paid') {
                $lockedTopup->save();

                return $lockedTopup->fresh();
            }

            if ($incomingStatus === 'paid') {
                /** @var User $user */
                $user = User::query()
                    ->whereKey($lockedTopup->user_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $balanceBefore = (int) $user->wallet_balance;
                $balanceAfter = $balanceBefore + (int) $lockedTopup->amount;

                $user->wallet_balance = $balanceAfter;
                $user->save();

                $lockedTopup->status = 'paid';
                $lockedTopup->paid_at = ! empty($txData['paid_at'])
                    ? Carbon::parse((string) $txData['paid_at'])
                    : now();
                $lockedTopup->save();

                WalletTransaction::create([
                    'user_id' => $user->id,
                    'type' => 'topup',
                    'amount' => $lockedTopup->amount,
                    'balance_before' => $balanceBefore,
                    'balance_after' => $balanceAfter,
                    'description' => sprintf(
                        'Top-up saldo via %s (%s)',
                        strtoupper($lockedTopup->method_type),
                        $lockedTopup->reference_id
                    ),
                    'reference_type' => 'wallet_topup',
                    'reference_id' => $lockedTopup->id,
                    'metadata' => [
                        'reference_id' => $lockedTopup->reference_id,
                        'fluxpay_transaction_id' => $lockedTopup->fluxpay_transaction_id,
                        'method_type' => $lockedTopup->method_type,
                        'method_code' => $lockedTopup->method_code,
                        'fee' => $lockedTopup->fee,
                        'source' => $source,
                    ],
                ]);

                AppNotification::create([
                    'user_id' => $user->id,
                    'type' => 'wallet_topup_paid',
                    'title' => 'Top-up Saldo Berhasil',
                    'body' => sprintf(
                        'Saldo sebesar Rp %s telah ditambahkan ke akun Gratoz Anda.',
                        number_format($lockedTopup->amount, 0, ',', '.')
                    ),
                    'data' => [
                        'topup_id' => $lockedTopup->id,
                        'reference_id' => $lockedTopup->reference_id,
                        'amount' => $lockedTopup->amount,
                        'wallet_balance' => $balanceAfter,
                    ],
                ]);

                AuditLog::create([
                    'actor_id' => $user->id,
                    'entity_type' => 'wallet_topup',
                    'entity_id' => $lockedTopup->id,
                    'action' => 'topup_paid',
                    'from_status' => $previousStatus,
                    'to_status' => 'paid',
                    'metadata' => [
                        'source' => $source,
                        'amount' => $lockedTopup->amount,
                        'balance_before' => $balanceBefore,
                        'balance_after' => $balanceAfter,
                    ],
                ]);

                return $lockedTopup->fresh();
            }

            if ($previousStatus === 'pending' && $incomingStatus !== 'pending') {
                $lockedTopup->status = $incomingStatus;
                if ($incomingStatus === 'cancelled' && $lockedTopup->cancelled_at === null) {
                    $lockedTopup->cancelled_at = now();
                }
                $lockedTopup->save();

                AuditLog::create([
                    'actor_id' => $lockedTopup->user_id,
                    'entity_type' => 'wallet_topup',
                    'entity_id' => $lockedTopup->id,
                    'action' => 'topup_'.$incomingStatus,
                    'from_status' => $previousStatus,
                    'to_status' => $incomingStatus,
                    'metadata' => ['source' => $source],
                ]);

                return $lockedTopup->fresh();
            }

            $lockedTopup->save();

            return $lockedTopup->fresh();
        });
    }
}
