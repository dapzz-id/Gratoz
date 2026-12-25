<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FluxpayWebhookEvent extends Model
{
    protected $fillable = [
        'event_id',
        'event_type',
        'reference_id',
        'payload_hash',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'processed_at' => 'datetime',
        ];
    }
}
