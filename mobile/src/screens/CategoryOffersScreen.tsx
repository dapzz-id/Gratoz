import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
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
  LocateFixed,
  MapPin,
  Mic2,
  Search,
  SlidersHorizontal,
  Soup,
  Store,
  Utensils,
  X,
} from 'lucide-react-native';
import { apiRequest, fetchLiveOfferStocks } from '../api/client';
import {
  BlueprintCategoryIcon,
  FunDualTicketEmblem,
  FunTicketsGlyph,
  SpaLotusGlyph,
  WahanaFerrisGlyph,
} from '../components/CategoryIcon';
import { CityPickerModal } from '../components/CityPickerModal';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Offer } from '../types/gratoz';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'CategoryOffers'>;

type FoodQuickChip =
  | 'semua'
  | 'menu_gratis'
  | 'makanan'
  | 'minuman'
  | 'camilan'
  | 'lainnya';
type FunQuickChip = 'semua' | 'karaoke' | 'biliar' | 'wahana' | 'spa';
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

interface FunFilterState {
  location: string;
  activity: FunQuickChip;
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

const DEFAULT_FUN_FILTER: FunFilterState = {
  location: 'Semua Kota',
  activity: 'semua',
  quota: 'semua',
  period: 'semua',
  customDate: '',
};

const FOOD_CHIPS: {
  id: FoodQuickChip;
  label: string;
  Icon: typeof Utensils | null;
  iconColor: string;
}[] = [
  { id: 'semua', label: 'Semua', Icon: null, iconColor: '' },
  { id: 'menu_gratis', label: 'Menu Gratis', Icon: Utensils, iconColor: '#F5B700' },
  { id: 'makanan', label: 'Makanan', Icon: Soup, iconColor: '#F97316' },
  { id: 'minuman', label: 'Minuman', Icon: CupSoda, iconColor: '#F59E0B' },
  { id: 'camilan', label: 'Camilan', Icon: Cookie, iconColor: '#F59E0B' },
  { id: 'lainnya', label: 'Lainnya', Icon: Leaf, iconColor: '#10B981' },
];

const FUN_CHIPS: { id: FunQuickChip; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'biliar', label: 'Biliar' },
  { id: 'wahana', label: 'Wahana' },
  { id: 'spa', label: 'Spa & Relaksasi' },
];

function classifyFoodOffer(offer: Offer): {
  isDrink: boolean;
  isSnack: boolean;
  isMainFood: boolean;
} {
  const menuText = `${offer.subcategory} ${offer.title} ${
    offer.partner?.name || ''
  }`.toLowerCase();
  const isDrink = /minum|kopi|teh|kafe|matcha|jus|es |cold brew/.test(menuText);
  const isSnack =
    /camil|dimsum|roti|bakery|kue|martabak|burger|kentang|snack|dessert|pisang/.test(
      menuText
    );
  return { isDrink, isSnack, isMainFood: !isDrink && !isSnack };
}

function classifyFunOffer(offer: Offer): Exclude<FunQuickChip, 'semua'> {
  const hay = `${offer.subcategory} ${offer.title} ${
    offer.partner?.name || ''
  }`.toLowerCase();
  if (/karaoke|nyanyi|ktv|musik/.test(hay)) return 'karaoke';
  if (/biliar|billiard|pool/.test(hay)) return 'biliar';
  if (/wahana|taman|waterpark|splash|main|bioskop|tiket/.test(hay)) return 'wahana';
  if (/spa|relaksasi|pijat|massage|salon/.test(hay)) return 'spa';
  return 'karaoke';
}

function getFunHeroPhotoKey(chip: FunQuickChip | string): string {
  const key = chip.toLowerCase();
  if (key.includes('biliar')) return 'biliar-fun.jpg';
  if (key.includes('wahana')) return 'wahana-fun.jpg';
  if (key.includes('spa')) return 'spa-lounge.jpg';
  return 'karaoke-fun.jpg';
}

function matchesPeriod(
  offer: Offer,
  period: PeriodFilter,
  customDate: string
): boolean {
  if (period === 'semua') return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endsAt = offer.ends_at ? new Date(offer.ends_at) : null;
  if (!endsAt || Number.isNaN(endsAt.getTime())) return false;
  endsAt.setHours(23, 59, 59, 999);

  if (period === 'hari_ini') {
    return endsAt >= today;
  }
  if (period === '7_hari') {
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    nextWeek.setHours(23, 59, 59, 999);
    return endsAt >= today && endsAt <= nextWeek;
  }
  if (period === 'tanggal' && customDate.trim()) {
    const target = new Date(customDate.trim());
    if (Number.isNaN(target.getTime())) return true;
    target.setHours(12, 0, 0, 0);
    const startsAt = offer.starts_at ? new Date(offer.starts_at) : null;
    if (startsAt && !Number.isNaN(startsAt.getTime())) {
      startsAt.setHours(0, 0, 0, 0);
    }
    if (endsAt < target || (startsAt && startsAt > target)) return false;
  }
  return true;
}

function matchesFoodFilters(
  offer: Offer,
  f: FoodFilterState,
  searchQuery = '',
  ignoreLocation = false
): boolean {
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const hay = `${offer.title} ${offer.partner?.name || ''} ${offer.subcategory} ${
      offer.benefit_label
    } ${(offer.branches || [])
      .map((b) => `${b.city} ${b.district || ''} ${b.address}`)
      .join(' ')}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  if (!ignoreLocation && f.location !== 'Semua Kota' && f.location !== '__gps__') {
    const needle = f.location.toLowerCase();
    const hasBranch = (offer.branches || []).some((b) =>
      `${b.city} ${b.district || ''} ${b.address}`.toLowerCase().includes(needle)
    );
    if (!hasBranch) return false;
  }

  const placeText = `${offer.partner?.business_type || ''} ${
    offer.partner?.name || ''
  } ${offer.subcategory}`.toLowerCase();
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
  if (f.quota === 'terbatas' && (offer.quota_remaining <= 0 || offer.quota_remaining > 20))
    return false;
  if (
    f.quota === 'hampir_habis' &&
    (offer.quota_remaining <= 0 || offer.quota_remaining > 10)
  )
    return false;

  return matchesPeriod(offer, f.period, f.customDate);
}

function matchesFunFilters(
  offer: Offer,
  f: FunFilterState,
  searchQuery = '',
  ignoreLocation = false
): boolean {
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const hay = `${offer.title} ${offer.partner?.name || ''} ${offer.subcategory} ${
      offer.benefit_label
    } ${(offer.branches || [])
      .map((b) => `${b.city} ${b.district || ''} ${b.address}`)
      .join(' ')}`.toLowerCase();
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
  if (f.quota === 'terbatas' && (offer.quota_remaining <= 0 || offer.quota_remaining > 20))
    return false;
  if (
    f.quota === 'hampir_habis' &&
    (offer.quota_remaining <= 0 || offer.quota_remaining > 10)
  )
    return false;

  return matchesPeriod(offer, f.period, f.customDate);
}

function FunChipIcon({ chip, active }: { chip: FunQuickChip; active: boolean }) {
  if (chip === 'karaoke') {
    return <Mic2 size={13.5} color={active ? '#FDE047' : COLORS.violet600} />;
  }
  if (chip === 'biliar') {
    return (
      <View
        style={[
          styles.eightBallBadge,
          { backgroundColor: active ? '#FFFFFF' : COLORS.slate900 },
        ]}
      >
        <Text
          style={[
            styles.eightBallText,
            { color: active ? COLORS.violet700 : '#FFFFFF' },
          ]}
        >
          8
        </Text>
      </View>
    );
  }
  if (chip === 'wahana') {
    return <WahanaFerrisGlyph size={14} color={active ? '#FDE047' : '#F59E0B'} />;
  }
  return <SpaLotusGlyph size={14} color={active ? '#FDE047' : COLORS.teal600} />;
}

function FoodHeroBanner() {
  return (
    <LinearGradient
      colors={['#024F32', '#066E45', '#0B7A4B']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.heroCard}
    >
      <Svg
        viewBox="0 0 380 150"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Path
          d="M145 150C215 136 278 106 336 58C354 43 368 28 380 14V150H145Z"
          fill="#F5B700"
        />
        <Path
          d="M210 150C272 135 328 106 380 64V150H210Z"
          fill="#FFD23F"
          fillOpacity={0.82}
        />
      </Svg>

      <View style={{ width: '57%', gap: 6 }}>
        <Text style={styles.heroTitle}>
          {'Temukan\nMakanan & Minuman\n'}
          <Text style={{ color: '#FFD23F' }}>Gratis</Text> di Sekitarmu
        </Text>
        <Text style={styles.heroSubEmerald}>
          Berbagai menu pilihan dari mitra restoran, warung, dan kafe GRATOZ.
        </Text>
      </View>

      <View style={{ width: '43%', alignItems: 'flex-end', justifyContent: 'center' }}>
        <Svg
          width={22}
          height={22}
          viewBox="0 0 24 24"
          style={{ position: 'absolute', top: -6, left: 4 }}
        >
          <Path d="M12 3V9" stroke="#FFD23F" strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M5 7L9.5 11" stroke="#FFD23F" strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M18.5 5.5L15 10" stroke="#FFD23F" strokeWidth="2.3" strokeLinecap="round" />
        </Svg>
        <View style={styles.heroCirclePhoto}>
          <Image
            source={LOCAL_IMAGES['ayam-geprek.jpg']}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>
      </View>
    </LinearGradient>
  );
}

function FunHeroBanner({ activeChip }: { activeChip: FunQuickChip }) {
  const photoKey = getFunHeroPhotoKey(activeChip);
  return (
    <LinearGradient
      colors={['#3B0764', '#5B21B6', '#7C3AED']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.heroCard}
    >
      <Svg
        viewBox="0 0 380 150"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Circle cx="46" cy="24" r="56" fill="#C084FC" fillOpacity={0.16} />
        <Path
          d="M145 150C215 136 278 106 336 58C354 43 368 28 380 14V150H145Z"
          fill="#9333EA"
          fillOpacity={0.92}
        />
        <Path
          d="M206 150C268 135 326 105 380 62V150H206Z"
          fill="#C084FC"
          fillOpacity={0.82}
        />
        <Path
          d="M268 150C314 136 352 118 380 96V150H268Z"
          fill="#E9D5FF"
          fillOpacity={0.45}
        />
      </Svg>

      <View style={{ width: '57%', gap: 6 }}>
        <Text style={styles.heroTitle}>
          {'Temukan\nHiburan & Rekreasi\n'}
          <Text style={{ color: '#FDE047' }}>Gratis</Text> di Sekitarmu
        </Text>
        <Text style={styles.heroSubViolet}>
          Berbagai aktivitas pilihan dari mitra karaoke, biliar, wahana, & spa GRATOZ.
        </Text>
      </View>

      <View style={{ width: '43%', alignItems: 'flex-end', justifyContent: 'center' }}>
        <Svg
          width={22}
          height={22}
          viewBox="0 0 24 24"
          style={{ position: 'absolute', top: -6, left: 4 }}
        >
          <Path d="M12 3V9" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M5 7L9.5 11" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M18.5 5.5L15 10" stroke="#FDE047" strokeWidth="2.3" strokeLinecap="round" />
        </Svg>
        <View style={[styles.heroCirclePhoto, { backgroundColor: '#2E1065' }]}>
          <Image
            source={LOCAL_IMAGES[photoKey] || LOCAL_IMAGES['karaoke-fun.jpg']}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>
      </View>
    </LinearGradient>
  );
}

export function CategoryOffersScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const {
    user,
    city,
    setCity,
    effectiveCity,
    locationLabel,
    userCoords,
    isRealtimeActive,
    enableRealtimeLocation,
  } = useAuth();

  const slug = route.params?.slug || 'food';
  const isFood = slug === 'food';
  const isFun = slug === 'fun';

  const [offers, setOffers] = useState<Offer[]>([]);
  const [allPool, setAllPool] = useState<Offer[]>([]);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState(route.params?.query || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => (route.params?.query || '').trim());
  const [sort, setSort] = useState<'featured' | 'nearest' | 'popular' | 'newest'>(
    isRealtimeActive ? 'nearest' : 'featured'
  );

  const [foodChip, setFoodChip] = useState<FoodQuickChip>('semua');
  const [funChip, setFunChip] = useState<FunQuickChip>('semua');
  const [appliedFilters, setAppliedFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [draftFilters, setDraftFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [appliedFunFilters, setAppliedFunFilters] =
    useState<FunFilterState>(DEFAULT_FUN_FILTER);
  const [draftFunFilters, setDraftFunFilters] =
    useState<FunFilterState>(DEFAULT_FUN_FILTER);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);

  useEffect(() => {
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
      .then((res) => setCityOptions((res.cities || []).map((c) => c.name)))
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
      .then((res) => setAllPool(res.offers || []))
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
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadOffers = useCallback(
    async (signal?: AbortSignal, forceRefresh = false) => {
      if (!isFood && !isFun) {
        setLoading(false);
        return;
      }
      try {
        const qs = new URLSearchParams();
        qs.set('category', slug);
        qs.set('city', effectiveCity);
        qs.set('sort', sort);
        if (userCoords) {
          qs.set('lat', String(userCoords.lat));
          qs.set('lng', String(userCoords.lng));
        }
        if (debouncedSearch) qs.set('search', debouncedSearch);

        const res = await apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`, {
          signal,
          forceRefresh,
        });
        setOffers(res.offers || []);
      } catch (e: unknown) {
        if (signal?.aborted) return;
        showToast(e instanceof Error ? e.message : 'Gagal memuat penawaran.', 'error');
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [debouncedSearch, effectiveCity, isFood, isFun, showToast, slug, sort, userCoords]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOffers(controller.signal);
    return () => controller.abort();
  }, [loadOffers]);

  const offerIdsKey = useMemo(
    () => offers.map((o) => o.id).sort((a, b) => a - b).join(','),
    [offers]
  );

  const syncCategoryStocks = useCallback(async () => {
    if (!offerIdsKey) return;
    const ids = offerIdsKey.split(',').map(Number).filter((n) => n > 0);
    if (ids.length === 0) return;
    try {
      const stocks = await fetchLiveOfferStocks(ids);
      if (stocks.length === 0) return;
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
      // ignore silent stock sync errors
    }
  }, [offerIdsKey]);

  useFocusEffect(
    useCallback(() => {
      void syncCategoryStocks();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') {
          void syncCategoryStocks();
        }
      }, 20_000);
      return () => clearInterval(timer);
    }, [syncCategoryStocks])
  );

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
  }, [appliedFilters, foodChip, isFood, offers]);

  const filteredFunOffers = useMemo(() => {
    if (!isFun) return offers;
    return offers.filter((o) => {
      if (!matchesFunFilters(o, appliedFunFilters, '', true)) return false;
      if (funChip === 'semua') return true;
      return classifyFunOffer(o) === funChip;
    });
  }, [appliedFunFilters, funChip, isFun, offers]);

  const draftPreviewCount = useMemo(() => {
    const source = allPool.length > 0 ? allPool : offers;
    return source.filter((o) => matchesFoodFilters(o, draftFilters, search)).length;
  }, [allPool, draftFilters, offers, search]);

  const draftFunPreviewCount = useMemo(() => {
    const source = allPool.length > 0 ? allPool : offers;
    return source.filter((o) => matchesFunFilters(o, draftFunFilters, search)).length;
  }, [allPool, draftFunFilters, offers, search]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      promptMobileAuth({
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
        prev.map((o) =>
          o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o
        )
      );
      showToast(res.message, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui favorit.', 'error');
    }
  };

  const cycleSort = () => {
    const order: Array<'nearest' | 'featured' | 'popular' | 'newest'> = [
      'nearest',
      'featured',
      'popular',
      'newest',
    ];
    const next = order[(order.indexOf(sort) + 1) % order.length];
    setSort(next);
  };

  const sortLabel =
    sort === 'nearest'
      ? 'Terdekat'
      : sort === 'popular'
      ? 'Terpopuler'
      : sort === 'newest'
      ? 'Terbaru'
      : 'Unggulan';

  const locationTitle = isRealtimeActive
    ? locationLabel
    : city === 'Semua Kota'
    ? 'Semua Tempat'
    : city;

  if (!isFood && !isFun) {
    return (
      <View style={[styles.root, styles.comingSoonWrap]}>
        <Text style={styles.comingSoonTitle}>Kategori Segera Hadir</Text>
        <Text style={styles.comingSoonSub}>
          Saat ini kategori yang aktif adalah GRATOZ FOOD dan GRATOZ FUN.
        </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('MainTabs', { screen: 'CategoriesTab' })}
          style={styles.comingSoonBtn}
        >
          <Text style={styles.comingSoonBtnText}>Kembali ke Kategori</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // =========================================================================
  // 1. DEDICATED MOBILE FUN EXPERIENCE (Purple Theme — 1:1 CategoryOffersPage.tsx)
  // =========================================================================
  if (isFun) {
    const hasExtraFunFilter =
      appliedFunFilters.activity !== 'semua' ||
      appliedFunFilters.quota !== 'semua' ||
      appliedFunFilters.period !== 'semua';

    return (
      <View style={[styles.root, { backgroundColor: '#F7F5FB' }]}>
        {/* Clean mobile FUN header */}
        <View
          style={[
            styles.catHeader,
            {
              paddingTop: Math.max(insets.top + 6, 12),
              borderBottomColor: 'rgba(237,233,254,0.9)',
            },
          ]}
        >
          <View style={styles.catHeaderLeft}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ArrowLeft size={20} color="#4C1D95" strokeWidth={2.2} />
            </TouchableOpacity>
            <FunDualTicketEmblem size={32} />
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.catHeaderTitle, { color: '#4C1D95' }]}>FUN</Text>
              <Text numberOfLines={1} style={styles.catHeaderSub}>
                Hiburan dan Rekreasi Gratis
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => setCityOpen(true)}
            style={[styles.cityPill, { borderColor: 'rgba(196,181,253,0.75)' }]}
          >
            {isRealtimeActive ? (
              <LocateFixed size={12} color={COLORS.violet700} />
            ) : (
              <MapPin size={12} color={COLORS.violet700} />
            )}
            <Text numberOfLines={1} style={styles.cityText}>
              {locationLabel}
            </Text>
            <ChevronDown size={12} color={COLORS.violet600} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadOffers(undefined, true);
              }}
              colors={[COLORS.violet600]}
            />
          }
        >
          <FunHeroBanner activeChip={funChip} />

          {/* Search bar + Filter button */}
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Search size={15} color={COLORS.slate400} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Cari hiburan, nama mitra, atau lokasi..."
                placeholderTextColor={COLORS.slate400}
                style={styles.searchInput}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <X size={14} color={COLORS.slate400} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              onPress={() => {
                if (!showFilterPanel) {
                  setDraftFunFilters({
                    ...appliedFunFilters,
                    location: isRealtimeActive ? '__gps__' : effectiveCity,
                  });
                }
                setShowFilterPanel((v) => !v);
              }}
              style={[
                styles.filterBtn,
                (showFilterPanel || hasExtraFunFilter) && styles.filterBtnFunActive,
              ]}
            >
              <Filter
                size={14}
                color={
                  showFilterPanel || hasExtraFunFilter
                    ? COLORS.violet700
                    : COLORS.slate700
                }
              />
              <Text
                style={[
                  styles.filterBtnText,
                  (showFilterPanel || hasExtraFunFilter) && { color: COLORS.violet700 },
                ]}
              >
                Filter
              </Text>
            </TouchableOpacity>
          </View>

          {/* Purple Filter Penawaran Panel */}
          {showFilterPanel && (
            <View style={styles.filterPanelFun}>
              <View style={styles.filterPanelHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <SlidersHorizontal size={15} color={COLORS.violet700} />
                  <Text style={styles.filterPanelTitle}>Filter Penawaran</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setDraftFunFilters({ ...DEFAULT_FUN_FILTER })}
                >
                  <Text style={[styles.resetText, { color: COLORS.violet700 }]}>
                    Reset
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.filterWhiteCard, { borderColor: '#EDE9FE' }]}>
                {/* 1. Lokasi */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <MapPin size={13} color="#4C1D95" />
                    <Text style={styles.filterRowLabelText}>Lokasi</Text>
                  </View>
                  <View style={styles.filterPillsWrap}>
                    {[
                      { id: 'Semua Kota', label: 'Semua Lokasi' },
                      { id: '__gps__', label: 'Terdekat (GPS)' },
                      ...cityOptions.map((c) => ({ id: c, label: c })),
                    ].map((loc) => {
                      const active = draftFunFilters.location === loc.id;
                      return (
                        <TouchableOpacity
                          key={loc.id}
                          onPress={() =>
                            setDraftFunFilters((p) => ({ ...p, location: loc.id }))
                          }
                          style={[styles.fPillFun, active && styles.fPillFunActive]}
                        >
                          <Text
                            style={[styles.fPillText, active && styles.fPillTextActive]}
                          >
                            {loc.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* 2. Aktivitas */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <FunTicketsGlyph size={13} color="#4C1D95" cutoutColor="#FFFFFF" />
                    <Text style={styles.filterRowLabelText}>Aktivitas</Text>
                  </View>
                  <View style={styles.filterPillsWrap}>
                    {FUN_CHIPS.map((opt) => {
                      const active = draftFunFilters.activity === opt.id;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() =>
                            setDraftFunFilters((p) => ({ ...p, activity: opt.id }))
                          }
                          style={[styles.fPillFun, active && styles.fPillFunActive]}
                        >
                          <Text
                            style={[styles.fPillText, active && styles.fPillTextActive]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* 3. Ketersediaan Kuota */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <Layers size={13} color="#4C1D95" />
                    <Text style={styles.filterRowLabelText}>Ketersediaan Kuota</Text>
                  </View>
                  <View style={styles.filterPillsWrap}>
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'banyak', label: 'Masih Banyak' },
                        { id: 'terbatas', label: 'Terbatas (≤ 20)' },
                        { id: 'hampir_habis', label: 'Hampir Habis' },
                      ] as const
                    ).map((opt) => {
                      const active = draftFunFilters.quota === opt.id;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() =>
                            setDraftFunFilters((p) => ({ ...p, quota: opt.id }))
                          }
                          style={[styles.fPillFun, active && styles.fPillFunActive]}
                        >
                          <Text
                            style={[styles.fPillText, active && styles.fPillTextActive]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* 4. Periode Berlaku */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <Calendar size={13} color="#4C1D95" />
                    <Text style={styles.filterRowLabelText}>Periode Berlaku</Text>
                  </View>
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={styles.filterPillsWrap}>
                      {(
                        [
                          { id: 'semua', label: 'Semua Periode' },
                          { id: 'hari_ini', label: 'Hari Ini' },
                          { id: '7_hari', label: '7 Hari ke Depan' },
                          { id: 'tanggal', label: 'Pilih Tanggal' },
                        ] as const
                      ).map((opt) => {
                        const active = draftFunFilters.period === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            onPress={() =>
                              setDraftFunFilters((p) => ({ ...p, period: opt.id }))
                            }
                            style={[styles.fPillFun, active && styles.fPillFunActive]}
                          >
                            <Text
                              style={[styles.fPillText, active && styles.fPillTextActive]}
                            >
                              {opt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {draftFunFilters.period === 'tanggal' && (
                      <TextInput
                        value={draftFunFilters.customDate}
                        onChangeText={(v) =>
                          setDraftFunFilters((p) => ({ ...p, customDate: v }))
                        }
                        placeholder="YYYY-MM-DD (mis. 2026-12-31)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.dateInput}
                      />
                    )}
                  </View>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  setAppliedFunFilters(draftFunFilters);
                  if (draftFunFilters.location === '__gps__') {
                    enableRealtimeLocation();
                  } else if (
                    draftFunFilters.location !== effectiveCity ||
                    isRealtimeActive
                  ) {
                    setCity(draftFunFilters.location);
                  }
                  setFunChip(draftFunFilters.activity);
                  setShowFilterPanel(false);
                }}
              >
                <LinearGradient
                  colors={['#7C3AED', '#6D28D9']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.applyFunBtn}
                >
                  <View style={styles.applyFunCheckCircle}>
                    <Check size={12} color={COLORS.violet700} strokeWidth={3} />
                  </View>
                  <Text style={styles.applyFunText}>
                    Terapkan Filter ({draftFunPreviewCount} Penawaran)
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          {/* Colorful Horizontal FUN Subcategory Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {FUN_CHIPS.map((chip) => {
              const active = funChip === chip.id;
              return (
                <TouchableOpacity
                  key={chip.id}
                  onPress={() => setFunChip(chip.id)}
                  style={[styles.foodChip, active && styles.funChipActive]}
                >
                  {chip.id !== 'semua' && (
                    <FunChipIcon chip={chip.id} active={active} />
                  )}
                  <Text
                    style={[styles.foodChipText, active && { color: '#FFFFFF' }]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Count + Sort row */}
          <View style={styles.countSortRow}>
            <Text numberOfLines={1} style={styles.countText}>
              <Text style={{ color: COLORS.violet700, fontWeight: '900' }}>
                {filteredFunOffers.length}
              </Text>{' '}
              Penawaran FUN di {locationTitle}
            </Text>
            <TouchableOpacity onPress={cycleSort} style={styles.sortPill}>
              <ArrowUpDown size={12} color={COLORS.violet700} />
              <Text style={[styles.sortPillText, { color: COLORS.violet700 }]}>
                Urutkan: {sortLabel}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Full-bleed left-photo FUN offer cards (matching FOOD layout, purple theme) */}
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.violet600} />
            </View>
          ) : filteredFunOffers.length === 0 ? (
            <View style={[styles.emptyBox, { borderColor: '#DDD6FE' }]}>
              <View style={styles.emptyFunIcon}>
                <FunTicketsGlyph
                  size={24}
                  color={COLORS.violet700}
                  cutoutColor="#F5F3FF"
                />
              </View>
              <Text style={styles.emptyTitle}>Penawaran FUN tidak ditemukan</Text>
              <Text style={styles.emptySub}>
                Coba pilih chip Semua atau tampilkan Semua Tempat.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <TouchableOpacity
                  onPress={() => {
                    setFunChip('semua');
                    setAppliedFunFilters({ ...DEFAULT_FUN_FILTER });
                    setSearch('');
                  }}
                  style={styles.emptyFunResetBtn}
                >
                  <Text style={styles.emptyFunResetText}>Reset Filter</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setCity('Semua Kota')}
                  style={styles.emptyOutlineBtn}
                >
                  <Text style={styles.emptyOutlineText}>Semua Tempat</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {filteredFunOffers.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="food_list"
                  onPress={(o) =>
                    navigation.navigate('OfferDetail', { slug: o.slug })
                  }
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </View>
          )}
        </ScrollView>

        <CityPickerModal
          visible={cityOpen}
          onClose={() => setCityOpen(false)}
          accent="violet"
        />
      </View>
    );
  }

  // =========================================================================
  // 2. DEDICATED MOBILE FOOD EXPERIENCE (Emerald Theme — 1:1 CategoryOffersPage.tsx)
  // =========================================================================
  const hasExtraFilter =
    appliedFilters.placeType !== 'semua' ||
    appliedFilters.menuType !== 'semua' ||
    appliedFilters.quota !== 'semua' ||
    appliedFilters.period !== 'semua';

  return (
    <View style={styles.root}>
      {/* Custom clean mobile FOOD header */}
      <View style={[styles.catHeader, { paddingTop: Math.max(insets.top + 6, 12) }]}>
        <View style={styles.catHeaderLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
          </TouchableOpacity>
          <BlueprintCategoryIcon slug="food" size={32} />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.catHeaderTitle}>FOOD</Text>
            <Text numberOfLines={1} style={styles.catHeaderSub}>
              Makanan dan Minuman Gratis
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={() => setCityOpen(true)} style={styles.cityPill}>
          {isRealtimeActive ? (
            <LocateFixed size={12} color={COLORS.green} />
          ) : (
            <MapPin size={12} color={COLORS.green} />
          )}
          <Text numberOfLines={1} style={styles.cityText}>
            {locationLabel}
          </Text>
          <ChevronDown size={12} color={COLORS.slate400} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadOffers(undefined, true);
            }}
            colors={[COLORS.green]}
          />
        }
      >
        <FoodHeroBanner />

        {/* Search bar + Filter button */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={COLORS.slate400} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Cari menu, nama mitra, atau lokasi..."
              placeholderTextColor={COLORS.slate400}
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <X size={14} color={COLORS.slate400} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            onPress={() => {
              if (!showFilterPanel) {
                setDraftFilters({
                  ...appliedFilters,
                  location: isRealtimeActive ? '__gps__' : effectiveCity,
                });
              }
              setShowFilterPanel((v) => !v);
            }}
            style={[
              styles.filterBtn,
              (showFilterPanel || hasExtraFilter) && styles.filterBtnActive,
            ]}
          >
            <Filter
              size={14}
              color={
                showFilterPanel || hasExtraFilter ? COLORS.green : COLORS.slate700
              }
            />
            <Text
              style={[
                styles.filterBtnText,
                (showFilterPanel || hasExtraFilter) && { color: COLORS.green },
              ]}
            >
              Filter
            </Text>
          </TouchableOpacity>
        </View>

        {/* Expandable Filter Penawaran Panel */}
        {showFilterPanel && (
          <View style={styles.filterPanel}>
            <View style={styles.filterPanelHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <SlidersHorizontal size={15} color={COLORS.green} />
                <Text style={styles.filterPanelTitle}>Filter Penawaran</Text>
              </View>
              <TouchableOpacity
                onPress={() => setDraftFilters({ ...DEFAULT_FOOD_FILTER })}
              >
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.filterWhiteCard}>
              {/* 1. Lokasi */}
              <View style={styles.filterRow}>
                <View style={styles.filterRowLabel}>
                  <MapPin size={13} color={COLORS.forest} />
                  <Text style={styles.filterRowLabelText}>Lokasi</Text>
                </View>
                <View style={styles.filterPillsWrap}>
                  {[
                    { id: 'Semua Kota', label: 'Semua Lokasi' },
                    { id: '__gps__', label: 'Terdekat (GPS)' },
                    ...cityOptions.map((c) => ({ id: c, label: c })),
                  ].map((loc) => {
                    const active = draftFilters.location === loc.id;
                    return (
                      <TouchableOpacity
                        key={loc.id}
                        onPress={() =>
                          setDraftFilters((p) => ({ ...p, location: loc.id }))
                        }
                        style={[styles.fPill, active && styles.fPillActive]}
                      >
                        <Text
                          style={[styles.fPillText, active && styles.fPillTextActive]}
                        >
                          {loc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 2. Jenis Tempat */}
              <View style={styles.filterRow}>
                <View style={styles.filterRowLabel}>
                  <Store size={13} color={COLORS.forest} />
                  <Text style={styles.filterRowLabelText}>Jenis Tempat</Text>
                </View>
                <View style={styles.filterPillsWrap}>
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'restoran', label: 'Restoran' },
                      { id: 'kafe', label: 'Kafe' },
                      { id: 'warung', label: 'Warung' },
                      { id: 'lainnya', label: 'Lainnya' },
                    ] as const
                  ).map((opt) => {
                    const active = draftFilters.placeType === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() =>
                          setDraftFilters((p) => ({ ...p, placeType: opt.id }))
                        }
                        style={[styles.fPill, active && styles.fPillActive]}
                      >
                        <Text style={[styles.fPillText, active && styles.fPillTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 3. Jenis Menu */}
              <View style={styles.filterRow}>
                <View style={styles.filterRowLabel}>
                  <Utensils size={13} color={COLORS.forest} />
                  <Text style={styles.filterRowLabelText}>Jenis Menu</Text>
                </View>
                <View style={styles.filterPillsWrap}>
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'makanan', label: 'Makanan' },
                      { id: 'minuman', label: 'Minuman' },
                      { id: 'camilan', label: 'Camilan' },
                    ] as const
                  ).map((opt) => {
                    const active = draftFilters.menuType === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() =>
                          setDraftFilters((p) => ({ ...p, menuType: opt.id }))
                        }
                        style={[styles.fPill, active && styles.fPillActive]}
                      >
                        <Text style={[styles.fPillText, active && styles.fPillTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 4. Ketersediaan Kuota */}
              <View style={styles.filterRow}>
                <View style={styles.filterRowLabel}>
                  <Layers size={13} color={COLORS.forest} />
                  <Text style={styles.filterRowLabelText}>Ketersediaan Kuota</Text>
                </View>
                <View style={styles.filterPillsWrap}>
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'banyak', label: 'Masih Banyak' },
                      { id: 'terbatas', label: 'Terbatas (≤ 20)' },
                      { id: 'hampir_habis', label: 'Hampir Habis' },
                    ] as const
                  ).map((opt) => {
                    const active = draftFilters.quota === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() =>
                          setDraftFilters((p) => ({ ...p, quota: opt.id }))
                        }
                        style={[styles.fPill, active && styles.fPillActive]}
                      >
                        <Text style={[styles.fPillText, active && styles.fPillTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 5. Periode Berlaku */}
              <View style={styles.filterRow}>
                <View style={styles.filterRowLabel}>
                  <Calendar size={13} color={COLORS.forest} />
                  <Text style={styles.filterRowLabelText}>Periode Berlaku</Text>
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={styles.filterPillsWrap}>
                    {(
                      [
                        { id: 'semua', label: 'Semua Periode' },
                        { id: 'hari_ini', label: 'Hari Ini' },
                        { id: '7_hari', label: '7 Hari ke Depan' },
                        { id: 'tanggal', label: 'Pilih Tanggal' },
                      ] as const
                    ).map((opt) => {
                      const active = draftFilters.period === opt.id;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() =>
                            setDraftFilters((p) => ({ ...p, period: opt.id }))
                          }
                          style={[styles.fPill, active && styles.fPillActive]}
                        >
                          <Text
                            style={[styles.fPillText, active && styles.fPillTextActive]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {draftFilters.period === 'tanggal' && (
                    <TextInput
                      value={draftFilters.customDate}
                      onChangeText={(v) =>
                        setDraftFilters((p) => ({ ...p, customDate: v }))
                      }
                      placeholder="YYYY-MM-DD (mis. 2026-12-31)"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.dateInput}
                    />
                  )}
                </View>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                setAppliedFilters(draftFilters);
                if (draftFilters.location === '__gps__') {
                  enableRealtimeLocation();
                } else if (
                  draftFilters.location !== effectiveCity ||
                  isRealtimeActive
                ) {
                  setCity(draftFilters.location);
                }
                setShowFilterPanel(false);
              }}
              style={styles.applyFilterBtn}
            >
              <View style={styles.applyCheckCircle}>
                <Check size={12} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text style={styles.applyFilterText}>
                Terapkan Filter ({draftPreviewCount} Penawaran)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Colorful Horizontal Subcategory Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {FOOD_CHIPS.map((chip) => {
            const active = foodChip === chip.id;
            const Icon = chip.Icon;
            return (
              <TouchableOpacity
                key={chip.id}
                onPress={() => setFoodChip(chip.id)}
                style={[styles.foodChip, active && styles.foodChipActive]}
              >
                {Icon && (
                  <Icon size={14} color={active ? '#FFD23F' : chip.iconColor} />
                )}
                <Text
                  style={[styles.foodChipText, active && { color: '#FFFFFF' }]}
                >
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Count + Sort Row */}
        <View style={styles.countSortRow}>
          <Text numberOfLines={1} style={styles.countText}>
            <Text style={{ color: COLORS.green, fontWeight: '900' }}>
              {filteredFoodOffers.length}
            </Text>{' '}
            Penawaran FOOD di {locationTitle}
          </Text>
          <TouchableOpacity onPress={cycleSort} style={styles.sortPill}>
            <ArrowUpDown size={12} color={COLORS.green} />
            <Text style={styles.sortPillText}>Urutkan: {sortLabel}</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.green} />
          </View>
        ) : filteredFoodOffers.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Penawaran tidak ditemukan</Text>
            <Text style={styles.emptySub}>
              Coba pilih chip Semua atau tampilkan Semua Tempat.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  setFoodChip('semua');
                  setAppliedFilters({ ...DEFAULT_FOOD_FILTER });
                  setSearch('');
                }}
                style={styles.emptyFoodResetBtn}
              >
                <Text style={styles.emptyFunResetText}>Reset Filter</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCity('Semua Kota')}
                style={styles.emptyOutlineBtn}
              >
                <Text style={styles.emptyOutlineText}>Semua Tempat</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredFoodOffers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout="food_list"
                onPress={(o) =>
                  navigation.navigate('OfferDetail', { slug: o.slug })
                }
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CityPickerModal
        visible={cityOpen}
        onClose={() => setCityOpen(false)}
        accent="emerald"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F9F8' },
  comingSoonWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  comingSoonTitle: { fontSize: 19, fontWeight: '900', color: COLORS.slate900 },
  comingSoonSub: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 19,
  },
  comingSoonBtn: {
    marginTop: 4,
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  comingSoonBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  catHeader: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catHeaderTitle: { fontSize: 15, fontWeight: '900', color: COLORS.forest },
  catHeaderSub: { fontSize: 9.5, fontWeight: '500', color: COLORS.slate500 },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    maxWidth: 142,
  },
  cityText: { fontSize: 11, fontWeight: '700', color: COLORS.slate800, flexShrink: 1 },

  body: { padding: 14, paddingBottom: 40, gap: 12 },

  heroCard: {
    borderRadius: 24,
    padding: 16,
    minHeight: 144,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSubEmerald: {
    fontSize: 10,
    lineHeight: 13.5,
    color: 'rgba(236,253,245,0.95)',
  },
  heroSubViolet: {
    fontSize: 10,
    lineHeight: 13.5,
    color: 'rgba(237,233,254,0.95)',
  },
  heroCirclePhoto: {
    width: 124,
    height: 108,
    borderRadius: 62,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.92)',
    backgroundColor: '#FFFFFF',
    ...SHADOWS.md,
  },

  eightBallBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eightBallText: { fontSize: 8.5, fontWeight: '900' },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.slate800 },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    paddingHorizontal: 12,
    height: 42,
  },
  filterBtnActive: {
    backgroundColor: COLORS.emerald50,
    borderColor: 'rgba(11,122,75,0.5)',
  },
  filterBtnFunActive: {
    backgroundColor: COLORS.violet50,
    borderColor: 'rgba(124,58,237,0.5)',
  },
  filterBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },

  filterPanel: {
    backgroundColor: '#F7FAF8',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(167,243,208,0.8)',
    padding: 14,
    gap: 12,
    ...SHADOWS.md,
  },
  filterPanelFun: {
    backgroundColor: '#F8F5FD',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(221,214,254,0.9)',
    padding: 14,
    gap: 12,
    ...SHADOWS.md,
  },
  filterPanelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterPanelTitle: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  resetText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.green,
    textDecorationLine: 'underline',
  },
  filterWhiteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    padding: 12,
    gap: 12,
  },
  filterRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  filterRowLabel: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: 5,
  },
  filterRowLabelText: { fontSize: 11, fontWeight: '700', color: COLORS.slate800, flexShrink: 1 },
  filterPillsWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#F1F3F5',
  },
  fPillActive: { backgroundColor: COLORS.forest },
  fPillFun: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#F3F0F9',
  },
  fPillFunActive: { backgroundColor: COLORS.violet700 },
  fPillText: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate700 },
  fPillTextActive: { color: '#FFFFFF' },
  dateInput: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: COLORS.slate800,
    backgroundColor: '#FFFFFF',
  },
  applyFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    paddingVertical: 12,
    borderRadius: 99,
    ...SHADOWS.xs,
  },
  applyCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyFilterText: { fontSize: 13, fontWeight: '800', color: COLORS.slate950 },

  applyFunBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 99,
    ...SHADOWS.xs,
  },
  applyFunCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyFunText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },

  foodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
  },
  foodChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  funChipActive: {
    backgroundColor: COLORS.violet700,
    borderColor: COLORS.violet700,
  },
  foodChipText: { fontSize: 12, fontWeight: '700', color: COLORS.slate800 },

  countSortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countText: { flex: 1, fontSize: 11.5, fontWeight: '700', color: COLORS.slate800 },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  sortPillText: { fontSize: 11, fontWeight: '800', color: COLORS.greenDark },

  center: { paddingVertical: 40, alignItems: 'center' },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyFunIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.violet50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  emptySub: { fontSize: 12, color: COLORS.slate500, textAlign: 'center' },
  emptyFunResetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.violet700,
  },
  emptyFoodResetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.green,
  },
  emptyFunResetText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  emptyOutlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  emptyOutlineText: { fontSize: 12, fontWeight: '800', color: COLORS.slate700 },
});
