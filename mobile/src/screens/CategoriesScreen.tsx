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
import { ChevronRight, Lock, Sparkles } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { CategoryIcon } from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Category } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function CategoriesScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [comingSoonCat, setComingSoonCat] = useState<Category | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiRequest<{ categories: Category[] }>('/categories');
      setCategories(res.categories || []);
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

  const active = categories.filter((c) => c.status === 'active');
  const upcoming = categories.filter((c) => c.status !== 'active');

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 14, 24) }]}
      >
        <Text style={styles.headerTitle}>Semua Kategori</Text>
        <Text style={styles.headerSub}>
          Pilih manfaat gratis yang aktif atau lihat ekosistem yang segera hadir.
        </Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.green} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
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
          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Sparkles size={15} color={COLORS.green} />
              <Text style={styles.groupTitle}>Aktif Sekarang</Text>
            </View>
            {active.map((cat) => {
              const isFun = cat.slug === 'fun';
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => navigation.navigate('CategoryOffers', { slug: cat.slug })}
                  style={styles.activeCard}
                >
                  <LinearGradient
                    colors={
                      isFun
                        ? [COLORS.violet600, COLORS.funDark]
                        : [COLORS.green, COLORS.forest]
                    }
                    style={styles.activeIcon}
                  >
                    <CategoryIcon iconKey={cat.icon_key} size={24} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.activeTitle}>{cat.name}</Text>
                      <View
                        style={[
                          styles.countPill,
                          { backgroundColor: isFun ? COLORS.violet50 : COLORS.greenLight },
                        ]}
                      >
                        <Text
                          style={[
                            styles.countText,
                            { color: isFun ? COLORS.violet700 : COLORS.greenDark },
                          ]}
                        >
                          {cat.active_offers_count ?? 0} penawaran
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.activeTagline}>{cat.tagline}</Text>
                    <Text numberOfLines={2} style={styles.activeDesc}>
                      {cat.description}
                    </Text>
                  </View>
                  <ChevronRight size={20} color={COLORS.slate400} />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Lock size={14} color={COLORS.slate500} />
              <Text style={[styles.groupTitle, { color: COLORS.slate600 }]}>
                Segera Hadir (Coming Soon)
              </Text>
            </View>
            <View style={styles.upcomingGrid}>
              {upcoming.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setComingSoonCat(cat)}
                  style={styles.upcomingCard}
                >
                  <View style={styles.upcomingIcon}>
                    <CategoryIcon iconKey={cat.icon_key} size={22} color={COLORS.slate500} />
                    <View style={styles.lockDot}>
                      <Lock size={9} color="#FFFFFF" />
                    </View>
                  </View>
                  <Text style={styles.upcomingName}>{cat.name}</Text>
                  <Text numberOfLines={2} style={styles.upcomingTag}>
                    {cat.tagline}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>
      )}

      <ComingSoonModal
        category={comingSoonCat}
        visible={!!comingSoonCat}
        onClose={() => setComingSoonCat(null)}
        onNotify={(cat) =>
          showToast(`Pengingat aktif untuk ${cat.name}!`, 'success')
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  headerSub: { color: '#D1FAE5', fontSize: 12.5, marginTop: 4, lineHeight: 17 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, paddingBottom: 110, gap: 22 },
  group: { gap: 10 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  groupTitle: { fontSize: 14.5, fontWeight: '900', color: COLORS.slate900 },
  activeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.sm,
  },
  activeIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  activeTitle: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  countPill: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 99 },
  countText: { fontSize: 10, fontWeight: '800' },
  activeTagline: { fontSize: 12, fontWeight: '700', color: COLORS.slate600, marginTop: 2 },
  activeDesc: { fontSize: 11.5, color: COLORS.slate500, marginTop: 2, lineHeight: 15 },
  upcomingGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  upcomingCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 6,
    ...SHADOWS.xs,
  },
  upcomingIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  lockDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.slate500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate700 },
  upcomingTag: { fontSize: 11, color: COLORS.slate500, lineHeight: 15 },
});
