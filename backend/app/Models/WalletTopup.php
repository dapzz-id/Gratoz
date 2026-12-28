<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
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
        'payment_payload',
        'checkout_url',
        'expires_at',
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

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'fee' => 'integer',
            'total_payment' => 'integer',
            'net_amount' => 'integer',
            'payment_payload' => 'array',
            'expires_at' => 'datetime',
            'paid_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
