import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, MapPin, Star, Store } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { OfferCard } from '../components/OfferCard';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Offer, PartnerSummary } from '../types/gratoz';
import { formatRupiah, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'PublicPartner'>;

export function PublicPartnerScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { slug } = route.params;

  const [partner, setPartner] = useState<PartnerSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPartner = useCallback(async () => {
    try {
      const res = await apiRequest<{ partner: PartnerSummary }>(`/partners/${slug}`);
      setPartner(res.partner);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat profil mitra.', 'error');
    } finally {
      setLoading(false);
    }
  }, [slug, showToast]);

  useEffect(() => {
    loadPartner();
  }, [loadPartner]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.green} />
      </View>
    );
  }

  if (!partner) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Mitra tidak ditemukan.</Text>
      </View>
    );
  }

  const offers: Offer[] = partner.offers || [];
  const menuItems = partner.menu_items || [];

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.iconBox}>
          <Store size={22} color={COLORS.greenDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>{partner.name}</Text>
          <View style={styles.ratingRow}>
            <Star size={12} color={COLORS.gold} fill={COLORS.gold} />
            <Text style={styles.sub}>
              {partner.rating?.toFixed(1)} ({partner.review_count}) • {partner.business_type}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body}>
        {!!partner.description && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tentang Mitra</Text>
            <Text style={styles.desc}>{partner.description}</Text>
          </View>
        )}

        {(partner.branches?.length || 0) > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Cabang & Lokasi</Text>
            {partner.branches!.map((b) => (
              <View key={b.id} style={styles.branchRow}>
                <MapPin size={15} color={COLORS.green} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.branchName}>{b.name}</Text>
                  <Text style={styles.branchAddr}>{b.address}</Text>
                  <Text style={styles.branchHours}>{b.operating_hours}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {offers.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={styles.sectionTitle}>Penawaran Aktif</Text>
            {offers.map((o) => (
              <OfferCard
                key={o.id}
                offer={o}
                layout="row"
                onPress={(item) =>
                  navigation.navigate('OfferDetail', { slug: item.slug })
                }
              />
            ))}
          </View>
        )}

        {menuItems.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Daftar Menu / Layanan</Text>
            {menuItems.map((m) => (
              <View key={m.id} style={styles.menuRow}>
                <Image
                  source={resolveImageSource(m.image_url, partner.category_focus)}
                  style={styles.menuImg}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuName}>{m.name}</Text>
                  {!!m.description && (
                    <Text numberOfLines={2} style={styles.menuDesc}>{m.description}</Text>
                  )}
                  <Text style={styles.menuPrice}>
                    {m.is_free ? 'GRATIS (Rp 0)' : formatRupiah(m.price)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 15, fontWeight: '700', color: COLORS.slate500 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  sub: { color: '#D1FAE5', fontSize: 11.5 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  desc: { fontSize: 13, color: COLORS.slate600, lineHeight: 20 },
  branchRow: { flexDirection: 'row', gap: 8, paddingVertical: 6 },
  branchName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  branchAddr: { fontSize: 12, color: COLORS.slate600 },
  branchHours: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  menuRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  menuImg: { width: 58, height: 58, borderRadius: 10, backgroundColor: COLORS.slate100 },
  menuName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  menuDesc: { fontSize: 11.5, color: COLORS.slate500, marginTop: 1 },
  menuPrice: { fontSize: 12.5, fontWeight: '800', color: COLORS.green, marginTop: 3 },
});
