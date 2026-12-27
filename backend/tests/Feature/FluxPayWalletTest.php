<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WalletTopup;
use App\Models\WalletTransaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FluxPayWalletTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.fluxpay.env' => 'sandbox',
            'services.fluxpay.base_url' => 'https://sandbox.fluxpay.id/v1',
            'services.fluxpay.slug' => 'gratoz-test',
            'services.fluxpay.api_key' => 'fp_test_secret_key_12345',
            'services.fluxpay.min_topup' => 10000,
            'services.fluxpay.max_topup' => 10000000,
            'services.fluxpay.methods_cache_ttl' => 300,
        ]);

        Cache::flush();
    }

    public function test_unauthenticated_wallet_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/wallet')->assertStatus(401);
        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 50000,
            'method_type' => 'qris',
        ])->assertStatus(401);
    }

    public function test_payment_methods_are_cached_and_security_headers_are_set(): void
    {
        $user = User::factory()->create(['account_status' => 'active']);
        Sanctum::actingAs($user);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/payment-methods*' => Http::response([
                'success' => true,
                'data' => [
                    'fee_bearer' => 'customer',
                    'methods' => [
                        [
                            'method' => 'qris',
                            'type' => 'qris',
                            'code' => 'QRIS',
                            'name' => 'QRIS',
                            'fee' => ['percent' => 0.7, 'flat' => 0],
                            'min_amount' => 10000,
                            'max_amount' => 10000000,
                        ],
                    ],
                ],
            ], 200),
        ]);

        $res1 = $this->getJson('/api/v1/wallet/payment-methods');
        $res1->assertOk()
            ->assertJsonPath('methods.0.code', 'QRIS')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY');

        $this->assertStringContainsString('no-store', (string) $res1->headers->get('Cache-Control'));

        // Second call should be served from Laravel Cache
        $this->getJson('/api/v1/wallet/payment-methods')->assertOk();

        Http::assertSentCount(1);
    }

    public function test_topup_validation_enforces_owasp_input_bounds_and_active_account(): void
    {
        $user = User::factory()->create(['account_status' => 'active']);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 5000,
            'method_type' => 'qris',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);

        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 50000,
            'method_type' => 'crypto',
        ])->assertStatus(422)->assertJsonValidationErrors(['method_type']);

        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 50000,
            'method_type' => 'va',
        ])->assertStatus(422)->assertJsonValidationErrors(['method_code']);

        $suspended = User::factory()->create(['account_status' => 'suspended']);
        Sanctum::actingAs($suspended);

        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 50000,
            'method_type' => 'qris',
        ])->assertStatus(403);
    }

    public function test_topup_creation_and_idor_protection(): void
    {
        $owner = User::factory()->create(['account_status' => 'active', 'wallet_balance' => 0]);
        $attacker = User::factory()->create(['account_status' => 'active', 'wallet_balance' => 0]);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/charges/qris' => Http::response([
                'success' => true,
                'data' => [
                    'id' => 'fp_tx_001',
                    'reference_id' => 'TOPUP-TEST',
                    'type' => 'qris',
                    'status' => 'pending',
                    'amount' => 100000,
                    'fee' => 700,
                    'total_payment' => 100700,
                    'net_amount' => 100000,
                    'payment' => [
                        'qr_string' => '00020101021226610014ID.CO.QRIS.WWW...',
                    ],
                    'expires_at' => now()->addMinutes(30)->toIso8601String(),
                ],
            ], 200),
        ]);

        Sanctum::actingAs($owner);
        $createRes = $this->postJson('/api/v1/wallet/topup', [
            'amount' => 100000,
            'method_type' => 'qris',
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('topup.status', 'pending')
            ->assertJsonPath('topup.amount', 100000)
            ->assertJsonPath('wallet_balance', 0);

        $topupId = $createRes->json('topup.id');
        $this->assertSame(0, (int) $owner->fresh()->wallet_balance);

        Http::assertSent(function ($request) {
            return $request->hasHeader('X-Project-Slug', 'gratoz-test')
                && $request->hasHeader('Authorization', 'Bearer fp_test_secret_key_12345')
                && $request->hasHeader('Idempotency-Key');
        });

        // Attacker cannot view or cancel owner's top-up (OWASP A01 IDOR)
        Sanctum::actingAs($attacker);
        $this->getJson('/api/v1/wallet/topups/'.$topupId)->assertStatus(403);
        $this->postJson('/api/v1/wallet/topups/'.$topupId.'/cancel')->assertStatus(403);
    }

    public function test_webhook_rejects_invalid_signature_and_expired_timestamp(): void
    {
        $payload = json_encode([
            'id' => 'evt_1',
            'event' => 'transaction.paid',
            'data' => [
                'id' => 'fp_tx_999',
                'reference_id' => 'TOPUP-NONE',
                'status' => 'paid',
                'amount' => 50000,
            ],
        ], JSON_THROW_ON_ERROR);

        $timestamp = (string) time();

        // Invalid signature
        $this->postJson('/api/v1/webhooks/fluxpay', json_decode($payload, true), [
            'X-FluxPay-Timestamp' => $timestamp,
            'X-FluxPay-Signature' => 'deadbeef',
            'X-FluxPay-Event-Id' => 'evt_1',
            'X-FluxPay-Event' => 'transaction.paid',
        ])->assertStatus(401);

        // Expired timestamp (> 5 minutes old)
        $expiredTimestamp = (string) (time() - 360);
        $validSigForExpired = hash_hmac('sha256', $expiredTimestamp.'.'.$payload, 'fp_test_secret_key_12345');

        $this->call(
            'POST',
            '/api/v1/webhooks/fluxpay',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_X_FLUXPAY_TIMESTAMP' => $expiredTimestamp,
                'HTTP_X_FLUXPAY_SIGNATURE' => $validSigForExpired,
                'HTTP_X_FLUXPAY_EVENT_ID' => 'evt_expired',
                'HTTP_X_FLUXPAY_EVENT' => 'transaction.paid',
            ],
            $payload
        )->assertStatus(401);
    }

    public function test_webhook_credits_wallet_atomically_and_prevents_duplicate_crediting(): void
    {
        $user = User::factory()->create(['account_status' => 'active', 'wallet_balance' => 25000]);

        $topup = WalletTopup::create([
            'user_id' => $user->id,
            'reference_id' => 'TOPUP-01TESTABC',
            'fluxpay_transaction_id' => 'fp_tx_credit_1',
            'idempotency_key' => '11111111-1111-4111-8111-111111111111',
            'method_type' => 'va',
            'method_code' => 'BCA',
            'amount' => 150000,
            'fee' => 4000,
            'total_payment' => 154000,
            'net_amount' => 150000,
            'status' => 'pending',
        ]);

        $body = json_encode([
            'id' => 'evt_paid_001',
            'event' => 'transaction.paid',
            'data' => [
                'id' => 'fp_tx_credit_1',
                'reference_id' => 'TOPUP-01TESTABC',
                'status' => 'paid',
                'amount' => 150000,
                'fee' => 4000,
                'total_payment' => 154000,
                'net_amount' => 150000,
                'paid_at' => now()->toIso8601String(),
            ],
        ], JSON_THROW_ON_ERROR);

        $timestamp = (string) time();
        $signature = hash_hmac('sha256', $timestamp.'.'.$body, 'fp_test_secret_key_12345');

        $serverHeaders = [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_FLUXPAY_TIMESTAMP' => $timestamp,
            'HTTP_X_FLUXPAY_SIGNATURE' => $signature,
            'HTTP_X_FLUXPAY_EVENT_ID' => 'evt_paid_001',
            'HTTP_X_FLUXPAY_EVENT' => 'transaction.paid',
        ];

        $this->call('POST', '/api/v1/webhooks/fluxpay', [], [], [], $serverHeaders, $body)
            ->assertOk()
            ->assertJson(['received' => true, 'duplicate' => false]);

        $this->assertSame(175000, (int) $user->fresh()->wallet_balance);
        $this->assertSame('paid', $topup->fresh()->status);
        $this->assertDatabaseCount('wallet_transactions', 1);
        $this->assertSame(25000, WalletTransaction::first()->balance_before);
        $this->assertSame(175000, WalletTransaction::first()->balance_after);

        // Duplicate delivery with same X-FluxPay-Event-Id must NOT credit twice
        $this->call('POST', '/api/v1/webhooks/fluxpay', [], [], [], $serverHeaders, $body)
            ->assertOk()
            ->assertJson(['received' => true, 'duplicate' => true]);

        $this->assertSame(175000, (int) $user->fresh()->wallet_balance);
        $this->assertDatabaseCount('wallet_transactions', 1);
    }
}
