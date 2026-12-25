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
import { ArrowLeft, Heart } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';
import type { Offer } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function FavoritesScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setOffers([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<{ favorites: Offer[]; offers?: Offer[] }>(
        '/favorites'
      );
      setOffers(res.favorites || res.offers || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat favorit.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleToggle = async (offerId: number) => {
    try {
      await apiRequest(`/offers/${offerId}/favorite`, { method: 'POST' });
      setOffers((prev) => prev.filter((o) => o.id !== offerId));
      showToast('Dihapus dari favorit.', 'info');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menghapus favorit.', 'error');
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Favorit Saya</Text>
          <Text style={styles.headerSub}>Penawaran yang Anda simpan</Text>
        </View>
      </LinearGradient>

      {!user ? (
        <View style={styles.emptyBox}>
          <Heart size={42} color={COLORS.slate300} />
          <Text style={styles.emptyTitle}>Masuk untuk melihat favorit</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
            style={styles.loginBtn}
          >
            <Text style={styles.loginBtnText}>Masuk Sekarang</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator size="large" color={COLORS.green} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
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
          {offers.length === 0 ? (
            <View style={styles.emptyBox}>
              <Heart size={42} color={COLORS.slate300} />
              <Text style={styles.emptyTitle}>Belum ada favorit</Text>
              <Text style={styles.emptySub}>
                Tekan ikon hati pada penawaran untuk menyimpannya di sini.
              </Text>
            </View>
          ) : (
            offers.map((o) => (
              <OfferCard
                key={o.id}
                offer={o}
                layout="row"
                onPress={(item) =>
                  navigation.navigate('OfferDetail', { slug: item.slug })
                }
                onToggleFavorite={handleToggle}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  headerSub: { color: '#D1FAE5', fontSize: 11.5 },
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate800, textAlign: 'center' },
  emptySub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  loginBtn: {
    marginTop: 6,
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
  },
  loginBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
