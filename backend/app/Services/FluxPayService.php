<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class FluxPayService
{
    public const ALLOWED_TYPES = ['qris', 'va', 'ewallet', 'retail'];

    public const ALLOWED_METHOD_TYPES = ['qris', 'va', 'ewallet', 'retail', 'payment_link'];

    public function isConfigured(): bool
    {
        return ! empty(config('services.fluxpay.slug')) && ! empty(config('services.fluxpay.api_key'));
    }

    public function baseUrl(): string
    {
        $configured = config('services.fluxpay.base_url');
        if (! empty($configured)) {
            return rtrim((string) $configured, '/');
        }

        return config('services.fluxpay.env', 'sandbox') === 'production'
            ? 'https://api.fluxpay.id/v1'
            : 'https://sandbox.fluxpay.id/v1';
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

        $env = (string) config('services.fluxpay.env', 'sandbox');
        $ttl = max(30, (int) config('services.fluxpay.methods_cache_ttl', 300));
        $cacheKey = sprintf('fluxpay:payment-methods:%s:%s', $env, $type ?? 'all');

        return Cache::remember($cacheKey, $ttl, function () use ($type): array {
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
            $message = is_array($json) && ! empty($json['error']['message'])
                ? (string) $json['error']['message']
                : (is_array($json) && ! empty($json['message']) ? (string) $json['message'] : 'Payment gateway rejected the transaction.');

            throw new RuntimeException($message);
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
