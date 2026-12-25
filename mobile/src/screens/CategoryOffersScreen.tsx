import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { ArrowLeft, LayoutGrid, List, Search, X } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';
import type { Offer } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'CategoryOffers'>;

const SORT_OPTIONS = [
  { key: 'recommended', label: 'Rekomendasi' },
  { key: 'nearest', label: 'Terdekat' },
  { key: 'free', label: 'Gratis Saja' },
  { key: 'rating', label: 'Rating Tertinggi' },
];

export function CategoryOffersScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, effectiveCity, userCoords, isRealtimeActive } = useAuth();

  const slug = route.params?.slug || 'food';
  const isFun = slug === 'fun';

  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState(route.params?.query || '');
  const [sort, setSort] = useState('recommended');
  const [subcategory, setSubcategory] = useState('Semua');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const loadOffers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set('category', slug);
      if (effectiveCity && effectiveCity !== 'Semua Kota') {
        params.set('city', effectiveCity);
      }
      if (query.trim()) {
        params.set('q', query.trim());
      }
      if (isRealtimeActive && userCoords) {
        params.set('lat', String(userCoords.lat));
        params.set('lng', String(userCoords.lng));
      }
      const res = await apiRequest<{ offers: Offer[] }>(`/offers?${params.toString()}`);
      setOffers(res.offers || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat penawaran.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [slug, effectiveCity, query, isRealtimeActive, userCoords, showToast]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const subcategories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    offers.forEach((o) => {
      if (o.subcategory) set.add(o.subcategory);
    });
    return Array.from(set);
  }, [offers]);

  const filtered = useMemo(() => {
    let list = [...offers];
    if (subcategory !== 'Semua') {
      list = list.filter((o) => o.subcategory === subcategory);
    }
    if (sort === 'free') {
      list = list.filter((o) => !o.requires_purchase);
    } else if (sort === 'nearest') {
      list.sort(
        (a, b) =>
          (a.primary_branch?.distance_km ?? 999) -
          (b.primary_branch?.distance_km ?? 999)
      );
    } else if (sort === 'rating') {
      list.sort((a, b) => (b.partner?.rating ?? 0) - (a.partner?.rating ?? 0));
    }
    return list;
  }, [offers, subcategory, sort]);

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
      setOffers((prev) =>
        prev.map((o) =>
          o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o
        )
      );
      showToast(res.message, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah favorit.', 'error');
    }
  };

  const accent = isFun ? COLORS.violet600 : COLORS.green;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={
          isFun
            ? [COLORS.funDark, COLORS.violet600]
            : [COLORS.forest, COLORS.green]
        }
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {isFun ? 'GRATOZ FUN' : 'GRATOZ FOOD'}
            </Text>
            <Text style={styles.headerSub}>
              {isFun
                ? 'Karaoke, biliar, wahana & relaksasi gratis'
                : 'Makanan & minuman gratis tanpa syarat beli'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
            style={styles.backBtn}
          >
            {viewMode === 'list' ? (
              <LayoutGrid size={18} color="#FFFFFF" />
            ) : (
              <List size={18} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.slate400} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={loadOffers}
            placeholder={`Cari di ${isFun ? 'GRATOZ FUN' : 'GRATOZ FOOD'}...`}
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <X size={16} color={COLORS.slate400} />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Filter bars */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {subcategories.map((sub) => {
            const active = subcategory === sub;
            return (
              <TouchableOpacity
                key={sub}
                onPress={() => setSubcategory(sub)}
                style={[
                  styles.chip,
                  active && { backgroundColor: accent, borderColor: accent },
                ]}
              >
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                  {sub}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sort === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setSort(opt.key)}
                style={[
                  styles.sortChip,
                  active && {
                    backgroundColor: isFun ? COLORS.violet50 : COLORS.greenLight,
                    borderColor: accent,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    active && { color: accent, fontWeight: '800' },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadOffers();
              }}
              colors={[accent]}
            />
          }
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Penawaran tidak ditemukan</Text>
              <Text style={styles.emptySub}>
                Coba ubah kata kunci, kota, atau filter subkategori.
              </Text>
            </View>
          ) : (
            filtered.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout={viewMode === 'grid' ? 'grid' : 'food_list'}
                onPress={(o) =>
                  navigation.navigate('OfferDetail', { slug: o.slug })
                }
                onToggleFavorite={handleToggleFavorite}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, paddingBottom: 14, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.slate900 },
  filtersWrap: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  chipScroll: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  sortChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  sortChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.slate600 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16, gap: 12, paddingBottom: 40 },
  emptyBox: { paddingVertical: 60, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate800 },
  emptySub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center' },
});
