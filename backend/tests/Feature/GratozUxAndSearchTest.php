<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerMenuItem;
use App\Models\User;
use App\Models\Voucher;
use Database\Seeders\GratozSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GratozUxAndSearchTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GratozSeeder::class);
    }

    public function test_smart_search_suggest_handles_empty_typo_grouped_and_alternatives(): void
    {
        // Empty query stays useful with trending_queries, categories, featured offers & partners
        $emptyRes = $this->getJson('/api/v1/search/suggest');
        $emptyRes->assertOk()
            ->assertJsonStructure([
                'query',
                'offers',
                'partners',
                'categories',
                'trending_queries',
                'did_you_mean',
                'alternatives',
                'is_fuzzy_match',
            ]);
        $this->assertNotEmpty($emptyRes->json('trending_queries'));
        $this->assertNotEmpty($emptyRes->json('offers'));

        // Typo tolerance ("aym geprek" matches Nasi Ayam Geprek, "wrung kit" matches Warung Kita)
        $typoOfferRes = $this->getJson('/api/v1/search/suggest?q=' . urlencode('aym geprek'));
        $typoOfferRes->assertOk();
        $this->assertNotEmpty($typoOfferRes->json('offers'));
        $this->assertStringContainsStringIgnoringCase('geprek', (string) $typoOfferRes->json('offers.0.title'));

        $typoPartnerRes = $this->getJson('/api/v1/search/suggest?q=' . urlencode('wrung kit'));
        $typoPartnerRes->assertOk();
        $this->assertNotEmpty($typoPartnerRes->json('partners'));

        // Unknown query never returns a dead end: supplies fallback alternatives
        $noneRes = $this->getJson('/api/v1/search/suggest?q=zzzzunrelatedquery999');
        $noneRes->assertOk()
            ->assertJsonCount(0, 'offers')
            ->assertJsonCount(0, 'partners');
        $this->assertNotEmpty($noneRes->json('alternatives'));
    }

    public function test_partner_soft_delete_trash_and_restore_preserve_historical_vouchers(): void
    {
        $owner = User::where('email', 'mitra@gratoz.id')->firstOrFail();
        $offer = Offer::where('slug', 'nasi-ayam-geprek-spesial')->firstOrFail();
        $voucher = Voucher::where('offer_id', $offer->id)->first();
        $menuItem = PartnerMenuItem::where('partner_id', $offer->partner_id)->firstOrFail();

        Sanctum::actingAs($owner);

        // Soft delete offer -> hidden from public catalog, listed in partner trash, preserved on existing vouchers
        $this->deleteJson("/api/v1/business/offers/{$offer->id}")
            ->assertOk();

        $this->assertSoftDeleted('offers', ['id' => $offer->id]);
        $this->getJson('/api/v1/offers')->assertOk();
        $this->assertFalse(
            collect($this->getJson('/api/v1/offers')->json('offers'))->pluck('id')->contains($offer->id)
        );

        if ($voucher) {
            $this->assertSame($offer->title, $voucher->fresh(['offer'])->offer?->title);
        }

        // Soft delete menu item as well
        $this->deleteJson("/api/v1/business/menu-items/{$menuItem->id}")->assertOk();
        $this->assertSoftDeleted('partner_menu_items', ['id' => $menuItem->id]);

        // Trash lists both soft-deleted offer and menu item
        $trashRes = $this->getJson('/api/v1/business/trash')->assertOk();
        $this->assertTrue(collect($trashRes->json('offers'))->pluck('id')->contains($offer->id));
        $this->assertTrue(collect($trashRes->json('menu_items'))->pluck('id')->contains($menuItem->id));

        // Restore both
        $this->postJson("/api/v1/business/offers/{$offer->id}/restore")->assertOk();
        $this->postJson("/api/v1/business/menu-items/{$menuItem->id}/restore")->assertOk();
        $this->assertNotSoftDeleted('offers', ['id' => $offer->id]);
        $this->assertNotSoftDeleted('partner_menu_items', ['id' => $menuItem->id]);
    }

    public function test_member_notification_soft_delete_and_restore_respect_ownership(): void
    {
        $member = User::where('email', 'budi@gmail.com')->firstOrFail();
        $other = User::where('email', 'siti@gratoz.id')->firstOrFail();

        $notif = AppNotification::create([
            'user_id' => $member->id,
            'type' => 'promo',
            'title' => 'Test Swipe Dismiss',
            'body' => 'Bisa dihapus dan di-undo.',
            'data' => [],
        ]);

        // Other member cannot delete or restore
        Sanctum::actingAs($other);
        $this->deleteJson("/api/v1/notifications/{$notif->id}")->assertNotFound();
        $this->postJson("/api/v1/notifications/{$notif->id}/restore")->assertNotFound();

        // Owner can soft-delete and restore
        Sanctum::actingAs($member);
        $this->deleteJson("/api/v1/notifications/{$notif->id}")->assertOk();
        $this->assertSoftDeleted('notifications', ['id' => $notif->id]);

        $this->postJson("/api/v1/notifications/{$notif->id}/restore")->assertOk();
        $this->assertNotSoftDeleted('notifications', ['id' => $notif->id]);
    }
}
