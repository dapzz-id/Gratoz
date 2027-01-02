<?php

namespace App\Services;

use App\Models\PartnerStaff;
use App\Models\RefreshToken;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class TokenSessionService
{
    public function accessTokenTtlMinutes(): int
    {
        return max(1, (int) config('sanctum.access_token_ttl_minutes', 15));
    }

    public function refreshTokenTtlDays(): int
    {
        return max(1, (int) config('sanctum.refresh_token_ttl_days', 365));
    }

    public function webRefreshTokenTtlDays(): int
    {
        return max(1, (int) config('sanctum.web_refresh_token_ttl_days', 30));
    }

    public function isMobilePlatform(string $clientPlatform): bool
    {
        return in_array(strtolower(trim($clientPlatform)), ['android', 'ios', 'mobile'], true);
    }

    public function sessionMaxDaysForPlatform(string $clientPlatform): int
    {
        return $this->isMobilePlatform($clientPlatform)
            ? $this->refreshTokenTtlDays()
            : $this->webRefreshTokenTtlDays();
    }

    /**
     * Issue a fresh short-lived access_token (Sanctum) paired with a single-use rotating refresh_token
     * anchored to a hard non-extending session expiration ceiling (30d Web, 365d Mobile).
     *
     * @return array{
     *   token: string,
     *   access_token: string,
     *   refresh_token: string,
     *   token_type: string,
     *   expires_in: int,
     *   access_expires_at: string|null,
     *   refresh_expires_in: int,
     *   session_expires_in: int,
     *   session_expires_at: string,
     *   max_session_days: int,
     *   client_platform: string,
     *   session_id: string
     * }
     */
    public function issueSession(
        User $user,
        Request $request,
        string $tokenName = 'gratoz-spa',
        ?string $familyId = null,
        ?CarbonInterface $sessionExpiresAt = null,
    ): array {
        $clientPlatform = trim((string) $request->input('client_platform', ''));
        if ($clientPlatform === '') {
            $clientPlatform = $tokenName === 'gratoz-mobile' ? 'android' : 'web';
        }
        $normalizedPlatform = mb_substr(strtolower($clientPlatform), 0, 24);
        $accessMinutes = $this->accessTokenTtlMinutes();
        $maxDays = $this->sessionMaxDaysForPlatform($normalizedPlatform);
        $maxCeiling = now()->addDays($maxDays);
        // Never slide past the initial login ceiling (or legacy >30d Web ceiling).
        $expiresAt = $sessionExpiresAt
            ? ($sessionExpiresAt->gt($maxCeiling) ? $maxCeiling : $sessionExpiresAt)
            : $maxCeiling;

        $family = $familyId ?: (string) Str::uuid7();
        $accessExpiresAt = now()->addMinutes($accessMinutes);
        if ($expiresAt->lt($accessExpiresAt)) {
            $accessExpiresAt = $expiresAt;
        }

        $accessToken = $user->createToken(
            $tokenName,
            ['*'],
            $accessExpiresAt
        );

        $plainRefresh = 'grz_rt_'.bin2hex(random_bytes(32));
        $refreshHash = $this->hashRefreshToken($plainRefresh);

        $deviceIdHash = $this->extractDeviceIdHash($request);

        RefreshToken::create([
            'user_id' => $user->id,
            'family_id' => $family,
            'access_token_id' => $accessToken->accessToken->id,
            'token_hash' => $refreshHash,
            'device_name' => $this->resolveDeviceName($request, $normalizedPlatform),
            'client_platform' => $normalizedPlatform,
            'device_id_hash' => $deviceIdHash,
            'ip_address' => mb_substr((string) ($request->ip() ?? ''), 0, 45),
            'user_agent' => mb_substr((string) ($request->userAgent() ?? ''), 0, 255),
            'expires_at' => $expiresAt,
            'last_used_at' => now(),
        ]);

        $accessRemainingSeconds = max(0, (int) now()->diffInSeconds($accessExpiresAt, false));
        $sessionRemainingSeconds = max(0, (int) now()->diffInSeconds($expiresAt, false));

        return [
            'token' => $accessToken->plainTextToken,
            'access_token' => $accessToken->plainTextToken,
            'refresh_token' => $plainRefresh,
            'token_type' => 'Bearer',
            'expires_in' => $accessRemainingSeconds,
            'access_expires_at' => $accessExpiresAt->toIso8601String(),
            'refresh_expires_in' => $sessionRemainingSeconds,
            'session_expires_in' => $sessionRemainingSeconds,
            'session_expires_at' => $expiresAt->toIso8601String(),
            'max_session_days' => $maxDays,
            'client_platform' => $normalizedPlatform,
            'session_id' => $family,
        ];
    }

    /**
     * Return live expiration metadata for the active Sanctum access token's session family.
     *
     * @return array<string, mixed>|null
     */
    public function sessionInfoForToken(?PersonalAccessToken $accessToken): ?array
    {
        if (! $accessToken) {
            return null;
        }

        $rt = RefreshToken::where('access_token_id', $accessToken->id)->first();
        if (! $rt) {
            return null;
        }

        $platform = (string) ($rt->client_platform ?: 'web');
        $maxDays = $this->sessionMaxDaysForPlatform($platform);
        $maxCeiling = now()->addDays($maxDays);
        $effectiveSessionExpiry = $rt->expires_at->gt($maxCeiling) ? $maxCeiling : $rt->expires_at;

        return [
            'session_id' => $rt->family_id,
            'client_platform' => $platform,
            'max_session_days' => $maxDays,
            'session_expires_at' => $effectiveSessionExpiry->toIso8601String(),
            'session_expires_in' => max(0, (int) now()->diffInSeconds($effectiveSessionExpiry, false)),
            'access_expires_at' => $accessToken->expires_at?->toIso8601String(),
            'access_expires_in' => $accessToken->expires_at
                ? max(0, (int) now()->diffInSeconds($accessToken->expires_at, false))
                : null,
        ];
    }

    /**
     * Atomically exchange a single-use refresh_token for a new access_token + rotated refresh_token.
     * Enforces reuse detection: replaying an already-consumed refresh_token revokes the entire session family.
     *
     * @return array{user: User, session: array<string, mixed>}
     */
    public function rotate(string $plainRefreshToken, Request $request): array
    {
        $clean = trim($plainRefreshToken);
        if ($clean === '') {
            $this->unauthorized('Refresh token tidak valid.');
        }

        $hash = $this->hashRefreshToken($clean);

        $result = DB::transaction(function () use ($hash, $request) {
            $rt = RefreshToken::where('token_hash', $hash)->lockForUpdate()->first();
            if (! $rt) {
                return ['error' => 'Sesi tidak ditemukan. Silakan masuk kembali.'];
            }

            // Reuse Detection: an already consumed or revoked token indicates replay / theft
            if ($rt->consumed_at !== null || $rt->revoked_at !== null) {
                $this->revokeFamily($rt->family_id);
                AuditLogger::log(
                    $rt->user_id,
                    'security',
                    null,
                    'refresh_token_reuse_detected',
                    null,
                    $rt->family_id,
                    "IP: {$request->ip()}"
                );

                return ['error' => 'Sesi keamanan dicabut karena terdeteksi penggunaan ulang token. Silakan masuk kembali.'];
            }

            if ($rt->expires_at->isPast()) {
                $rt->forceFill(['revoked_at' => now()])->save();

                return ['error' => 'Masa berlaku sesi telah berakhir. Silakan masuk kembali.'];
            }

            // Platform binding check: prevent stealing a web refresh_token and replaying it from mobile (or vice versa)
            $reqPlatform = trim((string) $request->input('client_platform', ''));
            if ($reqPlatform !== '' && $rt->client_platform && ! hash_equals((string) $rt->client_platform, $reqPlatform)) {
                $this->revokeFamily($rt->family_id);
                AuditLogger::log(
                    $rt->user_id,
                    'security',
                    null,
                    'refresh_token_platform_mismatch',
                    (string) $rt->client_platform,
                    $reqPlatform,
                    "IP: {$request->ip()}"
                );

                return ['error' => 'Perbedaan platform perangkat terdeteksi. Demi keamanan, silakan masuk kembali.'];
            }

            // Device-instance binding check: if bound to X-Gratoz-Device-Id, reject missing/mismatched device IDs
            if ($rt->device_id_hash) {
                $incomingHash = $this->extractDeviceIdHash($request);
                if (! $incomingHash || ! hash_equals((string) $rt->device_id_hash, $incomingHash)) {
                    $this->revokeFamily($rt->family_id);
                    AuditLogger::log(
                        $rt->user_id,
                        'security',
                        null,
                        'refresh_token_device_mismatch',
                        null,
                        $rt->family_id,
                        "IP: {$request->ip()}"
                    );

                    return ['error' => 'Identitas perangkat tidak cocok. Demi keamanan, silakan masuk kembali.'];
                }
            }

            $user = User::find($rt->user_id);
            $blockReason = $user ? $user->resolveAccountBlockReason() : 'Akun tidak ditemukan.';
            if (! $user || $blockReason !== null) {
                $this->revokeFamily($rt->family_id);

                return ['error' => $blockReason ?: 'Akun tidak aktif atau sedang ditangguhkan.'];
            }

            if ($user->role === 'partner_staff') {
                $activeStaff = PartnerStaff::where('user_id', $user->id)->where('is_active', true)->exists();
                if (! $activeStaff) {
                    $this->revokeFamily($rt->family_id);

                    return ['error' => 'Akses akun petugas/kasir Anda sedang dinonaktifkan.'];
                }
            }

            // Mark current refresh_token consumed (one-time use) and delete its prior short-lived access_token
            $rt->forceFill([
                'consumed_at' => now(),
                'last_used_at' => now(),
            ])->save();

            if ($rt->access_token_id) {
                PersonalAccessToken::where('id', $rt->access_token_id)->delete();
            }

            $tokenName = $rt->client_platform === 'android' || $rt->client_platform === 'ios' || $rt->client_platform === 'mobile'
                ? 'gratoz-mobile'
                : 'gratoz-spa';

            $session = $this->issueSession($user, $request, $tokenName, $rt->family_id, $rt->expires_at);

            return [
                'user' => $user,
                'session' => $session,
            ];
        });

        if (isset($result['error'])) {
            $this->unauthorized($result['error']);
        }

        return $result;
    }

    public function revokeFamily(string $familyId): void
    {
        $accessTokenIds = RefreshToken::where('family_id', $familyId)
            ->whereNotNull('access_token_id')
            ->pluck('access_token_id')
            ->all();

        RefreshToken::where('family_id', $familyId)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        if ($accessTokenIds !== []) {
            PersonalAccessToken::whereIn('id', $accessTokenIds)->delete();
        }
    }

    public function revokeCurrentSession(User $user, ?PersonalAccessToken $currentToken, ?string $plainRefreshToken = null): void
    {
        $familyIds = [];

        if ($currentToken) {
            $byAccess = RefreshToken::where('user_id', $user->id)
                ->where('access_token_id', $currentToken->id)
                ->pluck('family_id')
                ->all();
            $familyIds = array_merge($familyIds, $byAccess);
            $currentToken->delete();
        }

        if (is_string($plainRefreshToken) && trim($plainRefreshToken) !== '') {
            $byHash = RefreshToken::where('user_id', $user->id)
                ->where('token_hash', $this->hashRefreshToken(trim($plainRefreshToken)))
                ->pluck('family_id')
                ->all();
            $familyIds = array_merge($familyIds, $byHash);
        }

        foreach (array_unique($familyIds) as $familyId) {
            $this->revokeFamily($familyId);
        }
    }

    public function revokeAllUserSessions(User $user, ?PersonalAccessToken $keepAccessToken = null): void
    {
        $keepFamilyId = null;
        if ($keepAccessToken) {
            $keepFamilyId = RefreshToken::where('user_id', $user->id)
                ->where('access_token_id', $keepAccessToken->id)
                ->value('family_id');
        }

        RefreshToken::where('user_id', $user->id)
            ->when($keepFamilyId, fn ($q) => $q->where('family_id', '!=', $keepFamilyId))
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        $user->tokens()
            ->when($keepAccessToken, fn ($q) => $q->whereKeyNot($keepAccessToken->id))
            ->delete();
    }

    public function hashRefreshToken(string $plain): string
    {
        return hash_hmac('sha256', $plain, (string) config('app.key'));
    }

    private function extractDeviceIdHash(Request $request): ?string
    {
        $raw = trim((string) ($request->header('X-Gratoz-Device-Id') ?: $request->input('device_id', '')));
        if ($raw === '' || strlen($raw) < 16 || strlen($raw) > 128) {
            return null;
        }

        return hash_hmac('sha256', $raw, (string) config('app.key'));
    }

    private function resolveDeviceName(Request $request, string $clientPlatform): string
    {
        $explicit = trim((string) $request->input('device_name', ''));
        if ($explicit !== '') {
            return mb_substr($explicit, 0, 120);
        }

        $ua = strtolower((string) ($request->userAgent() ?? ''));
        if ($clientPlatform === 'android') {
            return 'Android App (GRATOZ)';
        }
        if ($clientPlatform === 'ios') {
            return 'iOS App (GRATOZ)';
        }
        if (str_contains($ua, 'edg/')) {
            return 'Microsoft Edge';
        }
        if (str_contains($ua, 'chrome')) {
            return 'Google Chrome';
        }
        if (str_contains($ua, 'firefox')) {
            return 'Mozilla Firefox';
        }
        if (str_contains($ua, 'safari')) {
            return 'Apple Safari';
        }

        return 'Web Browser';
    }

    private function unauthorized(string $message): never
    {
        throw new HttpResponseException(response()->json([
            'message' => $message,
        ], 401));
    }
}
