<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class TurnstileService
{
    public function isEnabled(): bool
    {
        return (bool) config('services.turnstile.enabled', false)
            && ! empty(config('services.turnstile.secret_key'))
            && ! empty(config('services.turnstile.site_key'));
    }

    public function publicConfig(): array
    {
        $enabled = $this->isEnabled();

        return [
            'enabled' => $enabled,
            'site_key' => $enabled ? (string) config('services.turnstile.site_key') : null,
        ];
    }

    public function verify(?string $token, ?string $ip = null, ?string $expectedAction = null): void
    {
        if (! $this->isEnabled()) {
            return;
        }

        $cleanToken = trim((string) $token);
        if ($cleanToken === '' || strlen($cleanToken) > 4096) {
            throw ValidationException::withMessages([
                'cf_turnstile_token' => ['Selesaikan verifikasi keamanan Cloudflare Turnstile terlebih dahulu.'],
            ]);
        }

        try {
            $response = Http::asForm()
                ->timeout((int) config('services.turnstile.timeout', 5))
                ->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', array_filter([
                    'secret' => (string) config('services.turnstile.secret_key'),
                    'response' => $cleanToken,
                    'remoteip' => $ip,
                ]));
        } catch (\Throwable $e) {
            Log::warning('Cloudflare Turnstile verification request failed', [
                'error' => $e->getMessage(),
                'ip' => $ip,
            ]);

            throw ValidationException::withMessages([
                'cf_turnstile_token' => ['Gagal terhubung ke layanan verifikasi Turnstile. Silakan coba lagi.'],
            ]);
        }

        if (! $response->ok()) {
            Log::warning('Cloudflare Turnstile HTTP error', [
                'status' => $response->status(),
                'ip' => $ip,
            ]);

            throw ValidationException::withMessages([
                'cf_turnstile_token' => ['Verifikasi Cloudflare Turnstile gagal. Silakan muat ulang verifikasi.'],
            ]);
        }

        $data = $response->json();
        if (! is_array($data) || ($data['success'] ?? false) !== true) {
            Log::warning('Cloudflare Turnstile challenge rejected', [
                'error_codes' => $data['error-codes'] ?? [],
                'ip' => $ip,
            ]);

            throw ValidationException::withMessages([
                'cf_turnstile_token' => ['Verifikasi anti-bot Turnstile tidak valid atau kedaluwarsa.'],
            ]);
        }

        $allowedHostnames = array_filter(array_map(
            fn ($h) => strtolower(trim((string) $h)),
            (array) config('services.turnstile.allowed_hostnames', [])
        ));

        if (! empty($allowedHostnames)) {
            $returnedHost = strtolower((string) ($data['hostname'] ?? ''));
            if ($returnedHost === '' || ! in_array($returnedHost, $allowedHostnames, true)) {
                Log::warning('Cloudflare Turnstile hostname mismatch', [
                    'returned_hostname' => $returnedHost,
                    'allowed_hostnames' => $allowedHostnames,
                    'ip' => $ip,
                ]);

                throw ValidationException::withMessages([
                    'cf_turnstile_token' => ['Token Turnstile tidak cocok dengan domain aplikasi yang diizinkan.'],
                ]);
            }
        }

        if ($expectedAction !== null && isset($data['action']) && $data['action'] !== '' && $data['action'] !== $expectedAction) {
            throw ValidationException::withMessages([
                'cf_turnstile_token' => ['Aksi verifikasi Turnstile tidak sesuai.'],
            ]);
        }
    }
}
