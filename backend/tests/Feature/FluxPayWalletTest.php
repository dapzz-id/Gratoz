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
            'services.fluxpay.base_url' => null,
            'services.fluxpay.slug' => 'gratoz-test',
            'services.fluxpay.api_key' => 'fp_test_secret_key_12345',
            'services.fluxpay.min_topup' => 2000,
            'services.fluxpay.max_topup' => 10000000,
            'services.fluxpay.qris_only_below' => 10000,
            'services.fluxpay.order_window_hours' => 24,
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

        // Below Rp 2.000 rejected (1999 & 1500)
        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 1999,
            'method_type' => 'qris',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);

        // Between Rp 2.000 and Rp 9.999 only allows QRIS (non-QRIS rejected)
        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 5000,
            'method_type' => 'va',
            'method_code' => 'BRI',
        ])->assertStatus(422)->assertJsonValidationErrors(['method_type']);

        // E-Wallet below FluxPay minimum (Rp 15.000) rejected
        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 12000,
            'method_type' => 'ewallet',
            'method_code' => 'SHOPEEPAY',
            'customer_phone' => '081234567890',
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

    public function test_below_10k_topup_auto_routes_to_qris_with_2k_minimum(): void
    {
        $user = User::factory()->create(['account_status' => 'active', 'wallet_balance' => 0]);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/charges/qris' => Http::response([
                'success' => true,
                'data' => [
                    'id' => 'fp_tx_2k_qris',
                    'reference_id' => 'TOPUP-2K',
                    'type' => 'qris',
                    'status' => 'pending',
                    'amount' => 2000,
                    'fee' => 334,
                    'total_payment' => 2334,
                    'net_amount' => 2000,
                    'payment' => [
                        'qr_string' => '00020101021226610014ID.CO.QRIS.2K',
                    ],
                    'expires_at' => now()->addMinutes(30)->toIso8601String(),
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        // Omit method_type -> automatically routed to QRIS for nominal < 10.000
        $res = $this->postJson('/api/v1/wallet/topup', [
            'amount' => 2000,
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('topup.method_type', 'qris')
            ->assertJsonPath('topup.method_code', 'QRIS')
            ->assertJsonPath('topup.amount', 2000);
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

    public function test_expired_gateway_charge_renews_with_same_order_id_within_24h_and_receipt_works(): void
    {
        $user = User::factory()->create([
            'account_status' => 'active',
            'wallet_balance' => 0,
            'name' => 'Budi Santoso',
        ]);

        $topup = WalletTopup::create([
            'user_id' => $user->id,
            'reference_id' => 'TOPUP-SAMEORDER123',
            'fluxpay_transaction_id' => 'fp_tx_old_expired',
            'idempotency_key' => '22222222-2222-4222-8222-222222222222',
            'method_type' => 'qris',
            'method_code' => 'QRIS',
            'amount' => 5000,
            'fee' => 355,
            'total_payment' => 5355,
            'net_amount' => 5000,
            'status' => 'expired',
            'attempt_count' => 1,
            'expires_at' => now()->subMinutes(5),
            'order_expires_at' => now()->addHours(20),
        ]);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/charges/qris' => Http::response([
                'success' => true,
                'data' => [
                    'id' => 'fp_tx_renewed_002',
                    'reference_id' => 'TOPUP-SAMEORDER123',
                    'type' => 'qris',
                    'status' => 'pending',
                    'amount' => 5000,
                    'fee' => 355,
                    'total_payment' => 5355,
                    'net_amount' => 5000,
                    'payment' => [
                        'qr_string' => '00020101021226610014ID.CO.QRIS.RENEWED',
                    ],
                    'expires_at' => now()->addMinutes(30)->toIso8601String(),
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $retryRes = $this->postJson('/api/v1/wallet/topups/'.$topup->id.'/retry');
        $retryRes->assertOk()
            ->assertJsonPath('renewed', true)
            ->assertJsonPath('topup.reference_id', 'TOPUP-SAMEORDER123')
            ->assertJsonPath('topup.fluxpay_transaction_id', 'fp_tx_renewed_002')
            ->assertJsonPath('topup.amount', 5000)
            ->assertJsonPath('topup.status', 'pending')
            ->assertJsonPath('topup.attempt_count', 2);

        Http::assertSent(function ($request) {
            return $request['reference_id'] === 'TOPUP-SAMEORDER123'
                && (int) $request['amount'] === 5000
                && $request->header('Idempotency-Key')[0] !== '22222222-2222-4222-8222-222222222222';
        });

        // Delayed expired webhook from old gateway charge MUST NOT expire the newly renewed charge
        $staleBody = json_encode([
            'id' => 'evt_stale_expired',
            'event' => 'transaction.expired',
            'data' => [
                'id' => 'fp_tx_old_expired',
                'reference_id' => 'TOPUP-SAMEORDER123',
                'status' => 'expired',
                'amount' => 5000,
            ],
        ], JSON_THROW_ON_ERROR);
        $ts = (string) time();
        $sig = hash_hmac('sha256', $ts.'.'.$staleBody, 'fp_test_secret_key_12345');

        $this->call('POST', '/api/v1/webhooks/fluxpay', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_FLUXPAY_TIMESTAMP' => $ts,
            'HTTP_X_FLUXPAY_SIGNATURE' => $sig,
            'HTTP_X_FLUXPAY_EVENT_ID' => 'evt_stale_expired',
            'HTTP_X_FLUXPAY_EVENT' => 'transaction.expired',
        ], $staleBody)->assertOk();

        $this->assertSame('pending', $topup->fresh()->status);

        // Receipt endpoint check
        $this->getJson('/api/v1/wallet/topups/'.$topup->id.'/receipt')
            ->assertOk()
            ->assertJsonPath('receipt.order_id', 'TOPUP-SAMEORDER123')
            ->assertJsonPath('receipt.gateway_transaction_id', 'fp_tx_renewed_002')
            ->assertJsonPath('receipt.customer_name', 'Budi Santoso')
            ->assertJsonPath('receipt.amount', 5000);

        // After 24h order window expires, retry is rejected
        $topup->update([
            'status' => 'expired',
            'order_expires_at' => now()->subMinute(),
        ]);
        $this->postJson('/api/v1/wallet/topups/'.$topup->id.'/retry')->assertStatus(422);
    }

    public function test_production_env_switches_base_url_to_api_fluxpay_id(): void
    {
        config([
            'services.fluxpay.env' => 'production',
            'services.fluxpay.base_url' => null,
            'services.fluxpay.api_key' => 'fp_live_prod_key_999',
        ]);

        Http::fake([
            'https://api.fluxpay.id/v1/charges/qris' => Http::response([
                'success' => true,
                'data' => [
                    'id' => 'fp_live_tx_1',
                    'reference_id' => 'TOPUP-PROD1',
                    'type' => 'qris',
                    'status' => 'pending',
                    'amount' => 10000,
                    'fee' => 390,
                    'total_payment' => 10390,
                    'net_amount' => 10000,
                    'payment' => ['qr_string' => 'QRIS-PROD'],
                ],
            ], 201),
        ]);

        $user = User::factory()->create(['account_status' => 'active']);
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/wallet')
            ->assertOk()
            ->assertJsonPath('fluxpay_env', 'production')
            ->assertJsonPath('min_topup', 2000);

        $this->postJson('/api/v1/wallet/topup', [
            'amount' => 10000,
            'method_type' => 'qris',
        ])->assertStatus(201);

        Http::assertSent(fn ($req) => str_starts_with($req->url(), 'https://api.fluxpay.id/v1/charges/qris'));
    }
}
