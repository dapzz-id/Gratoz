<?php

$frontendUrl = env('FRONTEND_URL');
$isProduction = env('APP_ENV', 'production') === 'production';

$origins = $isProduction
    ? array_values(array_filter([
        $frontendUrl,
        'https://localhost',
        'capacitor://localhost',
    ]))
    : [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://127.0.0.1:4173',
        'https://localhost',
        'http://localhost',
        'capacitor://localhost',
        $frontendUrl,
    ];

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
    ],

    'exposed_headers' => [],

    'max_age' => 600,

    'supports_credentials' => false,
];
