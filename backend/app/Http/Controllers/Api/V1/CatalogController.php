<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Favorite;
use App\Models\HomeBanner;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerStaff;
use App\Models\Voucher;
use App\Services\ClaimPolicyService;
use App\Support\SafeUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class CatalogController extends Controller
{
    public function __construct(private readonly ClaimPolicyService $claimPolicyService)
    {
    }

    public function categories(): JsonResponse
    {
        $categories = Category::orderBy('sort_order')
            ->withCount([
                'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
            ])
            ->get();

        return response()->json([
            'categories' => $categories,
        ]);
    }

    public function banners(Request $request): JsonResponse
    {
        $query = HomeBanner::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id');

        $platform = $request->query('platform');
        if ($platform === 'mobile') {
            $query->where('show_on_mobile', true);
        } elseif ($platform === 'member_mobile') {
            $query->where('show_on_member_mobile', true);
        } elseif ($platform === 'desktop') {
            $query->where('show_on_desktop', true);
        }

        return response()->json([
            'banners' => $query->get(),
        ]);
    }

    public function cities(Request $request): JsonResponse
    {
        $search = mb_strtolower(trim((string) $request->query('search', '')));

        $summaryRows = DB::table('v_active_city_catalog_summary')
            ->orderBy('city_name')
            ->get();

        $districtsByCity = DB::table('partner_branches')
            ->where('is_active', true)
            ->whereNull('deleted_at')
            ->whereNotNull('district')
            ->where('district', '!=', '')
            ->select('city', 'district')
            ->distinct()
            ->get()
            ->groupBy('city');

        $grouped = $summaryRows->map(function (object $row) use ($districtsByCity) {
            $cityName = (string) $row->city_name;
            $districts = collect($districtsByCity->get($cityName, []))
                ->pluck('district')
                ->filter()
                ->unique()
                ->take(3)
                ->values()
                ->all();

            return [
                'name' => $cityName,
                'branches_count' => (int) $row->branches_count,
                'offers_count' => (int) $row->offers_count,
                'districts' => $districts,
            ];
        })->values();

        if ($search !== '') {
            $grouped = $grouped->filter(function (array $item) use ($search) {
                if (str_contains(mb_strtolower($item['name']), $search)) {
                    return true;
                }
                foreach ($item['districts'] as $dist) {
                    if (str_contains(mb_strtolower((string) $dist), $search)) {
                        return true;
                    }
                }

                return false;
            })->values();
        }

        return response()->json([
            'cities' => $grouped->values(),
        ]);
    }

    /**
     * Ultra-lightweight realtime stock endpoint backed by SQL View `v_live_offer_stock`
     * so Mobile/Web sync remaining stock without re-downloading full catalog payloads.
     */
    public function liveStock(Request $request): JsonResponse
    {
        $idsRaw = trim((string) $request->query('ids', ''));
        $ids = $idsRaw !== ''
            ? array_values(array_unique(array_filter(array_map('intval', explode(',', $idsRaw)), fn ($id) => $id > 0)))
            : [];

        $query = DB::table('v_live_offer_stock');
        if ($ids !== []) {
            $query->whereIn('offer_id', array_slice($ids, 0, 100));
        } else {
            $query->whereIn('status', ['active', 'fully_claimed'])->limit(100);
        }

        $stocks = $query->get()->map(fn (object $row) => [
            'id' => (int) $row->offer_id,
            'quota_total' => (int) $row->quota_total,
            'quota_remaining' => (int) $row->quota_remaining,
            'claimed_new_count' => (int) $row->claimed_new_count,
            'claimed_returning_count' => (int) $row->claimed_returning_count,
            'total_claimed' => (int) $row->total_claimed,
            'status' => (string) $row->status,
            'updated_at' => $row->updated_at,
        ])->values();

        return response()
            ->json([
                'stocks' => $stocks,
                'synced_at' => now()->toIso8601String(),
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function offers(Request $request): JsonResponse
    {
        $user = Auth::guard('sanctum')->user();
        $favoriteIds = $user
            ? Favorite::where('user_id', $user->id)->pluck('offer_id')->all()
            : [];

        $query = Offer::with([
            'category:id,slug,name,accent_color,status',
            'partner:id,name,slug,business_type,rating,review_count,cover_url',
            'branches:id,partner_id,name,branch_code,address,city,district,distance_km,latitude,longitude,operating_hours',
        ])
            ->where('status', 'active')
            ->whereHas('category', fn ($q) => $q->where('status', 'active'));

        if ($category = $request->query('category')) {
            $query->whereHas('category', fn ($q) => $q->where('slug', $category));
        }

        if ($subcategory = $request->query('subcategory')) {
            if ($subcategory !== 'Semua') {
                $query->where('subcategory', $subcategory);
            }
        }

        $cityFilter = trim((string) $request->query('city', ''));
        $lowerCity = mb_strtolower($cityFilter);
        $hasSpecificCityFilter = $cityFilter !== '' && ! in_array($lowerCity, ['semua kota', 'semua tempat', 'semua'], true);

        if ($hasSpecificCityFilter) {
            $escapedCity = SafeUrl::escapeLike($lowerCity);
            $query->whereHas('branches', function ($q) use ($escapedCity) {
                $q->whereRaw("LOWER(city) LIKE ? ESCAPE '\\'", ["%{$escapedCity}%"])
                    ->orWhereRaw("LOWER(COALESCE(district, '')) LIKE ? ESCAPE '\\'", ["%{$escapedCity}%"])
                    ->orWhereRaw("LOWER(address) LIKE ? ESCAPE '\\'", ["%{$escapedCity}%"]);
            });
        }

        if ($benefitType = $request->query('benefit_type')) {
            $query->where('benefit_type', $benefitType);
        }

        if ($request->boolean('featured')) {
            $query->where('is_featured', true);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $escapedSearch = SafeUrl::escapeLike($search);
            $query->where(function ($q) use ($escapedSearch) {
                $q->where('title', 'like', "%{$escapedSearch}%")
                    ->orWhere('benefit_label', 'like', "%{$escapedSearch}%")
                    ->orWhere('subcategory', 'like', "%{$escapedSearch}%")
                    ->orWhereHas('partner', fn ($pq) => $pq->where('name', 'like', "%{$escapedSearch}%"));
            });
        }

        $userLat = is_numeric($request->query('lat')) ? (float) $request->query('lat') : null;
        $userLng = is_numeric($request->query('lng')) ? (float) $request->query('lng') : null;

        $sort = $request->query('sort', 'featured');
        if ($sort === 'popular') {
            $query->orderByRaw('(claimed_new_count + claimed_returning_count) DESC');
        } elseif ($sort === 'newest') {
            $query->latest('id');
        } else {
            $query->orderByDesc('is_featured')->orderBy('id');
        }

        $activeCityNeedle = $hasSpecificCityFilter ? $lowerCity : null;
        $offers = $query->get()->map(function (Offer $offer) use ($favoriteIds, $userLat, $userLng, $activeCityNeedle) {
            return $this->serializeOffer($offer, in_array($offer->id, $favoriteIds, true), $userLat, $userLng, $activeCityNeedle);
        });

        if ($sort === 'nearest') {
            $offers = $offers->sortBy(function (array $item) {
                return $item['nearest_distance_km'] ?? 999999;
            })->values();
        }

        return response()->json([
            'offers' => $offers,
        ]);
    }

    public function showOffer(Request $request, string $slugOrId): JsonResponse
    {
        $user = Auth::guard('sanctum')->user();

        $offer = Offer::with([
            'category:id,slug,name,accent_color,status',
            'partner' => fn ($q) => $q
                ->select('id', 'name', 'slug', 'owner_id', 'business_type', 'description', 'phone', 'rating', 'review_count', 'logo_url', 'cover_url')
                ->with(['menuItems' => fn ($mq) => $mq->where('is_available', true)->whereNotNull('image_url')->limit(4)->select('id', 'partner_id', 'name', 'image_url')]),
            'branches:id,partner_id,name,branch_code,address,city,district,distance_km,latitude,longitude,operating_hours,phone',
            'reviews' => fn ($q) => $q->with('user:id,name')->latest()->limit(5),
        ])
            ->where(is_numeric($slugOrId) ? 'id' : 'slug', $slugOrId)
            ->firstOrFail();

        if ($offer->status !== 'active' && ! $this->canInspectPartnerResource($user, $offer->partner_id)) {
            abort(404, 'Penawaran tidak ditemukan atau tidak sedang aktif.');
        }

        $isFavorited = $user
            ? Favorite::where('user_id', $user->id)->where('offer_id', $offer->id)->exists()
            : false;

        $eligibility = $this->claimPolicyService->evaluateEligibility($user, $offer);

        // Compute slot availability for FUN offers
        $date = $request->query('date', now()->addDay()->toDateString());
        $slotAvailability = [];
        if ($offer->reservation_mode !== 'none' && ! empty($offer->available_slots)) {
            $counts = Voucher::where('offer_id', $offer->id)
                ->whereDate('reservation_date', $date)
                ->whereIn('status', ['pending', 'active', 'used'])
                ->selectRaw('reservation_slot, COUNT(*) as booked')
                ->groupBy('reservation_slot')
                ->pluck('booked', 'reservation_slot');

            foreach ($offer->available_slots as $slot) {
                $booked = (int) ($counts[$slot] ?? 0);
                $cap = (int) ($offer->slot_capacity ?? 10);
                $slotAvailability[] = [
                    'slot' => $slot,
                    'capacity' => $cap,
                    'booked' => $booked,
                    'remaining' => max(0, $cap - $booked),
                ];
            }
        }

        $userLat = is_numeric($request->query('lat')) ? (float) $request->query('lat') : null;
        $userLng = is_numeric($request->query('lng')) ? (float) $request->query('lng') : null;

        return response()->json([
            'offer' => $this->serializeOffer($offer, $isFavorited, $userLat, $userLng),
            'eligibility' => [...$eligibility, 'claim_fee' => $this->claimPolicyService->claimFee()],
            'slot_availability' => $slotAvailability,
            'slot_date' => $date,
        ]);
    }

    public function partners(Request $request): JsonResponse
    {
        $query = Partner::with(['branches' => fn ($q) => $q->where('is_active', true)])
            ->withCount(['offers as active_offers_count' => fn ($q) => $q->where('status', 'active')])
            ->where('status', 'active');

        if ($categoryFocus = $request->query('category')) {
            $query->whereIn('category_focus', [$categoryFocus, 'both']);
        }

        if ($city = trim((string) $request->query('city', ''))) {
            $lowerPartnerCity = mb_strtolower($city);
            if (! in_array($lowerPartnerCity, ['semua kota', 'semua tempat', 'semua'], true)) {
                $escapedPartnerCity = SafeUrl::escapeLike($lowerPartnerCity);
                $query->whereHas('branches', function ($q) use ($escapedPartnerCity) {
                    $q->whereRaw("LOWER(city) LIKE ? ESCAPE '\\'", ["%{$escapedPartnerCity}%"])
                        ->orWhereRaw("LOWER(COALESCE(district, '')) LIKE ? ESCAPE '\\'", ["%{$escapedPartnerCity}%"])
                        ->orWhereRaw("LOWER(address) LIKE ? ESCAPE '\\'", ["%{$escapedPartnerCity}%"]);
                });
            }
        }

        return response()->json([
            'partners' => $query->orderByDesc('rating')->get(),
        ]);
    }

    public function showPartner(string $slugOrId): JsonResponse
    {
        $user = Auth::guard('sanctum')->user();

        $partner = Partner::with([
            'branches' => fn ($q) => $q->where('is_active', true),
            'offers' => fn ($q) => $q->where('status', 'active')->with(['category:id,slug,name,accent_color', 'branches:id,name,city,district,distance_km,operating_hours']),
            'menuItems' => fn ($q) => $q->where('is_available', true)->orderByDesc('is_free')->orderBy('sort_order')->orderBy('id'),
        ])
            ->where(is_numeric($slugOrId) ? 'id' : 'slug', $slugOrId)
            ->firstOrFail();

        if ($partner->status !== 'active' && ! $this->canInspectPartnerResource($user, $partner->id)) {
            abort(404, 'Profil mitra tidak ditemukan atau belum aktif.');
        }

        return response()->json([
            'partner' => $partner,
        ]);
    }

    public function searchSuggest(Request $request): JsonResponse
    {
        $rawQuery = trim((string) $request->query('q', ''));
        $queryLower = mb_strtolower($rawQuery);
        $limit = max(3, min(12, (int) $request->query('limit', 6)));

        $activeOffers = Offer::with([
            'category:id,slug,name,accent_color,status',
            'partner:id,uid,name,slug,business_type,rating,logo_url,cover_url',
            'branches:id,partner_id,city',
        ])
            ->where('status', 'active')
            ->whereHas('category', fn ($q) => $q->where('status', 'active'))
            ->orderByRaw('(claimed_new_count + claimed_returning_count) DESC')
            ->limit(80)
            ->get();

        $activePartners = Partner::with(['branches:id,partner_id,city'])
            ->where('status', 'active')
            ->orderByDesc('rating')
            ->orderByDesc('review_count')
            ->limit(50)
            ->get();

        $activeCategories = Category::where('status', 'active')
            ->orderBy('sort_order')
            ->get(['id', 'slug', 'name', 'tagline', 'accent_color']);

        $trendingQueries = [
            'Ayam Geprek',
            'Kopi Susu',
            'Karaoke Gratis',
            'Biliar',
            'Dimsum',
            'Spa & Relaksasi',
        ];

        $formatOffer = fn (Offer $o) => [
            'id' => $o->id,
            'uid' => $o->uid,
            'slug' => $o->slug,
            'title' => $o->title,
            'benefit_label' => $o->benefit_label,
            'subcategory' => $o->subcategory,
            'image_url' => $o->image_url,
            'partner_name' => $o->partner?->name,
            'category_slug' => $o->category?->slug,
            'city' => $o->branches->first()?->city,
            'quota_remaining' => (int) $o->quota_remaining,
        ];

        $formatPartner = fn (Partner $p) => [
            'id' => $p->id,
            'uid' => $p->uid,
            'slug' => $p->slug,
            'name' => $p->name,
            'business_type' => $p->business_type,
            'logo_url' => $p->logo_url ?: $p->cover_url,
            'rating' => (float) $p->rating,
            'city' => $p->branches->first()?->city,
        ];

        if ($queryLower === '') {
            return response()->json([
                'query' => '',
                'offers' => $activeOffers->take($limit)->map($formatOffer)->values(),
                'partners' => $activePartners->take(4)->map($formatPartner)->values(),
                'categories' => $activeCategories,
                'trending_queries' => $trendingQueries,
                'did_you_mean' => [],
                'alternatives' => [],
                'is_fuzzy_match' => false,
            ]);
        }

        $queryTokens = array_values(array_filter(preg_split('/\s+/', $queryLower) ?: []));

        $scoredOffers = $activeOffers->map(function (Offer $o) use ($queryLower, $queryTokens) {
            $hay = mb_strtolower(implode(' ', array_filter([
                $o->title,
                $o->subcategory,
                $o->benefit_label,
                $o->partner?->name,
                $o->category?->name,
            ])));
            $score = $this->scoreSearchText($queryLower, $queryTokens, $hay, mb_strtolower($o->title));

            return ['item' => $o, 'score' => $score];
        })
            ->filter(fn ($row) => $row['score'] > 0)
            ->sortByDesc('score')
            ->values();

        $scoredPartners = $activePartners->map(function (Partner $p) use ($queryLower, $queryTokens) {
            $hay = mb_strtolower(implode(' ', array_filter([
                $p->name,
                $p->business_type,
                $p->description,
            ])));
            $score = $this->scoreSearchText($queryLower, $queryTokens, $hay, mb_strtolower($p->name));

            return ['item' => $p, 'score' => $score];
        })
            ->filter(fn ($row) => $row['score'] > 0)
            ->sortByDesc('score')
            ->values();

        $scoredCategories = $activeCategories->filter(function (Category $c) use ($queryLower, $queryTokens) {
            $hay = mb_strtolower($c->name.' '.$c->slug.' '.$c->tagline);

            return $this->scoreSearchText($queryLower, $queryTokens, $hay, mb_strtolower($c->name)) > 0;
        })->values();

        $hasExact = $scoredOffers->contains(fn ($r) => $r['score'] >= 50)
            || $scoredPartners->contains(fn ($r) => $r['score'] >= 50);

        $didYouMean = [];
        if (! $hasExact) {
            $candidates = collect()
                ->merge($activeOffers->pluck('title'))
                ->merge($activeOffers->pluck('subcategory'))
                ->merge($activePartners->pluck('name'))
                ->merge($trendingQueries)
                ->filter()
                ->unique();

            $didYouMean = $candidates
                ->map(function (string $term) use ($queryLower) {
                    $termLower = mb_strtolower($term);
                    $bestDist = $this->bestFuzzyDistance($queryLower, $termLower);

                    return ['term' => $term, 'dist' => $bestDist];
                })
                ->filter(fn ($row) => $row['dist'] <= 3)
                ->sortBy('dist')
                ->pluck('term')
                ->take(3)
                ->values()
                ->all();
        }

        $matchedOffers = $scoredOffers->take($limit)->pluck('item')->map($formatOffer)->values();
        $matchedPartners = $scoredPartners->take(4)->pluck('item')->map($formatPartner)->values();

        $alternatives = ($matchedOffers->isEmpty() && $matchedPartners->isEmpty())
            ? $activeOffers->take(4)->map($formatOffer)->values()
            : [];

        return response()->json([
            'query' => $rawQuery,
            'offers' => $matchedOffers,
            'partners' => $matchedPartners,
            'categories' => $scoredCategories,
            'trending_queries' => $trendingQueries,
            'did_you_mean' => $didYouMean,
            'alternatives' => $alternatives,
            'is_fuzzy_match' => ! $hasExact && ($matchedOffers->isNotEmpty() || $matchedPartners->isNotEmpty()),
        ]);
    }

    /**
     * Score exact, substring, prefix, and typo-tolerant fuzzy similarity for Indonesian queries.
     *
     * @param  array<int, string>  $queryTokens
     */
    private function scoreSearchText(string $queryLower, array $queryTokens, string $haystack, string $primaryLower): int
    {
        if ($primaryLower === $queryLower) {
            return 100;
        }
        if (str_starts_with($primaryLower, $queryLower)) {
            return 90;
        }
        if (str_contains($haystack, $queryLower)) {
            return 75;
        }

        $hayTokens = array_values(array_filter(preg_split('/[\s\-\/&,.()]+/', $haystack) ?: []));
        if ($queryTokens === [] || $hayTokens === []) {
            return 0;
        }

        $matchedTokens = 0;
        $fuzzyScore = 0;
        foreach ($queryTokens as $qt) {
            $tokenScore = 0;
            foreach ($hayTokens as $ht) {
                if ($ht === $qt) {
                    $tokenScore = max($tokenScore, 45);
                } elseif (str_starts_with($ht, $qt) || str_contains($ht, $qt)) {
                    $tokenScore = max($tokenScore, 35);
                } elseif (strlen($qt) >= 3 && strlen($ht) >= 3) {
                    $maxDist = strlen($qt) <= 4 ? 1 : 2;
                    $dist = levenshtein($qt, $ht);
                    if ($dist <= $maxDist) {
                        $tokenScore = max($tokenScore, 24 - ($dist * 6));
                    }
                }
            }
            if ($tokenScore > 0) {
                $matchedTokens += 1;
                $fuzzyScore += $tokenScore;
            }
        }

        if ($matchedTokens === count($queryTokens)) {
            return max(25, $fuzzyScore);
        }

        // Single-word typo fallback against multi-word phrase
        if (count($queryTokens) === 1 && $matchedTokens > 0) {
            return $fuzzyScore;
        }

        return 0;
    }

    private function bestFuzzyDistance(string $queryLower, string $termLower): int
    {
        $minDist = levenshtein($queryLower, $termLower);
        $termWords = array_values(array_filter(preg_split('/[\s\-\/&,.()]+/', $termLower) ?: []));
        foreach ($termWords as $word) {
            $d = levenshtein($queryLower, $word);
            if ($d < $minDist) {
                $minDist = $d;
            }
        }

        return $minDist;
    }

    private function canInspectPartnerResource(?\App\Models\User $user, int $partnerId): bool
    {
        if (! $user) {
            return false;
        }
        if ($user->role === 'admin') {
            return true;
        }
        if ($user->role === 'partner_owner') {
            return Partner::where('id', $partnerId)->where('owner_id', $user->id)->exists();
        }
        if ($user->role === 'partner_staff') {
            return PartnerStaff::where('user_id', $user->id)
                ->where('partner_id', $partnerId)
                ->where('is_active', true)
                ->exists();
        }

        return false;
    }

    private function serializeOffer(Offer $offer, bool $isFavorited, ?float $userLat = null, ?float $userLng = null, ?string $cityNeedle = null): array
    {
        $data = $offer->toArray();
        $data['is_favorited'] = $isFavorited;

        if (! empty($data['branches'])) {
            $branches = collect($data['branches'])->map(function (array $branch) use ($userLat, $userLng) {
                if ($userLat !== null && $userLng !== null && isset($branch['latitude'], $branch['longitude']) && $branch['latitude'] !== null && $branch['longitude'] !== null) {
                    $branch['distance_km'] = $this->haversineKm(
                        $userLat,
                        $userLng,
                        (float) $branch['latitude'],
                        (float) $branch['longitude']
                    );
                }

                return $branch;
            });

            $branches = $branches->sort(function (array $a, array $b) use ($userLat, $userLng, $cityNeedle) {
                if ($cityNeedle !== null) {
                    $aHay = mb_strtolower(($a['city'] ?? '') . ' ' . ($a['district'] ?? '') . ' ' . ($a['address'] ?? ''));
                    $bHay = mb_strtolower(($b['city'] ?? '') . ' ' . ($b['district'] ?? '') . ' ' . ($b['address'] ?? ''));
                    $aMatch = str_contains($aHay, $cityNeedle) ? 1 : 0;
                    $bMatch = str_contains($bHay, $cityNeedle) ? 1 : 0;
                    if ($aMatch !== $bMatch) {
                        return $bMatch <=> $aMatch;
                    }
                }
                if ($userLat !== null && $userLng !== null) {
                    return ($a['distance_km'] ?? 999999) <=> ($b['distance_km'] ?? 999999);
                }

                return 0;
            });

            $sortedBranches = $branches->values()->all();
            $data['branches'] = $sortedBranches;
            $data['primary_branch'] = $sortedBranches[0] ?? null;
            $data['nearest_distance_km'] = $sortedBranches[0]['distance_km'] ?? null;
        } else {
            $data['primary_branch'] = null;
            $data['nearest_distance_km'] = null;
        }

        return $data;
    }

    private function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadiusKm = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);

        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) * sin($dLng / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return round($earthRadiusKm * $c, 2);
    }
}
