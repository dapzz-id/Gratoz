<?php

namespace App\Services;

use App\Models\FeatureFlag;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class FeatureFlagService
{
    private const CACHE_KEY = 'gratoz:feature_flags:all:v1';

    /** @var Collection<string, FeatureFlag>|null */
    private ?Collection $memoryFlags = null;

    public function flushCache(): void
    {
        $this->memoryFlags = null;
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * @return Collection<string, FeatureFlag>
     */
    public function allFlags(): Collection
    {
        if ($this->memoryFlags !== null) {
            return $this->memoryFlags;
        }

        if (! Schema::hasTable('feature_flags')) {
            return collect();
        }

        $flags = Cache::remember(self::CACHE_KEY, now()->addSeconds(30), function () {
            return FeatureFlag::query()->orderBy('category')->orderBy('name')->get()->keyBy('key');
        });

        $this->memoryFlags = $flags;

        return $flags;
    }

    /**
     * @return array{
     *   exists: bool,
     *   enabled: bool,
     *   access_mode: string,
     *   maintenance_message: string,
     *   is_beta_access: bool
     * }
     */
    public function evaluate(string $key, ?User $user = null): array
    {
        $flag = $this->allFlags()->get($key);

        if (! $flag) {
            return [
                'exists' => false,
                'enabled' => true,
                'access_mode' => 'public',
                'maintenance_message' => '',
                'is_beta_access' => false,
            ];
        }

        $defaultMsg = $flag->maintenance_message
            ?: ($flag->access_mode === 'allowlist'
                ? 'Fitur ini masih dalam tahap uji coba terbatas (hanya akun tester & developer yang terdaftar).'
                : 'Fitur ini sedang dinonaktifkan sementara untuk pemeliharaan sistem.');

        if ($flag->access_mode === 'public') {
            return [
                'exists' => true,
                'enabled' => true,
                'access_mode' => 'public',
                'maintenance_message' => $defaultMsg,
                'is_beta_access' => false,
            ];
        }

        if ($flag->access_mode === 'disabled') {
            return [
                'exists' => true,
                'enabled' => false,
                'access_mode' => 'disabled',
                'maintenance_message' => $defaultMsg,
                'is_beta_access' => false,
            ];
        }

        // access_mode === 'allowlist' (tester / developer / specific roles)
        $allowed = false;
        if ($user) {
            $allowedRoles = array_map('strval', is_array($flag->allowed_roles) ? $flag->allowed_roles : []);
            $allowedUserIds = array_map('intval', is_array($flag->allowed_user_ids) ? $flag->allowed_user_ids : []);
            $allowedEmails = array_map(
                fn ($v) => mb_strtolower(trim((string) $v)),
                is_array($flag->allowed_emails) ? $flag->allowed_emails : []
            );

            $userEmail = mb_strtolower(trim((string) ($user->email ?? '')));

            if (in_array((string) $user->role, $allowedRoles, true)) {
                $allowed = true;
            } elseif (in_array((int) $user->id, $allowedUserIds, true)) {
                $allowed = true;
            } elseif ($userEmail !== '' && in_array($userEmail, $allowedEmails, true)) {
                $allowed = true;
            }
        }

        return [
            'exists' => true,
            'enabled' => $allowed,
            'access_mode' => 'allowlist',
            'maintenance_message' => $defaultMsg,
            'is_beta_access' => $allowed,
        ];
    }

    public function isEnabled(string $key, ?User $user = null): bool
    {
        return $this->evaluate($key, $user)['enabled'];
    }

    /**
     * Public-safe resolved map for Web & Mobile clients.
     *
     * @return array<string, array<string, mixed>>
     */
    public function resolveMapFor(?User $user = null): array
    {
        $map = [];
        foreach ($this->allFlags() as $key => $flag) {
            $eval = $this->evaluate($key, $user);
            $map[$key] = [
                'key' => $flag->key,
                'name' => $flag->name,
                'category' => $flag->category,
                'enabled' => $eval['enabled'],
                'access_mode' => $flag->access_mode,
                'is_beta_access' => $eval['is_beta_access'],
                'maintenance_message' => $eval['enabled'] ? null : $eval['maintenance_message'],
            ];
        }

        return $map;
    }
}
