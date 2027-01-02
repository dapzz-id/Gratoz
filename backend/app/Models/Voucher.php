<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Voucher extends Model
{
    use HasUuidV7;

    protected $fillable = [
        'offer_id',
        'user_id',
        'partner_id',
        'branch_id',
        'voucher_code',
        'qr_token',
        'qr_expires_at',
        'claimed_device_hash',
        'claimed_ip',
        'customer_segment',
        'status',
        'reservation_date',
        'reservation_slot',
        'party_size',
        'claimed_at',
        'expires_at',
        'verified_at',
        'verified_by_user_id',
        'voluntary_upsell_amount',
        'verification_note',
        'is_flagged',
        'flag_reason',
        'cancellation_reason',
    ];

    protected $hidden = [
        'claimed_device_hash',
        'claimed_ip',
    ];

    protected function casts(): array
    {
        return [
            'qr_expires_at' => 'datetime',
            'reservation_date' => 'date',
            'claimed_at' => 'datetime',
            'expires_at' => 'datetime',
            'verified_at' => 'datetime',
            'is_flagged' => 'boolean',
        ];
    }

    /**
     * Mark unused vouchers past their validity as expired. Runs on read, so statuses stay
     * correct without a scheduler. Pass a constraint to limit it to the rows being shown.
     */
    public static function expireOverdue(?\Closure $constraint = null): void
    {
        static::query()
            ->whereIn('status', ['pending', 'active'])
            ->where('expires_at', '<=', now())
            ->when($constraint, fn (Builder $query) => $constraint($query))
            ->update(['status' => 'expired']);
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class)->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class)->withTrashed();
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(PartnerBranch::class, 'branch_id')->withTrashed();
    }

    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by_user_id');
    }

    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }
}
