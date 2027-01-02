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
        'min_topup' => (int) env('FLUXPAY_MIN_TOPUP', 2000),
        'max_topup' => (int) env('FLUXPAY_MAX_TOPUP', 10000000),
        'qris_only_below' => (int) env('FLUXPAY_QRIS_ONLY_BELOW', 10000),
        'order_window_hours' => (int) env('FLUXPAY_ORDER_WINDOW_HOURS', 24),
        'methods_cache_ttl' => (int) env('FLUXPAY_METHODS_CACHE_TTL', 300),
    ],

    'voucher' => [
        // Rupiah taken from the member's wallet for every voucher claim (0 disables the charge).
        'claim_fee' => (int) env('VOUCHER_CLAIM_FEE', 1000),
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

    'firebase' => [
        'project_id' => env('FIREBASE_PROJECT_ID', 'gratoz'),
        'certs_url' => env('FIREBASE_CERTS_URL', 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'),
        'certs_cache_ttl' => (int) env('FIREBASE_CERTS_CACHE_TTL', 3600),
        'allowed_providers' => ['google.com', 'facebook.com', 'microsoft.com', 'github.com'],
    ],

    'microsoft' => [
        'client_id' => env('MICROSOFT_CLIENT_ID', ''),
        'tenant_id' => env('MICROSOFT_TENANT_ID', 'common'),
    ],

    'github' => [
        'client_id' => env('GITHUB_CLIENT_ID', ''),
        'client_secret' => env('GITHUB_CLIENT_SECRET', ''),
        'redirect_uri' => env('GITHUB_REDIRECT_URI', ''),
    ],

    'play_integrity' => [
        'enabled' => filter_var(env('PLAY_INTEGRITY_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'package_name' => env('PLAY_INTEGRITY_PACKAGE_NAME', 'ncs.transkreasi.gratoz'),
        'cloud_project_number' => env('PLAY_INTEGRITY_CLOUD_PROJECT_NUMBER', '695351621017'),
        'service_account_path' => env('PLAY_INTEGRITY_SERVICE_ACCOUNT_PATH'),
        'service_account_json' => env('PLAY_INTEGRITY_SERVICE_ACCOUNT_JSON'),
        'allow_unrecognized_version' => filter_var(env('PLAY_INTEGRITY_ALLOW_UNRECOGNIZED_VERSION', false), FILTER_VALIDATE_BOOLEAN),
        'allow_uncertified_device' => filter_var(env('PLAY_INTEGRITY_ALLOW_UNCERTIFIED_DEVICE', true), FILTER_VALIDATE_BOOLEAN),
        'require_licensed' => filter_var(env('PLAY_INTEGRITY_REQUIRE_LICENSED', false), FILTER_VALIDATE_BOOLEAN),
        'blocked_activity_levels' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('PLAY_INTEGRITY_BLOCKED_ACTIVITY_LEVELS', 'LEVEL_4'))
        ))),
        'blocked_play_protect_verdicts' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('PLAY_INTEGRITY_BLOCKED_PLAY_PROTECT_VERDICTS', 'HIGH_RISK'))
        ))),
        'blocked_access_risk_verdicts' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('PLAY_INTEGRITY_BLOCKED_ACCESS_RISK_VERDICTS', 'UNKNOWN_CONTROLLING'))
        ))),
        'nonce_ttl' => (int) env('PLAY_INTEGRITY_NONCE_TTL', 300),
        'max_token_age_seconds' => (int) env('PLAY_INTEGRITY_MAX_TOKEN_AGE_SECONDS', 300),
    ],

];
