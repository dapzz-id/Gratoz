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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCheck, Info, Sparkles, Ticket } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { AppNotification } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, refreshUnreadNotifications } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifs = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>('/notifications');
      setItems(res.notifications || []);
      await refreshUnreadNotifications();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat notifikasi.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, refreshUnreadNotifications, showToast]);

  useFocusEffect(
    useCallback(() => {
      loadNotifs();
    }, [loadNotifs])
  );

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setItems((prev) =>
        prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
      );
      await refreshUnreadNotifications();
      showToast('Semua notifikasi ditandai sudah dibaca.', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui.', 'error');
    }
  };

  const renderIcon = (type: AppNotification['type']) => {
    if (type === 'transaction') return <Ticket size={18} color={COLORS.green} />;
    if (type === 'promo') return <Sparkles size={18} color={COLORS.violet600} />;
    return <Info size={18} color={COLORS.blue600} />;
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 14, 24) }]}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Notifikasi & Info</Text>
            <Text style={styles.headerSub}>Pembaruan voucher, reservasi & promo</Text>
          </View>
          {user && items.some((i) => !i.read_at) && (
            <TouchableOpacity onPress={markAllRead} style={styles.readAllBtn}>
              <CheckCheck size={15} color={COLORS.greenDark} />
              <Text style={styles.readAllText}>Baca Semua</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {!user ? (
        <View style={styles.emptyBox}>
          <Bell size={44} color={COLORS.slate300} />
          <Text style={styles.emptyTitle}>Masuk untuk melihat notifikasi</Text>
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
                loadNotifs();
              }}
              colors={[COLORS.green]}
            />
          }
        >
          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Bell size={42} color={COLORS.slate300} />
              <Text style={styles.emptyTitle}>Belum ada notifikasi</Text>
              <Text style={styles.emptySub}>
                Semua informasi klaim & promo terbaru akan tampil di sini.
              </Text>
            </View>
          ) : (
            items.map((n) => (
              <View
                key={n.id}
                style={[styles.card, !n.read_at && styles.cardUnread]}
              >
                <View style={styles.iconWrap}>{renderIcon(n.type)}</View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.title}>{n.title}</Text>
                    {!n.read_at && <View style={styles.dot} />}
                  </View>
                  <Text style={styles.body}>{n.body}</Text>
                  <Text style={styles.time}>{formatDateTimeId(n.created_at)}</Text>
                </View>
              </View>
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
    paddingHorizontal: 18,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  headerSub: { color: '#D1FAE5', fontSize: 12, marginTop: 2 },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  readAllText: { color: COLORS.greenDark, fontSize: 11.5, fontWeight: '800' },
  list: { padding: 16, gap: 10, paddingBottom: 110 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  cardUnread: { borderColor: COLORS.emerald200, backgroundColor: '#F6FCF8' },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.green },
  body: { fontSize: 12.5, color: COLORS.slate600, lineHeight: 18 },
  time: { fontSize: 10.5, color: COLORS.slate400, marginTop: 2 },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate800 },
  emptySub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center' },
  loginBtn: {
    marginTop: 8,
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
  },
  loginBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
