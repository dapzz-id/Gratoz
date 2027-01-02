<?php

namespace Tests\Feature;

use App\Mail\EmailVerificationMail;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\User;
use App\Models\Voucher;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GratozApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
    }

    public function test_categories_expose_only_food_and_fun_as_active(): void
    {
        $response = $this->getJson('/api/v1/categories');

        $response->assertOk();
        $categories = collect($response->json('categories'));

        $activeSlugs = $categories->where('status', 'active')->pluck('slug')->sort()->values()->all();
        $comingSoonSlugs = $categories->where('status', 'coming_soon')->pluck('slug')->sort()->values()->all();

        $this->assertSame(['food', 'fun'], $activeSlugs);
        $this->assertSame(['care', 'daily', 'learn-events', 'services', 'travel'], $comingSoonSlugs);
    }

    public function test_email_registration_creates_member_without_ktp_and_otp_phone_login_is_disabled(): void
    {
        Mail::fake();

        $this->postJson('/api/v1/auth/otp/request', [
            'identifier' => '081900001111',
        ])->assertNotFound();

        $this->postJson('/api/v1/auth/otp/verify', [
            'identifier' => '081900001111',
            'code' => '123456',
        ])->assertNotFound();

        $this->postJson('/api/v1/auth/login', [
            'identifier' => '081900001111',
            'password' => 'StrongPass123!',
        ])->assertStatus(422)->assertJsonValidationErrors(['identifier']);

        $regRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Andi Pratama',
            'email' => 'andi.pratama@example.test',
            'password' => 'StrongPass123!',
            'city' => 'Bekasi',
            'privacy_consent' => true,
        ]);

        $regRes->assertCreated()
            ->assertJsonPath('requires_email_verification', true)
            ->assertJsonPath('user.role', 'member')
            ->assertJsonPath('user.name', 'Andi Pratama')
            ->assertJsonPath('user.email_verified', false)
            ->assertJsonPath('user.is_verified', false)
            ->assertJsonMissingPath('token');

        $sentUrl = null;
        Mail::assertSent(EmailVerificationMail::class, function (EmailVerificationMail $mail) use (&$sentUrl) {
            if ($mail->hasTo('andi.pratama@example.test')) {
                $sentUrl = $mail->verificationUrl;

                return true;
            }

            return false;
        });
        $this->assertIsString($sentUrl);
        $this->assertStringContainsString('/verify-email?', (string) $sentUrl);

        // Login blocked before email verification
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'andi.pratama@example.test',
            'password' => 'StrongPass123!',
        ])->assertStatus(403)
            ->assertJsonPath('requires_email_verification', true);

        parse_str((string) parse_url((string) $sentUrl, PHP_URL_QUERY), $query);
        $uid = (string) ($query['uid'] ?? '');
        $token = (string) ($query['token'] ?? '');
        $this->assertNotSame('', $uid);
        $this->assertNotSame('', $token);

        // Wrong token fails cleanly
        $this->postJson('/api/v1/auth/email/verify', [
            'uid' => $uid,
            'token' => 'wrong-token-value-1234567890',
        ])->assertStatus(422)
            ->assertJsonPath('status', 'failed');

        // Valid verification link activates the account
        $this->postJson('/api/v1/auth/email/verify', [
            'uid' => $uid,
            'token' => $token,
        ])->assertOk()
            ->assertJsonPath('status', 'verified');

        $loginRes = $this->postJson('/api/v1/auth/login', [
            'identifier' => 'andi.pratama@example.test',
            'password' => 'StrongPass123!',
        ]);

        $loginRes->assertOk()
            ->assertJsonPath('user.email', 'andi.pratama@example.test')
            ->assertJsonPath('user.email_verified', true)
            ->assertJsonPath('user.is_verified', true)
            ->assertJsonStructure(['token', 'user']);
    }

    public function test_member_can_claim_food_and_fun_same_day_and_prevents_slot_conflict(): void
    {
        $siti = User::where('email', 'siti@gratoz.id')->firstOrFail();
        Sanctum::actingAs($siti);

        $foodOffer = Offer::where('slug', 'nasi-ayam-geprek-spesial')->firstOrFail();
        $funOffer = Offer::where('slug', 'karaoke-happy-time-1-jam-gratis')->firstOrFail();
        $biliarOffer = Offer::where('slug', 'biliar-star-main-1-jam-gratis')->firstOrFail();

        $siti->forceFill(['wallet_balance' => 5000])->save();
        $foodRes = $this->postJson("/api/v1/offers/{$foodOffer->id}/claim", ['confirmed_fee' => 1000]);
        $foodRes->assertCreated()->assertJsonPath('voucher.status', 'active');

        $date = now()->addDays(2)->toDateString();
        $funRes = $this->postJson("/api/v1/offers/{$funOffer->id}/claim", [
            'reservation_date' => $date,
            'reservation_slot' => '14:00 - 15:00',
            'party_size' => 2,
            'confirmed_fee' => 1000,
        ]);
        $funRes->assertCreated()->assertJsonPath('voucher.status', 'active');

        // Booking a different slot works, but conflicting same date + overlapping slot string is blocked
        $biliarOffer->update(['available_slots' => ['14:00 - 15:00', '16:00 - 17:00']]);
        $conflictRes = $this->postJson("/api/v1/offers/{$biliarOffer->id}/claim", [
            'reservation_date' => $date,
            'reservation_slot' => '14:00 - 15:00',
            'confirmed_fee' => 1000,
        ]);
        $conflictRes->assertStatus(422)->assertJsonValidationErrors(['reservation_slot']);
    }

    public function test_free_offer_cannot_require_purchase_per_blueprint_policy(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $partner = Partner::where('slug', 'warung-kita')->firstOrFail();
        Sanctum::actingAs($owner);

        $res = $this->postJson('/api/v1/business/offers', [
            'partner_id' => $partner->id,
            'category_slug' => 'food',
            'subcategory' => 'Restoran',
            'title' => 'Bakso Gratis Syarat Beli',
            'benefit_type' => 'free_product',
            'benefit_label' => 'Gratis 1 porsi',
            'requires_purchase' => true,
            'description' => 'Tes pelanggaran aturan wajib gratis',
            'quota_total' => 50,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => 'none',
        ]);

        $res->assertStatus(422)->assertJsonValidationErrors(['requires_purchase']);
    }

    public function test_branch_staff_has_restricted_permissions_and_can_verify_assigned_branch_voucher(): void
    {
        $kasir = User::where('email', 'kasir@gratoz.id')->firstOrFail();
        $partner = Partner::where('slug', 'warung-kita')->firstOrFail();
        Sanctum::actingAs($kasir);

        // Staff cannot create offers
        $createRes = $this->postJson('/api/v1/business/offers', [
            'partner_id' => $partner->id,
            'category_slug' => 'food',
            'subcategory' => 'Restoran',
            'title' => 'Program Ilegal Staff',
            'benefit_type' => 'free_product',
            'benefit_label' => 'Gratis',
            'requires_purchase' => false,
            'description' => 'Tidak diizinkan',
            'quota_total' => 10,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => 'none',
        ]);
        $createRes->assertForbidden();

        // Staff can lookup and redeem voucher at their assigned branch (GRZ-7834-XX is at Warung Kita Jl. Melati)
        $lookup = $this->postJson('/api/v1/business/verify/lookup', [
            'code' => 'GRZ-7834-XX',
        ]);
        $lookup->assertOk()->assertJsonPath('can_redeem', true);

        $voucherId = $lookup->json('voucher.id');
        $redeem = $this->postJson('/api/v1/business/verify/redeem', [
            'voucher_id' => $voucherId,
            'voluntary_upsell_amount' => 18000,
        ]);
        $redeem->assertOk()->assertJsonPath('voucher.status', 'used');

        // Staff cannot lookup voucher belonging to Happy Time Karaoke
        $forbiddenLookup = $this->postJson('/api/v1/business/verify/lookup', [
            'code' => 'GRZ-7834-FN',
        ]);
        $forbiddenLookup->assertForbidden();
    }

    public function test_admin_can_moderate_review_offer_and_record_audit_log(): void
    {
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        $pendingOffer = Offer::where('status', 'review')->firstOrFail();
        Sanctum::actingAs($admin);

        $res = $this->postJson("/api/v1/admin/offers/{$pendingOffer->id}/moderate", [
            'action' => 'approve_publish',
            'reason' => 'Aturan transparan dan jelas.',
        ]);

        $res->assertOk()->assertJsonPath('offer.status', 'active');
        $this->assertDatabaseHas('audit_logs', [
            'entity_type' => 'offer',
            'entity_id' => $pendingOffer->id,
            'action' => 'admin_approve_publish',
            'to_status' => 'active',
        ]);
    }

    public function test_offers_can_be_sorted_by_realtime_coordinates(): void
    {
        // Query from coordinates near Kemang, Jakarta Selatan (-6.2607, 106.8141)
        $res = $this->getJson('/api/v1/offers?city=Semua%20Kota&lat=-6.2607&lng=106.8141&sort=nearest');

        $res->assertOk();
        $offers = $res->json('offers');
        $this->assertNotEmpty($offers);

        // Distances must be sorted ascending
        $distances = array_map(fn ($o) => $o['nearest_distance_km'], $offers);
        $sorted = $distances;
        sort($sorted);
        $this->assertSame($sorted, $distances);
    }

    public function test_cities_endpoint_and_flexible_city_filter(): void
    {
        $citiesRes = $this->getJson('/api/v1/cities');
        $citiesRes->assertOk();
        $cities = collect($citiesRes->json('cities'));
        $this->assertTrue($cities->pluck('name')->contains('Bandung'));
        $this->assertTrue($cities->pluck('name')->contains('Kab. Bekasi'));

        // Filter by district or city case-insensitively
        $bandungRes = $this->getJson('/api/v1/offers?city=bandung');
        $bandungRes->assertOk();
        $this->assertNotEmpty($bandungRes->json('offers'));

        $tambunRes = $this->getJson('/api/v1/offers?city=Tambun');
        $tambunRes->assertOk();
        $this->assertNotEmpty($tambunRes->json('offers'));
    }

    public function test_partner_and_user_can_upload_profile_photo(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $partner = Partner::where('slug', 'warung-kita')->firstOrFail();
        Sanctum::actingAs($owner);

        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $partnerFile = UploadedFile::fake()->createWithContent('gerai.png', $pngBytes);

        $res = $this->post('/api/v1/business/partner/photo', [
            'partner_id' => $partner->id,
            'photo' => $partnerFile,
            'sync_user_avatar' => '1',
        ], ['Accept' => 'application/json']);

        $res->assertOk()->assertJsonPath('partner.id', $partner->id);
        $uploadedPath = parse_url($res->json('logo_url'), PHP_URL_PATH);
        $this->assertNotEmpty($uploadedPath);

        $fullDiskPath = public_path(ltrim((string) $uploadedPath, '/'));
        if (File::exists($fullDiskPath)) {
            File::delete($fullDiskPath);
        }
    }

    public function test_business_dashboard_scopes_kpi_distinctly_per_partner_and_branch(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $warungKita = Partner::where('slug', 'warung-kita')->firstOrFail();
        $kopiKita = Partner::where('slug', 'kopi-kita')->firstOrFail();
        Sanctum::actingAs($owner);

        $wkRes = $this->getJson("/api/v1/business/dashboard?partner_id={$warungKita->id}");
        $wkRes->assertOk()->assertJsonPath('scoped_partner_id', $warungKita->id);

        $kkRes = $this->getJson("/api/v1/business/dashboard?partner_id={$kopiKita->id}");
        $kkRes->assertOk()->assertJsonPath('scoped_partner_id', $kopiKita->id);

        // Distinct pure KPI metrics between Warung Kita and Kopi Kita
        $this->assertNotSame($wkRes->json('kpi.voluntary_upsell_total'), $kkRes->json('kpi.voluntary_upsell_total'));
        $this->assertNotSame($wkRes->json('kpi.total_claims'), $kkRes->json('kpi.total_claims'));

        // Branch-level scoping inside Warung Kita (Jl. Melati vs Summarecon)
        $melati = PartnerBranch::where('branch_code', 'GRZ-00101')->firstOrFail();
        $summarecon = PartnerBranch::where('branch_code', 'GRZ-00102')->firstOrFail();

        $mRes = $this->getJson("/api/v1/business/dashboard?partner_id={$warungKita->id}&branch_id={$melati->id}");
        $sRes = $this->getJson("/api/v1/business/dashboard?partner_id={$warungKita->id}&branch_id={$summarecon->id}");
        $mRes->assertOk()->assertJsonPath('scoped_branch_id', $melati->id);
        $sRes->assertOk()->assertJsonPath('scoped_branch_id', $summarecon->id);
        $this->assertNotSame($mRes->json('kpi.total_claims'), $sRes->json('kpi.total_claims'));
    }

    public function test_admin_can_toggle_category_activation_and_moderate_member_status(): void
    {
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        $daily = Category::where('slug', 'daily')->firstOrFail();
        $siti = User::where('email', 'siti@gratoz.id')->firstOrFail();

        Sanctum::actingAs($admin);

        $this->putJson("/api/v1/admin/categories/{$daily->id}", [
            'status' => 'active',
            'activation_note' => 'Pilot aktivasi ritel harian Bekasi.',
        ])->assertOk()->assertJsonPath('category.status', 'active');

        $this->patchJson("/api/v1/admin/members/{$siti->id}/status", [
            'account_status' => 'restricted',
            'risk_note' => 'Pembatasan sementara uji moderasi.',
        ])->assertOk()->assertJsonPath('member.account_status', 'restricted');

        $geprek = Offer::where('slug', 'nasi-ayam-geprek-spesial')->firstOrFail();
        Sanctum::actingAs($siti->fresh());
        $this->getJson("/api/v1/offers/{$geprek->slug}")
            ->assertOk()
            ->assertJsonPath('eligibility.eligible', false);
    }

    public function test_marketing_and_management_portals_enforce_role_and_persist_records(): void
    {
        $marketing = User::where('email', 'marketing@gratoz.id')->firstOrFail();
        $management = User::where('email', 'management@gratoz.id')->firstOrFail();
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();

        Sanctum::actingAs($member);
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();

        Sanctum::actingAs($marketing);
        $this->getJson('/api/v1/operations/marketing/overview')
            ->assertOk()
            ->assertJsonStructure(['kpi', 'stage_counts', 'prospects', 'campaigns', 'city_coverage']);

        $this->postJson('/api/v1/operations/marketing/prospects', [
            'business_name' => 'Bakmi Naga — Bekasi',
            'category_slug' => 'food',
            'city' => 'Bekasi',
            'contact_name' => 'Budianto',
            'estimated_monthly_quota' => 200,
        ])->assertCreated()->assertJsonPath('prospect.stage', 'prospek');

        Sanctum::actingAs($management);
        $this->getJson('/api/v1/operations/management/overview')
            ->assertOk()
            ->assertJsonStructure(['kpi', 'category_performance', 'regional_growth', 'decisions']);

        $this->postJson('/api/v1/operations/management/decisions', [
            'title' => 'Ekspansi Mitra FUN Surabaya Q2',
            'decision_type' => 'expansion',
            'target_region' => 'Surabaya',
            'summary' => 'Menambah minimal 5 mitra hiburan keluarga aktif di Surabaya.',
        ])->assertCreated()->assertJsonPath('decision.status', 'approved');
    }

    public function test_partner_draft_offer_and_staff_verification_note_persist(): void
    {
        $mitra = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $warungKita = Partner::where('slug', 'warung-kita')->firstOrFail();

        Sanctum::actingAs($mitra);
        $this->postJson('/api/v1/business/offers', [
            'partner_id' => $warungKita->id,
            'category_slug' => 'food',
            'subcategory' => 'Minuman',
            'title' => 'Draft Es Jeruk Segar',
            'benefit_type' => 'free_product',
            'benefit_label' => 'Gratis 1 gelas',
            'requires_purchase' => false,
            'description' => 'Draft penawaran internal sebelum diajukan ke Admin.',
            'quota_total' => 50,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => 'none',
            'submit_mode' => 'draft',
        ])->assertCreated()->assertJsonPath('offer.status', 'draft');

        $kasir = User::where('email', 'kasir@gratoz.id')->firstOrFail();
        $voucher = Voucher::where('voucher_code', 'GRZ-7834-XX')->firstOrFail();

        Sanctum::actingAs($kasir);
        $this->postJson('/api/v1/business/verify/redeem', [
            'voucher_id' => $voucher->id,
            'voluntary_upsell_amount' => 15000,
            'verification_note' => 'Diserahkan di meja kasir 1, tanpa syarat beli.',
        ])->assertOk()->assertJsonPath('voucher.verification_note', 'Diserahkan di meja kasir 1, tanpa syarat beli.');
    }
}
