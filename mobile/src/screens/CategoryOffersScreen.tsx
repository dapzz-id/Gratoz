import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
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
  Store,
  Utensils,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import {
  BlueprintCategoryIcon,
  FunDualTicketEmblem,
  SpaLotusGlyph,
  WahanaFerrisGlyph,
} from '../components/CategoryIcon';
import { CityPickerModal } from '../components/CityPickerModal';
import { MobileGlobalHeader } from '../components/MobileGlobalHeader';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Offer } from '../types/gratoz';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'CategoryOffers'>;

type FoodQuickChip = 'semua' | 'menu_gratis' | 'minuman' | 'camilan' | 'lainnya';
type PlaceTypeFilter = 'semua' | 'restoran' | 'kafe' | 'warung' | 'lainnya';
type MenuTypeFilter = 'semua' | 'makanan' | 'minuman' | 'camilan';
type QuotaFilter = 'semua' | 'banyak' | 'terbatas' | 'hampir_habis';
type PeriodFilter = 'semua' | 'hari_ini' | '7_hari';

interface FoodFilterState {
  placeType: PlaceTypeFilter;
  menuType: MenuTypeFilter;
  quota: QuotaFilter;
  period: PeriodFilter;
}

const DEFAULT_FOOD_FILTER: FoodFilterState = {
  placeType: 'semua',
  menuType: 'semua',
  quota: 'semua',
  period: 'semua',
};

const FOOD_CHIPS: {
  id: FoodQuickChip;
  label: string;
  Icon: typeof Utensils | null;
  iconColor: string;
}[] = [
  { id: 'semua', label: 'Semua', Icon: null, iconColor: '' },
  { id: 'menu_gratis', label: 'Menu Gratis', Icon: Utensils, iconColor: '#F5B700' },
  { id: 'minuman', label: 'Minuman', Icon: CupSoda, iconColor: '#F59E0B' },
  { id: 'camilan', label: 'Camilan', Icon: Cookie, iconColor: '#F59E0B' },
  { id: 'lainnya', label: 'Lainnya', Icon: Leaf, iconColor: '#10B981' },
];

const FUN_SUBS = ['Semua', 'Karaoke', 'Biliar', 'Wahana', 'Spa & Relaksasi'];

function matchesFoodFilters(offer: Offer, f: FoodFilterState): boolean {
  const placeText = `${offer.partner?.business_type || ''} ${offer.partner?.name || ''} ${offer.subcategory}`.toLowerCase();
  const isKafe = /kafe|cafe|kopi|coffee|kedai/.test(placeText);
  const isWarung = /warung|bakso|mie|soto|sate|pecel|angkringan/.test(placeText);
  const isResto = /restoran|resto|rumah makan|\brm\b|bistro|grill/.test(placeText);

  if (f.placeType === 'restoran' && !isResto) return false;
  if (f.placeType === 'kafe' && !isKafe) return false;
  if (f.placeType === 'warung' && !isWarung) return false;
  if (f.placeType === 'lainnya' && (isResto || isKafe || isWarung)) return false;

  const menuText = `${offer.subcategory} ${offer.title} ${offer.partner?.name || ''}`.toLowerCase();
  const isDrink = /minum|kopi|teh|kafe|matcha|jus|es /.test(menuText);
  const isSnack = /camil|dimsum|roti|bakery|kue|martabak|burger|kentang|snack|dessert|pisang/.test(menuText);

  if (f.menuType === 'minuman' && !isDrink) return false;
  if (f.menuType === 'camilan' && !isSnack) return false;
  if (f.menuType === 'makanan' && (isDrink || isSnack)) return false;

  if (f.quota === 'banyak' && offer.quota_remaining <= 20) return false;
  if (f.quota === 'terbatas' && (offer.quota_remaining <= 0 || offer.quota_remaining > 20)) return false;
  if (f.quota === 'hampir_habis' && (offer.quota_remaining <= 0 || offer.quota_remaining > 10)) return false;

  if (f.period !== 'semua') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endsAt = offer.ends_at ? new Date(offer.ends_at) : null;
    if (!endsAt) return false;
    endsAt.setHours(23, 59, 59, 999);
    if (f.period === 'hari_ini' && endsAt < today) return false;
    if (f.period === '7_hari') {
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      nextWeek.setHours(23, 59, 59, 999);
      if (endsAt < today || endsAt > nextWeek) return false;
    }
  }

  return true;
}

function FoodHeroBanner() {
  return (
    <LinearGradient
      colors={['#024F32', '#066E45', '#0B7A4B']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.foodHero}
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
        <Text style={styles.foodHeroTitle}>
          {'Temukan\nMakanan & Minuman\n'}
          <Text style={{ color: '#FFD23F' }}>Gratis</Text> di Sekitarmu
        </Text>
        <Text style={styles.foodHeroSub}>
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
        <View style={styles.foodPlateCircle}>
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

export function CategoryOffersScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const {
    user,
    city,
    effectiveCity,
    locationLabel,
    userCoords,
    isRealtimeActive,
  } = useAuth();

  const slug = route.params?.slug || 'food';
  const isFood = slug === 'food';
  const isFun = slug === 'fun';

  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState(route.params?.query || '');
  const [sort, setSort] = useState<'featured' | 'nearest' | 'popular' | 'newest'>(
    isRealtimeActive ? 'nearest' : 'featured'
  );
  const [foodChip, setFoodChip] = useState<FoodQuickChip>('semua');
  const [subcategory, setSubcategory] = useState('Semua');
  const [appliedFilters, setAppliedFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [draftFilters, setDraftFilters] = useState<FoodFilterState>(DEFAULT_FOOD_FILTER);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);

  const loadOffers = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      qs.set('category', slug);
      qs.set('city', effectiveCity);
      qs.set('sort', sort);
      if (userCoords) {
        qs.set('lat', String(userCoords.lat));
        qs.set('lng', String(userCoords.lng));
      }
      if (!isFood && subcategory !== 'Semua') qs.set('subcategory', subcategory);
      if (search.trim()) qs.set('search', search.trim());

      const res = await apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`);
      setOffers(res.offers || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat penawaran.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [effectiveCity, isFood, search, showToast, slug, sort, subcategory, userCoords]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const filteredFoodOffers = useMemo(() => {
    if (!isFood) return offers;
    return offers.filter((o) => {
      if (!matchesFoodFilters(o, appliedFilters)) return false;
      if (foodChip === 'semua') return true;
      const text = `${o.subcategory} ${o.title} ${o.partner?.name}`.toLowerCase();
      const isDrink = /minum|kopi|teh|kafe|matcha|jus|es /.test(text);
      const isSnack = /camil|dimsum|roti|bakery|kue|martabak|burger|kentang|snack|dessert|pisang/.test(text);
      if (foodChip === 'menu_gratis') {
        return !o.requires_purchase && o.benefit_type === 'free_product' && !isDrink;
      }
      if (foodChip === 'minuman') return isDrink;
      if (foodChip === 'camilan') return isSnack;
      return !isDrink && !isSnack;
    });
  }, [appliedFilters, foodChip, isFood, offers]);

  const draftPreviewCount = useMemo(
    () => offers.filter((o) => matchesFoodFilters(o, draftFilters)).length,
    [draftFilters, offers]
  );

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menyimpan favorit.', 'info');
      navigation.navigate('Auth', { initialMode: 'login' });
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
    const order: Array<'featured' | 'nearest' | 'popular' | 'newest'> = [
      'featured',
      'nearest',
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

  const hasExtraFilter =
    appliedFilters.placeType !== 'semua' ||
    appliedFilters.menuType !== 'semua' ||
    appliedFilters.quota !== 'semua' ||
    appliedFilters.period !== 'semua';

  // =========================================================================
  // 1. DEDICATED MOBILE FOOD EXPERIENCE (Exact match to CategoryOffersPage.tsx)
  // =========================================================================
  if (isFood) {
    return (
      <View style={styles.root}>
        {/* Custom clean mobile FOOD header */}
        <View style={[styles.foodHeader, { paddingTop: Math.max(insets.top + 6, 12) }]}>
          <View style={styles.foodHeaderLeft}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
            </TouchableOpacity>
            <BlueprintCategoryIcon slug="food" size={32} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.foodHeaderTitle}>FOOD</Text>
              <Text numberOfLines={1} style={styles.foodHeaderSub}>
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
                loadOffers();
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
                setDraftFilters(appliedFilters);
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
                  onPress={() => setDraftFilters(DEFAULT_FOOD_FILTER)}
                >
                  <Text style={styles.resetText}>Reset</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.filterWhiteCard}>
                {/* Jenis Tempat */}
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

                {/* Jenis Menu */}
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

                {/* Ketersediaan Kuota */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <Layers size={13} color={COLORS.forest} />
                    <Text style={styles.filterRowLabelText}>Kuota</Text>
                  </View>
                  <View style={styles.filterPillsWrap}>
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'banyak', label: 'Masih Banyak' },
                        { id: 'terbatas', label: 'Terbatas (≤20)' },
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

                {/* Periode Berlaku */}
                <View style={styles.filterRow}>
                  <View style={styles.filterRowLabel}>
                    <Calendar size={13} color={COLORS.forest} />
                    <Text style={styles.filterRowLabelText}>Periode</Text>
                  </View>
                  <View style={styles.filterPillsWrap}>
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'hari_ini', label: 'Hari Ini' },
                        { id: '7_hari', label: '7 Hari ke Depan' },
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
                          <Text style={[styles.fPillText, active && styles.fPillTextActive]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  setAppliedFilters(draftFilters);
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
                    <Icon
                      size={14}
                      color={active ? '#FFD23F' : chip.iconColor}
                    />
                  )}
                  <Text
                    style={[
                      styles.foodChipText,
                      active && { color: '#FFFFFF' },
                    ]}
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
              <Text style={styles.sortPillText}>{sortLabel}</Text>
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
                Coba ubah filter, kata kunci, atau pilih Semua Lokasi.
              </Text>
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

        <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} />
      </View>
    );
  }

  // =========================================================================
  // 2. DEDICATED MOBILE FUN EXPERIENCE
  // =========================================================================
  return (
    <View style={styles.root}>
      <MobileGlobalHeader />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadOffers();
            }}
            colors={[COLORS.violet600]}
          />
        }
      >
        <LinearGradient
          colors={['#1E0B5E', '#5B21B6', '#7C3AED']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.funHero}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.funBackPill}
          >
            <ArrowLeft size={14} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
              Kembali
            </Text>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <FunDualTicketEmblem size={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.funHeroTitle}>GRATOZ FUN</Text>
              <Text style={styles.funHeroSub}>
                Karaoke, biliar, wahana & spa gratis dengan reservasi slot anti-bentrok.
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.slate400} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari karaoke, biliar, wahana, spa..."
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={14} color={COLORS.slate400} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {FUN_SUBS.map((sub) => {
            const active = subcategory === sub;
            return (
              <TouchableOpacity
                key={sub}
                onPress={() => setSubcategory(sub)}
                style={[
                  styles.foodChip,
                  active && {
                    backgroundColor: COLORS.violet600,
                    borderColor: COLORS.violet600,
                  },
                ]}
              >
                {sub === 'Karaoke' && (
                  <Mic2 size={14} color={active ? '#FFFFFF' : COLORS.violet700} />
                )}
                {sub === 'Wahana' && (
                  <WahanaFerrisGlyph
                    size={14}
                    color={active ? '#FFFFFF' : COLORS.amber700}
                  />
                )}
                {sub === 'Spa & Relaksasi' && (
                  <SpaLotusGlyph
                    size={14}
                    color={active ? '#FFFFFF' : COLORS.teal600}
                  />
                )}
                <Text style={[styles.foodChipText, active && { color: '#FFFFFF' }]}>
                  {sub}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.countSortRow}>
          <Text style={styles.countText}>
            <Text style={{ color: COLORS.violet700, fontWeight: '900' }}>
              {offers.length}
            </Text>{' '}
            Penawaran {isFun ? 'FUN' : slug.toUpperCase()} di {locationTitle}
          </Text>
          <TouchableOpacity onPress={cycleSort} style={styles.sortPill}>
            <ArrowUpDown size={12} color={COLORS.violet600} />
            <Text style={[styles.sortPillText, { color: COLORS.violet700 }]}>
              {sortLabel}
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.violet600} />
          </View>
        ) : offers.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Belum ada penawaran FUN</Text>
            <Text style={styles.emptySub}>
              Coba pilih Semua Kota atau ubah subkategori.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {offers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout="grid"
                onPress={(o) =>
                  navigation.navigate('OfferDetail', { slug: o.slug })
                }
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F9F8' },
  foodHeader: {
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
  foodHeaderLeft: {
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
  foodHeaderTitle: { fontSize: 15, fontWeight: '900', color: COLORS.forest },
  foodHeaderSub: { fontSize: 9.5, fontWeight: '500', color: COLORS.slate500 },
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
    maxWidth: 138,
  },
  cityText: { fontSize: 11, fontWeight: '700', color: COLORS.slate800, flexShrink: 1 },

  body: { padding: 14, paddingBottom: 40, gap: 12 },

  foodHero: {
    borderRadius: 24,
    padding: 16,
    minHeight: 144,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  foodHeroTitle: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  foodHeroSub: {
    fontSize: 10,
    lineHeight: 13.5,
    color: 'rgba(236,253,245,0.95)',
  },
  foodPlateCircle: {
    width: 122,
    height: 106,
    borderRadius: 60,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.92)',
    backgroundColor: '#FFFFFF',
    ...SHADOWS.md,
  },

  funHero: {
    borderRadius: 24,
    padding: 16,
    gap: 10,
    ...SHADOWS.md,
  },
  funBackPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  funHeroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  funHeroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 11.5, lineHeight: 16 },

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
    width: 86,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: 5,
  },
  filterRowLabelText: { fontSize: 11, fontWeight: '700', color: COLORS.slate800 },
  filterPillsWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#F1F3F5',
  },
  fPillActive: { backgroundColor: COLORS.forest },
  fPillText: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate700 },
  fPillTextActive: { color: '#FFFFFF' },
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
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate800 },
  emptySub: { fontSize: 12, color: COLORS.slate500, textAlign: 'center' },
});
