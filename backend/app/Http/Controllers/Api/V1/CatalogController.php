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

        $branches = PartnerBranch::where('is_active', true)
            ->whereHas('partner', fn ($q) => $q->where('status', 'active'))
            ->withCount([
                'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
            ])
            ->get()
            ->filter(fn (PartnerBranch $b) => $b->active_offers_count > 0);

        $grouped = $branches->groupBy('city')->map(function ($cityBranches, $cityName) {
            $districts = $cityBranches->pluck('district')
                ->filter()
                ->unique()
                ->take(3)
                ->values()
                ->all();

            return [
                'name' => $cityName,
                'branches_count' => $cityBranches->count(),
                'offers_count' => (int) $cityBranches->sum('active_offers_count'),
                'districts' => $districts,
            ];
        })->values();

        if ($search !== '') {
            $grouped = $grouped->filter(function (array $item) use ($search) {
                if (str_contains(mb_strtolower($item['name']), $search)) {
                    return true;
                }
                foreach ($item['districts'] as $dist) {
                    if (str_contains(mb_strtolower($dist), $search)) {
                        return true;
                    }
                }
                return false;
            })->values();
        }

        return response()->json([
            'cities' => $grouped->sortBy('name')->values(),
        ]);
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
            'eligibility' => $eligibility,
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
