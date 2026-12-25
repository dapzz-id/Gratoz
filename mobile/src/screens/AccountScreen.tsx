import React, { useState } from 'react';
import {
  Alert,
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
import {
  BarChart3,
  Building2,
  ChevronRight,
  Heart,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquarePlus,
  ShieldCheck,
  Store,
  Ticket,
  User as UserIcon,
} from 'lucide-react-native';
import { CityPickerModal } from '../components/CityPickerModal';
import { FeedbackModal } from '../components/FeedbackModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function AccountScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, logout, locationLabel } = useAuth();
  const { showToast } = useToast();
  const [cityOpen, setCityOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const handleLogout = () => {
    Alert.alert('Keluar Akun?', 'Anda perlu masuk kembali untuk mengakses voucher.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: async () => {
          await logout();
          showToast('Anda telah keluar dari akun GRATOZ.', 'info');
        },
      },
    ]);
  };

  const MenuItem = ({
    Icon,
    label,
    subtitle,
    onPress,
    color = COLORS.green,
    bg = COLORS.greenLight,
  }: {
    Icon: typeof Heart;
    label: string;
    subtitle?: string;
    onPress: () => void;
    color?: string;
    bg?: string;
  }) => (
    <TouchableOpacity onPress={onPress} style={styles.menuItem}>
      <View style={[styles.menuIcon, { backgroundColor: bg }]}>
        <Icon size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {!!subtitle && <Text style={styles.menuSub}>{subtitle}</Text>}
      </View>
      <ChevronRight size={18} color={COLORS.slate400} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 16, 26) }]}
      >
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            {user ? (
              <Text style={styles.avatarText}>
                {user.name
                  .split(' ')
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')
                  .toUpperCase()}
              </Text>
            ) : (
              <UserIcon size={26} color={COLORS.greenDark} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user ? user.name : 'Tamu GRATOZ'}</Text>
            <Text style={styles.sub}>
              {user
                ? user.phone || user.email || user.member_number || 'Member Aktif'
                : 'Masuk untuk menyimpan voucher & favorit'}
            </Text>
            {user && (
              <View style={styles.rolePill}>
                <Text style={styles.roleText}>{user.role.replace('_', ' ').toUpperCase()}</Text>
              </View>
            )}
          </View>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body}>
        {!user && (
          <TouchableOpacity
            onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
            style={styles.authCta}
          >
            <LogIn size={18} color={COLORS.slate950} />
            <Text style={styles.authCtaText}>Masuk / Daftar Cepat via OTP</Text>
          </TouchableOpacity>
        )}

        <View style={styles.card}>
          <Text style={styles.cardHeader}>AKUN & AKTIVITAS</Text>
          <MenuItem
            Icon={Ticket}
            label="Voucher Saya"
            subtitle="QR dinamis & riwayat klaim"
            onPress={() => navigation.navigate('MainTabs', { screen: 'VouchersTab' })}
          />
          <MenuItem
            Icon={Heart}
            label="Favorit Saya"
            subtitle="Penawaran yang disimpan"
            color={COLORS.rose600}
            bg={COLORS.rose50}
            onPress={() => navigation.navigate('Favorites')}
          />
          <MenuItem
            Icon={MapPin}
            label="Lokasi Preferensi"
            subtitle={locationLabel}
            onPress={() => setCityOpen(true)}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeader}>PORTAL MITRA & OPERASIONAL</Text>
          <MenuItem
            Icon={Store}
            label="GRATOZ Business"
            subtitle="Dashboard mitra, kelola penawaran & verifikasi QR"
            onPress={() => navigation.navigate('BusinessPortal')}
          />
          <MenuItem
            Icon={Building2}
            label="Login Petugas Cabang"
            subtitle="Akses kasir menggunakan kode cabang"
            color={COLORS.amber700}
            bg={COLORS.amber50}
            onPress={() => navigation.navigate('StaffLogin')}
          />
          <MenuItem
            Icon={Megaphone}
            label="Portal Marketing"
            subtitle="Pipeline prospek mitra & kampanye"
            color={COLORS.violet700}
            bg={COLORS.violet50}
            onPress={() => navigation.navigate('MarketingPortal')}
          />
          <MenuItem
            Icon={BarChart3}
            label="Portal Management"
            subtitle="KPI strategis & keputusan ekspansi"
            color={COLORS.blue700}
            bg={COLORS.blue50}
            onPress={() => navigation.navigate('ManagementPortal')}
          />
          <MenuItem
            Icon={ShieldCheck}
            label="Admin GRATOZ"
            subtitle="Moderasi penawaran, tiket & audit log"
            color={COLORS.slate800}
            bg={COLORS.slate100}
            onPress={() => navigation.navigate('AdminPortal')}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeader}>BANTUAN & DUKUNGAN</Text>
          <MenuItem
            Icon={HelpCircle}
            label="Pusat Bantuan"
            subtitle="FAQ & tiket pengaduan"
            onPress={() => navigation.navigate('HelpCenter')}
          />
          <MenuItem
            Icon={MessageSquarePlus}
            label="Kirim Masukan & Saran"
            subtitle="Bantu kembangkan ekosistem GRATOZ"
            onPress={() => setFeedbackOpen(true)}
          />
        </View>

        {user && (
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <LogOut size={17} color={COLORS.rose600} />
            <Text style={styles.logoutText}>Keluar dari Akun</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.version}>GRATOZ Mobile v1.0.0 • React Native + Expo</Text>
      </ScrollView>

      <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} />
      <FeedbackModal
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        pageContext="mobile_account"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  avatarText: { fontSize: 20, fontWeight: '900', color: COLORS.greenDark },
  name: { fontSize: 19, fontWeight: '900', color: '#FFFFFF' },
  sub: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  roleText: { fontSize: 9.5, fontWeight: '900', color: COLORS.slate950 },
  body: { padding: 16, gap: 14, paddingBottom: 115 },
  authCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    paddingVertical: 14,
    borderRadius: 16,
    ...SHADOWS.xs,
  },
  authCtaText: { fontSize: 14, fontWeight: '900', color: COLORS.slate950 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  cardHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate400,
    letterSpacing: 0.7,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { fontSize: 14, fontWeight: '700', color: COLORS.slate900 },
  menuSub: { fontSize: 11.5, color: COLORS.slate500, marginTop: 1 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 13,
    borderRadius: 14,
  },
  logoutText: { color: COLORS.rose600, fontWeight: '800', fontSize: 14 },
  version: { textAlign: 'center', fontSize: 11, color: COLORS.slate400, marginTop: 4 },
});
