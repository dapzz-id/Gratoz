<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerMenuItem;
use App\Models\PartnerStaff;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditLogger;
use App\Services\WalletService;
use App\Support\SafeUpload;
use App\Support\SafeUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BusinessController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        [$partners, $scopedPartnerIds, $scopedBranchId, $staff] = $this->resolveScopedFilters($request);

        Voucher::expireOverdue(fn ($q) => $q->whereIn('partner_id', $scopedPartnerIds));

        $voucherQuery = Voucher::whereIn('partner_id', $scopedPartnerIds);
        if ($scopedBranchId) {
            $voucherQuery->where('branch_id', $scopedBranchId);
        }

        $totalClaims = (clone $voucherQuery)->count();
        $redeemedCount = (clone $voucherQuery)->where('status', 'used')->count();
        $activeVouchersCount = (clone $voucherQuery)->where('status', 'active')->count();
        $pendingReservationsCount = (clone $voucherQuery)->where('status', 'pending')->count();
        $noShowCount = (clone $voucherQuery)->where('status', 'no_show')->count();
        $newCustomerRedeemed = (clone $voucherQuery)->where('status', 'used')->where('customer_segment', 'new_customer')->count();
        $returningCustomerRedeemed = (clone $voucherQuery)->where('status', 'used')->where('customer_segment', 'returning_customer')->count();
        $voluntaryUpsellTotal = (int) (clone $voucherQuery)->where('status', 'used')->sum('voluntary_upsell_amount');

        $todayClaimsCount = (clone $voucherQuery)->whereDate('claimed_at', today())->count();
        $todayRedeemedCount = (clone $voucherQuery)->where('status', 'used')->whereDate('verified_at', today())->count();
        $redemptionRate = $totalClaims > 0 ? round(($redeemedCount / $totalClaims) * 100, 1) : 0;

        $activeOffers = Offer::with(['category:id,slug,name,accent_color', 'partner:id,name', 'branches:id,name,branch_code'])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->whereHas('branches', fn ($bq) => $bq->where('partner_branches.id', $scopedBranchId)))
            ->whereIn('status', ['active', 'review', 'revision', 'paused'])
            ->latest('id')
            ->get();

        $draftOffersCount = Offer::whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->whereHas('branches', fn ($bq) => $bq->where('partner_branches.id', $scopedBranchId)))
            ->where('status', 'draft')
            ->count();

        $topOffers = Offer::with('category:id,slug,name')
            ->whereIn('partner_id', $scopedPartnerIds)
            ->withCount([
                'vouchers as total_claims_count',
                'vouchers as redeemed_claims_count' => fn ($q) => $q->where('status', 'used'),
            ])
            ->orderByDesc('total_claims_count')
            ->limit(5)
            ->get(['id', 'partner_id', 'category_id', 'title', 'quota_total', 'quota_remaining', 'status'])
            ->map(fn ($o) => [
                'id' => $o->id,
                'title' => $o->title,
                'category_slug' => $o->category?->slug,
                'status' => $o->status,
                'claims_count' => (int) $o->total_claims_count,
                'redeemed_count' => (int) $o->redeemed_claims_count,
                'conversion_rate' => $o->total_claims_count > 0 ? round(($o->redeemed_claims_count / $o->total_claims_count) * 100, 1) : 0,
            ]);

        $recentClaims = Voucher::with([
            'offer:id,title,benefit_label,category_id,image_url',
            'offer.category:id,slug,name',
            'user:id,name',
            'partner:id,name',
            'branch:id,name,branch_code',
        ])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->where('branch_id', $scopedBranchId))
            ->latest('claimed_at')
            ->limit(30)
            ->get()
            ->map(fn (Voucher $v) => $this->formatPartnerVoucher($v));

        return response()->json([
            'partners' => $partners->load('branches'),
            'scoped_partner_id' => count($scopedPartnerIds) === 1 ? $scopedPartnerIds[0] : null,
            'scoped_branch_id' => $scopedBranchId,
            'permissions' => [
                'is_staff' => $request->user()->role === 'partner_staff',
                'can_manage_offers' => $request->user()->role !== 'partner_staff' || (bool) ($staff?->can_manage_offers),
                'can_verify_vouchers' => $request->user()->role !== 'partner_staff' || (bool) ($staff?->can_verify_vouchers),
            ],
            'kpi' => [
                'total_claims' => $totalClaims,
                'redeemed_count' => $redeemedCount,
                'today_claims_count' => $todayClaimsCount,
                'today_redeemed_count' => $todayRedeemedCount,
                'redemption_rate' => $redemptionRate,
                'active_vouchers_count' => $activeVouchersCount,
                'pending_reservations_count' => $pendingReservationsCount,
                'no_show_count' => $noShowCount,
                'new_customer_redeemed' => $newCustomerRedeemed,
                'returning_customer_redeemed' => $returningCustomerRedeemed,
                'voluntary_upsell_total' => $voluntaryUpsellTotal,
                'active_offers_count' => $activeOffers->where('status', 'active')->count(),
                'draft_offers_count' => $draftOffersCount,
            ],
            'analytics' => [
                'top_offers' => $topOffers,
            ],
            'active_offers' => $activeOffers,
            'recent_claims' => $recentClaims,
        ]);
    }

    public function offers(Request $request): JsonResponse
    {
        [, $scopedPartnerIds, $scopedBranchId] = $this->resolveScopedFilters($request);

        $query = Offer::with(['category:id,slug,name,accent_color', 'partner:id,name', 'branches:id,name,branch_code'])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->whereHas('branches', fn ($bq) => $bq->where('partner_branches.id', $scopedBranchId)));

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'offers' => $query->latest('id')->get(),
        ]);
    }

    public function storeOffer(Request $request): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Petugas cabang tidak memiliki kewenangan membuat atau mengubah penawaran.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'category_slug' => ['required', 'string', 'exists:categories,slug'],
            'subcategory' => ['required', 'string', 'max:60'],
            'title' => ['required', 'string', 'max:150'],
            'benefit_type' => ['required', 'in:free_product,free_service,bonus,discount,paid_voucher,upgrade'],
            'benefit_label' => ['required', 'string', 'max:100'],
            'requires_purchase' => ['boolean'],
            'purchase_requirement_note' => ['nullable', 'string', 'max:255'],
            'admin_fee_amount' => ['nullable', 'integer', 'min:0'],
            'original_price' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'optional_upsell_note' => ['nullable', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:2000'],
            'terms' => ['nullable', 'array'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
            'quota_total' => ['required', 'integer', 'min:1', 'max:10000'],
            'quota_new_customer' => ['nullable', 'integer', 'min:0'],
            'quota_returning_customer' => ['nullable', 'integer', 'min:0'],
            'target_audience' => ['required', 'in:all,new_customer,returning_customer'],
            'claim_limit_per_member' => ['required', 'integer', 'min:1', 'max:10'],
            'claim_limit_per_partner_period' => ['required', 'integer', 'min:1', 'max:20'],
            'reservation_mode' => ['required', 'in:none,auto,approval'],
            'duration_minutes' => ['nullable', 'integer', 'min:10', 'max:600'],
            'slot_capacity' => ['nullable', 'integer', 'min:1', 'max:500'],
            'time_window_label' => ['nullable', 'string', 'max:80'],
            'operating_days' => ['nullable', 'string', 'max:80'],
            'available_slots' => ['nullable', 'array'],
            'no_show_policy' => ['nullable', 'string', 'max:255'],
            'cancellation_policy' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:now'],
            'branch_ids' => ['nullable', 'array'],
            'submit_mode' => ['nullable', 'in:active,review,draft'],
        ]);

        if (! $partners->pluck('id')->contains((int) $validated['partner_id'])) {
            abort(403, 'Anda tidak mengelola mitra usaha tersebut.');
        }

        $isFreeBenefit = in_array($validated['benefit_type'], ['free_product', 'free_service'], true);
        if ($isFreeBenefit && ! empty($validated['requires_purchase'])) {
            throw ValidationException::withMessages([
                'requires_purchase' => ['Penawaran berlabel GRATIS tidak boleh mensyaratkan pembelian produk/menu lain (Aturan Wajib Blueprint GRATOZ Pasal 2).'],
            ]);
        }

        $category = Category::where('slug', $validated['category_slug'])->where('status', 'active')->firstOrFail();

        $badgeMap = [
            'free_product' => 'GRATIS',
            'free_service' => 'GRATIS',
            'bonus' => 'BONUS',
            'discount' => 'DISKON',
            'paid_voucher' => 'PAKET',
            'upgrade' => 'UPGRADE',
        ];

        $status = $validated['submit_mode'] ?? 'active';
        $quotaNew = (int) ($validated['quota_new_customer'] ?? 0);
        $quotaReturning = (int) ($validated['quota_returning_customer'] ?? 0);
        if ($quotaNew === 0 && $quotaReturning === 0 && $validated['target_audience'] === 'all') {
            $quotaNew = (int) round($validated['quota_total'] * 0.7);
            $quotaReturning = $validated['quota_total'] - $quotaNew;
        }

        $defaultImage = $validated['category_slug'] === 'fun'
            ? '/images/karaoke-fun.jpg'
            : '/images/ayam-geprek.jpg';

        $offer = Offer::create([
            'partner_id' => $validated['partner_id'],
            'category_id' => $category->id,
            'subcategory' => $validated['subcategory'],
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']) . '-' . Str::lower(Str::random(5)),
            'benefit_type' => $validated['benefit_type'],
            'benefit_label' => $validated['benefit_label'],
            'badge_text' => $badgeMap[$validated['benefit_type']],
            'requires_purchase' => $isFreeBenefit ? false : (bool) ($validated['requires_purchase'] ?? false),
            'purchase_requirement_note' => $isFreeBenefit
                ? 'Tanpa wajib membeli menu/produk lain.'
                : ($validated['purchase_requirement_note'] ?? 'Syarat pembelian mengikuti ketentuan promo.'),
            'admin_fee_amount' => (int) ($validated['admin_fee_amount'] ?? 0),
            'original_price' => (int) ($validated['original_price'] ?? 0),
            'optional_upsell_note' => $validated['optional_upsell_note'] ?? 'Pembelian tambahan bersifat sukarela dan bukan syarat klaim.',
            'min_purchase_label' => $isFreeBenefit ? 'Min. pembelian: Rp 0' : 'Sesuai syarat program',
            'description' => $validated['description'],
            'terms' => $validated['terms'] ?? [
                'Tunjukkan kode voucher/QR ke petugas mitra.',
                'Berlaku pada jam operasional dan cabang terpilih.',
            ],
            'image_url' => ($validated['image_url'] ?? null) ?: $defaultImage,
            'quota_total' => $validated['quota_total'],
            'quota_remaining' => $validated['quota_total'],
            'quota_new_customer' => $quotaNew,
            'quota_returning_customer' => $quotaReturning,
            'target_audience' => $validated['target_audience'],
            'claim_limit_per_member' => $validated['claim_limit_per_member'],
            'claim_limit_per_partner_period' => $validated['claim_limit_per_partner_period'],
            'reservation_mode' => $validated['reservation_mode'],
            'duration_minutes' => $validated['duration_minutes'] ?? null,
            'slot_capacity' => $validated['slot_capacity'] ?? null,
            'time_window_label' => $validated['time_window_label'] ?? '10:00 - 21:00',
            'operating_days' => $validated['operating_days'] ?? 'Setiap hari',
            'available_slots' => $validated['reservation_mode'] !== 'none'
                ? ($validated['available_slots'] ?? ['13:00 - 14:00', '15:00 - 16:00', '19:00 - 20:00'])
                : null,
            'no_show_policy' => $validated['no_show_policy'] ?? null,
            'cancellation_policy' => $validated['cancellation_policy'] ?? null,
            'starts_at' => $validated['starts_at'] ?? now(),
            'ends_at' => $validated['ends_at'] ?? now()->addDays(30),
            'status' => $status,
        ]);

        $branchIds = $validated['branch_ids'] ?? [];
        if (empty($branchIds)) {
            $branchIds = PartnerBranch::where('partner_id', $validated['partner_id'])->pluck('id')->all();
        } else {
            $validCount = PartnerBranch::where('partner_id', (int) $validated['partner_id'])
                ->whereIn('id', $branchIds)
                ->count();
            if ($validCount !== count(array_unique(array_map('intval', $branchIds)))) {
                abort(403, 'Satu atau lebih cabang tidak termasuk dalam mitra usaha Anda.');
            }
        }
        $offer->branches()->sync($branchIds);

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'offer_created',
            null,
            $status,
            'Penawaran dibuat dari GRATOZ Business'
        );

        return response()->json([
            'message' => match ($status) {
                'review' => 'Penawaran dikirim untuk ditinjau Admin GRATOZ.',
                'draft' => 'Penawaran disimpan sebagai draft mitra.',
                default => 'Penawaran berhasil dibuat dan dipublikasikan.',
            },
            'offer' => $offer->load(['category', 'partner', 'branches']),
        ], 201);
    }

    public function changeOfferStatus(Request $request, Offer $offer): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Petugas cabang tidak memiliki izin mengubah status penawaran.');
        }

        if (! $partners->pluck('id')->contains($offer->partner_id)) {
            abort(403, 'Penawaran bukan milik mitra Anda.');
        }

        $validated = $request->validate([
            'status' => ['required', 'in:active,paused,review,draft,closed'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $old = $offer->status;
        $offer->update(['status' => $validated['status']]);

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'partner_changed_offer_status',
            $old,
            $validated['status'],
            $validated['reason'] ?? 'Perubahan status oleh mitra'
        );

        return response()->json([
            'message' => 'Status penawaran diperbarui.',
            'offer' => $offer->fresh(['category', 'partner', 'branches']),
        ]);
    }

    public function updateOffer(Request $request, Offer $offer): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Petugas cabang tidak memiliki izin mengubah penawaran.');
        }

        if (! $partners->pluck('id')->contains($offer->partner_id)) {
            abort(403, 'Penawaran bukan milik mitra Anda.');
        }

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'required', 'string', 'max:2000'],
            'benefit_label' => ['sometimes', 'required', 'string', 'max:100'],
            'original_price' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'quota_total' => ['sometimes', 'required', 'integer', 'min:1', 'max:10000'],
            'claim_limit_per_member' => ['sometimes', 'required', 'integer', 'min:1', 'max:10'],
            'time_window_label' => ['nullable', 'string', 'max:80'],
            'operating_days' => ['nullable', 'string', 'max:80'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'terms' => ['nullable', 'array'],
            'branch_ids' => ['nullable', 'array'],
        ]);

        if (isset($validated['quota_total'])) {
            $used = max(0, $offer->quota_total - $offer->quota_remaining);
            $validated['quota_remaining'] = max(0, (int) $validated['quota_total'] - $used);
        }

        $branchIds = $validated['branch_ids'] ?? null;
        unset($validated['branch_ids']);

        if (is_array($branchIds)) {
            $validCount = PartnerBranch::where('partner_id', $offer->partner_id)
                ->whereIn('id', $branchIds)
                ->count();
            if ($validCount !== count(array_unique(array_map('intval', $branchIds)))) {
                abort(403, 'Satu atau lebih cabang tidak termasuk dalam mitra usaha Anda.');
            }
        }

        $offer->update($validated);

        if (is_array($branchIds)) {
            $offer->branches()->sync($branchIds);
        }

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'partner_updated_offer',
            $offer->status,
            $offer->status,
            'Mitra memperbarui jadwal/kuota/detail penawaran'
        );

        return response()->json([
            'message' => 'Detail penawaran berhasil diperbarui.',
            'offer' => $offer->fresh(['category', 'partner', 'branches']),
        ]);
    }

    public function claims(Request $request): JsonResponse
    {
        [, $scopedPartnerIds, $scopedBranchId] = $this->resolveScopedFilters($request);

        Voucher::expireOverdue(fn ($q) => $q->whereIn('partner_id', $scopedPartnerIds));

        $query = Voucher::with([
            'offer:id,title,benefit_label,category_id,image_url',
            'offer.category:id,slug,name',
            'user:id,name',
            'partner:id,name',
            'branch:id,name,branch_code',
        ])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->where('branch_id', $scopedBranchId));

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        $claims = $query->latest('claimed_at')->get()->map(fn (Voucher $v) => $this->formatPartnerVoucher($v));

        return response()->json([
            'claims' => $claims,
        ]);
    }

    public function lookupVoucher(Request $request): JsonResponse
    {
        [$partners, $scopedBranchId, $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_verify_vouchers) {
            abort(403, 'Anda tidak memiliki izin verifikasi voucher.');
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:100'],
        ]);

        $code = trim($validated['code']);
        Voucher::expireOverdue(fn ($q) => $q->where(fn ($w) => $w->where('voucher_code', $code)->orWhere('qr_token', $code)));

        $voucher = Voucher::with([
            'offer.category',
            'user:id,name',
            'partner:id,name',
            'branch:id,name,branch_code,address',
        ])
            ->where('voucher_code', $code)
            ->orWhere('qr_token', $code)
            ->first();

        if (! $voucher) {
            throw ValidationException::withMessages([
                'code' => ['Kode voucher atau QR tidak ditemukan di sistem GRATOZ.'],
            ]);
        }

        if (! $partners->pluck('id')->contains($voucher->partner_id)) {
            abort(403, 'Voucher ini milik mitra usaha lain.');
        }

        if ($scopedBranchId && $voucher->branch_id !== $scopedBranchId) {
            abort(403, 'Voucher ini ditujukan untuk cabang lain, bukan cabang tempat Anda bertugas.');
        }

        return response()->json([
            'voucher' => $this->formatPartnerVoucher($voucher),
            'qr_expired' => $voucher->status === 'expired',
            'can_redeem' => $voucher->status === 'active',
        ]);
    }

    public function redeemVoucher(Request $request): JsonResponse
    {
        [$partners, $scopedBranchId, $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_verify_vouchers) {
            abort(403, 'Anda tidak memiliki izin verifikasi voucher.');
        }

        $validated = $request->validate([
            'voucher_id' => ['required', 'integer', 'exists:vouchers,id'],
            'voluntary_upsell_amount' => ['nullable', 'integer', 'min:0', 'max:50000000'],
            'verification_note' => ['nullable', 'string', 'max:255'],
        ]);

        // Outside the transaction: the rejection below would roll the status change back.
        Voucher::expireOverdue(fn ($q) => $q->whereKey($validated['voucher_id']));

        $voucher = DB::transaction(function () use ($validated, $partners, $scopedBranchId, $request) {
            /** @var Voucher $locked */
            $locked = Voucher::with(['offer', 'partner', 'branch', 'user:id,name'])
                ->lockForUpdate()
                ->findOrFail($validated['voucher_id']);

            if (! $partners->pluck('id')->contains($locked->partner_id)) {
                abort(403, 'Voucher bukan milik mitra Anda.');
            }

            if ($scopedBranchId && $locked->branch_id !== $scopedBranchId) {
                abort(403, 'Cabang tidak sesuai dengan kewenangan petugas.');
            }

            if ($locked->status === 'expired' || $locked->expires_at?->isPast()) {
                throw ValidationException::withMessages([
                    'voucher_id' => ['Masa berlaku voucher ini telah habis.'],
                ]);
            }

            if ($locked->status !== 'active') {
                throw ValidationException::withMessages([
                    'voucher_id' => ["Voucher berstatus '{$locked->status}' sehingga tidak dapat ditebus."],
                ]);
            }

            $upsell = (int) ($validated['voluntary_upsell_amount'] ?? 0);
            $locked->update([
                'status' => 'used',
                'qr_token' => 'USED-' . Str::upper(Str::random(20)),
                'qr_expires_at' => now()->subSecond(),
                'verified_at' => now(),
                'verified_by_user_id' => $request->user()->id,
                'voluntary_upsell_amount' => $upsell,
                'verification_note' => $validated['verification_note'] ?? null,
            ]);

            AppNotification::create([
                'user_id' => $locked->user_id,
                'type' => 'transaction',
                'title' => 'Manfaat voucher telah diserahkan',
                'body' => "Voucher {$locked->voucher_code} untuk {$locked->offer->title} berhasil diverifikasi di {$locked->branch->name}.",
                'data' => [
                    'voucher_id' => $locked->id,
                    'voucher_uid' => $locked->uid,
                ],
            ]);

            AuditLogger::log(
                $request->user()->id,
                'voucher',
                $locked->id,
                'voucher_redeemed',
                'active',
                'used',
                'Verifikasi penyerahan manfaat di mitra',
                ['voluntary_upsell_amount' => $upsell, 'branch_id' => $locked->branch_id]
            );

            return $locked->fresh(['offer.category', 'partner', 'branch', 'user:id,name']);
        }, 3);

        return response()->json([
            'message' => 'Verifikasi berhasil! Manfaat telah dicatat sebagai digunakan.',
            'voucher' => $this->formatPartnerVoucher($voucher),
        ]);
    }

    public function reservationDecision(Request $request, Voucher $voucher, WalletService $walletService): JsonResponse
    {
        [$partners, $scopedBranchId, $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_verify_vouchers) {
            abort(403, 'Petugas cabang tidak memiliki kewenangan memproses reservasi.');
        }
        if (! $partners->pluck('id')->contains($voucher->partner_id)) {
            abort(403, 'Reservasi bukan milik mitra Anda.');
        }
        if ($scopedBranchId && $voucher->branch_id !== $scopedBranchId) {
            abort(403, 'Cabang tidak sesuai kewenangan petugas.');
        }

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject,no_show'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        Voucher::expireOverdue(fn ($q) => $q->whereKey($voucher->id));

        DB::transaction(function () use ($voucher, $validated, $request, $walletService) {
            // Same lock order as claiming (User -> Offer -> Voucher); a rejection also refunds the user's wallet.
            User::whereKey($voucher->user_id)->lockForUpdate()->first();
            $offer = Offer::lockForUpdate()->find($voucher->offer_id);
            $lockedVoucher = Voucher::lockForUpdate()->findOrFail($voucher->id);
            $oldStatus = $lockedVoucher->status;
            $decision = $validated['decision'];

            if ($decision === 'approve' && $oldStatus === 'pending') {
                $lockedVoucher->update(['status' => 'active']);
                $notifTitle = 'Reservasi GRATOZ FUN disetujui!';
                $notifBody = "Reservasi {$lockedVoucher->offer->title} ({$lockedVoucher->voucher_code}) telah dikonfirmasi mitra.";
            } elseif ($decision === 'reject' && in_array($oldStatus, ['pending', 'active'], true)) {
                $lockedVoucher->update([
                    'status' => 'cancelled',
                    'cancellation_reason' => $validated['reason'] ?? 'Ditolak karena kapasitas penuh.',
                ]);
                if ($offer) {
                    $offer->quota_remaining = min($offer->quota_total, $offer->quota_remaining + 1);
                    if ($lockedVoucher->customer_segment === 'new_customer' && $offer->claimed_new_count > 0) {
                        $offer->claimed_new_count -= 1;
                    } elseif ($lockedVoucher->customer_segment === 'returning_customer' && $offer->claimed_returning_count > 0) {
                        $offer->claimed_returning_count -= 1;
                    }
                    if ($offer->status === 'fully_claimed' && $offer->quota_remaining > 0) {
                        $offer->status = 'active';
                    }
                    $offer->save();
                }
                $notifTitle = 'Reservasi tidak dapat dipenuhi';
                $notifBody = "Mohon maaf, reservasi {$lockedVoucher->voucher_code} dibatalkan oleh mitra.";
                $refunded = $walletService->refundVoucherClaim($lockedVoucher);
                if ($refunded > 0) {
                    $notifBody .= ' Biaya klaim Rp'.number_format($refunded, 0, ',', '.').' sudah dikembalikan ke saldo Anda.';
                }
            } elseif ($decision === 'no_show' && $oldStatus === 'active') {
                $lockedVoucher->update([
                    'status' => 'no_show',
                    'cancellation_reason' => $validated['reason'] ?? 'Member tidak hadir sesuai jadwal slot.',
                ]);
                $notifTitle = 'Status Reservasi: No-Show';
                $notifBody = "Reservasi {$lockedVoucher->voucher_code} ditandai tidak hadir melewati batas waktu.";
            } else {
                throw ValidationException::withMessages([
                    'decision' => ["Keputusan '{$decision}' tidak valid untuk status '{$oldStatus}'."],
                ]);
            }

            AppNotification::create([
                'user_id' => $lockedVoucher->user_id,
                'type' => 'transaction',
                'title' => $notifTitle,
                'body' => $notifBody,
                'data' => [
                    'voucher_id' => $lockedVoucher->id,
                    'voucher_uid' => $lockedVoucher->uid,
                ],
            ]);

            AuditLogger::log(
                $request->user()->id,
                'voucher',
                $lockedVoucher->id,
                'reservation_' . $decision,
                $oldStatus,
                $lockedVoucher->status,
                $validated['reason'] ?? null
            );
        }, 3);

        return response()->json([
            'message' => 'Status reservasi berhasil diperbarui.',
            'voucher' => $this->formatPartnerVoucher($voucher->fresh(['offer.category', 'partner', 'branch', 'user:id,name'])),
        ]);
    }

    public function branches(Request $request): JsonResponse
    {
        [, $scopedPartnerIds] = $this->resolveScopedFilters($request);
        $branches = PartnerBranch::with('partner:id,name')
            ->whereIn('partner_id', $scopedPartnerIds)
            ->get();

        return response()->json(['branches' => $branches]);
    }

    public function storeBranch(Request $request): JsonResponse
    {
        [$partners] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff') {
            abort(403, 'Hanya pemilik mitra yang dapat menambah cabang baru.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'name' => ['required', 'string', 'max:120'],
            'address' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:80'],
            'operating_hours' => ['nullable', 'string', 'max:60'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        if (! $partners->pluck('id')->contains((int) $validated['partner_id'])) {
            abort(403);
        }

        if (! empty($validated['branch_id'])) {
            $branchValid = PartnerBranch::where('id', (int) $validated['branch_id'])
                ->where('partner_id', (int) $validated['partner_id'])
                ->exists();
            if (! $branchValid) {
                abort(403, 'Cabang yang dipilih bukan milik mitra usaha tersebut.');
            }
        }

        $branch = PartnerBranch::create([
            'partner_id' => $validated['partner_id'],
            'name' => $validated['name'],
            'branch_code' => 'GRZ-' . random_int(10000, 99999),
            'address' => $validated['address'],
            'city' => $validated['city'],
            'operating_hours' => $validated['operating_hours'] ?? '10:00 - 22:00',
            'phone' => $validated['phone'] ?? null,
            'latitude' => -6.242,
            'longitude' => 106.991,
            'distance_km' => 1.5,
            'is_active' => true,
        ]);

        return response()->json(['message' => 'Cabang berhasil ditambahkan.', 'branch' => $branch], 201);
    }

    public function updateBranch(Request $request, PartnerBranch $branch): JsonResponse
    {
        [$partners] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff') {
            abort(403, 'Hanya pemilik mitra yang dapat mengubah data cabang.');
        }

        if (! $partners->pluck('id')->contains((int) $branch->partner_id)) {
            abort(403, 'Anda tidak mengelola cabang tersebut.');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'address' => ['sometimes', 'required', 'string', 'max:255'],
            'city' => ['sometimes', 'required', 'string', 'max:80'],
            'operating_hours' => ['nullable', 'string', 'max:60'],
            'phone' => ['nullable', 'string', 'max:30'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $branch->update($validated);

        return response()->json([
            'message' => array_key_exists('is_active', $validated) && count($validated) === 1
                ? ($branch->is_active ? 'Cabang diaktifkan.' : 'Cabang dinonaktifkan.')
                : 'Data cabang berhasil diperbarui.',
            'branch' => $branch->fresh('partner:id,name'),
        ]);
    }

    public function staff(Request $request): JsonResponse
    {
        [, $scopedPartnerIds, $scopedBranchId] = $this->resolveScopedFilters($request);
        $staff = PartnerStaff::with(['user:id,name,email,phone,avatar_url', 'partner:id,name', 'branch:id,name,branch_code'])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->when($scopedBranchId, fn ($q) => $q->where(function ($sq) use ($scopedBranchId) {
                $sq->where('branch_id', $scopedBranchId)->orWhereNull('branch_id');
            }))
            ->get();

        return response()->json(['staff' => $staff]);
    }

    public function storeStaff(Request $request): JsonResponse
    {
        [$partners] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff') {
            abort(403, 'Hanya pemilik mitra yang dapat menambah petugas cabang.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'branch_id' => ['nullable', 'integer', 'exists:partner_branches,id'],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'role_label' => ['nullable', 'string', 'max:60'],
            'can_manage_offers' => ['boolean'],
            'can_verify_vouchers' => ['boolean'],
        ]);

        if (! $partners->pluck('id')->contains((int) $validated['partner_id'])) {
            abort(403);
        }

        if (! empty($validated['branch_id'])) {
            $branchValid = PartnerBranch::where('id', (int) $validated['branch_id'])
                ->where('partner_id', (int) $validated['partner_id'])
                ->exists();
            if (! $branchValid) {
                abort(403, 'Cabang yang dipilih bukan milik mitra usaha tersebut.');
            }
        }

        $staffUser = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => 'partner_staff',
            'is_verified' => true,
            'privacy_consent_at' => now(),
        ]);

        $assignment = PartnerStaff::create([
            'partner_id' => $validated['partner_id'],
            'branch_id' => $validated['branch_id'] ?? null,
            'user_id' => $staffUser->id,
            'role_label' => $validated['role_label'] ?? 'Kasir Cabang',
            'can_manage_offers' => (bool) ($validated['can_manage_offers'] ?? false),
            'can_verify_vouchers' => (bool) ($validated['can_verify_vouchers'] ?? true),
            'is_active' => true,
        ]);

        return response()->json([
            'message' => 'Petugas cabang berhasil ditambahkan dengan hak akses terbatas.',
            'staff' => $assignment->load(['user:id,name,email,avatar_url', 'branch:id,name,branch_code']),
        ], 201);
    }

    public function updateStaff(Request $request, PartnerStaff $staff): JsonResponse
    {
        [$partners] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff') {
            abort(403, 'Hanya pemilik mitra yang dapat mengatur akses staf.');
        }

        if (! $partners->pluck('id')->contains((int) $staff->partner_id)) {
            abort(403, 'Anda tidak mengelola anggota staf tersebut.');
        }

        $validated = $request->validate([
            'branch_id' => ['nullable', 'integer', 'exists:partner_branches,id'],
            'role_label' => ['sometimes', 'required', 'string', 'max:60'],
            'can_manage_offers' => ['sometimes', 'boolean'],
            'can_verify_vouchers' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (! empty($validated['branch_id'])) {
            $branchValid = PartnerBranch::where('id', (int) $validated['branch_id'])
                ->where('partner_id', (int) $staff->partner_id)
                ->exists();
            if (! $branchValid) {
                abort(403, 'Cabang yang dipilih bukan milik mitra usaha tersebut.');
            }
        }

        $staff->update($validated);

        if (array_key_exists('is_active', $validated) && ! $validated['is_active']) {
            $staff->user?->tokens()->delete();
        }

        return response()->json([
            'message' => array_key_exists('is_active', $validated) && count($validated) === 1
                ? ($staff->is_active ? 'Akses staf diaktifkan.' : 'Akses staf dinonaktifkan.')
                : 'Peran & hak akses staf diperbarui.',
            'staff' => $staff->fresh(['user:id,name,email,phone,avatar_url', 'branch:id,name,branch_code']),
        ]);
    }

    public function uploadPartnerPhoto(Request $request): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik mitra yang dapat mengubah foto profil gerai.');
        }

        $validated = $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'sync_user_avatar' => ['nullable', 'boolean'],
        ]);

        $partner = ! empty($validated['partner_id'])
            ? $partners->firstWhere('id', (int) $validated['partner_id'])
            : $partners->first();

        if (! $partner) {
            abort(403, 'Anda tidak mengelola mitra usaha tersebut.');
        }

        $oldLogoUrl = $partner->logo_url;
        $publicUrl = SafeUpload::storeImage(
            $request,
            $request->file('photo'),
            'partners',
            'partner-' . $partner->id,
            'photo',
            4096 * 1024,
            1024,
            1024,
            88
        );
        $partner->update(['logo_url' => $publicUrl]);
        SafeUpload::deleteIfLocal($oldLogoUrl, 'partners');

        if ($request->boolean('sync_user_avatar') || empty($request->user()->avatar_url)) {
            $request->user()->update(['avatar_url' => $publicUrl]);
        }

        return response()->json([
            'message' => 'Foto profil mitra berhasil diperbarui.',
            'logo_url' => $publicUrl,
            'partner' => $partner->fresh('branches'),
        ]);
    }

    public function uploadOfferPhoto(Request $request): JsonResponse
    {
        [, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Petugas cabang tidak memiliki kewenangan mengunggah foto penawaran.');
        }

        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $publicUrl = SafeUpload::storeImage(
            $request,
            $request->file('photo'),
            'offers',
            'offer-' . $request->user()->id,
            'photo',
            5120 * 1024,
            1600,
            1600,
            88
        );

        return response()->json([
            'message' => 'Foto penawaran berhasil diunggah.',
            'url' => $publicUrl,
        ], 201);
    }

    public function updatePartnerProfile(Request $request): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik mitra yang dapat mengubah profil usaha.');
        }

        $validated = $request->validate([
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'name' => ['required', 'string', 'max:150'],
            'category_focus' => ['required', 'in:food,fun,both'],
            'business_type' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1500'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

        $partner = ! empty($validated['partner_id'])
            ? $partners->firstWhere('id', (int) $validated['partner_id'])
            : $partners->first();

        if (! $partner) {
            abort(403, 'Anda tidak mengelola mitra usaha tersebut.');
        }

        $partner->update([
            'name' => $validated['name'],
            'category_focus' => $validated['category_focus'],
            'business_type' => $validated['business_type'],
            'description' => $validated['description'] ?? null,
            'phone' => $validated['phone'] ?? null,
        ]);

        return response()->json([
            'message' => 'Profil mitra berhasil diperbarui.',
            'partner' => $partner->fresh('branches'),
        ]);
    }

    public function updatePartnerQrSettings(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'partner_owner') {
            abort(403, 'Hanya pemilik mitra yang dapat mengubah tampilan logo QR.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'qr_logo_mode' => ['required', 'in:partner,gratoz,custom,none'],
            'qr_logo_shape' => ['required', 'in:circle,rounded'],
            'clear_custom_logo' => ['nullable', 'boolean'],
        ]);

        $partner = Partner::where('id', (int) $validated['partner_id'])
            ->where('owner_id', $request->user()->id)
            ->first();

        if (! $partner) {
            abort(403, 'Hanya pemilik resmi mitra ini yang dapat mengubah tampilan logo QR.');
        }

        $updates = [
            'qr_logo_mode' => $validated['qr_logo_mode'],
            'qr_logo_shape' => $validated['qr_logo_shape'],
        ];

        if ($request->boolean('clear_custom_logo')) {
            if ($partner->qr_logo_url) {
                SafeUpload::deleteIfLocal($partner->qr_logo_url, 'qr-logos');
            }
            $updates['qr_logo_url'] = null;
            if ($updates['qr_logo_mode'] === 'custom') {
                $updates['qr_logo_mode'] = ($partner->logo_url || $partner->cover_url) ? 'partner' : 'gratoz';
            }
        }

        $partner->update($updates);

        return response()->json([
            'message' => 'Pengaturan tampilan QR mitra berhasil disimpan.',
            'partner' => $partner->fresh('branches'),
        ]);
    }

    public function uploadPartnerQrLogo(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'partner_owner') {
            abort(403, 'Hanya pemilik mitra yang dapat mengunggah logo QR.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $partner = Partner::where('id', (int) $validated['partner_id'])
            ->where('owner_id', $request->user()->id)
            ->first();

        if (! $partner) {
            abort(403, 'Hanya pemilik resmi mitra ini yang dapat mengunggah logo QR.');
        }

        $oldQrLogoUrl = $partner->qr_logo_url;
        $publicUrl = SafeUpload::storeImage(
            $request,
            $request->file('photo'),
            'qr-logos',
            'qr-logo-' . $partner->id,
            'photo',
            3072 * 1024,
            768,
            768,
            90
        );
        $partner->update([
            'qr_logo_url' => $publicUrl,
            'qr_logo_mode' => 'custom',
        ]);
        SafeUpload::deleteIfLocal($oldQrLogoUrl, 'qr-logos');

        return response()->json([
            'message' => 'Logo tengah QR berhasil diperbarui.',
            'qr_logo_url' => $publicUrl,
            'partner' => $partner->fresh('branches'),
        ], 201);
    }

    public function menuItems(Request $request): JsonResponse
    {
        [, $scopedPartnerIds] = $this->resolveScopedFilters($request);

        $items = PartnerMenuItem::whereIn('partner_id', $scopedPartnerIds)
            ->when($request->query('filter') === 'free', fn ($q) => $q->where('is_free', true))
            ->when($request->query('filter') === 'paid', fn ($q) => $q->where('is_free', false))
            ->orderByDesc('is_free')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return response()->json([
            'menu_items' => $items,
        ]);
    }

    public function storeMenuItem(Request $request): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat menambahkan menu.');
        }

        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:partners,id'],
            'name' => ['required', 'string', 'max:120'],
            'category_label' => ['required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:600'],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'is_free' => ['boolean'],
            'badge_text' => ['nullable', 'string', 'max:40'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
            'is_available' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (! $partners->pluck('id')->contains((int) $validated['partner_id'])) {
            abort(403, 'Anda tidak mengelola mitra usaha tersebut.');
        }

        $item = PartnerMenuItem::create([
            'partner_id' => (int) $validated['partner_id'],
            'name' => trim($validated['name']),
            'category_label' => trim($validated['category_label']),
            'description' => ! empty($validated['description']) ? trim($validated['description']) : null,
            'price' => (int) $validated['price'],
            'is_free' => (bool) ($validated['is_free'] ?? false),
            'badge_text' => ! empty($validated['badge_text']) ? trim($validated['badge_text']) : null,
            'image_url' => ! empty($validated['image_url']) ? trim($validated['image_url']) : null,
            'is_available' => (bool) ($validated['is_available'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json([
            'message' => 'Menu berhasil ditambahkan ke profil mitra.',
            'menu_item' => $item,
        ], 201);
    }

    public function updateMenuItem(Request $request, PartnerMenuItem $menuItem): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat mengubah menu.');
        }

        if (! $partners->pluck('id')->contains($menuItem->partner_id)) {
            abort(403, 'Anda tidak mengelola menu mitra tersebut.');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'category_label' => ['sometimes', 'required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:600'],
            'price' => ['sometimes', 'required', 'integer', 'min:0', 'max:100000000'],
            'is_free' => ['sometimes', 'boolean'],
            'badge_text' => ['nullable', 'string', 'max:40'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
            'is_available' => ['sometimes', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $menuItem->fill($validated);
        $menuItem->save();

        return response()->json([
            'message' => 'Menu berhasil diperbarui.',
            'menu_item' => $menuItem->fresh(),
        ]);
    }

    public function deleteMenuItem(Request $request, PartnerMenuItem $menuItem): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat menghapus menu.');
        }

        if (! $partners->pluck('id')->contains($menuItem->partner_id)) {
            abort(403, 'Anda tidak mengelola menu mitra tersebut.');
        }

        $menuItem->delete();

        return response()->json([
            'message' => 'Menu berhasil dipindahkan ke arsip terhapus (dapat dipulihkan).',
        ]);
    }

    public function restoreMenuItem(Request $request, string $menuItemKey): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat memulihkan menu.');
        }

        $menuItem = PartnerMenuItem::withTrashed()->where('id', (int) $menuItemKey)->firstOrFail();
        if (! $partners->pluck('id')->contains($menuItem->partner_id)) {
            abort(403, 'Anda tidak mengelola menu mitra tersebut.');
        }

        if ($menuItem->trashed()) {
            $menuItem->restore();
        }

        return response()->json([
            'message' => 'Menu berhasil dipulihkan.',
            'menu_item' => $menuItem->fresh(),
        ]);
    }

    public function trash(Request $request): JsonResponse
    {
        [, $scopedPartnerIds] = $this->resolveScopedFilters($request);

        $offers = Offer::onlyTrashed()
            ->with(['category:id,slug,name,accent_color', 'partner:id,name'])
            ->whereIn('partner_id', $scopedPartnerIds)
            ->orderByDesc('deleted_at')
            ->get();

        $branches = PartnerBranch::onlyTrashed()
            ->with('partner:id,name')
            ->whereIn('partner_id', $scopedPartnerIds)
            ->orderByDesc('deleted_at')
            ->get();

        $menuItems = PartnerMenuItem::onlyTrashed()
            ->with('partner:id,name')
            ->whereIn('partner_id', $scopedPartnerIds)
            ->orderByDesc('deleted_at')
            ->get();

        return response()->json([
            'offers' => $offers,
            'branches' => $branches,
            'menu_items' => $menuItems,
        ]);
    }

    public function destroyOffer(Request $request, Offer $offer): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat menghapus penawaran.');
        }
        if (! $partners->pluck('id')->contains($offer->partner_id)) {
            abort(403, 'Anda tidak mengelola penawaran mitra tersebut.');
        }

        $oldStatus = $offer->status;
        $offer->delete();

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'partner_soft_deleted_offer',
            $oldStatus,
            'trashed',
            "Mitra mengarsipkan (soft delete) penawaran: {$offer->title}"
        );

        return response()->json([
            'message' => 'Penawaran dipindahkan ke arsip terhapus dan dapat dipulihkan.',
        ]);
    }

    public function restoreOffer(Request $request, string $offerKey): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat memulihkan penawaran.');
        }

        $offer = Offer::withTrashed()
            ->where(Str::isUuid($offerKey) ? 'uid' : 'id', $offerKey)
            ->firstOrFail();

        if (! $partners->pluck('id')->contains($offer->partner_id)) {
            abort(403, 'Anda tidak mengelola penawaran mitra tersebut.');
        }

        if ($offer->trashed()) {
            $offer->restore();
        }

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'partner_restored_offer',
            'trashed',
            $offer->status,
            "Mitra memulihkan penawaran: {$offer->title}"
        );

        return response()->json([
            'message' => 'Penawaran berhasil dipulihkan.',
            'offer' => $offer->fresh(['category', 'partner', 'branches']),
        ]);
    }

    public function destroyBranch(Request $request, PartnerBranch $branch): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat menghapus cabang.');
        }
        if (! $partners->pluck('id')->contains($branch->partner_id)) {
            abort(403, 'Anda tidak mengelola cabang mitra tersebut.');
        }

        $remainingCount = PartnerBranch::where('partner_id', $branch->partner_id)
            ->where('id', '!=', $branch->id)
            ->count();

        if ($remainingCount === 0) {
            throw ValidationException::withMessages([
                'branch' => ['Minimal 1 cabang utama harus tetap aktif untuk profil mitra.'],
            ]);
        }

        $branch->delete();

        return response()->json([
            'message' => 'Cabang dipindahkan ke arsip terhapus dan dapat dipulihkan.',
        ]);
    }

    public function restoreBranch(Request $request, string $branchKey): JsonResponse
    {
        [$partners, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat memulihkan cabang.');
        }

        $branch = PartnerBranch::withTrashed()
            ->where(Str::isUuid($branchKey) ? 'uid' : 'id', $branchKey)
            ->firstOrFail();

        if (! $partners->pluck('id')->contains($branch->partner_id)) {
            abort(403, 'Anda tidak mengelola cabang mitra tersebut.');
        }

        if ($branch->trashed()) {
            $branch->restore();
        }

        return response()->json([
            'message' => 'Cabang berhasil dipulihkan.',
            'branch' => $branch->fresh(),
        ]);
    }

    public function uploadMenuItemPhoto(Request $request): JsonResponse
    {
        [, , $staff] = $this->resolveScope($request->user());
        if ($request->user()->role === 'partner_staff' && ! $staff?->can_manage_offers) {
            abort(403, 'Hanya pemilik atau admin mitra yang dapat mengunggah foto menu.');
        }

        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $publicUrl = SafeUpload::storeImage(
            $request,
            $request->file('photo'),
            'menu-items',
            'menu-' . $request->user()->id,
            'photo',
            5120 * 1024,
            1280,
            1280,
            88
        );

        return response()->json([
            'message' => 'Foto menu berhasil diunggah.',
            'url' => $publicUrl,
        ], 201);
    }

    private function resolveScope(User $user): array
    {
        if ($user->role === 'admin') {
            return [Partner::all(), null, null];
        }

        if ($user->role === 'partner_owner') {
            $partners = Partner::where('owner_id', $user->id)->get();
            if ($partners->isEmpty()) {
                abort(403, 'Akun mitra belum memiliki profil usaha terdaftar.');
            }

            return [$partners, null, null];
        }

        if ($user->role === 'partner_staff') {
            $staff = PartnerStaff::where('user_id', $user->id)->where('is_active', true)->first();
            if (! $staff) {
                abort(403, 'Akun petugas tidak aktif pada mitra manapun.');
            }
            $partners = Partner::where('id', $staff->partner_id)->get();

            return [$partners, $staff->branch_id, $staff];
        }

        abort(403, 'Akses ditolak. Halaman ini khusus akun GRATOZ Business.');
    }

    private function resolveScopedFilters(Request $request): array
    {
        [$partners, $staffBranchId, $staff] = $this->resolveScope($request->user());
        $requestedPartnerId = $request->query('partner_id');

        if ($requestedPartnerId === 'default' && $partners->isNotEmpty()) {
            $scopedPartnerIds = [$partners->first()->id];
        } elseif ($requestedPartnerId && $requestedPartnerId !== 'all') {
            $pid = (int) $requestedPartnerId;
            if (! $partners->pluck('id')->contains($pid)) {
                abort(403, 'Anda tidak mengelola mitra usaha tersebut.');
            }
            $scopedPartnerIds = [$pid];
        } else {
            $scopedPartnerIds = $partners->pluck('id')->all();
        }

        $effectiveBranchId = $staffBranchId;
        if (! $effectiveBranchId) {
            $requestedBranchId = $request->query('branch_id');
            if ($requestedBranchId && $requestedBranchId !== 'all') {
                $bid = (int) $requestedBranchId;
                $belongs = PartnerBranch::whereIn('partner_id', $scopedPartnerIds)
                    ->where('id', $bid)
                    ->exists();
                if ($belongs) {
                    $effectiveBranchId = $bid;
                }
            }
        }

        return [$partners, $scopedPartnerIds, $effectiveBranchId, $staff];
    }

    private function formatPartnerVoucher(Voucher $v): array
    {
        // Privacy minimization: expose only display name and customer segment, never raw PII like email/phone/KTP
        return [
            'id' => $v->id,
            'voucher_code' => $v->voucher_code,
            'status' => $v->status,
            'customer_segment' => $v->customer_segment,
            'member_name' => $v->user?->name ?? 'Member GRATOZ',
            'offer_id' => $v->offer_id,
            'offer_title' => $v->offer?->title,
            'offer_image_url' => $v->offer?->image_url,
            'benefit_label' => $v->offer?->benefit_label,
            'category_slug' => $v->offer?->category?->slug,
            'partner_name' => $v->partner?->name,
            'branch_id' => $v->branch_id,
            'branch_name' => $v->branch?->name,
            'branch_code' => $v->branch?->branch_code,
            'reservation_date' => $v->reservation_date?->toDateString(),
            'reservation_slot' => $v->reservation_slot,
            'party_size' => $v->party_size,
            'claimed_at' => $v->claimed_at,
            'expires_at' => $v->expires_at,
            'verified_at' => $v->verified_at,
            'voluntary_upsell_amount' => $v->voluntary_upsell_amount,
            'verification_note' => $v->verification_note,
        ];
    }
}
