<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\MarketingCampaign;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerProspect;
use App\Models\StrategicDecision;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OperationsController extends Controller
{
    public function marketingOverview(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['marketing', 'admin']);

        $stageCounts = PartnerProspect::select('stage', DB::raw('count(*) as total'))
            ->groupBy('stage')
            ->pluck('total', 'stage');

        $prospects = PartnerProspect::with('assignedTo:id,name')
            ->latest('id')
            ->get();

        $campaigns = MarketingCampaign::with('createdBy:id,name')
            ->latest('id')
            ->get();

        $cityCoverage = PartnerBranch::select(
            'city',
            DB::raw('count(distinct partner_id) as partners_count'),
            DB::raw('count(*) as branches_count')
        )
            ->where('is_active', true)
            ->groupBy('city')
            ->orderByDesc('branches_count')
            ->get();

        $partnerRelationFeed = Partner::with([
            'branches:id,partner_id,city,district,address,phone',
            'owner:id,name,email,phone',
            'offers' => fn ($q) => $q->where('status', 'active')
                ->select('id', 'partner_id', 'title', 'slug', 'benefit_label', 'quota_total', 'quota_remaining', 'starts_at', 'ends_at', 'image_url', 'status'),
        ])
            ->withCount([
                'offers',
                'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
                'vouchers as total_claims_count',
                'vouchers as redeemed_count' => fn ($q) => $q->where('status', 'used'),
            ])
            ->orderByDesc('total_claims_count')
            ->get(['id', 'owner_id', 'name', 'slug', 'category_focus', 'business_type', 'status', 'rating', 'review_count', 'logo_url', 'cover_url', 'phone', 'description', 'created_at']);

        $totalMembers = User::where('role', 'member')->count();
        $newMembersToday = User::where('role', 'member')->whereDate('created_at', today())->count();
        $thirtyDaysAgo = now()->subDays(30);
        $vouchers30d = Voucher::where('claimed_at', '>=', $thirtyDaysAgo);
        $redeemed30d = (clone $vouchers30d)->where('status', 'used')->count();
        $active30d = (clone $vouchers30d)->whereIn('status', ['active', 'pending'])->count();
        $expired30d = (clone $vouchers30d)->whereIn('status', ['expired', 'cancelled', 'no_show'])->count();
        $totalVouchers30d = (clone $vouchers30d)->count();
        $totalActiveOffers = Offer::where('status', 'active')->count();
        $membersBefore30d = User::where('role', 'member')->where('created_at', '<', $thirtyDaysAgo)->count();
        $memberGrowthPct = $membersBefore30d > 0
            ? round((($totalMembers - $membersBefore30d) / $membersBefore30d) * 100)
            : ($totalMembers > 0 ? 100 : 0);

        return response()->json([
            'kpi' => [
                'total_prospects' => $prospects->count(),
                'negotiating_count' => (int) ($stageCounts['negosiasi'] ?? 0) + (int) ($stageCounts['dihubungi'] ?? 0),
                'ready_to_activate' => (int) ($stageCounts['siap_aktif'] ?? 0),
                'active_partners' => Partner::where('status', 'active')->count(),
                'active_campaigns' => $campaigns->where('status', 'active')->count(),
                'covered_cities' => $cityCoverage->count(),
                'total_members' => $totalMembers,
                'new_members_today' => $newMembersToday,
                'member_growth_pct' => $memberGrowthPct,
                'total_active_offers' => $totalActiveOffers,
                'redeemed_vouchers_30d' => $redeemed30d,
                'active_vouchers_30d' => $active30d,
                'expired_vouchers_30d' => $expired30d,
                'total_vouchers_30d' => $totalVouchers30d,
            ],
            'stage_counts' => [
                'prospek' => (int) ($stageCounts['prospek'] ?? 0),
                'dihubungi' => (int) ($stageCounts['dihubungi'] ?? 0),
                'negosiasi' => (int) ($stageCounts['negosiasi'] ?? 0),
                'siap_aktif' => (int) ($stageCounts['siap_aktif'] ?? 0),
                'ditolak' => (int) ($stageCounts['ditolak'] ?? 0),
            ],
            'prospects' => $prospects,
            'campaigns' => $campaigns,
            'city_coverage' => $cityCoverage,
            'partner_relations' => $partnerRelationFeed,
        ]);
    }

    public function storeProspect(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['marketing', 'admin']);

        $validated = $request->validate([
            'business_name' => ['required', 'string', 'max:150'],
            'category_slug' => ['required', 'in:food,fun,daily,care,travel,services,learn-events'],
            'city' => ['required', 'string', 'max:80'],
            'contact_name' => ['required', 'string', 'max:120'],
            'contact_phone' => ['nullable', 'string', 'max:40'],
            'stage' => ['nullable', 'in:prospek,dihubungi,negosiasi,siap_aktif,ditolak'],
            'estimated_monthly_quota' => ['nullable', 'integer', 'min:10', 'max:50000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'next_follow_up_at' => ['nullable', 'date'],
        ]);

        $prospect = PartnerProspect::create([
            'business_name' => $validated['business_name'],
            'category_slug' => $validated['category_slug'],
            'city' => $validated['city'],
            'contact_name' => $validated['contact_name'],
            'contact_phone' => $validated['contact_phone'] ?? null,
            'stage' => $validated['stage'] ?? 'prospek',
            'estimated_monthly_quota' => $validated['estimated_monthly_quota'] ?? 150,
            'assigned_to_user_id' => $request->user()->id,
            'notes' => $validated['notes'] ?? null,
            'next_follow_up_at' => $validated['next_follow_up_at'] ?? now()->addDays(2)->toDateString(),
        ]);

        return response()->json([
            'message' => 'Prospek mitra baru ditambahkan ke pipeline Marketing.',
            'prospect' => $prospect->load('assignedTo:id,name'),
        ], 201);
    }

    public function updateProspect(Request $request, PartnerProspect $prospect): JsonResponse
    {
        $this->ensureRole($request->user(), ['marketing', 'admin']);

        $validated = $request->validate([
            'stage' => ['sometimes', 'in:prospek,dihubungi,negosiasi,siap_aktif,ditolak'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'estimated_monthly_quota' => ['sometimes', 'integer', 'min:10', 'max:50000'],
            'next_follow_up_at' => ['sometimes', 'nullable', 'date'],
        ]);

        $prospect->update($validated);

        return response()->json([
            'message' => 'Status prospek mitra diperbarui.',
            'prospect' => $prospect->fresh('assignedTo:id,name'),
        ]);
    }

    public function storeCampaign(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['marketing', 'admin']);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'category_slug' => ['required', 'in:food,fun,all'],
            'city' => ['nullable', 'string', 'max:80'],
            'channel' => ['required', 'in:app_banner,community,merchant_promo,referral'],
            'status' => ['nullable', 'in:draft,active,paused,completed'],
            'budget_note' => ['nullable', 'string', 'max:160'],
            'target_claims' => ['required', 'integer', 'min:10', 'max:100000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
        ]);

        $campaign = MarketingCampaign::create([
            ...$validated,
            'status' => $validated['status'] ?? 'active',
            'achieved_claims' => 0,
            'created_by_user_id' => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Kampanye promosi berhasil dibuat.',
            'campaign' => $campaign->load('createdBy:id,name'),
        ], 201);
    }

    public function updateCampaign(Request $request, MarketingCampaign $campaign): JsonResponse
    {
        $this->ensureRole($request->user(), ['marketing', 'admin']);

        $validated = $request->validate([
            'status' => ['required', 'in:draft,active,paused,completed'],
            'achieved_claims' => ['nullable', 'integer', 'min:0'],
        ]);

        $campaign->update($validated);

        return response()->json([
            'message' => 'Status kampanye diperbarui.',
            'campaign' => $campaign->fresh('createdBy:id,name'),
        ]);
    }

    public function managementOverview(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['management', 'admin']);

        $totalMembers = User::where('role', 'member')->count();
        $activePartners = Partner::where('status', 'active')->count();
        $activeOffers = Offer::where('status', 'active')->count();
        $totalBranches = PartnerBranch::where('is_active', true)->count();

        $totalClaims = Voucher::count();
        $redeemedCount = Voucher::where('status', 'used')->count();
        $noShowCount = Voucher::where('status', 'no_show')->count();
        $redemptionRate = $totalClaims > 0 ? round(($redeemedCount / $totalClaims) * 100, 1) : 0;
        $noShowRate = $totalClaims > 0 ? round(($noShowCount / $totalClaims) * 100, 1) : 0;

        $newSegmentCount = Voucher::where('customer_segment', 'new_customer')->count();
        $returningSegmentCount = Voucher::where('customer_segment', 'returning_customer')->count();
        $voluntaryUpsellTotal = (int) Voucher::where('status', 'used')->sum('voluntary_upsell_amount');
        $avgUpsellPerRedemption = $redeemedCount > 0 ? (int) round($voluntaryUpsellTotal / $redeemedCount) : 0;

        $categories = Category::withCount([
            'offers',
            'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
        ])->orderBy('sort_order')->get()->map(function (Category $cat) {
            $claims = Voucher::whereHas('offer', fn ($q) => $q->where('category_id', $cat->id))->count();
            $redeemed = Voucher::where('status', 'used')->whereHas('offer', fn ($q) => $q->where('category_id', $cat->id))->count();

            return [
                'id' => $cat->id,
                'slug' => $cat->slug,
                'name' => $cat->name,
                'status' => $cat->status,
                'activation_note' => $cat->activation_note,
                'offers_count' => (int) $cat->offers_count,
                'active_offers_count' => (int) $cat->active_offers_count,
                'claims_count' => $claims,
                'redeemed_count' => $redeemed,
                'redemption_rate' => $claims > 0 ? round(($redeemed / $claims) * 100, 1) : 0,
            ];
        });

        $regionalGrowth = PartnerBranch::select(
            'partner_branches.city',
            DB::raw('count(distinct partner_branches.partner_id) as partners_count'),
            DB::raw('count(distinct partner_branches.id) as branches_count')
        )
            ->groupBy('partner_branches.city')
            ->get()
            ->map(function ($row) {
                $city = $row->city;
                $cityClaims = Voucher::whereHas('branch', fn ($q) => $q->where('city', $city))->count();
                $cityRedeemed = Voucher::where('status', 'used')->whereHas('branch', fn ($q) => $q->where('city', $city))->count();

                return [
                    'city' => $city,
                    'partners_count' => (int) $row->partners_count,
                    'branches_count' => (int) $row->branches_count,
                    'claims_count' => $cityClaims,
                    'redeemed_count' => $cityRedeemed,
                    'conversion_rate' => $cityClaims > 0 ? round(($cityRedeemed / $cityClaims) * 100, 1) : 0,
                ];
            })
            ->sortByDesc('claims_count')
            ->values();

        $decisions = StrategicDecision::with('decidedBy:id,name,role')
            ->latest('id')
            ->get();

        return response()->json([
            'kpi' => [
                'total_members' => $totalMembers,
                'active_partners' => $activePartners,
                'total_branches' => $totalBranches,
                'active_offers' => $activeOffers,
                'total_claims' => $totalClaims,
                'redeemed_count' => $redeemedCount,
                'redemption_rate' => $redemptionRate,
                'no_show_rate' => $noShowRate,
                'new_segment_count' => $newSegmentCount,
                'returning_segment_count' => $returningSegmentCount,
                'voluntary_upsell_total' => $voluntaryUpsellTotal,
                'avg_upsell_per_redemption' => $avgUpsellPerRedemption,
                'pipeline_prospects_count' => PartnerProspect::where('stage', '!=', 'ditolak')->count(),
            ],
            'category_performance' => $categories,
            'regional_growth' => $regionalGrowth,
            'decisions' => $decisions,
        ]);
    }

    public function storeDecision(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['management', 'admin']);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'decision_type' => ['required', 'in:expansion,category_activation,quota_policy,partnership,risk_control'],
            'category_slug' => ['nullable', 'string', 'max:40'],
            'target_region' => ['nullable', 'string', 'max:120'],
            'summary' => ['required', 'string', 'max:1500'],
            'status' => ['nullable', 'in:proposed,approved,monitoring,archived'],
        ]);

        $decision = StrategicDecision::create([
            ...$validated,
            'status' => $validated['status'] ?? 'approved',
            'decided_by_user_id' => $request->user()->id,
            'decided_at' => now(),
        ]);

        AuditLogger::log(
            $request->user()->id,
            'strategic_decision',
            $decision->id,
            'strategic_decision_logged',
            null,
            $decision->status,
            $decision->title
        );

        return response()->json([
            'message' => 'Keputusan strategis manajemen berhasil dicatat.',
            'decision' => $decision->load('decidedBy:id,name,role'),
        ], 201);
    }

    private function ensureRole(object $user, array $allowed): void
    {
        if (! in_array($user->role, $allowed, true)) {
            abort(403, 'Akses ditolak untuk modul operasional ini.');
        }
    }
}
