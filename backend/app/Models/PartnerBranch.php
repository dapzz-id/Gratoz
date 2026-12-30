<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class PartnerBranch extends Model
{
    use HasUuidV7, SoftDeletes;

    protected $fillable = [
        'partner_id',
        'name',
        'branch_code',
        'address',
        'city',
        'district',
        'latitude',
        'longitude',
        'distance_km',
        'operating_hours',
        'phone',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'distance_km' => 'float',
            'is_active' => 'boolean',
        ];
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function offers(): BelongsToMany
    {
        return $this->belongsToMany(Offer::class, 'offer_branch', 'branch_id', 'offer_id');
    }
}
