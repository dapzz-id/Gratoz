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

    public function test_voucher_is_valid_for_24_hours_with_a_static_qr(): void
    {
        $this->freezeSecond();
        $this->setBalance(1000);
        $voucher = Voucher::findOrFail($this->claim()->assertCreated()->json('voucher.id'));
        $qr = $voucher->qr_token;

        $this->assertTrue($voucher->expires_at->equalTo(now()->addHours(24)));
        $this->postJson("/api/v1/vouchers/{$voucher->id}/refresh-qr")->assertOk()->assertJsonPath('qr_token', $qr);

        $this->travel(23)->hours();
        Sanctum::actingAs($this->offer->partner->owner);
        $this->postJson('/api/v1/business/verify/lookup', ['code' => $qr])->assertOk()->assertJsonPath('can_redeem', true);
    }

    public function test_expired_voucher_is_forfeited_without_refund(): void
    {
        $this->setBalance(1000);
        $voucherId = $this->claim()->assertCreated()->json('voucher.id');
        $this->travel(25)->hours();

        Sanctum::actingAs($this->offer->partner->owner);
        $this->postJson('/api/v1/business/verify/redeem', ['voucher_id' => $voucherId])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Masa berlaku voucher ini telah habis.');
        $this->assertSame('expired', Voucher::findOrFail($voucherId)->status);
        $this->decide($voucherId, 'reject')->assertStatus(422);

        $this->assertSame(0, (int) $this->member->fresh()->wallet_balance);
    }

    public function test_overdue_voucher_moves_to_history_when_member_opens_the_list(): void
    {
        $this->setBalance(1000);
        $this->claim()->assertCreated();
        $this->travel(25)->hours();

        $this->getJson('/api/v1/vouchers?tab=history')->assertOk()
            ->assertJsonPath('counts.active', 0)
            ->assertJsonPath('vouchers.0.status', 'expired');
    }

    public function test_offer_ending_sooner_shortens_the_voucher(): void
    {
        $this->freezeSecond();
        $this->setBalance(1000);
        $this->offer->update(['ends_at' => now()->addHours(3)]);

        $voucher = Voucher::findOrFail($this->claim()->assertCreated()->json('voucher.id'));

        $this->assertTrue($voucher->expires_at->equalTo(now()->addHours(3)));
    }

    public function test_reservation_voucher_is_valid_until_the_end_of_the_reserved_day(): void
    {
        $this->setBalance(1000);
        $this->offer = Offer::where('slug', 'karaoke-happy-time-1-jam-gratis')->firstOrFail();
        $date = now('Asia/Jakarta')->addDays(3)->toDateString();

        $voucher = Voucher::findOrFail($this->claim([
            'confirmed_fee' => 1000,
            'reservation_date' => $date,
            'reservation_slot' => '14:00 - 15:00',
        ])->assertCreated()->json('voucher.id'));

        $this->assertSame("{$date} 23:59:59", $voucher->expires_at->setTimezone('Asia/Jakarta')->toDateTimeString());
    }

    public function test_voucher_claimed_before_the_fee_existed_gets_no_refund(): void
    {
        config(['services.voucher.claim_fee' => 0]);
        $voucherId = $this->claim([])->assertCreated()->json('voucher.id');

        $this->decide($voucherId, 'reject')->assertOk();

        $this->assertSame(0, (int) $this->member->fresh()->wallet_balance);
    }
}
