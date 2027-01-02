<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppFeedback;
use App\Models\Category;
use App\Models\MarketingCampaign;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerProspect;
use App\Models\Review;
use App\Models\StrategicDecision;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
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

        $range = (string) $request->query('range', 'all');
        $customFrom = $request->query('from');
        $customTo = $request->query('to');

        $rangeStart = null;
        $rangeEnd = null;
        if ($range === 'today') {
            $rangeStart = now()->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === '7d') {
            $rangeStart = now()->subDays(6)->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === '30d') {
            $rangeStart = now()->subDays(29)->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === '3m') {
            $rangeStart = now()->subDays(89)->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === '6m') {
            $rangeStart = now()->subDays(179)->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === '12m') {
            $rangeStart = now()->subDays(364)->startOfDay();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === 'month') {
            $rangeStart = now()->startOfMonth();
            $rangeEnd = now()->endOfDay();
        } elseif ($range === 'custom' && ($customFrom || $customTo)) {
            $rangeStart = $customFrom ? Carbon::parse($customFrom)->startOfDay() : null;
            $rangeEnd = $customTo ? Carbon::parse($customTo)->endOfDay() : null;
        }

        $totalMembers = User::where('role', 'member')->count();
        $activePartners = Partner::where('status', 'active')->count();
        $activeOffers = Offer::where('status', 'active')->count();
        $totalBranches = PartnerBranch::where('is_active', true)->count();

        $voucherScope = Voucher::query();
        if ($rangeStart) {
            $voucherScope->where('claimed_at', '>=', $rangeStart);
        }
        if ($rangeEnd) {
            $voucherScope->where('claimed_at', '<=', $rangeEnd);
        }

        $totalClaims = (clone $voucherScope)->count();
        $redeemedCount = (clone $voucherScope)->where('status', 'used')->count();
        $noShowCount = (clone $voucherScope)->where('status', 'no_show')->count();
        $redemptionRate = $totalClaims > 0 ? round(($redeemedCount / $totalClaims) * 100, 1) : 0;
        $noShowRate = $totalClaims > 0 ? round(($noShowCount / $totalClaims) * 100, 1) : 0;

        $newSegmentCount = (clone $voucherScope)->where('customer_segment', 'new_customer')->count();
        $returningSegmentCount = (clone $voucherScope)->where('customer_segment', 'returning_customer')->count();
        $voluntaryUpsellTotal = (int) (clone $voucherScope)->where('status', 'used')->sum('voluntary_upsell_amount');
        $avgUpsellPerRedemption = $redeemedCount > 0 ? (int) round($voluntaryUpsellTotal / $redeemedCount) : 0;

        $estimatedBenefitValue = (int) (clone $voucherScope)
            ->where('vouchers.status', 'used')
            ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
            ->sum(DB::raw('COALESCE(offers.original_price, 0)'));

        $thirtyDaysAgo = now()->subDays(29)->startOfDay();
        $membersBefore30d = User::where('role', 'member')->where('created_at', '<', $thirtyDaysAgo)->count();
        $memberGrowthPct = $membersBefore30d > 0
            ? round((($totalMembers - $membersBefore30d) / $membersBefore30d) * 100, 1)
            : ($totalMembers > 0 ? 100.0 : 0.0);

        $allClaimsGlobal = Voucher::count();
        $allRedeemedGlobal = Voucher::where('status', 'used')->count();

        // Period vs previous equal-length period comparison
        $compDays = match ($range) {
            'today' => 1,
            '7d' => 7,
            '3m' => 90,
            '6m' => 180,
            '12m' => 365,
            'custom' => ($rangeStart && $rangeEnd) ? max(1, (int) $rangeStart->diffInDays($rangeEnd) + 1) : 30,
            default => 30,
        };
        $currEnd = $rangeEnd ? $rangeEnd->copy() : now()->endOfDay();
        $currStart = $rangeStart ? $rangeStart->copy() : $currEnd->copy()->subDays($compDays - 1)->startOfDay();
        $prevEnd = $currStart->copy()->subSecond();
        $prevStart = $currStart->copy()->subDays($compDays)->startOfDay();

        $currCompIssued = Voucher::whereBetween('claimed_at', [$currStart, $currEnd])->count();
        $currCompUsed = Voucher::whereBetween('claimed_at', [$currStart, $currEnd])->where('status', 'used')->count();
        $currCompBenefit = (int) Voucher::whereBetween('vouchers.claimed_at', [$currStart, $currEnd])
            ->where('vouchers.status', 'used')
            ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
            ->sum(DB::raw('COALESCE(offers.original_price, 0)'));
        $currCompPartners = Partner::where('status', 'active')->where('created_at', '<=', $currEnd)->count();

        $prevCompIssued = Voucher::whereBetween('claimed_at', [$prevStart, $prevEnd])->count();
        $prevCompUsed = Voucher::whereBetween('claimed_at', [$prevStart, $prevEnd])->where('status', 'used')->count();
        $prevCompBenefit = (int) Voucher::whereBetween('vouchers.claimed_at', [$prevStart, $prevEnd])
            ->where('vouchers.status', 'used')
            ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
            ->sum(DB::raw('COALESCE(offers.original_price, 0)'));
        $prevCompPartners = Partner::where('status', 'active')->where('created_at', '<=', $prevEnd)->count();
        $currCompRevenue = (int) Voucher::whereBetween('claimed_at', [$currStart, $currEnd])
            ->where('status', 'used')
            ->sum('voluntary_upsell_amount');
        $prevCompRevenue = (int) Voucher::whereBetween('claimed_at', [$prevStart, $prevEnd])
            ->where('status', 'used')
            ->sum('voluntary_upsell_amount');

        $calcDelta = static function (int|float $curr, int|float $prev): float {
            if ($prev <= 0) {
                return $curr > 0 ? 100.0 : 0.0;
            }
            return round((($curr - $prev) / $prev) * 100, 1);
        };

        $displayOrder = ['food', 'fun', 'care', 'daily', 'travel', 'services', 'learn-events'];
        $rawCategories = Category::withCount([
            'offers',
            'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
        ])->get()->sortBy(function (Category $c) use ($displayOrder) {
            $idx = array_search($c->slug, $displayOrder, true);
            return $idx === false ? 99 : $idx;
        })->values();

        $catIdToSlug = $rawCategories->pluck('slug', 'id')->all();

        $categories = $rawCategories->map(function (Category $cat) use ($rangeStart, $rangeEnd, $totalClaims) {
            $catClaimsQuery = Voucher::whereHas('offer', fn ($q) => $q->where('category_id', $cat->id));
            if ($rangeStart) {
                $catClaimsQuery->where('claimed_at', '>=', $rangeStart);
            }
            if ($rangeEnd) {
                $catClaimsQuery->where('claimed_at', '<=', $rangeEnd);
            }
            $claims = (clone $catClaimsQuery)->count();
            $redeemed = (clone $catClaimsQuery)->where('status', 'used')->count();
            $benefitValueQuery = Voucher::where('vouchers.status', 'used')
                ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
                ->where('offers.category_id', $cat->id);
            if ($rangeStart) {
                $benefitValueQuery->where('vouchers.claimed_at', '>=', $rangeStart);
            }
            if ($rangeEnd) {
                $benefitValueQuery->where('vouchers.claimed_at', '<=', $rangeEnd);
            }
            $benefitValue = (int) $benefitValueQuery->sum(DB::raw('COALESCE(offers.original_price, 0)'));
            $partnersCount = Offer::where('category_id', $cat->id)->distinct('partner_id')->count('partner_id');

            $shareBase = $totalClaims > 0 ? $totalClaims : 1;

            return [
                'id' => $cat->id,
                'slug' => $cat->slug,
                'name' => $cat->name,
                'status' => $cat->status,
                'activation_note' => $cat->activation_note,
                'partners_count' => (int) $partnersCount,
                'offers_count' => (int) $cat->offers_count,
                'active_offers_count' => (int) $cat->active_offers_count,
                'claims_count' => $claims,
                'redeemed_count' => $redeemed,
                'benefit_value' => $benefitValue,
                'redemption_rate' => $claims > 0 ? round(($redeemed / $claims) * 100, 1) : 0,
                'share_pct' => $totalClaims > 0 ? round(($claims / $shareBase) * 100, 1) : 0,
            ];
        });

        // 7-day trend buckets (uses range end or today)
        $trendDays = $range === '30d' || $range === 'month' ? 10 : 7;
        $trendAnchor = ($rangeEnd ? $rangeEnd->copy() : now())->startOfDay();
        $monthShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $trendBuckets = [];
        for ($i = $trendDays - 1; $i >= 0; $i--) {
            $day = $trendAnchor->copy()->subDays($i);
            $key = $day->toDateString();
            $trendBuckets[$key] = [
                'date' => $key,
                'label' => $day->day . ' ' . $monthShort[$day->month],
                'claimed' => 0,
                'used' => 0,
            ];
        }
        $trendFrom = $trendAnchor->copy()->subDays($trendDays - 1)->startOfDay();
        $trendTo = $trendAnchor->copy()->endOfDay();
        $trendRows = Voucher::where(function ($q) use ($trendFrom, $trendTo) {
            $q->whereBetween('claimed_at', [$trendFrom, $trendTo])
                ->orWhere(fn ($sub) => $sub->where('status', 'used')->whereBetween('verified_at', [$trendFrom, $trendTo]));
        })->get(['status', 'claimed_at', 'verified_at', 'updated_at']);

        foreach ($trendRows as $v) {
            if ($v->claimed_at) {
                $ck = Carbon::parse($v->claimed_at)->toDateString();
                if (isset($trendBuckets[$ck])) {
                    $trendBuckets[$ck]['claimed']++;
                }
            }
            if ($v->status === 'used') {
                $usedAt = $v->verified_at ?: $v->updated_at;
                if ($usedAt) {
                    $uk = Carbon::parse($usedAt)->toDateString();
                    if (isset($trendBuckets[$uk])) {
                        $trendBuckets[$uk]['used']++;
                    }
                }
            }
        }

        // 7-bucket category usage trend across comparison period
        $catBucketCount = min(7, max(1, $compDays));
        $catSpanSec = max(1, ($currEnd->getTimestamp() - $currStart->getTimestamp() + 1) / $catBucketCount);
        $catBuckets = [];
        for ($b = 0; $b < $catBucketCount; $b++) {
            $bs = (int) floor($currStart->getTimestamp() + $b * $catSpanSec);
            $be = $b === $catBucketCount - 1
                ? $currEnd->getTimestamp()
                : (int) floor($currStart->getTimestamp() + ($b + 1) * $catSpanSec) - 1;
            $ld = Carbon::createFromTimestamp($be);
            $catBuckets[] = [
                'start' => $bs,
                'end' => $be,
                'label' => $ld->day . ' ' . $monthShort[$ld->month],
                'benefit_value' => 0,
                'used_count' => 0,
                'values' => [
                    'food' => 0,
                    'fun' => 0,
                    'care' => 0,
                    'daily' => 0,
                    'travel' => 0,
                    'services' => 0,
                    'learn-events' => 0,
                ],
            ];
        }
        $catTrendRows = Voucher::with('offer:id,category_id,original_price')
            ->where('status', 'used')
            ->whereBetween('claimed_at', [$currStart, $currEnd])
            ->get(['offer_id', 'claimed_at', 'verified_at']);
        foreach ($catTrendRows as $row) {
            $slug = $catIdToSlug[$row->offer?->category_id ?? 0] ?? null;
            $ts = Carbon::parse($row->verified_at ?: $row->claimed_at)->getTimestamp();
            foreach ($catBuckets as &$bk) {
                if ($ts >= $bk['start'] && $ts <= $bk['end']) {
                    $bk['used_count']++;
                    $bk['benefit_value'] += (int) ($row->offer?->original_price ?? 0);
                    if ($slug && array_key_exists($slug, $bk['values'])) {
                        $bk['values'][$slug]++;
                    }
                    break;
                }
            }
            unset($bk);
        }
        $dailyCategoryTrend = array_map(fn (array $bk) => [
            'label' => $bk['label'],
            'values' => $bk['values'],
        ], $catBuckets);
        $dailyBenefitTrend = array_map(fn (array $bk) => [
            'label' => $bk['label'],
            'benefit_value' => $bk['benefit_value'],
            'used_count' => $bk['used_count'],
        ], $catBuckets);

        $uniqueMembersServed = (clone $voucherScope)->distinct('user_id')->count('user_id');
        $participatingPartners = (clone $voucherScope)->distinct('partner_id')->count('partner_id');

        // Offer-level effectiveness tiers based on redemption rate
        $activeOfferStats = Offer::where('status', 'active')
            ->withCount([
                'vouchers as scoped_claims' => function ($q) use ($rangeStart, $rangeEnd) {
                    if ($rangeStart) {
                        $q->where('claimed_at', '>=', $rangeStart);
                    }
                    if ($rangeEnd) {
                        $q->where('claimed_at', '<=', $rangeEnd);
                    }
                },
                'vouchers as scoped_used' => function ($q) use ($rangeStart, $rangeEnd) {
                    $q->where('status', 'used');
                    if ($rangeStart) {
                        $q->where('claimed_at', '>=', $rangeStart);
                    }
                    if ($rangeEnd) {
                        $q->where('claimed_at', '<=', $rangeEnd);
                    }
                },
            ])
            ->get(['id']);

        $tierCounts = [
            'sangat_efektif' => 0,
            'efektif' => 0,
            'cukup_efektif' => 0,
            'perlu_optimasi' => 0,
        ];
        foreach ($activeOfferStats as $off) {
            if ($off->scoped_claims <= 0) {
                $tierCounts['perlu_optimasi']++;
                continue;
            }
            $rate = ($off->scoped_used / $off->scoped_claims) * 100;
            if ($rate >= 85) {
                $tierCounts['sangat_efektif']++;
            } elseif ($rate >= 70) {
                $tierCounts['efektif']++;
            } elseif ($rate >= 50) {
                $tierCounts['cukup_efektif']++;
            } else {
                $tierCounts['perlu_optimasi']++;
            }
        }
        $tierDenom = max(1, array_sum($tierCounts));
        $effectivenessBreakdown = [
            'sangat_efektif' => ['count' => $tierCounts['sangat_efektif'], 'pct' => (int) round(($tierCounts['sangat_efektif'] / $tierDenom) * 100)],
            'efektif' => ['count' => $tierCounts['efektif'], 'pct' => (int) round(($tierCounts['efektif'] / $tierDenom) * 100)],
            'cukup_efektif' => ['count' => $tierCounts['cukup_efektif'], 'pct' => (int) round(($tierCounts['cukup_efektif'] / $tierDenom) * 100)],
            'perlu_optimasi' => ['count' => $tierCounts['perlu_optimasi'], 'pct' => (int) round(($tierCounts['perlu_optimasi'] / $tierDenom) * 100)],
        ];

        // 6-month strategic trend (real cumulative members, partners, monthly upsell/benefit/used)
        $monthlyStrategicTrend = [];
        for ($m = 5; $m >= 0; $m--) {
            $mStart = now()->startOfMonth()->subMonths($m)->startOfMonth();
            $mEnd = $mStart->copy()->endOfMonth();
            $mMembers = User::where('role', 'member')->where('created_at', '<=', $mEnd)->count();
            $mPartners = Partner::where('status', 'active')->where('created_at', '<=', $mEnd)->count();
            $mUsed = Voucher::where('status', 'used')->whereBetween('claimed_at', [$mStart, $mEnd])->count();
            $mRevenue = (int) Voucher::where('status', 'used')->whereBetween('claimed_at', [$mStart, $mEnd])->sum('voluntary_upsell_amount');
            $mBenefit = (int) Voucher::where('vouchers.status', 'used')
                ->whereBetween('vouchers.claimed_at', [$mStart, $mEnd])
                ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
                ->sum(DB::raw('COALESCE(offers.original_price, 0)'));
            $monthlyStrategicTrend[] = [
                'label' => $monthShort[$mStart->month],
                'month_year' => $monthShort[$mStart->month] . ' ' . $mStart->year,
                'members' => $mMembers,
                'partners' => $mPartners,
                'used_vouchers' => $mUsed,
                'revenue' => $mRevenue,
                'benefit_value' => $mBenefit,
            ];
        }

        // Next 3 months projection derived from conservative growth momentum
        $baseMembers = max(1, $totalMembers);
        $monthlyGrowthRate = $memberGrowthPct > 0 ? min(0.18, max(0.03, $memberGrowthPct / 100)) : 0.04;
        $projection3m = [];
        for ($f = 1; $f <= 3; $f++) {
            $fMonth = now()->startOfMonth()->addMonths($f);
            $stepBase = (int) round($baseMembers * pow(1 + ($monthlyGrowthRate * 0.55), $f));
            $stepProj = (int) round($baseMembers * pow(1 + $monthlyGrowthRate, $f));
            if ($stepProj <= $stepBase) {
                $stepProj = $stepBase + max(1, $f);
            }
            $projection3m[] = [
                'label' => $monthShort[$fMonth->month] . ' ' . $fMonth->year,
                'short_label' => $monthShort[$fMonth->month],
                'actual_baseline' => $stepBase,
                'projected' => $stepProj,
            ];
        }

        // Real user satisfaction metrics from reviews & app_feedbacks
        $reviewCount = Review::count();
        $reviewAvg = $reviewCount > 0
            ? round((float) Review::avg('rating'), 2)
            : round((float) Partner::where('review_count', '>', 0)->avg('rating'), 2);
        $feedbackCount = AppFeedback::count();
        $feedbackRatedCount = AppFeedback::whereNotNull('rating')->count();
        $feedbackAvg = $feedbackRatedCount > 0 ? round((float) AppFeedback::whereNotNull('rating')->avg('rating'), 2) : 0.0;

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

        $partnerImpactPct = $activePartners > 0 ? round(($participatingPartners / $activePartners) * 100, 1) : 0.0;
        $citiesTotal = $regionalGrowth->count();
        $citiesWithClaims = $regionalGrowth->where('claims_count', '>', 0)->count();
        $ecosystemImpactPct = $citiesTotal > 0 ? round(($citiesWithClaims / $citiesTotal) * 100, 1) : 0.0;

        $decisions = StrategicDecision::with('decidedBy:id,name,role')
            ->latest('id')
            ->get();

        return response()->json([
            'kpi' => [
                'total_members' => $totalMembers,
                'unique_members_served' => (int) $uniqueMembersServed,
                'participating_partners' => (int) $participatingPartners,
                'member_growth_pct' => $memberGrowthPct,
                'active_partners' => $activePartners,
                'total_branches' => $totalBranches,
                'active_offers' => $activeOffers,
                'total_claims' => $totalClaims,
                'redeemed_count' => $redeemedCount,
                'all_time_claims' => $allClaimsGlobal,
                'all_time_redeemed' => $allRedeemedGlobal,
                'redemption_rate' => $redemptionRate,
                'no_show_rate' => $noShowRate,
                'new_segment_count' => $newSegmentCount,
                'returning_segment_count' => $returningSegmentCount,
                'voluntary_upsell_total' => $voluntaryUpsellTotal,
                'estimated_benefit_value' => $estimatedBenefitValue,
                'avg_upsell_per_redemption' => $avgUpsellPerRedemption,
                'pipeline_prospects_count' => PartnerProspect::where('stage', '!=', 'ditolak')->count(),
                'cities_total' => $citiesTotal,
                'cities_active' => $citiesWithClaims,
            ],
            'comparison' => [
                'active_partners' => ['previous' => $prevCompPartners, 'current' => $currCompPartners, 'delta_pct' => $calcDelta($currCompPartners, $prevCompPartners)],
                'issued_vouchers' => ['previous' => $prevCompIssued, 'current' => $currCompIssued, 'delta_pct' => $calcDelta($currCompIssued, $prevCompIssued)],
                'used_vouchers' => ['previous' => $prevCompUsed, 'current' => $currCompUsed, 'delta_pct' => $calcDelta($currCompUsed, $prevCompUsed)],
                'benefit_value' => ['previous' => $prevCompBenefit, 'current' => $currCompBenefit, 'delta_pct' => $calcDelta($currCompBenefit, $prevCompBenefit)],
                'revenue' => ['previous' => $prevCompRevenue, 'current' => $currCompRevenue, 'delta_pct' => $calcDelta($currCompRevenue, $prevCompRevenue)],
            ],
            'effectiveness_breakdown' => $effectivenessBreakdown,
            'stakeholder_impact' => [
                'member_rate' => $redemptionRate,
                'partner_rate' => min(100.0, $partnerImpactPct),
                'ecosystem_rate' => min(100.0, $ecosystemImpactPct),
            ],
            'monthly_strategic_trend' => $monthlyStrategicTrend,
            'projection_3m' => $projection3m,
            'user_satisfaction' => [
                'avg_rating' => $reviewAvg,
                'review_count' => $reviewCount,
                'feedback_count' => $feedbackCount,
                'feedback_avg_rating' => $feedbackAvg,
            ],
            'daily_voucher_trend' => array_values($trendBuckets),
            'daily_category_trend' => $dailyCategoryTrend,
            'daily_benefit_trend' => $dailyBenefitTrend,
            'category_performance' => $categories,
            'regional_growth' => $regionalGrowth,
            'decisions' => $decisions,
        ]);
    }

    public function managementGrowth(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['management', 'admin']);

        $range = (string) $request->query('range', '30d');
        $customFrom = $request->query('from');
        $customTo = $request->query('to');

        $rangeEnd = now()->endOfDay();
        $rangeStart = match ($range) {
            '3m' => now()->subDays(89)->startOfDay(),
            '6m' => now()->subDays(179)->startOfDay(),
            '12m' => now()->subDays(364)->startOfDay(),
            'custom' => $customFrom ? \Illuminate\Support\Carbon::parse($customFrom)->startOfDay() : now()->subDays(29)->startOfDay(),
            default => now()->subDays(29)->startOfDay(),
        };
        if ($range === 'custom' && $customTo) {
            $rangeEnd = \Illuminate\Support\Carbon::parse($customTo)->endOfDay();
        }

        $totalMembers = User::where('role', 'member')->count();
        $newMembers = User::where('role', 'member')->whereBetween('created_at', [$rangeStart, $rangeEnd])->count();
        $membersBefore = User::where('role', 'member')->where('created_at', '<', $rangeStart)->count();
        $memberGrowthPct = $membersBefore > 0
            ? round(($newMembers / $membersBefore) * 100, 1)
            : ($newMembers > 0 ? 100.0 : 0.0);

        $activeMembers = User::where('role', 'member')->where('account_status', 'active')->where('is_verified', true)->count();
        $restrictedMembers = User::where('role', 'member')->where('account_status', 'restricted')->count();
        $suspendedMembers = User::where('role', 'member')->where('account_status', 'suspended')->count();
        $unverifiedMembers = User::where('role', 'member')->where('account_status', 'active')->where('is_verified', false)->count();
        $retainedMembers = User::where('role', 'member')
            ->whereHas('vouchers', fn ($q) => $q->where('status', 'used'))
            ->count();
        $memberRetentionPct = $totalMembers > 0 ? round(($activeMembers / $totalMembers) * 100, 1) : 0.0;

        $totalPartners = Partner::count();
        $newPartners = Partner::whereBetween('created_at', [$rangeStart, $rangeEnd])->count();
        $partnersBefore = Partner::where('created_at', '<', $rangeStart)->count();
        $partnerGrowthPct = $partnersBefore > 0
            ? round(($newPartners / $partnersBefore) * 100, 1)
            : ($newPartners > 0 ? 100.0 : 0.0);

        $activePartners = Partner::where('status', 'active')->count();
        $pendingPartners = Partner::where('status', 'pending')->count();
        $suspendedPartners = Partner::where('status', 'suspended')->count();
        $activePartnerPct = $totalPartners > 0 ? round(($activePartners / $totalPartners) * 100, 1) : 0.0;

        // 7-point cumulative growth trend
        $monthShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $spanDays = max(6, (int) $rangeStart->diffInDays($rangeEnd));
        $steps = 7;
        $memberTrend = [];
        $partnerTrend = [];

        for ($i = 0; $i < $steps; $i++) {
            $offset = (int) round(($i / ($steps - 1)) * $spanDays);
            $pointEnd = $rangeStart->copy()->addDays($offset)->endOfDay();
            if ($pointEnd->gt($rangeEnd)) {
                $pointEnd = $rangeEnd->copy();
            }
            $label = $pointEnd->day . ' ' . $monthShort[$pointEnd->month];
            $memberTrend[] = [
                'date' => $pointEnd->toDateString(),
                'label' => $label,
                'count' => User::where('role', 'member')->where('created_at', '<=', $pointEnd)->count(),
            ];
            $partnerTrend[] = [
                'date' => $pointEnd->toDateString(),
                'label' => $label,
                'count' => Partner::where('created_at', '<=', $pointEnd)->count(),
            ];
        }

        // Regional growth breakdown (real DB counts per city)
        $citiesFromMembers = User::where('role', 'member')->whereNotNull('city')->distinct()->pluck('city')->all();
        $citiesFromBranches = PartnerBranch::whereNotNull('city')->distinct()->pluck('city')->all();
        $allCities = collect(array_merge($citiesFromMembers, $citiesFromBranches))
            ->map(fn ($c) => trim((string) $c))
            ->filter()
            ->unique()
            ->values();

        $regions = $allCities->map(function (string $city) use ($rangeStart, $rangeEnd) {
            $mTotal = User::where('role', 'member')->where('city', $city)->count();
            $mNew = User::where('role', 'member')->where('city', $city)->whereBetween('created_at', [$rangeStart, $rangeEnd])->count();
            $mPrev = max(0, $mTotal - $mNew);
            $mGrowth = $mPrev > 0 ? round(($mNew / $mPrev) * 100, 1) : ($mNew > 0 ? 100.0 : 0.0);

            $pTotal = Partner::whereHas('branches', fn ($q) => $q->where('city', $city))->count();
            $pNew = Partner::whereHas('branches', fn ($q) => $q->where('city', $city))
                ->whereBetween('created_at', [$rangeStart, $rangeEnd])
                ->count();
            $pPrev = max(0, $pTotal - $pNew);
            $pGrowth = $pPrev > 0 ? round(($pNew / $pPrev) * 100, 1) : ($pNew > 0 ? 100.0 : 0.0);

            return [
                'city' => $city,
                'total_members' => $mTotal,
                'new_members' => $mNew,
                'member_growth_pct' => $mGrowth,
                'total_partners' => $pTotal,
                'new_partners' => $pNew,
                'partner_growth_pct' => $pGrowth,
            ];
        })->sortByDesc(fn ($r) => $r['total_partners'] + $r['total_members'])->values();

        // Group beyond top 6 cities into "Lainnya" if there are many
        if ($regions->count() > 6) {
            $top = $regions->take(5);
            $rest = $regions->slice(5);
            $restMTotal = (int) $rest->sum('total_members');
            $restMNew = (int) $rest->sum('new_members');
            $restMPrev = max(0, $restMTotal - $restMNew);
            $restPTotal = (int) $rest->sum('total_partners');
            $restPNew = (int) $rest->sum('new_partners');
            $restPPrev = max(0, $restPTotal - $restPNew);

            $top->push([
                'city' => 'Lainnya',
                'total_members' => $restMTotal,
                'new_members' => $restMNew,
                'member_growth_pct' => $restMPrev > 0 ? round(($restMNew / $restMPrev) * 100, 1) : ($restMNew > 0 ? 100.0 : 0.0),
                'total_partners' => $restPTotal,
                'new_partners' => $restPNew,
                'partner_growth_pct' => $restPPrev > 0 ? round(($restPNew / $restPPrev) * 100, 1) : ($restPNew > 0 ? 100.0 : 0.0),
            ]);
            $regions = $top->values();
        }

        return response()->json([
            'kpi' => [
                'total_members' => $totalMembers,
                'new_members' => $newMembers,
                'member_growth_pct' => $memberGrowthPct,
                'member_retention_pct' => $memberRetentionPct,
                'retained_members_count' => $retainedMembers,
                'total_partners' => $totalPartners,
                'new_partners' => $newPartners,
                'partner_growth_pct' => $partnerGrowthPct,
                'active_partners' => $activePartners,
                'active_partner_pct' => $activePartnerPct,
            ],
            'member_trend' => $memberTrend,
            'partner_trend' => $partnerTrend,
            'member_composition' => [
                'active' => $activeMembers,
                'new_in_range' => $newMembers,
                'unverified' => $unverifiedMembers,
                'restricted' => $restrictedMembers,
                'suspended' => $suspendedMembers,
            ],
            'partner_composition' => [
                'active' => $activePartners,
                'new_in_range' => $newPartners,
                'pending' => $pendingPartners,
                'suspended' => $suspendedPartners,
            ],
            'regions' => $regions,
        ]);
    }

    public function managementEconomy(Request $request): JsonResponse
    {
        $this->ensureRole($request->user(), ['management', 'admin']);

        $range = (string) $request->query('range', 'month');
        $customFrom = $request->query('from');
        $customTo = $request->query('to');

        $rangeEnd = now()->endOfDay();
        $rangeStart = match ($range) {
            '3m' => now()->subDays(89)->startOfDay(),
            '6m' => now()->subDays(179)->startOfDay(),
            '12m' => now()->subDays(364)->startOfDay(),
            'all' => null,
            'custom' => $customFrom ? \Illuminate\Support\Carbon::parse($customFrom)->startOfDay() : now()->startOfMonth(),
            default => now()->startOfMonth(),
        };
        if ($range === 'custom' && $customTo) {
            $rangeEnd = \Illuminate\Support\Carbon::parse($customTo)->endOfDay();
        }

        $voucherBase = Voucher::query();
        if ($rangeStart) {
            $voucherBase->where('vouchers.claimed_at', '>=', $rangeStart);
        }
        if ($range !== 'all') {
            $voucherBase->where('vouchers.claimed_at', '<=', $rangeEnd);
        }

        $totalClaims = (clone $voucherBase)->count();
        $usedCount = (clone $voucherBase)->where('vouchers.status', 'used')->count();
        $noShowCount = (clone $voucherBase)->where('vouchers.status', 'no_show')->count();

        $benefitValue = (int) (clone $voucherBase)
            ->where('vouchers.status', 'used')
            ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
            ->sum(DB::raw('COALESCE(offers.original_price, 0)'));

        $upsellValue = (int) (clone $voucherBase)
            ->where('vouchers.status', 'used')
            ->sum('vouchers.voluntary_upsell_amount');

        $gmvTotal = $benefitValue + $upsellValue;
        $upsellSharePct = $gmvTotal > 0 ? round(($upsellValue / $gmvTotal) * 100, 1) : 0.0;
        $redemptionRate = $totalClaims > 0 ? round(($usedCount / $totalClaims) * 100, 1) : 0.0;
        $complianceRate = $totalClaims > 0 ? round((($totalClaims - $noShowCount) / $totalClaims) * 100, 1) : 100.0;

        $totalMembers = User::where('role', 'member')->count();
        $verifiedMembers = User::where('role', 'member')->where('account_status', 'active')->where('is_verified', true)->count();
        $totalPartners = Partner::count();
        $activePartners = Partner::where('status', 'active')->count();

        $avgPerMember = $totalMembers > 0 ? (int) round($gmvTotal / $totalMembers) : 0;
        $avgPerPartner = $activePartners > 0 ? (int) round($gmvTotal / $activePartners) : 0;
        $avgPerRedemption = $usedCount > 0 ? (int) round($gmvTotal / $usedCount) : 0;

        // Dual trend (7 buckets: benefit value vs voluntary upsell)
        $trendStart = $rangeStart ? $rangeStart->copy() : now()->subDays(29)->startOfDay();
        $spanDays = max(6, (int) $trendStart->diffInDays($rangeEnd));
        $steps = 7;
        $monthShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $trend = [];
        for ($i = 0; $i < $steps; $i++) {
            $bStart = $trendStart->copy()->addDays((int) round(($i / $steps) * $spanDays))->startOfDay();
            $bEnd = $i === $steps - 1
                ? $rangeEnd->copy()
                : $trendStart->copy()->addDays((int) round((($i + 1) / $steps) * $spanDays))->subSecond();
            if ($bEnd->lt($bStart)) {
                $bEnd = $bStart->copy()->endOfDay();
            }

            $bBenefit = (int) Voucher::where('vouchers.status', 'used')
                ->whereBetween('vouchers.claimed_at', [$bStart, $bEnd])
                ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
                ->sum(DB::raw('COALESCE(offers.original_price, 0)'));
            $bUpsell = (int) Voucher::where('vouchers.status', 'used')
                ->whereBetween('vouchers.claimed_at', [$bStart, $bEnd])
                ->sum('vouchers.voluntary_upsell_amount');

            $trend[] = [
                'date' => $bEnd->toDateString(),
                'label' => $bEnd->day . ' ' . $monthShort[$bEnd->month],
                'benefit' => $bBenefit,
                'upsell' => $bUpsell,
                'total' => $bBenefit + $bUpsell,
            ];
        }

        // Category economy breakdown
        $displayOrder = ['food', 'fun', 'care', 'daily', 'travel', 'services', 'learn-events'];
        $categories = Category::orderBy('sort_order')->get()->sortBy(function (Category $c) use ($displayOrder) {
            $idx = array_search($c->slug, $displayOrder, true);
            return $idx === false ? 99 : $idx;
        })->values()->map(function (Category $cat) use ($rangeStart, $rangeEnd, $range, $gmvTotal) {
            $q = Voucher::where('vouchers.status', 'used')
                ->join('offers', 'offers.id', '=', 'vouchers.offer_id')
                ->where('offers.category_id', $cat->id);
            $qAll = Voucher::join('offers', 'offers.id', '=', 'vouchers.offer_id')
                ->where('offers.category_id', $cat->id);

            if ($rangeStart) {
                $q->where('vouchers.claimed_at', '>=', $rangeStart);
                $qAll->where('vouchers.claimed_at', '>=', $rangeStart);
            }
            if ($range !== 'all') {
                $q->where('vouchers.claimed_at', '<=', $rangeEnd);
                $qAll->where('vouchers.claimed_at', '<=', $rangeEnd);
            }

            $catBenefit = (int) (clone $q)->sum(DB::raw('COALESCE(offers.original_price, 0)'));
            $catUpsell = (int) (clone $q)->sum('vouchers.voluntary_upsell_amount');
            $catUsed = (clone $q)->count();
            $catClaims = (clone $qAll)->count();
            $catTotal = $catBenefit + $catUpsell;

            return [
                'id' => $cat->id,
                'slug' => $cat->slug,
                'name' => $cat->name,
                'status' => $cat->status,
                'benefit_value' => $catBenefit,
                'upsell_value' => $catUpsell,
                'total_value' => $catTotal,
                'share_pct' => $gmvTotal > 0 ? round(($catTotal / $gmvTotal) * 100, 1) : 0.0,
                'used_count' => $catUsed,
                'claims_count' => $catClaims,
                'redemption_rate' => $catClaims > 0 ? round(($catUsed / $catClaims) * 100, 1) : 0.0,
            ];
        });

        $foodBenefit = (int) ($categories->firstWhere('slug', 'food')['benefit_value'] ?? 0);
        $funBenefit = (int) ($categories->firstWhere('slug', 'fun')['benefit_value'] ?? 0);
        $otherBenefit = max(0, $benefitValue - $foodBenefit - $funBenefit);

        return response()->json([
            'kpi' => [
                'benefit_value' => $benefitValue,
                'upsell_value' => $upsellValue,
                'gmv_total' => $gmvTotal,
                'upsell_share_pct' => $upsellSharePct,
                'redemption_rate' => $redemptionRate,
                'compliance_rate' => $complianceRate,
                'member_retention_pct' => $totalMembers > 0 ? round(($verifiedMembers / $totalMembers) * 100, 1) : 0.0,
                'active_partner_pct' => $totalPartners > 0 ? round(($activePartners / $totalPartners) * 100, 1) : 0.0,
                'avg_per_member' => $avgPerMember,
                'avg_per_partner' => $avgPerPartner,
                'avg_per_redemption' => $avgPerRedemption,
                'used_count' => $usedCount,
                'total_claims' => $totalClaims,
                'active_partners' => $activePartners,
                'total_members' => $totalMembers,
            ],
            'trend' => $trend,
            'composition' => [
                'food_benefit' => $foodBenefit,
                'fun_benefit' => $funBenefit,
                'upsell' => $upsellValue,
                'other_benefit' => $otherBenefit,
            ],
            'categories' => $categories,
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
        if (in_array('admin', $allowed, true) && ! in_array('superadmin', $allowed, true)) {
            $allowed[] = 'superadmin';
        }

        if (! in_array($user->role, $allowed, true)) {
            abort(403, 'Akses ditolak untuk modul operasional ini.');
        }
    }
}
