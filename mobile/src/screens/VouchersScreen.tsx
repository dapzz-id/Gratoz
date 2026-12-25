import React, { useCallback, useEffect, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, MapPin, QrCode, Ticket } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Voucher } from '../types/gratoz';
import { formatDateId, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const TABS = [
  { key: 'active', label: 'Aktif' },
  { key: 'used', label: 'Terpakai' },
  { key: 'history', label: 'Riwayat' },
] as const;

export function VouchersScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'active' | 'used' | 'history'>('active');
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadVouchers = useCallback(async () => {
    if (!user) {
      setVouchers([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<{ vouchers: Voucher[] }>('/vouchers');
      setVouchers(res.vouchers || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat voucher.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, showToast]);

  useFocusEffect(
    useCallback(() => {
      loadVouchers();
    }, [loadVouchers])
  );

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const filtered = vouchers.filter((v) => {
    if (tab === 'active') return v.status === 'active' || v.status === 'pending';
    if (tab === 'used') return v.status === 'used';
    return v.status === 'expired' || v.status === 'cancelled' || v.status === 'no_show';
  });

  const statusMeta = (status: Voucher['status']) => {
    switch (status) {
      case 'active':
        return { label: 'AKTIF', bg: COLORS.greenLight, color: COLORS.greenDark };
      case 'pending':
        return { label: 'MENUNGGU', bg: COLORS.amber50, color: COLORS.amber700 };
      case 'used':
        return { label: 'TERPAKAI', bg: COLORS.blue50, color: COLORS.blue700 };
      case 'cancelled':
        return { label: 'DIBATALKAN', bg: COLORS.slate100, color: COLORS.slate600 };
      case 'no_show':
        return { label: 'NO-SHOW', bg: COLORS.rose50, color: COLORS.rose600 };
      default:
        return { label: 'KEDALUWARSA', bg: COLORS.slate100, color: COLORS.slate500 };
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 14, 24) }]}
      >
        <Text style={styles.headerTitle}>Voucher Saya</Text>
        <Text style={styles.headerSub}>
          Tunjukkan QR Dinamis di kasir mitra untuk menukarkan manfaat.
        </Text>
        <View style={styles.tabRow}>
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LinearGradient>

      {!user ? (
        <View style={styles.emptyBox}>
          <Ticket size={46} color={COLORS.slate300} />
          <Text style={styles.emptyTitle}>Masuk untuk melihat voucher</Text>
          <Text style={styles.emptySub}>
            Semua voucher FOOD & FUN yang Anda klaim akan tersimpan aman di sini.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
            style={styles.loginBtn}
          >
            <Text style={styles.loginBtnText}>Masuk / Daftar OTP</Text>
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
                loadVouchers();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ticket size={44} color={COLORS.slate300} />
              <Text style={styles.emptyTitle}>Belum ada voucher</Text>
              <Text style={styles.emptySub}>
                Yuk jelajahi penawaran gratis FOOD & FUN di Beranda!
              </Text>
            </View>
          ) : (
            filtered.map((v) => {
              const st = statusMeta(v.status);
              const isFun = v.offer?.category?.slug === 'fun';
              return (
                <TouchableOpacity
                  key={v.id}
                  activeOpacity={0.9}
                  onPress={() => navigation.navigate('VoucherQr', { id: v.id })}
                  style={styles.voucherCard}
                >
                  <Image
                    source={resolveImageSource(
                      v.offer?.image_url,
                      v.offer?.category?.slug
                    )}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <View style={styles.cardBody}>
                    <View style={styles.cardTop}>
                      <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                        <Text style={[styles.statusText, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                      <Text style={styles.codeText}>{v.voucher_code}</Text>
                    </View>
                    <Text numberOfLines={1} style={styles.title}>
                      {v.offer?.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <MapPin size={11} color={COLORS.slate400} />
                      <Text numberOfLines={1} style={styles.metaText}>
                        {v.partner?.name} • {v.branch?.name}
                      </Text>
                    </View>
                    <View style={styles.cardBottom}>
                      <View style={styles.metaRow}>
                        <Calendar size={11} color={COLORS.slate400} />
                        <Text style={styles.metaText}>
                          {v.reservation_date
                            ? `${formatDateId(v.reservation_date)} ${v.reservation_slot || ''}`
                            : `s.d. ${formatDateId(v.expires_at)}`}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.qrChip,
                          { backgroundColor: isFun ? COLORS.violet600 : COLORS.green },
                        ]}
                      >
                        <QrCode size={13} color="#FFFFFF" />
                        <Text style={styles.qrChipText}>QR</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 6,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  headerSub: { color: '#D1FAE5', fontSize: 12, lineHeight: 16 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    padding: 4,
    marginTop: 8,
  },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { color: '#E2E8F0', fontSize: 12.5, fontWeight: '700' },
  tabTextActive: { color: COLORS.greenDark, fontWeight: '800' },
  list: { padding: 16, gap: 12, paddingBottom: 110 },
  voucherCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  thumb: { width: 86, height: 96, borderRadius: 12, backgroundColor: COLORS.slate100 },
  cardBody: { flex: 1, justifyContent: 'space-between', gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 6 },
  statusText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.3 },
  codeText: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate500 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  metaText: { fontSize: 11, color: COLORS.slate500, flex: 1 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 6,
  },
  qrChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  qrChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate800 },
  emptySub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  loginBtn: {
    marginTop: 8,
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  loginBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
