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
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { AdminOverviewResponse, Offer } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function AdminPortalScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const authorized = user?.role === 'admin';

  const loadData = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ov, off] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview'),
        apiRequest<{ offers: Offer[] }>('/admin/offers'),
      ]);
      setOverview(ov);
      setOffers(off.offers || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat panel admin.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const moderateOffer = async (offerId: number, action: 'approve' | 'revise') => {
    try {
      await apiRequest(`/admin/offers/${offerId}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          review_note: action === 'approve' ? 'Disetujui via Admin Mobile' : 'Mohon lengkapi detail',
        }),
      });
      showToast(
        action === 'approve' ? 'Penawaran dipublikasikan!' : 'Permintaan revisi dikirim.',
        'success'
      );
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal moderasi penawaran.', 'error');
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.slate950, COLORS.slate800]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Admin GRATOZ</Text>
          <Text style={styles.headerSub}>KPI ekosistem & moderasi penawaran</Text>
        </View>
      </LinearGradient>

      {!authorized ? (
        <View style={styles.center}>
          <ShieldCheck size={46} color={COLORS.slate300} />
          <Text style={styles.gateTitle}>Akses Khusus Admin</Text>
          <Text style={styles.gateSub}>Masuk dengan akun Admin untuk mengelola ekosistem.</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
            style={styles.gateBtn}
          >
            <Text style={styles.gateBtnText}>Masuk Admin</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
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
                loadData();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {overview?.kpi && (
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{overview.kpi.total_members}</Text>
                <Text style={styles.kpiLabel}>Member</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{overview.kpi.active_partners}</Text>
                <Text style={styles.kpiLabel}>Mitra Aktif</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                  {overview.kpi.active_offers}
                </Text>
                <Text style={styles.kpiLabel}>Offer Aktif</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: COLORS.amber700 }]}>
                  {overview.kpi.pending_review_offers}
                </Text>
                <Text style={styles.kpiLabel}>Perlu Review</Text>
              </View>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Moderasi Penawaran</Text>
            {offers.slice(0, 12).map((o) => (
              <View key={o.id} style={styles.offerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.offerTitle}>{o.title}</Text>
                  <Text style={styles.offerMeta}>
                    {o.partner?.name} • Status: {o.status.toUpperCase()}
                  </Text>
                </View>
                {o.status === 'pending_review' && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      onPress={() => moderateOffer(o.id, 'approve')}
                      style={styles.approveBtn}
                    >
                      <Text style={styles.approveText}>Setujui</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => moderateOffer(o.id, 'revise')}
                      style={styles.reviseBtn}
                    >
                      <Text style={styles.reviseText}>Revisi</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </View>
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
  headerSub: { color: '#CBD5E1', fontSize: 11.5 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  gateTitle: { fontSize: 17, fontWeight: '900', color: COLORS.slate900 },
  gateSub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center' },
  gateBtn: {
    marginTop: 6,
    backgroundColor: COLORS.slate900,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  gateBtnText: { color: '#FFFFFF', fontWeight: '800' },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  kpiVal: { fontSize: 22, fontWeight: '900', color: COLORS.slate900 },
  kpiLabel: { fontSize: 11.5, color: COLORS.slate500, fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  offerRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 8,
  },
  offerTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  offerMeta: { fontSize: 11.5, color: COLORS.slate500 },
  actionRow: { flexDirection: 'row', gap: 8 },
  approveBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  approveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  reviseBtn: {
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  reviseText: { color: COLORS.amber700, fontSize: 12, fontWeight: '800' },
});
