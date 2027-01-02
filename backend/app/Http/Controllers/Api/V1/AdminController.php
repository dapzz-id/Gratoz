<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppFeedback;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\HomeBanner;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditLogger;
use App\Services\NotificationBroadcaster;
use App\Support\SafeUpload;
use App\Support\SafeUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $totalMembers = User::where('role', 'member')->count();
        $activePartners = Partner::where('status', 'active')->count();
        $pendingPartnersCount = Partner::where('status', 'pending')->count();
        $activeOffers = Offer::where('status', 'active')->count();
        $pendingReviewOffers = Offer::where('status', 'review')->count();
        $revisionOffersCount = Offer::where('status', 'revision')->count();

        $totalClaims = Voucher::count();
        $redeemedCount = Voucher::where('status', 'used')->count();
        $noShowCount = Voucher::where('status', 'no_show')->count();
        $flaggedVouchersCount = Voucher::where('is_flagged', true)->count();
        $redemptionRate = $totalClaims > 0 ? round(($redeemedCount / $totalClaims) * 100, 1) : 0;

        $thirtyDaysAgo = now()->subDays(29)->startOfDay();
        $membersBefore30d = User::where('role', 'member')->where('created_at', '<', $thirtyDaysAgo)->count();
        $memberGrowthPct = $membersBefore30d > 0
            ? (int) round((($totalMembers - $membersBefore30d) / $membersBefore30d) * 100)
            : ($totalMembers > 0 ? 100 : 0);

        $todayNewPartners = Partner::whereDate('created_at', today())->count();
        $todayRedeemedCount = Voucher::where('status', 'used')
            ->where(function ($q) {
                $q->whereDate('verified_at', today())
                    ->orWhere(fn ($sub) => $sub->whereNull('verified_at')->whereDate('updated_at', today()));
            })
            ->count();

        $foodClaims = Voucher::whereHas('offer.category', fn ($q) => $q->where('slug', 'food'))->count();
        $funClaims = Voucher::whereHas('offer.category', fn ($q) => $q->where('slug', 'fun'))->count();
        $newSegmentClaims = Voucher::where('customer_segment', 'new_customer')->count();
        $returningSegmentClaims = Voucher::where('customer_segment', 'returning_customer')->count();
        $voluntaryUpsellTotal = (int) Voucher::where('status', 'used')->sum('voluntary_upsell_amount');
        $openTicketsCount = SupportTicket::where('status', 'open')->count();
        $newFeedbacksCount = AppFeedback::where('status', 'new')->count();

        // 30-day daily voucher trend (grouped in PHP for SQLite/MySQL portability)
        $trendBuckets = [];
        $monthShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        for ($i = 29; $i >= 0; $i--) {
            $day = now()->subDays($i)->startOfDay();
            $key = $day->toDateString();
            $trendBuckets[$key] = [
                'date' => $key,
                'label' => $day->day . ' ' . $monthShort[$day->month],
                'claimed' => 0,
                'used' => 0,
            ];
        }

        $recentVouchers = Voucher::where(function ($q) use ($thirtyDaysAgo) {
            $q->where('claimed_at', '>=', $thirtyDaysAgo)
                ->orWhere(fn ($sub) => $sub->where('status', 'used')->where('verified_at', '>=', $thirtyDaysAgo));
        })->get(['status', 'claimed_at', 'verified_at', 'updated_at']);

        foreach ($recentVouchers as $v) {
            if ($v->claimed_at) {
                $claimKey = Carbon::parse($v->claimed_at)->toDateString();
                if (isset($trendBuckets[$claimKey])) {
                    $trendBuckets[$claimKey]['claimed']++;
                }
            }
            if ($v->status === 'used') {
                $usedAt = $v->verified_at ?: $v->updated_at;
                if ($usedAt) {
                    $usedKey = Carbon::parse($usedAt)->toDateString();
                    if (isset($trendBuckets[$usedKey])) {
                        $trendBuckets[$usedKey]['used']++;
                    }
                }
            }
        }

        // Active partners count per category in dashboard display order
        $displayOrder = ['daily', 'food', 'fun', 'care', 'travel', 'services', 'learn-events'];
        $categories = Category::all()->sortBy(function (Category $c) use ($displayOrder) {
            $idx = array_search($c->slug, $displayOrder, true);
            return $idx === false ? 99 : $idx;
        })->values();

        $activePartnerRows = Partner::where('status', 'active')
            ->with(['offers' => fn ($q) => $q->select('id', 'partner_id', 'category_id')])
            ->get(['id', 'category_focus']);

        $categoryPartnerCounts = $categories->map(function (Category $cat) use ($activePartnerRows) {
            $count = $activePartnerRows->filter(function (Partner $p) use ($cat) {
                if ($p->category_focus === $cat->slug) {
                    return true;
                }
                if ($p->category_focus === 'both' && in_array($cat->slug, ['food', 'fun'], true)) {
                    return true;
                }
                return $p->offers->contains('category_id', $cat->id);
            })->count();

            return [
                'id' => $cat->id,
                'slug' => $cat->slug,
                'name' => $cat->name,
                'status' => $cat->status,
                'partners_count' => $count,
            ];
        })->values();

        $operationalStatus = [
            ['key' => 'system', 'label' => 'Sistem & Layanan', 'status' => 'Normal'],
            ['key' => 'voucher', 'label' => 'Layanan Voucher', 'status' => $totalClaims >= 0 ? 'Aktif' : 'Pantau'],
            ['key' => 'partnership', 'label' => 'Kemitraan', 'status' => $activePartners > 0 ? 'Aktif' : 'Siaga'],
            ['key' => 'sync', 'label' => 'Sinkronisasi Data', 'status' => 'Normal'],
        ];

        return response()->json([
            'kpi' => [
                'total_members' => $totalMembers,
                'active_partners' => $activePartners,
                'pending_partners_count' => $pendingPartnersCount,
                'active_offers' => $activeOffers,
                'pending_review_offers' => $pendingReviewOffers,
                'revision_offers_count' => $revisionOffersCount,
                'total_claims' => $totalClaims,
                'redeemed_count' => $redeemedCount,
                'redemption_rate' => $redemptionRate,
                'no_show_count' => $noShowCount,
                'flagged_vouchers_count' => $flaggedVouchersCount,
                'food_claims' => $foodClaims,
                'fun_claims' => $funClaims,
                'new_segment_claims' => $newSegmentClaims,
                'returning_segment_claims' => $returningSegmentClaims,
                'voluntary_upsell_total' => $voluntaryUpsellTotal,
                'open_tickets_count' => $openTicketsCount,
                'new_feedbacks_count' => $newFeedbacksCount,
                'member_growth_pct' => $memberGrowthPct,
                'today_new_partners' => $todayNewPartners,
                'today_redeemed_count' => $todayRedeemedCount,
            ],
            'daily_voucher_trend' => array_values($trendBuckets),
            'category_partner_counts' => $categoryPartnerCounts,
            'operational_status' => $operationalStatus,
        ]);
    }

    public function offers(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = Offer::with([
            'category:id,slug,name,accent_color,status',
            'partner:id,name,slug,owner_id,category_focus,business_type,cover_url,logo_url,phone',
            'partner.owner:id,name,email,phone',
            'branches:id,name,city,district,address,operating_hours',
        ]);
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
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'partner_id' => ['required', 'exists:partners,id'],
            'category_id' => ['required', 'exists:categories,id'],
            'title' => ['required', 'string', 'max:160'],
            'benefit_label' => ['required', 'string', 'max:120'],
            'subcategory' => ['nullable', 'string', 'max:80'],
            'quota_total' => ['required', 'integer', 'min:1', 'max:100000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:review,active,revision'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
        ]);

        $partner = Partner::with('branches')->findOrFail($validated['partner_id']);
        $category = Category::findOrFail($validated['category_id']);

        $slugBase = Str::slug($validated['title']) ?: 'program';
        $slug = $slugBase;
        $counter = 1;
        while (Offer::where('slug', $slug)->exists()) {
            $counter++;
            $slug = "{$slugBase}-{$counter}";
        }

        $fallbackImg = $category->slug === 'fun' ? '/images/karaoke-fun.jpg' : '/images/ayam-geprek.jpg';
        $quotaTotal = (int) $validated['quota_total'];

        $offer = Offer::create([
            'partner_id' => $partner->id,
            'category_id' => $category->id,
            'subcategory' => ! empty($validated['subcategory']) ? trim($validated['subcategory']) : $category->name,
            'title' => trim($validated['title']),
            'slug' => $slug,
            'benefit_type' => 'free_product',
            'benefit_label' => trim($validated['benefit_label']),
            'badge_text' => 'GRATIS',
            'requires_purchase' => false,
            'admin_fee_amount' => 0,
            'original_price' => 0,
            'min_purchase_label' => 'Tanpa syarat pembelian',
            'description' => ! empty($validated['description']) ? trim($validated['description']) : 'Program manfaat gratis yang ditambahkan dari Konsol Admin Operasional.',
            'terms' => ['Berlaku sesuai kuota harian/periode yang tertera.', 'Tunjukkan kode voucher aktif di lokasi mitra.'],
            'image_url' => ! empty($validated['image_url']) ? trim($validated['image_url']) : ($partner->cover_url ?: $fallbackImg),
            'quota_total' => $quotaTotal,
            'quota_remaining' => $quotaTotal,
            'quota_new_customer' => (int) ceil($quotaTotal * 0.7),
            'quota_returning_customer' => (int) floor($quotaTotal * 0.3),
            'claimed_new_count' => 0,
            'claimed_returning_count' => 0,
            'target_audience' => 'all',
            'claim_limit_per_member' => 1,
            'claim_limit_per_partner_period' => 1,
            'reservation_mode' => $category->slug === 'fun' ? 'auto' : 'none',
            'starts_at' => ! empty($validated['starts_at']) ? Carbon::parse($validated['starts_at'])->startOfDay() : now(),
            'ends_at' => ! empty($validated['ends_at']) ? Carbon::parse($validated['ends_at'])->endOfDay() : now()->addDays(30)->endOfDay(),
            'status' => $validated['status'] ?? 'review',
            'is_featured' => false,
        ]);

        if ($partner->branches->isNotEmpty()) {
            $offer->branches()->sync($partner->branches->pluck('id')->all());
        }

        if ($offer->status === 'active') {
            NotificationBroadcaster::notifyNewFreeOffer($offer);
        }

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'admin_offer_created',
            null,
            $offer->status,
            'Program baru ditambahkan manual dari Konsol Admin Operasional'
        );

        return response()->json([
            'message' => 'Program baru berhasil ditambahkan.',
            'offer' => $offer->fresh(['category:id,slug,name,accent_color', 'partner:id,name,owner_id,category_focus', 'branches:id,name,city,district']),
        ], 201);
    }

    public function moderateOffer(Request $request, Offer $offer): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'action' => ['required', 'in:approve_publish,request_revision,pause,close'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $statusMap = [
            'approve_publish' => 'active',
            'request_revision' => 'revision',
            'pause' => 'paused',
            'close' => 'closed',
        ];

        $oldStatus = $offer->status;
        $newStatus = $statusMap[$validated['action']];

        $offer->update([
            'status' => $newStatus,
            'review_note' => $validated['reason'] ?? null,
        ]);

        if ($offer->partner?->owner_id) {
            AppNotification::create([
                'user_id' => $offer->partner->owner_id,
                'type' => 'system',
                'title' => $newStatus === 'active'
                    ? "Penawaran '{$offer->title}' disetujui & aktif"
                    : "Pembaruan moderasi '{$offer->title}'",
                'body' => $validated['reason'] ?: "Status penawaran berubah menjadi {$newStatus}.",
                'data' => ['offer_id' => $offer->id],
            ]);
        }

        if ($newStatus === 'active' && $oldStatus !== 'active') {
            NotificationBroadcaster::notifyNewFreeOffer($offer);
        }

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'admin_' . $validated['action'],
            $oldStatus,
            $newStatus,
            $validated['reason'] ?? 'Moderasi oleh Admin GRATOZ'
        );

        return response()->json([
            'message' => 'Keputusan moderasi berhasil disimpan.',
            'offer' => $offer->fresh([
                'category:id,slug,name,accent_color,status',
                'partner:id,slug,owner_id,business_type,cover_url,logo_url,phone',
                'partner.owner:id,name,email,phone',
                'branches:id,name,city,district,address,operating_hours',
            ]),
        ]);
    }

    public function partners(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $partners = Partner::with(['owner:id,name,email,phone', 'branches'])
            ->withCount(['offers', 'vouchers'])
            ->latest('id')
            ->get();

        $suspendedIds = $partners->where('status', 'suspended')->pluck('id')->all();
        $rejectionReasons = [];
        if (! empty($suspendedIds)) {
            $logs = AuditLog::where('entity_type', 'partner')
                ->whereIn('entity_id', $suspendedIds)
                ->where('to_status', 'suspended')
                ->orderByDesc('id')
                ->get(['entity_id', 'reason']);

            foreach ($logs as $log) {
                if (! isset($rejectionReasons[$log->entity_id]) && ! empty($log->reason)) {
                    $rejectionReasons[$log->entity_id] = $log->reason;
                }
            }
        }

        $serialized = $partners->map(function (Partner $p) use ($rejectionReasons) {
            $row = $p->toArray();
            $row['rejection_reason'] = $p->status === 'suspended' ? ($rejectionReasons[$p->id] ?? null) : null;

            return $row;
        });

        return response()->json(['partners' => $serialized]);
    }

    public function storePartner(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'category_focus' => ['required', 'in:food,fun,both'],
            'business_type' => ['required', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'address' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:pending,active,suspended'],
        ]);

        $slugBase = Str::slug($validated['name']) ?: 'mitra';
        $slug = $slugBase;
        $counter = 1;
        while (Partner::where('slug', $slug)->exists()) {
            $counter++;
            $slug = "{$slugBase}-{$counter}";
        }

        $partner = Partner::create([
            'owner_id' => $request->user()->id,
            'name' => trim($validated['name']),
            'slug' => $slug,
            'category_focus' => $validated['category_focus'],
            'business_type' => trim($validated['business_type']),
            'description' => ! empty($validated['description']) ? trim($validated['description']) : null,
            'phone' => ! empty($validated['phone']) ? trim($validated['phone']) : null,
            'rating' => 5.0,
            'review_count' => 0,
            'status' => $validated['status'] ?? 'pending',
        ]);

        $branchCode = 'GRZ-' . strtoupper(Str::substr(preg_replace('/[^A-Za-z]/', '', $validated['city']) ?: 'ID', 0, 3)) . '-' . str_pad((string) $partner->id, 3, '0', STR_PAD_LEFT);
        PartnerBranch::create([
            'partner_id' => $partner->id,
            'name' => "{$partner->name} – {$validated['city']}",
            'branch_code' => $branchCode,
            'address' => ! empty($validated['address']) ? trim($validated['address']) : "Area {$validated['city']}",
            'city' => trim($validated['city']),
            'district' => ! empty($validated['district']) ? trim($validated['district']) : null,
            'distance_km' => 1.5,
            'operating_hours' => '09:00 - 21:00',
            'phone' => $partner->phone,
            'is_active' => true,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'partner',
            $partner->id,
            'admin_partner_created',
            null,
            $partner->status,
            'Pengajuan mitra baru ditambahkan dari Konsol Admin Operasional'
        );

        return response()->json([
            'message' => 'Pengajuan mitra baru berhasil ditambahkan.',
            'partner' => $partner->load(['owner:id,name,email,phone', 'branches'])->loadCount(['offers', 'vouchers']),
        ], 201);
    }

    public function updatePartnerStatus(Request $request, Partner $partner): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:active,pending,suspended'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $old = $partner->status;
        $partner->update(['status' => $validated['status']]);

        AuditLogger::log(
            $request->user()->id,
            'partner',
            $partner->id,
            'admin_partner_status_updated',
            $old,
            $validated['status'],
            $validated['reason'] ?? null
        );

        return response()->json(['message' => 'Status mitra diperbarui.', 'partner' => $partner]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = AuditLog::with('actor:id,name,email,role')->latest('id');

        if ($entityType = trim((string) $request->query('entity_type', ''))) {
            if ($entityType !== 'all') {
                $query->where('entity_type', $entityType);
            }
        }

        if ($action = trim((string) $request->query('action', ''))) {
            $query->whereRaw('LOWER(action) LIKE ?', ['%'.mb_strtolower($action).'%']);
        }

        if ($actorId = (int) $request->query('actor_id', 0)) {
            $query->where('actor_user_id', $actorId);
        }

        if ($dateFrom = trim((string) $request->query('date_from', ''))) {
            $query->where('created_at', '>=', Carbon::parse($dateFrom)->startOfDay());
        }

        if ($dateTo = trim((string) $request->query('date_to', ''))) {
            $query->where('created_at', '<=', Carbon::parse($dateTo)->endOfDay());
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $like = '%'.mb_strtolower($q).'%';
            $query->where(function ($sub) use ($like) {
                $sub->whereRaw('LOWER(action) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(entity_type) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(note, \'\')) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(old_value, \'\')) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(new_value, \'\')) LIKE ?', [$like]);
            });
        }

        $limit = min(500, max(20, (int) $request->query('limit', 200)));
        $logs = $query->limit($limit)->get();

        return response()->json([
            'audit_logs' => $logs,
            'summary' => [
                'total' => AuditLog::count(),
                'security' => AuditLog::where('entity_type', 'security')->count(),
                'user_moderation' => AuditLog::where('entity_type', 'user')->count(),
                'feature_flags' => AuditLog::where('entity_type', 'feature_flag')->count(),
                'finance' => AuditLog::whereIn('entity_type', ['wallet', 'wallet_topup'])->count(),
            ],
        ]);
    }

    public function tickets(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $tickets = SupportTicket::with([
            'user:id,name,role,avatar_url',
            'partner:id,name,cover_url',
            'voucher:id,voucher_code',
        ])
            ->latest('id')
            ->get();

        return response()->json(['tickets' => $tickets]);
    }

    public function storeTicket(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'category' => ['required', 'string', 'max:50'],
            'subject' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:1500'],
            'status' => ['nullable', 'in:open,in_progress,resolved'],
        ]);

        $ticket = SupportTicket::create([
            'user_id' => $validated['user_id'] ?? $request->user()->id,
            'partner_id' => $validated['partner_id'] ?? null,
            'category' => trim($validated['category']),
            'subject' => trim($validated['subject']),
            'message' => trim($validated['message']),
            'status' => $validated['status'] ?? 'open',
        ]);

        return response()->json([
            'message' => 'Tiket keluhan berhasil dibuat.',
            'ticket' => $ticket->load([
                'user:id,name,role,avatar_url',
                'partner:id,name,cover_url',
                'voucher:id,voucher_code',
            ]),
        ], 201);
    }

    public function resolveTicket(Request $request, SupportTicket $ticket): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:open,in_progress,resolved'],
            'response_note' => ['nullable', 'string', 'max:500'],
        ]);

        $ticket->update($validated);

        AppNotification::create([
            'user_id' => $ticket->user_id,
            'type' => 'system',
            'title' => 'Tanggapan Pusat Bantuan GRATOZ',
            'body' => $validated['response_note'] ?: "Tiket '{$ticket->subject}' diperbarui menjadi {$validated['status']}.",
            'data' => ['ticket_id' => $ticket->id],
        ]);

        return response()->json(['message' => 'Tiket bantuan diperbarui.', 'ticket' => $ticket]);
    }

    public function categories(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $categories = Category::withCount([
            'offers',
            'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
        ])->orderBy('sort_order')->get();

        return response()->json(['categories' => $categories]);
    }

    public function updateCategoryStatus(Request $request, Category $category): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:active,coming_soon'],
            'activation_note' => ['nullable', 'string', 'max:255'],
        ]);

        $oldStatus = $category->status;
        $category->update([
            'status' => $validated['status'],
            'activation_note' => $validated['activation_note'] ?? $category->activation_note,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'category',
            $category->id,
            'category_activation_changed',
            $oldStatus,
            $validated['status'],
            $validated['activation_note'] ?? "Pengaturan status kategori {$category->name} dari Admin Center"
        );

        return response()->json([
            'message' => $validated['status'] === 'active'
                ? "Kategori {$category->name} sekarang AKTIF di aplikasi GRATOZ."
                : "Kategori {$category->name} diubah ke status Segera Hadir.",
            'category' => $category->fresh(),
        ]);
    }

    public function members(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = User::where('role', 'member')
            ->withCount([
                'vouchers',
                'vouchers as redeemed_vouchers_count' => fn ($q) => $q->where('status', 'used'),
                'vouchers as no_show_count' => fn ($q) => $q->where('status', 'no_show'),
            ]);

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('account_status', $status);
            }
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $escapedQ = SafeUrl::escapeLike($q);
            $query->where(function ($sub) use ($escapedQ) {
                $sub->where('name', 'like', "%{$escapedQ}%")
                    ->orWhere('email', 'like', "%{$escapedQ}%")
                    ->orWhere('phone', 'like', "%{$escapedQ}%")
                    ->orWhere('member_number', 'like', "%{$escapedQ}%")
                    ->orWhere('city', 'like', "%{$escapedQ}%");
            });
        }

        return response()->json([
            'members' => $query->latest('id')->get()->map(function (User $u) {
                if (! $u->member_number) {
                    $u->forceFill([
                        'member_number' => 'GRZ-M-' . str_pad((string) $u->id, 5, '0', STR_PAD_LEFT),
                    ])->saveQuietly();
                }

                return [
                    'id' => $u->id,
                    'member_number' => $u->member_number,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'city' => $u->city,
                    'avatar_url' => $u->avatar_url,
                    'is_verified' => (bool) $u->is_verified,
                    'account_status' => $u->account_status ?? 'active',
                    'risk_note' => $u->risk_note,
                    'vouchers_count' => (int) $u->vouchers_count,
                    'redeemed_vouchers_count' => (int) $u->redeemed_vouchers_count,
                    'no_show_count' => (int) $u->no_show_count,
                    'created_at' => $u->created_at,
                ];
            }),
        ]);
    }

    public function storeMember(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30', 'unique:users,phone'],
            'email' => ['nullable', 'email', 'max:150', 'unique:users,email'],
            'city' => ['required', 'string', 'max:80'],
            'is_verified' => ['nullable', 'boolean'],
        ]);

        $member = User::create([
            'name' => trim($validated['name']),
            'phone' => trim($validated['phone']),
            'email' => ! empty($validated['email']) ? trim($validated['email']) : null,
            'city' => trim($validated['city']),
            'role' => 'member',
            'password' => \Illuminate\Support\Facades\Hash::make(Str::random(20)),
            'is_verified' => $request->boolean('is_verified', true),
            'account_status' => 'active',
            'privacy_consent_at' => now(),
        ]);

        $member->forceFill([
            'member_number' => 'GRZ-M-' . str_pad((string) $member->id, 5, '0', STR_PAD_LEFT),
        ])->saveQuietly();

        AuditLogger::log(
            $request->user()->id,
            'user',
            $member->id,
            'admin_member_created',
            null,
            'active',
            'Akun member ditambahkan manual oleh Admin Operasional'
        );

        return response()->json([
            'message' => 'Akun member baru berhasil ditambahkan.',
            'member' => $member,
        ], 201);
    }

    public function notifyMember(Request $request, User $user): JsonResponse
    {
        $this->ensureAdmin($request->user());

        if ($user->role !== 'member') {
            abort(422, 'Hanya akun member yang dapat menerima notifikasi melalui modul ini.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:500'],
        ]);

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'system',
            'title' => trim($validated['title']),
            'body' => trim($validated['body']),
            'data' => ['source' => 'admin_operasional'],
        ]);

        return response()->json([
            'message' => "Notifikasi berhasil dikirim ke {$user->name}.",
        ]);
    }

    public function updateMemberStatus(Request $request, User $user): JsonResponse
    {
        $this->ensureAdmin($request->user());

        if ($user->role !== 'member') {
            abort(422, 'Hanya akun member yang dapat dikelola melalui modul ini.');
        }

        $validated = $request->validate([
            'account_status' => ['required', 'in:active,restricted,suspended'],
            'risk_note' => ['nullable', 'string', 'max:255'],
        ]);

        $oldStatus = $user->account_status ?? 'active';
        $user->update([
            'account_status' => $validated['account_status'],
            'risk_note' => $validated['risk_note'] ?? null,
        ]);

        if ($validated['account_status'] === 'suspended') {
            $user->tokens()->delete();
        }

        AuditLogger::log(
            $request->user()->id,
            'user',
            $user->id,
            'member_status_updated',
            $oldStatus,
            $validated['account_status'],
            $validated['risk_note'] ?? 'Moderasi kepatuhan member GRATOZ'
        );

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'system',
            'title' => 'Pembaruan Status Akun GRATOZ',
            'body' => match ($validated['account_status']) {
                'suspended' => 'Akun Anda ditangguhkan sementara oleh Admin GRATOZ.',
                'restricted' => 'Klaim voucher dibatasi sementara: ' . ($validated['risk_note'] ?: 'Mohon perhatikan kebijakan reservasi.'),
                default => 'Status akun member Anda kembali aktif normal.',
            },
            'data' => ['account_status' => $validated['account_status']],
        ]);

        return response()->json([
            'message' => 'Status member diperbarui.',
            'member' => $user->fresh(),
        ]);
    }

    public function broadcastAppUpdate(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'version' => ['required', 'string', 'max:32'],
            'title' => ['required', 'string', 'max:160'],
            'summary' => ['required', 'string', 'max:500'],
            'highlights' => ['required', 'array', 'min:1', 'max:10'],
            'highlights.*' => ['required', 'string', 'max:240'],
            'action_label' => ['nullable', 'string', 'max:60'],
            'action_path' => ['nullable', 'string', 'max:160'],
            'members_only' => ['nullable', 'boolean'],
        ]);

        $sent = NotificationBroadcaster::notifyAppUpdate(
            trim($validated['version']),
            trim($validated['title']),
            trim($validated['summary']),
            $validated['highlights'],
            $validated['action_label'] ?? null,
            $validated['action_path'] ?? null,
            ! ($validated['members_only'] ?? false)
        );

        AuditLogger::log(
            $request->user()->id,
            'system',
            0,
            'app_update_broadcast',
            null,
            $validated['version'],
            "Broadcast update aplikasi {$validated['version']} ke {$sent} pengguna"
        );

        return response()->json([
            'message' => "Notifikasi update {$validated['version']} dikirim ke {$sent} pengguna.",
            'sent_count' => $sent,
        ], 201);
    }

    public function vouchersMonitoring(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        Voucher::expireOverdue();

        $query = Voucher::with([
            'offer:id,title,benefit_label,image_url,category_id',
            'offer.category:id,slug,name',
            'partner:id,name',
            'branch:id,name',
            'user:id,name,member_number',
        ]);

        if ($filter = $request->query('filter')) {
            if ($filter === 'flagged') {
                $query->where('is_flagged', true);
            } elseif ($filter !== 'all') {
                $query->where('status', $filter);
            }
        }

        return response()->json([
            'vouchers' => $query->latest('id')->limit(200)->get(),
        ]);
    }

    public function flagVoucher(Request $request, Voucher $voucher): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'is_flagged' => ['required', 'boolean'],
            'flag_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $voucher->update([
            'is_flagged' => $validated['is_flagged'],
            'flag_reason' => $validated['is_flagged'] ? ($validated['flag_reason'] ?: 'Ditandai untuk audit kewajaran klaim') : null,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'voucher',
            $voucher->id,
            $validated['is_flagged'] ? 'voucher_flagged' : 'voucher_unflagged',
            null,
            $validated['is_flagged'] ? 'flagged' : 'normal',
            $validated['flag_reason'] ?? null
        );

        return response()->json([
            'message' => $validated['is_flagged'] ? 'Voucher ditandai untuk peninjauan.' : 'Tanda audit voucher dilepas.',
            'voucher' => $voucher->fresh(['offer:id,title', 'partner:id,name', 'user:id,name']),
        ]);
    }

    public function permissionsMatrix(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $roleCounts = User::whereNull('deleted_at')
            ->where('account_status', '!=', 'deleted')
            ->selectRaw('role, count(*) as total')
            ->groupBy('role')
            ->pluck('total', 'role');

        $internalRoles = ['superadmin', 'admin', 'marketing', 'management'];
        $internalUsers = User::whereNull('deleted_at')
            ->where('account_status', '!=', 'deleted')
            ->whereIn('role', $internalRoles)
            ->orderByRaw("CASE role WHEN 'superadmin' THEN 0 WHEN 'admin' THEN 1 WHEN 'management' THEN 2 WHEN 'marketing' THEN 3 ELSE 4 END")
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'role', 'city', 'avatar_url', 'account_status', 'suspended_until', 'is_verified', 'created_at']);

        $pendingInternalCount = $internalUsers->filter(
            fn (User $u) => ! $u->is_verified || ($u->account_status ?? 'active') === 'restricted'
        )->count();
        $suspendedInternalCount = $internalUsers->filter(
            fn (User $u) => in_array($u->account_status ?? 'active', ['suspended', 'banned'], true)
        )->count();

        $matrix = [
            [
                'role' => 'superadmin',
                'label' => 'Super Admin',
                'scope' => 'Otoritas Tertinggi & Kontrol Sistem Penuh',
                'users_count' => (int) ($roleCounts['superadmin'] ?? 0),
                'capabilities' => [
                    'Kelola seluruh user termasuk Admin & Super Admin (Add/Edit/Suspend/Ban/Delete)',
                    'Kontrol Feature Flags (Public / Tester & Developer Only / Maintenance)',
                    'Pantau Analitik Profit, Audit Log, & System Error Log',
                ],
            ],
            [
                'role' => 'admin',
                'label' => 'Admin Operasional',
                'scope' => 'Tata Kelola Terpusat Sistem',
                'users_count' => (int) ($roleCounts['admin'] ?? 0),
                'capabilities' => ['Aktivasi kategori terpusat (FOOD/FUN/dll)', 'Moderasi penawaran, mitra & akun member', 'Monitoring voucher, pengaduan, feature flag & Audit Log'],
            ],
            [
                'role' => 'management',
                'label' => 'Executive Management',
                'scope' => 'Eksekutif & Strategi (Read-Only Data)',
                'users_count' => (int) ($roleCounts['management'] ?? 0),
                'capabilities' => ['KPI eksekutif & performa FOOD vs FUN', 'Pertumbuhan kota & dampak program', 'Catat keputusan strategis & ekspansi'],
            ],
            [
                'role' => 'marketing',
                'label' => 'Marketing & Partnership',
                'scope' => 'Akuisisi Mitra & Kampanye',
                'users_count' => (int) ($roleCounts['marketing'] ?? 0),
                'capabilities' => ['Pipeline prospek mitra FOOD & FUN', 'Relasi mitra aktif & keseimbangan kota', 'Kelola kampanye promosi lintas kategori'],
            ],
            [
                'role' => 'partner_owner',
                'label' => 'Pemilik Mitra',
                'scope' => 'Bisnis & Cabang Miliknya',
                'users_count' => (int) ($roleCounts['partner_owner'] ?? 0),
                'capabilities' => ['Buat penawaran & simpan draft', 'Kelola kuota, cabang & petugas kasir', 'Verifikasi QR & analitik klaim mitra'],
            ],
            [
                'role' => 'partner_staff',
                'label' => 'Petugas / Kasir Gerai',
                'scope' => 'Cabang Tempat Bertugas',
                'users_count' => (int) ($roleCounts['partner_staff'] ?? 0),
                'capabilities' => ['Scan QR & konfirmasi tebus voucher', 'Approve/Reject/No-Show reservasi FUN', 'Catat bukti serah terima & upsell sukarela'],
            ],
            [
                'role' => 'member',
                'label' => 'End User / Member',
                'scope' => 'Konsumsi Manfaat & Voucher',
                'users_count' => (int) ($roleCounts['member'] ?? 0),
                'capabilities' => ['Jelajah penawaran FOOD & FUN', 'Klaim voucher GRATIS & QR', 'Ulasan, Favorit & Tiket Bantuan'],
            ],
        ];

        $totalPermissions = collect($matrix)->sum(fn (array $r) => count($r['capabilities']));

        return response()->json([
            'matrix' => $matrix,
            'internal_users' => $internalUsers,
            'summary' => [
                'internal_users_count' => $internalUsers->count(),
                'roles_count' => count($matrix),
                'permissions_count' => $totalPermissions,
                'pending_activation_count' => $pendingInternalCount,
                'disabled_count' => $suspendedInternalCount,
            ],
        ]);
    }

    public function storeInternalUser(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());
        $allowedRoles = $request->user()->isSuperAdmin()
            ? ['superadmin', 'admin', 'marketing', 'management']
            : ['marketing', 'management'];

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'role' => ['required', \Illuminate\Validation\Rule::in($allowedRoles)],
            'city' => ['nullable', 'string', 'max:80'],
        ], [
            'role.in' => 'Hanya Super Admin GRATOZ yang dapat menetapkan peran Admin atau Super Admin.',
        ]);

        $newUser = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => ! empty($validated['phone']) ? trim($validated['phone']) : null,
            'password' => \Illuminate\Support\Facades\Hash::make($validated['password']),
            'role' => $validated['role'],
            'city' => ! empty($validated['city']) ? trim($validated['city']) : 'Bekasi',
            'is_verified' => true,
            'account_status' => 'active',
            'privacy_consent_at' => now(),
        ]);

        AuditLogger::log(
            $request->user()->id,
            'user',
            $newUser->id,
            'admin_internal_user_created',
            null,
            $newUser->role,
            "Menambahkan pengguna internal {$newUser->name} ({$newUser->role})"
        );

        return response()->json([
            'message' => 'Pengguna internal berhasil ditambahkan.',
            'user' => $newUser->only(['id', 'name', 'email', 'phone', 'role', 'city', 'account_status', 'is_verified', 'created_at']),
        ], 201);
    }

    public function feedbacks(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = AppFeedback::with([
            'user:id,name,role,email',
            'reviewer:id,name',
        ])->latest('id');

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'feedbacks' => $query->limit(200)->get(),
        ]);
    }

    public function updateFeedbackStatus(Request $request, AppFeedback $feedback): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:new,reviewed,planned,done'],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $oldStatus = $feedback->status;
        $feedback->update([
            'status' => $validated['status'],
            'admin_note' => array_key_exists('admin_note', $validated)
                ? (trim((string) $validated['admin_note']) ?: null)
                : $feedback->admin_note,
            'reviewed_by_user_id' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        if ($feedback->user_id) {
            $statusLabelMap = [
                'new' => 'Baru',
                'reviewed' => 'Sedang Ditinjau',
                'planned' => 'Masuk Roadmap Pengembangan',
                'done' => 'Selesai Diterapkan',
            ];
            AppNotification::create([
                'user_id' => $feedback->user_id,
                'type' => 'system',
                'title' => 'Pembaruan Masukan & Saran Anda',
                'body' => 'Status: ' . ($statusLabelMap[$validated['status']] ?? $validated['status'])
                    . ($feedback->admin_note ? " — {$feedback->admin_note}" : ''),
                'data' => ['feedback_id' => $feedback->id],
            ]);
        }

        AuditLogger::log(
            $request->user()->id,
            'feedback',
            $feedback->id,
            'admin_update_feedback',
            $oldStatus,
            $validated['status'],
            $feedback->admin_note ?? 'Tindak lanjut masukan pengguna'
        );

        return response()->json([
            'message' => 'Status masukan berhasil diperbarui.',
            'feedback' => $feedback->fresh(['user:id,name,role,email', 'reviewer:id,name']),
        ]);
    }

    public function banners(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $banners = HomeBanner::orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return response()->json([
            'banners' => $banners,
        ]);
    }

    public function uploadBannerImage(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $url = $this->persistBannerImage($request, $request->file('image'));

        return response()->json([
            'message' => 'Gambar banner berhasil diunggah.',
            'url' => $url,
        ], 201);
    }

    public function storeBanner(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'highlight_text' => ['nullable', 'string', 'max:100'],
            'subtitle' => ['nullable', 'string', 'max:320'],
            'badge_text' => ['nullable', 'string', 'max:40'],
            'cta_label' => ['nullable', 'string', 'max:60'],
            'link_url' => ['nullable', 'string', 'max:255', SafeUrl::rule()],
            'display_mode' => ['nullable', 'in:template,image'],
            'theme_color' => ['nullable', 'in:emerald,purple,amber,blue'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['nullable', 'boolean'],
            'show_on_mobile' => ['nullable', 'boolean'],
            'show_on_member_mobile' => ['nullable', 'boolean'],
            'show_on_desktop' => ['nullable', 'boolean'],
        ]);

        $imageUrl = $validated['image_url'] ?? null;
        if ($request->hasFile('image')) {
            $imageUrl = $this->persistBannerImage($request, $request->file('image'));
        }

        $nextOrder = isset($validated['sort_order'])
            ? (int) $validated['sort_order']
            : ((int) HomeBanner::max('sort_order')) + 1;

        $displayMode = $validated['display_mode'] ?? ($request->hasFile('image') ? 'image' : 'template');

        $banner = HomeBanner::create([
            'title' => $validated['title'],
            'highlight_text' => $validated['highlight_text'] ?? null,
            'subtitle' => $validated['subtitle'] ?? null,
            'badge_text' => $validated['badge_text'] ?? null,
            'cta_label' => $validated['cta_label'] ?? 'Lihat Penawaran',
            'link_url' => $validated['link_url'] ?? '/categories',
            'display_mode' => $displayMode,
            'template_key' => null,
            'theme_color' => $validated['theme_color'] ?? 'emerald',
            'image_url' => $imageUrl,
            'sort_order' => $nextOrder,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
            'show_on_mobile' => array_key_exists('show_on_mobile', $validated) ? (bool) $validated['show_on_mobile'] : true,
            'show_on_member_mobile' => array_key_exists('show_on_member_mobile', $validated) ? (bool) $validated['show_on_member_mobile'] : true,
            'show_on_desktop' => array_key_exists('show_on_desktop', $validated) ? (bool) $validated['show_on_desktop'] : true,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'banner',
            $banner->id,
            'admin_create_banner',
            null,
            $banner->display_mode,
            "Menambahkan banner beranda: {$banner->title}"
        );

        return response()->json([
            'message' => 'Banner beranda baru berhasil ditambahkan.',
            'banner' => $banner,
        ], 201);
    }

    public function updateBanner(Request $request, HomeBanner $banner): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:160'],
            'highlight_text' => ['nullable', 'string', 'max:100'],
            'subtitle' => ['nullable', 'string', 'max:320'],
            'badge_text' => ['nullable', 'string', 'max:40'],
            'cta_label' => ['nullable', 'string', 'max:60'],
            'link_url' => ['nullable', 'string', 'max:255', SafeUrl::rule()],
            'display_mode' => ['nullable', 'in:template,image'],
            'theme_color' => ['nullable', 'in:emerald,purple,amber,blue'],
            'image_url' => ['nullable', 'string', 'max:500', SafeUrl::rule()],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['nullable', 'boolean'],
            'show_on_mobile' => ['nullable', 'boolean'],
            'show_on_member_mobile' => ['nullable', 'boolean'],
            'show_on_desktop' => ['nullable', 'boolean'],
        ]);

        $oldImageUrl = $banner->image_url;
        $payload = collect($validated)->except(['image'])->all();

        if ($request->hasFile('image')) {
            $payload['image_url'] = $this->persistBannerImage($request, $request->file('image'));
            // If uploading a replacement image and mode wasn't explicitly locked, keep chosen mode
        }

        $banner->update($payload);

        if (
            array_key_exists('image_url', $payload)
            && $oldImageUrl
            && $oldImageUrl !== $banner->image_url
        ) {
            $this->deleteLocalBannerFile($oldImageUrl);
        }

        AuditLogger::log(
            $request->user()->id,
            'banner',
            $banner->id,
            'admin_update_banner',
            $oldImageUrl,
            $banner->image_url,
            "Memperbarui banner beranda: {$banner->title}"
        );

        return response()->json([
            'message' => 'Banner beranda berhasil diperbarui.',
            'banner' => $banner->fresh(),
        ]);
    }

    public function reorderBanners(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'order' => ['required', 'array', 'min:1'],
            'order.*' => ['integer', 'exists:home_banners,id'],
        ]);

        foreach ($validated['order'] as $index => $bannerId) {
            HomeBanner::where('id', $bannerId)->update(['sort_order' => $index + 1]);
        }

        AuditLogger::log(
            $request->user()->id,
            'banner',
            null,
            'admin_reorder_banners',
            null,
            json_encode($validated['order']),
            'Mengatur ulang urutan slide banner beranda'
        );

        return response()->json([
            'message' => 'Urutan banner berhasil disimpan.',
            'banners' => HomeBanner::orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function deleteBanner(Request $request, HomeBanner $banner): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $title = $banner->title;
        $imageUrl = $banner->image_url;
        $bannerId = $banner->id;

        $banner->delete();

        if ($imageUrl) {
            $this->deleteLocalBannerFile($imageUrl);
        }

        AuditLogger::log(
            $request->user()->id,
            'banner',
            $bannerId,
            'admin_delete_banner',
            $title,
            null,
            "Menghapus banner beranda: {$title}"
        );

        return response()->json([
            'message' => 'Banner beranda berhasil dihapus sementara (soft delete).',
        ]);
    }

    public function restoreBanner(Request $request, int|string $bannerKey): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $banner = HomeBanner::withTrashed()->findOrFail((int) $bannerKey);
        if ($banner->trashed()) {
            $banner->restore();
        }

        AuditLogger::log(
            $request->user()->id,
            'banner',
            $banner->id,
            'admin_restore_banner',
            null,
            $banner->title,
            "Memulihkan banner beranda: {$banner->title}"
        );

        return response()->json([
            'message' => 'Banner beranda berhasil dipulihkan.',
            'banner' => $banner->fresh(),
        ]);
    }

    private function persistBannerImage(Request $request, \Illuminate\Http\UploadedFile $file): string
    {
        return SafeUpload::storeImage(
            $request,
            $file,
            'banners',
            'banner-' . $request->user()->id,
            'image',
            5120 * 1024,
            1920,
            1920,
            88
        );
    }

    private function deleteLocalBannerFile(string $url): void
    {
        $isShared = HomeBanner::withTrashed()->where('image_url', $url)->exists();
        if ($isShared) {
            return;
        }
        SafeUpload::deleteIfLocal($url, 'banners');
    }

    private function ensureAdmin(User $user): void
    {
        if (! $user->isAdmin()) {
            abort(403, 'Akses ditolak. Hanya Admin atau Super Admin GRATOZ yang dapat mengakses modul ini.');
        }
    }
}
