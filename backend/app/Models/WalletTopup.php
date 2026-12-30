<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WalletTopup extends Model
{
    use HasUuidV7;

    protected $fillable = [
        'user_id',
        'reference_id',
        'fluxpay_transaction_id',
        'idempotency_key',
        'method_type',
        'method_code',
        'amount',
        'fee',
        'total_payment',
        'net_amount',
        'status',
        'attempt_count',
        'payment_payload',
        'checkout_url',
        'expires_at',
        'order_expires_at',
        'last_renewed_at',
        'paid_at',
        'cancelled_at',
        'ip_address',
        'user_agent',
    ];

    protected $hidden = [
        'idempotency_key',
        'ip_address',
        'user_agent',
    ];

    protected $appends = [
        'can_retry',
        'is_within_order_window',
        'receipt_number',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'fee' => 'integer',
            'total_payment' => 'integer',
            'net_amount' => 'integer',
            'attempt_count' => 'integer',
            'payment_payload' => 'array',
            'expires_at' => 'datetime',
            'order_expires_at' => 'datetime',
            'last_renewed_at' => 'datetime',
            'paid_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function orderWindowExpiresAt(): ?Carbon
    {
        if ($this->order_expires_at !== null) {
            return $this->order_expires_at;
        }

        if ($this->created_at === null) {
            return null;
        }

        $hours = max(1, (int) config('services.fluxpay.order_window_hours', 24));

        return $this->created_at->copy()->addHours($hours);
    }

    public function getIsWithinOrderWindowAttribute(): bool
    {
        $deadline = $this->orderWindowExpiresAt();

        return $deadline !== null && $deadline->isFuture();
    }

    public function getCanRetryAttribute(): bool
    {
        if (! $this->is_within_order_window) {
            return false;
        }

        if (in_array($this->status, ['expired', 'failed'], true)) {
            return true;
        }

        return $this->status === 'pending'
            && $this->expires_at !== null
            && $this->expires_at->isPast();
    }

    public function getReceiptNumberAttribute(): string
    {
        return 'INV-'.$this->reference_id;
    }

    public function methodLabel(): string
    {
        $payload = is_array($this->payment_payload) ? $this->payment_payload : [];

        return match ($this->method_type) {
            'qris' => 'QRIS',
            'va' => trim((string) ($payload['bank_name'] ?? $this->method_code ?? '').' Virtual Account'),
            'ewallet' => 'E-Wallet '.strtoupper((string) ($payload['provider'] ?? $this->method_code ?? '')),
            'retail' => 'Gerai '.strtoupper((string) ($payload['retailer'] ?? $this->method_code ?? '')),
            default => strtoupper((string) ($this->method_code ?: $this->method_type)),
        };
    }

    /**
     * Build structured receipt/proof-of-payment payload.
     *
     * @return array<string, mixed>
     */
    public function toReceiptArray(?User $customer = null, string $fluxpayEnv = 'sandbox'): array
    {
        $customer ??= $this->user;
        $statusLabel = match ($this->status) {
            'paid' => 'LUNAS',
            'pending' => 'MENUNGGU PEMBAYARAN',
            'expired' => 'KEDALUWARSA',
            'cancelled' => 'DIBATALKAN',
            'failed' => 'GAGAL',
            default => strtoupper((string) $this->status),
        };

        $totalPayment = $this->total_payment > 0 ? $this->total_payment : $this->amount;
        $orderExpiresAt = $this->orderWindowExpiresAt();

        return [
            'receipt_number' => $this->receipt_number,
            'order_id' => $this->reference_id,
            'gateway_transaction_id' => $this->fluxpay_transaction_id,
            'environment' => $fluxpayEnv === 'production' ? 'Production' : 'Sandbox',
            'status' => $this->status,
            'status_label' => $statusLabel,
            'method_type' => $this->method_type,
            'method_code' => $this->method_code,
            'method_label' => $this->methodLabel(),
            'amount' => (int) $this->amount,
            'fee' => (int) $this->fee,
            'total_payment' => (int) $totalPayment,
            'net_amount' => (int) ($this->net_amount > 0 ? $this->net_amount : $this->amount),
            'attempt_count' => (int) ($this->attempt_count ?: 1),
            'can_retry' => $this->can_retry,
            'customer_name' => $customer?->name ?? 'Pengguna Gratoz',
            'customer_email' => $customer?->email ?? '',
            'customer_phone' => $customer?->phone ?? ($this->payment_payload['phone'] ?? ''),
            'issuer_name' => 'GRATOZ — CV. Transforma Alam Kreasi',
            'gateway_name' => 'FluxPay (PT FluxPay Digital ID)',
            'created_at' => $this->created_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'order_expires_at' => $orderExpiresAt?->toIso8601String(),
            'last_renewed_at' => $this->last_renewed_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
