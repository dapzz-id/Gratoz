<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AdminGovernanceController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BusinessController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\FeedbackController;
use App\Http\Controllers\Api\V1\FluxPayWebhookController;
use App\Http\Controllers\Api\V1\MemberVoucherController;
use App\Http\Controllers\Api\V1\OperationsController;
use App\Http\Controllers\Api\V1\WalletController;
use App\Http\Controllers\SeoController;
use App\Services\FeatureFlagService;
use App\Services\PlayIntegrityService;
use App\Services\TurnstileService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn (TurnstileService $turnstile) => response()->json([
        'app' => 'GRATOZ API',
        'version' => '1.1',
        'status' => 'ok',
        'turnstile' => $turnstile->publicConfig(),
    ]))->middleware('throttle:120,1');

    Route::get('/security/config', fn (TurnstileService $turnstile, PlayIntegrityService $playIntegrity) => response()->json([
        'turnstile' => $turnstile->publicConfig(),
        'firebase' => [
            'enabled' => ! empty(config('services.firebase.project_id')),
            'project_id' => (string) config('services.firebase.project_id', ''),
        ],
        'play_integrity' => [
            'enabled' => $playIntegrity->isEnabled(),
            'cloud_project_number' => (string) config('services.play_integrity.cloud_project_number', ''),
            'package_name' => (string) config('services.play_integrity.package_name', ''),
        ],
        'microsoft' => [
            'enabled' => trim((string) config('services.microsoft.client_id', '')) !== '',
            'client_id' => trim((string) config('services.microsoft.client_id', '')),
            'tenant_id' => trim((string) config('services.microsoft.tenant_id', 'common')) ?: 'common',
        ],
        'github' => [
            'enabled' => trim((string) config('services.github.client_id', '')) !== '',
            'client_id' => trim((string) config('services.github.client_id', '')),
            'mobile_popup_ready' => trim((string) config('services.github.client_id', '')) !== ''
                && trim((string) config('services.github.client_secret', '')) !== '',
            'redirect_uri' => trim((string) config('services.github.redirect_uri', '')),
        ],
    ]))->middleware('throttle:120,1');

    Route::get('/features', function (Request $request, FeatureFlagService $featureFlags) {
        $user = $request->user() ?? auth('sanctum')->user();

        return response()->json([
            'features' => $featureFlags->resolveMapFor($user),
            'wallet_policy' => [
                'payout_enabled' => false,
                'note' => 'Saldo member GRATOZ tidak dapat dicairkan (non-payout) dan hanya berlaku untuk klaim voucher.',
            ],
        ]);
    })->middleware('throttle:120,1');

    Route::post('/security/play-integrity/challenge', [AuthController::class, 'playIntegrityChallenge'])
        ->middleware('throttle:120,1');

    // Auth (password login + Firebase Google/Facebook/Microsoft/GitHub + anti-enumeration reset + partner registration)
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:auth-login');
    Route::post('/auth/firebase-google', [AuthController::class, 'firebaseGoogle'])->middleware(['throttle:auth-login', 'feature:social_login_google']);
    Route::post('/auth/firebase-facebook', [AuthController::class, 'firebaseFacebook'])->middleware(['throttle:auth-login', 'feature:social_login_facebook']);
    Route::post('/auth/firebase-microsoft', [AuthController::class, 'firebaseMicrosoft'])->middleware(['throttle:auth-login', 'feature:social_login_microsoft']);
    Route::post('/auth/firebase-github', [AuthController::class, 'firebaseGithub'])->middleware(['throttle:auth-login', 'feature:social_login_github']);
    Route::post('/auth/github/exchange', [AuthController::class, 'exchangeGithubCode'])->middleware('throttle:auth-login');
    Route::post('/auth/firebase-mobile-handoff', [AuthController::class, 'firebaseMobileHandoff'])->middleware('throttle:auth-login');
    Route::post('/auth/refresh', [AuthController::class, 'refresh'])->middleware('throttle:auth-refresh');
    Route::post('/auth/password/forgot', [AuthController::class, 'forgotPassword'])->middleware('throttle:auth-otp-request');
    Route::post('/auth/password/reset', [AuthController::class, 'resetPassword'])->middleware('throttle:auth-otp-verify');
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
    Route::post('/auth/email/verify', [AuthController::class, 'verifyEmailLink'])->middleware('throttle:auth-otp-verify');
    Route::post('/auth/email/resend-verification', [AuthController::class, 'resendEmailVerification'])->middleware('throttle:auth-otp-request');

    // Public Catalog (FOOD & FUN active; others Coming Soon)
    Route::middleware('throttle:120,1')->group(function () {
        Route::get('/categories', [CatalogController::class, 'categories']);
        Route::get('/banners', [CatalogController::class, 'banners']);
        Route::get('/cities', [CatalogController::class, 'cities']);
        Route::get('/offers', [CatalogController::class, 'offers']);
        Route::get('/offers/live-stock', [CatalogController::class, 'liveStock']);
        Route::get('/offers/{slugOrId}', [CatalogController::class, 'showOffer']);
        Route::get('/partners', [CatalogController::class, 'partners']);
        Route::get('/partners/{slugOrId}', [CatalogController::class, 'showPartner']);
        Route::get('/search/suggest', [CatalogController::class, 'searchSuggest']);
    });

    Route::get('/seo/sitemap.xml', [SeoController::class, 'sitemap'])->middleware('throttle:60,1');

    Route::post('/webhooks/fluxpay', FluxPayWebhookController::class)->middleware('throttle:fluxpay-webhook');

    Route::post('/feedback', [FeedbackController::class, 'store'])->middleware(['throttle:feedback', 'feature:feedback_submission']);

    // Authenticated endpoints (enforces active non-suspended account + global authenticated ceiling)
    Route::middleware(['auth:sanctum', 'active_account', 'throttle:api-authenticated'])->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::patch('/auth/me', [AuthController::class, 'updateProfile']);
        Route::post('/auth/social/link', [AuthController::class, 'linkSocialAccount'])->middleware('throttle:auth-login');
        Route::post('/auth/social/unlink', [AuthController::class, 'unlinkSocialAccount'])->middleware('throttle:auth-login');
        Route::post('/auth/consent', [AuthController::class, 'acceptConsent'])->middleware('throttle:auth-login');
        Route::get('/auth/export-data', [AuthController::class, 'exportPersonalData'])->middleware('throttle:pdp-export');
        Route::post('/auth/avatar', [AuthController::class, 'uploadAvatar'])->middleware('throttle:media-upload');
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
        Route::get('/auth/sessions', [AuthController::class, 'sessions']);
        Route::delete('/auth/sessions/{familyId}', [AuthController::class, 'revokeSession']);
        Route::delete('/auth/me', [AuthController::class, 'deleteAccount'])->middleware('throttle:auth-login');

        // Member claims, vouchers, dynamic QR, reviews, favorites, notifications, support
        Route::post('/offers/{offer}/claim', [MemberVoucherController::class, 'claim'])->middleware(['throttle:voucher-claim', 'feature:voucher_claim']);
        Route::get('/vouchers', [MemberVoucherController::class, 'index']);
        Route::get('/vouchers/{voucher}', [MemberVoucherController::class, 'show']);
        Route::post('/vouchers/{voucher}/refresh-qr', [MemberVoucherController::class, 'refreshQr'])->middleware('throttle:voucher-verify');
        Route::post('/vouchers/{voucher}/cancel', [MemberVoucherController::class, 'cancel']);
        Route::post('/vouchers/{voucher}/review', [MemberVoucherController::class, 'review'])->middleware('feature:voucher_review');

        Route::get('/favorites', [MemberVoucherController::class, 'favorites']);
        Route::post('/favorites/{offer}/toggle', [MemberVoucherController::class, 'toggleFavorite']);

        Route::get('/notifications', [MemberVoucherController::class, 'notifications']);
        Route::post('/notifications/{notification}/read', [MemberVoucherController::class, 'markNotificationRead']);
        Route::post('/notifications/read-all', [MemberVoucherController::class, 'markAllNotificationsRead']);
        Route::delete('/notifications/{notification}', [MemberVoucherController::class, 'destroyNotification']);
        Route::post('/notifications/{notification}/restore', [MemberVoucherController::class, 'restoreNotification']);

        Route::get('/support-tickets', [MemberVoucherController::class, 'tickets']);
        Route::post('/support-tickets', [MemberVoucherController::class, 'createTicket'])->middleware(['throttle:feedback', 'feature:support_tickets']);
        Route::get('/feedback/mine', [FeedbackController::class, 'mine']);

        // Wallet & Top-up Saldo (FluxPay — non-payout closed-loop wallet)
        Route::get('/wallet', [WalletController::class, 'index'])->middleware('throttle:topup-read');
        Route::get('/wallet/payment-methods', [WalletController::class, 'paymentMethods'])->middleware('throttle:topup-read');
        Route::post('/wallet/topup', [WalletController::class, 'storeTopup'])->middleware(['throttle:topup-create', 'feature:wallet_topup']);
        Route::get('/wallet/topups/{walletTopup}', [WalletController::class, 'showTopup'])->middleware('throttle:topup-read');
        Route::get('/wallet/topups/{walletTopup}/receipt', [WalletController::class, 'receipt'])->middleware('throttle:topup-read');
        Route::post('/wallet/topups/{walletTopup}/retry', [WalletController::class, 'retryTopup'])->middleware('throttle:topup-create');
        Route::post('/wallet/topups/{walletTopup}/cancel', [WalletController::class, 'cancelTopup'])->middleware('throttle:topup-create');

        // GRATOZ Business (Partner Owner & Branch Staff + Admin oversight)
        Route::prefix('business')->middleware('role:partner_owner,partner_staff,admin')->group(function () {
            Route::get('/dashboard', [BusinessController::class, 'dashboard']);
            Route::patch('/partner', [BusinessController::class, 'updatePartnerProfile']);
            Route::post('/partner/photo', [BusinessController::class, 'uploadPartnerPhoto'])->middleware('throttle:media-upload');
            Route::patch('/partner/qr-settings', [BusinessController::class, 'updatePartnerQrSettings'])->middleware('role:partner_owner');
            Route::post('/partner/qr-logo', [BusinessController::class, 'uploadPartnerQrLogo'])->middleware(['role:partner_owner', 'throttle:media-upload']);
            Route::get('/offers', [BusinessController::class, 'offers']);
            Route::post('/offers', [BusinessController::class, 'storeOffer']);
            Route::post('/offers/photo', [BusinessController::class, 'uploadOfferPhoto'])->middleware('throttle:media-upload');
            Route::patch('/offers/{offer}', [BusinessController::class, 'updateOffer']);
            Route::delete('/offers/{offer}', [BusinessController::class, 'destroyOffer']);
            Route::post('/offers/{offer}/restore', [BusinessController::class, 'restoreOffer']);
            Route::post('/offers/{offer}/status', [BusinessController::class, 'changeOfferStatus']);
            Route::get('/trash', [BusinessController::class, 'trash']);
            Route::get('/claims', [BusinessController::class, 'claims']);
            Route::post('/verify/lookup', [BusinessController::class, 'lookupVoucher'])->middleware('throttle:voucher-verify');
            Route::post('/verify/redeem', [BusinessController::class, 'redeemVoucher'])->middleware('throttle:voucher-verify');
            Route::post('/reservations/{voucher}/decision', [BusinessController::class, 'reservationDecision']);
            Route::get('/branches', [BusinessController::class, 'branches']);
            Route::post('/branches', [BusinessController::class, 'storeBranch']);
            Route::patch('/branches/{branch}', [BusinessController::class, 'updateBranch']);
            Route::delete('/branches/{branch}', [BusinessController::class, 'destroyBranch']);
            Route::post('/branches/{branch}/restore', [BusinessController::class, 'restoreBranch']);
            Route::get('/staff', [BusinessController::class, 'staff']);
            Route::post('/staff', [BusinessController::class, 'storeStaff']);
            Route::patch('/staff/{staff}', [BusinessController::class, 'updateStaff']);
            Route::get('/menu-items', [BusinessController::class, 'menuItems']);
            Route::post('/menu-items', [BusinessController::class, 'storeMenuItem']);
            Route::post('/menu-items/photo', [BusinessController::class, 'uploadMenuItemPhoto'])->middleware('throttle:media-upload');
            Route::patch('/menu-items/{menuItem}', [BusinessController::class, 'updateMenuItem']);
            Route::delete('/menu-items/{menuItem}', [BusinessController::class, 'deleteMenuItem']);
            Route::post('/menu-items/{menuItem}/restore', [BusinessController::class, 'restoreMenuItem']);
        });

        // Admin GRATOZ Governance
        Route::prefix('admin')->middleware('role:admin')->group(function () {
            Route::get('/overview', [AdminController::class, 'overview']);
            Route::get('/categories', [AdminController::class, 'categories']);
            Route::put('/categories/{category}', [AdminController::class, 'updateCategoryStatus']);
            Route::get('/banners', [AdminController::class, 'banners']);
            Route::post('/banners', [AdminController::class, 'storeBanner']);
            Route::post('/banners/upload', [AdminController::class, 'uploadBannerImage'])->middleware('throttle:media-upload');
            Route::post('/banners/reorder', [AdminController::class, 'reorderBanners']);
            Route::post('/banners/{banner}', [AdminController::class, 'updateBanner']);
            Route::patch('/banners/{banner}', [AdminController::class, 'updateBanner']);
            Route::delete('/banners/{banner}', [AdminController::class, 'deleteBanner']);
            Route::post('/banners/{banner}/restore', [AdminController::class, 'restoreBanner']);
            Route::get('/offers', [AdminController::class, 'offers']);
            Route::post('/offers', [AdminController::class, 'storeOffer']);
            Route::post('/offers/{offer}/moderate', [AdminController::class, 'moderateOffer']);
            Route::get('/partners', [AdminController::class, 'partners']);
            Route::post('/partners', [AdminController::class, 'storePartner']);
            Route::post('/partners/{partner}/status', [AdminController::class, 'updatePartnerStatus']);
            Route::get('/members', [AdminController::class, 'members']);
            Route::post('/members', [AdminController::class, 'storeMember']);
            Route::patch('/members/{user}/status', [AdminController::class, 'updateMemberStatus']);
            Route::post('/members/{user}/notify', [AdminController::class, 'notifyMember']);
            Route::post('/notifications/broadcast', [AdminController::class, 'broadcastAppUpdate']);
            Route::get('/vouchers', [AdminController::class, 'vouchersMonitoring']);
            Route::post('/vouchers/{voucher}/flag', [AdminController::class, 'flagVoucher']);
            Route::get('/roles-matrix', [AdminController::class, 'permissionsMatrix']);
            Route::post('/internal-users', [AdminController::class, 'storeInternalUser']);
            Route::get('/audit-logs', [AdminController::class, 'auditLogs']);
            Route::get('/system-logs', [AdminGovernanceController::class, 'systemLogs']);
            Route::get('/analytics', [AdminGovernanceController::class, 'analytics']);

            // Full User Governance (Add / Edit / Timed Suspend / Permanent Ban / Safe Delete)
            Route::get('/users', [AdminGovernanceController::class, 'users']);
            Route::post('/users', [AdminGovernanceController::class, 'storeUser']);
            Route::patch('/users/{user}', [AdminGovernanceController::class, 'updateUser']);
            Route::post('/users/{user}/moderate', [AdminGovernanceController::class, 'moderateUser']);
            Route::delete('/users/{user}', [AdminGovernanceController::class, 'destroyUser']);

            // Feature Permission / Feature Flag Management (Public / Tester Allowlist / Disabled)
            Route::get('/feature-flags', [AdminGovernanceController::class, 'featureFlags']);
            Route::post('/feature-flags', [AdminGovernanceController::class, 'storeFeatureFlag']);
            Route::patch('/feature-flags/{featureFlag}', [AdminGovernanceController::class, 'updateFeatureFlag']);
            Route::delete('/feature-flags/{featureFlag}', [AdminGovernanceController::class, 'destroyFeatureFlag']);

            Route::get('/support-tickets', [AdminController::class, 'tickets']);
            Route::post('/support-tickets', [AdminController::class, 'storeTicket']);
            Route::patch('/support-tickets/{ticket}', [AdminController::class, 'resolveTicket']);
            Route::get('/feedbacks', [AdminController::class, 'feedbacks']);
            Route::patch('/feedbacks/{feedback}', [AdminController::class, 'updateFeedbackStatus']);
        });

        // GRATOZ Operations: Marketing & Management Portals
        Route::prefix('operations')->group(function () {
            Route::middleware('role:marketing,admin')->group(function () {
                Route::get('/marketing/overview', [OperationsController::class, 'marketingOverview']);
                Route::post('/marketing/prospects', [OperationsController::class, 'storeProspect']);
                Route::patch('/marketing/prospects/{prospect}', [OperationsController::class, 'updateProspect']);
                Route::post('/marketing/campaigns', [OperationsController::class, 'storeCampaign']);
                Route::patch('/marketing/campaigns/{campaign}', [OperationsController::class, 'updateCampaign']);
            });

            Route::middleware('role:management,admin')->group(function () {
                Route::get('/management/overview', [OperationsController::class, 'managementOverview']);
                Route::get('/management/growth', [OperationsController::class, 'managementGrowth']);
                Route::get('/management/economy', [OperationsController::class, 'managementEconomy']);
                Route::post('/management/decisions', [OperationsController::class, 'storeDecision']);
            });
        });
    });
});
