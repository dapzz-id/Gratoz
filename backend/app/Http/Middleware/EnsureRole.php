<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Autentikasi diperlukan.'], 401);
        }

        $effectiveRoles = $roles;
        if (in_array('admin', $effectiveRoles, true) && ! in_array('superadmin', $effectiveRoles, true)) {
            $effectiveRoles[] = 'superadmin';
        }

        if (! empty($effectiveRoles) && ! in_array($user->role, $effectiveRoles, true)) {
            return response()->json(['message' => 'Akses ditolak. Peran akun tidak memiliki kewenangan.'], 403);
        }

        return $next($request);
    }
}
