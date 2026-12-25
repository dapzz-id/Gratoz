<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BusinessController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\FeedbackController;
use App\Http\Controllers\Api\V1\MemberVoucherController;
use App\Http\Controllers\Api\V1\OperationsController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => response()->json([
        'app' => 'GRATOZ API',
        'version' => '1.1',
        'status' => 'ok',
    ]));

    // Auth (OTP without KTP + password login + partner registration)
    Route::post('/auth/otp/request', [AuthController::class, 'requestOtp']);
    Route::post('/auth/otp/verify', [AuthController::class, 'verifyOtp']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/register', [AuthController::class, 'register']);

    // Public Catalog (FOOD & FUN active; others Coming Soon)
    Route::get('/categories', [CatalogController::class, 'categories']);
    Route::get('/cities', [CatalogController::class, 'cities']);
    Route::get('/offers', [CatalogController::class, 'offers']);
    Route::get('/offers/{slugOrId}', [CatalogController::class, 'showOffer']);
    Route::get('/partners', [CatalogController::class, 'partners']);
    Route::get('/partners/{slugOrId}', [CatalogController::class, 'showPartner']);
    Route::post('/feedback', [FeedbackController::class, 'store']);

    // Authenticated endpoints
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::patch('/auth/me', [AuthController::class, 'updateProfile']);
        Route::post('/auth/avatar', [AuthController::class, 'uploadAvatar']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        // Member claims, vouchers, dynamic QR, reviews, favorites, notifications, support
        Route::post('/offers/{offer}/claim', [MemberVoucherController::class, 'claim']);
        Route::get('/vouchers', [MemberVoucherController::class, 'index']);
        Route::get('/vouchers/{voucher}', [MemberVoucherController::class, 'show']);
        Route::post('/vouchers/{voucher}/refresh-qr', [MemberVoucherController::class, 'refreshQr']);
        Route::post('/vouchers/{voucher}/cancel', [MemberVoucherController::class, 'cancel']);
        Route::post('/vouchers/{voucher}/review', [MemberVoucherController::class, 'review']);

        Route::get('/favorites', [MemberVoucherController::class, 'favorites']);
        Route::post('/favorites/{offer}/toggle', [MemberVoucherController::class, 'toggleFavorite']);

        Route::get('/notifications', [MemberVoucherController::class, 'notifications']);
        Route::post('/notifications/{notification}/read', [MemberVoucherController::class, 'markNotificationRead']);
        Route::post('/notifications/read-all', [MemberVoucherController::class, 'markAllNotificationsRead']);

        Route::get('/support-tickets', [MemberVoucherController::class, 'tickets']);
        Route::post('/support-tickets', [MemberVoucherController::class, 'createTicket']);
        Route::get('/feedback/mine', [FeedbackController::class, 'mine']);

        // GRATOZ Business (Partner Owner & Branch Staff)
        Route::prefix('business')->group(function () {
            Route::get('/dashboard', [BusinessController::class, 'dashboard']);
            Route::patch('/partner', [BusinessController::class, 'updatePartnerProfile']);
            Route::post('/partner/photo', [BusinessController::class, 'uploadPartnerPhoto']);
            Route::patch('/partner/qr-settings', [BusinessController::class, 'updatePartnerQrSettings']);
            Route::post('/partner/qr-logo', [BusinessController::class, 'uploadPartnerQrLogo']);
            Route::get('/offers', [BusinessController::class, 'offers']);
            Route::post('/offers', [BusinessController::class, 'storeOffer']);
            Route::post('/offers/photo', [BusinessController::class, 'uploadOfferPhoto']);
            Route::patch('/offers/{offer}', [BusinessController::class, 'updateOffer']);
            Route::post('/offers/{offer}/status', [BusinessController::class, 'changeOfferStatus']);
            Route::get('/claims', [BusinessController::class, 'claims']);
            Route::post('/verify/lookup', [BusinessController::class, 'lookupVoucher']);
            Route::post('/verify/redeem', [BusinessController::class, 'redeemVoucher']);
            Route::post('/reservations/{voucher}/decision', [BusinessController::class, 'reservationDecision']);
            Route::get('/branches', [BusinessController::class, 'branches']);
            Route::post('/branches', [BusinessController::class, 'storeBranch']);
            Route::patch('/branches/{branch}', [BusinessController::class, 'updateBranch']);
            Route::get('/staff', [BusinessController::class, 'staff']);
            Route::post('/staff', [BusinessController::class, 'storeStaff']);
            Route::patch('/staff/{staff}', [BusinessController::class, 'updateStaff']);
            Route::get('/menu-items', [BusinessController::class, 'menuItems']);
            Route::post('/menu-items', [BusinessController::class, 'storeMenuItem']);
            Route::post('/menu-items/photo', [BusinessController::class, 'uploadMenuItemPhoto']);
            Route::patch('/menu-items/{menuItem}', [BusinessController::class, 'updateMenuItem']);
            Route::delete('/menu-items/{menuItem}', [BusinessController::class, 'deleteMenuItem']);
        });

        // Admin GRATOZ Governance
        Route::prefix('admin')->group(function () {
            Route::get('/overview', [AdminController::class, 'overview']);
            Route::get('/categories', [AdminController::class, 'categories']);
            Route::put('/categories/{category}', [AdminController::class, 'updateCategoryStatus']);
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
            Route::get('/vouchers', [AdminController::class, 'vouchersMonitoring']);
            Route::post('/vouchers/{voucher}/flag', [AdminController::class, 'flagVoucher']);
            Route::get('/roles-matrix', [AdminController::class, 'permissionsMatrix']);
            Route::post('/internal-users', [AdminController::class, 'storeInternalUser']);
            Route::get('/audit-logs', [AdminController::class, 'auditLogs']);
            Route::get('/support-tickets', [AdminController::class, 'tickets']);
            Route::post('/support-tickets', [AdminController::class, 'storeTicket']);
            Route::patch('/support-tickets/{ticket}', [AdminController::class, 'resolveTicket']);
            Route::get('/feedbacks', [AdminController::class, 'feedbacks']);
            Route::patch('/feedbacks/{feedback}', [AdminController::class, 'updateFeedbackStatus']);
        });

        // GRATOZ Operations: Marketing & Management Portals
        Route::prefix('operations')->group(function () {
            Route::get('/marketing/overview', [OperationsController::class, 'marketingOverview']);
            Route::post('/marketing/prospects', [OperationsController::class, 'storeProspect']);
            Route::patch('/marketing/prospects/{prospect}', [OperationsController::class, 'updateProspect']);
            Route::post('/marketing/campaigns', [OperationsController::class, 'storeCampaign']);
            Route::patch('/marketing/campaigns/{campaign}', [OperationsController::class, 'updateCampaign']);

            Route::get('/management/overview', [OperationsController::class, 'managementOverview']);
            Route::get('/management/growth', [OperationsController::class, 'managementGrowth']);
            Route::get('/management/economy', [OperationsController::class, 'managementEconomy']);
            Route::post('/management/decisions', [OperationsController::class, 'storeDecision']);
        });
    });
});
