import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  Cookie,
  CupSoda,
  Filter,
  Layers,
  Leaf,
  MapPin,
  Mic2,
  Search,
  SlidersHorizontal,
  Soup,
  Store,
  Utensils,
  X,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest, fetchLiveOfferStocks } from '../api/client';
import {
  BlueprintCategoryIcon,
  FoodGlyph,
  FunDualTicketEmblem,
  FunTicketsGlyph,
  SpaLotusGlyph,
  WahanaFerrisGlyph,
} from '../components/CategoryIcon';
import { CityDropdown, CustomSelect } from '../components/CustomSelect';
import { OfferCard } from '../components/OfferCard';
import { ListRowSkeleton, OfferCardSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import type { Offer } from '../types/gratoz';

const SUBCATEGORIES: Record<string, string[]> = {
  food: ['Semua', 'Makanan', 'Minuman', 'Camilan', 'Restoran', 'Kafe'],
  fun: ['Semua', 'Karaoke', 'Biliar', 'Wahana', 'Spa & Relaksasi'],
};

type FoodQuickChip = 'semua' | 'menu_gratis' | 'makanan' | 'minuman' | 'camilan' | 'lainnya';

const FOOD_CHIPS: {
  id: FoodQuickChip;
  label: string;
  icon: typeof Utensils | null;
  iconColor: string;
}[] = [
  { id: 'semua', label: 'Semua', icon: null, iconColor: '' },
  { id: 'menu_gratis', label: 'Menu Gratis', icon: Utensils, iconColor: 'text-[#F5B700]' },
  { id: 'makanan', label: 'Makanan', icon: Soup, iconColor: 'text-orange-500' },
  { id: 'minuman', label: 'Minuman', icon: CupSoda, iconColor: 'text-amber-500' },
  { id: 'camilan', label: 'Camilan', icon: Cookie, iconColor: 'text-amber-500' },
  { id: 'lainnya', label: 'Lainnya', icon: Leaf, iconColor: 'text-[#10B981]' },
];

function classifyFoodOffer(offer: Offer): { isDrink: boolean; isSnack: boolean; isMainFood: boolean } {
  const menuText = `${offer.subcategory} ${offer.title} ${offer.partner?.name || ''}`.toLowerCase();
  const isDrink = /minum|kopi|teh|kafe|matcha|jus|es |cold brew/.test(menuText);
  const isSnack = /camil|dimsum|roti|bakery|kue|martabak|burger|kentang|snack|dessert|pisang/.test(menuText);
  return { isDrink, isSnack, isMainFood: !isDrink && !isSnack };
}

type PlaceTypeFilter = 'semua' | 'restoran' | 'kafe' | 'warung' | 'lainnya';
type MenuTypeFilter = 'semua' | 'makanan' | 'minuman' | 'camilan';
type QuotaFilter = 'semua' | 'banyak' | 'terbatas' | 'hampir_habis';
type PeriodFilter = 'semua' | 'hari_ini' | '7_hari' | 'tanggal';

interface FoodFilterState {
  location: string;
  placeType: PlaceTypeFilter;
  menuType: MenuTypeFilter;
  quota: QuotaFilter;
  period: PeriodFilter;
  customDate: string;
}

const DEFAULT_FOOD_FILTER: FoodFilterState = {
  location: 'Semua Kota',
  placeType: 'semua',
  menuType: 'semua',
  quota: 'semua',
  period: 'semua',
  customDate: '',
};

function matchesFoodFilters(
  offer: Offer,
  f: FoodFilterState,
  searchQuery: string,
  ignoreLocation = false
): boolean {
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const hay = `${offer.title} ${offer.partner?.name || ''} ${offer.subcategory} ${offer.benefit_label} ${(offer.branches || []).map((b) => `${b.city} ${b.district || ''} ${b.address}`).join(' ')}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  if (!ignoreLocation && f.location !== 'Semua Kota' && f.location !== '__gps__') {
    const needle = f.location.toLowerCase();
    const hasBranch = (offer.branches || []).some((b) =>
      `${b.city} ${b.district || ''} ${b.address}`.toLowerCase().includes(needle)
    );
    if (!hasBranch) return false;
  }

  const placeText = `${offer.partner?.business_type || ''} ${offer.partner?.name || ''} ${offer.subcategory}`.toLowerCase();
  const isKafe = /kafe|cafe|kopi|coffee|kedai/.test(placeText);
  const isWarung = /warung|bakso|mie|soto|sate|pecel|angkringan/.test(placeText);
  const isResto = /restoran|resto|rumah makan|\brm\b|bistro|grill/.test(placeText);

  if (f.placeType === 'restoran' && !isResto) return false;
  if (f.placeType === 'kafe' && !isKafe) return false;
  if (f.placeType === 'warung' && !isWarung) return false;
  if (f.placeType === 'lainnya' && (isResto || isKafe || isWarung)) return false;

  const { isDrink, isSnack, isMainFood } = classifyFoodOffer(offer);

  if (f.menuType === 'minuman' && !isDrink) return false;
  if (f.menuType === 'camilan' && !isSnack) return false;
  if (f.menuType === 'makanan' && !isMainFood) return false;

  if (f.quota === 'banyak' && offer.quota_remaining <= 20) return false;
  if (f.quota === 'terbatas' && (offer.quota_remaining <= 0 || offer.quota_remaining > 20)) return false;
  if (f.quota === 'hampir_habis' && (offer.quota_remaining <= 0 || offer.quota_remaining > 10)) return false;

  if (f.period !== 'semua') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endsAt = offer.ends_at ? new Date(offer.ends_at) : null;
    if (!endsAt) return false;
    endsAt.setHours(23, 59, 59, 999);

    if (f.period === 'hari_ini') {
      if (endsAt < today) return false;
    } else if (f.period === '7_hari') {
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      nextWeek.setHours(23, 59, 59, 999);
      if (endsAt < today || endsAt > nextWeek) return false;
    } else if (f.period === 'tanggal' && f.customDate) {
      const target = new Date(f.customDate);
      target.setHours(12, 0, 0, 0);
      const startsAt = offer.starts_at ? new Date(offer.starts_at) : null;
      if (startsAt) startsAt.setHours(0, 0, 0, 0);
      if (endsAt < target || (startsAt && startsAt > target)) return false;
    }
  }

  return true;
}

type FunQuickChip = 'semua' | 'karaoke' | 'biliar' | 'wahana' | 'spa';

const FUN_CHIPS: { id: FunQuickChip; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'biliar', label: 'Biliar' },
  { id: 'wahana', label: 'Wahana' },
  { id: 'spa', label: 'Spa & Relaksasi' },
];

function classifyFunOffer(offer: Offer): Exclude<FunQuickChip, 'semua'> {
  const hay = `${offer.subcategory} ${offer.title} ${offer.partner?.name || ''}`.toLowerCase();
  if (/karaoke|nyanyi|ktv|musik/.test(hay)) return 'karaoke';
  if (/biliar|billiard|pool/.test(hay)) return 'biliar';
  if (/wahana|taman|waterpark|splash|main|bioskop|tiket/.test(hay)) return 'wahana';
  if (/spa|relaksasi|pijat|massage|salon/.test(hay)) return 'spa';
  return 'karaoke';
}

function getFunHeroPhoto(chip: FunQuickChip | string): string {
  const key = chip.toLowerCase();
  if (key.includes('biliar')) return '/images/biliar-fun.jpg';
  if (key.includes('wahana')) return '/images/wahana-fun.jpg';
  if (key.includes('spa')) return '/images/spa-lounge.jpg';
  return '/images/karaoke-fun.jpg';
}

function FunChipIcon({ chip, active }: { chip: FunQuickChip; active: boolean }) {
  if (chip === 'karaoke') {
    return <Mic2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#FDE047]' : 'text-violet-600'}`} />;
  }
  if (chip === 'biliar') {
    return (
      <span
        className={`w-3.5 h-3.5 rounded-full text-[8.5px] font-black flex items-center justify-center shrink-0 ${
          active ? 'bg-white text-violet-800' : 'bg-slate-900 text-white'
        }`}
      >
        8
      </span>
    );
  }
  if (chip === 'wahana') {
    return (
      <WahanaFerrisGlyph
        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#FDE047]' : 'text-amber-500'}`}
      />
    );
  }
  return (
    <SpaLotusGlyph
      className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#FDE047]' : 'text-teal-600'}`}
    />
  );
}

interface FunFilterState {
  location: string;
  activity: FunQuickChip;
  quota: QuotaFilter;
  period: PeriodFilter;
  customDate: string;
}

const DEFAULT_FUN_FILTER: FunFilterState = {
  location: 'Semua Kota',
  activity: 'semua',
  quota: 'semua',
  period: 'semua',
  customDate: '',
};

function matchesFunFilters(
  offer: Offer,
  f: FunFilterState,
  searchQuery: string,
  ignoreLocation = false
): boolean {
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const hay = `${offer.title} ${offer.partner?.name || ''} ${offer.subcategory} ${offer.benefit_label} ${(offer.branches || []).map((b) => `${b.city} ${b.district || ''} ${b.address}`).join(' ')}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  if (!ignoreLocation && f.location !== 'Semua Kota' && f.location !== '__gps__') {
    const needle = f.location.toLowerCase();
    const hasBranch = (offer.branches || []).some((b) =>
      `${b.city} ${b.district || ''} ${b.address}`.toLowerCase().includes(needle)
    );
    if (!hasBranch) return false;
  }

  if (f.activity !== 'semua' && classifyFunOffer(offer) !== f.activity) {
    return false;
  }

  if (f.quota === 'banyak' && offer.quota_remaining <= 20) return false;
  if (f.quota === 'terbatas' && (offer.quota_remaining <= 0 || offer.quota_remaining > 20)) return false;
  if (f.quota === 'hampir_habis' && (offer.quota_remaining <= 0 || offer.quota_remaining > 10)) return false;

  if (f.period !== 'semua') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endsAt = offer.ends_at ? new Date(offer.ends_at) : null;
    if (!endsAt) return false;
    endsAt.setHours(23, 59, 59, 999);

    if (f.period === 'hari_ini') {
      if (endsAt < today) return false;
    } else if (f.period === '7_hari') {
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      nextWeek.setHours(23, 59, 59, 999);
      if (endsAt < today || endsAt > nextWeek) return false;
    } else if (f.period === 'tanggal' && f.customDate) {
      const target = new Date(f.customDate);
      target.setHours(12, 0, 0, 0);
      const startsAt = offer.starts_at ? new Date(offer.starts_at) : null;
      if (startsAt) startsAt.setHours(0, 0, 0, 0);
      if (endsAt < target || (startsAt && startsAt > target)) return false;
    }
  }

  return true;
}

function FunHeroBanner({
  compact = false,
  activeChip = 'semua',
}: {
  compact?: boolean;
  activeChip?: FunQuickChip | string;
}) {
  const heroPhoto = getFunHeroPhoto(activeChip);
  return (
    <div
      className={`relative overflow-hidden rounded-3xl text-white flex items-center justify-between shadow-md ${
        compact ? 'px-4 py-4 min-h-[144px]' : 'px-7 py-6 min-h-[168px]'
      }`}
      style={{
        background: 'linear-gradient(125deg, #3B0764 0%, #5B21B6 52%, #7C3AED 100%)',
      }}
    >
      {/* Layered purple/lavender wave ribbons mirroring FOOD hero silhouette */}
      <svg
        viewBox="0 0 380 150"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="46" cy="24" r="56" fill="#C084FC" fillOpacity="0.16" />
        <path
          d="M145 150C215 136 278 106 336 58C354 43 368 28 380 14V150H145Z"
          fill="#9333EA"
          fillOpacity="0.92"
        />
        <path
          d="M206 150C268 135 326 105 380 62V150H206Z"
          fill="#C084FC"
          fillOpacity="0.82"
        />
        <path
          d="M268 150C314 136 352 118 380 96V150H268Z"
          fill="#E9D5FF"
          fillOpacity="0.45"
        />
      </svg>

      {/* Subtle decorative ticket/sparkle silhouette behind left headline */}
      <svg
        width="36"
        height="36"
        viewBox="0 0 24 24"
        fill="none"
        className="absolute bottom-2 left-2 text-white/10 -rotate-12 pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zm12-2c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Left copy matching reference FOOD banner structure */}
      <div className={`relative z-10 ${compact ? 'w-[57%] space-y-1.5' : 'max-w-md space-y-2'}`}>
        <h2
          className={`font-extrabold leading-[1.15] tracking-tight ${
            compact ? 'text-[17px]' : 'text-2xl'
          }`}
        >
          Temukan
          <br />
          Hiburan &amp; Rekreasi
          <br />
          <span className="text-[#FDE047]">Gratis</span> di Sekitarmu
        </h2>
        <p className={`text-violet-100/95 leading-snug ${compact ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>
          Berbagai aktivitas pilihan dari mitra karaoke, biliar, wahana, &amp; spa GRATOZ.
        </p>
      </div>

      {/* Right circular FUN photo + bright sparkle burst */}
      <div className={`relative z-10 shrink-0 flex items-center justify-end ${compact ? 'w-[43%]' : 'w-56'}`}>
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className="absolute -top-2 left-0 text-[#FDE047] pointer-events-none"
          aria-hidden="true"
        >
          <path d="M12 3V9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M5 7L9.5 11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M18.5 5.5L15 10" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        </svg>

        <div
          className={`rounded-full overflow-hidden border-[3px] border-white/90 shadow-[0_14px_26px_-8px_rgba(46,16,101,0.65)] bg-violet-950 ${
            compact ? 'w-[126px] h-[108px] translate-x-2 translate-y-1' : 'w-[168px] h-[138px]'
          }`}
        >
          <img
            src={heroPhoto}
            alt="Hiburan dan rekreasi gratis GRATOZ FUN"
            className="w-full h-full object-cover transition-all duration-300"
          />
        </div>
      </div>
    </div>
  );
}

function FoodHeroBanner({ compact = false }: { compact?: boolean }) {
  if (!compact) {
    return (
      <div
        className="relative overflow-hidden rounded-3xl text-white flex items-center justify-between shadow-[0_14px_32px_-14px_rgba(4,75,47,0.42)] px-10 py-7 min-h-[192px]"
        style={{ background: 'linear-gradient(120deg, #025033 0%, #066E45 56%, #0B8755 100%)' }}
      >
        {/* Sweeping golden-yellow ribbon waves mirroring Desktop FOOD Reference */}
        <svg
          viewBox="0 0 1200 200"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M520 200C690 165 895 108 1200 18V200H520Z"
            fill="#F5B700"
          />
          <path
            d="M680 200C840 168 1015 120 1200 58V200H680Z"
            fill="#FFD23F"
            fillOpacity="0.82"
          />
          <path
            d="M940 200C1050 176 1135 148 1200 116V200H940Z"
            fill="#066E45"
          />
        </svg>

        {/* Left headline */}
        <div className="relative z-10 max-w-[650px] space-y-2.5">
          <h2 className="text-[36px] xl:text-[40px] font-extrabold leading-[1.1] tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
            Temukan Makanan &amp; Minuman
            <br />
            <span className="text-[#FFD23F]">Gratis</span> di Sekitarmu
          </h2>
          <p className="text-[14.5px] text-emerald-50/95 leading-snug font-medium">
            Berbagai menu pilihan dari mitra restoran, warung, dan kafe GRATOZ.
          </p>
        </div>

        {/* Right circular dish cutout + golden burst sparkles */}
        <div className="relative z-10 shrink-0 w-[290px] flex items-center justify-center">
          <svg
            width="42"
            height="42"
            viewBox="0 0 42 42"
            fill="none"
            className="absolute -top-2 left-2 text-[#FFD23F] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M22 4V15" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M7 13L15.5 19.5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M33 9L27 17" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
          </svg>

          <img
            src="/images/member-greeting-dish.png"
            alt="Menu makanan gratis GRATOZ"
            className="w-[216px] h-[216px] object-contain drop-shadow-[0_18px_28px_rgba(2,44,27,0.52)] -my-6 select-none"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-3xl text-white flex items-center justify-between shadow-md px-4 py-4 min-h-[144px]"
      style={{ background: 'linear-gradient(125deg, #024F32 0%, #066E45 55%, #0B7A4B 100%)' }}
    >
      {/* Golden-yellow swoosh waves */}
      <svg
        viewBox="0 0 380 150"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M145 150C215 136 278 106 336 58C354 43 368 28 380 14V150H145Z"
          fill="#F5B700"
        />
        <path
          d="M210 150C272 135 328 106 380 64V150H210Z"
          fill="#FFD23F"
          fillOpacity="0.82"
        />
      </svg>

      {/* Left copy matching reference FOOD banner */}
      <div className="relative z-10 w-[57%] space-y-1.5">
        <h2 className="font-extrabold leading-[1.15] tracking-tight text-[17px]">
          Temukan
          <br />
          Makanan &amp; Minuman
          <br />
          <span className="text-[#FFD23F]">Gratis</span> di Sekitarmu
        </h2>
        <p className="text-emerald-50/95 leading-snug text-[10px]">
          Berbagai menu pilihan dari mitra restoran, warung, dan kafe GRATOZ.
        </p>
      </div>

      {/* Right circular food plate photo + golden burst sparkles */}
      <div className="relative z-10 shrink-0 flex items-center justify-end w-[43%]">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className="absolute -top-2 left-0 text-[#FFD23F] pointer-events-none"
          aria-hidden="true"
        >
          <path d="M12 3V9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M5 7L9.5 11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M18.5 5.5L15 10" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        </svg>

        <div className="rounded-full overflow-hidden border-[3px] border-white/90 shadow-[0_14px_26px_-8px_rgba(3,44,28,0.55)] bg-white w-[126px] h-[108px] translate-x-2 translate-y-1">
          <img
            src="/images/ayam-geprek.jpg"
            alt="Menu makanan gratis GRATOZ"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function CategoryOffersPage() {
  const { slug = 'food' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const {
    user,
    city,
    setCity,
    effectiveCity,
    userCoords,
    isRealtimeActive,
    locationLabel,
    enableRealtimeLocation,
    isMobileView,
  } = useAuth();
  const { showToast } = useToast();

  const isFun = slug === 'fun';
  const isFood = slug === 'food';
  const [subcategory, setSubcategory] = useState('Semua');
  const [foodChip, setFoodChip] = useState<FoodQuickChip>('semua');
  const [funChip, setFunChip] = useState<FunQuickChip>('semua');
  const [appliedFilters, setAppliedFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [draftFilters, setDraftFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [appliedFunFilters, setAppliedFunFilters] = useState<FunFilterState>(DEFAULT_FUN_FILTER);
  const [draftFunFilters, setDraftFunFilters] = useState<FunFilterState>(DEFAULT_FUN_FILTER);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [allFoodPool, setAllFoodPool] = useState<Offer[]>([]);
  const [allFunPool, setAllFunPool] = useState<Offer[]>([]);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => (searchParams.get('q') || '').trim());
  const [sort, setSort] = useState<'featured' | 'nearest' | 'popular' | 'newest'>(() =>
    isRealtimeActive ? 'nearest' : 'featured'
  );
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSubcategory('Semua');
    setFoodChip('semua');
    setFunChip('semua');
    setAppliedFilters({
      ...DEFAULT_FOOD_FILTER,
      location: isRealtimeActive ? '__gps__' : effectiveCity,
    });
    setAppliedFunFilters({
      ...DEFAULT_FUN_FILTER,
      location: isRealtimeActive ? '__gps__' : effectiveCity,
    });
    setShowFilterPanel(false);
  }, [slug]);

  useEffect(() => {
    if (!isFood && !isFun) return;
    apiRequest<{ cities: { name: string }[] }>('/cities')
      .then((res) => setCityOptions(res.cities.map((c) => c.name)))
      .catch(() => {});
  }, [isFood, isFun]);

  useEffect(() => {
    if (!isFood && !isFun) return;
    const qs = new URLSearchParams();
    qs.set('category', isFun ? 'fun' : 'food');
    qs.set('city', 'Semua Kota');
    qs.set('sort', sort);
    if (userCoords) {
      qs.set('lat', String(userCoords.lat));
      qs.set('lng', String(userCoords.lng));
    }
    apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`)
      .then((res) => {
        if (isFun) setAllFunPool(res.offers);
        else setAllFoodPool(res.offers);
      })
      .catch(() => {});
  }, [isFood, isFun, sort, userCoords]);

  useEffect(() => {
    if (isRealtimeActive) {
      setSort((prev) => (prev === 'featured' ? 'nearest' : prev));
    }
  }, [isRealtimeActive]);

  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('category', slug);
        qs.set('city', effectiveCity);
        qs.set('sort', sort);
        if (userCoords) {
          qs.set('lat', String(userCoords.lat));
          qs.set('lng', String(userCoords.lng));
        }
        if (!isFood && !isFun && subcategory !== 'Semua') qs.set('subcategory', subcategory);
        if (isFun && !isMobileView && subcategory !== 'Semua') qs.set('subcategory', subcategory);
        if (debouncedSearch) qs.set('search', debouncedSearch);

        const res = await apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (active) setOffers(res.offers);
      } catch {
        // ignore abort / transient error
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, subcategory, effectiveCity, debouncedSearch, sort, userCoords, isFood, isFun, isMobileView]);

  const filteredFoodOffers = useMemo(() => {
    if (!isFood) return offers;
    return offers.filter((o) => {
      if (!matchesFoodFilters(o, appliedFilters, '', true)) return false;

      const { isDrink, isSnack, isMainFood } = classifyFoodOffer(o);

      if (foodChip === 'semua') return true;
      if (foodChip === 'menu_gratis') {
        return !o.requires_purchase && o.benefit_type === 'free_product' && !isDrink;
      }
      if (foodChip === 'makanan') return isMainFood;
      if (foodChip === 'minuman') return isDrink;
      if (foodChip === 'camilan') return isSnack;
      return Boolean(o.requires_purchase) || o.benefit_type !== 'free_product';
    });
  }, [offers, isFood, foodChip, appliedFilters]);

  const filteredFunOffers = useMemo(() => {
    if (!isFun) return offers;
    return offers.filter((o) => {
      if (!matchesFunFilters(o, appliedFunFilters, '', true)) return false;
      if (!isMobileView) return true;
      if (funChip === 'semua') return true;
      return classifyFunOffer(o) === funChip;
    });
  }, [offers, isFun, isMobileView, funChip, appliedFunFilters]);

  const draftFunPreviewCount = useMemo(() => {
    if (!isFun) return 0;
    const source = allFunPool.length > 0 ? allFunPool : offers;
    return source.filter((o) => matchesFunFilters(o, draftFunFilters, search)).length;
  }, [isFun, allFunPool, offers, draftFunFilters, search]);

  const openFunFilterPanel = () => {
    if (showFilterPanel) {
      setShowFilterPanel(false);
      return;
    }
    setDraftFunFilters({
      ...appliedFunFilters,
      location: isRealtimeActive ? '__gps__' : effectiveCity,
    });
    setShowFilterPanel(true);
  };

  const applyDraftFunFilters = () => {
    setAppliedFunFilters(draftFunFilters);
    if (draftFunFilters.location === '__gps__') {
      enableRealtimeLocation();
    } else if (draftFunFilters.location !== effectiveCity || isRealtimeActive) {
      setCity(draftFunFilters.location);
    }
    setFunChip(draftFunFilters.activity);
    setShowFilterPanel(false);
  };

  const resetDraftFunFilters = () => {
    setDraftFunFilters({ ...DEFAULT_FUN_FILTER });
  };

  const draftPreviewCount = useMemo(() => {
    if (!isFood) return 0;
    const source = allFoodPool.length > 0 ? allFoodPool : offers;
    return source.filter((o) => matchesFoodFilters(o, draftFilters, search)).length;
  }, [isFood, allFoodPool, offers, draftFilters, search]);

  const openFilterPanel = () => {
    if (showFilterPanel) {
      setShowFilterPanel(false);
      return;
    }
    setDraftFilters({
      ...appliedFilters,
      location: isRealtimeActive ? '__gps__' : effectiveCity,
    });
    setShowFilterPanel(true);
  };

  const applyDraftFilters = () => {
    setAppliedFilters(draftFilters);
    if (draftFilters.location === '__gps__') {
      enableRealtimeLocation();
    } else if (draftFilters.location !== effectiveCity || isRealtimeActive) {
      setCity(draftFilters.location);
    }
    setShowFilterPanel(false);
  };

  const resetDraftFilters = () => {
    setDraftFilters({ ...DEFAULT_FOOD_FILTER });
  };

  const offerIdsKey = useMemo(
    () => offers.map((o) => o.id).sort((a, b) => a - b).join(','),
    [offers]
  );

  useEffect(() => {
    if (!offerIdsKey) return;
    const ids = offerIdsKey.split(',').map(Number).filter((n) => n > 0);
    if (ids.length === 0) return;
    let active = true;
    const syncStocks = async () => {
      try {
        const stocks = await fetchLiveOfferStocks(ids);
        if (!active || stocks.length === 0) return;
        const stockMap = new Map(stocks.map((s) => [s.id, s]));
        setOffers((prev) =>
          prev.map((o) => {
            const live = stockMap.get(o.id);
            return live
              ? {
                  ...o,
                  quota_total: live.quota_total,
                  quota_remaining: live.quota_remaining,
                  claimed_new_count: live.claimed_new_count,
                  claimed_returning_count: live.claimed_returning_count,
                  status: live.status,
                }
              : o;
          })
        );
      } catch {
        // silent background stock sync
      }
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncStocks();
      }
    }, 20_000);
    const onFocus = () => void syncStocks();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [offerIdsKey]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Menyimpan Favorit',
      });
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      setOffers((prev) =>
        prev.map((o) => (o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o))
      );
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  if (slug !== 'food' && slug !== 'fun') {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Kategori Segera Hadir</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Saat ini kategori yang aktif adalah GRATOZ FOOD dan GRATOZ FUN.
        </p>
        <Link to="/categories" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Kembali ke Kategori
        </Link>
      </div>
    );
  }

  // Dedicated Blueprint Mobile FUN Experience mirroring FOOD layout in purple theme
  if (isFun && isMobileView) {
    const locationTitle = isRealtimeActive
      ? locationLabel
      : city === 'Semua Kota'
      ? 'Semua Tempat'
      : city;
    const sortLabel =
      sort === 'nearest'
        ? 'Terdekat'
        : sort === 'popular'
        ? 'Terpopuler'
        : sort === 'newest'
        ? 'Terbaru'
        : 'Unggulan';
    const hasExtraFilter =
      appliedFunFilters.activity !== 'semua' ||
      appliedFunFilters.quota !== 'semua' ||
      appliedFunFilters.period !== 'semua';

    const funPillCls = (active: boolean) =>
      `px-2.5 py-1.5 rounded-full text-[10.5px] font-bold whitespace-nowrap transition cursor-pointer ${
        active
          ? 'bg-violet-700 text-white shadow-2xs'
          : 'bg-[#F3F0F9] text-slate-700 hover:bg-violet-100/70'
      }`;

    return (
      <div className="flex-1 bg-[#F7F5FB]">
        {/* Custom clean mobile FUN header replacing global GRATOZ header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-violet-100/80 px-3 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              aria-label="Kembali ke Beranda"
              className="w-8 h-8 rounded-full hover:bg-violet-50 flex items-center justify-center text-[#4C1D95] shrink-0"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </Link>
            <FunDualTicketEmblem className="w-8 h-8 shrink-0" />
            <div className="min-w-0 leading-tight">
              <h1 className="text-[15px] font-extrabold text-[#4C1D95] tracking-tight">FUN</h1>
              <p className="text-[9.5px] font-medium text-slate-500 truncate">
                Hiburan dan Rekreasi Gratis
              </p>
            </div>
          </div>

          <CityDropdown compact accent="violet" />
        </header>

        <div className="px-3.5 py-3 space-y-3">
          <FunHeroBanner compact activeChip={funChip} />

          {/* Search bar + Filter button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari hiburan, nama mitra, atau lokasi..."
                className="w-full pl-9 pr-7 py-2.5 rounded-2xl bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-600"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={openFunFilterPanel}
              className={`gratoz-press px-3 py-2.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                showFilterPanel || hasExtraFilter
                  ? 'bg-violet-50 border-violet-500/50 text-violet-700'
                  : 'bg-white border-slate-200/90 text-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
          </div>

          {/* Filter Penawaran Panel (Purple FUN theme) */}
          {showFilterPanel && (
            <div className="gratoz-pop bg-[#F8F5FD] rounded-3xl border border-violet-200/80 p-3.5 space-y-3 shadow-lg">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-violet-700" />
                  <h2 className="text-[14px] font-extrabold text-slate-900">Filter Penawaran</h2>
                </div>
                <button
                  type="button"
                  onClick={resetDraftFunFilters}
                  className="text-xs font-bold text-violet-700 underline underline-offset-2 cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-violet-100 p-3 space-y-3">
                {/* 1. Lokasi */}
                <div className="flex items-center gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight">
                    <MapPin className="w-3.5 h-3.5 text-[#4C1D95] shrink-0" />
                    <span>Lokasi</span>
                  </span>
                  <div className="relative flex-1 min-w-0">
                    <select
                      value={draftFunFilters.location}
                      onChange={(e) =>
                        setDraftFunFilters((prev) => ({ ...prev, location: e.target.value }))
                      }
                      aria-label="Pilih lokasi"
                      className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-violet-600"
                    >
                      <option value="Semua Kota">Semua Lokasi</option>
                      <option value="__gps__">Terdekat (GPS Real-Time)</option>
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* 2. Jenis Aktivitas */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1.5">
                    <FunTicketsGlyph className="w-3.5 h-3.5 text-[#4C1D95] shrink-0" cutoutColor="#FFFFFF" />
                    <span>Aktivitas</span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                    {FUN_CHIPS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFunFilters((prev) => ({ ...prev, activity: opt.id }))
                        }
                        className={funPillCls(draftFunFilters.activity === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Ketersediaan Kuota */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1">
                    <Layers className="w-3.5 h-3.5 text-[#4C1D95] shrink-0" />
                    <span>Ketersediaan Kuota</span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'banyak', label: 'Masih Banyak' },
                        { id: 'terbatas', label: 'Terbatas (≤ 20)' },
                        { id: 'hampir_habis', label: 'Hampir Habis' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFunFilters((prev) => ({ ...prev, quota: opt.id }))
                        }
                        className={funPillCls(draftFunFilters.quota === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Periode Berlaku */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#4C1D95] shrink-0" />
                    <span>Periode Berlaku</span>
                  </span>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="relative">
                      <select
                        value={draftFunFilters.period}
                        onChange={(e) =>
                          setDraftFunFilters((prev) => ({
                            ...prev,
                            period: e.target.value as PeriodFilter,
                          }))
                        }
                        aria-label="Pilih periode berlaku"
                        className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-violet-600"
                      >
                        <option value="semua">Semua Periode</option>
                        <option value="hari_ini">Hari Ini</option>
                        <option value="7_hari">7 Hari ke Depan</option>
                        <option value="tanggal">Pilih Tanggal</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFunFilters((prev) => ({ ...prev, period: 'hari_ini' }))
                        }
                        className={funPillCls(draftFunFilters.period === 'hari_ini')}
                      >
                        Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFunFilters((prev) => ({ ...prev, period: '7_hari' }))
                        }
                        className={funPillCls(draftFunFilters.period === '7_hari')}
                      >
                        7 Hari ke Depan
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFunFilters((prev) => ({ ...prev, period: 'tanggal' }))
                        }
                        className={`${funPillCls(draftFunFilters.period === 'tanggal')} inline-flex items-center gap-1`}
                      >
                        <span>Pilih Tanggal</span>
                        <Calendar className="w-3 h-3" />
                      </button>
                    </div>

                    {draftFunFilters.period === 'tanggal' && (
                      <input
                        type="date"
                        value={draftFunFilters.customDate}
                        onChange={(e) =>
                          setDraftFunFilters((prev) => ({ ...prev, customDate: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-violet-600"
                      />
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={applyDraftFunFilters}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#6D28D9] hover:to-[#5B21B6] text-white font-extrabold text-[13px] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span className="w-5 h-5 rounded-full bg-white text-violet-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
                <span>Terapkan Filter ({draftFunPreviewCount} Penawaran)</span>
              </button>
            </div>
          )}

          {/* Colorful Horizontal FUN Subcategory Chips */}
          <div className="gratoz-snap-x flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-3.5 px-3.5">
            {FUN_CHIPS.map((chip) => {
              const active = funChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFunChip(chip.id)}
                  className={`gratoz-snap-item gratoz-press px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-violet-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200/85 text-slate-800 hover:bg-violet-50/70'
                  }`}
                >
                  {chip.id !== 'semua' && <FunChipIcon chip={chip.id} active={active} />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {/* Count + Sort row */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <p className="text-[11.5px] font-bold text-slate-800 truncate min-w-0">
              <span className="text-violet-700 font-extrabold">{filteredFunOffers.length}</span>{' '}
              Penawaran FUN di {locationTitle}
            </p>
            <div className="relative shrink-0 flex items-center gap-1 text-[11px]">
              <span className="text-slate-500 font-medium">Urutkan:</span>
              <select
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as 'featured' | 'nearest' | 'popular' | 'newest')
                }
                aria-label="Urutkan penawaran FUN"
                className="appearance-none bg-transparent pr-4 font-extrabold text-violet-700 cursor-pointer focus:outline-none"
              >
                <option value="nearest">Terdekat</option>
                <option value="featured">Unggulan</option>
                <option value="popular">Terpopuler</option>
                <option value="newest">Terbaru</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-violet-700 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
              <span className="sr-only">{sortLabel}</span>
            </div>
          </div>

          {/* Full-bleed left-photo FUN offer cards (matching FOOD layout, purple theme) */}
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <ListRowSkeleton key={i} />
              ))}
            </div>
          ) : filteredFunOffers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-violet-200/70 p-6 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-700 flex items-center justify-center mx-auto">
                <FunTicketsGlyph className="w-6 h-6" cutoutColor="#F5F3FF" />
              </div>
              <p className="font-bold text-sm text-slate-900">Penawaran FUN tidak ditemukan</p>
              <p className="text-xs text-slate-500">
                Coba pilih chip <strong>Semua</strong> atau tampilkan <strong>Semua Tempat</strong>.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFunChip('semua');
                    setAppliedFunFilters({ ...DEFAULT_FUN_FILTER });
                    setSearch('');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-violet-700 text-white text-xs font-bold cursor-pointer"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={() => setCity('Semua Kota')}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Semua Tempat
                </button>
              </div>
            </div>
          ) : (
            <div
              key={`fun-${funChip}-${appliedFunFilters.activity}-${appliedFunFilters.quota}-${appliedFunFilters.period}-${sort}`}
              className="gratoz-page-enter space-y-2.5"
            >
              {filteredFunOffers.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="food_list"
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Dedicated Desktop FOOD Experience matching Reference Screenshot
  if (isFood && !isMobileView) {
    const locationTitle = isRealtimeActive
      ? locationLabel
      : city === 'Semua Kota'
      ? 'Semua Tempat'
      : city;
    const hasExtraFilter =
      appliedFilters.placeType !== 'semua' ||
      appliedFilters.menuType !== 'semua' ||
      appliedFilters.quota !== 'semua' ||
      appliedFilters.period !== 'semua';

    const pillCls = (active: boolean) =>
      `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
        active
          ? 'bg-[#044B2F] text-white shadow-2xs'
          : 'bg-[#F1F3F5] text-slate-700 hover:bg-slate-200/80'
      }`;

    return (
      <div className="max-w-7xl mx-auto w-full px-6 py-5 space-y-5 flex-1">
        {/* Category Header Row */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Kembali ke Beranda"
            className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-center text-[#044B2F] transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
          </Link>
          <BlueprintCategoryIcon slug="food" size={44} />
          <div className="leading-tight">
            <h1 className="text-[24px] font-extrabold text-[#065F3B] tracking-tight">FOOD</h1>
            <p className="text-xs font-medium text-slate-600">Makanan dan Minuman Gratis</p>
          </div>
        </div>

        {/* Wide Desktop Hero Banner */}
        <FoodHeroBanner />

        {/* Full-width Search Bar + Outlined Filter Pill */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu, nama mitra, atau lokasi..."
              className="w-full pl-11 pr-9 py-3 rounded-full bg-white border border-slate-200/95 shadow-2xs text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={openFilterPanel}
            className={`gratoz-press px-6 py-3 rounded-full border-[1.5px] text-sm font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition ${
              showFilterPanel || hasExtraFilter
                ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                : 'bg-white border-[#0B7A4B]/70 text-[#044B2F] hover:bg-emerald-50/70'
            }`}
          >
            <Filter className="w-4 h-4 stroke-[2.2]" />
            <span>Filter</span>
          </button>
        </div>

        {/* Desktop Filter Penawaran Panel */}
        {showFilterPanel && (
          <div className="gratoz-pop bg-[#F7FAF8] rounded-3xl border border-emerald-200/80 p-5 space-y-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0B7A4B]" />
                <h2 className="text-sm font-extrabold text-slate-900">Filter Penawaran FOOD</h2>
              </div>
              <button
                type="button"
                onClick={resetDraftFilters}
                className="text-xs font-bold text-[#0B7A4B] underline underline-offset-2 cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <span className="w-[100px] shrink-0 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#044B2F]" />
                  Lokasi
                </span>
                <div className="relative flex-1 min-w-0">
                  <select
                    value={draftFilters.location}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({ ...prev, location: e.target.value }))
                    }
                    className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                  >
                    <option value="Semua Kota">Semua Lokasi</option>
                    <option value="__gps__">Terdekat (GPS Real-Time)</option>
                    {cityOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-[100px] shrink-0 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#044B2F]" />
                  Periode
                </span>
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'hari_ini', label: 'Hari Ini' },
                      { id: '7_hari', label: '7 Hari' },
                      { id: 'tanggal', label: 'Tanggal' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftFilters((prev) => ({ ...prev, period: opt.id }))}
                      className={pillCls(draftFilters.period === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {draftFilters.period === 'tanggal' && (
                    <input
                      type="date"
                      value={draftFilters.customDate}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, customDate: e.target.value }))
                      }
                      className="px-3 py-1 rounded-full border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-[100px] shrink-0 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 pt-1.5">
                  <Store className="w-3.5 h-3.5 text-[#044B2F]" />
                  Jenis Tempat
                </span>
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'restoran', label: 'Restoran' },
                      { id: 'kafe', label: 'Kafe' },
                      { id: 'warung', label: 'Warung' },
                      { id: 'lainnya', label: 'Lainnya' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftFilters((prev) => ({ ...prev, placeType: opt.id }))}
                      className={pillCls(draftFilters.placeType === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-[100px] shrink-0 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 pt-1.5">
                  <Utensils className="w-3.5 h-3.5 text-[#044B2F]" />
                  Jenis Menu
                </span>
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'makanan', label: 'Makanan' },
                      { id: 'minuman', label: 'Minuman' },
                      { id: 'camilan', label: 'Camilan' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftFilters((prev) => ({ ...prev, menuType: opt.id }))}
                      className={pillCls(draftFilters.menuType === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-2 flex items-center gap-3 pt-1 border-t border-slate-100">
                <span className="w-[100px] shrink-0 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#044B2F]" />
                  Kuota
                </span>
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'banyak', label: 'Masih Banyak' },
                      { id: 'terbatas', label: 'Terbatas (≤ 20)' },
                      { id: 'hampir_habis', label: 'Hampir Habis' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftFilters((prev) => ({ ...prev, quota: opt.id }))}
                      className={pillCls(draftFilters.quota === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={applyDraftFilters}
                  className="gratoz-press px-6 py-2.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-xs shadow-sm inline-flex items-center gap-2 cursor-pointer shrink-0 transition"
                >
                  <span className="w-4 h-4 rounded-full bg-[#044B2F] text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Terapkan Filter ({draftPreviewCount} Penawaran)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subcategory Pill Strip */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {FOOD_CHIPS.map((chip) => {
            const active = foodChip === chip.id;
            const Icon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFoodChip(chip.id)}
                className={`gratoz-press px-5 py-2.5 rounded-full text-[13px] font-bold whitespace-nowrap inline-flex items-center gap-2 shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#0E8352] to-[#044B2F] text-white shadow-sm'
                    : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/50 hover:border-emerald-200'
                }`}
              >
                {Icon && (
                  <Icon className={`w-4 h-4 ${active ? 'text-[#FFD23F]' : chip.iconColor}`} />
                )}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        {/* Count + Sort Row */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <p className="text-[15px] font-bold text-slate-800">
            <span className="text-[#0B7A4B] font-extrabold">{filteredFoodOffers.length}</span>{' '}
            Penawaran FOOD di {locationTitle}
          </p>
          <div className="relative flex items-center gap-1.5 text-[14px]">
            <span className="text-slate-600 font-medium">Urutkan:</span>
            <select
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as 'featured' | 'nearest' | 'popular' | 'newest')
              }
              aria-label="Urutkan penawaran FOOD"
              className="appearance-none bg-transparent pr-5 font-extrabold text-[#065F3B] cursor-pointer focus:outline-none"
            >
              <option value="nearest">Terdekat</option>
              <option value="featured">Unggulan</option>
              <option value="popular">Terpopuler</option>
              <option value="newest">Terbaru</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#065F3B] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 2-Column Horizontal FOOD Offer Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <ListRowSkeleton key={i} />
            ))}
          </div>
        ) : filteredFoodOffers.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
              <FoodGlyph className="w-6 h-6" />
            </div>
            <p className="font-bold text-base text-slate-900">Penawaran FOOD tidak ditemukan</p>
            <p className="text-xs text-slate-500">
              Coba pilih chip <strong>Semua</strong> atau tampilkan <strong>Semua Tempat</strong>.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFoodChip('semua');
                  setAppliedFilters({ ...DEFAULT_FOOD_FILTER });
                  setSearch('');
                }}
                className="px-4 py-2 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
              >
                Reset Filter
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className="px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Semua Tempat
              </button>
            </div>
          </div>
        ) : (
          <div
            key={`desktop-food-${foodChip}-${appliedFilters.placeType}-${appliedFilters.menuType}-${appliedFilters.quota}-${appliedFilters.period}-${sort}`}
            className="gratoz-page-enter grid grid-cols-2 gap-4"
          >
            {filteredFoodOffers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout="desktop_food_list"
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Dedicated Blueprint Mobile FOOD Experience matching Reference Image
  if (isFood && isMobileView) {
    const locationTitle = isRealtimeActive
      ? locationLabel
      : city === 'Semua Kota'
      ? 'Semua Tempat'
      : city;
    const sortLabel =
      sort === 'nearest'
        ? 'Terdekat'
        : sort === 'popular'
        ? 'Terpopuler'
        : sort === 'newest'
        ? 'Terbaru'
        : 'Unggulan';
    const hasExtraFilter =
      appliedFilters.placeType !== 'semua' ||
      appliedFilters.menuType !== 'semua' ||
      appliedFilters.quota !== 'semua' ||
      appliedFilters.period !== 'semua';

    const pillCls = (active: boolean) =>
      `px-2.5 py-1.5 rounded-full text-[10.5px] font-bold whitespace-nowrap transition cursor-pointer ${
        active
          ? 'bg-[#044B2F] text-white shadow-2xs'
          : 'bg-[#F1F3F5] text-slate-700 hover:bg-slate-200/80'
      }`;

    return (
      <div className="flex-1 bg-[#F7F9F8]">
        {/* Custom clean mobile FOOD header replacing global GRATOZ header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              aria-label="Kembali ke Beranda"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] shrink-0"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </Link>
            <BlueprintCategoryIcon slug="food" size={32} />
            <div className="min-w-0 leading-tight">
              <h1 className="text-[15px] font-extrabold text-[#044B2F] tracking-tight">FOOD</h1>
              <p className="text-[9.5px] font-medium text-slate-500 truncate">
                Makanan dan Minuman Gratis
              </p>
            </div>
          </div>

          <CityDropdown compact />
        </header>

        <div className="px-3.5 py-3 space-y-3">
          <FoodHeroBanner compact />

          {/* Search bar + Filter button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari menu, nama mitra, atau lokasi..."
                className="w-full pl-9 pr-7 py-2.5 rounded-2xl bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={openFilterPanel}
              className={`gratoz-press px-3 py-2.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                showFilterPanel || hasExtraFilter
                  ? 'bg-emerald-50 border-[#0B7A4B]/50 text-[#0B7A4B]'
                  : 'bg-white border-slate-200/90 text-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
          </div>

          {/* Filter Penawaran Panel matching Reference Screenshot */}
          {showFilterPanel && (
            <div className="gratoz-pop bg-[#F7FAF8] rounded-3xl border border-emerald-200/70 p-3.5 space-y-3 shadow-lg">
              {/* Panel Header */}
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#0B7A4B]" />
                  <h2 className="text-[14px] font-extrabold text-slate-900">Filter Penawaran</h2>
                </div>
                <button
                  type="button"
                  onClick={resetDraftFilters}
                  className="text-xs font-bold text-[#0B7A4B] underline underline-offset-2 cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {/* Inner white filter rows card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3 space-y-3">
                {/* 1. Lokasi */}
                <div className="flex items-center gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight">
                    <MapPin className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <span>Lokasi</span>
                  </span>
                  <div className="relative flex-1 min-w-0">
                    <select
                      value={draftFilters.location}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, location: e.target.value }))
                      }
                      aria-label="Pilih lokasi"
                      className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                    >
                      <option value="Semua Kota">Semua Lokasi</option>
                      <option value="__gps__">Terdekat (GPS Real-Time)</option>
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* 2. Jenis Tempat */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1.5">
                    <Store className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <span>Jenis Tempat</span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'restoran', label: 'Restoran' },
                        { id: 'kafe', label: 'Kafe' },
                        { id: 'warung', label: 'Warung' },
                        { id: 'lainnya', label: 'Lainnya' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, placeType: opt.id }))
                        }
                        className={pillCls(draftFilters.placeType === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Jenis Menu */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1.5">
                    <Utensils className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <span>Jenis Menu</span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'makanan', label: 'Makanan' },
                        { id: 'minuman', label: 'Minuman' },
                        { id: 'camilan', label: 'Camilan' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, menuType: opt.id }))
                        }
                        className={pillCls(draftFilters.menuType === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Ketersediaan Kuota */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1">
                    <Layers className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <span>Ketersediaan Kuota</span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'banyak', label: 'Masih Banyak' },
                        { id: 'terbatas', label: 'Terbatas (≤ 20)' },
                        { id: 'hampir_habis', label: 'Hampir Habis' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, quota: opt.id }))
                        }
                        className={pillCls(draftFilters.quota === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Periode Berlaku */}
                <div className="flex items-start gap-2.5">
                  <span className="w-[82px] shrink-0 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5 leading-tight pt-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <span>Periode Berlaku</span>
                  </span>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="relative">
                      <select
                        value={draftFilters.period}
                        onChange={(e) =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            period: e.target.value as PeriodFilter,
                          }))
                        }
                        aria-label="Pilih periode berlaku"
                        className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                      >
                        <option value="semua">Semua Periode</option>
                        <option value="hari_ini">Hari Ini</option>
                        <option value="7_hari">7 Hari ke Depan</option>
                        <option value="tanggal">Pilih Tanggal</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, period: 'hari_ini' }))
                        }
                        className={pillCls(draftFilters.period === 'hari_ini')}
                      >
                        Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, period: '7_hari' }))
                        }
                        className={pillCls(draftFilters.period === '7_hari')}
                      >
                        7 Hari ke Depan
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, period: 'tanggal' }))
                        }
                        className={`${pillCls(draftFilters.period === 'tanggal')} inline-flex items-center gap-1`}
                      >
                        <span>Pilih Tanggal</span>
                        <Calendar className="w-3 h-3" />
                      </button>
                    </div>

                    {draftFilters.period === 'tanggal' && (
                      <input
                        type="date"
                        value={draftFilters.customDate}
                        onChange={(e) =>
                          setDraftFilters((prev) => ({ ...prev, customDate: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Golden-yellow apply CTA button matching reference image */}
              <button
                type="button"
                onClick={applyDraftFilters}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-[13px] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
                <span>Terapkan Filter ({draftPreviewCount} Penawaran)</span>
              </button>
            </div>
          )}

          {/* Colorful Horizontal Subcategory Chips */}
          <div className="gratoz-snap-x flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-3.5 px-3.5">
            {FOOD_CHIPS.map((chip) => {
              const active = foodChip === chip.id;
              const Icon = chip.icon;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFoodChip(chip.id)}
                  className={`gratoz-snap-item gratoz-press px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-[#0B7A4B] text-white shadow-xs'
                      : 'bg-white border border-slate-200/85 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {Icon && (
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FFD23F]' : chip.iconColor}`} />
                  )}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {/* Count + Sort row */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <p className="text-[11.5px] font-bold text-slate-800 truncate min-w-0">
              <span className="text-[#0B7A4B] font-extrabold">{filteredFoodOffers.length}</span>{' '}
              Penawaran FOOD di {locationTitle}
            </p>
            <div className="relative shrink-0 flex items-center gap-1 text-[11px]">
              <span className="text-slate-500 font-medium">Urutkan:</span>
              <select
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as 'featured' | 'nearest' | 'popular' | 'newest')
                }
                aria-label="Urutkan penawaran FOOD"
                className="appearance-none bg-transparent pr-4 font-extrabold text-[#0B7A4B] cursor-pointer focus:outline-none"
              >
                <option value="nearest">Terdekat</option>
                <option value="featured">Unggulan</option>
                <option value="popular">Terpopuler</option>
                <option value="newest">Terbaru</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#0B7A4B] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
              <span className="sr-only">{sortLabel}</span>
            </div>
          </div>

          {/* Full-bleed left-photo FOOD offer cards */}
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <ListRowSkeleton key={i} />
              ))}
            </div>
          ) : filteredFoodOffers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                <FoodGlyph className="w-5 h-5" />
              </div>
              <p className="font-bold text-sm text-slate-900">Penawaran FOOD tidak ditemukan</p>
              <p className="text-xs text-slate-500">
                Coba pilih chip <strong>Semua</strong> atau tampilkan <strong>Semua Tempat</strong>.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFoodChip('semua');
                    setAppliedFilters({ ...DEFAULT_FOOD_FILTER });
                    setSearch('');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={() => setCity('Semua Kota')}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Semua Tempat
                </button>
              </div>
            </div>
          ) : (
            <div
              key={`food-${foodChip}-${appliedFilters.placeType}-${appliedFilters.menuType}-${appliedFilters.quota}-${appliedFilters.period}-${sort}`}
              className="gratoz-page-enter space-y-2.5"
            >
              {filteredFoodOffers.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="food_list"
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const chips = SUBCATEGORIES[slug] || ['Semua'];

  return (
    <div className={`max-w-7xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-5 space-y-5'}`}>
      {/* Header Banner */}
      {isFood ? (
        <FoodHeroBanner />
      ) : (
        <FunHeroBanner activeChip={subcategory} />
      )}

      {/* Filter & Search Bar */}
      <div className={`flex ${isMobileView ? 'flex-col gap-2.5' : 'flex-row items-center justify-between gap-3'}`}>
        <div className="gratoz-snap-x flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setSubcategory(chip)}
              className={`gratoz-snap-item px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                subcategory === chip
                  ? isFun
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-[#0B7A4B] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari di ${slug.toUpperCase()}...`}
              className={`w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none ${isFun ? 'focus:border-violet-600' : 'focus:border-[#0B7A4B]'}`}
            />
          </div>
          <CustomSelect
            value={sort}
            onChange={(val) => setSort(val as 'featured' | 'nearest' | 'popular' | 'newest')}
            ariaLabel="Urutkan penawaran"
            align="right"
            size="sm"
            className="w-40 shrink-0"
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            options={[
              { value: 'nearest', label: 'Terdekat (GPS)' },
              { value: 'featured', label: 'Unggulan' },
              { value: 'popular', label: 'Terpopuler' },
              { value: 'newest', label: 'Terbaru' },
            ]}
          />
        </div>
      </div>

      {/* Offers Grid / List */}
      {loading ? (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {[1, 2, 3].map((i) => (
            <OfferCardSkeleton key={i} />
          ))}
        </div>
      ) : (isFood ? filteredFoodOffers : offers).length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2.5 shadow-xs">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${isFun ? 'bg-violet-50 text-violet-600' : 'bg-slate-100 text-slate-400'}`}>
              {isFun ? (
                <FunTicketsGlyph className="w-6 h-6" cutoutColor="#F5F3FF" />
              ) : (
                <FoodGlyph className="w-6 h-6" />
              )}
            </div>
            <p className="font-bold text-slate-800">Penawaran tidak ditemukan</p>
            <p className="text-xs text-slate-500">Coba ubah filter subkategori atau kata kunci pencarian.</p>
          </div>
        </div>
      ) : (
        <div key={`${slug}-${subcategory}-${sort}`} className={`gratoz-page-enter grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {(isFood ? filteredFoodOffers : offers).map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              layout={isMobileView ? 'row' : 'grid'}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
