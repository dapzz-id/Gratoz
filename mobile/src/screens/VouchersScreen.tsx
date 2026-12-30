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
import { Calendar, ChevronRight, QrCode, Ticket } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useTabBarSpace } from '../components/CustomTabBar';
import { MobileGlobalHeader } from '../components/MobileGlobalHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Voucher } from '../types/gratoz';
import { formatDateId, formatDateTimeId, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const STATUS_BADGES: Record<string, { label: string; bg: string; color: string }> = {
  active: { label: 'Aktif', bg: COLORS.emerald100, color: COLORS.green },
  pending: { label: 'Menunggu Konfirmasi', bg: '#FEF3C7', color: '#92400E' },
  used: { label: 'Digunakan', bg: COLORS.slate200, color: COLORS.slate700 },
  cancelled: { label: 'Dibatalkan', bg: '#FFE4E6', color: '#BE123C' },
  expired: { label: 'Kedaluwarsa', bg: COLORS.slate100, color: COLORS.slate500 },
  no_show: { label: 'No-Show', bg: '#FFE4E6', color: '#BE123C' },
};

/**
 * Exact 1:1 port of VouchersPage.tsx mobile layout
 */
export function VouchersScreen() {
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [counts, setCounts] = useState({ active: 0, history: 0 });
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
      const res = await apiRequest<{
        vouchers: Voucher[];
        counts?: { active: number; history: number };
      }>(`/vouchers?tab=${tab}`);
      setVouchers(res.vouchers || []);
      if (res.counts) {
        setCounts({
          active: res.counts.active ?? 0,
          history: res.counts.history ?? 0,
        });
      }
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat voucher.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast, tab, user]);

  useFocusEffect(
    useCallback(() => {
      loadVouchers();
    }, [loadVouchers])
  );

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  if (!user) {
    return (
      <View style={styles.root}>
        <MobileGlobalHeader />
        <View style={styles.guestCenter}>
          <View style={styles.guestIconBox}>
            <Ticket size={32} color={COLORS.green} />
          </View>
          <Text style={styles.guestTitle}>Voucher Saya</Text>
          <Text style={styles.guestSub}>
            Masuk dengan akun member GRATOZ untuk melihat voucher FOOD & FUN aktif serta QR verifikasi Anda.
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={{
                borderWidth: 1,
                borderColor: '#E2E8F0',
                backgroundColor: '#FFFFFF',
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
              }}
            >
              <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700' }}>Lanjut Jelajah</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Masuk / Daftar OTP</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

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
              loadVouchers();
            }}
            colors={[COLORS.green]}
          />
        }
      >
        <View style={{ gap: 2 }}>
          <Text style={styles.pageTitle}>Voucher Saya</Text>
          <Text style={styles.pageSub}>
            Tunjukkan QR ke petugas mitra saat menukarkan manfaat di lokasi.
          </Text>
        </View>

        {/* 2-Column Segmented Tabs matching VouchersPage.tsx */}
        <View style={styles.tabsBox}>
          <TouchableOpacity
            onPress={() => setTab('active')}
            style={[styles.tabBtn, tab === 'active' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'active' && styles.tabTextActive]}>
              Aktif ({counts.active})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('history')}
            style={[styles.tabBtn, tab === 'history' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'history' && styles.tabTextActive]}>
              Riwayat ({counts.history})
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingPad}>
            <ActivityIndicator size="large" color={COLORS.green} />
          </View>
        ) : vouchers.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <Ticket size={28} color={COLORS.green} />
            </View>
            <Text style={styles.emptyTitle}>
              {tab === 'active'
                ? 'Belum ada voucher aktif'
                : 'Belum ada riwayat penukaran'}
            </Text>
            <Text style={styles.emptySub}>
              Jelajahi penawaran gratis dari kategori FOOD dan FUN sekarang.
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={styles.smallGreenBtn}
            >
              <Text style={styles.smallGreenBtnText}>Cari Penawaran Gratis</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {vouchers.map((v) => {
              const st = STATUS_BADGES[v.status] || {
                label: v.status,
                bg: COLORS.slate100,
                color: COLORS.slate700,
              };
              const reqPurchase = Boolean(v.offer?.requires_purchase);

              return (
                <TouchableOpacity
                  key={v.id}
                  activeOpacity={0.9}
                  onPress={() => navigation.navigate('VoucherQr', { id: v.uid || v.id })}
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
                  <View style={{ flex: 1 }}>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.typeBadge,
                          {
                            backgroundColor: reqPurchase
                              ? '#FEF3C7'
                              : COLORS.emerald100,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeBadgeText,
                            { color: reqPurchase ? '#92400E' : COLORS.green },
                          ]}
                        >
                          {v.offer?.badge_text || 'GRATIS'}
                        </Text>
                      </View>
                      <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                        <Text style={[styles.statusPillText, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                    </View>

                    <Text numberOfLines={1} style={styles.voucherTitle}>
                      {v.offer?.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.voucherSub}>
                      {v.partner?.name} • {v.offer?.benefit_label}
                    </Text>

                    {v.reservation_slot ? (
                      <View style={styles.slotRow}>
                        <Calendar size={12} color={COLORS.violet700} />
                        <Text numberOfLines={1} style={styles.slotText}>
                          {formatDateId(v.reservation_date)} • {v.reservation_slot}
                        </Text>
                      </View>
                    ) : (
                      <Text numberOfLines={1} style={styles.expiryText}>
                        Berlaku hingga {formatDateTimeId(v.expires_at)}
                      </Text>
                    )}
                  </View>

                  <View style={styles.rightIcons}>
                    <QrCode size={20} color={COLORS.green} />
                    <ChevronRight size={16} color={COLORS.slate400} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  guestCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 14,
  },
  guestIconBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: { fontSize: 20, fontWeight: '900', color: COLORS.slate900 },
  guestSub: { fontSize: 13.5, color: COLORS.slate500, textAlign: 'center', lineHeight: 20 },
  primaryBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    ...SHADOWS.xs,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },

  body: { padding: 16, gap: 14 },
  pageTitle: { fontSize: 20, fontWeight: '900', color: COLORS.slate900 },
  pageSub: { fontSize: 12, color: COLORS.slate500, lineHeight: 17 },

  tabsBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: COLORS.green, ...SHADOWS.xs },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.slate600 },
  tabTextActive: { color: '#FFFFFF' },

  loadingPad: { paddingVertical: 40, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    ...SHADOWS.xs,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate800 },
  emptySub: { fontSize: 12, color: COLORS.slate500, textAlign: 'center', lineHeight: 18 },
  smallGreenBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  smallGreenBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  voucherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    padding: 12,
    ...SHADOWS.xs,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 4,
  },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  typeBadgeText: { fontSize: 10, fontWeight: '800' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  statusPillText: { fontSize: 10, fontWeight: '700' },
  voucherTitle: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  voucherSub: { fontSize: 12, color: COLORS.slate500, marginTop: 1 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  slotText: { fontSize: 11, fontWeight: '700', color: COLORS.violet700 },
  expiryText: { fontSize: 11, color: COLORS.slate400, marginTop: 3 },
  rightIcons: { alignItems: 'flex-end', gap: 4 },
});
