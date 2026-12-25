<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnerProspect extends Model
{
    protected $fillable = [
        'business_name',
        'category_slug',
        'city',
        'contact_name',
        'contact_phone',
        'stage',
        'estimated_monthly_quota',
        'assigned_to_user_id',
        'partner_id',
        'notes',
        'next_follow_up_at',
    ];

    protected function casts(): array
    {
        return [
            'next_follow_up_at' => 'date',
        ];
    }

    public function assignedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_user_id');
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }
}
