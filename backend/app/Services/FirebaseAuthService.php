<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class FirebaseAuthService
{
    /**
     * Cryptographically verify a Firebase ID token (RS256) against Google's
     * official public X.509 certificates and validate OWASP JWT claims.
     *
     * @return array{uid: string, email: ?string, name: string, picture: ?string, provider: string, email_verified: bool}
     */
    public function verifyIdToken(?string $idToken, ?string $requiredProvider = null): array
    {
        if (! is_string($idToken) || trim($idToken) === '') {
            throw ValidationException::withMessages([
                'id_token' => ['Token autentikasi Firebase wajib disertakan.'],
            ]);
        }

        $parts = explode('.', trim($idToken));
        if (count($parts) !== 3) {
            throw ValidationException::withMessages([
                'id_token' => ['Format token Firebase tidak valid.'],
            ]);
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;
        $header = $this->decodeJsonPart($encodedHeader);
        $payload = $this->decodeJsonPart($encodedPayload);
        $signature = $this->base64UrlDecode($encodedSignature);

        if (! is_array($header) || ! is_array($payload) || $signature === false) {
            throw ValidationException::withMessages([
                'id_token' => ['Token Firebase rusak atau tidak dapat dibaca.'],
            ]);
        }

        // Strict algorithm pinning: reject 'none', HS256, or anything except RS256
        if (($header['alg'] ?? null) !== 'RS256' || empty($header['kid']) || ! is_string($header['kid'])) {
            throw ValidationException::withMessages([
                'id_token' => ['Algoritma atau key ID token Firebase tidak diizinkan.'],
            ]);
        }

        $projectId = trim((string) config('services.firebase.project_id', ''));
        if ($projectId === '') {
            throw ValidationException::withMessages([
                'id_token' => ['Konfigurasi Firebase Project ID belum diatur di server.'],
            ]);
        }

        $certs = $this->fetchPublicCertificates();
        $kid = $header['kid'];
        $pemCert = $certs[$kid] ?? null;

        if (! is_string($pemCert) || $pemCert === '') {
            // Refresh once in case Google rotated signing certificates
            Cache::forget($this->certsCacheKey());
            $certs = $this->fetchPublicCertificates();
            $pemCert = $certs[$kid] ?? null;
        }

        if (! is_string($pemCert) || $pemCert === '') {
            throw ValidationException::withMessages([
                'id_token' => ['Kunci penandatangan token Firebase tidak dikenali atau sudah kedaluwarsa.'],
            ]);
        }

        $publicKey = openssl_pkey_get_public($pemCert);
        if ($publicKey === false) {
            throw ValidationException::withMessages([
                'id_token' => ['Sertifikat publik Google Firebase tidak valid.'],
            ]);
        }

        $signingInput = $encodedHeader.'.'.$encodedPayload;
        $verified = openssl_verify($signingInput, $signature, $publicKey, OPENSSL_ALGO_SHA256);
        if ($verified !== 1) {
            throw ValidationException::withMessages([
                'id_token' => ['Tanda tangan token Google Firebase tidak valid.'],
            ]);
        }

        $now = time();
        $skew = 60;
        $expectedIssuer = 'https://securetoken.google.com/'.$projectId;

        $aud = (string) ($payload['aud'] ?? '');
        $iss = (string) ($payload['iss'] ?? '');
        $sub = (string) ($payload['sub'] ?? '');
        $exp = (int) ($payload['exp'] ?? 0);
        $iat = (int) ($payload['iat'] ?? 0);
        $authTime = (int) ($payload['auth_time'] ?? 0);

        if ($aud !== $projectId || $iss !== $expectedIssuer || $sub === '' || strlen($sub) > 128) {
            throw ValidationException::withMessages([
                'id_token' => ['Identitas project token Firebase tidak sesuai dengan GRATOZ.'],
            ]);
        }

        if ($exp <= ($now - $skew) || $iat > ($now + $skew) || $authTime > ($now + $skew)) {
            throw ValidationException::withMessages([
                'id_token' => ['Sesi login sosial sudah kedaluwarsa. Silakan ulangi masuk kembali.'],
            ]);
        }

        $provider = (string) ($payload['firebase']['sign_in_provider'] ?? '');
        $defaultAllowedProviders = ['google.com', 'facebook.com', 'microsoft.com', 'github.com'];
        $allowedProviders = config('services.firebase.allowed_providers', $defaultAllowedProviders);
        if (
            ! in_array($provider, is_array($allowedProviders) ? $allowedProviders : $defaultAllowedProviders, true)
            || ($requiredProvider !== null && $provider !== $requiredProvider)
        ) {
            throw ValidationException::withMessages([
                'id_token' => ['Metode login Firebase tidak diizinkan pada endpoint ini.'],
            ]);
        }

        $rawEmail = mb_strtolower(trim((string) ($payload['email'] ?? '')));
        $email = ($rawEmail !== '' && filter_var($rawEmail, FILTER_VALIDATE_EMAIL)) ? $rawEmail : null;
        $emailVerified = ($payload['email_verified'] ?? false) === true;

        if ($provider === 'google.com' && ($email === null || ! $emailVerified)) {
            throw ValidationException::withMessages([
                'id_token' => ['Akun Google harus memiliki email yang terverifikasi.'],
            ]);
        }

        $name = trim((string) ($payload['name'] ?? ''));
        if ($name === '') {
            $name = $email !== null ? (explode('@', $email)[0] ?: 'Member GRATOZ') : 'Member GRATOZ';
        }
        $name = mb_substr($name, 0, 100);

        $picture = isset($payload['picture']) && is_string($payload['picture'])
            ? trim($payload['picture'])
            : null;

        if ($picture !== null && ! str_starts_with($picture, 'https://')) {
            $picture = null;
        }

        return [
            'uid' => $sub,
            'email' => $email,
            'name' => $name,
            'picture' => $picture,
            'provider' => $provider,
            'email_verified' => $emailVerified,
        ];
    }

    /**
     * @return array<string, string>
     */
    private function fetchPublicCertificates(): array
    {
        $ttl = max(300, (int) config('services.firebase.certs_cache_ttl', 3600));
        $certsUrl = (string) config(
            'services.firebase.certs_url',
            'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
        );

        return Cache::remember($this->certsCacheKey(), $ttl, function () use ($certsUrl): array {
            try {
                $response = Http::timeout(8)->acceptJson()->get($certsUrl);
            } catch (\Throwable) {
                return [];
            }

            if (! $response->successful()) {
                return [];
            }

            $json = $response->json();

            return is_array($json) ? array_filter($json, 'is_string') : [];
        });
    }

    private function certsCacheKey(): string
    {
        return 'firebase:x509_certs:v1';
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decodeJsonPart(string $segment): ?array
    {
        $decoded = $this->base64UrlDecode($segment);
        if ($decoded === false) {
            return null;
        }

        $json = json_decode($decoded, true);

        return is_array($json) ? $json : null;
    }

    private function base64UrlDecode(string $input): string|false
    {
        $remainder = strlen($input) % 4;
        if ($remainder > 0) {
            $input .= str_repeat('=', 4 - $remainder);
        }

        return base64_decode(strtr($input, '-_', '+/'), true);
    }
}
