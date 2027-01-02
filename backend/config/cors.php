<?php

$frontendUrl = env('FRONTEND_URL');
$extraOrigins = array_filter(array_map('trim', explode(',', (string) env('FRONTEND_ALLOWED_ORIGINS', ''))));
$isProduction = env('APP_ENV', 'production') === 'production';

// Derive www counterpart automatically if FRONTEND_URL is an apex HTTPS origin
$wwwFrontendUrl = null;
if (is_string($frontendUrl) && preg_match('#^(https://)([^./]+\.[^/]+)$#i', trim($frontendUrl), $m)) {
    $wwwFrontendUrl = $m[1].'www.'.$m[2];
}

$origins = $isProduction
    ? array_values(array_filter(array_merge([
        $frontendUrl,
        $wwwFrontendUrl,
        'https://localhost',
        'capacitor://localhost',
    ], $extraOrigins)))
    : array_merge([
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://127.0.0.1:4173',
        'https://localhost',
        'http://localhost',
        'capacitor://localhost',
        $frontendUrl,
        $wwwFrontendUrl,
    ], $extraOrigins);

$allowedOrigins = array_values(array_unique(array_filter(array_map(
    fn ($origin) => is_string($origin) ? rtrim(trim($origin), '/') : null,
    $origins
))));

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => [
        'Accept',
        'Authorization',
        'Content-Type',
        'Origin',
        'X-Requested-With',
        'X-XSRF-TOKEN',
        'X-Gratoz-Device-Id',
        'X-Gratoz-Cookie-Auth',
    ],

    'exposed_headers' => [
        'X-RateLimit-Limit',
        'X-RateLimit-Remaining',
        'Retry-After',
    ],

    'max_age' => 600,

    'supports_credentials' => true,
];
