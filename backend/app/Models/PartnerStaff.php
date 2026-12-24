<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnerStaff extends Model
{
    protected $table = 'partner_staff';

    protected $fillable = [
        'partner_id',
        'branch_id',
        'user_id',
        'role_label',
        'can_manage_offers',
        'can_verify_vouchers',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'can_manage_offers' => 'boolean',
            'can_verify_vouchers' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(PartnerBranch::class, 'branch_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
