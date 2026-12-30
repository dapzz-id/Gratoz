<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class HomeBanner extends Model
{
    use SoftDeletes;
    protected $fillable = [
        'title',
        'highlight_text',
        'subtitle',
        'badge_text',
        'cta_label',
        'link_url',
        'display_mode',
        'template_key',
        'theme_color',
        'image_url',
        'sort_order',
        'is_active',
        'show_on_mobile',
        'show_on_member_mobile',
        'show_on_desktop',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
            'show_on_mobile' => 'boolean',
            'show_on_member_mobile' => 'boolean',
            'show_on_desktop' => 'boolean',
        ];
    }
}
