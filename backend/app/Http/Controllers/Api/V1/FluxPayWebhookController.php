<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\FluxpayWebhookEvent;
use App\Models\WalletTopup;
use App\Services\FluxPayService;
use App\Services\WalletService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class FluxPayWebhookController extends Controller
{
    public function __construct(
        private readonly FluxPayService $fluxPay,
        private readonly WalletService $walletService,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $timestamp = $request->header('X-FluxPay-Timestamp');
        $signature = $request->header('X-FluxPay-Signature');
        $eventId = $request->header('X-FluxPay-Event-Id');
        $eventType = (string) $request->header('X-FluxPay-Event', '');

        if (! $this->fluxPay->verifyWebhookSignature($rawBody, $timestamp, $signature)) {
            Log::warning('FluxPay webhook rejected: invalid signature or expired timestamp', [
                'ip' => $request->ip(),
                'event_id' => $eventId,
                'event' => $eventType,
            ]);

            return response()->json([
                'message' => 'Invalid webhook signature.',
            ], 401);
        }

        $payload = json_decode($rawBody, true);
        if (! is_array($payload) || ! is_array($payload['data'] ?? null)) {
            return response()->json([
                'message' => 'Malformed webhook payload.',
            ], 400);
        }

        $resolvedEventId = $eventId ?: (string) ($payload['id'] ?? '');
        $resolvedEventType = $eventType !== '' ? $eventType : (string) ($payload['event'] ?? 'unknown');
        $txData = $payload['data'];
        $referenceId = isset($txData['reference_id']) ? (string) $txData['reference_id'] : null;

        if ($resolvedEventId !== '' && FluxpayWebhookEvent::query()->where('event_id', $resolvedEventId)->exists()) {
            return response()->json(['received' => true, 'duplicate' => true]);
        }

        try {
            $duplicate = DB::transaction(function () use ($resolvedEventId, $resolvedEventType, $referenceId, $rawBody, $txData): bool {
                if ($resolvedEventId !== '') {
                    try {
                        FluxpayWebhookEvent::create([
                            'event_id' => $resolvedEventId,
                            'event_type' => $resolvedEventType,
                            'reference_id' => $referenceId,
                            'payload_hash' => hash('sha256', $rawBody),
                            'processed_at' => now(),
                        ]);
                    } catch (QueryException $e) {
                        // Unique constraint hit under concurrent delivery -> idempotent success
                        return true;
                    }
                }

                $topup = null;
                if ($referenceId !== null && $referenceId !== '') {
                    $topup = WalletTopup::query()->where('reference_id', $referenceId)->first();
                }
                if ($topup === null && ! empty($txData['id'])) {
                    $topup = WalletTopup::query()->where('fluxpay_transaction_id', (string) $txData['id'])->first();
                }

                if ($topup !== null) {
                    $this->walletService->applyGatewayTransactionUpdate($topup, $txData, 'webhook');
                } else {
                    Log::info('FluxPay webhook ignored: top-up reference not found', [
                        'event_id' => $resolvedEventId,
                        'reference_id' => $referenceId,
                    ]);
                }

                return false;
            }, 3);

            return response()->json([
                'received' => true,
                'duplicate' => $duplicate,
            ]);
        } catch (Throwable $e) {
            Log::error('FluxPay webhook processing failed', [
                'event_id' => $resolvedEventId,
                'reference_id' => $referenceId,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Webhook processing error.',
            ], 500);
        }
    }
}
