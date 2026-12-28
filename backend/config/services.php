<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'fluxpay' => [
        'env' => env('FLUXPAY_ENV', 'sandbox'),
        'base_url' => env('FLUXPAY_BASE_URL'),
        'slug' => env('FLUXPAY_SLUG'),
        'api_key' => env('FLUXPAY_API_KEY'),
        'timeout' => (int) env('FLUXPAY_TIMEOUT', 15),
        'min_topup' => (int) env('FLUXPAY_MIN_TOPUP', 10000),
        'max_topup' => (int) env('FLUXPAY_MAX_TOPUP', 10000000),
        'methods_cache_ttl' => (int) env('FLUXPAY_METHODS_CACHE_TTL', 300),
    ],

    'turnstile' => [
        'enabled' => filter_var(env('TURNSTILE_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'site_key' => env('TURNSTILE_SITE_KEY'),
        'secret_key' => env('TURNSTILE_SECRET_KEY'),
        'timeout' => (int) env('TURNSTILE_TIMEOUT', 5),
        'allowed_hostnames' => array_filter(array_map(
            'trim',
            explode(',', (string) env('TURNSTILE_ALLOWED_HOSTNAMES', ''))
        )),
    ],

];
