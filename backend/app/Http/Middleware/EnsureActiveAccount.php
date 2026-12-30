<?php

namespace App\Http\Middleware;

use App\Models\RefreshToken;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ($user->account_status ?? 'active') === 'suspended') {
            $user->currentAccessToken()?->delete();
            RefreshToken::where('user_id', $user->id)
                ->whereNull('revoked_at')
                ->update(['revoked_at' => now()]);

            return response()->json([
                'message' => 'Akun Anda sedang ditangguhkan oleh Admin GRATOZ. Sesi dihentikan.',
            ], 403);
        }

        return $next($request);
    }
}
