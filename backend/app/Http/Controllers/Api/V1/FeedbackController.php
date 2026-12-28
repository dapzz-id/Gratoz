<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppFeedback;
use App\Services\TurnstileService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class FeedbackController extends Controller
{
    public function store(Request $request, TurnstileService $turnstile): JsonResponse
    {
        $user = Auth::guard('sanctum')->user();

        if (! $user) {
            $turnstile->verify($request->input('cf_turnstile_token'), $request->ip());
        }

        $validated = $request->validate([
            'category' => ['required', 'in:feature,ui_ux,bug,partner,suggestion'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'message' => ['required', 'string', 'min:5', 'max:1500'],
            'sender_name' => ['nullable', 'string', 'max:100'],
            'sender_contact' => ['nullable', 'string', 'max:120'],
            'page_context' => ['nullable', 'string', 'max:120'],
        ]);

        $feedback = AppFeedback::create([
            'user_id' => $user?->id,
            'sender_name' => $user?->name ?? (! empty($validated['sender_name']) ? trim($validated['sender_name']) : null),
            'sender_contact' => $user?->email ?? $user?->phone ?? (! empty($validated['sender_contact']) ? trim($validated['sender_contact']) : null),
            'category' => $validated['category'],
            'rating' => $validated['rating'] ?? null,
            'message' => trim($validated['message']),
            'page_context' => ! empty($validated['page_context']) ? trim($validated['page_context']) : null,
            'status' => 'new',
        ]);

        return response()->json([
            'message' => 'Terima kasih! Masukan & saran Anda berhasil dikirim ke tim GRATOZ.',
            'feedback' => $feedback,
        ], 201);
    }

    public function mine(Request $request): JsonResponse
    {
        $items = AppFeedback::where('user_id', $request->user()->id)
            ->latest('id')
            ->limit(25)
            ->get();

        return response()->json([
            'feedbacks' => $items,
        ]);
    }
}
