<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RefreshToken extends Model
{
    use HasUuidV7;

    protected $fillable = [
        'user_id',
        'family_id',
        'access_token_id',
        'token_hash',
        'device_name',
        'client_platform',
        'device_id_hash',
        'ip_address',
        'user_agent',
        'expires_at',
        'consumed_at',
        'revoked_at',
        'last_used_at',
    ];

    protected $hidden = [
        'token_hash',
        'device_id_hash',
    ];

    protected function casts(): array
    {
        return [
            'access_token_id' => 'integer',
            'expires_at' => 'datetime',
            'consumed_at' => 'datetime',
            'revoked_at' => 'datetime',
            'last_used_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
