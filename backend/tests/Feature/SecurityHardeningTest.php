<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\OtpCode;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerStaff;
use App\Models\User;
use App\Models\Voucher;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
    }

    public function test_api_responses_include_security_headers(): void
    {
        $res = $this->getJson('/api/v1/health');

        $res->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin')
            ->assertHeader('Cross-Origin-Resource-Policy', 'cross-origin')
            ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
    }

    public function test_otp_login_is_disabled_and_password_reset_code_is_hashed_with_lockout(): void
    {
        $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => '081988887777',
        ])->assertNotFound();

        $this->postJson('/api/v1/auth/otp/verify', [
            'identifier' => '081988887777',
            'code' => '123456',
        ])->assertNotFound();

        $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => '081988887777',
        ])->assertStatus(422)->assertJsonValidationErrors(['identifier']);

        $forgotRes = $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'budi@gmail.com',
        ]);
        $forgotRes->assertOk();
        $plainCode = $forgotRes->json('demo_otp');

        $stored = OtpCode::where('identifier', 'budi@gmail.com')
            ->where('channel', 'password_reset:email')
            ->latest('id')
            ->firstOrFail();
        $this->assertNotSame($plainCode, $stored->code);
        $this->assertSame(64, strlen($stored->code));

        // 5 invalid guesses trigger lockout on the 6th attempt
        for ($i = 0; $i < 5; $i++) {
            $wrong = $plainCode === '000000' ? '111111' : '000000';
            $this->postJson('/api/v1/auth/password/reset', [
                'identifier' => 'budi@gmail.com',
                'code' => $wrong,
                'password' => 'ResetStrong99!',
                'password_confirmation' => 'ResetStrong99!',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/password/reset', [
            'identifier' => 'budi@gmail.com',
            'code' => $plainCode,
            'password' => 'ResetStrong99!',
            'password_confirmation' => 'ResetStrong99!',
        ])->assertStatus(429);
    }

    public function test_cross_tenant_branch_idor_and_unsafe_urls_are_blocked(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $warungKita = Partner::where('slug', 'warung-kita')->firstOrFail();
        $rivalOwner = User::create([
            'name' => 'Pemilik Mitra Lain',
            'email' => 'rival-owner@example.test',
            'password' => \Illuminate\Support\Facades\Hash::make('StrongRival99!'),
            'role' => 'partner_owner',
            'city' => 'Bandung',
            'is_verified' => true,
        ]);
        $otherPartner = Partner::create([
            'owner_id' => $rivalOwner->id,
            'name' => 'Resto Kompetitor',
            'slug' => 'resto-kompetitor-test',
            'category_focus' => 'food',
            'business_type' => 'Restoran',
            'status' => 'active',
        ]);
        $otherBranch = PartnerBranch::create([
            'partner_id' => $otherPartner->id,
            'name' => 'Resto Kompetitor Bandung',
            'branch_code' => 'GRZ-RIV01',
            'address' => 'Jl. Braga No. 1',
            'city' => 'Bandung',
            'is_active' => true,
        ]);

        Sanctum::actingAs($owner);

        // Cross-tenant branch attachment blocked
        $this->postJson('/api/v1/business/offers', [
            'partner_id' => $warungKita->id,
            'category_slug' => 'food',
            'subcategory' => 'Restoran',
            'title' => 'Offer Cross Tenant Test',
            'benefit_type' => 'free_product',
            'benefit_label' => 'Gratis 1 item',
            'requires_purchase' => false,
            'description' => 'Tes pencegahan IDOR cabang.',
            'quota_total' => 10,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => 'none',
            'branch_ids' => [$otherBranch->id],
        ])->assertForbidden();

        // Unsafe javascript: image URL blocked
        $this->postJson('/api/v1/business/offers', [
            'partner_id' => $warungKita->id,
            'category_slug' => 'food',
            'subcategory' => 'Restoran',
            'title' => 'Offer Bad URL',
            'benefit_type' => 'free_product',
            'benefit_label' => 'Gratis 1 item',
            'requires_purchase' => false,
            'description' => 'Tes validasi URL.',
            'image_url' => 'javascript:alert(1)',
            'quota_total' => 10,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => 'none',
        ])->assertStatus(422)->assertJsonValidationErrors(['image_url']);
    }

    public function test_route_level_rbac_and_ticket_voucher_ownership_and_private_catalog_guards(): void
    {
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $otherUser = User::where('email', 'siti@gratoz.id')->firstOrFail();

        // Unapproved/review offer cannot be fetched by unauthenticated visitor
        $reviewOffer = Offer::where('status', 'review')->firstOrFail();
        $this->getJson("/api/v1/offers/{$reviewOffer->id}")->assertNotFound();

        Sanctum::actingAs($member);
        $this->getJson('/api/v1/admin/overview')->assertForbidden();
        $this->getJson('/api/v1/business/dashboard')->assertForbidden();
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();

        // Member cannot attach another member's voucher to a support ticket
        $otherVoucher = Voucher::where('user_id', $otherUser->id)->first();
        if ($otherVoucher) {
            $this->postJson('/api/v1/support-tickets', [
                'voucher_id' => $otherVoucher->id,
                'subject' => 'Tes IDOR tiket',
                'message' => 'Harus ditolak oleh backend.',
            ])->assertForbidden();
        }

        // Unsafe banner link_url blocked for admin
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/banners', [
            'title' => 'Bad Link Banner',
            'link_url' => '//evil.example/phish',
        ])->assertStatus(422)->assertJsonValidationErrors(['link_url']);
    }

    public function test_suspended_user_and_deactivated_staff_and_fake_image_uploads_are_blocked(): void
    {
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $member->update(['account_status' => 'suspended']);
        $token = $member->createToken('test-token')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $member->id]);

        // Deactivated staff cannot log in even with the correct password
        $kasir = User::where('email', 'kasir@gratoz.id')->firstOrFail();
        $kasir->update(['password' => \Illuminate\Support\Facades\Hash::make('ValidStaffPass9!')]);
        PartnerStaff::where('user_id', $kasir->id)->update(['is_active' => false]);
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'kasir@gratoz.id',
            'password' => 'ValidStaffPass9!',
        ])->assertStatus(422)->assertJsonValidationErrors(['identifier']);

        // Non-image content disguised with .png extension is rejected
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        Sanctum::actingAs($admin);
        $fakePng = UploadedFile::fake()->createWithContent('evil.png', '<?php echo "not an image"; ?>');
        $this->post('/api/v1/admin/banners/upload', ['image' => $fakePng], ['Accept' => 'application/json'])
            ->assertStatus(422);
    }

    public function test_qr_token_is_invalidated_after_redemption(): void
    {
        $kasir = User::where('email', 'kasir@gratoz.id')->firstOrFail();
        $voucher = Voucher::where('voucher_code', 'GRZ-7834-XX')->firstOrFail();
        $originalQr = $voucher->qr_token;

        Sanctum::actingAs($kasir);
        $this->postJson('/api/v1/business/verify/redeem', [
            'voucher_id' => $voucher->id,
        ])->assertOk()->assertJsonPath('voucher.status', 'used');

        $this->assertNotSame($originalQr, $voucher->fresh()->qr_token);
        $this->assertStringStartsWith('USED-', $voucher->fresh()->qr_token);
    }

    public function test_login_endpoint_is_rate_limited(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'identifier' => 'ratelimit@gratoz.id',
                'password' => 'wrong-password',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'ratelimit@gratoz.id',
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_account_deletion_anonymizes_pii_revokes_tokens_and_blocks_admin_self_delete(): void
    {
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        Sanctum::actingAs($admin);
        $this->deleteJson('/api/v1/auth/me', [
            'confirmation' => 'HAPUS',
        ])->assertStatus(422)->assertJsonValidationErrors(['account']);

        $this->app['auth']->forgetGuards();

        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $oldEmail = $member->email;
        $member->update(['password' => \Illuminate\Support\Facades\Hash::make('MemberPass123!')]);
        $token = $member->createToken('mobile-session')->plainTextToken;

        // Wrong confirmation rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/v1/auth/me', [
                'confirmation' => 'BATAL',
                'password' => 'MemberPass123!',
            ])->assertStatus(422);

        // Wrong password rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/v1/auth/me', [
                'confirmation' => 'HAPUS',
                'password' => 'WrongPass!',
            ])->assertStatus(422);

        // Valid deletion succeeds and anonymizes PII + revokes tokens
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/v1/auth/me', [
                'confirmation' => 'HAPUS',
                'password' => 'MemberPass123!',
            ])->assertOk();

        $fresh = $member->fresh();
        $this->assertNull($fresh->email);
        $this->assertNull($fresh->phone);
        $this->assertSame('Akun Dihapus', $fresh->name);
        $this->assertSame('suspended', $fresh->account_status);
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $member->id]);
        $this->assertNull(User::where('email', $oldEmail)->first());
    }

    public function test_pdp_explicit_consent_is_enforced_and_data_export_and_password_update_work(): void
    {
        // Registration without UU PDP consent is rejected
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Tanpa Persetujuan',
            'email' => 'noconsent@example.test',
            'password' => 'StrongPass123!',
            'city' => 'Jakarta',
        ])->assertStatus(422)->assertJsonValidationErrors(['privacy_consent']);

        // Registration with explicit UU PDP consent records timestamps & version
        $regRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Dewi Lestari',
            'email' => 'dewi.pdp@example.test',
            'password' => 'StrongPass123!',
            'city' => 'Jakarta',
            'privacy_consent' => true,
        ]);
        $regRes->assertCreated()
            ->assertJsonPath('requires_email_verification', true)
            ->assertJsonPath('user.email_verified', false)
            ->assertJsonPath('user.privacy_consent_version', '2026-12-v2')
            ->assertJsonPath('user.terms_version', '2026-12-v2');

        $user = User::where('email', 'dewi.pdp@example.test')->firstOrFail();
        $user->forceFill(['email_verified_at' => now(), 'is_verified' => true])->save();
        $loginDewi = $this->postJson('/api/v1/auth/login', [
            'identifier' => 'dewi.pdp@example.test',
            'password' => 'StrongPass123!',
        ])->assertOk();
        $token1 = (string) $loginDewi->json('token');
        $token2 = $user->createToken('second-device')->plainTextToken;

        // Password update requires current_password and revokes other sessions
        $this->withHeader('Authorization', 'Bearer ' . $token1)
            ->patchJson('/api/v1/auth/me', [
                'current_password' => 'WrongPass123!',
                'password' => 'NewStrongPass99!',
                'password_confirmation' => 'NewStrongPass99!',
            ])->assertStatus(422)->assertJsonValidationErrors(['current_password']);

        $this->withHeader('Authorization', 'Bearer ' . $token1)
            ->patchJson('/api/v1/auth/me', [
                'current_password' => 'StrongPass123!',
                'password' => 'NewStrongPass99!',
                'password_confirmation' => 'NewStrongPass99!',
            ])->assertOk();

        // Other token was revoked; current token remains valid
        $this->assertSame(1, $user->tokens()->count());
        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => explode('|', $token2)[0],
        ]);

        // UU PDP Subject Data Export returns structured user-scoped data
        $exportRes = $this->withHeader('Authorization', 'Bearer ' . $token1)
            ->getJson('/api/v1/auth/export-data');
        $exportRes->assertOk()
            ->assertJsonPath('profile.email', 'dewi.pdp@example.test')
            ->assertJsonPath('legal_consent.privacy_consent_version', '2026-12-v2')
            ->assertJsonStructure(['exported_at', 'regulation_reference', 'profile', 'legal_consent', 'vouchers', 'wallet_topups', 'wallet_transactions', 'support_tickets']);
    }

    public function test_cloudflare_turnstile_verification_enforces_token_and_hostname_when_enabled(): void
    {
        config()->set('services.turnstile.enabled', true);
        config()->set('services.turnstile.site_key', '0x4AAAAAABBBCCCDDD');
        config()->set('services.turnstile.secret_key', '0x4AAAAAASecretKeyTest');
        config()->set('services.turnstile.allowed_hostnames', ['gratoz.com', 'dev.gratoz.com']);

        // Public config exposes site_key without leaking secret_key
        $cfgRes = $this->getJson('/api/v1/security/config');
        $cfgRes->assertOk()
            ->assertJsonPath('turnstile.enabled', true)
            ->assertJsonPath('turnstile.site_key', '0x4AAAAAABBBCCCDDD');
        $this->assertStringNotContainsString('0x4AAAAAASecretKeyTest', $cfgRes->getContent());

        // Missing token is blocked
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'secret123',
        ])->assertStatus(422)->assertJsonValidationErrors(['cf_turnstile_token']);

        // Hostname mismatch rejected even if success=true, then valid hostname succeeds
        Http::fake([
            'https://challenges.cloudflare.com/turnstile/v0/siteverify' => Http::sequence()
                ->push(['success' => true, 'hostname' => 'evil.example.com'], 200)
                ->push(['success' => true, 'hostname' => 'gratoz.com'], 200),
        ]);

        $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'budi@gmail.com',
            'cf_turnstile_token' => 'fake-token-123',
        ])->assertStatus(422)->assertJsonValidationErrors(['cf_turnstile_token']);

        $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'budi@gmail.com',
            'cf_turnstile_token' => 'valid-token-456',
        ])->assertOk()->assertJsonStructure(['demo_otp', 'identifier']);
    }

    public function test_passwords_use_argon2id_and_models_generate_uuidv7_uid(): void
    {
        // Newly registered users hash passwords with Argon2id and receive UUIDv7 uid
        $regRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Raka Argon',
            'email' => 'raka.argon@example.test',
            'password' => 'ArgonStrongPass99!',
            'city' => 'Jakarta',
            'privacy_consent' => true,
        ]);

        $regRes->assertCreated();
        $uid = (string) $regRes->json('user.uid');
        $this->assertMatchesRegularExpression(
            '/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
            $uid
        );

        $user = User::where('email', 'raka.argon@example.test')->firstOrFail();
        $this->assertStringStartsWith('$argon2id$', (string) $user->password);
        $user->forceFill(['email_verified_at' => now(), 'is_verified' => true])->save();

        // Legacy bcrypt hash in DB is verified and transparently upgraded to Argon2id on login
        $legacyBcrypt = password_hash('LegacyPass123!', PASSWORD_BCRYPT, ['cost' => 4]);
        \Illuminate\Support\Facades\DB::table('users')
            ->where('id', $user->id)
            ->update(['password' => $legacyBcrypt]);
        $this->assertStringStartsWith('$2y$', (string) $user->fresh()->password);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'raka.argon@example.test',
            'password' => 'LegacyPass123!',
        ])->assertOk();

        $this->assertStringStartsWith('$argon2id$', (string) $user->fresh()->password);

        // Claimed voucher generates UUIDv7 uid and resolves via /api/v1/vouchers/{uid}
        Sanctum::actingAs($user->fresh());
        $offer = Offer::where('slug', 'nasi-ayam-geprek-spesial')->firstOrFail();
        $user->fresh()->forceFill(['wallet_balance' => 1000])->save();
        $claimRes = $this->postJson("/api/v1/offers/{$offer->id}/claim", ['confirmed_fee' => 1000]);
        $claimRes->assertCreated();
        $voucherUid = (string) $claimRes->json('voucher.uid');
        $this->assertMatchesRegularExpression(
            '/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
            $voucherUid
        );

        $this->getJson("/api/v1/vouchers/{$voucherUid}")
            ->assertOk()
            ->assertJsonPath('voucher.uid', $voucherUid);

        // Other members cannot access or probe another member's voucher by integer id or uid (returns 404 anti-enumeration)
        $otherMember = User::where('email', 'siti@gratoz.id')->firstOrFail();
        Sanctum::actingAs($otherMember);
        $claimedId = (int) $claimRes->json('voucher.id');
        $this->getJson("/api/v1/vouchers/{$claimedId}")->assertNotFound();
        $this->getJson("/api/v1/vouchers/{$voucherUid}")->assertNotFound();
        $this->postJson("/api/v1/vouchers/{$claimedId}/refresh-qr")->assertNotFound();
        $this->postJson("/api/v1/vouchers/{$voucherUid}/cancel")->assertNotFound();

        // Owner's notifications expose UUIDv7 voucher_uid for safe navigation
        Sanctum::actingAs($user->fresh());
        $notifRes = $this->getJson('/api/v1/notifications');
        $notifRes->assertOk();
        $claimNotif = collect($notifRes->json('notifications'))
            ->first(fn (array $n) => ($n['data']['voucher_id'] ?? null) === $claimedId);
        $this->assertNotNull($claimNotif);
        $this->assertSame($voucherUid, $claimNotif['data']['voucher_uid'] ?? null);

        // User without privacy_consent_at is blocked from receiving a token until consenting
        \Illuminate\Support\Facades\Auth::forgetGuards();
        $noConsentUser = User::create([
            'name' => 'Belum Setuju UU PDP',
            'email' => 'belum.setuju@example.test',
            'password' => \Illuminate\Support\Facades\Hash::make('StrongPass123!'),
            'role' => 'member',
            'city' => 'Jakarta',
            'is_verified' => true,
            'privacy_consent_at' => null,
        ]);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'belum.setuju@example.test',
            'password' => 'StrongPass123!',
        ])->assertStatus(428)
            ->assertJsonPath('requires_consent', true)
            ->assertJsonMissingPath('token');
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $noConsentUser->id]);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'belum.setuju@example.test',
            'password' => 'StrongPass123!',
            'privacy_consent' => true,
        ])->assertOk()
            ->assertJsonStructure(['token', 'user'])
            ->assertJsonPath('user.privacy_consent_version', '2026-12-v2');
    }

    public function test_password_reset_prevents_account_enumeration_and_revokes_old_sessions(): void
    {
        // Unregistered email receives the exact same 200 OK generic message (no enumeration leak)
        $unknownRes = $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'tidak.terdaftar@example.test',
        ]);
        $unknownRes->assertOk()
            ->assertJsonPath('message', 'Jika email tersebut terdaftar, kode verifikasi reset kata sandi telah dikirim.')
            ->assertJsonMissingPath('demo_otp');

        // Registered user receives reset code without reading Terms/Privacy
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $oldToken = $member->createToken('old-device')->plainTextToken;

        $knownRes = $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'budi@gmail.com',
        ]);
        $knownRes->assertOk()
            ->assertJsonPath('message', $unknownRes->json('message'));

        $code = (string) $knownRes->json('demo_otp');
        $this->assertSame(6, strlen($code));

        // Reset with invalid code for unknown user returns generic error (no enumeration)
        $this->postJson('/api/v1/auth/password/reset', [
            'identifier' => 'tidak.terdaftar@example.test',
            'code' => '123456',
            'password' => 'ResetStrong99!',
            'password_confirmation' => 'ResetStrong99!',
        ])->assertStatus(422)->assertJsonValidationErrors(['code']);

        // Valid reset updates password to Argon2id and revokes all prior tokens
        $this->postJson('/api/v1/auth/password/reset', [
            'identifier' => 'budi@gmail.com',
            'code' => $code,
            'password' => 'ResetStrong99!',
            'password_confirmation' => 'ResetStrong99!',
        ])->assertOk();

        $this->assertStringStartsWith('$argon2id$', (string) $member->fresh()->password);
        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => explode('|', $oldToken)[0],
        ]);
    }

    public function test_firebase_google_auth_verifies_rs256_jwt_and_enforces_pdp_consent(): void
    {
        config()->set('services.firebase.project_id', 'gratoz');

        // Generate an ephemeral RSA-2048 keypair + self-signed X.509 certificate for JWT verification test
        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $csr = openssl_csr_new(['commonName' => 'securetoken.system.gserviceaccount.com'], $privKey);
        $x509 = openssl_csr_sign($csr, null, $privKey, 30);
        openssl_x509_export($x509, $certPem);

        $certsUrl = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
        Http::fake([
            $certsUrl => Http::response(['test-kid-1' => $certPem], 200),
        ]);

        $signJwt = function (array $claims, array $header = ['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'test-kid-1']) use ($privKey): string {
            $b64 = fn (string $raw): string => rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
            $h = $b64((string) json_encode($header));
            $p = $b64((string) json_encode($claims));
            $sig = '';
            openssl_sign($h.'.'.$p, $sig, $privKey, OPENSSL_ALGO_SHA256);

            return $h.'.'.$p.'.'.$b64($sig);
        };

        $now = time();

        // 1. Algorithm downgrade (alg: none) rejected
        $noneToken = rtrim(strtr(base64_encode((string) json_encode(['alg' => 'none', 'typ' => 'JWT'])), '+/', '-_'), '=')
            .'.'.rtrim(strtr(base64_encode((string) json_encode([
                'aud' => 'gratoz',
                'iss' => 'https://securetoken.google.com/gratoz',
                'sub' => 'uid-none',
                'email' => 'evil@example.test',
                'email_verified' => true,
                'auth_time' => $now - 5,
                'iat' => $now - 5,
                'exp' => $now + 3600,
                'firebase' => ['sign_in_provider' => 'google.com'],
            ])), '+/', '-_'), '=')
            .'.';

        $this->postJson('/api/v1/auth/firebase-google', [
            'id_token' => $noneToken,
            'privacy_consent' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['id_token']);

        // 2. Unverified email rejected even with valid signature
        $unverifiedJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'firebase-uid-unverified',
            'email' => 'unverified@gmail.com',
            'email_verified' => false,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);

        $this->postJson('/api/v1/auth/firebase-google', [
            'id_token' => $unverifiedJwt,
            'privacy_consent' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['id_token']);

        // 3. New verified Google user WITHOUT privacy_consent gets 428 and NO account is created
        $validJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'firebase-uid-sari-001',
            'name' => 'Sari Google',
            'email' => 'sari.google@example.test',
            'email_verified' => true,
            'picture' => 'https://lh3.googleusercontent.com/a/avatar',
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);

        $this->postJson('/api/v1/auth/firebase-google', [
            'id_token' => $validJwt,
        ])->assertStatus(428)
            ->assertJsonPath('requires_consent', true)
            ->assertJsonMissingPath('token');

        $this->assertDatabaseMissing('users', ['email' => 'sari.google@example.test']);

        // 4. With privacy_consent=true, account is created with UUIDv7, consent recorded, and token issued
        $okRes = $this->postJson('/api/v1/auth/firebase-google', [
            'id_token' => $validJwt,
            'privacy_consent' => true,
        ]);
        $okRes->assertOk()
            ->assertJsonStructure(['token', 'user'])
            ->assertJsonPath('user.email', 'sari.google@example.test')
            ->assertJsonPath('user.email_verified', true)
            ->assertJsonPath('user.is_verified', true)
            ->assertJsonPath('user.auth_provider', 'google')
            ->assertJsonPath('user.privacy_consent_version', '2026-12-v2');

        $created = User::where('email', 'sari.google@example.test')->firstOrFail();
        $this->assertSame('firebase-uid-sari-001', $created->firebase_uid);
        $this->assertNotNull($created->email_verified_at);
    }

    public function test_play_integrity_challenge_and_server_verification_prevents_replay_and_tampering(): void
    {
        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        openssl_pkey_export($privKey, $privPem);

        config()->set('services.play_integrity.enabled', true);
        config()->set('services.play_integrity.package_name', 'ncs.transkreasi.gratoz');
        config()->set('services.play_integrity.cloud_project_number', '695351621017');
        config()->set('services.play_integrity.service_account_json', json_encode([
            'client_email' => 'gratoz-play-integrity@gratoz.iam.gserviceaccount.com',
            'private_key' => $privPem,
            'token_uri' => 'https://oauth2.googleapis.com/token',
        ]));

        // Challenge endpoint issues a cryptographic nonce
        $c1 = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth']);
        $c1->assertOk()
            ->assertJsonPath('enabled', true)
            ->assertJsonPath('cloud_project_number', '695351621017')
            ->assertJsonPath('package_name', 'ncs.transkreasi.gratoz');
        $nonce1 = (string) $c1->json('nonce');
        $this->assertGreaterThanOrEqual(32, strlen($nonce1));

        $c2 = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth']);
        $nonce2 = (string) $c2->json('nonce');

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fake-oauth', 'expires_in' => 3600], 200),
            'https://playintegrity.googleapis.com/v1/ncs.transkreasi.gratoz:decodeIntegrityToken' => Http::sequence()
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => [
                            'requestPackageName' => 'ncs.transkreasi.gratoz',
                            'timestampMillis' => (string) (int) (microtime(true) * 1000),
                            'nonce' => $nonce1,
                        ],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => ['MEETS_DEVICE_INTEGRITY']],
                        'accountDetails' => ['appLicensingVerdict' => 'LICENSED'],
                    ],
                ], 200)
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => [
                            'requestPackageName' => 'ncs.transkreasi.gratoz',
                            'timestampMillis' => (string) (int) (microtime(true) * 1000),
                            'nonce' => $nonce2,
                        ],
                        'appIntegrity' => ['appRecognitionVerdict' => 'UNRECOGNIZED_VERSION'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => []],
                    ],
                ], 200),
        ]);

        // Valid Play Integrity token allows Android login without Turnstile
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'valid-integrity-token-1',
            'play_integrity_nonce' => $nonce1,
        ])->assertOk()->assertJsonStructure(['token', 'user']);

        // Replay of the exact same nonce is blocked
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'valid-integrity-token-1',
            'play_integrity_nonce' => $nonce1,
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);

        // Tampered / unrecognized APK verdict is rejected
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'tampered-integrity-token-2',
            'play_integrity_nonce' => $nonce2,
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);
    }

    public function test_play_integrity_extended_anti_bot_and_malware_verdicts_are_enforced(): void
    {
        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        openssl_pkey_export($privKey, $privPem);

        config()->set('services.play_integrity.enabled', true);
        config()->set('services.play_integrity.package_name', 'ncs.transkreasi.gratoz');
        config()->set('services.play_integrity.cloud_project_number', '695351621017');
        config()->set('services.play_integrity.service_account_json', json_encode([
            'client_email' => 'gratoz-play-integrity@gratoz.iam.gserviceaccount.com',
            'private_key' => $privPem,
            'token_uri' => 'https://oauth2.googleapis.com/token',
        ]));

        // Extended anti-bot & anti-malware signals: strong integrity + benign levels pass, abusive/malware signals reject
        $cStrong = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();
        $cBot = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();
        $cMalware = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();
        $cRisk = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();

        $nowMs = (string) (int) (microtime(true) * 1000);
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fake-oauth', 'expires_in' => 3600], 200),
            'https://playintegrity.googleapis.com/v1/ncs.transkreasi.gratoz:decodeIntegrityToken' => Http::sequence()
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cStrong->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => [
                            'deviceRecognitionVerdict' => ['MEETS_STRONG_INTEGRITY'],
                            'recentDeviceActivity' => ['deviceActivityLevel' => 'LEVEL_1'],
                        ],
                        'accountDetails' => ['appLicensingVerdict' => 'LICENSED'],
                        'environmentDetails' => [
                            'playProtectVerdict' => 'NO_ISSUES',
                            'appAccessRiskVerdict' => ['appsDetected' => ['KNOWN_INSTALLED']],
                        ],
                    ],
                ], 200)
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cBot->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => [
                            'deviceRecognitionVerdict' => ['MEETS_DEVICE_INTEGRITY'],
                            'recentDeviceActivity' => ['deviceActivityLevel' => 'LEVEL_4'],
                        ],
                    ],
                ], 200)
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cMalware->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => ['MEETS_DEVICE_INTEGRITY']],
                        'environmentDetails' => ['playProtectVerdict' => 'HIGH_RISK'],
                    ],
                ], 200)
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cRisk->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => ['MEETS_DEVICE_INTEGRITY']],
                        'environmentDetails' => ['appAccessRiskVerdict' => ['appsDetected' => ['UNKNOWN_CONTROLLING']]],
                    ],
                ], 200),
        ]);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'strong-clean-token',
            'play_integrity_nonce' => (string) $cStrong->json('nonce'),
        ])->assertOk();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'bot-level4-token',
            'play_integrity_nonce' => (string) $cBot->json('nonce'),
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'malware-high-risk-token',
            'play_integrity_nonce' => (string) $cMalware->json('nonce'),
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);

        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'autoclicker-controlling-token',
            'play_integrity_nonce' => (string) $cRisk->json('nonce'),
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);
    }

    public function test_seo_sitemap_and_robots_headers_work_and_exclude_inactive_entries(): void
    {
        $health = $this->getJson('/api/v1/health');
        $health->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow');

        $activeOffer = Offer::where('status', 'active')->firstOrFail();
        $hiddenSlug = 'hidden-draft-seo-offer-'.uniqid();
        $draftOffer = $activeOffer->replicate(['uid']);
        $draftOffer->title = 'Draft Offer Should Not Be Indexed';
        $draftOffer->slug = $hiddenSlug;
        $draftOffer->status = 'draft';
        $draftOffer->save();

        \Illuminate\Support\Facades\Cache::flush();

        $webSitemap = $this->get('/sitemap.xml');
        $webSitemap->assertOk();
        $this->assertStringContainsString('application/xml', (string) $webSitemap->headers->get('Content-Type'));
        $body = $webSitemap->getContent();
        $this->assertStringContainsString('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', $body);
        $this->assertStringContainsString('/category/food</loc>', $body);
        $this->assertStringContainsString('/offers/'.$activeOffer->slug.'</loc>', $body);
        $this->assertStringNotContainsString($hiddenSlug, $body);

        $apiSitemap = $this->get('/api/v1/seo/sitemap.xml');
        $apiSitemap->assertOk();
        $this->assertStringContainsString('/terms</loc>', $apiSitemap->getContent());
    }

    public function test_authenticated_users_cannot_access_login_register_or_social_auth_endpoints(): void
    {
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $token = $member->createToken('active-session')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'budi@gmail.com',
                'password' => 'password',
            ])
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/register', [
                'name' => 'Duplicate Session',
                'email' => 'dup.session@example.test',
                'password' => 'StrongPass99!',
                'privacy_consent' => true,
            ])
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/firebase-google', [
                'id_token' => 'dummy-token',
            ])
            ->assertForbidden();
    }

    public function test_refresh_token_single_use_rotation_and_reuse_detection_work(): void
    {
        // 1. Login issues short-lived access_token + single-use rotating refresh_token
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
        ])->assertOk()->assertJsonStructure([
            'token',
            'access_token',
            'refresh_token',
            'expires_in',
            'refresh_expires_in',
            'session_id',
            'user',
        ]);

        $access1 = (string) $loginRes->json('access_token');
        $refresh1 = (string) $loginRes->json('refresh_token');
        $sessionId = (string) $loginRes->json('session_id');
        $this->assertStringStartsWith('grz_rt_', $refresh1);
        $this->assertLessThanOrEqual(1800, (int) $loginRes->json('expires_in'));

        // Sessions list shows active session
        $this->withHeader('Authorization', 'Bearer '.$access1)
            ->getJson('/api/v1/auth/sessions')
            ->assertOk()
            ->assertJsonPath('sessions.0.session_id', $sessionId)
            ->assertJsonPath('sessions.0.is_current', true);

        // 2. Rotate refresh1 -> receives new access2 + refresh2
        $rotateRes = $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refresh1,
        ])->assertOk()->assertJsonStructure(['access_token', 'refresh_token', 'user']);

        $access2 = (string) $rotateRes->json('access_token');
        $refresh2 = (string) $rotateRes->json('refresh_token');
        $this->assertNotSame($access1, $access2);
        $this->assertNotSame($refresh1, $refresh2);

        // Old access1 is revoked; new access2 works
        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$access1)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$access2)
            ->getJson('/api/v1/auth/me')
            ->assertOk();

        // 3. Reuse Detection: replaying consumed refresh1 revokes entire session family (including access2 & refresh2)
        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refresh1,
        ])->assertUnauthorized();

        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refresh2,
        ])->assertUnauthorized();

        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$access2)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'refresh_token_reuse_detected',
            'to_status' => $sessionId,
        ]);
    }

    public function test_multi_device_sessions_are_isolated_and_device_binding_blocks_stolen_tokens(): void
    {
        // 1. User logs in on Web AND on Mobile independently
        $webLogin = $this->withHeaders(['X-Gratoz-Device-Id' => 'web-device-uuid-0001'])
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'budi@gmail.com',
                'password' => 'password',
                'client_platform' => 'web',
            ])->assertOk();

        $mobLogin = $this->withHeaders(['X-Gratoz-Device-Id' => 'mob-device-uuid-0002'])
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'budi@gmail.com',
                'password' => 'password',
                'client_platform' => 'android',
            ])->assertOk();

        $webAccess = (string) $webLogin->json('access_token');
        $webRefresh = (string) $webLogin->json('refresh_token');
        $mobAccess = (string) $mobLogin->json('access_token');
        $mobRefresh = (string) $mobLogin->json('refresh_token');

        // 2. Refreshing or logging out Mobile does NOT log out Web
        $mobRefreshRes = $this->withHeaders(['X-Gratoz-Device-Id' => 'mob-device-uuid-0002'])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $mobRefresh,
                'client_platform' => 'android',
            ])->assertOk();
        $mobAccess2 = (string) $mobRefreshRes->json('access_token');
        $mobRefresh2 = (string) $mobRefreshRes->json('refresh_token');

        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$mobAccess2)
            ->postJson('/api/v1/auth/logout', [
                'refresh_token' => $mobRefresh2,
            ])->assertOk();

        // Web access_token & refresh_token remain 100% valid
        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeaders([
            'Authorization' => 'Bearer '.$webAccess,
            'X-Gratoz-Device-Id' => 'web-device-uuid-0001',
        ])->getJson('/api/v1/auth/me')->assertOk();

        // 3. Stolen web refresh_token replayed from an attacker's device/platform is blocked & revokes web session
        $this->withHeaders(['X-Gratoz-Device-Id' => 'attacker-device-9999'])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $webRefresh,
                'client_platform' => 'web',
            ])->assertUnauthorized();

        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$webAccess)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'refresh_token_device_mismatch',
        ]);
    }

    public function test_safe_upload_blocks_polyglots_and_malicious_media_and_converts_images_to_webp(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $partner = Partner::where('slug', 'warung-kita')->firstOrFail();
        Sanctum::actingAs($owner);

        // 1. Valid PNG photo is verified, stripped of trailing polyglot/comment payloads, and converted to crisp .webp
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $cleanPng = UploadedFile::fake()->createWithContent('menu.png', $pngBytes);

        $okRes = $this->post('/api/v1/business/partner/photo', [
            'partner_id' => $partner->id,
            'photo' => $cleanPng,
        ], ['Accept' => 'application/json']);

        $okRes->assertOk();
        $storedUrl = (string) $okRes->json('logo_url');
        $this->assertStringEndsWith('.webp', $storedUrl);

        $storedDiskPath = public_path(ltrim((string) parse_url($storedUrl, PHP_URL_PATH), '/'));
        $this->assertFileExists($storedDiskPath);
        if (is_file($storedDiskPath)) {
            @unlink($storedDiskPath);
        }

        // 2. Polyglot PNG carrying appended PHP tag must be rejected without triggering AV webshell signatures
        $polyglotPng = UploadedFile::fake()->createWithContent(
            'polyglot.png',
            $pngBytes . '<' . '?php echo "polyglot_guard_test"; ?' . '>'
        );
        $this->post('/api/v1/business/partner/photo', [
            'partner_id' => $partner->id,
            'photo' => $polyglotPng,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 3. Disguised SVG/script renamed to .jpg must be rejected
        $svgFake = UploadedFile::fake()->createWithContent(
            'xss.jpg',
            '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        );
        $this->post('/api/v1/business/partner/photo', [
            'partner_id' => $partner->id,
            'photo' => $svgFake,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 4. Document & Video SafeUpload guards block PDF JavaScript and fake MP4 scripts
        $req = \Illuminate\Http\Request::create('/upload', 'POST');

        $evilPdf = UploadedFile::fake()->createWithContent('evil.pdf', "%PDF-1.7\n1 0 obj << /OpenAction << /JavaScript (app.alert(1)) >> >>\n%%EOF");
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        \App\Support\SafeUpload::storeDocument($req, $evilPdf, 'docs', 'test');
    }

    public function test_api_errors_and_validation_are_localized_in_formal_indonesian_without_enumeration(): void
    {
        // 1. Unauthenticated protected route must return polite Indonesian message, never "Unauthenticated."
        $unauthRes = $this->getJson('/api/v1/favorites');
        $unauthRes->assertStatus(401)
            ->assertJsonPath('message', 'Silakan login terlebih dahulu untuk melanjutkan.');

        // 2. Unknown API route must return Indonesian 404 message, never Laravel's "The route ... could not be found."
        $notFoundRes = $this->getJson('/api/v1/halaman-tidak-ditemukan-xyz');
        $notFoundRes->assertStatus(404)
            ->assertJsonPath('message', 'Data atau halaman yang Anda cari tidak ditemukan.');

        // 3. Wrong login credentials & nonexistent email must both return strictly generic credential error
        $wrongLogin = $this->postJson('/api/v1/auth/login', [
            'identifier' => 'tidakada@gratoz.id',
            'password' => 'SalahBanget123!',
        ]);
        $wrongLogin->assertStatus(422)
            ->assertJsonPath('message', 'Email atau password salah.')
            ->assertJsonValidationErrors(['identifier']);

        // 4. Empty registration validation must be formal Indonesian without "(and X more errors)"
        $invalidReg = $this->postJson('/api/v1/auth/register', [
            'name' => '',
            'password' => '123',
        ]);
        $invalidReg->assertStatus(422);
        $regMsg = (string) $invalidReg->json('message');
        $this->assertStringNotContainsString('more error', strtolower($regMsg));
        $this->assertStringNotContainsString('field is required', strtolower($regMsg));
        $this->assertStringContainsString('wajib diisi', strtolower($regMsg));
    }

    public function test_session_lifetime_is_capped_at_30_days_for_web_and_365_days_for_mobile_and_enforced_realtime(): void
    {
        $deviceWeb = 'web-session-ttl-device-0011';
        $deviceMob = 'mob-session-ttl-device-0022';

        // 1. Web login -> max_session_days = 30, absolute ceiling preserved across rotations
        $webLogin = $this->withHeaders(['X-Gratoz-Device-Id' => $deviceWeb])
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'budi@gmail.com',
                'password' => 'password',
                'client_platform' => 'web',
            ])
            ->assertOk();

        $webLogin->assertJsonPath('max_session_days', 30);
        $initialWebCeiling = (string) $webLogin->json('session_expires_at');
        $webRefresh1 = (string) $webLogin->json('refresh_token');

        // Advance 20 days & rotate -> still valid, and ceiling stays anchored (<= initialWebCeiling)
        $this->travel(20)->days();
        $rotatedWeb = $this->withHeaders(['X-Gratoz-Device-Id' => $deviceWeb])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $webRefresh1,
                'client_platform' => 'web',
            ])
            ->assertOk();

        $rotatedWeb->assertJsonPath('max_session_days', 30);
        $this->assertSame($initialWebCeiling, (string) $rotatedWeb->json('session_expires_at'));
        $webAccess2 = (string) $rotatedWeb->json('access_token');
        $webRefresh2 = (string) $rotatedWeb->json('refresh_token');

        // /auth/me returns live session expiry metadata
        $this->withHeaders(['Authorization' => "Bearer {$webAccess2}"])
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('session.max_session_days', 30)
            ->assertJsonPath('session.session_expires_at', $initialWebCeiling);

        // Advance another 11 days (total 31 days > 30-day Web cap) -> real-time 401 on refresh & API
        $this->travel(11)->days();
        $this->withHeaders(['X-Gratoz-Device-Id' => $deviceWeb])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $webRefresh2,
                'client_platform' => 'web',
            ])
            ->assertStatus(401);

        $this->withHeaders(['Authorization' => "Bearer {$webAccess2}"])
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);

        // 2. Mobile login -> max_session_days = 365 (1 year)
        $this->travelBack();
        $mobLogin = $this->withHeaders(['X-Gratoz-Device-Id' => $deviceMob])
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'budi@gmail.com',
                'password' => 'password',
                'client_platform' => 'android',
            ])
            ->assertOk();

        $mobLogin->assertJsonPath('max_session_days', 365);
        $mobCeiling = (string) $mobLogin->json('session_expires_at');
        $mobRefresh = (string) $mobLogin->json('refresh_token');

        // At 180 days Mobile still refreshes smoothly with same hard 1-year ceiling
        $this->travel(180)->days();
        $mobRot = $this->withHeaders(['X-Gratoz-Device-Id' => $deviceMob])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $mobRefresh,
                'client_platform' => 'android',
            ])
            ->assertOk();
        $this->assertSame($mobCeiling, (string) $mobRot->json('session_expires_at'));
        $mobRefresh2 = (string) $mobRot->json('refresh_token');

        // At 366 days (> 1 year Mobile cap), Mobile auto-logs out to renew server session_token
        $this->travel(186)->days();
        $this->withHeaders(['X-Gratoz-Device-Id' => $deviceMob])
            ->postJson('/api/v1/auth/refresh', [
                'refresh_token' => $mobRefresh2,
                'client_platform' => 'android',
            ])
            ->assertStatus(401);
        $this->travelBack();
    }

    public function test_live_stock_view_trigger_guards_and_cancel_idempotency_prevent_race_conditions(): void
    {
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $offer = Offer::where('status', 'active')->firstOrFail();
        $initialTotal = (int) $offer->quota_total;
        $initialRemaining = (int) $offer->quota_remaining;

        // 1. Live stock endpoint backed by v_live_offer_stock & v_active_city_catalog_summary work cleanly
        $this->getJson("/api/v1/offers/live-stock?ids={$offer->id}")
            ->assertOk()
            ->assertJsonPath('stocks.0.id', $offer->id)
            ->assertJsonPath('stocks.0.quota_remaining', $initialRemaining);

        $this->getJson('/api/v1/cities')->assertOk()->assertJsonStructure(['cities']);
        $this->assertNotEmpty(\Illuminate\Support\Facades\DB::table('v_partner_rating_summary')->get());

        // 2. Claim decrements stock atomically; double-cancel cannot inflate quota past initialRemaining
        $member->forceFill(['wallet_balance' => 1000])->save();
        Sanctum::actingAs($member);
        $claimRes = $this->postJson("/api/v1/offers/{$offer->id}/claim", ['confirmed_fee' => 1000])->assertStatus(201);
        $voucherId = (int) $claimRes->json('voucher.id');

        $this->getJson("/api/v1/offers/live-stock?ids={$offer->id}")
            ->assertOk()
            ->assertJsonPath('stocks.0.quota_remaining', max(0, $initialRemaining - 1));

        $this->postJson("/api/v1/vouchers/{$voucherId}/cancel", [])->assertOk();
        $this->postJson("/api/v1/vouchers/{$voucherId}/cancel", [])->assertStatus(422);

        $this->assertSame($initialRemaining, (int) $offer->fresh()->quota_remaining);
        $this->assertLessThanOrEqual($initialTotal, (int) $offer->fresh()->quota_remaining);

        // 3. Engine-level DB Trigger blocks negative quota_remaining even on direct SQL writes
        $threw = false;
        try {
            \Illuminate\Support\Facades\DB::table('offers')
                ->where('id', $offer->id)
                ->update(['quota_remaining' => -1]);
        } catch (\Illuminate\Database\QueryException) {
            $threw = true;
        }
        $this->assertTrue($threw, 'Database trigger must reject negative stock writes.');
    }

    public function test_firebase_facebook_auth_prevents_cross_provider_hijack_and_supports_mobile_handoff(): void
    {
        config()->set('services.firebase.project_id', 'gratoz');

        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $csr = openssl_csr_new(['commonName' => 'securetoken.system.gserviceaccount.com'], $privKey);
        $x509 = openssl_csr_sign($csr, null, $privKey, 30);
        openssl_x509_export($x509, $certPem);

        $certsUrl = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
        $img = imagecreatetruecolor(8, 8);
        ob_start();
        imagepng($img);
        $samplePng = (string) ob_get_clean();
        imagedestroy($img);

        Http::fake([
            $certsUrl => Http::response(['fb-kid-1' => $certPem], 200),
            'https://graph.facebook.com/v20.0/me/picture*' => Http::response([
                'data' => [
                    'url' => 'https://scontent.fcgk1-1.fna.fbcdn.net/v/fb-real-avatar.png',
                    'is_silhouette' => false,
                ],
            ], 200),
            'https://scontent.fcgk1-1.fna.fbcdn.net/v/fb-real-avatar.png' => Http::response($samplePng, 200, ['Content-Type' => 'image/png']),
        ]);

        $signJwt = function (array $claims) use ($privKey): string {
            $b64 = fn (string $raw): string => rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
            $h = $b64((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'fb-kid-1']));
            $p = $b64((string) json_encode($claims));
            $sig = '';
            openssl_sign($h.'.'.$p, $sig, $privKey, OPENSSL_ALGO_SHA256);

            return $h.'.'.$p.'.'.$b64($sig);
        };

        $now = time();

        // 1. Cross-provider token (google.com) rejected by firebase-facebook endpoint
        $googleJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'google-uid-cross-1',
            'email' => 'cross@example.test',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);

        $this->postJson('/api/v1/auth/firebase-facebook', [
            'id_token' => $googleJwt,
            'privacy_consent' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['id_token']);

        // 2. Unverified Facebook email matching existing user MUST NOT hijack that user
        $budi = User::where('email', 'budi@gmail.com')->firstOrFail();
        $unverifiedFbSameEmailJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'fb-uid-unverified-budi',
            'name' => 'Attacker FB',
            'email' => 'budi@gmail.com',
            'email_verified' => false,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'facebook.com'],
        ]);

        $unverifiedRes = $this->postJson('/api/v1/auth/firebase-facebook', [
            'id_token' => $unverifiedFbSameEmailJwt,
            'privacy_consent' => true,
        ])->assertOk()
            ->assertJsonPath('user.auth_provider', 'facebook');

        $this->assertNotSame($budi->id, (int) $unverifiedRes->json('user.id'));
        $this->assertNull($unverifiedRes->json('user.email'));
        $this->assertNull($budi->fresh()->firebase_uid);

        // 3. Mobile handoff issues single-use code bound to sha256(mobile_state) & enforces UU PDP consent
        $fbMobileJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'fb-uid-mobile-001',
            'name' => 'Dewi Facebook',
            'email' => 'dewi.fb@example.test',
            'email_verified' => true,
            'picture' => 'https://graph.facebook.com/123/picture?type=large',
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'facebook.com'],
        ]);

        $state = 'mobile_state_abcdefghijklmnopqrstuvwxyz_123456';
        $handoffRes = $this->postJson('/api/v1/auth/firebase-mobile-handoff', [
            'id_token' => $fbMobileJwt,
            'mobile_state' => $state,
        ])->assertOk()->assertJsonStructure(['handoff_code', 'provider']);

        $code = (string) $handoffRes->json('handoff_code');

        // Wrong handoff_state rejected (and single-use code consumed)
        $this->postJson('/api/v1/auth/firebase-facebook', [
            'handoff_code' => $code,
            'handoff_state' => 'wrong_state_value_1234567890',
            'client_platform' => 'android',
        ])->assertStatus(422);

        // Re-issue handoff with matching state: first step triggers 428 requires_consent, retry with consent_challenge succeeds
        $handoff2 = $this->postJson('/api/v1/auth/firebase-mobile-handoff', [
            'id_token' => $fbMobileJwt,
            'mobile_state' => $state,
        ])->assertOk();
        $code2 = (string) $handoff2->json('handoff_code');

        $consentRes = $this->postJson('/api/v1/auth/firebase-facebook', [
            'handoff_code' => $code2,
            'handoff_state' => $state,
            'client_platform' => 'android',
        ])->assertStatus(428)
            ->assertJsonPath('requires_consent', true)
            ->assertJsonStructure(['consent_challenge']);

        $challenge = (string) $consentRes->json('consent_challenge');

        $mobileOk = $this->postJson('/api/v1/auth/firebase-facebook', [
            'consent_challenge' => $challenge,
            'privacy_consent' => true,
            'client_platform' => 'android',
        ])->assertOk()
            ->assertJsonPath('user.email', 'dewi.fb@example.test')
            ->assertJsonPath('user.email_verified', true)
            ->assertJsonPath('user.is_verified', true)
            ->assertJsonPath('user.auth_provider', 'facebook')
            ->assertJsonPath('max_session_days', 365);

        $this->assertNotEmpty($mobileOk->json('token'));
        $this->assertNull($mobileOk->json('user.avatar_url'));

        // 4. With oauth_access_token, real Facebook profile picture is fetched from Graph/fbcdn, validated & saved as local WebP
        $fbAvatarRes = $this->postJson('/api/v1/auth/firebase-facebook', [
            'id_token' => $fbMobileJwt,
            'oauth_access_token' => 'fb_oauth_valid_sample_token_123456',
            'privacy_consent' => true,
        ])->assertOk();

        $savedAvatar = (string) $fbAvatarRes->json('user.avatar_url');
        $this->assertStringContainsString('/uploads/avatars/avatar-fb-', $savedAvatar);
        $this->assertStringEndsWith('.webp', $savedAvatar);
        \App\Support\SafeUpload::deleteIfLocal($savedAvatar, 'avatars');
    }

    public function test_authenticated_user_can_link_and_unlink_google_and_facebook_with_conflict_and_lockout_guards(): void
    {
        config()->set('services.firebase.project_id', 'gratoz');

        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $csr = openssl_csr_new(['commonName' => 'securetoken.system.gserviceaccount.com'], $privKey);
        $x509 = openssl_csr_sign($csr, null, $privKey, 30);
        openssl_x509_export($x509, $certPem);

        Http::fake([
            'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com' => Http::response(['bind-kid-1' => $certPem], 200),
        ]);

        $signJwt = function (array $claims) use ($privKey): string {
            $b64 = fn (string $raw): string => rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
            $h = $b64((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'bind-kid-1']));
            $p = $b64((string) json_encode($claims));
            $sig = '';
            openssl_sign($h.'.'.$p, $sig, $privKey, OPENSSL_ALGO_SHA256);

            return $h.'.'.$p.'.'.$b64($sig);
        };

        $now = time();
        $budi = User::where('email', 'budi@gmail.com')->firstOrFail();
        $googleJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'bind-google-uid-budi',
            'email' => 'budi.google@example.test',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);
        $facebookJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'bind-fb-uid-budi',
            'email' => 'budi.fb@example.test',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'facebook.com'],
        ]);

        Sanctum::actingAs($budi);

        // 1. Bind Google & Facebook to same GRATOZ account
        $this->postJson('/api/v1/auth/social/link', [
            'provider' => 'google',
            'id_token' => $googleJwt,
        ])->assertOk()
            ->assertJsonPath('user.google_linked', true)
            ->assertJsonPath('user.google_email', 'budi.google@example.test')
            ->assertJsonPath('user.facebook_linked', false);

        $this->postJson('/api/v1/auth/social/link', [
            'provider' => 'facebook',
            'id_token' => $facebookJwt,
        ])->assertOk()
            ->assertJsonPath('user.google_linked', true)
            ->assertJsonPath('user.facebook_linked', true)
            ->assertJsonPath('user.facebook_email', 'budi.fb@example.test');

        // 2. Another user cannot bind the same Facebook UID
        $otherUser = User::where('id', '!=', $budi->id)->firstOrFail();
        Sanctum::actingAs($otherUser);
        $this->postJson('/api/v1/auth/social/link', [
            'provider' => 'facebook',
            'id_token' => $facebookJwt,
        ])->assertStatus(422)->assertJsonValidationErrors(['provider']);

        // 3. Logging in with the bound Facebook JWT returns Budi's account seamlessly
        auth('sanctum')->forgetUser();
        $this->postJson('/api/v1/auth/firebase-facebook', [
            'id_token' => $facebookJwt,
            'privacy_consent' => true,
        ])->assertOk()->assertJsonPath('user.id', $budi->id);

        // 4. Bound social accounts are permanent and unlinking is permanently blocked (403)
        Sanctum::actingAs($budi->fresh());
        $this->postJson('/api/v1/auth/social/unlink', ['provider' => 'facebook'])
            ->assertStatus(403);
        $this->assertNotNull($budi->fresh()->facebook_uid);
        $this->assertNotNull($budi->fresh()->google_uid);

        $soloSocial = User::create([
            'name' => 'Solo FB',
            'email' => null,
            'phone' => null,
            'password' => null,
            'role' => 'member',
            'city' => 'Bekasi',
            'is_verified' => true,
            'account_status' => 'active',
            'firebase_uid' => 'solo-fb-uid-1',
            'facebook_uid' => 'solo-fb-uid-1',
            'auth_provider' => 'facebook',
        ]);
        Sanctum::actingAs($soloSocial);
        $this->postJson('/api/v1/auth/social/unlink', ['provider' => 'facebook'])
            ->assertStatus(403);
        $this->assertNotNull($soloSocial->fresh()->facebook_uid);
    }

    public function test_firebase_microsoft_auth_link_unlink_and_security_config(): void
    {
        config()->set('services.firebase.project_id', 'gratoz');
        config()->set('services.microsoft.client_id', 'ms-client-id-123');
        config()->set('services.microsoft.tenant_id', 'common');

        $this->getJson('/api/v1/security/config')
            ->assertOk()
            ->assertJsonPath('microsoft.enabled', true)
            ->assertJsonPath('microsoft.client_id', 'ms-client-id-123')
            ->assertJsonPath('microsoft.tenant_id', 'common');

        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $csr = openssl_csr_new(['commonName' => 'securetoken.system.gserviceaccount.com'], $privKey);
        $x509 = openssl_csr_sign($csr, null, $privKey, 30);
        openssl_x509_export($x509, $certPem);

        Http::fake([
            'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com' => Http::response(['ms-kid-1' => $certPem], 200),
        ]);

        $signJwt = function (array $claims) use ($privKey): string {
            $b64 = fn (string $raw): string => rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
            $h = $b64((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'ms-kid-1']));
            $p = $b64((string) json_encode($claims));
            $sig = '';
            openssl_sign($h.'.'.$p, $sig, $privKey, OPENSSL_ALGO_SHA256);

            return $h.'.'.$p.'.'.$b64($sig);
        };

        $now = time();
        $googleJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'ms-cross-google-1',
            'email' => 'cross@example.test',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);
        $microsoftJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'bind-ms-uid-budi',
            'email' => 'budi.ms@outlook.com',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'microsoft.com'],
        ]);

        // Cross-provider token is rejected on /auth/firebase-microsoft
        $this->withServerVariables(['REMOTE_ADDR' => '10.88.77.66'])
            ->postJson('/api/v1/auth/firebase-microsoft', [
                'id_token' => $googleJwt,
                'privacy_consent' => true,
            ])->assertStatus(422)->assertJsonValidationErrors(['id_token']);

        // Bind & unbind Microsoft account cleanly
        $budi = User::where('email', 'budi@gmail.com')->firstOrFail();
        Sanctum::actingAs($budi);

        $this->withServerVariables(['REMOTE_ADDR' => '10.88.77.66'])
            ->postJson('/api/v1/auth/social/link', [
                'provider' => 'microsoft',
                'id_token' => $microsoftJwt,
            ])->assertOk()
            ->assertJsonPath('user.microsoft_linked', true)
            ->assertJsonPath('user.microsoft_email', 'budi.ms@outlook.com');

        // Conflict guard for another user
        $otherUser = User::where('id', '!=', $budi->id)->firstOrFail();
        Sanctum::actingAs($otherUser);
        $this->withServerVariables(['REMOTE_ADDR' => '10.88.77.66'])
            ->postJson('/api/v1/auth/social/link', [
                'provider' => 'microsoft',
                'id_token' => $microsoftJwt,
            ])->assertStatus(422)->assertJsonValidationErrors(['provider']);

        // Login with linked Microsoft token returns Budi's account
        auth('sanctum')->forgetUser();
        $this->withServerVariables(['REMOTE_ADDR' => '10.88.77.66'])
            ->postJson('/api/v1/auth/firebase-microsoft', [
                'id_token' => $microsoftJwt,
                'privacy_consent' => true,
            ])->assertOk()->assertJsonPath('user.id', $budi->id);

        Sanctum::actingAs($budi->fresh());
        $this->withServerVariables(['REMOTE_ADDR' => '10.88.77.66'])
            ->postJson('/api/v1/auth/social/unlink', ['provider' => 'microsoft'])
            ->assertStatus(403);
        $this->assertNotNull($budi->fresh()->microsoft_uid);

        // Saving profile address & coordinates persists to user
        $this->patchJson('/api/v1/auth/me', [
            'city' => 'Bekasi',
            'address' => 'Jl. Ahmad Yani No. 12, Bekasi Selatan',
            'latitude' => -6.23827,
            'longitude' => 106.9924,
        ])->assertOk()
            ->assertJsonPath('user.address', 'Jl. Ahmad Yani No. 12, Bekasi Selatan');
        $this->assertEqualsWithDelta(-6.23827, (float) $budi->fresh()->latitude, 0.0001);
        $this->assertEqualsWithDelta(106.9924, (float) $budi->fresh()->longitude, 0.0001);
    }

    public function test_firebase_github_auth_exchange_link_unlink_and_security_config(): void
    {
        config()->set('services.firebase.project_id', 'gratoz');
        config()->set('services.github.client_id', 'gh-client-id-123');
        config()->set('services.github.client_secret', 'gh-super-secret-xyz');
        config()->set('services.github.redirect_uri', 'https://gratoz.com/__/auth/handler');

        $cfgRes = $this->getJson('/api/v1/security/config')
            ->assertOk()
            ->assertJsonPath('github.enabled', true)
            ->assertJsonPath('github.client_id', 'gh-client-id-123')
            ->assertJsonPath('github.mobile_popup_ready', true);
        $this->assertStringNotContainsString('gh-super-secret-xyz', $cfgRes->getContent());

        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $csr = openssl_csr_new(['commonName' => 'securetoken.system.gserviceaccount.com'], $privKey);
        $x509 = openssl_csr_sign($csr, null, $privKey, 30);
        openssl_x509_export($x509, $certPem);

        Http::fake([
            'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com' => Http::response(['gh-kid-1' => $certPem], 200),
            'https://github.com/login/oauth/access_token' => Http::response([
                'access_token' => 'gho_exchanged_token_123',
                'token_type' => 'bearer',
                'scope' => 'read:user,user:email',
            ], 200),
        ]);

        // Unallowlisted redirect URI is blocked
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/github/exchange', [
                'code' => 'gh-code-123',
                'redirect_uri' => 'https://evil.example.com/callback',
            ])->assertStatus(422)->assertJsonValidationErrors(['redirect_uri']);

        // Valid code exchange returns short-lived OAuth access_token
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/github/exchange', [
                'code' => 'gh-code-123',
                'redirect_uri' => 'https://gratoz.com/__/auth/handler',
            ])->assertOk()
            ->assertJsonPath('access_token', 'gho_exchanged_token_123');

        $signJwt = function (array $claims) use ($privKey): string {
            $b64 = fn (string $raw): string => rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
            $h = $b64((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'gh-kid-1']));
            $p = $b64((string) json_encode($claims));
            $sig = '';
            openssl_sign($h.'.'.$p, $sig, $privKey, OPENSSL_ALGO_SHA256);

            return $h.'.'.$p.'.'.$b64($sig);
        };

        $now = time();
        $googleJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'gh-cross-google-1',
            'email' => 'cross@example.test',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'google.com'],
        ]);
        $githubJwt = $signJwt([
            'aud' => 'gratoz',
            'iss' => 'https://securetoken.google.com/gratoz',
            'sub' => 'bind-gh-uid-budi',
            'email' => 'budi.gh@users.noreply.github.com',
            'email_verified' => true,
            'auth_time' => $now - 5,
            'iat' => $now - 5,
            'exp' => $now + 3600,
            'firebase' => ['sign_in_provider' => 'github.com'],
        ]);

        // Cross-provider token is rejected on /auth/firebase-github
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/firebase-github', [
                'id_token' => $googleJwt,
                'privacy_consent' => true,
            ])->assertStatus(422)->assertJsonValidationErrors(['id_token']);

        // Bind, conflict check, login, and unlink GitHub account cleanly
        $budi = User::where('email', 'budi@gmail.com')->firstOrFail();
        Sanctum::actingAs($budi);

        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/social/link', [
                'provider' => 'github',
                'id_token' => $githubJwt,
            ])->assertOk()
            ->assertJsonPath('user.github_linked', true)
            ->assertJsonPath('user.github_email', 'budi.gh@users.noreply.github.com');

        $otherUser = User::where('id', '!=', $budi->id)->firstOrFail();
        Sanctum::actingAs($otherUser);
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/social/link', [
                'provider' => 'github',
                'id_token' => $githubJwt,
            ])->assertStatus(422)->assertJsonValidationErrors(['provider']);

        auth('sanctum')->forgetUser();
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/firebase-github', [
                'id_token' => $githubJwt,
                'privacy_consent' => true,
            ])->assertOk()->assertJsonPath('user.id', $budi->id);

        Sanctum::actingAs($budi->fresh());
        $this->withServerVariables(['REMOTE_ADDR' => '10.77.66.55'])
            ->postJson('/api/v1/auth/social/unlink', ['provider' => 'github'])
            ->assertStatus(403);
        $this->assertNotNull($budi->fresh()->github_uid);
    }

    public function test_trusted_proxies_ignore_spoofed_forwarded_ip_from_untrusted_peers_and_health_is_throttled(): void
    {
        // Untrusted public peer attempting to spoof X-Forwarded-For must be rate-limited by REMOTE_ADDR
        $spoofedIp = '203.0.113.88';
        $attackerPeer = '198.51.100.77';

        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => $attackerPeer])
                ->withHeaders(['X-Forwarded-For' => $spoofedIp])
                ->postJson('/api/v1/auth/register', [])
                ->assertStatus(422);
        }

        // Changing spoofed header still triggers 429 for the same untrusted REMOTE_ADDR
        $this->withServerVariables(['REMOTE_ADDR' => $attackerPeer])
            ->withHeaders(['X-Forwarded-For' => '203.0.113.99'])
            ->postJson('/api/v1/auth/register', [])
            ->assertStatus(429);

        // Trusted loopback proxy (Nginx) uses forwarded client IP cleanly
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders(['X-Forwarded-For' => '203.0.113.105'])
            ->postJson('/api/v1/auth/register', [])
            ->assertStatus(422);

        $health = $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.5'])
            ->getJson('/api/v1/health')
            ->assertOk();
        $this->assertNotNull($health->headers->get('X-RateLimit-Limit'));

        // Public sitemap.xml must remain completely stateless (zero session/CSRF cookies)
        $sitemap = $this->get('/sitemap.xml')->assertOk();
        $this->assertCount(0, $sitemap->headers->getCookies());
    }

    public function test_web_cookie_auth_issues_httponly_refresh_cookie_rotates_and_clears_on_logout(): void
    {
        $deviceId = 'web-cookie-device-0001-abcdef123456';

        $login = $this->withHeaders([
            'X-Gratoz-Device-Id' => $deviceId,
            'X-Gratoz-Cookie-Auth' => '1',
        ])->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'web',
            'privacy_consent' => true,
        ])->assertOk()
            ->assertJsonPath('refresh_token_mode', 'http_only_cookie')
            ->assertJsonMissingPath('refresh_token');

        $accessToken1 = (string) $login->json('access_token');
        $this->assertNotSame('', $accessToken1);

        $cookies = $login->headers->getCookies();
        $rtCookie1 = collect($cookies)->first(fn ($c) => $c->getName() === 'gratoz_rt');
        $this->assertNotNull($rtCookie1);
        $this->assertTrue($rtCookie1->isHttpOnly());
        $this->assertSame('/api/v1/auth', $rtCookie1->getPath());
        $this->assertSame('lax', strtolower((string) $rtCookie1->getSameSite()));
        $rtValue1 = (string) $rtCookie1->getValue();
        $this->assertStringStartsWith('grz_rt_', $rtValue1);

        // Refresh using ONLY the HttpOnly cookie (no refresh_token in JSON body)
        $refreshed = $this->withCredentials()
            ->withUnencryptedCookie('gratoz_rt', $rtValue1)
            ->withHeaders([
                'X-Gratoz-Device-Id' => $deviceId,
                'X-Gratoz-Cookie-Auth' => '1',
            ])
            ->postJson('/api/v1/auth/refresh', ['client_platform' => 'web'])
            ->assertOk()
            ->assertJsonPath('refresh_token_mode', 'http_only_cookie')
            ->assertJsonMissingPath('refresh_token');

        $accessToken2 = (string) $refreshed->json('access_token');
        $rtCookie2 = collect($refreshed->headers->getCookies())->first(fn ($c) => $c->getName() === 'gratoz_rt');
        $this->assertNotNull($rtCookie2);
        $rtValue2 = (string) $rtCookie2->getValue();
        $this->assertNotSame($rtValue1, $rtValue2);

        // Logout with cookie clears the HttpOnly cookie and revokes the session
        $logout = $this->withCredentials()
            ->withUnencryptedCookie('gratoz_rt', $rtValue2)
            ->withHeaders([
                'Authorization' => "Bearer {$accessToken2}",
                'X-Gratoz-Device-Id' => $deviceId,
                'X-Gratoz-Cookie-Auth' => '1',
            ])
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $clearedCookie = collect($logout->headers->getCookies())->first(fn ($c) => $c->getName() === 'gratoz_rt');
        $this->assertNotNull($clearedCookie);
        $this->assertSame('', (string) $clearedCookie->getValue());

        // Reusing revoked cookie is rejected with 401
        $this->withCredentials()
            ->withUnencryptedCookie('gratoz_rt', $rtValue2)
            ->withHeaders([
                'X-Gratoz-Device-Id' => $deviceId,
                'X-Gratoz-Cookie-Auth' => '1',
            ])
            ->postJson('/api/v1/auth/refresh', ['client_platform' => 'web'])
            ->assertStatus(401);
    }

    public function test_play_integrity_allows_unrooted_uncertified_device_by_default_while_blocking_tampered_apk(): void
    {
        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        openssl_pkey_export($privKey, $privPem);

        config()->set('services.play_integrity.enabled', true);
        config()->set('services.play_integrity.allow_uncertified_device', true);
        config()->set('services.play_integrity.package_name', 'ncs.transkreasi.gratoz');
        config()->set('services.play_integrity.cloud_project_number', '695351621017');
        config()->set('services.play_integrity.service_account_json', json_encode([
            'client_email' => 'gratoz-play-integrity@gratoz.iam.gserviceaccount.com',
            'private_key' => $privPem,
            'token_uri' => 'https://oauth2.googleapis.com/token',
        ]));

        $cExRoot = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();
        $cStrict = $this->postJson('/api/v1/security/play-integrity/challenge', ['purpose' => 'auth'])->assertOk();

        $nowMs = (string) (int) (microtime(true) * 1000);
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fake-oauth', 'expires_in' => 3600], 200),
            'https://playintegrity.googleapis.com/v1/ncs.transkreasi.gratoz:decodeIntegrityToken' => Http::sequence()
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cExRoot->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => ['MEETS_BASIC_INTEGRITY']],
                        'environmentDetails' => ['playProtectVerdict' => 'UNEVALUATED'],
                    ],
                ], 200)
                ->push([
                    'tokenPayloadExternal' => [
                        'requestDetails' => ['requestPackageName' => 'ncs.transkreasi.gratoz', 'timestampMillis' => $nowMs, 'nonce' => (string) $cStrict->json('nonce')],
                        'appIntegrity' => ['appRecognitionVerdict' => 'PLAY_RECOGNIZED'],
                        'deviceIntegrity' => ['deviceRecognitionVerdict' => []],
                        'environmentDetails' => ['playProtectVerdict' => 'UNEVALUATED'],
                    ],
                ], 200),
        ]);

        // Unrooted ex-root / Play Protect uncertified device with genuine Play APK passes when allow_uncertified_device=true
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'ex-root-clean-token',
            'play_integrity_nonce' => (string) $cExRoot->json('nonce'),
        ])->assertOk();

        // When strict certification mode is explicitly enabled, empty deviceRecognitionVerdict is rejected
        config()->set('services.play_integrity.allow_uncertified_device', false);
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budi@gmail.com',
            'password' => 'password',
            'client_platform' => 'android',
            'play_integrity_token' => 'strict-uncertified-token',
            'play_integrity_nonce' => (string) $cStrict->json('nonce'),
        ])->assertStatus(422)->assertJsonValidationErrors(['play_integrity_token']);
    }

    public function test_anti_fraud_blocks_disposable_emails_gmail_alias_farming_and_same_device_multi_account_claims(): void
    {
        // 1. Disposable / temporary throwaway emails are rejected on registration
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Promo Hunter',
            'email' => 'hunter99@mailinator.com',
            'password' => 'StrongPass99!',
            'privacy_consent' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        // 2. Gmail dot/plus alias trick for existing user (budi@gmail.com) is blocked
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi Alias',
            'email' => 'b.u.d.i+promo1@googlemail.com',
            'password' => 'StrongPass99!',
            'privacy_consent' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        // 3. Multi-account voucher claim farming from the exact same device ID is blocked
        config()->set('services.voucher.claim_fee', 0);

        $offer = Offer::where('status', 'active')
            ->where('quota_remaining', '>=', 3)
            ->where('reservation_mode', 'none')
            ->where('claim_limit_per_member', 1)
            ->firstOrFail();

        $userA = User::create([
            'name' => 'AntiFraud Member A',
            'email' => 'antifraud.a@example.com',
            'password' => 'StrongPass99!',
            'role' => 'member',
            'city' => 'Bekasi',
            'account_status' => 'active',
            'is_verified' => true,
            'email_verified_at' => now(),
        ]);
        $userB = User::create([
            'name' => 'AntiFraud Member B',
            'email' => 'antifraud.b@example.com',
            'password' => 'StrongPass99!',
            'role' => 'member',
            'city' => 'Bekasi',
            'account_status' => 'active',
            'is_verified' => true,
            'email_verified_at' => now(),
        ]);
        $sharedDevice = 'shared-phone-device-id-abcdef123456';
        $cleanDevice = 'other-clean-phone-id-9876543210fedcba';

        Sanctum::actingAs($userA);
        $claimA = $this->withHeaders(['X-Gratoz-Device-Id' => $sharedDevice])
            ->postJson("/api/v1/offers/{$offer->id}/claim", [])
            ->assertCreated();

        // 128-bit CSPRNG QR token & internal fraud tracking fields hidden from response
        $this->assertMatchesRegularExpression('/^QR-[0-9A-F]{32}$/', (string) $claimA->json('voucher.qr_token'));
        $claimA->assertJsonMissingPath('voucher.claimed_device_hash')
            ->assertJsonMissingPath('voucher.claimed_ip');

        // Second account using the exact same device cannot farm the same offer
        Sanctum::actingAs($userB);
        $this->withHeaders(['X-Gratoz-Device-Id' => $sharedDevice])
            ->postJson("/api/v1/offers/{$offer->id}/claim", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['offer'])
            ->assertJsonPath('errors.offer.0', 'Perangkat ini sudah mencapai batas klaim untuk penawaran ini.');

        // Legitimate second account on a different device can still claim cleanly
        $this->withHeaders(['X-Gratoz-Device-Id' => $cleanDevice])
            ->postJson("/api/v1/offers/{$offer->id}/claim", [])
            ->assertCreated();
    }

    public function test_database_enforces_bank_acid_wallet_non_negative_ledger_math_idempotency_and_immutability(): void
    {
        $user = User::where('email', 'budi@gmail.com')->firstOrFail();

        // 1. Native prepared statements & connection pool timeout configured for MySQL/MariaDB
        $mysqlOptions = (array) config('database.connections.mysql.options', []);
        if (extension_loaded('pdo_mysql')) {
            $this->assertFalse($mysqlOptions[\PDO::ATTR_EMULATE_PREPARES] ?? true);
            $this->assertSame(5, $mysqlOptions[\PDO::ATTR_TIMEOUT] ?? null);
            $this->assertFalse($mysqlOptions[\PDO::ATTR_PERSISTENT] ?? true); // CLI test runner stays non-persistent
            $this->assertSame('InnoDB', config('database.connections.mysql.engine'));
        }

        // 2. Database trigger rejects negative wallet_balance even via direct SQL
        $negativeBlocked = false;
        try {
            \Illuminate\Support\Facades\DB::table('users')
                ->where('id', $user->id)
                ->update(['wallet_balance' => -1]);
        } catch (\Illuminate\Database\QueryException) {
            $negativeBlocked = true;
        }
        $this->assertTrue($negativeBlocked, 'DB trigger must block negative wallet_balance');

        // 3. Database trigger rejects mathematically inconsistent ledger entry (balance_before + amount != balance_after)
        $badMathBlocked = false;
        try {
            \App\Models\WalletTransaction::create([
                'user_id' => $user->id,
                'type' => 'topup',
                'amount' => 10000,
                'balance_before' => 0,
                'balance_after' => 999999,
                'description' => 'Tampered ledger row',
                'reference_type' => 'wallet_topup',
                'reference_id' => 999901,
            ]);
        } catch (\Illuminate\Database\QueryException) {
            $badMathBlocked = true;
        }
        $this->assertTrue($badMathBlocked, 'DB trigger must block tampered ledger math');

        // 4. Valid ledger row inserts cleanly, duplicate (reference_type, reference_id, type) is blocked by UNIQUE constraint
        $tx = \App\Models\WalletTransaction::create([
            'user_id' => $user->id,
            'type' => 'topup',
            'amount' => 10000,
            'balance_before' => 0,
            'balance_after' => 10000,
            'description' => 'Valid topup ledger row',
            'reference_type' => 'wallet_topup',
            'reference_id' => 999902,
        ]);

        $dupBlocked = false;
        try {
            \App\Models\WalletTransaction::create([
                'user_id' => $user->id,
                'type' => 'topup',
                'amount' => 10000,
                'balance_before' => 10000,
                'balance_after' => 20000,
                'description' => 'Duplicate credit attempt',
                'reference_type' => 'wallet_topup',
                'reference_id' => 999902,
            ]);
        } catch (\Illuminate\Database\QueryException) {
            $dupBlocked = true;
        }
        $this->assertTrue($dupBlocked, 'DB unique constraint must prevent double-credit on same reference');

        // 5. Append-only immutability on wallet_transactions & audit_logs (UPDATE & DELETE blocked)
        $txUpdateBlocked = false;
        try {
            \Illuminate\Support\Facades\DB::table('wallet_transactions')->where('id', $tx->id)->update(['amount' => 50000]);
        } catch (\Illuminate\Database\QueryException) {
            $txUpdateBlocked = true;
        }
        $this->assertTrue($txUpdateBlocked, 'wallet_transactions must reject UPDATE');

        $txDeleteBlocked = false;
        try {
            \Illuminate\Support\Facades\DB::table('wallet_transactions')->where('id', $tx->id)->delete();
        } catch (\Illuminate\Database\QueryException) {
            $txDeleteBlocked = true;
        }
        $this->assertTrue($txDeleteBlocked, 'wallet_transactions must reject DELETE');

        $audit = \App\Models\AuditLog::create([
            'actor_id' => $user->id,
            'entity_type' => 'security',
            'entity_id' => $user->id,
            'action' => 'acid_immutability_probe',
        ]);

        $auditDeleteBlocked = false;
        try {
            \Illuminate\Support\Facades\DB::table('audit_logs')->where('id', $audit->id)->delete();
        } catch (\Illuminate\Database\QueryException) {
            $auditDeleteBlocked = true;
        }
        $this->assertTrue($auditDeleteBlocked, 'audit_logs must reject DELETE');
    }
}
