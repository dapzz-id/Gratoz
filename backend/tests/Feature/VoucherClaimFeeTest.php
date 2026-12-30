<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\User;
use App\Models\Voucher;
use App\Models\WalletTransaction;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VoucherClaimFeeTest extends TestCase
{
    use RefreshDatabase;

    private User $member;

    private Offer $offer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
        config(['services.voucher.claim_fee' => 1000]);

        $this->member = User::factory()->create(['role' => 'member', 'account_status' => 'active']);
        $this->offer = Offer::where('slug', 'nasi-ayam-geprek-spesial')->firstOrFail();
    }

    private function setBalance(int $balance): void
    {
        User::whereKey($this->member->id)->update(['wallet_balance' => $balance]);
    }

    private function claim(array $payload = ['confirmed_fee' => 1000])
    {
        Sanctum::actingAs($this->member);

        return $this->postJson("/api/v1/offers/{$this->offer->id}/claim", $payload);
    }

    private function decide(int $voucherId, string $decision)
    {
        Sanctum::actingAs($this->offer->partner->owner);

        return $this->postJson("/api/v1/business/reservations/{$voucherId}/decision", ['decision' => $decision]);
    }

    public function test_offer_detail_exposes_claim_fee(): void
    {
        $this->getJson("/api/v1/offers/{$this->offer->slug}")->assertOk()->assertJsonPath('eligibility.claim_fee', 1000);
    }

    public function test_claim_deducts_fee_and_records_ledger(): void
    {
        $this->setBalance(2000);
        $voucherId = $this->claim()->assertCreated()->json('voucher.id');

        $this->assertSame(1000, (int) $this->member->fresh()->wallet_balance);
        $this->assertDatabaseHas('wallet_transactions', [
            'user_id' => $this->member->id,
            'type' => 'debit',
            'amount' => -1000,
            'balance_before' => 2000,
            'balance_after' => 1000,
            'reference_type' => 'voucher',
            'reference_id' => $voucherId,
        ]);
    }

    public function test_insufficient_balance_rolls_back_the_whole_claim(): void
    {
        $this->setBalance(999);
        $quota = $this->offer->fresh()->quota_remaining;

        $this->claim()->assertStatus(422)->assertJsonValidationErrors(['wallet']);

        $this->assertSame(999, (int) $this->member->fresh()->wallet_balance);
        $this->assertSame($quota, $this->offer->fresh()->quota_remaining);
        $this->assertSame(0, Voucher::where('user_id', $this->member->id)->count());
        $this->assertSame(0, WalletTransaction::where('user_id', $this->member->id)->count());
    }

    public function test_client_that_did_not_confirm_the_fee_is_not_charged(): void
    {
        $this->setBalance(5000);

        $this->claim([])->assertStatus(422)->assertJsonValidationErrors(['confirmed_fee']);

        $this->assertSame(5000, (int) $this->member->fresh()->wallet_balance);
    }

    public function test_partner_rejection_refunds_exactly_once(): void
    {
        $this->setBalance(1000);
        $voucherId = $this->claim()->assertCreated()->json('voucher.id');

        $this->decide($voucherId, 'reject')->assertOk();
        $this->assertSame(1000, (int) $this->member->fresh()->wallet_balance);

        $this->decide($voucherId, 'reject')->assertStatus(422);
        $this->assertSame(1000, (int) $this->member->fresh()->wallet_balance);
        $this->assertSame(1, WalletTransaction::where('user_id', $this->member->id)->where('type', 'refund')->count());
    }

    public function test_member_cancellation_and_no_show_are_not_refunded(): void
    {
        $this->setBalance(1000);
        $voucherId = $this->claim()->assertCreated()->json('voucher.id');
        $this->postJson("/api/v1/vouchers/{$voucherId}/cancel")->assertOk();
        $this->assertSame(0, (int) $this->member->fresh()->wallet_balance);

        $this->setBalance(1000);
        $voucherId = $this->claim()->assertCreated()->json('voucher.id');
        $this->decide($voucherId, 'no_show')->assertOk();
        $this->assertSame(0, (int) $this->member->fresh()->wallet_balance);
    }

    public function test_voucher_claimed_before_the_fee_existed_gets_no_refund(): void
    {
        config(['services.voucher.claim_fee' => 0]);
        $voucherId = $this->claim([])->assertCreated()->json('voucher.id');

        $this->decide($voucherId, 'reject')->assertOk();

        $this->assertSame(0, (int) $this->member->fresh()->wallet_balance);
    }
}
