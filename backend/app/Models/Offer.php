<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Offer extends Model
{
    use HasUuidV7, SoftDeletes;

    protected $fillable = [
        'partner_id',
        'category_id',
        'subcategory',
        'title',
        'slug',
        'benefit_type',
        'benefit_label',
        'badge_text',
        'requires_purchase',
        'purchase_requirement_note',
        'admin_fee_amount',
        'original_price',
        'optional_upsell_note',
        'min_purchase_label',
        'description',
        'terms',
        'image_url',
        'quota_total',
        'quota_remaining',
        'quota_new_customer',
        'quota_returning_customer',
        'claimed_new_count',
        'claimed_returning_count',
        'target_audience',
        'claim_limit_per_member',
        'claim_limit_per_partner_period',
        'reservation_mode',
        'duration_minutes',
        'slot_capacity',
        'time_window_label',
        'operating_days',
        'available_slots',
        'no_show_policy',
        'cancellation_policy',
        'starts_at',
        'ends_at',
        'status',
        'review_note',
        'is_featured',
    ];

    protected function casts(): array
    {
        return [
            'requires_purchase' => 'boolean',
            'original_price' => 'integer',
            'admin_fee_amount' => 'integer',
            'is_featured' => 'boolean',
            'terms' => 'array',
            'available_slots' => 'array',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function branches(): BelongsToMany
    {
        return $this->belongsToMany(PartnerBranch::class, 'offer_branch', 'offer_id', 'branch_id');
    }

    public function vouchers(): HasMany
    {
        return $this->hasMany(Voucher::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function isFreeBenefit(): bool
    {
        return in_array($this->benefit_type, ['free_product', 'free_service'], true);
    }
}
