<?php

namespace Tests\Feature;

use App\Models\FeatureFlag;
use App\Models\User;
use App\Models\WalletTopup;
use App\Models\WalletTransaction;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminSuperadminGovernanceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
    }

    public function test_superadmin_hierarchy_and_role_guards(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();
        $admin = User::where('email', 'admin@gratoz.id')->firstOrFail();

        // Superadmin can access admin, business, marketing, and management endpoints
        Sanctum::actingAs($superadmin);
        $this->getJson('/api/v1/admin/overview')->assertOk();
        $this->getJson('/api/v1/admin/users')->assertOk()->assertJsonPath('actor_is_superadmin', true);
        $this->getJson('/api/v1/operations/marketing/overview')->assertOk();
        $this->getJson('/api/v1/operations/management/overview')->assertOk();

        // Superadmin can create a new admin user
        $createRes = $this->postJson('/api/v1/admin/users', [
            'name' => 'Admin Baru',
            'email' => 'admin-baru@gratoz.id',
            'password' => 'SuperSecure123!',
            'role' => 'admin',
            'city' => 'Jakarta',
        ])->assertCreated();
        $newAdminId = $createRes->json('user.id');

        // Regular admin CANNOT create superadmin or modify/ban/delete superadmin
        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/users', [
            'name' => 'Unauthorized Super',
            'email' => 'fake-super@gratoz.id',
            'password' => 'SuperSecure123!',
            'role' => 'superadmin',
        ])->assertStatus(422);

        $this->patchJson("/api/v1/admin/users/{$superadmin->id}", [
            'name' => 'Hacked Name',
        ])->assertForbidden();

        $this->postJson("/api/v1/admin/users/{$superadmin->id}/moderate", [
            'action' => 'ban',
            'reason' => 'Attempt by lower admin',
        ])->assertForbidden();

        $this->deleteJson("/api/v1/admin/users/{$superadmin->id}")->assertForbidden();
        $this->deleteJson("/api/v1/admin/users/{$newAdminId}")->assertForbidden();

        // Self-ban / self-delete is strictly blocked even for superadmin
        Sanctum::actingAs($superadmin);
        $this->postJson("/api/v1/admin/users/{$superadmin->id}/moderate", [
            'action' => 'ban',
        ])->assertStatus(422);
        $this->deleteJson("/api/v1/admin/users/{$superadmin->id}")->assertStatus(422);
    }

    public function test_timed_suspend_auto_lifts_on_expiry_and_permanent_ban_revokes_sessions(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $memberToken = $member->createToken('test-device')->plainTextToken;

        // 1. Timed suspend for 2 hours revokes token & blocks access
        Sanctum::actingAs($superadmin);
        $this->postJson("/api/v1/admin/users/{$member->id}/moderate", [
            'action' => 'suspend',
            'duration_hours' => 2,
            'reason' => 'Uji coba suspend 2 jam',
        ])->assertOk()
            ->assertJsonPath('user.account_status', 'suspended');

        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $member->id]);

        auth()->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$memberToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        // Fresh token while still suspended is blocked with 403
        $suspendedToken = $member->createToken('still-suspended')->plainTextToken;
        auth()->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$suspendedToken)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();

        // 2. Once suspended_until is in the past, account automatically reactivates!
        $member->forceFill([
            'account_status' => 'suspended',
            'suspended_until' => now()->subMinutes(5),
        ])->save();

        $freshTokenAfterExpiry = $member->createToken('after-expiry')->plainTextToken;
        auth()->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$freshTokenAfterExpiry)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.account_status', 'active');

        $this->assertSame('active', $member->fresh()->account_status);
        $this->assertNull($member->fresh()->suspended_until);

        // 3. Permanent ban blocks user indefinitely
        Sanctum::actingAs($superadmin);
        $this->postJson("/api/v1/admin/users/{$member->id}/moderate", [
            'action' => 'ban',
            'reason' => 'Pelanggaran berat multi-akun',
        ])->assertOk()
            ->assertJsonPath('user.account_status', 'banned')
            ->assertJsonPath('user.ban_reason', 'Pelanggaran berat multi-akun');

        $bannedToken = $member->createToken('banned-token')->plainTextToken;
        auth()->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$bannedToken)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();
    }

    public function test_safe_user_deletion_preserves_immutable_wallet_ledger(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();

        // Create an immutable wallet ledger entry for this member
        $member->forceFill(['wallet_balance' => 15000])->save();
        WalletTransaction::create([
            'user_id' => $member->id,
            'type' => 'topup',
            'amount' => 15000,
            'balance_before' => 0,
            'balance_after' => 15000,
            'description' => 'Topup uji ledger',
            'reference_type' => 'wallet_topup',
            'reference_id' => 999001,
        ]);

        // Deleting user must succeed (anonymize + deleted_at) without violating ACID ledger triggers
        Sanctum::actingAs($superadmin);
        $this->deleteJson("/api/v1/admin/users/{$member->id}", [
            'reason' => 'Penghapusan akun sesuai permintaan',
        ])->assertOk();

        $fresh = $member->fresh();
        $this->assertSame('deleted', $fresh->account_status);
        $this->assertNotNull($fresh->deleted_at);
        $this->assertNull($fresh->email);
        $this->assertDatabaseHas('wallet_transactions', ['user_id' => $member->id, 'reference_id' => 999001]);
    }

    public function test_feature_flags_control_public_disabled_and_tester_allowlist_access(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();
        $tester = User::where('email', 'siti@gratoz.id')->firstOrFail();
        $publicUser = User::where('email', 'budi@gmail.com')->firstOrFail();

        $feedbackFlag = FeatureFlag::where('key', 'feedback_submission')->firstOrFail();

        // 1. Set feedback_submission to allowlist ONLY for tester email (siti@gratoz.id)
        Sanctum::actingAs($superadmin);
        $this->patchJson("/api/v1/admin/feature-flags/{$feedbackFlag->id}", [
            'access_mode' => 'allowlist',
            'allowed_roles' => ['superadmin'],
            'allowed_emails' => ['siti@gratoz.id'],
            'maintenance_message' => 'Fitur feedback sedang diuji oleh tim QA.',
        ])->assertOk();

        // Public member (budi) is blocked with 503 & sees enabled=false in /features
        Sanctum::actingAs($publicUser);
        $this->getJson('/api/v1/features')
            ->assertOk()
            ->assertJsonPath('features.feedback_submission.enabled', false)
            ->assertJsonPath('wallet_policy.payout_enabled', false);

        $this->postJson('/api/v1/feedback', [
            'category' => 'saran',
            'message' => 'Seharusnya diblokir untuk user publik',
        ])->assertStatus(503)
            ->assertJsonPath('feature_key', 'feedback_submission')
            ->assertJsonPath('feature_restricted', true);

        // Allowlisted tester (siti) sees enabled=true & can submit feedback!
        Sanctum::actingAs($tester);
        $this->getJson('/api/v1/features')
            ->assertOk()
            ->assertJsonPath('features.feedback_submission.enabled', true)
            ->assertJsonPath('features.feedback_submission.is_beta_access', true);

        $this->postJson('/api/v1/feedback', [
            'category' => 'bug',
            'message' => 'Tester QA berhasil mengakses fitur uji coba ini.',
        ])->assertCreated();

        // 2. Set feedback_submission to disabled -> even tester is blocked!
        Sanctum::actingAs($superadmin);
        $this->patchJson("/api/v1/admin/feature-flags/{$feedbackFlag->id}", [
            'access_mode' => 'disabled',
            'maintenance_message' => 'Sedang perbaikan bug darurat.',
        ])->assertOk();

        Sanctum::actingAs($tester);
        $this->postJson('/api/v1/feedback', [
            'category' => 'bug',
            'message' => 'Harus diblokir saat mode disabled',
        ])->assertStatus(503)
            ->assertJsonPath('message', 'Sedang perbaikan bug darurat.');

        // 3. Superadmin can create & delete a custom feature flag for new features in testing
        Sanctum::actingAs($superadmin);
        $created = $this->postJson('/api/v1/admin/feature-flags', [
            'key' => 'flash_sale_beta',
            'name' => 'Flash Sale Beta',
            'category' => 'beta',
            'access_mode' => 'allowlist',
            'allowed_emails' => ['siti@gratoz.id'],
        ])->assertCreated();

        $flagId = $created->json('feature_flag.id');
        $this->deleteJson("/api/v1/admin/feature-flags/{$flagId}")->assertOk();
    }

    public function test_analytics_returns_monthly_yearly_growth_voucher_profit_topup_net_and_non_payout_policy(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();

        // Seed paid top-up (gross 52500, fee 2500, net 50000) & voucher purchase/refund ledger (debit 20000, refund 5000 => net 15000)
        WalletTopup::create([
            'user_id' => $member->id,
            'reference_id' => 'TOPUP-ANA-001',
            'idempotency_key' => 'test-idem-ana-001',
            'method_type' => 'qris',
            'method_code' => 'QRIS',
            'amount' => 50000,
            'fee' => 2500,
            'total_payment' => 52500,
            'net_amount' => 50000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $member->forceFill(['wallet_balance' => 35000])->save();
        WalletTransaction::create([
            'user_id' => $member->id,
            'type' => 'topup',
            'amount' => 50000,
            'balance_before' => 0,
            'balance_after' => 50000,
            'description' => 'Topup saldo',
            'reference_type' => 'wallet_topup',
            'reference_id' => 777001,
        ]);
        WalletTransaction::create([
            'user_id' => $member->id,
            'type' => 'debit',
            'amount' => -20000,
            'balance_before' => 50000,
            'balance_after' => 30000,
            'description' => 'Pembelian voucher',
            'reference_type' => 'voucher',
            'reference_id' => 777002,
        ]);
        WalletTransaction::create([
            'user_id' => $member->id,
            'type' => 'refund',
            'amount' => 5000,
            'balance_before' => 30000,
            'balance_after' => 35000,
            'description' => 'Refund voucher',
            'reference_type' => 'voucher',
            'reference_id' => 777003,
        ]);

        Sanctum::actingAs($superadmin);

        // Monthly analytics
        $monthly = $this->getJson('/api/v1/admin/analytics?granularity=monthly')
            ->assertOk()
            ->assertJsonPath('granularity', 'monthly')
            ->assertJsonPath('kpi.voucher_revenue_gross', 20000)
            ->assertJsonPath('kpi.voucher_refunds', 5000)
            ->assertJsonPath('kpi.voucher_profit_net', 15000)
            ->assertJsonPath('kpi.topup_gross_total', 52500)
            ->assertJsonPath('kpi.topup_gateway_fee_total', 2500)
            ->assertJsonPath('kpi.topup_net_total', 50000)
            ->assertJsonPath('kpi.total_user_wallet_balance', 35000)
            ->assertJsonPath('kpi.payout_enabled', false);

        $this->assertCount(12, $monthly->json('series'));

        // Yearly analytics
        $yearly = $this->getJson('/api/v1/admin/analytics?granularity=yearly')
            ->assertOk()
            ->assertJsonPath('granularity', 'yearly')
            ->assertJsonPath('kpi.payout_enabled', false);

        $this->assertCount(5, $yearly->json('series'));
    }

    public function test_audit_log_filters_and_redacted_system_logs(): void
    {
        $superadmin = User::where('email', 'superadmin@gratoz.id')->firstOrFail();

        // Append a temporary log line with a fake secret to verify redaction
        $logPath = storage_path('logs/laravel.log');
        $hadFile = File::exists($logPath);
        $backup = $hadFile ? File::get($logPath) : null;

        File::ensureDirectoryExists(dirname($logPath));
        File::append(
            $logPath,
            "\n[2027-01-02 12:00:00] testing.ERROR: Simulated failure Authorization: Bearer SUPERSECRETTOKEN123 grz_rt_abcdef123456 password=MySecretPass\n"
        );

        try {
            Sanctum::actingAs($superadmin);

            $this->getJson('/api/v1/admin/audit-logs?entity_type=user')
                ->assertOk()
                ->assertJsonStructure(['audit_logs', 'summary' => ['total', 'security', 'user_moderation', 'feature_flags', 'finance']]);

            $sysLogs = $this->getJson('/api/v1/admin/system-logs?level=ERROR&q=Simulated')
                ->assertOk();

            $firstMsg = (string) $sysLogs->json('entries.0.message');
            $this->assertStringContainsString('Simulated failure', $firstMsg);
            $this->assertStringNotContainsString('SUPERSECRETTOKEN123', $firstMsg);
            $this->assertStringNotContainsString('grz_rt_abcdef123456', $firstMsg);
            $this->assertStringNotContainsString('MySecretPass', $firstMsg);
            $this->assertStringContainsString('[REDACTED]', $firstMsg);
        } finally {
            if ($hadFile && $backup !== null) {
                File::put($logPath, $backup);
            } elseif (! $hadFile && File::exists($logPath)) {
                File::delete($logPath);
            }
        }
    }
}
