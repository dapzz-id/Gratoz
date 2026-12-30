import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  Calendar,
  ChevronRight,
  Gamepad2,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  MapPin,
  Ticket,
} from 'lucide-react-native';
import { ApiError, apiRequest } from '../api/client';
import { useTabBarSpace } from '../components/CustomTabBar';
import { FoodGlyph } from '../components/CategoryIcon';
import { ListRowSkeleton } from '../components/Skeleton';
import { MobileGlobalHeader } from '../components/MobileGlobalHeader';
import { SwipeToDismissRow } from '../components/SwipeToDismissRow';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Offer } from '../types/gratoz';
import { formatDateId, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FavoriteFilterTab = 'all' | 'food' | 'fun' | 'other';

function getQuotaUnit(offer: Offer): string {
  const slug = offer.category?.slug?.toLowerCase() || '';
  if (slug === 'fun') return 'sesi';
  const hay = `${offer.subcategory || ''} ${offer.title || ''}`.toLowerCase();
  if (/(minum|teh|kopi|jus|es\b|latte|boba|susu|matcha)/.test(hay)) {
    return 'gelas';
  }
  return 'porsi';
}

export function FavoritesScreen() {
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [favorites, setFavorites] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FavoriteFilterTab>('all');

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<{ favorites: Offer[] }>('/favorites');
      setFavorites(res.favorites || []);
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 401) {
        return;
      }
      showToast(e instanceof Error ? e.message : 'Gagal memuat penawaran favorit', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast, user]);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleToggleFavorite = async (offerId: number) => {
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      if (!res.is_favorited) {
        setFavorites((prev) => prev.filter((o) => o.id !== offerId));
      }
      showToast(res.message, 'info');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  const counts = useMemo(() => {
    let food = 0;
    let fun = 0;
    let other = 0;
    for (const offer of favorites) {
      const slug = offer.category?.slug?.toLowerCase() || '';
      if (slug === 'food') food += 1;
      else if (slug === 'fun') fun += 1;
      else other += 1;
    }
    return { all: favorites.length, food, fun, other };
  }, [favorites]);

  const filteredFavorites = useMemo(() => {
    if (activeTab === 'all') return favorites;
    if (activeTab === 'food') {
      return favorites.filter((o) => o.category?.slug?.toLowerCase() === 'food');
    }
    if (activeTab === 'fun') {
      return favorites.filter((o) => o.category?.slug?.toLowerCase() === 'fun');
    }
    return favorites.filter((o) => {
      const slug = o.category?.slug?.toLowerCase() || '';
      return slug !== 'food' && slug !== 'fun';
    });
  }, [activeTab, favorites]);

  if (!user) {
    return (
      <View style={styles.root}>
        <MobileGlobalHeader />
        <View style={styles.guestCenter}>
          <View style={styles.guestHeartBox}>
            <Heart size={30} color={COLORS.rose500} fill={COLORS.rose500} />
          </View>
          <Text style={styles.guestTitle}>Favorit Saya</Text>
          <Text style={styles.guestSub}>
            Masuk dengan akun member untuk menyimpan penawaran FOOD & FUN favorit Anda.
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={{
                borderWidth: 1,
                borderColor: '#E2E8F0',
                backgroundColor: '#FFFFFF',
                borderRadius: 999,
                paddingHorizontal: 18,
                paddingVertical: 11,
              }}
            >
              <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700' }}>Lanjut Jelajah</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
              style={styles.guestBtn}
            >
              <Text style={styles.guestBtnText}>Masuk / Daftar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const tabs: Array<{
    key: FavoriteFilterTab;
    label: string;
    count: number;
    icon?: 'food' | 'fun' | 'other';
  }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'food', label: 'FOOD', count: counts.food, icon: 'food' },
    { key: 'fun', label: 'FUN', count: counts.fun, icon: 'fun' },
    { key: 'other', label: 'Lainnya', count: counts.other, icon: 'other' },
  ];

  return (
    <View style={styles.root}>
      <MobileGlobalHeader />

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: tabBarSpace }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFavorites();
            }}
            colors={[COLORS.green]}
          />
        }
      >
        {/* Emerald Wave Hero Banner + Glossy Heart + Tilted Golden Voucher Ticket Sticker */}
        <LinearGradient
          colors={['#035937', '#097A4B', '#0E9A5C', '#18B46C']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <Svg
            viewBox="0 0 420 112"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <SvgLinearGradient id="favW1" x1="120" y1="0" x2="420" y2="112" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#34D399" stopOpacity="0.18" />
                <Stop offset="1" stopColor="#4ADE80" stopOpacity="0.42" />
              </SvgLinearGradient>
              <SvgLinearGradient id="favW2" x1="0" y1="112" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#023F27" stopOpacity="0.55" />
                <Stop offset="1" stopColor="#065F3B" stopOpacity="0" />
              </SvgLinearGradient>
            </Defs>
            <Path d="M0 78C64 98 118 68 182 88C246 108 328 54 420 26V112H0V78Z" fill="url(#favW1)" />
            <Path d="M0 96C80 112 130 62 210 92C290 122 350 74 420 48V112H0V96Z" fill="#22C55E" fillOpacity={0.2} />
            <Path d="M0 0H126C86 24 62 64 0 102V0Z" fill="url(#favW2)" />
          </Svg>

          <View style={styles.heroLeft}>
            <View style={{ position: 'relative' }}>
              <Svg
                width={18}
                height={15}
                viewBox="0 0 24 18"
                style={{ position: 'absolute', top: -9, right: -4 }}
              >
                <Path d="M5 14L2 8" stroke="#FFD23F" strokeWidth="2.6" strokeLinecap="round" />
                <Path d="M12 11V3" stroke="#FFD23F" strokeWidth="2.6" strokeLinecap="round" />
                <Path d="M18 13L22 7" stroke="#FFD23F" strokeWidth="2.4" strokeLinecap="round" />
              </Svg>
              <LinearGradient
                colors={['#6CEB7E', '#22C55E', '#159A43']}
                style={styles.glossyHeartCircle}
              >
                <Heart size={22} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Penawaran Favorit</Text>
              <Text style={styles.heroSub}>
                Kumpulan penawaran yang Anda simpan untuk diakses kembali dengan mudah.
              </Text>
            </View>
          </View>

          <View style={{ transform: [{ rotate: '-12deg' }] }}>
            <Svg width={72} height={50} viewBox="0 0 100 68" fill="none">
              <Path
                d="M14 6H86C91.5 6 96 10.5 96 16V25C91.2 25 87.5 28.9 87.5 34C87.5 39.1 91.2 43 96 43V52C96 57.5 91.5 62 86 62H14C8.5 62 4 57.5 4 52V43C8.8 43 12.5 39.1 12.5 34C12.5 28.9 8.8 25 4 25V16C4 10.5 8.5 6 14 6Z"
                fill="#FFFFFF"
              />
              <Path
                d="M15 11H85C88.3 11 91 13.7 91 17V22.5C85.5 24 82 28.6 82 34C82 39.4 85.5 44 91 45.5V51C91 54.3 88.3 57 85 57H15C11.7 57 9 54.3 9 51V45.5C14.5 44 18 39.4 18 34C18 28.6 14.5 24 9 22.5V17C9 13.7 11.7 11 15 11Z"
                fill="#F5B700"
              />
              <Path
                d="M17.5 14.5H82.5C85 14.5 87 16.5 87 19V20.5C81 22.8 77.5 28 77.5 34C77.5 40 81 45.2 87 47.5V49C87 51.5 85 53.5 82.5 53.5H17.5C15 53.5 13 51.5 13 49V47.5C19 45.2 22.5 40 22.5 34C22.5 28 19 22.8 13 20.5V19C13 16.5 15 14.5 17.5 14.5Z"
                fill="#FFE066"
              />
              <Rect x="29" y="18.5" width="42" height="31" rx="6" fill="#FFFDF5" />
              <Path
                d="M50 43.2L48.4 41.7C42.6 36.4 38.8 33 38.8 28.8C38.8 25.4 41.5 22.8 44.8 22.8C46.7 22.8 48.6 23.7 50 25.2C51.4 23.7 53.3 22.8 55.2 22.8C58.5 22.8 61.2 25.4 61.2 28.8C61.2 33 57.4 36.4 51.6 41.7L50 43.2Z"
                fill="#EF4444"
              />
            </Svg>
          </View>
        </LinearGradient>

        {/* Category Filter Tabs */}
        <View style={styles.tabBarCard}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 4 }}
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  {tab.icon === 'food' && (
                    <FoodGlyph size={13} color={active ? '#FFFFFF' : COLORS.green} />
                  )}
                  {tab.icon === 'fun' && (
                    <Gamepad2 size={13} color={active ? '#FFFFFF' : COLORS.green} />
                  )}
                  {tab.icon === 'other' && (
                    <LayoutGrid size={13} color={active ? '#FFFFFF' : COLORS.green} />
                  )}
                  <Text style={[styles.tabPillText, active && { color: '#FFFFFF' }]}>
                    {tab.label} ({tab.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <View style={{ paddingVertical: 8 }}>
            <ListRowSkeleton />
            <ListRowSkeleton />
            <ListRowSkeleton />
          </View>
        ) : favorites.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.guestHeartBox}>
              <Heart size={28} color={COLORS.rose500} fill={COLORS.rose500} />
            </View>
            <Text style={styles.emptyTitle}>Belum ada penawaran favorit</Text>
            <Text style={styles.emptySub}>
              Tekan ikon hati pada penawaran FOOD atau FUN untuk menyimpannya di sini.
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={styles.guestBtn}
            >
              <Text style={styles.guestBtnText}>Jelajahi Penawaran</Text>
            </TouchableOpacity>
          </View>
        ) : filteredFavorites.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Belum ada favorit di kategori ini</Text>
            <TouchableOpacity
              onPress={() => setActiveTab('all')}
              style={styles.showAllBtn}
            >
              <Text style={styles.showAllBtnText}>
                Tampilkan Semua ({counts.all})
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredFavorites.map((offer) => {
              const isFun = offer.category?.slug?.toLowerCase() === 'fun';
              const partnerName = offer.partner?.name || 'Mitra GRATOZ';
              const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
              const branch = offer.primary_branch || offer.branches?.[0];
              const locText = branch
                ? `${partnerName} – ${branch.district || branch.city}`
                : partnerName;
              const unit = getQuotaUnit(offer);

              return (
                <SwipeToDismissRow
                  key={offer.id}
                  dismissLabel="Hapus"
                  onDismiss={() => handleToggleFavorite(offer.id)}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() =>
                      navigation.navigate('OfferDetail', { slug: offer.slug })
                    }
                    style={styles.favCard}
                  >
                  <View style={styles.thumbWrap}>
                    <Image
                      source={resolveImageSource(
                        offer.image_url,
                        offer.category?.slug
                      )}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                    <View
                      style={[
                        styles.catBadge,
                        { backgroundColor: isFun ? COLORS.violet600 : COLORS.green },
                      ]}
                    >
                      <Text style={styles.catBadgeText}>
                        {(offer.category?.name || (isFun ? 'FUN' : 'FOOD')).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.partnerEmblem}>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.partnerEmblemText,
                          { color: isFun ? COLORS.violet700 : '#7C3A10' },
                        ]}
                      >
                        {shortPartner}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1, gap: 3 }}>
                    <Text numberOfLines={1} style={styles.favTitle}>
                      {offer.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <MapPin size={11} color={COLORS.green} />
                      <Text numberOfLines={1} style={styles.metaText}>
                        {locText}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Calendar size={11} color={COLORS.green} />
                      <Text numberOfLines={1} style={styles.metaText}>
                        s.d. {formatDateId(offer.ends_at)}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Layers size={11} color={COLORS.green} />
                      <Text numberOfLines={1} style={styles.metaText}>
                        Sisa Kuota:{' '}
                        <Text style={{ fontWeight: '800', color: COLORS.green }}>
                          {offer.quota_remaining} {unit}
                        </Text>
                      </Text>
                    </View>
                  </View>

                  <View style={styles.rightCol}>
                    <TouchableOpacity
                      onPress={() => handleToggleFavorite(offer.id)}
                      style={styles.heartBtn}
                      hitSlop={6}
                    >
                      <Heart
                        size={16}
                        color={COLORS.rose500}
                        fill={COLORS.rose500}
                      />
                    </TouchableOpacity>

                    <View style={styles.detailPill}>
                      <Ticket size={13} color={COLORS.green} />
                      <Text style={styles.detailPillText}>{'Lihat\nDetail'}</Text>
                      <ChevronRight size={11} color={COLORS.forest} />
                    </View>
                  </View>
                  </TouchableOpacity>
                </SwipeToDismissRow>
              );
            })}
          </View>
        )}

        {!loading && (
          <View style={styles.creamNotice}>
            <Info size={15} color="#C27803" />
            <Text style={styles.creamNoticeText}>
              <Text style={{ fontWeight: '800', color: COLORS.slate900 }}>
                Catatan:{' '}
              </Text>
              Penawaran favorit tidak otomatis menjamin ketersediaan kuota. Pastikan kuota masih tersedia saat Anda melakukan klaim voucher.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7FAF8' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 12,
    paddingBottom: 10,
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
  headerTitle: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },

  guestCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  guestHeartBox: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: COLORS.rose50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: { fontSize: 19, fontWeight: '900', color: COLORS.slate900 },
  guestSub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  guestBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 99,
  },
  guestBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  body: { padding: 14, gap: 12 },

  heroBanner: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 98,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  heroLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  glossyHeartCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(134,239,172,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#FFFFFF' },
  heroSub: {
    fontSize: 10.5,
    color: 'rgba(236,253,245,0.95)',
    lineHeight: 14,
    marginTop: 2,
  },

  tabBarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)',
    padding: 4,
    ...SHADOWS.xs,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  tabPillActive: { backgroundColor: '#0B6B43' },
  tabPillText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },

  centerPad: { paddingVertical: 40, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 26,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  emptySub: { fontSize: 12, color: COLORS.slate500, textAlign: 'center', lineHeight: 17 },
  showAllBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.emerald50,
  },
  showAllBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.forest },

  favCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.xs,
  },
  thumbWrap: {
    width: 108,
    height: 84,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.slate100,
    position: 'relative',
  },
  catBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  catBadgeText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '800' },
  partnerEmblem: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    ...SHADOWS.xs,
  },
  partnerEmblemText: { fontSize: 6.5, fontWeight: '900', textAlign: 'center', lineHeight: 8 },
  favTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { flex: 1, fontSize: 10, color: COLORS.slate600 },
  rightCol: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  heartBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11,122,75,0.5)',
  },
  detailPillText: {
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 10.5,
    color: COLORS.forest,
  },

  creamNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#FFF9E8',
    borderWidth: 1,
    borderColor: 'rgba(245,227,172,0.95)',
  },
  creamNoticeText: { flex: 1, fontSize: 10.5, color: COLORS.slate800, lineHeight: 15 },
});
