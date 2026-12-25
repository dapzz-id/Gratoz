<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'tagline',
        'description',
        'icon_key',
        'accent_color',
        'status',
        'activation_note',
        'sort_order',
    ];

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
