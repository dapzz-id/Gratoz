<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Partner extends Model
{
    use HasUuidV7, SoftDeletes;

    protected $fillable = [
        'owner_id',
        'name',
        'slug',
        'category_focus',
        'business_type',
        'description',
        'logo_url',
        'cover_url',
        'qr_logo_mode',
        'qr_logo_shape',
        'qr_logo_url',
        'phone',
        'rating',
        'review_count',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'float',
            'review_count' => 'integer',
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function branches(): HasMany
    {
        return $this->hasMany(PartnerBranch::class);
    }

    public function staff(): HasMany
    {
        return $this->hasMany(PartnerStaff::class);
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public function vouchers(): HasMany
    {
        return $this->hasMany(Voucher::class);
    }

    public function menuItems(): HasMany
    {
        return $this->hasMany(PartnerMenuItem::class)->orderBy('sort_order')->orderBy('id');
    }
}
