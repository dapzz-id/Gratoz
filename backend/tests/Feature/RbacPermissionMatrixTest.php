<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerStaff;
use App\Models\User;
use App\Models\Voucher;
use App\Models\WalletTopup;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RbacPermissionMatrixTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
    }

    public function test_mobile_password_login_and_token_rotation_work_for_all_roles(): void
    {
        $roleEmails = [
            'superadmin' => 'superadmin@gratoz.id',
            'admin' => 'admin@gratoz.id',
            'management' => 'management@gratoz.id',
            'marketing' => 'marketing@gratoz.id',
            'partner_owner' => 'mitra@gratoz.id',
            'partner_staff' => 'kasir@gratoz.id',
            'member' => 'budi@gmail.com',
        ];

        foreach ($roleEmails as $expectedRole => $email) {
            $user = User::where('email', $email)->firstOrFail();
            $user->forceFill([
                'password' => Hash::make('MobilePass123!'),
                'email_verified_at' => now(),
                'is_verified' => true,
                'privacy_consent_at' => now(),
            ])->save();

            auth()->forgetGuards();
            $loginRes = $this->withHeader('X-Gratoz-Device-Id', 'android-device-'.$expectedRole)
                ->postJson('/api/v1/auth/login', [
                    'identifier' => $email,
                    'password' => 'MobilePass123!',
                    'client_platform' => 'android',
                    'privacy_consent' => true,
                ])->assertOk()
                ->assertJsonPath('user.role', $expectedRole)
                ->assertJsonPath('client_platform', 'android')
                ->assertJsonPath('max_session_days', 365);

            $refreshToken = (string) $loginRes->json('refresh_token');
            $this->assertNotEmpty($refreshToken);

            // Verify mobile refresh rotation works cleanly for this role on Android platform
            auth()->forgetGuards();
            $this->withHeader('X-Gratoz-Device-Id', 'android-device-'.$expectedRole)
                ->postJson('/api/v1/auth/refresh', [
                    'refresh_token' => $refreshToken,
                    'client_platform' => 'android',
                ])->assertOk()
                ->assertJsonPath('user.role', $expectedRole)
                ->assertJsonPath('client_platform', 'android');
        }
    }

    public function test_unauthenticated_guests_cannot_access_any_protected_portal(): void
    {
        $protected = [
            ['GET', '/api/v1/admin/overview'],
            ['GET', '/api/v1/admin/users'],
            ['GET', '/api/v1/admin/feature-flags'],
            ['GET', '/api/v1/admin/analytics'],
            ['GET', '/api/v1/admin/system-logs'],
            ['GET', '/api/v1/business/dashboard'],
            ['GET', '/api/v1/business/offers'],
            ['GET', '/api/v1/operations/marketing/overview'],
            ['GET', '/api/v1/operations/management/overview'],
            ['GET', '/api/v1/wallet'],
        ];

        foreach ($protected as [$method, $uri]) {
            $this->json($method, $uri)->assertUnauthorized();
        }
    }

    public function test_non_admin_roles_are_strictly_blocked_from_all_admin_and_superadmin_endpoints(): void
    {
        $nonAdminEmails = [
            'budi@gmail.com',        // member
            'mitra@gratoz.id',       // partner_owner
            'kasir@gratoz.id',       // partner_staff
            'marketing@gratoz.id',   // marketing
            'management@gratoz.id',  // management
        ];

        foreach ($nonAdminEmails as $email) {
            $user = User::where('email', $email)->firstOrFail();
            Sanctum::actingAs($user);

            $this->getJson('/api/v1/admin/overview')->assertForbidden();
            $this->getJson('/api/v1/admin/users')->assertForbidden();
            $this->postJson('/api/v1/admin/users', [
                'name' => 'Intruder',
                'email' => 'intruder@example.com',
                'password' => 'Password123!',
                'role' => 'admin',
            ])->assertForbidden();
            $this->getJson('/api/v1/admin/feature-flags')->assertForbidden();
            $this->getJson('/api/v1/admin/analytics')->assertForbidden();
            $this->getJson('/api/v1/admin/system-logs')->assertForbidden();
            $this->getJson('/api/v1/admin/audit-logs')->assertForbidden();
        }
    }

    public function test_regular_admin_cannot_create_admin_via_legacy_internal_users_endpoint(): void
    {
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();
        Sanctum::actingAs($admin);

        // Regular admin cannot create another admin or superadmin
        $this->postJson('/api/v1/admin/internal-users', [
            'name' => 'Rogue Admin',
            'email' => 'rogue-admin@gratoz.id',
            'password' => 'Password123!',
            'role' => 'admin',
        ])->assertStatus(422);

        $this->postJson('/api/v1/admin/internal-users', [
            'name' => 'Rogue Super',
            'email' => 'rogue-super@gratoz.id',
            'password' => 'Password123!',
            'role' => 'superadmin',
        ])->assertStatus(422);

        // Regular admin CAN still create marketing/management staff
        $this->postJson('/api/v1/admin/internal-users', [
            'name' => 'Tim Marketing Baru',
            'email' => 'marketing-baru@gratoz.id',
            'password' => 'Password123!',
            'role' => 'marketing',
        ])->assertCreated();
    }

    public function test_member_marketing_and_management_cannot_access_merchant_business_endpoints(): void
    {
        $nonMerchantEmails = [
            'budi@gmail.com',       // member
            'marketing@gratoz.id',  // marketing
            'management@gratoz.id', // management
        ];

        $offer = Offer::firstOrFail();
        $branch = PartnerBranch::firstOrFail();

        foreach ($nonMerchantEmails as $email) {
            $user = User::where('email', $email)->firstOrFail();
            Sanctum::actingAs($user);

            $this->getJson('/api/v1/business/dashboard')->assertForbidden();
            $this->getJson('/api/v1/business/offers')->assertForbidden();
            $this->postJson('/api/v1/business/offers', ['title' => 'Fake Offer'])->assertForbidden();
            $this->patchJson('/api/v1/business/partner', ['name' => 'Hijack'])->assertForbidden();
            $this->postJson('/api/v1/business/branches', ['name' => 'Fake Branch'])->assertForbidden();
            $this->deleteJson("/api/v1/business/branches/{$branch->id}")->assertForbidden();
            $this->postJson('/api/v1/business/staff', ['name' => 'Fake Staff'])->assertForbidden();
            $this->postJson('/api/v1/business/verify/lookup', ['code' => 'GRZ-7834-XX'])->assertForbidden();
            $this->postJson('/api/v1/business/verify/redeem', ['code' => 'GRZ-7834-XX'])->assertForbidden();
            $this->deleteJson("/api/v1/business/offers/{$offer->id}")->assertForbidden();
        }
    }

    public function test_partner_staff_cannot_perform_owner_only_actions_and_cannot_access_operations_portals(): void
    {
        $kasir = User::where('email', 'kasir@gratoz.id')->firstOrFail();
        $branch = PartnerBranch::firstOrFail();
        $staff = PartnerStaff::where('user_id', $kasir->id)->firstOrFail();

        // Even if can_manage_offers is true, partner_staff must STILL be blocked from owner-only actions
        $staff->update(['can_manage_offers' => true]);

        Sanctum::actingAs($kasir);

        // Owner-only endpoints blocked
        $this->patchJson('/api/v1/business/partner', [
            'name' => 'Diubah Kasir',
            'category_focus' => 'food',
            'business_type' => 'Restoran',
        ])->assertForbidden();
        $this->patchJson('/api/v1/business/partner/qr-settings', [
            'qr_logo_mode' => 'gratoz',
        ])->assertForbidden();
        $this->postJson('/api/v1/business/branches', [
            'name' => 'Cabang Ilegal',
            'address' => 'Jl. Gelap',
            'city' => 'Bekasi',
        ])->assertForbidden();
        $this->deleteJson("/api/v1/business/branches/{$branch->id}")->assertForbidden();
        $this->postJson('/api/v1/business/staff', [
            'name' => 'Kasir Gelap',
            'email' => 'gelap@gratoz.id',
            'password' => 'Password123!',
        ])->assertForbidden();

        // Operations portals blocked for partner_staff and partner_owner
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();

        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();
    }

    public function test_marketing_and_management_roles_are_strictly_isolated_from_each_other(): void
    {
        $marketing = User::where('email', 'marketing@gratoz.id')->firstOrFail();
        $management = User::where('email', 'management@gratoz.id')->firstOrFail();
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();

        Sanctum::actingAs($marketing);
        $this->getJson('/api/v1/operations/marketing/overview')->assertOk();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();

        Sanctum::actingAs($management);
        $this->getJson('/api/v1/operations/management/overview')->assertOk();
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();

        Sanctum::actingAs($member);
        $this->getJson('/api/v1/operations/marketing/overview')->assertForbidden();
        $this->getJson('/api/v1/operations/management/overview')->assertForbidden();
    }

    public function test_cross_tenant_idor_protection_for_merchants_and_members(): void
    {
        // 1. Merchant B cannot edit/delete Merchant A's offer or branches
        $partnerAOffer = Offer::firstOrFail();
        $ownerB = User::create([
            'name' => 'Pemilik Mitra B',
            'email' => 'mitra-b@gratoz.id',
            'password' => Hash::make('Password123!'),
            'role' => 'partner_owner',
            'city' => 'Bandung',
            'is_verified' => true,
            'email_verified_at' => now(),
            'account_status' => 'active',
            'privacy_consent_at' => now(),
        ]);
        Partner::create([
            'owner_id' => $ownerB->id,
            'name' => 'Mitra B Bandung',
            'slug' => 'mitra-b-bandung',
            'category_focus' => 'food',
            'business_type' => 'Kafe',
            'status' => 'active',
        ]);

        Sanctum::actingAs($ownerB);
        $this->patchJson("/api/v1/business/offers/{$partnerAOffer->id}", [
            'title' => 'Dibajak Mitra B',
        ])->assertForbidden();
        $this->deleteJson("/api/v1/business/offers/{$partnerAOffer->id}")->assertForbidden();

        // 2. Member B (Siti) cannot view/cancel Member A (Budi)'s voucher or wallet top-up
        $budi = User::where('email', 'budi@gmail.com')->firstOrFail();
        $siti = User::where('email', 'siti@gratoz.id')->firstOrFail();
        $budiVoucher = Voucher::where('user_id', $budi->id)->firstOrFail();
        $budiTopup = WalletTopup::create([
            'user_id' => $budi->id,
            'reference_id' => 'TOPUP-IDOR-001',
            'idempotency_key' => 'idor-idem-001',
            'method_type' => 'qris',
            'method_code' => 'QRIS',
            'amount' => 10000,
            'fee' => 500,
            'total_payment' => 10500,
            'net_amount' => 10000,
            'status' => 'pending',
        ]);

        Sanctum::actingAs($siti);
        $this->getJson("/api/v1/vouchers/{$budiVoucher->id}")->assertNotFound();
        $this->postJson("/api/v1/vouchers/{$budiVoucher->id}/cancel")->assertNotFound();
        $this->getJson("/api/v1/wallet/topups/{$budiTopup->id}")->assertForbidden();
    }
}
