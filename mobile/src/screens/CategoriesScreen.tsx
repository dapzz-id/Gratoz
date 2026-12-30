import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import {
  BlueprintCategoryIcon,
  CalendarComingSoonEmblem,
} from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Category } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const CATEGORY_ORDER = ['food', 'fun', 'care', 'daily', 'services', 'travel', 'learn-events'];

const CATEGORY_SUBTITLE: Record<string, string> = {
  food: 'Makanan dan Minuman',
  fun: 'Hiburan dan Rekreasi',
  care: 'Perawatan dan Kebugaran',
  daily: 'Kebutuhan Sehari-hari',
  services: 'Jasa dan Layanan',
  travel: 'Wisata, Perjalanan, Haji dan Umroh',
  'learn-events': 'Pendidikan, Pelatihan dan Kegiatan',
};

function CategoriesHeroBanner() {
  return (
    <LinearGradient
      colors={['#02492E', '#066B44', '#0B7A4B']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.heroCard}
    >
      <Svg
        viewBox="0 0 380 140"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Path
          d="M150 140C215 128 275 102 332 60C350 46 366 34 380 22V140H150Z"
          fill="#F5B700"
        />
        <Path
          d="M210 140C268 128 324 104 380 68V140H210Z"
          fill="#FFD23F"
          fillOpacity={0.82}
        />
      </Svg>

      {/* Left copy */}
      <View style={{ width: '58%', gap: 6 }}>
        <Text style={styles.heroTitle}>
          {'7 Kategori Manfaat\n'}
          <Text style={{ color: '#FFD23F' }}>Gratis di GRATOZ</Text>
        </Text>
        <Text style={styles.heroSub}>
          Nikmati berbagai manfaat gratis dari mitra terpercaya, sesuai kebutuhan Anda.
        </Text>
      </View>

      {/* Right vector illustration: awning storefront phone + G logo + bowl + ticket + plane */}
      <View style={{ width: '42%', alignItems: 'flex-end' }}>
        <Svg width={138} height={102} viewBox="0 0 160 116" fill="none">
          <Path d="M22 24L29 31" stroke="#FFD23F" strokeWidth="3" strokeLinecap="round" />
          <Path d="M16 35L25 38" stroke="#FFD23F" strokeWidth="3" strokeLinecap="round" />
          <Path d="M32 16L35 25" stroke="#FFD23F" strokeWidth="2.8" strokeLinecap="round" />

          <G x={30} y={50} rotation={-8}>
            <Path d="M8 8C8 3.5 11 1 14 1C17 1 20 3.5 20 8" stroke="#D97706" strokeWidth="2.2" />
            <Rect x="2" y="7" width="24" height="24" rx="4" fill="#F59E0B" />
            <Rect x="2" y="7" width="24" height="6" rx="2" fill="#FBBF24" />
          </G>

          <G x={122} y={22} rotation={6}>
            <Path
              d="M27.5 3.2C28.3 4 27.6 6.2 25.8 8L21.5 12.2L24.5 24.4L22.2 26.8L17.4 17.4L13.1 21.7L13.8 25.4L12.1 27.1L9.8 23.1L5.8 20.8L7.5 19.1L11.2 19.8L15.5 15.5L6.1 10.7L8.5 8.4L20.7 11.4L24.9 7.1C26.7 5.3 26.8 2.5 27.5 3.2Z"
              fill="#FFFFFF"
              fillOpacity={0.96}
            />
          </G>

          <G x={56} y={10} rotation={4}>
            <Rect
              x="4"
              y="14"
              width="58"
              height="88"
              rx="11"
              fill="#0F2920"
              stroke="#FFFFFF"
              strokeOpacity={0.4}
              strokeWidth="1.5"
            />
            <Rect x="8.5" y="19" width="49" height="78" rx="8" fill="#FFFFFF" />
            <Path d="M5 6H61L66 22H0L5 6Z" fill="#FFFFFF" stroke="#065F3B" strokeWidth="1.6" strokeLinejoin="round" />
            <Path d="M5 6H16L12 22H0L5 6Z" fill="#F5B700" />
            <Path d="M16 6H27L25 22H12L16 6Z" fill="#0B7A4B" />
            <Path d="M27 6H39L41 22H25L27 6Z" fill="#FFFFFF" />
            <Path d="M39 6H50L54 22H41L39 6Z" fill="#F5B700" />
            <Path d="M50 6H61L66 22H54L50 6Z" fill="#0B7A4B" />
            <Path d="M0 22H12V24.5C12 27.2 9.3 28.8 6 28.8C2.7 28.8 0 27.2 0 24.5V22Z" fill="#F5B700" />
            <Path d="M12 22H25V24.5C25 27.2 22.1 28.8 18.5 28.8C14.9 28.8 12 27.2 12 24.5V22Z" fill="#0B7A4B" />
            <Path d="M25 22H41V24.5C41 27.2 37.4 28.8 33 28.8C28.6 28.8 25 27.2 25 24.5V22Z" fill="#FFFFFF" />
            <Path d="M41 22H54V24.5C54 27.2 51.1 28.8 47.5 28.8C43.9 28.8 41 27.2 41 24.5V22Z" fill="#F5B700" />
            <Path d="M54 22H66V24.5C66 27.2 63.3 28.8 60 28.8C56.7 28.8 54 27.2 54 24.5V22Z" fill="#0B7A4B" />
            <G x={15} y={39}>
              <Path
                d="M28.6 10.3C26 6.8 22 4.5 17.5 4.5C9.8 4.5 3.6 10.7 3.6 18.4C3.6 26.1 9.8 32.3 17.5 32.3C21.1 32.3 24.4 30.9 26.9 28.6L22.2 23.6C20.9 24.7 19.3 25.3 17.5 25.3C13.7 25.3 10.6 22.2 10.6 18.4C10.6 14.6 13.7 11.5 17.5 11.5C19.8 11.5 21.8 12.6 23 14.3L28.6 10.3Z"
                fill="#0B7A4B"
              />
              <Path
                d="M18.2 16.4H31.8C32.1 17.4 32.3 18.5 32.3 19.6C32.3 25.5 28.8 30.5 23.7 32.3L21.1 26.2C23.3 25.3 24.9 23.5 25.4 21.2H18.2V16.4Z"
                fill="#F5B700"
              />
            </G>
            <Rect x="19" y="79" width="28" height="3.5" rx="1.75" fill="#E2E8F0" />
            <Rect x="23" y="85" width="20" height="3" rx="1.5" fill="#D1FAE5" />
          </G>

          <G x={8} y={66}>
            <Path d="M12 20C12 13 18 10 25 10C32 10 38 13 38 20H12Z" fill="#FDE047" />
            <Path d="M31 19L41 6" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
            <Path d="M6 20H44C43 32 35.5 39 25 39C14.5 39 7 32 6 20Z" fill="#0B7A4B" stroke="#044B2F" strokeWidth="1.2" />
            <Path d="M6 20H44V22.5H6V20Z" fill="#065F3B" />
            <Circle cx="20" cy="15" r="2.2" fill="#FFFFFF" />
            <Circle cx="27" cy="14" r="1.6" fill="#16A34A" />
          </G>

          <G x={96} y={76} rotation={-6}>
            <Rect x="0" y="0" width="46" height="28" rx="5" fill="#FFD23F" stroke="#F59E0B" strokeWidth="1.4" />
            <Circle cx="0" cy="14" r="4.5" fill="#F5B700" />
            <Circle cx="46" cy="14" r="4.5" fill="#F5B700" />
            <Path
              d="M23 7L25.2 11.6L30.2 12.2L26.5 15.6L27.5 20.6L23 18.1L18.5 20.6L19.5 15.6L15.8 12.2L20.8 11.6L23 7Z"
              fill="#FFFFFF"
            />
          </G>
        </Svg>
      </View>
    </LinearGradient>
  );
}

export function CategoriesScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedComingSoon, setSelectedComingSoon] = useState<Category | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiRequest<{ categories: Category[] }>('/categories');
      const sorted = [...(res.categories || [])].sort((a, b) => {
        const aActive = a.status === 'active' ? 0 : 1;
        const bActive = b.status === 'active' ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        const ia = CATEGORY_ORDER.indexOf(a.slug);
        const ib = CATEGORY_ORDER.indexOf(b.slug);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      setCategories(sorted);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat kategori.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  return (
    <View style={styles.root}>
      {/* Clean white header replacing global GRATOZ header (matches CategoriesPage.tsx mobile) */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 12) }]}>
        <TouchableOpacity
          onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
          style={styles.backBtn}
        >
          <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Jelajahi Kategori</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadCategories();
            }}
            colors={[COLORS.green]}
          />
        }
      >
        <CategoriesHeroBanner />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.green} />
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {categories.map((cat) => {
              const isActive = cat.status === 'active';
              const subtitle = CATEGORY_SUBTITLE[cat.slug] || cat.tagline;

              const rowInner = (
                <>
                  <View style={styles.catLeft}>
                    <View style={styles.catIconSlot}>
                      <BlueprintCategoryIcon slug={cat.slug} size={40} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.catName}>
                        {cat.name.toUpperCase()}
                      </Text>
                      <Text numberOfLines={1} style={styles.catSubtitle}>
                        {subtitle}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.catRight}>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: isActive ? '#19B768' : '#ECEFF3' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isActive ? '#FFFFFF' : COLORS.slate700 },
                        ]}
                      >
                        {isActive ? 'Aktif' : 'Segera Hadir'}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={COLORS.slate600} />
                  </View>
                </>
              );

              if (isActive) {
                return (
                  <TouchableOpacity
                    key={cat.id}
                    activeOpacity={0.88}
                    onPress={() =>
                      navigation.navigate('CategoryOffers', { slug: cat.slug })
                    }
                  >
                    <LinearGradient
                      colors={['#F4FCF7', '#EBF9F1']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={[styles.catRow, styles.catRowActive]}
                    >
                      {rowInner}
                    </LinearGradient>
                  </TouchableOpacity>
                );
              }

              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.88}
                  onPress={() => setSelectedComingSoon(cat)}
                  style={[styles.catRow, styles.catRowInactive]}
                >
                  {rowInner}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Bottom cream notice card matching CategoriesPage.tsx */}
        <LinearGradient
          colors={['#FFF9E6', '#FFF6D6', '#FFF1C4']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.creamNotice}
        >
          <Svg
            width={20}
            height={20}
            viewBox="0 0 24 24"
            style={{ position: 'absolute', top: 8, right: 10 }}
          >
            <Path d="M12 4V9" stroke="#F5B700" strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M6 12H10" stroke="#F5B700" strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M18 6L15 9.5" stroke="#F5B700" strokeWidth="2.2" strokeLinecap="round" />
          </Svg>

          <CalendarComingSoonEmblem size={44} />
          <View style={styles.creamDivider} />
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.creamTitle}>Kategori Lainnya Segera Hadir</Text>
            <Text style={styles.creamSub}>
              Kami terus menyiapkan lebih banyak manfaat gratis dari berbagai mitra pilihan.
            </Text>
          </View>
        </LinearGradient>
      </ScrollView>

      <ComingSoonModal
        category={selectedComingSoon}
        visible={!!selectedComingSoon}
        onClose={() => setSelectedComingSoon(null)}
        onNotify={(cat) =>
          showToast(`Pengingat aktif untuk ${cat.name}!`, 'success')
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F9F8' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.forest,
    letterSpacing: -0.3,
  },
  body: { padding: 14, paddingBottom: 112, gap: 12 },
  center: { paddingVertical: 40, alignItems: 'center' },

  heroCard: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 134,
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
  heroSub: {
    fontSize: 10,
    lineHeight: 14,
    color: 'rgba(236,253,245,0.95)',
  },

  catRow: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...SHADOWS.xs,
  },
  catRowActive: {
    borderWidth: 1.5,
    borderColor: 'rgba(11,122,75,0.55)',
  },
  catRowInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
  },
  catLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  catIconSlot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  catName: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  catSubtitle: { fontSize: 11, color: COLORS.slate600, marginTop: 2 },
  catRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusPill: { paddingHorizontal: 11, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 10.5, fontWeight: '700' },

  creamNotice: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245,227,172,0.95)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    position: 'relative',
  },
  creamDivider: { width: 1, height: 40, backgroundColor: '#E5D39E' },
  creamTitle: { fontSize: 13, fontWeight: '800', color: COLORS.greenDark },
  creamSub: { fontSize: 10.5, color: COLORS.slate600, lineHeight: 14.5, marginTop: 2 },
});
