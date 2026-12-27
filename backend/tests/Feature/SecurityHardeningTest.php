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
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');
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
}
