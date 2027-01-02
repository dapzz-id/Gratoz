import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeOpenExternalUrl } from '../utils/safeUrl';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  Compass,
  Grid2x2,
  Heart,
  Home,
  LocateFixed,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  Star,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { apiRequest, fetchLiveOfferStocks } from '../api/client';
import {
  BlueprintCategoryIcon,
  FunTicketsGlyph,
  GratozSmileWordmark,
  StorefrontPartnerEmblem,
} from '../components/CategoryIcon';
import { useTabBarSpace } from '../components/CustomTabBar';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { GratozLogo } from '../components/GratozLogo';
import { MobileGlobalHeader } from '../components/MobileGlobalHeader';
import { OfferCard } from '../components/OfferCard';
import { SearchCommandModal } from '../components/SearchCommandModal';
import { OfferCardSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Category, HomeBanner, Offer } from '../types/gratoz';
import { LOCAL_IMAGES, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const SHORT_CATEGORY_LABEL: Record<string, string> = {
  food: 'Food',
  fun: 'Fun',
  care: 'Care',
  daily: 'Daily',
  services: 'Service',
  travel: 'Travel',
  'learn-events': 'Learn & Event',
};

const ROW1_SLUGS = ['food', 'fun', 'care', 'daily'];
const ROW2_SLUGS = ['services', 'travel', 'learn-events'];

const MEMBER_CAT_ORDER = ['food', 'fun', 'daily', 'care', 'travel', 'services', 'learn-events'];

function sortCategoriesActiveFirst(list: Category[], order: string[]): Category[] {
  return [...list].sort((a, b) => {
    const aActive = a.status === 'active' ? 0 : 1;
    const bActive = b.status === 'active' ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const ia = order.indexOf(a.slug);
    const ib = order.indexOf(b.slug);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

const MEMBER_CAT_LABEL: Record<string, string> = {
  food: 'FOOD',
  daily: 'DAILY',
  fun: 'FUN',
  care: 'CARE',
  travel: 'TRAVEL',
  services: 'HOME & SERVICES',
  'learn-events': 'LEARN & EVENTS',
};

const FALLBACK_GUEST_BANNERS: HomeBanner[] = [
  {
    id: -1,
    title: 'Nikmati Berbagai Manfaat Gratis',
    highlight_text: 'Manfaat Gratis',
    subtitle:
      'Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi & event — di satu aplikasi.',
    badge_text: null,
    cta_label: 'Lihat Penawaran',
    link_url: '/categories',
    display_mode: 'template',
    template_key: 'main',
    theme_color: 'emerald',
    image_url: '/images/ayam-geprek.jpg',
    sort_order: 1,
    is_active: true,
    show_on_mobile: true,
    show_on_member_mobile: false,
    show_on_desktop: false,
  },
  {
    id: -2,
    title: 'Makan Gratis Nasi Ayam Geprek',
    highlight_text: null,
    subtitle: 'Hanya untuk pengguna GRATOZ',
    badge_text: null,
    cta_label: 'Lihat Penawaran',
    link_url: '/offers/nasi-ayam-geprek-spesial',
    display_mode: 'template',
    template_key: 'food',
    theme_color: 'emerald',
    image_url: '/images/ayam-geprek.jpg',
    sort_order: 2,
    is_active: true,
    show_on_mobile: true,
    show_on_member_mobile: true,
    show_on_desktop: true,
  },
  {
    id: -3,
    title: 'Nonton, Nyanyi, Main, Semua Gratis!',
    highlight_text: null,
    subtitle: 'Nikmati berbagai penawaran hiburan seru dari mitra GRATOZ.',
    badge_text: 'FUN',
    cta_label: 'Lihat Semua',
    link_url: '/category/fun',
    display_mode: 'template',
    template_key: 'fun',
    theme_color: 'purple',
    image_url: '/images/karaoke-fun.jpg',
    sort_order: 3,
    is_active: true,
    show_on_mobile: true,
    show_on_member_mobile: true,
    show_on_desktop: true,
  },
];

const FALLBACK_MEMBER_BANNERS: HomeBanner[] = [
  {
    id: -100,
    title: 'Nikmati Berbagai Penawaran Gratis',
    highlight_text: 'Gratis',
    subtitle: 'Penawaran gratis pilihan untuk member GRATOZ.',
    badge_text: 'MEMBER',
    cta_label: 'Lihat Penawaran',
    link_url: '/category/food',
    display_mode: 'template',
    template_key: 'member_main',
    theme_color: 'emerald',
    image_url: '/images/member-promo-food.jpg',
    sort_order: 0,
    is_active: true,
    show_on_mobile: false,
    show_on_member_mobile: true,
    show_on_desktop: false,
  },
  {
    ...FALLBACK_GUEST_BANNERS[1],
    id: -21,
    badge_text: 'FOOD • GRATIS',
  },
  {
    ...FALLBACK_GUEST_BANNERS[2],
    id: -22,
    title: 'Nyanyi & Main, Semua Gratis!',
  },
];

function splitTitleTwoLines(title: string, highlight?: string | null): [string, string] {
  const clean = (title || '').trim();
  if (!clean) return ['Nikmati Berbagai', 'Manfaat Gratis'];
  if (highlight && clean.includes(highlight)) {
    const idx = clean.indexOf(highlight);
    const before = clean.slice(0, idx).trim();
    const rest = clean.slice(idx).trim();
    if (before && rest) return [before, rest];
  }
  const words = clean.split(/\s+/);
  if (words.length <= 2) return [clean, ''];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function getBannerTheme(theme: HomeBanner['theme_color']): {
  base: string;
  grad: [string, string, string, string];
  dot: string;
} {
  switch (theme) {
    case 'purple':
      return {
        base: '#120642',
        grad: ['#120642', '#1C0A5E', 'rgba(28,10,94,0.84)', 'rgba(28,10,94,0)'],
        dot: '#2B127C',
      };
    case 'amber':
      return {
        base: '#78350F',
        grad: ['#78350F', '#92400E', 'rgba(146,64,14,0.84)', 'rgba(146,64,14,0)'],
        dot: '#D97706',
      };
    case 'blue':
      return {
        base: '#0C4A6E',
        grad: ['#0C4A6E', '#0369A1', 'rgba(3,105,161,0.84)', 'rgba(3,105,161,0)'],
        dot: '#0284C7',
      };
    default:
      return {
        base: '#044B2F',
        grad: ['#044B2F', '#065B39', 'rgba(6,91,57,0.85)', 'rgba(6,91,57,0)'],
        dot: COLORS.green,
      };
  }
}

function navigateBannerUrl(url: string | null | undefined, navigation: Nav) {
  const trimmed = (url || '').trim();
  if (/^https?:\/\//i.test(trimmed)) {
    safeOpenExternalUrl(trimmed);
    return;
  }
  const offerMatch = trimmed.match(/^\/offers\/([^/?#]+)/i);
  if (offerMatch) {
    navigation.navigate('OfferDetail', { slug: offerMatch[1] });
    return;
  }
  const catMatch = trimmed.match(/^\/category\/([^/?#]+)/i);
  if (catMatch) {
    navigation.navigate('CategoryOffers', { slug: catMatch[1] });
    return;
  }
  const partnerMatch = trimmed.match(/^\/partners\/([^/?#]+)/i);
  if (partnerMatch) {
    navigation.navigate('PublicPartner', { slug: partnerMatch[1] });
    return;
  }
  if (trimmed === '/vouchers') {
    navigation.navigate('MainTabs', { screen: 'VouchersTab' });
    return;
  }
  if (trimmed === '/favorites') {
    navigation.navigate('MainTabs', { screen: 'FavoritesTab' });
    return;
  }
  if (trimmed === '/account') {
    navigation.navigate('MainTabs', { screen: 'AccountTab' });
    return;
  }
  if (trimmed === '/business') {
    navigation.navigate('BusinessPortal');
    return;
  }
  if (trimmed === '/admin') {
    navigation.navigate('AdminPortal');
    return;
  }
  navigation.navigate('MainTabs', { screen: 'CategoriesTab' });
}

function MainBlueprintHeroBanner({
  width,
  onPress,
}: {
  width: number;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.93} onPress={onPress} style={{ width }}>
      <LinearGradient
        colors={['#035436', '#066B44', '#0B7A4B']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.guestHeroCard}
      >
        <Svg
          viewBox="0 0 380 164"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Path
            d="M115 164C185 152 248 122 308 72C338 46 362 22 380 0V164H115Z"
            fill="#F5B700"
          />
          <Path
            d="M150 164C220 156 278 130 330 84C352 64 368 42 380 22V164H150Z"
            fill="#FFD23F"
            fillOpacity={0.82}
          />
          <Path
            d="M210 164C262 152 315 130 380 96V164H210Z"
            fill="#066B44"
            fillOpacity={0.16}
          />
        </Svg>

        {/* Left Copy */}
        <View style={{ width: '63%', paddingRight: 4, gap: 6 }}>
          <Text style={styles.blueprintHeroTitle}>
            {'Nikmati Berbagai\n'}
            <Text style={{ color: '#FFD23F' }}>{'Manfaat Gratis\n'}</Text>
            dari Mitra Terpercaya
          </Text>
          <Text style={styles.blueprintHeroSub}>
            Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi & event — di satu aplikasi.
          </Text>
        </View>

        {/* Right tilted GRATOZ app phone mockup */}
        <View style={{ width: '37%', alignItems: 'flex-end', justifyContent: 'center' }}>
          <Svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            style={{ position: 'absolute', top: -8, left: 6 }}
          >
            <Path d="M12 3V9" stroke="#FFD23F" strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M5 7L9.5 11" stroke="#FFD23F" strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M18.5 5.5L15 10" stroke="#FFD23F" strokeWidth="2.2" strokeLinecap="round" />
          </Svg>

          <View style={styles.phoneMockOuter}>
            <View style={styles.phoneNotch} />
            <View style={styles.phoneScreen}>
              <LinearGradient
                colors={['#0B7A4B', '#044B2F']}
                style={styles.phoneTopHeader}
              >
                <View style={styles.phoneLogoCircle}>
                  <Svg width={13} height={13} viewBox="0 0 40 40" fill="none">
                    <Path
                      d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
                      fill="#0B7A4B"
                    />
                    <Path
                      d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2V18.2Z"
                      fill="#F5B700"
                    />
                  </Svg>
                </View>
                <Text style={styles.phoneWord}>GRATOZ</Text>
              </LinearGradient>
              <View style={styles.phoneCardsArea}>
                <View style={styles.phoneThumbBox}>
                  <Image
                    source={LOCAL_IMAGES['ayam-geprek.jpg']}
                    style={styles.fillImg}
                    resizeMode="cover"
                  />
                  <View style={[styles.phoneTag, { backgroundColor: '#F5B700' }]}>
                    <Text style={[styles.phoneTagText, { color: '#020617' }]}>GRATIS</Text>
                  </View>
                </View>
                <View style={styles.phoneThumbBox}>
                  <Image
                    source={LOCAL_IMAGES['karaoke-fun.jpg']}
                    style={styles.fillImg}
                    resizeMode="cover"
                  />
                  <View style={[styles.phoneTag, { backgroundColor: '#0B7A4B' }]}>
                    <Text style={[styles.phoneTagText, { color: '#FFFFFF' }]}>FUN</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export function HomeScreen() {
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const {
    user,
    city,
    setCity,
    effectiveCity,
    locationLabel,
    isRealtimeActive,
    enableRealtimeLocation,
    userCoords,
    unreadNotifications,
    logout,
  } = useAuth();

  const { width: screenW } = useWindowDimensions();
  const guestBannerW = screenW - 28;
  const memberBannerW = screenW - 28;

  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [homeBanners, setHomeBanners] = useState<HomeBanner[]>([]);
  const [bannersLoaded, setBannersLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mobileSearch, setMobileSearch] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [comingSoonCat, setComingSoonCat] = useState<Category | null>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [memberDrawerOpen, setMemberDrawerOpen] = useState(false);
  const [memberSummary, setMemberSummary] = useState<{
    activeVouchers: number;
    usedVouchers: number;
    totalClaims: number;
    favoritesCount: number;
  } | null>(null);

  const bannerScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dishSpin = useRef(new Animated.Value(0)).current;
  const ringSpin = useRef(new Animated.Value(0)).current;
  const dishFloat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spin1 = Animated.loop(
      Animated.timing(dishSpin, {
        toValue: 1,
        duration: 22000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const spin2 = Animated.loop(
      Animated.timing(ringSpin, {
        toValue: 1,
        duration: 34000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(dishFloat, {
          toValue: -4,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(dishFloat, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    spin1.start();
    spin2.start();
    bob.start();
    return () => {
      spin1.stop();
      spin2.stop();
      bob.stop();
    };
  }, [dishFloat, dishSpin, ringSpin]);

  const activeMobileSlides = useMemo<HomeBanner[]>(() => {
    if (!bannersLoaded) return FALLBACK_GUEST_BANNERS;
    const filtered = homeBanners.filter((b) => b.is_active && b.show_on_mobile);
    return filtered.length > 0 ? filtered : FALLBACK_GUEST_BANNERS;
  }, [bannersLoaded, homeBanners]);

  const activeMemberMobileSlides = useMemo<HomeBanner[]>(() => {
    if (!bannersLoaded) return FALLBACK_MEMBER_BANNERS;
    const filtered = homeBanners.filter((b) => b.is_active && b.show_on_member_mobile);
    return filtered.length > 0 ? filtered : FALLBACK_MEMBER_BANNERS;
  }, [bannersLoaded, homeBanners]);

  const currentCarouselCount = user
    ? activeMemberMobileSlides.length
    : activeMobileSlides.length;

  // Auto-slide banners every 4.2s matching HomePage.tsx
  useEffect(() => {
    if (currentCarouselCount <= 1) return;
    const w = user ? memberBannerW : guestBannerW;
    const timer = setInterval(() => {
      setBannerIndex((prev) => {
        const next = (prev + 1) % currentCarouselCount;
        bannerScrollRef.current?.scrollTo({ x: next * w, animated: true });
        return next;
      });
    }, 4200);
    return () => clearInterval(timer);
  }, [currentCarouselCount, guestBannerW, memberBannerW, user]);

  const loadBanners = useCallback(async (forceRefresh = false) => {
    try {
      const res = await apiRequest<{ banners: HomeBanner[] }>('/banners', { forceRefresh });
      setHomeBanners(res.banners || []);
      setBannersLoaded(true);
    } catch {
      // Keep fallback banners when offline
    }
  }, []);

  const loadMemberStats = useCallback(async () => {
    if (!user) {
      setMemberSummary(null);
      return;
    }
    try {
      const [vRes, fRes] = await Promise.all([
        apiRequest<{ counts?: { active: number; used?: number; history?: number } }>(
          '/vouchers?tab=active'
        ),
        apiRequest<{ favorites: unknown[] }>('/favorites'),
      ]);
      const activeCount = vRes.counts?.active ?? 0;
      const historyCount = vRes.counts?.history ?? 0;
      const usedCount = vRes.counts?.used ?? 0;
      setMemberSummary({
        activeVouchers: activeCount,
        usedVouchers: usedCount,
        totalClaims: activeCount + historyCount,
        favoritesCount: Array.isArray(fRes.favorites) ? fRes.favorites.length : 0,
      });
    } catch {
      // ignore
    }
  }, [user]);

  const loadData = useCallback(async (forceRefresh = false) => {
    try {
      const qs = new URLSearchParams();
      qs.set('city', effectiveCity);
      if (userCoords) {
        qs.set('lat', String(userCoords.lat));
        qs.set('lng', String(userCoords.lng));
      }
      if (isRealtimeActive) {
        qs.set('sort', 'nearest');
      }

      const [catRes, offersRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/categories', { forceRefresh }),
        apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`, { forceRefresh }),
      ]);

      setCategories(catRes.categories || []);
      setOffers(offersRes.offers || []);
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal memuat katalog penawaran.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [effectiveCity, isRealtimeActive, showToast, userCoords]);

  useEffect(() => {
    loadData();
    loadBanners();
    loadMemberStats();
  }, [loadBanners, loadData, loadMemberStats]);

  const offerIdsKey = useMemo(
    () => offers.map((o) => o.id).sort((a, b) => a - b).join(','),
    [offers]
  );

  const syncHomeStocks = useCallback(async () => {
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
      void syncHomeStocks();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') {
          void syncHomeStocks();
        }
      }, 20_000);
      return () => clearInterval(timer);
    }, [syncHomeStocks])
  );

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
      loadMemberStats();
      showToast(res.message, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui favorit.', 'error');
    }
  };

  const roleBadgeLabel =
    user?.role === 'partner_owner'
      ? 'Mitra'
      : user?.role === 'partner_staff'
      ? 'Kasir'
      : user?.role === 'superadmin'
      ? 'Super Admin'
      : user?.role === 'admin'
      ? 'Admin'
      : user?.role === 'marketing'
      ? 'Marketing'
      : user?.role === 'management'
      ? 'Management'
      : 'Member';

  const dishRotate = dishSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const ringRotate = ringSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  // =========================================================================
  // 1. LOGGED-IN MEMBER MOBILE HOME (Exact 1:1 port of HomePage.tsx lines 934-1610)
  // =========================================================================
  if (user) {
    const orderedCats = sortCategoriesActiveFirst(categories, MEMBER_CAT_ORDER);
    const gratozPoints = (memberSummary?.usedVouchers ?? 0) * 50;

    const isAdmin = user.role === 'admin' || user.role === 'superadmin';
    const isOwner = user.role === 'partner_owner';
    const isStaff = user.role === 'partner_staff';
    const isMarketing = user.role === 'marketing';
    const isManagement = user.role === 'management';

    const bannerHeading = isAdmin
      ? 'Kembali ke Portal\nAdmin Operasional'
      : isMarketing
      ? 'Kembali ke Portal\nMarketing & Partnership'
      : isManagement
      ? 'Kembali ke Portal\nExecutive Management'
      : isOwner
      ? 'Kelola Usaha Anda\ndi GRATOZ Business'
      : isStaff
      ? 'Portal Operasional\nStaff Mitra GRATOZ'
      : 'Ajak Usaha Anda\nBergabung Jadi Mitra GRATOZ';

    const bannerSubtitle = isAdmin
      ? 'Verifikasi program, kelola mitra, pantau voucher, transaksi, dan layanan GRATOZ.'
      : isMarketing
      ? 'Kelola prospek calon mitra, mitra aktif, sebaran kota, dan kampanye promosi.'
      : isManagement
      ? 'Pantau KPI eksekutif, performa FOOD vs FUN, dan keputusan strategis.'
      : isOwner
      ? 'Pantau performa, kelola menu gratis/berbayar, penawaran, dan validasi cabang.'
      : isStaff
      ? 'Scan & validasi voucher member serta pantau riwayat layanan cabang hari ini.'
      : 'Berikan manfaat gratis, jangkau lebih banyak pelanggan, dan tumbuh bersama.';

    const bannerCta = isAdmin
      ? 'Dashboard Admin'
      : isMarketing
      ? 'Portal Marketing'
      : isManagement
      ? 'Portal Exec'
      : isOwner
      ? 'Dashboard Mitra'
      : isStaff
      ? 'Portal Staf'
      : 'Daftar Mitra';

    const onPartnerBannerPress = () => {
      if (isAdmin) navigation.navigate('AdminPortal');
      else if (isMarketing) navigation.navigate('MarketingPortal');
      else if (isManagement) navigation.navigate('ManagementPortal');
      else navigation.navigate('BusinessPortal');
    };

    return (
      <View style={[styles.root, { backgroundColor: '#F7FAF8' }]}>
        {/* Sticky Member Top Bar: Hamburger + GRATOZ Smile Logo | Bell + Avatar */}
        <View
          style={[
            styles.memberTopBar,
            { paddingTop: Math.max(insets.top + 8, 14) },
          ]}
        >
          <View style={styles.memberTopLeft}>
            <TouchableOpacity
              onPress={() => setMemberDrawerOpen(true)}
              style={styles.iconCircle32}
            >
              <Menu size={21} color={COLORS.forest} strokeWidth={2.2} />
            </TouchableOpacity>
            <GratozSmileWordmark size="md" />
          </View>

          <View style={styles.memberTopRight}>
            <TouchableOpacity
              onPress={() => setSearchModalOpen(true)}
              style={styles.iconCircle32}
              accessibilityLabel="Cari promo, mitra, atau perintah cepat"
            >
              <Search size={18} color={COLORS.forest} strokeWidth={2.2} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              style={styles.iconCircle32}
            >
              <Bell size={19} color={COLORS.forest} strokeWidth={2.1} />
              {unreadNotifications > 0 && <View style={styles.bellRedDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'AccountTab' })
              }
              style={styles.memberAvatarBtn}
            >
              {user.avatar_url ? (
                <Image
                  source={resolveImageSource(user.avatar_url)}
                  style={styles.fillImg}
                />
              ) : (
                <Text style={styles.memberAvatarText}>
                  {user.name.charAt(0).toUpperCase()}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: tabBarSpace }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData(true);
                loadBanners(true);
                loadMemberStats();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {/* Unified White + Double Emerald S-Wave Hero + Spinning Dish Plate */}
          <View style={styles.memberWaveHero}>
            <Svg
              viewBox="0 0 412 140"
              preserveAspectRatio="none"
              style={styles.memberWaveSvg}
            >
              <Defs>
                <SvgLinearGradient id="mWaveTop" x1="0" y1="0" x2="412" y2="140" gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#14A362" />
                  <Stop offset="0.58" stopColor="#1BB86F" />
                  <Stop offset="1" stopColor="#0E9357" />
                </SvgLinearGradient>
                <SvgLinearGradient id="mWaveMain" x1="0" y1="140" x2="412" y2="20" gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#045936" />
                  <Stop offset="0.48" stopColor="#077449" />
                  <Stop offset="1" stopColor="#0A8F56" />
                </SvgLinearGradient>
                <SvgLinearGradient id="mWaveHi" x1="0" y1="140" x2="360" y2="60" gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#03462B" stopOpacity="0.45" />
                  <Stop offset="1" stopColor="#10B981" stopOpacity="0.16" />
                </SvgLinearGradient>
              </Defs>
              <Path
                d="M0 32C46 18 98 20 148 38C204 58 258 46 312 22C352 4 386 6 412 18V140H0V32Z"
                fill="url(#mWaveTop)"
              />
              <Path
                d="M0 44C48 30 100 32 152 50C212 70 264 56 320 32C358 16 388 18 412 30V140H0V44Z"
                fill="url(#mWaveMain)"
              />
              <Path
                d="M0 96C95 72 188 118 294 86C348 70 384 74 412 88V140H0V96Z"
                fill="url(#mWaveHi)"
              />
            </Svg>

            <View style={styles.memberGreetingBox}>
              <Text style={styles.memberWelcomeLabel}>Selamat Datang,</Text>
              <View style={styles.memberNameRow}>
                <Text numberOfLines={1} style={styles.memberNameText}>
                  {user.name}
                </Text>
                <View style={styles.memberRolePill}>
                  <Text style={styles.memberRolePillText}>{roleBadgeLabel}</Text>
                </View>
              </View>
            </View>

            {/* Floating & Turntable-Spinning Circular Dish Cutout */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.dishWrap,
                { transform: [{ translateY: dishFloat }] },
              ]}
            >
              <Animated.View
                style={[
                  styles.dishRing,
                  { transform: [{ rotate: ringRotate }] },
                ]}
              />
              <Animated.Image
                source={LOCAL_IMAGES['member-greeting-dish.png']}
                resizeMode="contain"
                style={[
                  styles.dishImg,
                  { transform: [{ rotate: dishRotate }] },
                ]}
              />
            </Animated.View>
          </View>

          {/* Floating 4-Column Quick Stats Card */}
          <View style={styles.quickStatsCard}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
              style={styles.statCol}
            >
              <Ticket size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statCaption}>
                Voucher Saya
              </Text>
              <Text style={styles.statValGreen}>
                {memberSummary?.activeVouchers ?? 0} Aktif
              </Text>
            </TouchableOpacity>

            <View style={styles.statDivider} />

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
              style={styles.statCol}
            >
              <QrCode size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statCaption}>
                Riwayat Klaim
              </Text>
              <Text style={styles.statValDark}>
                {memberSummary?.totalClaims ?? 0} Kali
              </Text>
            </TouchableOpacity>

            <View style={styles.statDivider} />

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'FavoritesTab' })
              }
              style={styles.statCol}
            >
              <Heart size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statCaption}>
                Favorit
              </Text>
              <Text style={styles.statValDark}>
                {memberSummary?.favoritesCount ?? 0}
              </Text>
            </TouchableOpacity>

            <View style={styles.statDivider} />

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'AccountTab' })
              }
              style={styles.statCol}
            >
              <View style={styles.goldStarCircle}>
                <Star size={11} color={COLORS.gold} fill={COLORS.gold} />
              </View>
              <Text numberOfLines={1} style={styles.statCaption}>
                Poin Gratoz
              </Text>
              <Text style={styles.statValGreen}>{gratozPoints} Poin</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
              style={{ paddingLeft: 2 }}
            >
              <ChevronRight size={15} color={COLORS.slate400} />
            </TouchableOpacity>
          </View>

          <View style={styles.memberBody}>
            {/* Smart Search Bar Pill (Tokopedia + Command Palette) */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setSearchModalOpen(true)}
              style={styles.guestSearchWrap}
            >
              <Search size={16} color={COLORS.green} />
              <Text numberOfLines={1} style={[styles.guestSearchInput, { color: COLORS.slate400 }]}>
                Cari makanan, hiburan, mitra...
              </Text>
              <View
                style={{
                  backgroundColor: '#ECFDF5',
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 10,
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.green }}>
                  Cari Cerdas
                </Text>
              </View>
            </TouchableOpacity>

            {/* Compact 112px 3-Banner Carousel */}
            <View style={{ gap: 6 }}>
              <View style={[styles.memberCarouselFrame, { width: memberBannerW }]}>
                <ScrollView
                  ref={bannerScrollRef}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.round(
                      e.nativeEvent.contentOffset.x / memberBannerW
                    );
                    setBannerIndex(idx);
                  }}
                >
                  {activeMemberMobileSlides.map((slide) => {
                    const onSlidePress = () =>
                      navigateBannerUrl(slide.link_url, navigation);

                    if (slide.display_mode === 'image' && slide.image_url) {
                      return (
                        <TouchableOpacity
                          key={slide.id}
                          activeOpacity={0.93}
                          onPress={onSlidePress}
                          style={[
                            styles.memberSlide,
                            { width: memberBannerW, paddingHorizontal: 0 },
                          ]}
                        >
                          <Image
                            source={resolveImageSource(slide.image_url)}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      );
                    }

                    if (
                      slide.template_key === 'member_main' ||
                      slide.template_key === 'main'
                    ) {
                      const title = slide.title || 'Nikmati Berbagai Penawaran Gratis';
                      const hl = slide.highlight_text || 'Gratis';
                      const mainTitle =
                        hl && title.includes(hl)
                          ? title.replace(hl, '').trim()
                          : title;
                      return (
                        <TouchableOpacity
                          key={slide.id}
                          activeOpacity={0.93}
                          onPress={onSlidePress}
                          style={[styles.memberSlide, { width: memberBannerW }]}
                        >
                          <Image
                            source={resolveImageSource(
                              slide.image_url || '/images/member-promo-food.jpg'
                            )}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                          <LinearGradient
                            colors={[
                              'rgba(2,75,47,0.98)',
                              'rgba(4,90,56,0.92)',
                              'rgba(4,90,56,0.18)',
                              'rgba(4,90,56,0)',
                            ]}
                            locations={[0, 0.36, 0.56, 0.72]}
                            start={{ x: 0, y: 0.5 }}
                            end={{ x: 1, y: 0.5 }}
                            style={StyleSheet.absoluteFill}
                          />
                          <View style={{ width: '48%', gap: 4 }}>
                            <Text numberOfLines={3} style={styles.memberPromoTitle}>
                              {mainTitle}
                            </Text>
                            <View style={styles.tiltedGratisBadge}>
                              <Text style={styles.tiltedGratisText}>{hl}</Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    }

                    const isFunSlide =
                      slide.template_key === 'fun' || slide.theme_color === 'purple';
                    const theme = getBannerTheme(slide.theme_color);
                    const lines = splitTitleTwoLines(
                      slide.title,
                      slide.highlight_text
                    );

                    return (
                      <TouchableOpacity
                        key={slide.id}
                        activeOpacity={0.93}
                        onPress={onSlidePress}
                        style={[
                          styles.memberSlide,
                          { width: memberBannerW, backgroundColor: theme.base },
                        ]}
                      >
                        <Image
                          source={resolveImageSource(
                            slide.image_url,
                            isFunSlide ? 'fun' : 'food'
                          )}
                          style={styles.rightPhoto60}
                          resizeMode="cover"
                        />
                        <LinearGradient
                          colors={theme.grad}
                          locations={[0, 0.43, 0.62, 1]}
                          start={{ x: 0, y: 0.5 }}
                          end={{ x: 1, y: 0.5 }}
                          style={StyleSheet.absoluteFill}
                        />
                        <View style={{ width: '64%', gap: 4 }}>
                          {isFunSlide ? (
                            <View style={styles.funWhiteBadge}>
                              <FunTicketsGlyph
                                size={12}
                                color="#190854"
                                cutoutColor="#FFFFFF"
                              />
                              <Text style={styles.funWhiteBadgeText}>
                                {slide.badge_text || 'FUN'}
                              </Text>
                            </View>
                          ) : (
                            <View style={styles.miniYellowTag}>
                              <Text style={styles.miniYellowTagText}>
                                {slide.badge_text || 'FOOD • GRATIS'}
                              </Text>
                            </View>
                          )}
                          <Text numberOfLines={2} style={styles.memberSlideHeading}>
                            {lines[1] ? `${lines[0]}\n${lines[1]}` : lines[0]}
                          </Text>
                          <View style={styles.inlineLinkYellow}>
                            <Text style={styles.inlineLinkYellowText}>
                              {slide.cta_label || 'Lihat Penawaran'}
                            </Text>
                            <ChevronRight size={12} color="#FFD23F" />
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {activeMemberMobileSlides.length > 1 && (
                <View style={styles.dotsRow}>
                  {activeMemberMobileSlides.map((slide, idx) => (
                    <TouchableOpacity
                      key={slide.id}
                      onPress={() => {
                        setBannerIndex(idx);
                        bannerScrollRef.current?.scrollTo({
                          x: idx * memberBannerW,
                          animated: true,
                        });
                      }}
                      hitSlop={6}
                    >
                      <View
                        style={[
                          styles.dot,
                          bannerIndex % activeMemberMobileSlides.length === idx && {
                            backgroundColor: COLORS.forest,
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Jelajahi Kategori — Single Horizontal Row Strip */}
            <View style={{ gap: 8 }}>
              <View style={styles.secHeader}>
                <Text style={styles.secTitle}>Jelajahi Kategori</Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
                  }
                  style={styles.seeAllRow}
                >
                  <Text style={styles.seeAllText}>Lihat Semua</Text>
                  <ChevronRight size={14} color={COLORS.green} />
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}
              >
                {orderedCats.map((cat) => {
                  const isActive = cat.status === 'active';
                  const lbl = MEMBER_CAT_LABEL[cat.slug] || cat.name;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      activeOpacity={0.88}
                      onPress={() =>
                        isActive
                          ? navigation.navigate('CategoryOffers', { slug: cat.slug })
                          : setComingSoonCat(cat)
                      }
                      style={[
                        styles.memberCatStripCard,
                        isActive
                          ? styles.memberCatStripActive
                          : styles.memberCatStripInactive,
                      ]}
                    >
                      <View style={!isActive && { opacity: 0.55 }}>
                        <BlueprintCategoryIcon slug={cat.slug} size={28} />
                      </View>
                      <Text numberOfLines={2} style={styles.memberCatStripLabel}>
                        {lbl}
                      </Text>
                      <View
                        style={[
                          styles.memberCatStripPill,
                          {
                            backgroundColor: isActive
                              ? COLORS.green
                              : COLORS.slate100,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.memberCatStripPillText,
                            { color: isActive ? '#FFFFFF' : COLORS.slate500 },
                          ]}
                        >
                          {isActive ? 'Aktif' : 'Segera Hadir'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Penawaran Terdekat — Horizontal member_card Carousel */}
            <View style={{ gap: 10 }}>
              <View style={styles.secHeader}>
                <Text style={styles.secTitle}>Penawaran Terdekat</Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('CategoryOffers', { slug: 'food' })
                  }
                  style={styles.seeAllRow}
                >
                  <Text style={styles.seeAllText}>Lihat Semua</Text>
                  <ChevronRight size={14} color={COLORS.green} />
                </TouchableOpacity>
              </View>

              {loading ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingRight: 8 }}
                >
                  {[1, 2, 3].map((i) => (
                    <OfferCardSkeleton key={i} width={184} />
                  ))}
                </ScrollView>
              ) : offers.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyCardTitle}>
                    Belum ada penawaran di area ini
                  </Text>
                  <TouchableOpacity
                    onPress={() => setCity('Semua Kota')}
                    style={styles.emptyCardBtn}
                  >
                    <Text style={styles.emptyCardBtnText}>
                      Tampilkan Semua Tempat
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={194}
                  decelerationRate="fast"
                  contentContainerStyle={{ gap: 10, paddingRight: 8 }}
                >
                  {offers.slice(0, 12).map((offer) => (
                    <View key={offer.id} style={{ width: 184 }}>
                      <OfferCard
                        offer={offer}
                        layout="member_card"
                        onPress={(o) =>
                          navigation.navigate('OfferDetail', { slug: o.slug })
                        }
                        onToggleFavorite={handleToggleFavorite}
                      />
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Cream Partner Recruitment / Portal Banner */}
            <LinearGradient
              colors={['#FFF9E6', '#FFF6D6', '#FFF1C4']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.creamPartnerBanner}
            >
              {isAdmin ? (
                <LinearGradient
                  colors={['#0D8E52', '#044B2F']}
                  style={styles.adminShieldBox}
                >
                  <ShieldCheck size={24} color="#FFFFFF" />
                </LinearGradient>
              ) : (
                <StorefrontPartnerEmblem size={44} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.creamBannerTitle}>{bannerHeading}</Text>
                <Text style={styles.creamBannerSub}>{bannerSubtitle}</Text>
              </View>
              <TouchableOpacity activeOpacity={0.88} onPress={onPartnerBannerPress}>
                <LinearGradient
                  colors={['#0D7E52', '#044B2F']}
                  style={styles.creamBannerCta}
                >
                  <Text style={styles.creamBannerCtaText}>{bannerCta}</Text>
                  <ChevronRight size={13} color="#FFFFFF" strokeWidth={2.5} />
                </LinearGradient>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </ScrollView>

        {/* Left Slide-in Sidebar Drawer matching HomePage.tsx */}
        <Modal
          visible={memberDrawerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMemberDrawerOpen(false)}
        >
          <View style={styles.drawerBackdrop}>
            <View style={[styles.drawerPanel, { paddingTop: insets.top }]}>
              <LinearGradient
                colors={['#0D9460', '#066B44', '#044B2F']}
                style={styles.drawerHeader}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: 10,
                    marginBottom: 4,
                    borderBottomWidth: 1,
                    borderBottomColor: 'rgba(255,255,255,0.15)',
                  }}
                >
                  <GratozLogo dark mini />
                  <TouchableOpacity
                    onPress={() => setMemberDrawerOpen(false)}
                    style={styles.drawerCloseBtn}
                  >
                    <X size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.drawerAvatar, { overflow: 'hidden' }]}>
                    {user.avatar_url ? (
                      <Image
                        source={resolveImageSource(user.avatar_url)}
                        style={styles.fillImg}
                      />
                    ) : (
                      <Text style={styles.drawerAvatarText}>
                        {user.name.charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text numberOfLines={1} style={styles.drawerName}>
                        {user.name}
                      </Text>
                      <View style={styles.memberRolePill}>
                        <Text style={styles.memberRolePillText}>{roleBadgeLabel}</Text>
                      </View>
                    </View>
                    <Text numberOfLines={1} style={styles.drawerSub}>
                      {user.member_number || user.email || user.phone}
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              <View style={styles.drawerLocBox}>
                <Text style={styles.drawerSectionCaption}>LOKASI PENAWARAN</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => {
                      enableRealtimeLocation();
                      setMemberDrawerOpen(false);
                    }}
                    style={[
                      styles.drawerLocBtn,
                      isRealtimeActive && styles.drawerLocBtnActive,
                    ]}
                  >
                    <LocateFixed
                      size={13}
                      color={isRealtimeActive ? COLORS.green : COLORS.slate700}
                    />
                    <Text
                      style={[
                        styles.drawerLocBtnText,
                        isRealtimeActive && { color: COLORS.green },
                      ]}
                    >
                      Terdekat
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setCity('Semua Kota');
                      setMemberDrawerOpen(false);
                    }}
                    style={[
                      styles.drawerLocBtn,
                      !isRealtimeActive &&
                        city === 'Semua Kota' &&
                        styles.drawerLocBtnActive,
                    ]}
                  >
                    <Compass
                      size={13}
                      color={
                        !isRealtimeActive && city === 'Semua Kota'
                          ? COLORS.green
                          : COLORS.slate700
                      }
                    />
                    <Text
                      style={[
                        styles.drawerLocBtnText,
                        !isRealtimeActive &&
                          city === 'Semua Kota' && { color: COLORS.green },
                      ]}
                    >
                      Semua
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView contentContainerStyle={styles.drawerNav}>
                <TouchableOpacity
                  onPress={() => setMemberDrawerOpen(false)}
                  style={[styles.drawerLink, { backgroundColor: COLORS.emerald50 }]}
                >
                  <Home size={16} color={COLORS.green} />
                  <Text style={[styles.drawerLinkText, { color: COLORS.forest }]}>
                    Beranda
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('MainTabs', { screen: 'CategoriesTab' });
                  }}
                  style={styles.drawerLink}
                >
                  <Grid2x2 size={16} color={COLORS.slate400} />
                  <Text style={styles.drawerLinkText}>Jelajahi Kategori</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('MainTabs', { screen: 'VouchersTab' });
                  }}
                  style={styles.drawerLink}
                >
                  <Ticket size={16} color={COLORS.slate400} />
                  <Text style={styles.drawerLinkText}>
                    Voucher Saya ({memberSummary?.activeVouchers ?? 0})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('MainTabs', { screen: 'FavoritesTab' });
                  }}
                  style={styles.drawerLink}
                >
                  <Heart size={16} color={COLORS.slate400} />
                  <Text style={styles.drawerLinkText}>
                    Favorit Saya ({memberSummary?.favoritesCount ?? 0})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('MainTabs', { screen: 'AccountTab' });
                  }}
                  style={styles.drawerLink}
                >
                  <UserIcon size={16} color={COLORS.slate400} />
                  <Text style={styles.drawerLinkText}>Akun & Bantuan</Text>
                </TouchableOpacity>

                <View style={styles.drawerDivider} />
                <Text style={styles.drawerSectionCaption}>
                  PORTAL MITRA & OPERASIONAL
                </Text>

                {(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin') && (
                  <TouchableOpacity
                    onPress={() => {
                      setMemberDrawerOpen(false);
                      navigation.navigate('MarketingPortal');
                    }}
                    style={[styles.drawerLink, { backgroundColor: COLORS.emerald50 }]}
                  >
                    <Megaphone size={16} color={COLORS.green} />
                    <Text style={[styles.drawerLinkText, { color: COLORS.green }]}>
                      Marketing & Partnership
                    </Text>
                  </TouchableOpacity>
                )}
                {(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin') && (
                  <TouchableOpacity
                    onPress={() => {
                      setMemberDrawerOpen(false);
                      navigation.navigate('ManagementPortal');
                    }}
                    style={styles.drawerLink}
                  >
                    <BarChart3 size={16} color={COLORS.green} />
                    <Text style={styles.drawerLinkText}>Executive Management</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('BusinessPortal');
                  }}
                  style={[styles.drawerLink, { backgroundColor: COLORS.emerald50 }]}
                >
                  <Building2 size={16} color={COLORS.green} />
                  <Text style={[styles.drawerLinkText, { color: COLORS.green }]}>
                    GRATOZ Business
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    navigation.navigate('StaffLogin');
                  }}
                  style={styles.drawerLink}
                >
                  <QrCode size={16} color={COLORS.green} />
                  <Text style={styles.drawerLinkText}>Login Staff Mitra</Text>
                </TouchableOpacity>
                {(user.role === 'admin' || user.role === 'superadmin') && (
                  <TouchableOpacity
                    onPress={() => {
                      setMemberDrawerOpen(false);
                      navigation.navigate('AdminPortal');
                    }}
                    style={styles.drawerLink}
                  >
                    <ShieldCheck size={16} color={COLORS.green} />
                    <Text style={styles.drawerLinkText}>Admin GRATOZ</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>

              <View
                style={[
                  styles.drawerFooter,
                  { paddingBottom: Math.max(insets.bottom + 10, 14) },
                ]}
              >
                <TouchableOpacity
                  onPress={() => {
                    setMemberDrawerOpen(false);
                    Alert.alert(
                      'Keluar dari Akun?',
                      'Anda harus masuk kembali untuk mengakses voucher, saldo, dan favorit Anda.',
                      [
                        { text: 'Batal', style: 'cancel' },
                        {
                          text: 'Ya, Keluar',
                          style: 'destructive',
                          onPress: () => {
                            void logout();
                          },
                        },
                      ],
                    );
                  }}
                  style={styles.drawerLogoutBtn}
                >
                  <LogOut size={15} color={COLORS.rose600} />
                  <Text style={styles.drawerLogoutText}>Keluar Akun</Text>
                </TouchableOpacity>
              </View>
            </View>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setMemberDrawerOpen(false)}
            />
          </View>
        </Modal>

        <ComingSoonModal
          category={comingSoonCat}
          visible={!!comingSoonCat}
          onClose={() => setComingSoonCat(null)}
        />
        <SearchCommandModal
          visible={searchModalOpen}
          initialQuery={mobileSearch}
          onClose={() => setSearchModalOpen(false)}
        />
      </View>
    );
  }

  // =========================================================================
  // 2. GUEST MOBILE HOME (Exact 1:1 port of HomePage.tsx lines 1612-1794)
  // =========================================================================
  const sortedGuestCats = sortCategoriesActiveFirst(categories, [...ROW1_SLUGS, ...ROW2_SLUGS]);
  const row1Cats = sortedGuestCats.slice(0, 4);
  const row2Cats = sortedGuestCats.slice(4, 7);
  const foodOffers = offers.filter((o) => o.category?.slug === 'food');
  const funOffers = offers.filter((o) => o.category?.slug === 'fun');

  const renderBlueprintCatTile = (cat: Category) => {
    const isActive = cat.status === 'active';
    const label = SHORT_CATEGORY_LABEL[cat.slug] || cat.name;

    const content = (
      <>
        <View style={{ height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <BlueprintCategoryIcon slug={cat.slug} size={34} />
        </View>
        <Text numberOfLines={1} style={styles.bpTileLabel}>
          {label}
        </Text>
        <View
          style={[
            styles.bpTilePill,
            { backgroundColor: isActive ? '#19B768' : '#ECEFF3' },
          ]}
        >
          <Text
            style={[
              styles.bpTilePillText,
              { color: isActive ? '#FFFFFF' : COLORS.slate600 },
            ]}
          >
            {isActive ? 'Aktif' : 'Segera Hadir'}
          </Text>
        </View>
      </>
    );

    if (isActive) {
      return (
        <TouchableOpacity
          key={cat.id}
          activeOpacity={0.88}
          onPress={() => navigation.navigate('CategoryOffers', { slug: cat.slug })}
          style={{ flex: 1 }}
        >
          <LinearGradient
            colors={['#F4FCF7', '#E9F8EF']}
            style={[styles.bpTileBase, styles.bpTileActiveBorder]}
          >
            {content}
          </LinearGradient>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={cat.id}
        activeOpacity={0.88}
        onPress={() => setComingSoonCat(cat)}
        style={[styles.bpTileBase, styles.bpTileInactive, { flex: 1 }]}
      >
        {content}
      </TouchableOpacity>
    );
  };

  const renderHorizontalOfferSection = (
    title: string,
    items: Offer[],
    categorySlug: 'food' | 'fun'
  ) => (
    <View style={{ gap: 10 }}>
      <View style={styles.secHeader}>
        <Text style={styles.secTitle}>{title}</Text>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('CategoryOffers', { slug: categorySlug })
          }
          style={styles.seeAllRow}
        >
          <Text style={styles.seeAllText}>Lihat Semua</Text>
          <ChevronRight size={14} color={COLORS.green} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingRight: 8 }}
        >
          {[1, 2, 3].map((i) => (
            <OfferCardSkeleton key={i} width={172} />
          ))}
        </ScrollView>
      ) : items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyCardTitle}>
            Belum ada penawaran {categorySlug.toUpperCase()} di "{city}"
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={enableRealtimeLocation}
              style={styles.emptyCardBtn}
            >
              <Text style={styles.emptyCardBtnText}>Terdekat</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setCity('Semua Kota')}
              style={styles.emptyCardOutlineBtn}
            >
              <Text style={styles.emptyCardOutlineText}>Semua Tempat</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={182}
          decelerationRate="fast"
          contentContainerStyle={{ gap: 10, paddingRight: 8 }}
        >
          {items.slice(0, 10).map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              layout="carousel"
              onPress={(o) =>
                navigation.navigate('OfferDetail', { slug: o.slug })
              }
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <MobileGlobalHeader />

      <ScrollView
        contentContainerStyle={[styles.guestBody, { paddingBottom: tabBarSpace }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData(true);
              loadBanners(true);
            }}
            colors={[COLORS.green]}
          />
        }
      >
        {/* Auto-sliding 3-Banner Carousel */}
        <View style={{ gap: 8 }}>
          <View style={[styles.guestCarouselFrame, { width: guestBannerW }]}>
            <ScrollView
              ref={bannerScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(
                  e.nativeEvent.contentOffset.x / guestBannerW
                );
                setBannerIndex(idx);
              }}
            >
              {activeMobileSlides.map((slide) => {
                const onSlidePress = () =>
                  navigateBannerUrl(slide.link_url, navigation);

                if (slide.display_mode === 'image' && slide.image_url) {
                  return (
                    <TouchableOpacity
                      key={slide.id}
                      activeOpacity={0.93}
                      onPress={onSlidePress}
                      style={{
                        width: guestBannerW,
                        height: 166,
                        backgroundColor: COLORS.slate100,
                      }}
                    >
                      <Image
                        source={resolveImageSource(slide.image_url)}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  );
                }

                if (slide.template_key === 'main') {
                  return (
                    <MainBlueprintHeroBanner
                      key={slide.id}
                      width={guestBannerW}
                      onPress={onSlidePress}
                    />
                  );
                }

                const isFunSlide =
                  slide.template_key === 'fun' || slide.theme_color === 'purple';
                const theme = getBannerTheme(slide.theme_color);
                const lines = splitTitleTwoLines(
                  slide.title,
                  slide.highlight_text
                );

                return (
                  <TouchableOpacity
                    key={slide.id}
                    activeOpacity={0.93}
                    onPress={onSlidePress}
                    style={[
                      styles.guestBlendedBanner,
                      { width: guestBannerW, backgroundColor: theme.base },
                    ]}
                  >
                    <Image
                      source={resolveImageSource(
                        slide.image_url,
                        isFunSlide ? 'fun' : 'food'
                      )}
                      style={styles.rightPhoto66}
                      resizeMode="cover"
                    />
                    <LinearGradient
                      colors={theme.grad}
                      locations={[0, 0.43, 0.6, 1]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={{ width: '64%', gap: 6 }}>
                      {isFunSlide ? (
                        <View style={styles.funWhiteBadge}>
                          <FunTicketsGlyph
                            size={13}
                            color="#190854"
                            cutoutColor="#FFFFFF"
                          />
                          <Text style={styles.funWhiteBadgeText}>
                            {slide.badge_text || 'FUN'}
                          </Text>
                        </View>
                      ) : slide.badge_text ? (
                        <View style={styles.miniYellowTag}>
                          <Text style={styles.miniYellowTagText}>
                            {slide.badge_text}
                          </Text>
                        </View>
                      ) : null}
                      <Text numberOfLines={2} style={styles.blendedTitle}>
                        {lines[1] ? `${lines[0]}\n${lines[1]}` : lines[0]}
                      </Text>
                      {!!slide.subtitle && (
                        <Text numberOfLines={2} style={styles.blendedSub}>
                          {slide.subtitle}
                        </Text>
                      )}
                      <View style={styles.whiteCtaPill}>
                        <Text
                          style={[styles.whiteCtaText, { color: COLORS.green }]}
                        >
                          {slide.cta_label || 'Lihat Penawaran'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {activeMobileSlides.length > 1 && (
            <View style={styles.dotsRow}>
              {activeMobileSlides.map((slide, idx) => {
                const theme = getBannerTheme(slide.theme_color);
                return (
                  <TouchableOpacity
                    key={slide.id}
                    onPress={() => {
                      setBannerIndex(idx);
                      bannerScrollRef.current?.scrollTo({
                        x: idx * guestBannerW,
                        animated: true,
                      });
                    }}
                    hitSlop={6}
                  >
                    <View
                      style={[
                        styles.dot,
                        bannerIndex % activeMobileSlides.length === idx && {
                          backgroundColor: theme.dot,
                        },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Pilih Kategori Manfaat (4 + 3 colorful icon grid matching Image 1) */}
        <View style={{ gap: 10 }}>
          <View style={styles.secHeader}>
            <Text style={styles.secTitle}>Pilih Kategori Manfaat</Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
              style={styles.seeAllRow}
            >
              <Text style={styles.seeAllText}>Lihat Semua</Text>
              <ChevronRight size={14} color={COLORS.green} />
            </TouchableOpacity>
          </View>

          {categories.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {row1Cats.map(renderBlueprintCatTile)}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {row2Cats.map(renderBlueprintCatTile)}
              </View>
            </View>
          )}
        </View>

        {/* Search Input opening Tokopedia-style Command Palette */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setSearchModalOpen(true)}
          style={styles.guestSearchWrap}
        >
          <Search size={16} color={COLORS.green} />
          <TextInput
            editable={false}
            pointerEvents="none"
            value={mobileSearch}
            placeholder="Cari menu, mitra, atau perintah cepat..."
            placeholderTextColor={COLORS.slate400}
            style={styles.guestSearchInput}
          />
          <View
            style={{
              backgroundColor: '#ECFDF5',
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 10,
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.green }}>
              Cari Cerdas
            </Text>
          </View>
        </TouchableOpacity>

        {/* Location chips + Horizontal Popular Offer Carousels */}
        <View style={{ gap: 14 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            <TouchableOpacity
              onPress={enableRealtimeLocation}
              style={[
                styles.locQuickChip,
                isRealtimeActive && styles.locQuickChipActive,
              ]}
            >
              <LocateFixed
                size={12}
                color={isRealtimeActive ? COLORS.green : COLORS.slate600}
              />
              <Text
                style={[
                  styles.locQuickChipText,
                  isRealtimeActive && { color: COLORS.green },
                ]}
              >
                {isRealtimeActive ? `Terdekat • ${locationLabel}` : 'Terdekat'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setCity('Semua Kota')}
              style={[
                styles.locQuickChip,
                !isRealtimeActive &&
                  city === 'Semua Kota' &&
                  styles.locQuickChipActive,
              ]}
            >
              <Compass
                size={12}
                color={
                  !isRealtimeActive && city === 'Semua Kota'
                    ? COLORS.green
                    : COLORS.slate600
                }
              />
              <Text
                style={[
                  styles.locQuickChipText,
                  !isRealtimeActive &&
                    city === 'Semua Kota' && { color: COLORS.green },
                ]}
              >
                Semua Tempat
              </Text>
            </TouchableOpacity>

            {!isRealtimeActive && city !== 'Semua Kota' && (
              <View style={styles.locDarkChip}>
                <MapPin size={12} color="#34D399" />
                <Text style={styles.locDarkChipText}>{city}</Text>
              </View>
            )}
          </ScrollView>

          {renderHorizontalOfferSection('Penawaran FOOD Terpopuler', foodOffers, 'food')}
          {renderHorizontalOfferSection('Penawaran FUN Terpopuler', funOffers, 'fun')}
        </View>

        {/* CU-01 Mobile Partner Recruitment Banner */}
        <LinearGradient
          colors={['#FFF9E6', '#FFF6D6', '#FFF1C4']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.creamPartnerBanner}
        >
          <StorefrontPartnerEmblem size={44} />
          <View style={{ flex: 1 }}>
            <Text style={styles.creamBannerTitle}>
              {'Ajak Usaha Anda\nBergabung Jadi Mitra GRATOZ'}
            </Text>
            <Text style={styles.creamBannerSub}>
              Berikan manfaat gratis, jangkau lebih banyak pelanggan, dan tumbuh bersama.
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() =>
              navigation.navigate('Auth', { initialMode: 'register' })
            }
          >
            <LinearGradient
              colors={['#0D7E52', '#044B2F']}
              style={styles.creamBannerCta}
            >
              <Text style={styles.creamBannerCtaText}>Daftar Mitra</Text>
              <ChevronRight size={13} color="#FFFFFF" strokeWidth={2.5} />
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </ScrollView>

      <ComingSoonModal
        category={comingSoonCat}
        visible={!!comingSoonCat}
        onClose={() => setComingSoonCat(null)}
      />
      <SearchCommandModal
        visible={searchModalOpen}
        initialQuery={mobileSearch}
        onClose={() => setSearchModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  fillImg: { width: '100%', height: '100%' },

  // Guest Mobile Home
  guestBody: { paddingHorizontal: 14, paddingTop: 12, gap: 16 },
  guestCarouselFrame: {
    borderRadius: 24,
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  guestHeroCard: {
    minHeight: 166,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  blueprintHeroTitle: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  blueprintHeroSub: {
    fontSize: 9.5,
    lineHeight: 13,
    color: 'rgba(236,253,245,0.95)',
  },
  phoneMockOuter: {
    width: 92,
    height: 136,
    borderRadius: 18,
    backgroundColor: '#0F172A',
    padding: 4,
    transform: [{ rotate: '-6deg' }, { translateY: 6 }],
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    ...SHADOWS.md,
  },
  phoneNotch: {
    position: 'absolute',
    top: 7,
    alignSelf: 'center',
    width: 30,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#0F172A',
    zIndex: 10,
  },
  phoneScreen: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  phoneTopHeader: {
    paddingTop: 10,
    paddingBottom: 6,
    alignItems: 'center',
  },
  phoneLogoCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneWord: {
    fontSize: 7,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    marginTop: 2,
  },
  phoneCardsArea: {
    flex: 1,
    padding: 5,
    gap: 5,
    backgroundColor: '#F8FAFC',
  },
  phoneThumbBox: {
    height: 34,
    borderRadius: 7,
    overflow: 'hidden',
    position: 'relative',
  },
  phoneTag: {
    position: 'absolute',
    top: 2,
    left: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  phoneTagText: { fontSize: 5.5, fontWeight: '900' },

  guestBlendedBanner: {
    minHeight: 166,
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  rightPhoto66: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '66%',
    height: '100%',
  },
  rightPhoto60: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '60%',
    height: '100%',
  },
  blendedTitle: {
    fontSize: 18.5,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  blendedSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 15,
  },
  whiteCtaPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    marginTop: 4,
    ...SHADOWS.sm,
  },
  whiteCtaText: { fontSize: 11, fontWeight: '800' },

  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },

  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  secTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  seeAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 12, fontWeight: '700', color: COLORS.green },

  bpTileBase: {
    borderRadius: 16,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.xs,
  },
  bpTileActiveBorder: {
    borderWidth: 1.5,
    borderColor: 'rgba(11,122,75,0.45)',
  },
  bpTileInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
  },
  bpTileLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate900,
    marginTop: 4,
  },
  bpTilePill: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  bpTilePillText: { fontSize: 8.5, fontWeight: '700' },

  guestSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    paddingHorizontal: 14,
    height: 42,
  },
  guestSearchInput: { flex: 1, fontSize: 12.5, color: COLORS.slate800 },

  locQuickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  locQuickChipActive: {
    backgroundColor: COLORS.emerald50,
    borderColor: 'rgba(11,122,75,0.35)',
  },
  locQuickChipText: { fontSize: 11, fontWeight: '700', color: COLORS.slate600 },
  locDarkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: COLORS.slate900,
  },
  locDarkChipText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },

  creamPartnerBanner: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245,227,172,0.95)',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.xs,
  },
  adminShieldBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creamBannerTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 14.5,
    color: COLORS.slate900,
  },
  creamBannerSub: {
    fontSize: 9.5,
    lineHeight: 12.5,
    color: COLORS.slate600,
    marginTop: 3,
  },
  creamBannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    ...SHADOWS.xs,
  },
  creamBannerCtaText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },

  loadingPad: { paddingVertical: 26, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyCardTitle: { fontSize: 12, fontWeight: '700', color: COLORS.slate800 },
  emptyCardBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
  },
  emptyCardBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  emptyCardOutlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
  },
  emptyCardOutlineText: { color: COLORS.slate700, fontSize: 11, fontWeight: '700' },

  // Logged-In Member Mobile Home
  memberTopBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(241,245,249,0.9)',
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    ...SHADOWS.xs,
  },
  memberTopLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  memberTopRight: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  iconCircle32: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellRedDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.rose500,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  memberAvatarBtn: {
    width: 33,
    height: 33,
    borderRadius: 17,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.emerald100,
  },
  memberAvatarText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

  memberWaveHero: {
    backgroundColor: '#FFFFFF',
    minHeight: 146,
    justifyContent: 'flex-end',
    position: 'relative',
    overflow: 'hidden',
  },
  memberWaveSvg: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 126,
  },
  memberGreetingBox: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 32,
    paddingRight: 136,
    gap: 2,
    zIndex: 10,
  },
  memberWelcomeLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#ECFDF5',
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberNameText: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FFFFFF',
    maxWidth: 168,
  },
  memberRolePill: {
    backgroundColor: '#FFD23F',
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 99,
  },
  memberRolePillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#020617',
  },
  dishWrap: {
    position: 'absolute',
    right: 12,
    bottom: 14,
    width: 112,
    height: 112,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,210,63,0.75)',
  },
  dishImg: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },

  quickStatsCard: {
    marginTop: -16,
    marginHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    paddingVertical: 11,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
    ...SHADOWS.md,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  statDivider: { width: 1, height: 34, backgroundColor: COLORS.slate100 },
  statCaption: { fontSize: 8.5, fontWeight: '600', color: COLORS.slate500 },
  statValGreen: { fontSize: 10.5, fontWeight: '800', color: COLORS.forest },
  statValDark: { fontSize: 10.5, fontWeight: '800', color: COLORS.slate900 },
  goldStarCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFF4C4',
    borderWidth: 1,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },

  memberBody: { paddingHorizontal: 14, paddingTop: 14, gap: 16 },
  memberCarouselFrame: {
    height: 112,
    borderRadius: 16,
    overflow: 'hidden',
    ...SHADOWS.sm,
  },
  memberSlide: {
    height: 112,
    paddingHorizontal: 14,
    backgroundColor: '#044B2F',
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  memberPromoTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 15,
    color: '#FFFFFF',
  },
  tiltedGratisBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFD23F',
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 7,
    transform: [{ rotate: '-2deg' }],
  },
  tiltedGratisText: { fontSize: 12.5, fontWeight: '900', color: '#044B2F' },
  miniYellowTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFD23F',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  miniYellowTagText: { fontSize: 8.5, fontWeight: '900', color: '#044B2F' },
  memberSlideHeading: {
    fontSize: 14.5,
    fontWeight: '900',
    lineHeight: 16.5,
    color: '#FFFFFF',
  },
  inlineLinkYellow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  inlineLinkYellowText: { fontSize: 10, fontWeight: '700', color: '#FFD23F' },
  funWhiteBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  funWhiteBadgeText: { fontSize: 9.5, fontWeight: '900', color: '#190854' },

  memberCatStripCard: {
    width: 68,
    borderRadius: 16,
    paddingHorizontal: 5,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 4,
    ...SHADOWS.xs,
  },
  memberCatStripActive: {
    backgroundColor: '#F6FCEB',
    borderWidth: 1,
    borderColor: '#DFD89E',
  },
  memberCatStripInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
  },
  memberCatStripLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: COLORS.slate900,
    textAlign: 'center',
    lineHeight: 9.5,
    minHeight: 19,
  },
  memberCatStripPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
  },
  memberCatStripPillText: { fontSize: 7, fontWeight: '800' },

  // Drawer
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(2,6,23,0.45)',
  },
  drawerPanel: {
    width: 282,
    maxWidth: '82%',
    backgroundColor: '#FFFFFF',
    height: '100%',
    ...SHADOWS.lg,
  },
  drawerHeader: { padding: 16, gap: 6 },
  drawerAvatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  drawerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: '#FFD23F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerAvatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  drawerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerName: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', flexShrink: 1 },
  drawerSub: { color: '#D1FAE5', fontSize: 11 },
  drawerLocBox: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    gap: 6,
  },
  drawerSectionCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate400,
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  drawerLocBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  drawerLocBtnActive: {
    backgroundColor: COLORS.emerald50,
    borderColor: 'rgba(11,122,75,0.4)',
  },
  drawerLocBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700 },
  drawerNav: { padding: 10, gap: 4 },
  drawerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  drawerLinkText: { fontSize: 12.5, fontWeight: '700', color: COLORS.slate700 },
  drawerDivider: {
    height: 1,
    backgroundColor: COLORS.slate100,
    marginVertical: 6,
  },
  drawerFooter: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  drawerLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  drawerLogoutText: { fontSize: 12, fontWeight: '800', color: COLORS.rose600 },
});
