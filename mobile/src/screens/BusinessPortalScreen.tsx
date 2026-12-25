import React, { useCallback, useEffect, useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, CheckCircle2, QrCode, Store, XCircle } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { BusinessDashboardResponse } from '../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function BusinessPortalScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<BusinessDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [code, setCode] = useState('');
  const [upsell, setUpsell] = useState('');
  const [verifying, setVerifying] = useState(false);

  const authorized =
    user &&
    (user.role === 'partner_owner' ||
      user.role === 'partner_staff' ||
      user.role === 'admin');

  const loadDashboard = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<BusinessDashboardResponse>('/business/dashboard');
      setData(res);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat dashboard mitra.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleVerify = async () => {
    if (!code.trim()) {
      showToast('Masukkan kode voucher atau token QR.', 'error');
      return;
    }
    setVerifying(true);
    try {
      const res = await apiRequest<{ message?: string }>('/business/verify-voucher', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          voluntary_upsell_amount: Number(upsell || 0),
        }),
      });
      showToast(res.message || 'Voucher berhasil diverifikasi!', 'success');
      setCode('');
      setUpsell('');
      loadDashboard();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Verifikasi gagal.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleClaimAction = async (claimId: number, action: 'approve' | 'reject' | 'no_show') => {
    try {
      await apiRequest(`/business/claims/${claimId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(`Status reservasi diperbarui (${action}).`, 'success');
      loadDashboard();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui status.', 'error');
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.slate900, COLORS.forest]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>GRATOZ Business</Text>
          <Text style={styles.headerSub}>Dashboard mitra & verifikasi kasir</Text>
        </View>
      </LinearGradient>

      {!authorized ? (
        <View style={styles.center}>
          <Store size={46} color={COLORS.slate300} />
          <Text style={styles.gateTitle}>Akses Khusus Mitra</Text>
          <Text style={styles.gateSub}>
            Silakan masuk menggunakan akun Pemilik Mitra, Petugas Cabang, atau Admin.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('StaffLogin')}
            style={styles.gateBtn}
          >
            <Text style={styles.gateBtnText}>Login Petugas / Mitra</Text>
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
                loadDashboard();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {/* KPIs */}
          {data?.kpi && (
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{data.kpi.total_claims}</Text>
                <Text style={styles.kpiLabel}>Total Klaim</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                  {data.kpi.redeemed_count}
                </Text>
                <Text style={styles.kpiLabel}>Terpakai</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: COLORS.amber700 }]}>
                  {data.kpi.pending_reservations_count}
                </Text>
                <Text style={styles.kpiLabel}>Menunggu</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{data.kpi.redemption_rate}%</Text>
                <Text style={styles.kpiLabel}>Konversi</Text>
              </View>
            </View>
          )}

          {/* Verify voucher */}
          <View style={styles.card}>
            <View style={styles.rowHead}>
              <QrCode size={18} color={COLORS.green} />
              <Text style={styles.cardTitle}>Verifikasi Kode Voucher</Text>
            </View>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="Contoh: GRZ-XXXX"
              placeholderTextColor={COLORS.slate400}
              autoCapitalize="characters"
              style={styles.input}
            />
            <TextInput
              value={upsell}
              onChangeText={setUpsell}
              placeholder="Penjualan tambahan sukarela (opsional, Rp)"
              placeholderTextColor={COLORS.slate400}
              keyboardType="numeric"
              style={styles.input}
            />
            <TouchableOpacity
              onPress={handleVerify}
              disabled={verifying}
              style={styles.verifyBtn}
            >
              {verifying ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.verifyBtnText}>Verifikasi & Tukarkan</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Recent claims */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Klaim & Reservasi Terbaru</Text>
            {(data?.recent_claims || []).length === 0 ? (
              <Text style={styles.emptySmall}>Belum ada klaim masuk.</Text>
            ) : (
              data!.recent_claims.slice(0, 15).map((cl) => (
                <View key={cl.id} style={styles.claimRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.claimTitle}>
                      {cl.member_name} • {cl.voucher_code}
                    </Text>
                    <Text style={styles.claimSub}>{cl.offer_title}</Text>
                    <Text style={styles.claimMeta}>
                      {cl.branch_name} • {formatDateTimeId(cl.claimed_at)}
                    </Text>
                    {cl.voluntary_upsell_amount > 0 && (
                      <Text style={styles.upsellText}>
                        Tambahan sukarela: {formatRupiah(cl.voluntary_upsell_amount)}
                      </Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <View style={styles.statusChip}>
                      <Text style={styles.statusText}>{cl.status.toUpperCase()}</Text>
                    </View>
                    {cl.status === 'pending' && (
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity
                          onPress={() => handleClaimAction(cl.id, 'approve')}
                        >
                          <CheckCircle2 size={22} color={COLORS.green} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleClaimAction(cl.id, 'reject')}
                        >
                          <XCircle size={22} color={COLORS.rose600} />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              ))
            )}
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  gateTitle: { fontSize: 17, fontWeight: '900', color: COLORS.slate900 },
  gateSub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  gateBtn: {
    marginTop: 6,
    backgroundColor: COLORS.green,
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
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13.5,
    color: COLORS.slate900,
  },
  verifyBtn: {
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  verifyBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
  emptySmall: { fontSize: 12.5, color: COLORS.slate400 },
  claimRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  claimTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  claimSub: { fontSize: 12, color: COLORS.slate700, marginTop: 1 },
  claimMeta: { fontSize: 10.5, color: COLORS.slate400, marginTop: 2 },
  upsellText: { fontSize: 11, fontWeight: '700', color: COLORS.green, marginTop: 2 },
  statusChip: {
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: { fontSize: 9.5, fontWeight: '800', color: COLORS.slate700 },
});
