<?php

namespace App\Services;

use App\Services\AuditLogger;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class PlayIntegrityService
{
    private const SCOPE = 'https://www.googleapis.com/auth/playintegrity';

    public function isEnabled(): bool
    {
        return (bool) config('services.play_integrity.enabled', false);
    }

    /**
     * Issue a single-use cryptographic nonce stored in cache/Redis for anti-replay protection.
     */
    public function issueNonce(string $purpose = 'auth', ?string $ip = null): string
    {
        $ttl = max(60, (int) config('services.play_integrity.nonce_ttl', 300));
        $nonce = bin2hex(random_bytes(24)); // 48 hex chars (Google requires >=16 and <500 chars)

        Cache::put($this->nonceCacheKey($nonce), [
            'purpose' => $purpose,
            'ip' => $ip,
            'issued_at' => time(),
        ], $ttl);

        return $nonce;
    }

    /**
     * Verify a Google Play Integrity token server-side via Google's official
     * decodeIntegrityToken API. Rejects tampered apps, replay nonces, or uncertified devices.
     *
     * @return array{verified: bool, skipped?: bool, app_recognition?: string, device_recognition?: array<int, string>, licensing?: string, activity_level?: string|null, play_protect?: string|null, access_risks?: array<int, string>}
     */
    public function verify(?string $integrityToken, ?string $expectedNonce, ?string $ip = null, bool $requireWhenEnabled = true): array
    {
        if (! $this->isEnabled()) {
            return ['verified' => false, 'skipped' => true];
        }

        $token = is_string($integrityToken) ? trim($integrityToken) : '';
        $nonce = is_string($expectedNonce) ? trim($expectedNonce) : '';

        if ($token === '' || $nonce === '') {
            if (! $requireWhenEnabled) {
                return ['verified' => false, 'skipped' => true];
            }
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Verifikasi keaslian aplikasi Google Play Integrity diperlukan.'],
            ]);
        }

        // Single-use atomic nonce consumption prevents token replay attacks
        $cachedNonce = Cache::pull($this->nonceCacheKey($nonce));
        if (! is_array($cachedNonce)) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Sesi tantangan Play Integrity tidak valid atau sudah kedaluwarsa.'],
            ]);
        }

        $packageName = trim((string) config('services.play_integrity.package_name', 'ncs.transkreasi.gratoz'));
        $accessToken = $this->getGoogleAccessToken();

        $endpoint = sprintf(
            'https://playintegrity.googleapis.com/v1/%s:decodeIntegrityToken',
            rawurlencode($packageName)
        );

        try {
            $response = Http::timeout(8)
                ->withToken($accessToken)
                ->acceptJson()
                ->post($endpoint, [
                    'integrity_token' => $token,
                ]);
        } catch (\Throwable) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Gagal menghubungi layanan verifikasi Google Play Integrity.'],
            ]);
        }

        if (! $response->successful()) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Token Google Play Integrity ditolak atau tidak valid.'],
            ]);
        }

        $payload = $response->json('tokenPayloadExternal');
        if (! is_array($payload)) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Respons verifikasi Play Integrity tidak lengkap.'],
            ]);
        }

        $requestDetails = $payload['requestDetails'] ?? [];
        $appIntegrity = $payload['appIntegrity'] ?? [];
        $deviceIntegrity = $payload['deviceIntegrity'] ?? [];
        $accountDetails = $payload['accountDetails'] ?? [];
        $environmentDetails = $payload['environmentDetails'] ?? [];

        $reqPackage = (string) ($requestDetails['requestPackageName'] ?? '');
        $reqNonce = (string) ($requestDetails['nonce'] ?? '');
        $timestampMillis = (int) ($requestDetails['timestampMillis'] ?? 0);
        $maxAge = max(60, (int) config('services.play_integrity.max_token_age_seconds', 300));
        $nowMs = (int) (microtime(true) * 1000);

        if ($reqPackage !== $packageName || ! hash_equals($nonce, $reqNonce)) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Token Play Integrity tidak cocok dengan paket atau sesi aplikasi.'],
            ]);
        }

        if ($timestampMillis <= 0 || abs($nowMs - $timestampMillis) > ($maxAge * 1000)) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Token Play Integrity sudah kedaluwarsa.'],
            ]);
        }

        $appVerdict = (string) ($appIntegrity['appRecognitionVerdict'] ?? 'UNEVALUATED');
        $allowedAppVerdicts = config('services.play_integrity.allow_unrecognized_version', false)
            ? ['PLAY_RECOGNIZED', 'UNRECOGNIZED_VERSION']
            : ['PLAY_RECOGNIZED'];

        if (! in_array($appVerdict, $allowedAppVerdicts, true)) {
            AuditLogger::log(null, 'security', null, 'play_integrity_app_rejected', null, $appVerdict, "IP: {$ip}");
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Aplikasi tidak dikenali sebagai rilis resmi Google Play.'],
            ]);
        }

        $deviceVerdicts = array_values(array_filter(
            (array) ($deviceIntegrity['deviceRecognitionVerdict'] ?? []),
            'is_string'
        ));
        $hasIntegrity = in_array('MEETS_DEVICE_INTEGRITY', $deviceVerdicts, true)
            || in_array('MEETS_STRONG_INTEGRITY', $deviceVerdicts, true);
        $allowUncertifiedDevice = (bool) config('services.play_integrity.allow_uncertified_device', true);

        if (! $hasIntegrity && ! $allowUncertifiedDevice) {
            AuditLogger::log(null, 'security', null, 'play_integrity_device_rejected', null, implode(',', $deviceVerdicts), "IP: {$ip}");
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Perangkat gagal memenuhi standar integritas Google Play.'],
            ]);
        }

        $licensing = (string) ($accountDetails['appLicensingVerdict'] ?? 'UNEVALUATED');
        if (config('services.play_integrity.require_licensed', false) && $licensing !== 'LICENSED') {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Lisensi Google Play untuk aplikasi ini tidak terverifikasi.'],
            ]);
        }

        // Anti-bot: detect hyperactive device request rate (e.g. LEVEL_4 bot farm)
        $activityLevel = is_array($deviceIntegrity['recentDeviceActivity'] ?? null)
            ? (string) ($deviceIntegrity['recentDeviceActivity']['deviceActivityLevel'] ?? '')
            : '';
        $blockedActivityLevels = (array) config('services.play_integrity.blocked_activity_levels', ['LEVEL_4']);
        if ($activityLevel !== '' && in_array($activityLevel, $blockedActivityLevels, true)) {
            AuditLogger::log(null, 'security', null, 'play_integrity_activity_rejected', null, $activityLevel, "IP: {$ip}");
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Aktivitas perangkat terdeteksi tidak wajar. Silakan coba lagi beberapa saat lagi.'],
            ]);
        }

        // Anti-malware: check Google Play Protect verdict (e.g. HIGH_RISK dangerous app detected)
        $playProtectVerdict = (string) ($environmentDetails['playProtectVerdict'] ?? '');
        $blockedPlayProtect = (array) config('services.play_integrity.blocked_play_protect_verdicts', ['HIGH_RISK']);
        if ($playProtectVerdict !== '' && in_array($playProtectVerdict, $blockedPlayProtect, true)) {
            AuditLogger::log(null, 'security', null, 'play_integrity_malware_rejected', null, $playProtectVerdict, "IP: {$ip}");
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Perangkat terdeteksi memiliki aplikasi berbahaya oleh Google Play Protect.'],
            ]);
        }

        // Anti-auto-clicker / overlay bot: reject risky unverified screen-controlling apps
        $accessRisks = array_values(array_filter(
            (array) ($environmentDetails['appAccessRiskVerdict']['appsDetected'] ?? []),
            'is_string'
        ));
        $blockedAccessRisks = (array) config('services.play_integrity.blocked_access_risk_verdicts', ['UNKNOWN_CONTROLLING']);
        $matchedRisks = array_values(array_intersect($accessRisks, $blockedAccessRisks));
        if ($matchedRisks !== []) {
            AuditLogger::log(null, 'security', null, 'play_integrity_access_risk_rejected', null, implode(',', $matchedRisks), "IP: {$ip}");
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Terdeteksi aplikasi pengendali layar berisiko aktif di perangkat Anda. Matikan aplikasi tersebut lalu coba lagi.'],
            ]);
        }

        return [
            'verified' => true,
            'app_recognition' => $appVerdict,
            'device_recognition' => $deviceVerdicts,
            'licensing' => $licensing,
            'activity_level' => $activityLevel !== '' ? $activityLevel : null,
            'play_protect' => $playProtectVerdict !== '' ? $playProtectVerdict : null,
            'access_risks' => $accessRisks,
        ];
    }

    private function nonceCacheKey(string $nonce): string
    {
        return 'play_integrity:nonce:'.hash('sha256', $nonce);
    }

    private function getGoogleAccessToken(): string
    {
        $cached = Cache::get('play_integrity:google_oauth_token');
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $sa = $this->loadServiceAccount();
        $now = time();
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->base64UrlEncode((string) json_encode([
            'iss' => $sa['client_email'],
            'scope' => self::SCOPE,
            'aud' => $sa['token_uri'] ?? 'https://oauth2.googleapis.com/token',
            'iat' => $now,
            'exp' => $now + 3600,
        ]));

        $signingInput = $header.'.'.$claims;
        $privateKey = openssl_pkey_get_private($sa['private_key']);
        if ($privateKey === false) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Private key Service Account Google Play Integrity tidak valid.'],
            ]);
        }

        $signature = '';
        if (! openssl_sign($signingInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Gagal menandatangani permintaan OAuth Google Play Integrity.'],
            ]);
        }

        $assertion = $signingInput.'.'.$this->base64UrlEncode($signature);

        try {
            $tokenResponse = Http::timeout(8)
                ->asForm()
                ->post($sa['token_uri'] ?? 'https://oauth2.googleapis.com/token', [
                    'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                    'assertion' => $assertion,
                ]);
        } catch (\Throwable) {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Gagal memperoleh token akses Google Cloud Play Integrity.'],
            ]);
        }

        $accessToken = $tokenResponse->json('access_token');
        if (! $tokenResponse->successful() || ! is_string($accessToken) || $accessToken === '') {
            throw ValidationException::withMessages([
                'play_integrity_token' => ['Autentikasi Service Account ke Google Play Integrity API gagal.'],
            ]);
        }

        $expiresIn = max(300, (int) $tokenResponse->json('expires_in', 3600));
        Cache::put('play_integrity:google_oauth_token', $accessToken, $expiresIn - 120);

        return $accessToken;
    }

    /**
     * @return array{client_email: string, private_key: string, token_uri?: string}
     */
    private function loadServiceAccount(): array
    {
        $rawJson = config('services.play_integrity.service_account_json');
        if (is_string($rawJson) && trim($rawJson) !== '') {
            $trimmed = trim($rawJson);
            $decoded = json_decode(str_starts_with($trimmed, '{') ? $trimmed : (string) base64_decode($trimmed, true), true);
            if (is_array($decoded) && ! empty($decoded['client_email']) && ! empty($decoded['private_key'])) {
                return $decoded;
            }
        }

        $path = trim((string) config('services.play_integrity.service_account_path', ''));
        if ($path !== '' && is_file($path) && is_readable($path)) {
            $decoded = json_decode((string) file_get_contents($path), true);
            if (is_array($decoded) && ! empty($decoded['client_email']) && ! empty($decoded['private_key'])) {
                return $decoded;
            }
        }

        throw ValidationException::withMessages([
            'play_integrity_token' => ['Kredensial Service Account Play Integrity belum dikonfigurasi di server.'],
        ]);
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
