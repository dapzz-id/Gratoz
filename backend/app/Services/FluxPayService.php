<?php

namespace App\Services;

use App\Exceptions\FluxPayGatewayException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class FluxPayService
{
    public const ALLOWED_TYPES = ['qris', 'va', 'ewallet', 'retail'];

    public const ALLOWED_METHOD_TYPES = ['qris', 'va', 'ewallet', 'retail', 'payment_link'];

    public function environment(): string
    {
        return config('services.fluxpay.env', 'sandbox') === 'production'
            ? 'production'
            : 'sandbox';
    }

    public function isConfigured(): bool
    {
        return ! empty(config('services.fluxpay.slug')) && ! empty(config('services.fluxpay.api_key'));
    }

    public function hasEnvironmentKeyMismatch(): bool
    {
        $apiKey = (string) config('services.fluxpay.api_key', '');
        if ($apiKey === '') {
            return false;
        }

        $env = $this->environment();
        if ($env === 'production' && str_starts_with($apiKey, 'fp_test_')) {
            return true;
        }

        if ($env === 'sandbox' && str_starts_with($apiKey, 'fp_live_')) {
            return true;
        }

        return false;
    }

    public function baseUrl(): string
    {
        $configured = config('services.fluxpay.base_url');
        if (! empty($configured)) {
            return rtrim((string) $configured, '/');
        }

        return $this->environment() === 'production'
            ? 'https://api.fluxpay.id/v1'
            : 'https://sandbox.fluxpay.id/v1';
    }

    /**
     * Documented FluxPay fee & nominal boundary rules (https://fluxpay.id/biaya-layanan).
     *
     * @return array{min_amount: int, max_amount: int, fee: array<string, mixed>}
     */
    public function documentedMethodRules(string $type, ?string $code = null): array
    {
        $normalizedType = strtolower(trim($type));
        $normalizedCode = strtolower(trim((string) $code));
        $appMinTopup = max(1000, (int) config('services.fluxpay.min_topup', 2000));
        $appMaxTopup = max($appMinTopup, (int) config('services.fluxpay.max_topup', 10000000));
        $qrisOnlyBelow = max(2000, (int) config('services.fluxpay.qris_only_below', 10000));

        return match ($normalizedType) {
            'qris' => [
                'min_amount' => $appMinTopup,
                'max_amount' => min(10000000, $appMaxTopup),
                'fee' => [
                    'percent' => 0.7,
                    'flat' => 320,
                    'tiers' => [
                        ['min' => 1000, 'max' => 100000, 'percent' => 0.7, 'flat' => 320],
                        ['min' => 100001, 'max' => 10000000, 'percent' => 1.1, 'flat' => 0],
                    ],
                ],
            ],
            'va' => [
                'min_amount' => max(10000, $qrisOnlyBelow),
                'max_amount' => min(50000000, $appMaxTopup),
                'fee' => [
                    'percent' => 0,
                    'flat' => 4500,
                    'tiers' => [
                        ['min' => 10000, 'max' => 50000000, 'percent' => 0, 'flat' => 4500],
                    ],
                ],
            ],
            'ewallet' => [
                'min_amount' => max(15000, $qrisOnlyBelow),
                'max_amount' => min(1000000, $appMaxTopup),
                'fee' => [
                    'percent' => $normalizedCode === 'shopeepay' ? 3 : 2.5,
                    'flat' => 1500,
                    'tiers' => [
                        [
                            'min' => 15000,
                            'max' => 1000000,
                            'percent' => $normalizedCode === 'shopeepay' ? 3 : 2.5,
                            'flat' => 1500,
                        ],
                    ],
                ],
            ],
            'retail' => [
                'min_amount' => max(10000, $qrisOnlyBelow),
                'max_amount' => min(2000000, $appMaxTopup),
                'fee' => [
                    'percent' => 0,
                    'flat' => 3500,
                    'tiers' => [
                        ['min' => 10000, 'max' => 2000000, 'percent' => 0, 'flat' => 3500],
                    ],
                ],
            ],
            default => [
                'min_amount' => $appMinTopup,
                'max_amount' => $appMaxTopup,
                'fee' => [
                    'percent' => 0,
                    'flat' => 0,
                    'tiers' => [],
                ],
            ],
        };
    }

    /**
     * Normalize & enrich methods returned by FluxPay /payment-methods with documented fee/limit boundaries.
     *
     * @param  array<int, array<string, mixed>>  $methods
     * @return array<int, array<string, mixed>>
     */
    public function normalizeMethods(array $methods): array
    {
        $appMinTopup = max(1000, (int) config('services.fluxpay.min_topup', 2000));
        $appMaxTopup = max($appMinTopup, (int) config('services.fluxpay.max_topup', 10000000));
        $qrisOnlyBelow = max(2000, (int) config('services.fluxpay.qris_only_below', 10000));

        return array_values(array_map(function (array $m) use ($appMinTopup, $appMaxTopup, $qrisOnlyBelow): array {
            $type = strtolower((string) ($m['type'] ?? 'qris'));
            $code = (string) ($m['code'] ?? 'QRIS');
            $rules = $this->documentedMethodRules($type, $code);

            $rawMin = isset($m['min_amount']) ? (int) $m['min_amount'] : $rules['min_amount'];
            $rawMax = isset($m['max_amount']) ? (int) $m['max_amount'] : $rules['max_amount'];

            // QRIS uses Gratoz min_topup (Rp 2.000); non-QRIS methods require >= Rp 10.000 (E-Wallet >= Rp 15.000)
            $effectiveMin = $type === 'qris'
                ? max($appMinTopup, $rawMin)
                : max($qrisOnlyBelow, $rules['min_amount'], $rawMin);

            $effectiveMax = min($appMaxTopup, $rawMax > 0 ? $rawMax : $rules['max_amount']);

            $m['min_amount'] = $effectiveMin;
            $m['max_amount'] = max($effectiveMin, $effectiveMax);

            if (empty($m['fee']) || ! is_array($m['fee'])) {
                $m['fee'] = $rules['fee'];
            } else {
                $m['fee']['percent'] = $m['fee']['percent'] ?? $rules['fee']['percent'];
                $m['fee']['flat'] = $m['fee']['flat'] ?? $rules['fee']['flat'];
                if (empty($m['fee']['tiers']) && ! empty($rules['fee']['tiers'])) {
                    $m['fee']['tiers'] = $rules['fee']['tiers'];
                }
            }

            return $m;
        }, $methods));
    }

    /**
     * Fetch active FluxPay payment methods with caching.
     *
     * @return array{fee_bearer?: string, methods: array<int, array<string, mixed>>}
     */
    public function getPaymentMethods(?string $type = null): array
    {
        if ($type !== null && ! in_array($type, self::ALLOWED_TYPES, true)) {
            throw new RuntimeException('Unsupported payment method filter.');
        }

        $env = $this->environment();
        $ttl = max(30, (int) config('services.fluxpay.methods_cache_ttl', 300));
        $cacheKey = sprintf('fluxpay:payment-methods:%s:%s', $env, $type ?? 'all');

        $data = Cache::remember($cacheKey, $ttl, function () use ($type): array {
            $query = $type !== null ? ['type' => $type] : [];
            $response = $this->client()->get('/payment-methods', $query);

            if (! $response->successful()) {
                throw new RuntimeException('Unable to retrieve payment methods from payment gateway.');
            }

            $json = $response->json();
            if (! is_array($json) || empty($json['success']) || ! is_array($json['data'] ?? null)) {
                throw new RuntimeException('Invalid payment methods response from payment gateway.');
            }

            return $json['data'];
        });

        $data['methods'] = $this->normalizeMethods(is_array($data['methods'] ?? null) ? $data['methods'] : []);

        return $data;
    }

    /**
     * Create a charge or payment link on FluxPay with Idempotency-Key.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function createCharge(string $methodType, array $payload, string $idempotencyKey): array
    {
        $endpoint = match ($methodType) {
            'qris' => '/charges/qris',
            'va' => '/charges/va',
            'ewallet' => '/charges/ewallet',
            'retail' => '/charges/retail',
            'payment_link' => '/payment-links',
            default => throw new RuntimeException('Unsupported payment method type.'),
        };

        $response = $this->client([
            'Idempotency-Key' => $idempotencyKey,
        ])->post($endpoint, $payload);

        $json = $response->json();
        if (! $response->successful() || ! is_array($json) || empty($json['success']) || ! is_array($json['data'] ?? null)) {
            $gatewayCode = is_array($json) && ! empty($json['error']['code'])
                ? (string) $json['error']['code']
                : null;
            $message = is_array($json) && ! empty($json['error']['message'])
                ? (string) $json['error']['message']
                : (is_array($json) && ! empty($json['message']) ? (string) $json['message'] : 'Payment gateway rejected the transaction.');

            throw new FluxPayGatewayException($message, $gatewayCode, $response->status());
        }

        return $json['data'];
    }

    /**
     * Fetch current transaction status from FluxPay.
     *
     * @return array<string, mixed>
     */
    public function getTransaction(string $fluxpayTransactionId): array
    {
        $response = $this->client()->get('/transactions/'.urlencode($fluxpayTransactionId));
        $json = $response->json();

        if (! $response->successful() || ! is_array($json) || empty($json['success']) || ! is_array($json['data'] ?? null)) {
            throw new RuntimeException('Unable to fetch transaction status from payment gateway.');
        }

        return $json['data'];
    }

    /**
     * Cancel a pending transaction on FluxPay.
     *
     * @return array<string, mixed>
     */
    public function cancelTransaction(string $fluxpayTransactionId): array
    {
        $response = $this->client()->post('/transactions/'.urlencode($fluxpayTransactionId).'/cancel');
        $json = $response->json();

        if (! $response->successful() || ! is_array($json) || empty($json['success'])) {
            $message = is_array($json) && ! empty($json['error']['message'])
                ? (string) $json['error']['message']
                : 'Unable to cancel transaction on payment gateway.';

            throw new RuntimeException($message);
        }

        return is_array($json['data'] ?? null) ? $json['data'] : [];
    }

    /**
     * Verify FluxPay webhook HMAC-SHA256 signature and 5-minute replay window.
     */
    public function verifyWebhookSignature(string $rawBody, ?string $timestamp, ?string $signature): bool
    {
        $apiKey = (string) config('services.fluxpay.api_key');
        if ($apiKey === '' || $timestamp === null || $signature === null) {
            return false;
        }

        $timestamp = trim($timestamp);
        $signature = strtolower(trim($signature));

        if (! ctype_digit($timestamp) || $signature === '') {
            return false;
        }

        // Replay attack protection: reject timestamps older or newer than 5 minutes (300s)
        if (abs(time() - (int) $timestamp) > 300) {
            return false;
        }

        $expected = hash_hmac('sha256', $timestamp.'.'.$rawBody, $apiKey);

        return hash_equals($expected, $signature);
    }

    /**
     * @param  array<string, string>  $extraHeaders
     */
    private function client(array $extraHeaders = []): PendingRequest
    {
        $slug = (string) config('services.fluxpay.slug');
        $apiKey = (string) config('services.fluxpay.api_key');

        if ($slug === '' || $apiKey === '') {
            throw new RuntimeException('FluxPay credentials are not configured.');
        }

        $timeout = max(5, min(30, (int) config('services.fluxpay.timeout', 15)));

        return Http::baseUrl($this->baseUrl())
            ->timeout($timeout)
            ->connectTimeout(5)
            ->acceptJson()
            ->asJson()
            ->withHeaders(array_merge([
                'X-Project-Slug' => $slug,
                'Authorization' => 'Bearer '.$apiKey,
            ], $extraHeaders));
    }
}
