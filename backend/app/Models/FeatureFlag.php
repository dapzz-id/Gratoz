<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FeatureFlag extends Model
{
    protected $fillable = [
        'key',
        'name',
        'description',
        'category',
        'access_mode',
        'allowed_roles',
        'allowed_user_ids',
        'allowed_emails',
        'maintenance_message',
        'updated_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'allowed_roles' => 'array',
            'allowed_user_ids' => 'array',
            'allowed_emails' => 'array',
        ];
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_user_id');
    }
}
