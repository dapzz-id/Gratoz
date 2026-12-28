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

    public function test_otp_is_hashed_locks_out_after_failed_attempts_and_blocks_admin_takeover(): void
    {
        $otpRes = $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => '081988887777',
        ]);
        $otpRes->assertOk();
        $plainOtp = $otpRes->json('demo_otp');

        $stored = OtpCode::where('identifier', '081988887777')->latest('id')->firstOrFail();
        $this->assertNotSame($plainOtp, $stored->code);
        $this->assertSame(64, strlen($stored->code));

        // 5 invalid guesses trigger lockout on the 6th attempt
        for ($i = 0; $i < 5; $i++) {
            $wrong = $plainOtp === '000000' ? '111111' : '000000';
            $this->postJson('/api/v1/auth/otp/verify', [
                'identifier' => '081988887777',
                'code' => $wrong,
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/otp/verify', [
            'identifier' => '081988887777',
            'code' => $plainOtp,
        ])->assertStatus(429);

        // Privileged admin account cannot log in via OTP
        $adminOtp = $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => 'admin@gratoz.id',
        ])->assertOk()->json('demo_otp');

        $this->postJson('/api/v1/auth/otp/verify', [
            'identifier' => 'admin@gratoz.id',
            'code' => $adminOtp,
        ])->assertStatus(422)->assertJsonValidationErrors(['identifier']);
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
            ->assertJsonPath('user.privacy_consent_version', '2026-12-v1')
            ->assertJsonPath('user.terms_version', '2026-12-v1');

        $token1 = $regRes->json('token');
        $user = User::where('email', 'dewi.pdp@example.test')->firstOrFail();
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
            ->assertJsonPath('legal_consent.privacy_consent_version', '2026-12-v1')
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

        $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => '081955554444',
            'cf_turnstile_token' => 'fake-token-123',
        ])->assertStatus(422)->assertJsonValidationErrors(['cf_turnstile_token']);

        $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => '081955554444',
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
        $claimRes = $this->postJson("/api/v1/offers/{$offer->id}/claim");
        $claimRes->assertCreated();
        $voucherUid = (string) $claimRes->json('voucher.uid');
        $this->assertMatchesRegularExpression(
            '/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
            $voucherUid
        );

        $this->getJson("/api/v1/vouchers/{$voucherUid}")
            ->assertOk()
            ->assertJsonPath('voucher.uid', $voucherUid);

        // User without privacy_consent_at is blocked from receiving a token until consenting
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
            ->assertJsonPath('user.privacy_consent_version', '2026-12-v1');
    }

    public function test_password_reset_prevents_account_enumeration_and_revokes_old_sessions(): void
    {
        // Unregistered email receives the exact same 200 OK generic message (no enumeration leak)
        $unknownRes = $this->postJson('/api/v1/auth/password/forgot', [
            'identifier' => 'tidak.terdaftar@example.test',
        ]);
        $unknownRes->assertOk()
            ->assertJsonPath('message', 'Jika email atau nomor HP tersebut terdaftar, kode verifikasi reset kata sandi telah dikirim.')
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
}
