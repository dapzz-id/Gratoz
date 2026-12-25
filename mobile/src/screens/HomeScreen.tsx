import React, { useCallback, useEffect, useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Heart,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquarePlus,
  Search,
  Sparkles,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { CategoryIcon, FoodGlyph, FunTicketsGlyph } from '../components/CategoryIcon';
import { CityPickerModal } from '../components/CityPickerModal';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { FeedbackModal } from '../components/FeedbackModal';
import { GratozLogo } from '../components/GratozLogo';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Category, Offer } from '../types/gratoz';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const {
    user,
    effectiveCity,
    locationLabel,
    isRealtimeActive,
    userCoords,
    unreadNotifications,
  } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [foodOffers, setFoodOffers] = useState<Offer[]>([]);
  const [funOffers, setFunOffers] = useState<Offer[]>([]);
  const [featuredOffers, setFeaturedOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [comingSoonCat, setComingSoonCat] = useState<Category | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (effectiveCity && effectiveCity !== 'Semua Kota') {
        params.set('city', effectiveCity);
      }
      if (isRealtimeActive && userCoords) {
        params.set('lat', String(userCoords.lat));
        params.set('lng', String(userCoords.lng));
      }
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [catRes, offersRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/categories'),
        apiRequest<{ offers: Offer[] }>(`/offers${qs}`),
      ]);

      const allOffers = offersRes.offers || [];
      setCategories(catRes.categories || []);
      setFoodOffers(allOffers.filter((o) => o.category?.slug === 'food'));
      setFunOffers(allOffers.filter((o) => o.category?.slug === 'fun'));
      setFeaturedOffers(
        allOffers.filter((o) => o.is_featured).length > 0
          ? allOffers.filter((o) => o.is_featured)
          : allOffers.slice(0, 6)
      );
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal memuat katalog penawaran.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [effectiveCity, isRealtimeActive, userCoords, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menyimpan favorit.', 'info');
      navigation.navigate('Auth', { initialMode: 'login' });
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/offers/${offerId}/favorite`,
        { method: 'POST' }
      );
      const updater = (list: Offer[]) =>
        list.map((o) =>
          o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o
        );
      setFoodOffers(updater);
      setFunOffers(updater);
      setFeaturedOffers(updater);
      showToast(res.message, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah favorit.', 'error');
    }
  };

  const handleSearch = () => {
    const q = searchQuery.trim();
    navigation.navigate('CategoryOffers', { slug: 'food', query: q || undefined });
  };

  const handleCategoryPress = (cat: Category) => {
    if (cat.status === 'active') {
      navigation.navigate('CategoryOffers', { slug: cat.slug });
    } else {
      setComingSoonCat(cat);
    }
  };

  return (
    <View style={styles.root}>
      {/* Top Green Gradient Header */}
      <LinearGradient
        colors={[COLORS.forest, COLORS.greenDark, COLORS.green]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}
      >
        <View style={styles.headerTopRow}>
          <GratozLogo dark mini subtitle="Manfaat Nyata. Peluang Bersama." />
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Favorites')}
              style={styles.headerIconBtn}
            >
              <Heart size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'NotificationsTab' })
              }
              style={styles.headerIconBtn}
            >
              <Bell size={18} color="#FFFFFF" />
              {unreadNotifications > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Location pill */}
        <TouchableOpacity
          onPress={() => setCityModalOpen(true)}
          style={styles.locationPill}
        >
          {isRealtimeActive ? (
            <LocateFixed size={13} color={COLORS.gold} />
          ) : (
            <MapPin size={13} color={COLORS.gold} />
          )}
          <Text numberOfLines={1} style={styles.locationText}>
            {isRealtimeActive ? `GPS: ${locationLabel}` : locationLabel}
          </Text>
          <ChevronDown size={13} color="#D1FAE5" />
        </TouchableOpacity>

        {/* Greeting Card */}
        {user ? (
          <View style={styles.greetingCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetingHi}>
                Halo, {user.name.split(' ')[0]} 👋
              </Text>
              <Text style={styles.greetingSub}>
                Siap klaim manfaat gratis hari ini?
              </Text>
              <View style={styles.memberBadgeRow}>
                <Sparkles size={11} color={COLORS.gold} />
                <Text style={styles.memberBadgeText}>
                  {user.member_number || 'Member Aktif GRATOZ'}
                </Text>
              </View>
            </View>
            <Image
              source={LOCAL_IMAGES['member-greeting-dish.png']}
              style={styles.greetingDish}
              resizeMode="contain"
            />
          </View>
        ) : (
          <View style={styles.guestCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetingHi}>Klaim Gratis Tanpa Ribet</Text>
              <Text style={styles.greetingSub}>
                Daftar ringan via OTP untuk klaim FOOD & FUN hari ini.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
              style={styles.loginBtn}
            >
              <Text style={styles.loginBtnText}>Masuk</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Search Input */}
        <View style={styles.searchBar}>
          <Search size={17} color={COLORS.slate400} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            placeholder="Cari kopi gratis, karaoke, spa, mitra..."
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={handleSearch} style={styles.searchGoBtn}>
              <Text style={styles.searchGoText}>Cari</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={COLORS.green}
            colors={[COLORS.green]}
          />
        }
      >
        {/* Categories Grid */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Kategori Ekosistem</Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>Semua</Text>
              <ChevronRight size={14} color={COLORS.green} />
            </TouchableOpacity>
          </View>

          <View style={styles.catGrid}>
            {categories.map((cat) => {
              const isActive = cat.status === 'active';
              const isFun = cat.slug === 'fun';
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => handleCategoryPress(cat)}
                  style={styles.catItem}
                >
                  <View
                    style={[
                      styles.catIconBox,
                      isActive
                        ? {
                            backgroundColor: isFun
                              ? COLORS.violet50
                              : COLORS.greenLight,
                            borderColor: isFun ? '#DDD6FE' : COLORS.emerald200,
                          }
                        : {
                            backgroundColor: COLORS.slate100,
                            borderColor: COLORS.slate200,
                          },
                    ]}
                  >
                    <CategoryIcon
                      iconKey={cat.icon_key}
                      size={22}
                      color={
                        isActive
                          ? isFun
                            ? COLORS.violet600
                            : COLORS.green
                          : COLORS.slate400
                      }
                    />
                    {!isActive && (
                      <View style={styles.catLockBadge}>
                        <Lock size={9} color="#FFFFFF" />
                      </View>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.catLabel,
                      !isActive && { color: COLORS.slate400 },
                    ]}
                  >
                    {cat.name.replace('GRATOZ ', '')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Promo Hero Banner */}
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => navigation.navigate('CategoryOffers', { slug: 'food' })}
          style={styles.promoBanner}
        >
          <Image
            source={LOCAL_IMAGES['member-promo-food.jpg']}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(4,75,47,0.92)', 'rgba(6,95,59,0.55)', 'rgba(0,0,0,0.2)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.promoContent}>
            <View style={styles.promoPill}>
              <Text style={styles.promoPillText}>TANPA WAJIB BELI</Text>
            </View>
            <Text style={styles.promoTitle}>Gratis FOOD & FUN Setiap Hari</Text>
            <Text style={styles.promoSub}>
              1 akun bisa klaim makanan & hiburan di hari yang sama.
            </Text>
          </View>
        </TouchableOpacity>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.green} />
            <Text style={styles.loadingText}>Memuat penawaran GRATOZ...</Text>
          </View>
        ) : (
          <>
            {/* Featured Carousel */}
            {featuredOffers.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.titleWithIcon}>
                    <Sparkles size={16} color={COLORS.goldDark} />
                    <Text style={styles.sectionTitle}>Pilihan Unggulan</Text>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
                >
                  {featuredOffers.map((offer) => (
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
              </View>
            )}

            {/* GRATOZ FOOD */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.titleWithIcon}>
                  <FoodGlyph size={16} color={COLORS.green} />
                  <Text style={styles.sectionTitle}>GRATOZ FOOD</Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('CategoryOffers', { slug: 'food' })
                  }
                  style={styles.seeAllBtn}
                >
                  <Text style={styles.seeAllText}>Lihat Semua</Text>
                  <ChevronRight size={14} color={COLORS.green} />
                </TouchableOpacity>
              </View>
              <View style={styles.twoColGrid}>
                {foodOffers.slice(0, 4).map((offer) => (
                  <View key={offer.id} style={styles.twoColItem}>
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
              </View>
            </View>

            {/* GRATOZ FUN */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.titleWithIcon}>
                  <FunTicketsGlyph size={16} color={COLORS.violet600} />
                  <Text style={[styles.sectionTitle, { color: COLORS.violet700 }]}>
                    GRATOZ FUN
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('CategoryOffers', { slug: 'fun' })
                  }
                  style={styles.seeAllBtn}
                >
                  <Text style={[styles.seeAllText, { color: COLORS.violet600 }]}>
                    Lihat Semua
                  </Text>
                  <ChevronRight size={14} color={COLORS.violet600} />
                </TouchableOpacity>
              </View>
              <View style={styles.twoColGrid}>
                {funOffers.slice(0, 4).map((offer) => (
                  <View key={offer.id} style={styles.twoColItem}>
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
              </View>
            </View>
          </>
        )}

        {/* Feedback CTA */}
        <TouchableOpacity
          onPress={() => setFeedbackOpen(true)}
          style={styles.feedbackCard}
        >
          <View style={styles.feedbackIcon}>
            <MessageSquarePlus size={19} color={COLORS.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.feedbackTitle}>Punya saran atau usul mitra?</Text>
            <Text style={styles.feedbackSub}>
              Kirim masukan langsung ke tim GRATOZ dalam 10 detik.
            </Text>
          </View>
          <ChevronRight size={18} color={COLORS.slate400} />
        </TouchableOpacity>
      </ScrollView>

      <CityPickerModal
        visible={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
      />
      <ComingSoonModal
        category={comingSoonCat}
        visible={!!comingSoonCat}
        onClose={() => setComingSoonCat(null)}
        onNotify={(cat) =>
          showToast(`Kami akan memberi tahu saat ${cat.name} aktif!`, 'success')
        }
      />
      <FeedbackModal
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        pageContext="mobile_home"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { fontSize: 9, fontWeight: '900', color: COLORS.slate950 },
  locationPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  locationText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', maxWidth: 210 },
  greetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  guestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  greetingHi: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  greetingSub: { color: '#D1FAE5', fontSize: 12, marginTop: 2, lineHeight: 16 },
  memberBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  memberBadgeText: { color: COLORS.gold, fontSize: 10.5, fontWeight: '800' },
  greetingDish: { width: 64, height: 64, marginLeft: 8 },
  loginBtn: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  loginBtnText: { color: COLORS.slate950, fontSize: 12.5, fontWeight: '900' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    ...SHADOWS.sm,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.slate900 },
  searchGoBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  searchGoText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  scrollContent: { paddingTop: 16, paddingBottom: 110, gap: 20 },
  section: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', color: COLORS.slate900 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 12.5, fontWeight: '700', color: COLORS.green },

  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    rowGap: 12,
  },
  catItem: { width: '25%', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  catIconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  catLockBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.slate500,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  catLabel: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate800, textAlign: 'center' },

  promoBanner: {
    marginHorizontal: 16,
    height: 126,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  promoContent: { padding: 18, maxWidth: '78%', gap: 4 },
  promoPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.gold,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 99,
  },
  promoPillText: { fontSize: 9, fontWeight: '900', color: COLORS.slate950, letterSpacing: 0.4 },
  promoTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', lineHeight: 21 },
  promoSub: { color: '#E2E8F0', fontSize: 11.5, lineHeight: 15 },

  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    rowGap: 10,
  },
  twoColItem: { width: '50%', paddingHorizontal: 4 },

  loadingBox: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: COLORS.slate500, fontWeight: '600' },

  feedbackCard: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  feedbackIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  feedbackSub: { fontSize: 11.5, color: COLORS.slate500, marginTop: 1 },
});
