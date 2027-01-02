<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Mail\EmailVerificationMail;
use App\Models\AppNotification;
use App\Models\Favorite;
use App\Models\OtpCode;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerStaff;
use App\Models\RefreshToken;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\FirebaseAuthService;
use App\Services\PlayIntegrityService;
use App\Services\TokenSessionService;
use App\Services\TurnstileService;
use App\Support\AntiFraud;
use App\Support\SafeUpload;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public const LEGAL_POLICY_VERSION = '2026-12-v2';
    public const REFRESH_COOKIE_NAME = 'gratoz_rt';
    private const REFRESH_COOKIE_PATH = '/api/v1/auth';

    private function wantsHttpOnlyRefreshCookie(Request $request): bool
    {
        return $request->header('X-Gratoz-Cookie-Auth') === '1';
    }

    /**
     * @param  array<string, mixed>  $session
     */
    private function attachRefreshCookie(JsonResponse $response, array $session, Request $request): JsonResponse
    {
        $plainRefresh = isset($session['refresh_token']) && is_string($session['refresh_token'])
            ? $session['refresh_token']
            : '';
        if ($plainRefresh === '') {
            return $response;
        }

        $ttlSeconds = max(60, (int) ($session['session_expires_in'] ?? $session['refresh_expires_in'] ?? 2592000));
        $minutes = max(1, (int) ceil($ttlSeconds / 60));
        $secure = $request->isSecure() || app()->environment('production');

        return $response->withCookie(
            Cookie::make(
                self::REFRESH_COOKIE_NAME,
                $plainRefresh,
                $minutes,
                self::REFRESH_COOKIE_PATH,
                null,
                $secure,
                true,
                false,
                'lax'
            )
        );
    }

    private function forgetRefreshCookie(JsonResponse $response, Request $request): JsonResponse
    {
        $secure = $request->isSecure() || app()->environment('production');

        return $response->withCookie(
            Cookie::make(
                self::REFRESH_COOKIE_NAME,
                '',
                -2628000,
                self::REFRESH_COOKIE_PATH,
                null,
                $secure,
                true,
                false,
                'lax'
            )
        );
    }

    /**
     * @param  array<string, mixed>  $session
     */
    private function buildSessionResponse(
        string $message,
        array $session,
        User $user,
        Request $request,
    ): JsonResponse {
        if ($this->wantsHttpOnlyRefreshCookie($request)) {
            $publicSession = $session;
            unset($publicSession['refresh_token']);
            $publicSession['refresh_token_mode'] = 'http_only_cookie';

            $response = response()->json([
                'message' => $message,
                ...$publicSession,
                'user' => $this->formatUser($user),
            ]);

            return $this->attachRefreshCookie($response, $session, $request);
        }

        return response()->json([
            'message' => $message,
            ...$session,
            'user' => $this->formatUser($user),
        ]);
    }

    public function login(Request $request, TurnstileService $turnstile, PlayIntegrityService $playIntegrity, TokenSessionService $sessions): JsonResponse
    {
        $this->ensureGuestSession($request);
        $this->verifyClientProtection($request, $turnstile, $playIntegrity);

        $validated = $request->validate([
            'identifier' => ['required', 'email:rfc'],
            'password' => ['required', 'string'],
            'privacy_consent' => ['nullable', 'boolean'],
        ], [
            'identifier.required' => 'Email wajib diisi.',
            'identifier.email' => 'Gunakan alamat email yang valid untuk masuk.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        $identifier = mb_strtolower(trim($validated['identifier']));
        $user = User::where('email', $identifier)->first();

        if (! $user || ! $this->verifyPassword($user, $validated['password'])) {
            throw ValidationException::withMessages([
                'identifier' => ['Email atau password salah.'],
            ]);
        }

        if (Hash::needsRehash((string) $user->password)) {
            $user->forceFill(['password' => Hash::make($validated['password'])])->saveQuietly();
        }

        if ($user->resolveAccountBlockReason() !== null) {
            throw ValidationException::withMessages([
                'identifier' => ['Email atau password salah.'],
            ]);
        }

        if ($user->role === 'partner_staff') {
            $activeStaff = PartnerStaff::where('user_id', $user->id)->where('is_active', true)->exists();
            if (! $activeStaff) {
                throw ValidationException::withMessages([
                    'identifier' => ['Email atau password salah.'],
                ]);
            }
        }

        if ($user->email_verified_at === null && ! $user->is_verified) {
            return response()->json([
                'message' => 'Email Anda belum diverifikasi. Silakan klik tautan verifikasi yang dikirimkan ke email Anda.',
                'requires_email_verification' => true,
                'email' => $user->email,
            ], 403);
        }

        if (! $user->privacy_consent_at && ! $request->boolean('privacy_consent')) {
            return response()->json([
                'message' => 'Anda wajib membaca & menyetujui Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) sebelum masuk.',
                'requires_consent' => true,
            ], 428);
        }

        if ($request->boolean('privacy_consent') && (! $user->privacy_consent_at || $user->privacy_consent_version !== self::LEGAL_POLICY_VERSION)) {
            $user->forceFill([
                'privacy_consent_at' => now(),
                'terms_accepted_at' => now(),
                'privacy_consent_version' => self::LEGAL_POLICY_VERSION,
                'terms_version' => self::LEGAL_POLICY_VERSION,
                'privacy_consent_ip' => $request->ip(),
            ])->save();

            AuditLogger::log($user->id, 'user', $user->id, 'pdp_consent_accepted', null, self::LEGAL_POLICY_VERSION, 'Persetujuan UU PDP saat masuk dengan kata sandi');
        }

        $tokenName = $request->input('client_platform') === 'android' ? 'gratoz-mobile' : 'gratoz-spa';
        $session = $sessions->issueSession($user, $request, $tokenName);

        return $this->buildSessionResponse('Berhasil masuk ke GRATOZ.', $session, $user, $request);
    }

    public function firebaseGoogle(
        Request $request,
        FirebaseAuthService $firebase,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
        TokenSessionService $sessions,
    ): JsonResponse {
        return $this->handleFirebaseSocialAuth(
            $request,
            $firebase,
            $turnstile,
            $playIntegrity,
            $sessions,
            'google.com',
            'google',
            'Google'
        );
    }

    public function firebaseFacebook(
        Request $request,
        FirebaseAuthService $firebase,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
        TokenSessionService $sessions,
    ): JsonResponse {
        return $this->handleFirebaseSocialAuth(
            $request,
            $firebase,
            $turnstile,
            $playIntegrity,
            $sessions,
            'facebook.com',
            'facebook',
            'Facebook'
        );
    }

    public function firebaseMicrosoft(
        Request $request,
        FirebaseAuthService $firebase,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
        TokenSessionService $sessions,
    ): JsonResponse {
        return $this->handleFirebaseSocialAuth(
            $request,
            $firebase,
            $turnstile,
            $playIntegrity,
            $sessions,
            'microsoft.com',
            'microsoft',
            'Microsoft'
        );
    }

    public function firebaseGithub(
        Request $request,
        FirebaseAuthService $firebase,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
        TokenSessionService $sessions,
    ): JsonResponse {
        return $this->handleFirebaseSocialAuth(
            $request,
            $firebase,
            $turnstile,
            $playIntegrity,
            $sessions,
            'github.com',
            'github',
            'GitHub'
        );
    }

    /**
     * Exchange a short-lived GitHub OAuth authorization code for an access token
     * server-side so GITHUB_CLIENT_SECRET never ships inside mobile or web bundles.
     */
    public function exchangeGithubCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:256'],
            'redirect_uri' => ['nullable', 'url', 'max:255'],
        ]);

        $clientId = trim((string) config('services.github.client_id', ''));
        $clientSecret = trim((string) config('services.github.client_secret', ''));
        if ($clientId === '' || $clientSecret === '') {
            throw ValidationException::withMessages([
                'code' => ['Layanan masuk GitHub belum aktif di server.'],
            ]);
        }

        $configuredRedirect = trim((string) config('services.github.redirect_uri', ''));
        $allowedRedirects = array_values(array_filter(array_unique([
            'https://gratoz.com/__/auth/handler',
            'https://dev.gratoz.com/__/auth/handler',
            'https://gratoz.firebaseapp.com/__/auth/handler',
            $configuredRedirect,
        ])));

        $redirectUri = trim((string) ($validated['redirect_uri'] ?? ''));
        if ($redirectUri === '') {
            $redirectUri = $configuredRedirect !== '' ? $configuredRedirect : 'https://gratoz.com/__/auth/handler';
        } elseif (! in_array($redirectUri, $allowedRedirects, true)) {
            throw ValidationException::withMessages([
                'redirect_uri' => ['Alamat pengalihan GitHub tidak diizinkan.'],
            ]);
        }

        try {
            $res = Http::timeout(10)
                ->acceptJson()
                ->asForm()
                ->post('https://github.com/login/oauth/access_token', [
                    'client_id' => $clientId,
                    'client_secret' => $clientSecret,
                    'code' => $validated['code'],
                    'redirect_uri' => $redirectUri,
                ]);
        } catch (\Throwable) {
            throw ValidationException::withMessages([
                'code' => ['Gagal terhubung ke layanan GitHub. Silakan coba lagi.'],
            ]);
        }

        $accessToken = is_array($res->json()) ? ($res->json('access_token') ?? null) : null;
        if (! $res->successful() || ! is_string($accessToken) || trim($accessToken) === '') {
            throw ValidationException::withMessages([
                'code' => ['Sesi login GitHub kedaluwarsa atau tidak valid. Silakan ulangi.'],
            ]);
        }

        return response()->json([
            'access_token' => trim($accessToken),
        ]);
    }

    /**
     * Map social provider key to its Firebase provider ID, display label, and user columns.
     *
     * @return array{expected_provider: string, label: string, uid_col: string, email_col: string}
     */
    private function socialProviderMeta(string $providerKey): array
    {
        return match ($providerKey) {
            'facebook' => [
                'expected_provider' => 'facebook.com',
                'label' => 'Facebook',
                'uid_col' => 'facebook_uid',
                'email_col' => 'facebook_email',
            ],
            'microsoft' => [
                'expected_provider' => 'microsoft.com',
                'label' => 'Microsoft',
                'uid_col' => 'microsoft_uid',
                'email_col' => 'microsoft_email',
            ],
            'github' => [
                'expected_provider' => 'github.com',
                'label' => 'GitHub',
                'uid_col' => 'github_uid',
                'email_col' => 'github_email',
            ],
            default => [
                'expected_provider' => 'google.com',
                'label' => 'Google',
                'uid_col' => 'google_uid',
                'email_col' => 'google_email',
            ],
        };
    }

    public function firebaseMobileHandoff(
        Request $request,
        FirebaseAuthService $firebase,
    ): JsonResponse {
        $validated = $request->validate([
            'id_token' => ['required', 'string', 'max:8192'],
            'mobile_state' => ['required', 'string', 'regex:/^[A-Za-z0-9_-]{16,64}$/'],
            'oauth_access_token' => ['nullable', 'string', 'max:2048'],
        ]);

        $claims = $firebase->verifyIdToken($validated['id_token']);
        $handoffCode = bin2hex(random_bytes(32));

        \Illuminate\Support\Facades\Cache::put(
            'firebase_mobile_handoff:'.hash('sha256', $handoffCode),
            [
                'claims' => $claims,
                'oauth_access_token' => $validated['oauth_access_token'] ?? null,
                'state_hash' => hash('sha256', (string) $validated['mobile_state']),
            ],
            90
        );

        $providerName = match ($claims['provider']) {
            'facebook.com' => 'facebook',
            'microsoft.com' => 'microsoft',
            'github.com' => 'github',
            default => 'google',
        };

        return response()->json([
            'handoff_code' => $handoffCode,
            'provider' => $providerName,
        ]);
    }

    public function linkSocialAccount(
        Request $request,
        FirebaseAuthService $firebase,
    ): JsonResponse {
        $user = $request->user();
        $validated = $request->validate([
            'provider' => ['required', 'in:google,facebook,microsoft,github'],
            'id_token' => ['nullable', 'string', 'max:8192'],
            'handoff_code' => ['nullable', 'string', 'max:128'],
            'handoff_state' => ['nullable', 'string', 'max:64'],
            'oauth_access_token' => ['nullable', 'string', 'max:2048'],
        ]);

        $providerKey = $validated['provider'];
        $meta = $this->socialProviderMeta($providerKey);
        $expectedProvider = $meta['expected_provider'];
        $providerLabel = $meta['label'];
        $uidCol = $meta['uid_col'];
        $emailCol = $meta['email_col'];
        $oauthAccessToken = ! empty($validated['oauth_access_token']) ? (string) $validated['oauth_access_token'] : null;

        if (! empty($validated['handoff_code'])) {
            if (empty($validated['handoff_state'])) {
                throw ValidationException::withMessages([
                    'handoff_code' => ['Parameter state otorisasi mobile wajib disertakan.'],
                ]);
            }
            $cachedHandoff = \Illuminate\Support\Facades\Cache::pull(
                'firebase_mobile_handoff:'.hash('sha256', (string) $validated['handoff_code'])
            );
            if (
                ! is_array($cachedHandoff)
                || ! is_array($cachedHandoff['claims'] ?? null)
                || ! hash_equals((string) ($cachedHandoff['state_hash'] ?? ''), hash('sha256', (string) $validated['handoff_state']))
                || (($cachedHandoff['claims']['provider'] ?? '') !== $expectedProvider)
            ) {
                throw ValidationException::withMessages([
                    'handoff_code' => ['Sesi penautan '.$providerLabel.' tidak valid atau sudah kedaluwarsa. Silakan ulangi.'],
                ]);
            }
            $claims = $cachedHandoff['claims'];
            $oauthAccessToken = $oauthAccessToken ?: ($cachedHandoff['oauth_access_token'] ?? null);
        } else {
            $claims = $firebase->verifyIdToken($validated['id_token'] ?? null, $expectedProvider);
        }

        $conflictExists = User::where('id', '!=', $user->id)
            ->where(function ($q) use ($uidCol, $claims) {
                $q->where($uidCol, $claims['uid'])
                    ->orWhere('firebase_uid', $claims['uid']);
            })
            ->exists();

        if ($conflictExists) {
            throw ValidationException::withMessages([
                'provider' => ["Akun {$providerLabel} ini sudah tertaut ke akun GRATOZ lain."],
            ]);
        }

        $resolvedAvatarUrl = $this->resolveSocialAvatarUrl($request, $claims, $oauthAccessToken, $providerKey);

        DB::transaction(function () use ($user, $claims, $uidCol, $emailCol, $providerKey, $providerLabel, $resolvedAvatarUrl) {
            $updates = [
                $uidCol => $claims['uid'],
            ];

            if (($claims['email_verified'] ?? false) === true && ! empty($claims['email'])) {
                $updates[$emailCol] = $claims['email'];
                if (empty($user->email) && ! User::where('id', '!=', $user->id)->where('email', $claims['email'])->exists()) {
                    $updates['email'] = $claims['email'];
                }
                if (! $user->email_verified_at) {
                    $updates['email_verified_at'] = now();
                    $updates['is_verified'] = true;
                }
            }

            if (empty($user->firebase_uid)) {
                $updates['firebase_uid'] = $claims['uid'];
            }

            $hasStaleFbSilhouetteUrl = is_string($user->avatar_url) && str_starts_with($user->avatar_url, 'https://graph.facebook.com/');
            if ($resolvedAvatarUrl !== null && (empty($user->avatar_url) || $hasStaleFbSilhouetteUrl || str_contains((string) $user->avatar_url, 'fbsbx.com'))) {
                $updates['avatar_url'] = $resolvedAvatarUrl;
            } elseif ($resolvedAvatarUrl === null && $hasStaleFbSilhouetteUrl) {
                $updates['avatar_url'] = null;
            }

            $user->forceFill($updates)->save();

            AuditLogger::log(
                $user->id,
                'user',
                $user->id,
                "{$providerKey}_account_bound",
                null,
                $providerKey,
                "Menautkan akun {$providerLabel} ke profil GRATOZ"
            );
        });

        return response()->json([
            'message' => "Akun {$providerLabel} berhasil ditautkan.",
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    public function unlinkSocialAccount(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Akun sosial yang sudah ditautkan bersifat permanen dan tidak dapat dilepas demi keamanan akun.',
        ], 403);
    }

    private function handleFirebaseSocialAuth(
        Request $request,
        FirebaseAuthService $firebase,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
        TokenSessionService $sessions,
        string $expectedProvider,
        string $providerKey,
        string $providerLabel,
    ): JsonResponse {
        $this->ensureGuestSession($request);

        $validated = $request->validate([
            'id_token' => ['nullable', 'string', 'max:8192'],
            'handoff_code' => ['nullable', 'string', 'max:128'],
            'handoff_state' => ['nullable', 'string', 'max:64'],
            'oauth_access_token' => ['nullable', 'string', 'max:2048'],
            'city' => ['nullable', 'string', 'max:80'],
            'privacy_consent' => ['nullable', 'boolean'],
            'consent_challenge' => ['nullable', 'string', 'max:128'],
        ]);

        $viaHandoff = false;
        $claims = null;
        $oauthAccessToken = ! empty($validated['oauth_access_token']) ? (string) $validated['oauth_access_token'] : null;

        if (! empty($validated['handoff_code'])) {
            $viaHandoff = true;
            if (empty($validated['handoff_state'])) {
                throw ValidationException::withMessages([
                    'handoff_code' => ['Parameter state otorisasi mobile wajib disertakan.'],
                ]);
            }
            $cachedHandoff = \Illuminate\Support\Facades\Cache::pull(
                'firebase_mobile_handoff:'.hash('sha256', (string) $validated['handoff_code'])
            );
            if (
                ! is_array($cachedHandoff)
                || ! is_array($cachedHandoff['claims'] ?? null)
                || ! hash_equals((string) ($cachedHandoff['state_hash'] ?? ''), hash('sha256', (string) $validated['handoff_state']))
                || (($cachedHandoff['claims']['provider'] ?? '') !== $expectedProvider)
            ) {
                throw ValidationException::withMessages([
                    'handoff_code' => ['Sesi login '.$providerLabel.' tidak valid atau sudah kedaluwarsa. Silakan ulangi.'],
                ]);
            }
            $claims = $cachedHandoff['claims'];
            $oauthAccessToken = $oauthAccessToken ?: ($cachedHandoff['oauth_access_token'] ?? null);
        } elseif ($request->boolean('privacy_consent') && ! empty($validated['consent_challenge']) && empty($validated['id_token'])) {
            $consentClaims = \Illuminate\Support\Facades\Cache::pull(
                'pdp_consent_claims:'.hash('sha256', (string) $validated['consent_challenge'])
            );
            if (! is_array($consentClaims) || (($consentClaims['provider'] ?? '') !== $expectedProvider)) {
                throw ValidationException::withMessages([
                    'id_token' => ['Sesi persetujuan login '.$providerLabel.' sudah berakhir. Silakan masuk ulang.'],
                ]);
            }
            $oauthAccessToken = $oauthAccessToken ?: ($consentClaims['_oauth_access_token'] ?? null);
            unset($consentClaims['_oauth_access_token']);
            $claims = $consentClaims;
            $viaHandoff = true;
        } else {
            $claims = $firebase->verifyIdToken($validated['id_token'] ?? null, $expectedProvider);
        }

        // Allow single-use consent_challenge after initial Turnstile/PlayIntegrity-verified 428 prompt
        $challengeOk = false;
        if ($request->boolean('privacy_consent') && ! empty($validated['consent_challenge'])) {
            $challengeKey = 'pdp_consent_challenge:'.hash('sha256', (string) $validated['consent_challenge']);
            $cached = \Illuminate\Support\Facades\Cache::pull($challengeKey);
            if (is_array($cached) && hash_equals((string) ($cached['uid_hash'] ?? ''), hash('sha256', $claims['uid']))) {
                $challengeOk = true;
            }
        }

        if (! $challengeOk && ! $viaHandoff) {
            $this->verifyClientProtection($request, $turnstile, $playIntegrity);
        } elseif (! $challengeOk && $viaHandoff) {
            if ($playIntegrity->isEnabled() && ($request->input('client_platform') === 'android' || $request->filled('play_integrity_token'))) {
                $playIntegrity->verify(
                    $request->input('play_integrity_token'),
                    $request->input('play_integrity_nonce'),
                    $request->ip(),
                    true
                );
            }
        }

        $providerMeta = $this->socialProviderMeta($providerKey);
        $providerUidCol = $providerMeta['uid_col'];
        $providerEmailCol = $providerMeta['email_col'];

        $user = User::where($providerUidCol, $claims['uid'])
            ->orWhere('firebase_uid', $claims['uid'])
            ->first();
        if (! $user && ! empty($claims['email']) && $claims['email_verified'] === true) {
            $user = User::where('email', $claims['email'])->first();
        }

        if ($user) {
            $blockReason = $user->resolveAccountBlockReason();
            if ($blockReason !== null) {
                throw ValidationException::withMessages([
                    'id_token' => [$blockReason],
                ]);
            }
        }

        if ($user && $user->role === 'partner_staff') {
            $activeStaff = PartnerStaff::where('user_id', $user->id)->where('is_active', true)->exists();
            if (! $activeStaff) {
                throw ValidationException::withMessages([
                    'id_token' => ['Akses akun petugas/kasir Anda sedang dinonaktifkan oleh pemilik mitra.'],
                ]);
            }
        }

        $consentAccepted = $request->boolean('privacy_consent');

        // Zero-token / zero-account creation before explicit UU PDP Terms & Privacy acceptance
        if ((! $user && ! $consentAccepted) || ($user && ! $user->privacy_consent_at && ! $consentAccepted)) {
            $challenge = bin2hex(random_bytes(24));
            \Illuminate\Support\Facades\Cache::put(
                'pdp_consent_challenge:'.hash('sha256', $challenge),
                ['uid_hash' => hash('sha256', $claims['uid']), 'ip' => $request->ip()],
                600
            );
            if ($viaHandoff) {
                \Illuminate\Support\Facades\Cache::put(
                    'pdp_consent_claims:'.hash('sha256', $challenge),
                    [
                        ...$claims,
                        '_oauth_access_token' => $oauthAccessToken,
                    ],
                    600
                );
            }

            return response()->json([
                'message' => 'Anda wajib membaca & menyetujui Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) sebelum masuk.',
                'requires_consent' => true,
                'consent_challenge' => $challenge,
            ], 428);
        }

        $resolvedAvatarUrl = $this->resolveSocialAvatarUrl($request, $claims, $oauthAccessToken, $providerKey);

        $isNewUser = false;
        $user = DB::transaction(function () use ($user, $claims, $validated, $request, $consentAccepted, $providerKey, $providerLabel, $providerUidCol, $providerEmailCol, $resolvedAvatarUrl, &$isNewUser): User {
            if (! $user) {
                $isNewUser = true;
                $claimsEmail = ! empty($claims['email']) ? mb_strtolower(trim((string) $claims['email'])) : null;
                $emailExists = $claimsEmail !== null && User::where('email', $claimsEmail)->exists();
                $canAutoVerifySocialEmail = $claimsEmail !== null && (
                    ($claims['email_verified'] ?? false) === true
                    || (in_array($providerKey, ['facebook', 'github'], true) && ! $emailExists)
                );
                $assignEmail = ($canAutoVerifySocialEmail && ! $emailExists) ? $claimsEmail : null;

                $created = User::create([
                    'name' => $claims['name'],
                    'email' => $assignEmail,
                    'email_verified_at' => $assignEmail !== null ? now() : null,
                    'phone' => null,
                    'password' => null,
                    'role' => 'member',
                    'city' => trim((string) ($validated['city'] ?? 'Bekasi')) ?: 'Bekasi',
                    'avatar_url' => $resolvedAvatarUrl,
                    'is_verified' => true,
                    'account_status' => 'active',
                    'firebase_uid' => $claims['uid'],
                    $providerUidCol => $claims['uid'],
                    $providerEmailCol => $canAutoVerifySocialEmail ? $claimsEmail : null,
                    'auth_provider' => $providerKey,
                    'privacy_consent_at' => now(),
                    'terms_accepted_at' => now(),
                    'privacy_consent_version' => self::LEGAL_POLICY_VERSION,
                    'terms_version' => self::LEGAL_POLICY_VERSION,
                    'privacy_consent_ip' => $request->ip(),
                ]);

                AuditLogger::log(
                    $created->id,
                    'user',
                    $created->id,
                    'pdp_consent_accepted',
                    null,
                    self::LEGAL_POLICY_VERSION,
                    "Persetujuan UU PDP saat daftar via {$providerLabel} Firebase"
                );

                AppNotification::create([
                    'user_id' => $created->id,
                    'type' => 'system',
                    'title' => 'Selamat datang di GRATOZ!',
                    'body' => "Akun {$providerLabel} Anda terhubung secara aman. Mulai jelajahi penawaran FOOD & FUN gratis.",
                    'data' => [],
                ]);

                return $created;
            }

            $updates = [];
            if ($user->{$providerUidCol} !== $claims['uid']) {
                $updates[$providerUidCol] = $claims['uid'];
                if ($user->auth_provider === 'local' || empty($user->auth_provider)) {
                    $updates['auth_provider'] = $providerKey;
                }
            }
            if (empty($user->firebase_uid)) {
                $updates['firebase_uid'] = $claims['uid'];
            }
            if (($claims['email_verified'] ?? false) === true && ! empty($claims['email']) && $user->{$providerEmailCol} !== $claims['email']) {
                $updates[$providerEmailCol] = $claims['email'];
            }
            if (! empty($user->email) && ! $user->email_verified_at && in_array($providerKey, ['google', 'facebook', 'github', 'microsoft'], true)) {
                if (($claims['email_verified'] ?? false) === true || mb_strtolower((string) $user->email) === mb_strtolower((string) ($claims['email'] ?? ''))) {
                    $updates['email_verified_at'] = now();
                    $updates['is_verified'] = true;
                }
            }
            $hasStaleFbSilhouetteUrl = is_string($user->avatar_url) && str_starts_with($user->avatar_url, 'https://graph.facebook.com/');
            if ($resolvedAvatarUrl !== null && (empty($user->avatar_url) || $hasStaleFbSilhouetteUrl || str_contains((string) $user->avatar_url, 'fbsbx.com'))) {
                $updates['avatar_url'] = $resolvedAvatarUrl;
            } elseif ($resolvedAvatarUrl === null && $hasStaleFbSilhouetteUrl) {
                $updates['avatar_url'] = null;
            }
            if ($consentAccepted && (! $user->privacy_consent_at || $user->privacy_consent_version !== self::LEGAL_POLICY_VERSION)) {
                $updates['privacy_consent_at'] = now();
                $updates['terms_accepted_at'] = now();
                $updates['privacy_consent_version'] = self::LEGAL_POLICY_VERSION;
                $updates['terms_version'] = self::LEGAL_POLICY_VERSION;
                $updates['privacy_consent_ip'] = $request->ip();
            }

            if ($updates !== []) {
                $user->forceFill($updates)->save();
                if (isset($updates[$providerUidCol])) {
                    AuditLogger::log($user->id, 'user', $user->id, "{$providerKey}_account_linked", null, $providerKey, "Tautan akun {$providerLabel} terverifikasi");
                }
                if (isset($updates['privacy_consent_at'])) {
                    AuditLogger::log($user->id, 'user', $user->id, 'pdp_consent_accepted', null, self::LEGAL_POLICY_VERSION, "Persetujuan UU PDP saat masuk {$providerLabel} Firebase");
                }
            }

            return $user;
        });

        $tokenName = $request->input('client_platform') === 'android' ? 'gratoz-mobile' : 'gratoz-spa';
        $session = $sessions->issueSession($user, $request, $tokenName);

        return $this->buildSessionResponse(
            $isNewUser
                ? "Akun {$providerLabel} berhasil terdaftar & masuk ke GRATOZ."
                : "Berhasil masuk dengan akun {$providerLabel}.",
            $session,
            $user,
            $request
        );
    }

    /**
     * Resolve a real, non-expiring social avatar URL.
     * Facebook Graph URLs without an OAuth access_token render an anonymous grey silhouette,
     * so when an access token is provided we fetch via Graph API and persist as local WebP.
     *
     * @param  array<string, mixed>  $claims
     */
    private function resolveSocialAvatarUrl(
        Request $request,
        array $claims,
        ?string $oauthAccessToken,
        string $providerKey,
    ): ?string {
        $rawPicture = ! empty($claims['picture']) && is_string($claims['picture'])
            ? $claims['picture']
            : null;

        if ($providerKey === 'microsoft') {
            if (! empty($oauthAccessToken)) {
                try {
                    $msRes = Http::timeout(5)
                        ->withToken($oauthAccessToken)
                        ->get('https://graph.microsoft.com/v1.0/me/photo/$value');
                    if ($msRes->successful() && strlen($msRes->body()) >= 64) {
                        return SafeUpload::storeImageFromBytes(
                            $request,
                            $msRes->body(),
                            'avatars',
                            'avatar-ms-'.substr(hash('sha256', (string) ($claims['uid'] ?? 'ms')), 0, 12),
                            'avatar',
                            2 * 1024 * 1024,
                            512,
                            512,
                            88
                        );
                    }
                } catch (\Throwable) {
                    // Non-blocking: fall back cleanly if Microsoft Graph photo is missing or unreachable
                }
            }

            return $rawPicture;
        }

        if ($providerKey !== 'facebook') {
            return $rawPicture;
        }

        if (! empty($oauthAccessToken)) {
            try {
                $metaRes = Http::timeout(5)->get('https://graph.facebook.com/v20.0/me/picture', [
                    'width' => 400,
                    'height' => 400,
                    'redirect' => 'false',
                    'access_token' => $oauthAccessToken,
                ]);

                if ($metaRes->successful()) {
                    $data = $metaRes->json('data');
                    $picUrl = is_array($data) ? ($data['url'] ?? null) : null;
                    $isSilhouette = is_array($data) ? (bool) ($data['is_silhouette'] ?? true) : true;

                    if (
                        ! $isSilhouette
                        && is_string($picUrl)
                        && str_starts_with($picUrl, 'https://')
                        && ($host = strtolower((string) parse_url($picUrl, PHP_URL_HOST)))
                        && (str_ends_with($host, '.fbcdn.net') || str_ends_with($host, '.fbsbx.com') || str_ends_with($host, '.facebook.com'))
                    ) {
                        $imgRes = Http::timeout(5)->get($picUrl);
                        if ($imgRes->successful() && strlen($imgRes->body()) >= 64) {
                            return SafeUpload::storeImageFromBytes(
                                $request,
                                $imgRes->body(),
                                'avatars',
                                'avatar-fb-'.substr(hash('sha256', (string) ($claims['uid'] ?? 'fb')), 0, 12),
                                'avatar',
                                2 * 1024 * 1024,
                                512,
                                512,
                                88
                            );
                        }
                    }

                    if ($isSilhouette) {
                        return null;
                    }
                }
            } catch (\Throwable) {
                // Non-blocking: fall back cleanly if Facebook Graph CDN is slow or unreachable
            }
        }

        if ($rawPicture !== null && str_starts_with($rawPicture, 'https://graph.facebook.com/')) {
            return null;
        }

        return $rawPicture;
    }

    /**
     * Exchange a single-use rotating refresh_token for a new short-lived access_token + fresh refresh_token.
     */
    public function refresh(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $rawBodyToken = $request->input('refresh_token');
        $rawCookieToken = $request->cookie(self::REFRESH_COOKIE_NAME);
        $incomingToken = is_string($rawBodyToken) && trim($rawBodyToken) !== ''
            ? trim($rawBodyToken)
            : (is_string($rawCookieToken) ? trim($rawCookieToken) : '');

        if ($incomingToken === '' || strlen($incomingToken) > 255) {
            if ($this->wantsHttpOnlyRefreshCookie($request)) {
                return $this->forgetRefreshCookie(
                    response()->json(['message' => 'Sesi tidak ditemukan. Silakan masuk kembali.'], 401),
                    $request
                );
            }
            $request->validate([
                'refresh_token' => ['required', 'string', 'max:255'],
            ]);
        }

        try {
            $rotated = $sessions->rotate($incomingToken, $request);
        } catch (HttpResponseException $e) {
            if ($this->wantsHttpOnlyRefreshCookie($request)) {
                $resp = $e->getResponse();
                if ($resp instanceof JsonResponse) {
                    $this->forgetRefreshCookie($resp, $request);
                }
            }
            throw $e;
        }

        return $this->buildSessionResponse('Sesi diperbarui.', $rotated['session'], $rotated['user'], $request);
    }

    public function playIntegrityChallenge(Request $request, PlayIntegrityService $playIntegrity): JsonResponse
    {
        $purpose = trim((string) $request->input('purpose', 'auth'));
        if (! in_array($purpose, ['auth', 'wallet_topup', 'voucher_claim'], true)) {
            $purpose = 'auth';
        }

        $nonce = $playIntegrity->issueNonce($purpose, $request->ip());

        return response()->json([
            'enabled' => $playIntegrity->isEnabled(),
            'cloud_project_number' => (string) config('services.play_integrity.cloud_project_number', ''),
            'package_name' => (string) config('services.play_integrity.package_name', ''),
            'nonce' => $nonce,
            'expires_in' => (int) config('services.play_integrity.nonce_ttl', 300),
        ]);
    }

    private function ensureGuestSession(Request $request): void
    {
        $bearer = $request->bearerToken();
        if (! $bearer) {
            return;
        }

        $accessToken = PersonalAccessToken::findToken($bearer);
        $user = $accessToken?->tokenable;
        if ($accessToken && $user instanceof User && $user->resolveAccountBlockReason() === null) {
            abort(403, 'Anda sudah masuk ke akun GRATOZ. Silakan keluar terlebih dahulu sebelum masuk atau mendaftar akun lain.');
        }
    }

    private function verifyClientProtection(
        Request $request,
        TurnstileService $turnstile,
        PlayIntegrityService $playIntegrity,
    ): void {
        $isAndroid = $request->input('client_platform') === 'android';

        if ($playIntegrity->isEnabled() && ($isAndroid || $request->filled('play_integrity_token'))) {
            $result = $playIntegrity->verify(
                $request->input('play_integrity_token'),
                $request->input('play_integrity_nonce'),
                $request->ip(),
                true
            );
            if (! empty($result['verified'])) {
                return;
            }
        }

        $turnstile->verify($request->input('cf_turnstile_token'), $request->ip());
    }

    public function forgotPassword(Request $request, TurnstileService $turnstile): JsonResponse
    {
        $turnstile->verify($request->input('cf_turnstile_token'), $request->ip());

        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:150'],
        ]);

        [$identifier, $channel] = $this->normalizeAndValidateIdentifier($validated['identifier']);

        $user = User::where('email', $identifier)->first();

        // Constant-work code generation so response timing does not leak account existence
        $code = (string) random_int(100000, 999999);
        $hashedCode = $this->hashOtpCode($code);
        $resetChannel = 'password_reset:'.$channel;

        if ($user && $user->resolveAccountBlockReason() === null) {
            OtpCode::where('identifier', $identifier)
                ->where('channel', $resetChannel)
                ->whereNull('consumed_at')
                ->delete();

            OtpCode::create([
                'identifier' => $identifier,
                'channel' => $resetChannel,
                'code' => $hashedCode,
                'expires_at' => now()->addMinutes(10),
            ]);

            RateLimiter::clear($this->passwordResetAttemptKey($identifier));
            AuditLogger::log($user->id, 'user', $user->id, 'password_reset_requested', null, $channel, 'Permintaan reset kata sandi');
        }

        // Always respond identically whether email is registered or not (anti-enumeration)
        $payload = [
            'message' => 'Jika email tersebut terdaftar, kode verifikasi reset kata sandi telah dikirim.',
            'channel' => $channel,
            'identifier' => $identifier,
            'expires_in_seconds' => 600,
        ];

        if (app()->environment('testing') && $user && $user->resolveAccountBlockReason() === null) {
            $payload['demo_otp'] = $code;
        }

        return response()->json($payload);
    }

    public function resetPassword(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:150'],
            'code' => ['required', 'string', 'size:6'],
            'password' => ['required', 'string', 'min:8', 'max:128', 'confirmed'],
        ]);

        [$identifier, $channel] = $this->normalizeAndValidateIdentifier($validated['identifier']);
        $attemptKey = $this->passwordResetAttemptKey($identifier);

        if (RateLimiter::tooManyAttempts($attemptKey, 5)) {
            OtpCode::where('identifier', $identifier)
                ->where('channel', 'password_reset:'.$channel)
                ->whereNull('consumed_at')
                ->delete();
            $seconds = RateLimiter::availableIn($attemptKey);

            return response()->json([
                'message' => "Terlalu banyak percobaan kode reset. Coba lagi dalam {$seconds} detik.",
            ], 429);
        }

        $resetChannel = 'password_reset:'.$channel;
        $otp = OtpCode::where('identifier', $identifier)
            ->where('channel', $resetChannel)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        $expectedHash = $this->hashOtpCode($validated['code']);
        $user = User::where('email', $identifier)->first();

        $valid = $otp
            && hash_equals((string) $otp->code, $expectedHash)
            && $user
            && $user->resolveAccountBlockReason() === null;

        if (! $valid) {
            RateLimiter::hit($attemptKey, 600);
            throw ValidationException::withMessages([
                'code' => ['Kode verifikasi reset kata sandi tidak valid atau sudah kedaluwarsa.'],
            ]);
        }

        RateLimiter::clear($attemptKey);
        $otp->update(['consumed_at' => now()]);

        $user->forceFill([
            'password' => Hash::make($validated['password']),
        ])->save();

        // Revoke all active sessions on password reset (OWASP Session Management)
        $sessions->revokeAllUserSessions($user);

        AuditLogger::log($user->id, 'user', $user->id, 'password_reset_completed', null, 'reset', 'Pengguna berhasil mereset kata sandi dan seluruh sesi lama dicabut');

        return response()->json([
            'message' => 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.',
        ]);
    }

    public function register(Request $request, TurnstileService $turnstile, PlayIntegrityService $playIntegrity): JsonResponse
    {
        $this->ensureGuestSession($request);
        $this->verifyClientProtection($request, $turnstile, $playIntegrity);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'city' => ['nullable', 'string', 'max:80'],
            'account_type' => ['nullable', 'in:member,partner'],
            'business_name' => ['required_if:account_type,partner', 'nullable', 'string', 'max:150'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'category_focus' => ['nullable', 'in:food,fun,both'],
            'branch_address' => ['nullable', 'string', 'max:255'],
            'privacy_consent' => ['required', 'accepted'],
        ], [
            'email.required' => 'Email wajib diisi untuk pendaftaran akun.',
            'email.email' => 'Gunakan alamat email yang valid.',
            'email.unique' => 'Data pendaftaran tidak dapat diproses. Silakan periksa kembali email atau gunakan akun yang sudah ada.',
            'phone.unique' => 'Data pendaftaran tidak dapat diproses. Silakan periksa kembali nomor HP atau gunakan akun yang sudah ada.',
            'privacy_consent.required' => 'Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi (UU PDP).',
            'privacy_consent.accepted' => 'Anda wajib mencentang persetujuan Syarat & Ketentuan serta Kebijakan Privasi (UU PDP).',
        ]);

        $normalizedEmail = mb_strtolower(trim($validated['email']));
        if (AntiFraud::isDisposableEmail($normalizedEmail)) {
            throw ValidationException::withMessages([
                'email' => ['Gunakan alamat email pribadi atau bisnis permanen. Email sekali pakai (disposable/temporary mail) tidak diizinkan.'],
            ]);
        }

        $canonicalEmail = AntiFraud::canonicalEmail($normalizedEmail);
        if ($canonicalEmail !== null && User::where('canonical_email', $canonicalEmail)->exists()) {
            AuditLogger::log(null, 'security', null, 'sybil_alias_registration_blocked', null, $canonicalEmail, "IP: {$request->ip()}");
            throw ValidationException::withMessages([
                'email' => ['Data pendaftaran tidak dapat diproses. Silakan periksa kembali email atau gunakan akun yang sudah ada.'],
            ]);
        }

        $isPartner = ($validated['account_type'] ?? 'member') === 'partner';
        if ($isPartner) {
            $flagEval = app(\App\Services\FeatureFlagService::class)->evaluate('partner_registration', null);
            if (! $flagEval['enabled']) {
                return response()->json([
                    'message' => $flagEval['maintenance_message'] ?: 'Pendaftaran mitra sedang dinonaktifkan sementara.',
                    'feature_key' => 'partner_registration',
                    'feature_restricted' => true,
                ], 503);
            }
        }

        $user = User::create([
            'name' => $validated['name'],
            'email' => $normalizedEmail,
            'email_verified_at' => null,
            'phone' => null,
            'password' => Hash::make($validated['password']),
            'role' => $isPartner ? 'partner_owner' : 'member',
            'city' => $validated['city'] ?? 'Bekasi',
            'is_verified' => false,
            'auth_provider' => 'local',
            'privacy_consent_at' => now(),
            'terms_accepted_at' => now(),
            'privacy_consent_version' => self::LEGAL_POLICY_VERSION,
            'terms_version' => self::LEGAL_POLICY_VERSION,
            'privacy_consent_ip' => $request->ip(),
        ]);

        AuditLogger::log($user->id, 'user', $user->id, 'pdp_consent_accepted', null, self::LEGAL_POLICY_VERSION, 'Persetujuan UU PDP saat registrasi akun');

        if ($isPartner) {
            $slug = Str::slug($validated['business_name']) . '-' . Str::lower(Str::random(4));
            $partner = Partner::create([
                'owner_id' => $user->id,
                'name' => $validated['business_name'],
                'slug' => $slug,
                'category_focus' => $validated['category_focus'] ?? 'food',
                'business_type' => $validated['business_type'] ?? 'Restoran',
                'description' => 'Mitra usaha baru di ekosistem GRATOZ.',
                'phone' => $validated['phone'] ?? null,
                'status' => 'active',
            ]);

            PartnerBranch::create([
                'partner_id' => $partner->id,
                'name' => $validated['business_name'] . ' — Cabang Utama',
                'branch_code' => 'GRZ-' . random_int(10000, 99999),
                'address' => ($validated['branch_address'] ?? null) ?: 'Jl. Utama Kota ' . ($validated['city'] ?? 'Bekasi'),
                'city' => $validated['city'] ?? 'Bekasi',
                'operating_hours' => '10:00 - 22:00',
                'latitude' => -6.2416,
                'longitude' => 106.9924,
                'distance_km' => 1.0,
                'is_active' => true,
            ]);

            AuditLogger::log($user->id, 'partner', $partner->id, 'partner_registered', null, 'active', 'Pendaftaran mitra mandiri');
        }

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'system',
            'title' => $isPartner ? 'Verifikasi Email Akun GRATOZ Business' : 'Verifikasi Email Akun GRATOZ',
            'body' => 'Klik tautan verifikasi yang telah kami kirimkan ke email Anda untuk mengaktifkan akun.',
            'data' => [],
        ]);

        $this->issueEmailVerificationToken($user, $request);

        return response()->json([
            'message' => 'Pendaftaran berhasil! Tautan verifikasi email telah dikirim ke ' . $user->email . '. Silakan cek email Anda dan klik tautan verifikasi sebelum masuk.',
            'requires_email_verification' => true,
            'email' => $user->email,
            'user' => $this->formatUser($user),
        ], 201);
    }

    public function verifyEmailLink(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uid' => ['required', 'string', 'max:64'],
            'token' => ['required', 'string', 'min:16', 'max:128'],
        ], [
            'uid.required' => 'Tautan verifikasi tidak lengkap.',
            'token.required' => 'Tautan verifikasi tidak lengkap.',
        ]);

        $user = User::where('uid', trim($validated['uid']))->first();
        if (! $user || $user->resolveAccountBlockReason() !== null || empty($user->email)) {
            return response()->json([
                'status' => 'failed',
                'message' => 'Verifikasi gagal. Tautan verifikasi tidak valid atau akun tidak ditemukan.',
            ], 422);
        }

        if ($user->email_verified_at !== null) {
            if (! $user->is_verified) {
                $user->forceFill(['is_verified' => true])->saveQuietly();
            }

            return response()->json([
                'status' => 'already_verified',
                'message' => 'Email Anda sudah terverifikasi sebelumnya. Silakan masuk ke akun GRATOZ.',
                'email' => $user->email,
            ]);
        }

        $otp = OtpCode::where('identifier', mb_strtolower(trim($user->email)))
            ->where('channel', 'email_verify')
            ->whereNull('consumed_at')
            ->orderByDesc('id')
            ->first();

        $tokenHash = hash('sha256', trim($validated['token']));

        if (! $otp || $otp->expires_at->isPast() || ! hash_equals((string) $otp->code, $tokenHash)) {
            return response()->json([
                'status' => 'failed',
                'message' => 'Verifikasi email gagal atau tautan sudah kedaluwarsa. Silakan kirim ulang tautan verifikasi.',
            ], 422);
        }

        DB::transaction(function () use ($otp, $user): void {
            $otp->forceFill(['consumed_at' => now()])->save();
            $user->forceFill([
                'email_verified_at' => now(),
                'is_verified' => true,
            ])->save();

            AuditLogger::log(
                $user->id,
                'user',
                $user->id,
                'email_verified',
                null,
                'verified',
                'Email diverifikasi melalui tautan email'
            );
        });

        return response()->json([
            'status' => 'verified',
            'message' => 'Verifikasi email berhasil! Anda akan diarahkan ke halaman login dalam 5 detik.',
            'email' => $user->email,
        ]);
    }

    public function resendEmailVerification(Request $request, TurnstileService $turnstile): JsonResponse
    {
        if ($request->filled('cf_turnstile_token')) {
            $turnstile->verify($request->input('cf_turnstile_token'), $request->ip());
        }

        $authUser = $request->user();
        if ($authUser) {
            if ($authUser->email_verified_at === null && ! empty($authUser->email)) {
                $this->issueEmailVerificationToken($authUser, $request);
            }

            return response()->json([
                'message' => 'Tautan verifikasi email telah dikirim ulang ke ' . $authUser->email . '.',
            ]);
        }

        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'email.required' => 'Masukkan alamat email Anda.',
            'email.email' => 'Gunakan alamat email yang valid.',
        ]);

        $normalizedEmail = mb_strtolower(trim($validated['email']));
        $user = User::where('email', $normalizedEmail)->first();

        if ($user && $user->resolveAccountBlockReason() === null && $user->email_verified_at === null) {
            $this->issueEmailVerificationToken($user, $request);
        }

        return response()->json([
            'message' => 'Jika email tersebut terdaftar dan belum terverifikasi, tautan verifikasi baru telah dikirim ke kotak masuk Anda.',
        ]);
    }

    private function resolveFrontendBaseUrl(Request $request): string
    {
        $origin = trim((string) ($request->header('Origin') ?: ''));
        if ($origin !== '') {
            $parts = parse_url($origin);
            $scheme = strtolower((string) ($parts['scheme'] ?? ''));
            $host = strtolower((string) ($parts['host'] ?? ''));
            $allowedProdHosts = ['gratoz.com', 'www.gratoz.com', 'dev.gratoz.com'];
            $isDevLocal = app()->environment('local', 'testing') && (in_array($host, ['localhost', '127.0.0.1'], true) || str_ends_with($host, '.test'));
            if (in_array($scheme, ['http', 'https'], true) && (in_array($host, $allowedProdHosts, true) || $isDevLocal)) {
                $port = isset($parts['port']) ? ':' . $parts['port'] : '';

                return "{$scheme}://{$host}{$port}";
            }
        }

        return rtrim((string) config('app.frontend_url', 'https://gratoz.com'), '/');
    }

    private function issueEmailVerificationToken(User $user, Request $request): void
    {
        if (empty($user->email)) {
            return;
        }

        $normalizedEmail = mb_strtolower(trim((string) $user->email));
        OtpCode::where('identifier', $normalizedEmail)
            ->where('channel', 'email_verify')
            ->whereNull('consumed_at')
            ->delete();

        $rawToken = Str::random(64);
        OtpCode::create([
            'identifier' => $normalizedEmail,
            'channel' => 'email_verify',
            'code' => hash('sha256', $rawToken),
            'expires_at' => now()->addHours(24),
        ]);

        $verifyUrl = $this->resolveFrontendBaseUrl($request)
            . '/verify-email?uid=' . urlencode((string) $user->uid)
            . '&token=' . urlencode($rawToken);

        try {
            Mail::to($normalizedEmail)->send(new EmailVerificationMail($user, $verifyUrl));
            AuditLogger::log($user->id, 'user', $user->id, 'email_verification_sent', null, 'sent', 'Tautan verifikasi email dikirim');
        } catch (\Throwable $e) {
            Log::warning('Gagal mengirim email verifikasi ke ' . $normalizedEmail . ': ' . $e->getMessage());
        }
    }

    public function me(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $user = $request->user();
        $currentToken = $user?->currentAccessToken();

        return response()->json([
            'user' => $this->formatUser($user),
            'session' => $sessions->sessionInfoForToken(
                $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken ? $currentToken : null
            ),
        ]);
    }

    public function updateProfile(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'city' => ['sometimes', 'string', 'max:80'],
            'address' => ['sometimes', 'nullable', 'string', 'max:255'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30', 'unique:users,phone,' . $user->id],
            'current_password' => ['nullable', 'string'],
            'password' => ['sometimes', 'string', 'min:8', 'max:128', 'confirmed'],
        ]);

        $profileUpdates = array_intersect_key(
            $validated,
            array_flip(['name', 'city', 'address', 'latitude', 'longitude', 'phone'])
        );

        if (isset($validated['password'])) {
            if (! empty($user->password)) {
                if (empty($validated['current_password']) || ! $this->verifyPassword($user, $validated['current_password'])) {
                    throw ValidationException::withMessages([
                        'current_password' => ['Kata sandi saat ini tidak sesuai.'],
                    ]);
                }
            }

            $profileUpdates['password'] = Hash::make($validated['password']);
            $currentToken = $user->currentAccessToken();
            $sessions->revokeAllUserSessions($user, $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken ? $currentToken : null);

            AuditLogger::log(
                $user->id,
                'user',
                $user->id,
                'password_updated',
                null,
                'updated',
                'Pengguna memperbarui kata sandi akun dan mencabut sesi perangkat lain'
            );
        }

        if (! empty($profileUpdates)) {
            $user->update($profileUpdates);
        }

        return response()->json([
            'message' => isset($validated['password'])
                ? 'Kata sandi dan profil berhasil diperbarui.'
                : 'Profil berhasil diperbarui.',
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    public function acceptConsent(Request $request): JsonResponse
    {
        $request->validate([
            'privacy_consent' => ['required', 'accepted'],
        ], [
            'privacy_consent.required' => 'Persetujuan Syarat & Ketentuan serta Kebijakan Privasi diperlukan.',
            'privacy_consent.accepted' => 'Persetujuan Syarat & Ketentuan serta Kebijakan Privasi wajib dicentang.',
        ]);

        $user = $request->user();
        $user->forceFill([
            'privacy_consent_at' => now(),
            'terms_accepted_at' => now(),
            'privacy_consent_version' => self::LEGAL_POLICY_VERSION,
            'terms_version' => self::LEGAL_POLICY_VERSION,
            'privacy_consent_ip' => $request->ip(),
        ])->save();

        AuditLogger::log(
            $user->id,
            'user',
            $user->id,
            'pdp_consent_accepted',
            null,
            self::LEGAL_POLICY_VERSION,
            'Pembaruan persetujuan UU PDP oleh pengguna'
        );

        return response()->json([
            'message' => 'Persetujuan Kebijakan Privasi (UU PDP) dan Syarat & Ketentuan tercatat.',
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    public function exportPersonalData(Request $request): JsonResponse
    {
        $user = $request->user();

        $vouchers = $user->vouchers()
            ->with(['offer:id,title,slug,benefit_label', 'branch:id,name,city'])
            ->latest('id')
            ->limit(200)
            ->get(['id', 'offer_id', 'branch_id', 'voucher_code', 'status', 'claimed_at', 'redeemed_at', 'expires_at', 'reservation_date', 'reservation_slot']);

        $topups = $user->walletTopups()
            ->latest('id')
            ->limit(100)
            ->get(['id', 'reference_id', 'amount', 'method_type', 'method_code', 'status', 'paid_at', 'created_at']);

        $transactions = $user->walletTransactions()
            ->latest('id')
            ->limit(100)
            ->get(['id', 'type', 'amount', 'balance_after', 'description', 'created_at']);

        $tickets = $user->supportTickets()
            ->latest('id')
            ->limit(50)
            ->get(['id', 'subject', 'status', 'created_at', 'updated_at']);

        AuditLogger::log(
            $user->id,
            'user',
            $user->id,
            'pdp_data_exported',
            null,
            'exported',
            'Subjek data mengakses/mengunduh salinan data pribadi (UU PDP Pasal 32)'
        );

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'regulation_reference' => 'UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)',
            'profile' => [
                'id' => $user->id,
                'uid' => $user->uid,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'member_number' => $user->member_number,
                'city' => $user->city,
                'address' => $user->address,
                'latitude' => $user->latitude !== null ? (float) $user->latitude : null,
                'longitude' => $user->longitude !== null ? (float) $user->longitude : null,
                'wallet_balance' => (int) $user->wallet_balance,
                'is_verified' => (bool) $user->is_verified,
                'account_status' => $user->account_status ?? 'active',
                'created_at' => $user->created_at?->toIso8601String(),
            ],
            'legal_consent' => [
                'privacy_consent_at' => $user->privacy_consent_at?->toIso8601String(),
                'terms_accepted_at' => $user->terms_accepted_at?->toIso8601String(),
                'privacy_consent_version' => $user->privacy_consent_version ?? '2026-12-v1',
                'terms_version' => $user->terms_version ?? '2026-12-v1',
            ],
            'favorites_count' => $user->favorites()->count(),
            'vouchers' => $vouchers,
            'wallet_topups' => $topups,
            'wallet_transactions' => $transactions,
            'support_tickets' => $tickets,
        ]);
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $user = $request->user();
        $oldUrl = $user->avatar_url;
        $publicUrl = SafeUpload::storeImage(
            $request,
            $request->file('avatar'),
            'avatars',
            'avatar-' . $user->id,
            'avatar',
            4096 * 1024,
            1024,
            1024,
            88
        );

        $user->update(['avatar_url' => $publicUrl]);
        SafeUpload::deleteIfLocal($oldUrl, 'avatars');

        return response()->json([
            'message' => 'Foto profil berhasil diperbarui.',
            'avatar_url' => $publicUrl,
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    /**
     * @return array{0: string, 1: 'email'|'phone'}
     */
    private function normalizeAndValidateIdentifier(string $raw): array
    {
        $identifier = strtolower(trim($raw));

        if (! filter_var($identifier, FILTER_VALIDATE_EMAIL)) {
            throw ValidationException::withMessages([
                'identifier' => ['Masukkan alamat email yang valid.'],
            ]);
        }

        return [$identifier, 'email'];
    }

    private function passwordResetAttemptKey(string $identifier): string
    {
        return 'gratoz-pwd-reset-attempts:' . hash('sha256', $identifier);
    }

    private function verifyPassword(User $user, string $plainPassword): bool
    {
        $stored = (string) ($user->password ?? '');
        if ($stored === '') {
            return false;
        }

        // Support legacy bcrypt hashes transparently so existing users upgrade to Argon2id on login
        if (str_starts_with($stored, '$2y$') || str_starts_with($stored, '$2b$') || str_starts_with($stored, '$2a$')) {
            return Hash::driver('bcrypt')->check($plainPassword, $stored);
        }

        return Hash::check($plainPassword, $stored);
    }

    private function hashOtpCode(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }

    public function logout(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $user = $request->user();
        $currentToken = $user?->currentAccessToken();
        $refreshToken = $request->input('refresh_token');
        if (! is_string($refreshToken) || trim($refreshToken) === '') {
            $cookieToken = $request->cookie(self::REFRESH_COOKIE_NAME);
            $refreshToken = is_string($cookieToken) ? $cookieToken : null;
        }
        if ($user) {
            $sessions->revokeCurrentSession(
                $user,
                $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken ? $currentToken : null,
                $refreshToken
            );
        }

        return $this->forgetRefreshCookie(
            response()->json([
                'message' => 'Berhasil keluar dari akun.',
            ]),
            $request
        );
    }

    public function logoutAll(Request $request, TokenSessionService $sessions): JsonResponse
    {
        $user = $request->user();
        $keepCurrent = $request->boolean('keep_current');
        $currentToken = $keepCurrent ? $user->currentAccessToken() : null;

        $sessions->revokeAllUserSessions(
            $user,
            $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken ? $currentToken : null
        );

        $response = response()->json([
            'message' => $keepCurrent
                ? 'Semua sesi perangkat lain berhasil dikeluarkan.'
                : 'Semua sesi akun Anda telah dikeluarkan.',
        ]);

        return $keepCurrent ? $response : $this->forgetRefreshCookie($response, $request);
    }

    public function sessions(Request $request): JsonResponse
    {
        $user = $request->user();
        $currentToken = $user->currentAccessToken();
        $currentFamilyId = $currentToken instanceof \Laravel\Sanctum\PersonalAccessToken
            ? RefreshToken::where('user_id', $user->id)
                ->where('access_token_id', $currentToken->id)
                ->value('family_id')
            : null;

        $activeTokens = RefreshToken::where('user_id', $user->id)
            ->whereNull('consumed_at')
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('last_used_at')
            ->limit(25)
            ->get()
            ->map(fn (RefreshToken $rt) => [
                'session_id' => $rt->family_id,
                'device_name' => $rt->device_name ?: 'Perangkat GRATOZ',
                'client_platform' => $rt->client_platform ?: 'web',
                'ip_address' => $rt->ip_address,
                'last_used_at' => $rt->last_used_at?->toIso8601String(),
                'expires_at' => $rt->expires_at?->toIso8601String(),
                'is_current' => $currentFamilyId !== null && $rt->family_id === $currentFamilyId,
            ]);

        return response()->json([
            'sessions' => $activeTokens,
        ]);
    }

    public function revokeSession(Request $request, string $familyId, TokenSessionService $sessions): JsonResponse
    {
        $user = $request->user();
        $exists = RefreshToken::where('user_id', $user->id)
            ->where('family_id', $familyId)
            ->whereNull('revoked_at')
            ->exists();

        if (! $exists) {
            abort(404, 'Sesi perangkat tidak ditemukan.');
        }

        $sessions->revokeFamily($familyId);

        return response()->json([
            'message' => 'Sesi perangkat berhasil dicabut.',
        ]);
    }

    public function deleteAccount(Request $request): JsonResponse
    {
        $user = $request->user();

        if (in_array($user->role, ['superadmin', 'admin', 'management', 'marketing'], true)) {
            throw ValidationException::withMessages([
                'account' => ['Akun operasional internal tidak dapat dihapus mandiri. Hubungi Super Admin GRATOZ.'],
            ]);
        }

        if ($user->role === 'partner_owner' && Partner::where('owner_id', $user->id)->where('status', 'active')->exists()) {
            throw ValidationException::withMessages([
                'account' => ['Akun pemilik mitra masih memiliki gerai aktif. Hubungi tim GRATOZ untuk menonaktifkan mitra sebelum menghapus akun.'],
            ]);
        }

        $validated = $request->validate([
            'confirmation' => ['required', 'string'],
            'password' => ['nullable', 'string'],
        ]);

        if (strtoupper(trim($validated['confirmation'])) !== 'HAPUS') {
            throw ValidationException::withMessages([
                'confirmation' => ['Ketik HAPUS untuk mengonfirmasi penghapusan akun secara permanen.'],
            ]);
        }

        if (! empty($user->password)) {
            if (empty($validated['password']) || ! $this->verifyPassword($user, $validated['password'])) {
                throw ValidationException::withMessages([
                    'password' => ['Kata sandi tidak sesuai. Penghapusan akun dibatalkan.'],
                ]);
            }
        }

        $oldAvatarUrl = $user->avatar_url;

        \Illuminate\Support\Facades\DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
            Favorite::where('user_id', $user->id)->delete();
            AppNotification::where('user_id', $user->id)->delete();
            PartnerStaff::where('user_id', $user->id)->update(['is_active' => false]);

            $oldStatus = $user->account_status ?? 'active';
            $user->forceFill([
                'name' => 'Akun Dihapus',
                'email' => null,
                'phone' => null,
                'firebase_uid' => null,
                'google_uid' => null,
                'google_email' => null,
                'facebook_uid' => null,
                'facebook_email' => null,
                'microsoft_uid' => null,
                'microsoft_email' => null,
                'github_uid' => null,
                'github_email' => null,
                'password' => null,
                'city' => 'Dihapus',
                'avatar_url' => null,
                'risk_note' => null,
                'is_verified' => false,
                'account_status' => 'suspended',
                'privacy_consent_at' => null,
                'remember_token' => null,
            ])->save();

            AuditLogger::log(
                $user->id,
                'user',
                $user->id,
                'account_deleted',
                $oldStatus,
                'suspended',
                'Pengguna menghapus akun dan data pribadi secara mandiri'
            );
        });

        SafeUpload::deleteIfLocal($oldAvatarUrl, 'avatars');

        return $this->forgetRefreshCookie(
            response()->json([
                'message' => 'Akun dan data pribadi Anda telah dihapus secara permanen.',
            ]),
            $request
        );
    }

    private function formatUser(User $user): array
    {
        if ($user->role === 'member' && ! $user->member_number) {
            $user->forceFill([
                'member_number' => 'GRZ-M-' . str_pad((string) $user->id, 5, '0', STR_PAD_LEFT),
            ])->saveQuietly();
        }

        $user->loadMissing([
            'ownedPartners:id,owner_id,name,slug,business_type,logo_url,cover_url,status',
            'staffAssignment.partner:id,name,logo_url,cover_url',
            'staffAssignment.branch:id,name,branch_code',
        ]);

        return [
            'id' => $user->id,
            'uid' => $user->uid,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'member_number' => $user->member_number,
            'city' => $user->city,
            'address' => $user->address,
            'latitude' => $user->latitude !== null ? (float) $user->latitude : null,
            'longitude' => $user->longitude !== null ? (float) $user->longitude : null,
            'avatar_url' => $user->avatar_url,
            'is_verified' => $user->is_verified,
            'email_verified' => $user->email_verified_at !== null,
            'email_verified_at' => $user->email_verified_at,
            'has_password' => ! empty($user->password),
            'auth_provider' => $user->auth_provider ?? 'local',
            'google_linked' => ! empty($user->google_uid),
            'google_email' => $user->google_email,
            'facebook_linked' => ! empty($user->facebook_uid),
            'facebook_email' => $user->facebook_email,
            'microsoft_linked' => ! empty($user->microsoft_uid),
            'microsoft_email' => $user->microsoft_email,
            'github_linked' => ! empty($user->github_uid),
            'github_email' => $user->github_email,
            'account_status' => $user->account_status ?? 'active',
            'suspended_until' => $user->suspended_until?->toIso8601String(),
            'banned_at' => $user->banned_at?->toIso8601String(),
            'ban_reason' => $user->ban_reason,
            'is_superadmin' => $user->role === 'superadmin',
            'privacy_consent_at' => $user->privacy_consent_at,
            'terms_accepted_at' => $user->terms_accepted_at,
            'privacy_consent_version' => $user->privacy_consent_version,
            'terms_version' => $user->terms_version,
            'owned_partners' => $user->ownedPartners,
            'staff_assignment' => $user->staffAssignment,
        ];
    }
}
