<?php

namespace App\Http\Middleware;

use App\Models\RefreshToken;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user) {
            $blockReason = $user->resolveAccountBlockReason();
            if ($blockReason !== null) {
                $user->currentAccessToken()?->delete();
                RefreshToken::where('user_id', $user->id)
                    ->whereNull('revoked_at')
                    ->update(['revoked_at' => now()]);

                return response()->json([
                    'message' => $blockReason,
                    'account_status' => $user->account_status,
                    'suspended_until' => $user->suspended_until?->toIso8601String(),
                ], 403);
            }
        }

        if ($user) {
            $currentToken = $user->currentAccessToken();
            if ($currentToken instanceof PersonalAccessToken) {
                $rt = RefreshToken::where('access_token_id', $currentToken->id)->first();
                if ($rt && ($rt->revoked_at !== null || $rt->expires_at->isPast())) {
                    $currentToken->delete();
                    RefreshToken::where('family_id', $rt->family_id)
                        ->whereNull('revoked_at')
                        ->update(['revoked_at' => now()]);

                    return response()->json([
                        'message' => 'Masa berlaku sesi Anda telah berakhir. Silakan masuk kembali.',
                    ], 401);
                }
            }
        }

        return $next($request);
    }
}
