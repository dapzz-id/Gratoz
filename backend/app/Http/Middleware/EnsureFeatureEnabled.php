<?php

namespace App\Http\Middleware;

use App\Services\FeatureFlagService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFeatureEnabled
{
    public function __construct(private readonly FeatureFlagService $featureFlags) {}

    public function handle(Request $request, Closure $next, string $featureKey): Response
    {
        $user = $request->user() ?? auth('sanctum')->user();
        $eval = $this->featureFlags->evaluate($featureKey, $user);

        if (! $eval['enabled']) {
            return response()->json([
                'message' => $eval['maintenance_message'] ?: 'Fitur ini sedang dinonaktifkan sementara.',
                'feature_key' => $featureKey,
                'feature_restricted' => true,
                'access_mode' => $eval['access_mode'],
            ], 503);
        }

        return $next($request);
    }
}
