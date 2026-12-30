import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Info,
  Megaphone,
  Settings,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { GratozSmileWordmark } from '../components/CategoryIcon';
import { ListRowSkeleton } from '../components/Skeleton';
import { SwipeToDismissRow } from '../components/SwipeToDismissRow';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { AppNotification } from '../types/gratoz';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type NotifTab = 'all' | 'voucher' | 'promo' | 'info' | 'account';
type NotifPrefs = {
  voucher: boolean;
  promo: boolean;
  info: boolean;
  account: boolean;
};

const PREFS_KEY = 'gratoz_notif_prefs_v1';
const DEFAULT_PREFS: NotifPrefs = {
  voucher: true,
  promo: true,
  info: true,
  account: true,
};

function classifyTab(n: AppNotification): Exclude<NotifTab, 'all'> {
  if (n.type === 'transaction') return 'voucher';
  if (n.type === 'promo') return 'promo';
  const hay = `${n.title} ${n.body}`.toLowerCase();
  if (
    /(akun|verifikasi|otp|nomor hp|keamanan|sandi|password|profil|member|masuk|login)/.test(
      hay
    )
  ) {
    return 'account';
  }
  return 'info';
}

function formatNotifTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startToday - startTarget) / 86400000);

  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  const timeStr = `${hh}.${mm}`;

  if (diffDays === 0) return `Hari ini, ${timeStr}`;
  if (diffDays === 1) return `Kemarin, ${timeStr}`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${timeStr}`;
}

function getCardStyle(n: AppNotification, tab: Exclude<NotifTab, 'all'>) {
  const hay = `${n.title} ${n.body}`.toLowerCase();
  if (
    tab === 'voucher' &&
    /(kedaluwarsa|kadaluarsa|expired|batal|dibatalkan|no-show|noshow|hangus)/.test(hay)
  ) {
    return {
      cardBg: '#FFF5F5',
      border: '#FECDD3',
      circleBg: '#FFE4E6',
      iconColor: COLORS.rose600,
      variant: 'voucher_expired' as const,
    };
  }
  if (
    tab === 'voucher' &&
    /(pengingat|ingatkan|berlaku sampai|sebelum kedaluwarsa|segera gunakan)/.test(hay)
  ) {
    return {
      cardBg: '#F2FBF6',
      border: '#A7F3D0',
      circleBg: '#DDF5E8',
      iconColor: COLORS.green,
      variant: 'voucher_reminder' as const,
    };
  }
  if (tab === 'voucher') {
    return {
      cardBg: '#F2FBF6',
      border: '#A7F3D0',
      circleBg: '#DDF5E8',
      iconColor: COLORS.forest,
      variant: 'voucher_ok' as const,
    };
  }
  if (tab === 'promo') {
    return {
      cardBg: '#FFFBF0',
      border: '#FDE68A',
      circleBg: '#FEF0C7',
      iconColor: COLORS.amber600,
      variant: 'promo' as const,
    };
  }
  if (tab === 'account') {
    return {
      cardBg: '#F8F5FF',
      border: '#DDD6FE',
      circleBg: '#EDE9FE',
      iconColor: COLORS.violet700,
      variant: 'account' as const,
    };
  }
  return {
    cardBg: '#F2F8FF',
    border: '#BAE6FD',
    circleBg: '#E0F2FE',
    iconColor: '#0284C7',
    variant: 'info' as const,
  };
}

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, refreshUnreadNotifications } = useAuth();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<NotifTab>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<NotifPrefs>;
          setPrefs({
            voucher: parsed.voucher ?? true,
            promo: parsed.promo ?? true,
            info: parsed.info ?? true,
            account: parsed.account ?? true,
          });
        }
      })
      .catch(() => {});
  }, []);

  const loadNotifs = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>(
        '/notifications?type=all'
      );
      setItems(res.notifications || []);
      await refreshUnreadNotifications();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat notifikasi.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshUnreadNotifications, showToast, user]);

  useFocusEffect(
    useCallback(() => {
      loadNotifs();
    }, [loadNotifs])
  );

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  const togglePref = (key: keyof NotifPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const handlePressNotif = async (n: AppNotification) => {
    if (!n.read_at) {
      try {
        await apiRequest(`/notifications/${n.id}/read`, { method: 'POST' });
        setItems((prev) =>
          prev.map((item) =>
            item.id === n.id
              ? { ...item, read_at: new Date().toISOString() }
              : item
          )
        );
        await refreshUnreadNotifications();
      } catch {
        // ignore
      }
    }
    const voucherRef =
      typeof n.data?.voucher_uid === 'string' && n.data.voucher_uid
        ? n.data.voucher_uid
        : Number(n.data?.voucher_id || 0);
    const offerSlug = n.data?.offer_slug;
    if (voucherRef) {
      navigation.navigate('VoucherQr', { id: voucherRef });
    } else if (typeof offerSlug === 'string' && offerSlug) {
      navigation.navigate('OfferDetail', { slug: offerSlug });
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setItems((prev) =>
        prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
      );
      await refreshUnreadNotifications();
      showToast('Semua notifikasi ditandai sudah dibaca.', 'success');
      setSettingsOpen(false);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui status.', 'error');
    }
  };

  const dismissNotification = async (n: AppNotification) => {
    setItems((prev) => prev.filter((item) => item.id !== n.id));
    try {
      await apiRequest(`/notifications/${n.id}`, { method: 'DELETE' });
      await refreshUnreadNotifications();
      showToast('Notifikasi diarsipkan.', 'info');
    } catch (e: unknown) {
      setItems((prev) => [n, ...prev]);
      showToast(e instanceof Error ? e.message : 'Gagal menghapus notifikasi.', 'error');
    }
  };

  const classified = useMemo(
    () => items.map((n) => ({ item: n, tab: classifyTab(n) })),
    [items]
  );
  const visibleByPref = useMemo(
    () => classified.filter((entry) => prefs[entry.tab]),
    [classified, prefs]
  );
  const counts = useMemo(() => {
    const res = { all: 0, voucher: 0, promo: 0, info: 0, account: 0 };
    for (const entry of visibleByPref) {
      res.all += 1;
      res[entry.tab] += 1;
    }
    return res;
  }, [visibleByPref]);
  const filtered = useMemo(
    () =>
      filter === 'all'
        ? visibleByPref
        : visibleByPref.filter((entry) => entry.tab === filter),
    [filter, visibleByPref]
  );
  const unreadCount = useMemo(
    () => items.filter((n) => !n.read_at).length,
    [items]
  );

  const tabs: Array<{ key: NotifTab; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'voucher', label: 'Voucher', count: counts.voucher },
    { key: 'promo', label: 'Promo', count: counts.promo },
    { key: 'info', label: 'Info', count: counts.info },
    { key: 'account', label: 'Akun', count: counts.account },
  ];

  return (
    <View style={styles.root}>
      {/* Clean white header matching NotificationsPage.tsx mobile */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 12) }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => {
              if (navigation.canGoBack()) navigation.goBack();
              else navigation.navigate('MainTabs', { screen: 'HomeTab' });
            }}
            style={styles.iconBtn}
          >
            <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
          </TouchableOpacity>
          <GratozSmileWordmark size="sm" hideTagline />
          <Text style={styles.headerTitle}>Notifikasi</Text>
        </View>

        {user && (
          <View style={styles.headerRight}>
            {unreadCount > 0 && (
              <TouchableOpacity onPress={markAllRead} style={styles.readAllPill}>
                <CheckCheck size={13} color={COLORS.green} />
                <Text style={styles.readAllText}>Baca Semua</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => setSettingsOpen(true)}
              style={styles.iconBtn}
            >
              <Settings size={18} color={COLORS.forest} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {!user ? (
        <View style={styles.guestCenter}>
          <View style={styles.guestIcon}>
            <Bell size={30} color={COLORS.green} />
          </View>
          <Text style={styles.guestTitle}>Notifikasi GRATOZ</Text>
          <Text style={styles.guestSub}>
            Masuk untuk melihat pembaruan klaim voucher, reservasi, dan promo mitra.
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={{
                borderWidth: 1,
                borderColor: '#E2E8F0',
                backgroundColor: '#FFFFFF',
                borderRadius: 999,
                paddingHorizontal: 18,
                paddingVertical: 11,
              }}
            >
              <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700' }}>Lanjut Jelajah</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
              style={styles.guestBtn}
            >
              <Text style={styles.guestBtnText}>Masuk Sekarang</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadNotifs();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {/* 5 Filter Tabs */}
          <View style={styles.tabCard}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 4 }}
            >
              {tabs.map((t) => {
                const active = filter === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setFilter(t.key)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text
                      style={[
                        styles.tabPillText,
                        active && { color: '#FFFFFF' },
                      ]}
                    >
                      {t.label} ({t.count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {loading ? (
            <View style={{ paddingVertical: 8 }}>
              <ListRowSkeleton />
              <ListRowSkeleton />
              <ListRowSkeleton />
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.emptyCard}>
              <Bell size={34} color={COLORS.slate300} />
              <Text style={styles.emptyTitle}>Belum ada notifikasi</Text>
              <Text style={styles.emptySub}>
                Informasi klaim voucher dan promo terbaru akan tampil di sini.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {filtered.map(({ item: n, tab }) => {
                const st = getCardStyle(n, tab);
                const hasLink = Boolean(
                  n.data?.voucher_uid || n.data?.voucher_id || n.data?.offer_slug
                );
                return (
                  <SwipeToDismissRow
                    key={n.id}
                    dismissLabel="Arsipkan"
                    onDismiss={() => dismissNotification(n)}
                  >
                    <TouchableOpacity
                      activeOpacity={0.88}
                      onPress={() => handlePressNotif(n)}
                      style={[
                        styles.notifCard,
                        { backgroundColor: st.cardBg, borderColor: st.border },
                      ]}
                    >
                    <View
                      style={[styles.emblemCircle, { backgroundColor: st.circleBg }]}
                    >
                      {st.variant === 'voucher_ok' && (
                        <Ticket size={20} color={st.iconColor} />
                      )}
                      {st.variant === 'voucher_expired' && (
                        <>
                          <Ticket size={20} color={st.iconColor} />
                          <View style={[styles.subDot, { backgroundColor: COLORS.rose500 }]}>
                            <X size={9} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        </>
                      )}
                      {st.variant === 'voucher_reminder' && (
                        <>
                          <Calendar size={20} color={st.iconColor} />
                          <View style={[styles.subDot, { backgroundColor: '#FFD23F' }]}>
                            <Clock size={9} color={COLORS.slate950} strokeWidth={2.5} />
                          </View>
                        </>
                      )}
                      {st.variant === 'promo' && (
                        <Megaphone size={20} color={st.iconColor} />
                      )}
                      {st.variant === 'account' && (
                        <>
                          <UserIcon size={20} color={st.iconColor} />
                          <View style={[styles.subDot, { backgroundColor: '#16A34A' }]}>
                            <Check size={9} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        </>
                      )}
                      {st.variant === 'info' && (
                        <Info size={20} color={st.iconColor} />
                      )}
                    </View>

                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.notifTitle}>{n.title}</Text>
                        {!n.read_at && <View style={styles.unreadDot} />}
                      </View>
                      <Text style={styles.notifBody}>{n.body}</Text>
                      <View style={styles.bottomMeta}>
                        <Text style={styles.timeText}>
                          {formatNotifTimestamp(n.created_at)}
                        </Text>
                        {hasLink && (
                          <View style={styles.detailLink}>
                            <Text style={styles.detailLinkText}>Lihat</Text>
                            <ChevronRight size={12} color={COLORS.green} />
                          </View>
                        )}
                      </View>
                    </View>
                    </TouchableOpacity>
                  </SwipeToDismissRow>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Notification Preferences Modal */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Pengaturan Notifikasi</Text>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}>
                <X size={18} color={COLORS.slate500} />
              </TouchableOpacity>
            </View>
            {(
              [
                { key: 'voucher', label: 'Voucher & Transaksi' },
                { key: 'promo', label: 'Promo & Kuota Baru' },
                { key: 'info', label: 'Info Penawaran' },
                { key: 'account', label: 'Aktivitas Akun' },
              ] as Array<{ key: keyof NotifPrefs; label: string }>
            ).map((row) => (
              <View key={row.key} style={styles.prefRow}>
                <Text style={styles.prefLabel}>{row.label}</Text>
                <Switch
                  value={prefs[row.key]}
                  onValueChange={() => togglePref(row.key)}
                  trackColor={{ false: COLORS.slate200, true: COLORS.green }}
                />
              </View>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7FAF8' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  readAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: COLORS.emerald50,
  },
  readAllText: { fontSize: 11, fontWeight: '800', color: COLORS.green },

  guestCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  guestIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: { fontSize: 19, fontWeight: '900', color: COLORS.slate900 },
  guestSub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  guestBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 99,
  },
  guestBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  body: { padding: 14, paddingBottom: 40, gap: 12 },
  tabCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)',
    padding: 4,
    ...SHADOWS.xs,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  tabPillActive: { backgroundColor: COLORS.green },
  tabPillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate700 },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  emptySub: { fontSize: 12, color: COLORS.slate500, textAlign: 'center' },

  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  emblemCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  subDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: { flex: 1, fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.green },
  notifBody: { fontSize: 12, color: COLORS.slate700, lineHeight: 17.5 },
  bottomMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  timeText: { fontSize: 10.5, fontWeight: '600', color: COLORS.slate500 },
  detailLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  detailLinkText: { fontSize: 11, fontWeight: '800', color: COLORS.green },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    ...SHADOWS.lg,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLabel: { fontSize: 13, fontWeight: '600', color: COLORS.slate700 },
});
