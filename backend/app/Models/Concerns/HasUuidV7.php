<?php

namespace App\Models\Concerns;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

trait HasUuidV7
{
    public static function bootHasUuidV7(): void
    {
        static::creating(function (Model $model): void {
            if (empty($model->getAttribute('uid'))) {
                $model->setAttribute('uid', (string) Str::uuid7());
            }
        });
    }

    /**
     * Resolve model route bindings by UUIDv7 `uid` first, falling back to integer `id`.
     */
    public function resolveRouteBinding($value, $field = null): ?Model
    {
        if ($field !== null) {
            return $this->where($field, $value)->first();
        }

        if (is_string($value) && Str::isUuid($value)) {
            return $this->where('uid', $value)->first();
        }

        if (is_numeric($value)) {
            return $this->where('id', (int) $value)->first();
        }

        return null;
    }
}
