import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import {
  BarChart3,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Coins,
  CreditCard,
  Download,
  FileText,
  Heart,
  HelpCircle,
  Info,
  KeyRound,
  Laptop,
  Layers,
  LocateFixed,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageSquareHeart,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Ticket,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useTabBarSpace } from '../components/CustomTabBar';
import { FacebookIconSvg, GithubIconSvg, GoogleIconSvg, GratozSmileWordmark, MicrosoftIconSvg } from '../components/CategoryIcon';
import { FeedbackModal } from '../components/FeedbackModal';
import { GithubLoginModal } from '../components/GithubLoginModal';
import { MapLocationPickerModal } from '../components/MapLocationPickerModal';
import { MicrosoftLoginModal } from '../components/MicrosoftLoginModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  FacebookSignInCancelledError,
  fetchMobileGithubConfig,
  fetchMobileMicrosoftConfig,
  type GithubPublicConfig,
  GithubSignInCancelledError,
  GoogleSignInCancelledError,
  type MicrosoftPublicConfig,
  MicrosoftSignInCancelledError,
  signInWithFacebookAndGetFirebaseToken,
  signInWithGoogleAndGetFirebaseToken,
} from '../lib/firebase';
import { validateSafeMobileMedia } from '../utils/mediaUpload';
import { reverseGeocodeDetailed } from '../utils/geo';
import type { RootStackParamList } from '../navigation/types';
import type { WalletSummaryResponse } from '../types/gratoz';
import { COLORS, SHADOWS } from '../theme';
import { resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type AccountPanelKey = 'profile' | 'security' | 'verification' | 'points' | 'location';

interface ActiveSessionItem {
  session_id: string;
  device_name: string;
  client_platform: string;
  ip_address: string | null;
  last_used_at: string | null;
  expires_at: string | null;
  is_current: boolean;
}

const PANEL_TITLES: Record<AccountPanelKey, string> = {
  profile: 'Profil Saya',
  security: 'Keamanan Akun',
  verification: 'Data Verifikasi (Opsional)',
  points: 'Poin Gratoz',
  location: 'Alamat & Lokasi',
};

function getRolePillLabel(role?: string): string {
  switch (role) {
    case 'admin':
      return 'Admin GRATOZ';
    case 'partner_owner':
      return 'Mitra GRATOZ';
    case 'partner_staff':
      return 'Kasir Mitra';
    case 'marketing':
      return 'Marketing GRATOZ';
    case 'management':
      return 'Management GRATOZ';
    default:
      return 'Member GRATOZ';
  }
}

export function AccountScreen() {
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const {
    user,
    logout,
    refreshUser,
    linkSocialAccount,
    setCustomLocation,
    unreadNotifications,
  } = useAuth();
  const { showToast } = useToast();
  const [bindingProvider, setBindingProvider] = useState<'google' | 'facebook' | 'microsoft' | 'github' | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [microsoftPopupVisible, setMicrosoftPopupVisible] = useState(false);
  const [githubPopupVisible, setGithubPopupVisible] = useState(false);
  const [microsoftCfg, setMicrosoftCfg] = useState<MicrosoftPublicConfig>({
    enabled: false,
    clientId: '',
    tenantId: 'common',
  });
  const [githubCfg, setGithubCfg] = useState<GithubPublicConfig>({
    enabled: false,
    clientId: '',
    mobilePopupReady: false,
    redirectUri: 'https://gratoz.com/__/auth/handler',
  });

  useEffect(() => {
    let active = true;
    fetchMobileMicrosoftConfig().then((cfg) => {
      if (active) setMicrosoftCfg(cfg);
    });
    fetchMobileGithubConfig().then((cfg) => {
      if (active) setGithubCfg(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bekasi');
  const [address, setAddress] = useState(user?.address || '');
  const [profileLat, setProfileLat] = useState<number | null>(
    typeof user?.latitude === 'number' ? user.latitude : null
  );
  const [profileLng, setProfileLng] = useState<number | null>(
    typeof user?.longitude === 'number' ? user.longitude : null
  );
  const [locatingProfileGps, setLocatingProfileGps] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<AccountPanelKey | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [walletMeta, setWalletMeta] = useState({
    balance: Number(user?.wallet_balance ?? 0),
    pendingCount: 0,
    topupsCount: 0,
  });

  const [stats, setStats] = useState({
    activeVouchers: 0,
    totalClaims: 0,
    usedVouchers: 0,
    favoritesCount: 0,
  });

  const loadStats = useCallback(async () => {
    if (!user) return;
    setName(user.name);
    setCity(user.city || 'Bekasi');
    setAddress(user.address || '');
    setProfileLat(typeof user.latitude === 'number' ? user.latitude : null);
    setProfileLng(typeof user.longitude === 'number' ? user.longitude : null);
    try {
      const [vRes, fRes, wRes] = await Promise.all([
        apiRequest<{ counts?: { active: number; used?: number; history?: number } }>(
          '/vouchers?tab=active'
        ),
        apiRequest<{ favorites: unknown[] }>('/favorites'),
        apiRequest<WalletSummaryResponse>('/wallet').catch(() => null),
      ]);
      const activeCount = vRes.counts?.active ?? 0;
      const historyCount = vRes.counts?.history ?? 0;
      const usedCount = vRes.counts?.used ?? 0;
      setStats({
        activeVouchers: activeCount,
        usedVouchers: usedCount,
        totalClaims: activeCount + historyCount,
        favoritesCount: Array.isArray(fRes.favorites) ? fRes.favorites.length : 0,
      });
      if (wRes) {
        const pendingCount = (wRes.topups ?? []).filter(
          (t) => t.status === 'pending' || Boolean(t.can_retry),
        ).length;
        setWalletMeta({
          balance: Number(wRes.wallet_balance ?? user.wallet_balance ?? 0),
          pendingCount,
          topupsCount: (wRes.topups ?? []).length,
        });
      }
    } catch {
      // ignore
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await apiRequest<{ sessions: ActiveSessionItem[] }>('/auth/sessions');
      setSessions(Array.isArray(res.sessions) ? res.sessions : []);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (mobileSheet === 'security') {
      void loadSessions();
    }
  }, [mobileSheet, loadSessions]);

  const handleUseCurrentLocation = async () => {
    setLocatingProfileGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast('Izin lokasi belum diaktifkan di perangkat.', 'error');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const fixedLat = Number(pos.coords.latitude.toFixed(6));
      const fixedLng = Number(pos.coords.longitude.toFixed(6));
      setProfileLat(fixedLat);
      setProfileLng(fixedLng);
      const info = await reverseGeocodeDetailed(fixedLat, fixedLng);
      const label = info
        ? [info.shortLabel, info.subtitle].filter(Boolean).join(', ')
        : `Titik GPS (${fixedLat.toFixed(4)}, ${fixedLng.toFixed(4)})`;
      setAddress(label);
      if (info?.shortLabel && !city.trim()) {
        setCity(info.shortLabel);
      }
      showToast('Lokasi terkini diterapkan. Ketuk Simpan untuk menyimpan.', 'success');
    } catch {
      showToast('Gagal mengambil lokasi GPS terkini. Coba pilih titik di peta.', 'error');
    } finally {
      setLocatingProfileGps(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!name.trim() || !city.trim()) {
      showToast('Nama dan kota wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const cleanCity = city.trim();
      const cleanAddress = address.trim() || null;
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          city: cleanCity,
          address: cleanAddress,
          latitude: profileLat,
          longitude: profileLng,
        }),
      });
      await refreshUser();
      if (profileLat !== null && profileLng !== null) {
        setCustomLocation(profileLat, profileLng, cleanAddress || cleanCity);
      }
      showToast('Profil & lokasi berhasil diperbarui.', 'success');
      setMobileSheet(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Izin galeri diperlukan untuk mengganti foto profil.', 'error');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      await validateSafeMobileMedia(asset.uri, {
        kind: 'image',
        maxBytes: 4 * 1024 * 1024,
        knownFileSize: asset.fileSize,
      });
      const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
      const mimeType = asset.mimeType || (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
      const formData = new FormData();
      formData.append('avatar', {
        uri: asset.uri,
        name: asset.fileName || `avatar.${ext}`,
        type: mimeType,
      } as unknown as Blob);

      setUploadingAvatar(true);
      await apiRequest('/auth/avatar', {
        method: 'POST',
        body: formData,
      });
      await refreshUser();
      showToast('Foto profil berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSavePassword = async () => {
    if (user?.has_password && !currentPassword.trim()) {
      showToast('Masukkan kata sandi saat ini.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      showToast('Kata sandi baru minimal 8 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi kata sandi tidak cocok.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          ...(user?.has_password ? { current_password: currentPassword } : {}),
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshUser();
      showToast('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'HAPUS') {
      showToast('Ketik HAPUS untuk mengonfirmasi penghapusan akun.', 'error');
      return;
    }
    if (user?.has_password && !deletePassword.trim()) {
      showToast('Masukkan kata sandi akun Anda untuk konfirmasi.', 'error');
      return;
    }
    setDeletingAccount(true);
    try {
      await apiRequest('/auth/me', {
        method: 'DELETE',
        body: JSON.stringify({
          confirmation: 'HAPUS',
          ...(user?.has_password ? { password: deletePassword } : {}),
        }),
      });
      setDeleteOpen(false);
      setDeleteConfirmText('');
      setDeletePassword('');
      await logout();
      showToast('Akun Anda berhasil dihapus permanen.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus akun', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleExportPersonalData = async () => {
    setExportingData(true);
    try {
      const data = await apiRequest<Record<string, unknown>>('/auth/export-data');
      await Share.share({
        title: 'Salinan Data Pribadi GRATOZ (UU PDP)',
        message: JSON.stringify(data, null, 2),
      });
      showToast('Salinan data pribadi Anda (UU PDP) siap disimpan.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengekspor data pribadi.',
        'error'
      );
    } finally {
      setExportingData(false);
    }
  };

  const handleBindSocial = async (
    provider: 'google' | 'facebook' | 'microsoft' | 'github',
    overrideTokens?: { idToken: string; oauthAccessToken?: string | null }
  ) => {
    const label =
      provider === 'facebook'
        ? 'Facebook'
        : provider === 'microsoft'
        ? 'Microsoft'
        : provider === 'github'
        ? 'GitHub'
        : 'Google';
    if (provider === 'microsoft' && !overrideTokens) {
      if (!microsoftCfg.enabled || !microsoftCfg.clientId) {
        showToast('Penautan akun Microsoft belum aktif saat ini.', 'info');
        return;
      }
      setMicrosoftPopupVisible(true);
      return;
    }
    if (provider === 'github' && !overrideTokens) {
      if (!githubCfg.mobilePopupReady || !githubCfg.clientId) {
        showToast('Penautan akun GitHub sedang disiapkan. Silakan coba beberapa saat lagi.', 'info');
        return;
      }
      setGithubPopupVisible(true);
      return;
    }

    setBindingProvider(provider);
    try {
      let idToken = overrideTokens?.idToken || '';
      let oauthAccessToken: string | null = overrideTokens?.oauthAccessToken ?? null;
      if (!idToken) {
        if (provider === 'facebook') {
          const fbRes = await signInWithFacebookAndGetFirebaseToken();
          idToken = fbRes.idToken;
          oauthAccessToken = fbRes.oauthAccessToken;
        } else {
          const googleRes = await signInWithGoogleAndGetFirebaseToken();
          idToken = googleRes.idToken;
        }
      }
      await linkSocialAccount({
        provider,
        idToken,
        oauthAccessToken,
      });
      showToast(`Akun ${label} berhasil ditautkan ke profil GRATOZ Anda.`, 'success');
    } catch (err) {
      if (
        err instanceof GoogleSignInCancelledError ||
        err instanceof FacebookSignInCancelledError ||
        err instanceof MicrosoftSignInCancelledError ||
        err instanceof GithubSignInCancelledError
      ) {
        showToast(err.message, 'info');
      } else {
        showToast(err instanceof Error ? err.message : `Gagal menautkan akun ${label}.`, 'error');
      }
    } finally {
      setBindingProvider(null);
    }
  };

  const handleBindGoogle = () => handleBindSocial('google');
  const handleBindFacebook = () => handleBindSocial('facebook');
  const handleBindGithub = () => handleBindSocial('github');
  const handleBindMicrosoft = () => handleBindSocial('microsoft');

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingSessionId(sessionId);
    try {
      await apiRequest(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
      setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
      showToast('Sesi perangkat tersebut berhasil diputuskan.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memutuskan sesi.', 'error');
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleLogoutOtherSessions = async () => {
    setRevokingSessionId('all');
    try {
      const res = await apiRequest<{ message: string }>('/auth/logout-all', {
        method: 'POST',
        body: JSON.stringify({ keep_current: true }),
      });
      showToast(res.message || 'Semua sesi perangkat lain berhasil dikeluarkan.', 'success');
      await loadSessions();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengeluarkan sesi lain.', 'error');
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleLogout = () => {
    Alert.alert('Keluar dari Akun?', 'Anda dapat masuk kembali kapan saja.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: async () => {
          await logout();
          showToast('Anda telah keluar.', 'info');
        },
      },
    ]);
  };

  const mobileHeader = (
    <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 12) }]}>
      <View style={styles.headerLeft}>
        <GratozSmileWordmark size="sm" hideTagline />
        <Text style={styles.headerTitle}>Akun Saya</Text>
      </View>

      {user && (
        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={styles.headerIconBtn}
          >
            <Bell size={19} color={COLORS.forest} strokeWidth={2} />
            {unreadNotifications > 0 && <View style={styles.redDot} />}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMobileSheet('security')}
            style={styles.headerIconBtn}
          >
            <Settings size={19} color={COLORS.forest} strokeWidth={2} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (!user) {
    return (
      <View style={styles.root}>
        {mobileHeader}
        <View style={styles.guestCenter}>
          <View style={styles.guestIconBox}>
            <UserIcon size={32} color={COLORS.green} />
          </View>
          <Text style={styles.guestTitle}>Akun GRATOZ</Text>
          <Text style={styles.guestSub}>
            Masuk dengan akun member, mitra usaha (GRATOZ Business), atau admin untuk mengelola profil Anda.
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
                paddingVertical: 12,
              }}
            >
              <Text style={{ color: '#334155', fontSize: 13, fontWeight: '700' }}>Lanjut Jelajah</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
              style={styles.guestLoginBtn}
            >
              <Text style={styles.guestLoginBtnText}>Masuk / Daftar</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('StaffLogin')}
            style={{ marginTop: 6 }}
          >
            <Text style={styles.staffLinkText}>Login Petugas / Kasir Cabang →</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const gratozPoints = stats.usedVouchers * 50;
  const isProfileComplete = Boolean(user.name && user.city && user.email && (user.email_verified ?? user.is_verified));
  const roleLabel = getRolePillLabel(user.role);
  const hasPortalAccess =
    user.role === 'partner_owner' ||
    user.role === 'partner_staff' ||
    user.role === 'marketing' ||
    user.role === 'management' ||
    user.role === 'admin' ||
    user.role === 'superadmin';

  const MenuRow = ({
    Icon,
    title,
    subtitle,
    badge,
    onPress,
    divider = false,
  }: {
    Icon: typeof UserIcon;
    title: string;
    subtitle: string;
    badge?: string;
    onPress: () => void;
    divider?: boolean;
  }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.menuRow, divider && styles.menuRowBorder]}
    >
      <View style={styles.menuIconBox}>
        <Icon size={18} color={COLORS.forest} strokeWidth={2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={styles.menuTitle}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.menuSubtitle}>
          {subtitle}
        </Text>
      </View>
      {badge && (
        <View style={styles.menuBadge}>
          <Text style={styles.menuBadgeText}>{badge}</Text>
        </View>
      )}
      <ChevronRight size={16} color={COLORS.green} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      {mobileHeader}

      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
        showsVerticalScrollIndicator={false}
      >
        {/* Emerald Wave Profile Hero Banner matching AccountPage.tsx */}
        <LinearGradient
          colors={['#045A38', '#097A4B', '#0E9A5C', '#18B46C']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <Svg
            viewBox="0 0 420 132"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <SvgLinearGradient id="accW1" x1="180" y1="0" x2="420" y2="132" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#34D399" stopOpacity="0.18" />
                <Stop offset="1" stopColor="#4ADE80" stopOpacity="0.48" />
              </SvgLinearGradient>
              <SvgLinearGradient id="accW2" x1="0" y1="132" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#023F27" stopOpacity="0.48" />
                <Stop offset="1" stopColor="#065F3B" stopOpacity="0" />
              </SvgLinearGradient>
            </Defs>
            <Path d="M0 90C90 112 190 66 290 92C350 108 388 64 420 42V132H0V90Z" fill="url(#accW1)" />
            <Path d="M180 132C250 102 330 62 420 22V132H180Z" fill="#22C55E" fillOpacity={0.24} />
            <Path d="M0 0H140C92 26 58 68 0 118V0Z" fill="url(#accW2)" />
          </Svg>

          <View style={styles.heroRow}>
            <View style={{ position: 'relative' }}>
              <View style={styles.avatarRing}>
                {user.avatar_url ? (
                  <Image
                    source={resolveImageSource(user.avatar_url)}
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {user.name.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={handleAvatarUpload}
                disabled={uploadingAvatar}
                style={styles.cameraBtn}
              >
                {uploadingAvatar ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Camera size={13} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, gap: 3 }}>
              <Text numberOfLines={1} style={styles.heroName}>
                {user.name}
              </Text>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>{roleLabel}</Text>
              </View>
              <View style={styles.contactRow}>
                <Mail size={11} color="#A7F3D0" />
                <Text numberOfLines={1} style={styles.contactText}>
                  {user.email || 'Akun Terhubung'}
                </Text>
                {user.is_verified && (
                  <View style={styles.verifiedRow}>
                    <CheckCircle2 size={13} color="#4ADE80" />
                    <Text style={styles.verifiedText}>Terverifikasi</Text>
                  </View>
                )}
              </View>
              <Text numberOfLines={1} style={styles.memberNoText}>
                {user.member_number ? `No. ${user.member_number} • ` : ''}Kota {user.city}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.contentWrap}>
          {/* Floating 4-Column Stats Card */}
          <View style={styles.statsCard}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
              style={styles.statCol}
            >
              <Ticket size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statLabel}>
                Voucher Aktif
              </Text>
              <Text style={styles.statNum}>{stats.activeVouchers}</Text>
            </TouchableOpacity>
            <View style={styles.statDiv} />
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
              style={styles.statCol}
            >
              <Layers size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statLabel}>
                Total Klaim
              </Text>
              <Text style={styles.statNum}>{stats.totalClaims}</Text>
            </TouchableOpacity>
            <View style={styles.statDiv} />
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'FavoritesTab' })
              }
              style={styles.statCol}
            >
              <Heart size={19} color={COLORS.forest} />
              <Text numberOfLines={1} style={styles.statLabel}>
                Favorit
              </Text>
              <Text style={styles.statNum}>{stats.favoritesCount}</Text>
            </TouchableOpacity>
            <View style={styles.statDiv} />
            <TouchableOpacity
              onPress={() => setMobileSheet('points')}
              style={styles.statCol}
            >
              <View style={styles.goldStarBox}>
                <Star size={11} color={COLORS.gold} fill={COLORS.gold} />
              </View>
              <Text numberOfLines={1} style={styles.statLabel}>
                Poin Gratoz
              </Text>
              <Text style={[styles.statNum, { color: COLORS.forest }]}>
                {gratozPoints}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Group 1: Profil & Keamanan */}
          <View style={styles.groupCard}>
            <MenuRow
              Icon={UserIcon}
              title="Profil Saya"
              subtitle="Ubah data profil, nama, dan foto"
              onPress={() => setMobileSheet('profile')}
            />
            <MenuRow
              divider
              Icon={ShieldCheck}
              title="Keamanan Akun"
              subtitle="Kata sandi, verifikasi email, dan keamanan login"
              onPress={() => setMobileSheet('security')}
            />
            <MenuRow
              divider
              Icon={CreditCard}
              title="Data Verifikasi (Opsional)"
              subtitle="Lengkapi data untuk akses promo khusus"
              badge={isProfileComplete ? 'Lengkap' : 'Belum Lengkap'}
              onPress={() => setMobileSheet('verification')}
            />
          </View>

          {/* Group 2: Aktivitas Member */}
          <View style={styles.groupCard}>
            <MenuRow
              Icon={Ticket}
              title="Riwayat Voucher"
              subtitle="Lihat riwayat klaim dan penggunaan voucher"
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'VouchersTab' })
              }
            />
            <MenuRow
              divider
              Icon={Heart}
              title="Favorit Saya"
              subtitle="Kelola penawaran yang disimpan"
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'FavoritesTab' })
              }
            />
            <MenuRow
              divider
              Icon={Wallet}
              title="Saldo Gratoz & Top-up"
              subtitle={`Rp ${Number(walletMeta.balance || user?.wallet_balance || 0).toLocaleString('id-ID')} • Min. Rp 2.000 via FluxPay`}
              badge={walletMeta.pendingCount > 0 ? `${walletMeta.pendingCount} Pending` : undefined}
              onPress={() =>
                navigation.navigate('Wallet', {
                  initialTab: walletMeta.pendingCount > 0 ? 'pending' : 'topup',
                })
              }
            />
            <MenuRow
              divider
              Icon={FileText}
              title="Riwayat Pembayaran & Struk"
              subtitle={
                walletMeta.topupsCount > 0
                  ? `${walletMeta.topupsCount} transaksi • Lanjut bayar & cetak struk`
                  : 'Cek tagihan pending & bagikan struk pembayaran'
              }
              onPress={() => navigation.navigate('Wallet', { initialTab: 'history' })}
            />
            <MenuRow
              divider
              Icon={Coins}
              title="Poin Gratoz"
              subtitle="Lihat perolehan dan penggunaan poin"
              onPress={() => setMobileSheet('points')}
            />
          </View>

          {/* Group 3: Pengaturan & Bantuan */}
          <View style={styles.groupCard}>
            <MenuRow
              Icon={Bell}
              title="Notifikasi"
              subtitle="Atur informasi dan promo yang ingin diterima"
              onPress={() => navigation.navigate('Notifications')}
            />
            <MenuRow
              divider
              Icon={MapPin}
              title="Alamat & Lokasi"
              subtitle="Atur lokasi utama untuk rekomendasi penawaran"
              onPress={() => setMobileSheet('location')}
            />
            <MenuRow
              divider
              Icon={HelpCircle}
              title="Pusat Bantuan"
              subtitle="Panduan, pertanyaan umum, dan hubungi kami"
              onPress={() => navigation.navigate('HelpCenter')}
            />
            <MenuRow
              divider
              Icon={MessageSquareHeart}
              title="Masukan & Saran"
              subtitle="Kirim saran fitur atau masukan ke tim Admin GRATOZ"
              onPress={() => setFeedbackOpen(true)}
            />
            <MenuRow
              divider
              Icon={Info}
              title="Tentang GRATOZ"
              subtitle="Informasi aplikasi dan ekosistem layanan"
              onPress={() => navigation.navigate('HelpCenter', { topic: 'about' })}
            />
            <MenuRow
              divider
              Icon={FileText}
              title="Syarat & Ketentuan"
              subtitle="Ketentuan layanan & aturan penggunaan (ID / EN)"
              onPress={() => navigation.navigate('Terms')}
            />
            <MenuRow
              divider
              Icon={ShieldCheck}
              title="Kebijakan Privasi & UU PDP"
              subtitle="Pelindungan data pribadi & izin aplikasi (ID / EN)"
              onPress={() => navigation.navigate('PrivacyPolicy')}
            />
            <MenuRow
              divider
              Icon={Download}
              title={exportingData ? 'Menyiapkan Data Pribadi...' : 'Unduh Salinan Data Pribadi'}
              subtitle="Hak akses & portabilitas data UU PDP (JSON)"
              onPress={handleExportPersonalData}
            />
          </View>

          {/* Conditional Portal Access */}
          {hasPortalAccess && (
            <View style={[styles.groupCard, { borderColor: COLORS.emerald200 }]}>
              {(user.role === 'partner_owner' ||
                user.role === 'partner_staff' ||
                user.role === 'admin' ||
                user.role === 'superadmin') && (
                <MenuRow
                  Icon={Building2}
                  title="Portal GRATOZ Business"
                  subtitle="Kelola penawaran, kuota, cabang & validasi kasir"
                  onPress={() => navigation.navigate('BusinessPortal')}
                />
              )}
              {(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin') && (
                <MenuRow
                  divider
                  Icon={Megaphone}
                  title="Portal Marketing & Partnership"
                  subtitle="Akuisisi mitra, kampanye & promo"
                  onPress={() => navigation.navigate('MarketingPortal')}
                />
              )}
              {(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin') && (
                <MenuRow
                  divider
                  Icon={BarChart3}
                  title="Portal Executive Management"
                  subtitle="Ringkasan performa & pertumbuhan"
                  onPress={() => navigation.navigate('ManagementPortal')}
                />
              )}
              {(user.role === 'admin' || user.role === 'superadmin') && (
                <MenuRow
                  divider
                  Icon={Shield}
                  title={user.role === 'superadmin' ? 'Super Admin GRATOZ' : 'Admin Operasional GRATOZ'}
                  subtitle="Moderasi user, feature flags, grafik & log"
                  onPress={() => navigation.navigate('AdminPortal')}
                />
              )}
            </View>
          )}

          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <LogOut size={16} color={COLORS.rose600} strokeWidth={2.3} />
            <Text style={styles.logoutText}>Keluar dari Akun</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setDeleteConfirmText('');
              setDeletePassword('');
              setDeleteOpen(true);
            }}
            style={styles.deleteAccountBtn}
          >
            <Trash2 size={15} color={COLORS.rose600} strokeWidth={2.2} />
            <Text style={styles.deleteAccountText}>Hapus Akun Permanen</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Sheet Panel Modal matching AccountPage.tsx */}
      <Modal
        visible={!!mobileSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setMobileSheet(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom + 18, 24) }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {mobileSheet ? PANEL_TITLES[mobileSheet] : ''}
              </Text>
              <TouchableOpacity
                onPress={() => setMobileSheet(null)}
                style={styles.sheetCloseBtn}
              >
                <X size={18} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 540 }} showsVerticalScrollIndicator={false}>
              {(mobileSheet === 'profile' || mobileSheet === 'location') && (
                <View style={{ gap: 12 }}>
                  {mobileSheet === 'profile' && (
                    <>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          padding: 12,
                          borderRadius: 16,
                          backgroundColor: '#ECFDF5',
                          borderWidth: 1,
                          borderColor: '#D1FAE5',
                        }}
                      >
                        <View
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 24,
                            backgroundColor: COLORS.green,
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                          }}
                        >
                          {resolveImageSource(user.avatar_url) ? (
                            <Image
                              source={resolveImageSource(user.avatar_url)!}
                              style={{ width: 48, height: 48 }}
                            />
                          ) : (
                            <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                              {user.name.charAt(0).toUpperCase()}
                            </Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: COLORS.slate900 }}>
                            {user.name}
                          </Text>
                          <TouchableOpacity
                            onPress={() => void handleAvatarUpload()}
                            disabled={uploadingAvatar}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}
                          >
                            <Camera size={13} color={COLORS.green} />
                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.green }}>
                              {uploadingAvatar ? 'Mengunggah...' : 'Ubah Foto Profil'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View>
                        <Text style={styles.inputLabel}>Nama Tampilan</Text>
                        <TextInput
                          value={name}
                          onChangeText={setName}
                          style={styles.sheetInput}
                        />
                      </View>
                    </>
                  )}
                  <View>
                    <Text style={styles.inputLabel}>Kota / Wilayah Utama</Text>
                    <TextInput
                      value={city}
                      onChangeText={setCity}
                      placeholder="Mis. Bekasi, Jakarta, Bandung"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.sheetInput}
                    />
                  </View>
                  <View>
                    <Text style={styles.inputLabel}>Alamat / Titik Lokasi Tersimpan</Text>
                    <TextInput
                      value={address}
                      onChangeText={setAddress}
                      placeholder="Nama jalan, area, atau patokan alamat Anda"
                      placeholderTextColor={COLORS.slate400}
                      multiline
                      style={[styles.sheetInput, { minHeight: 56, textAlignVertical: 'top' }]}
                    />
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <TouchableOpacity
                        onPress={() => void handleUseCurrentLocation()}
                        disabled={locatingProfileGps}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          paddingVertical: 9,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: '#A7F3D0',
                          backgroundColor: '#ECFDF5',
                        }}
                      >
                        {locatingProfileGps ? (
                          <ActivityIndicator size="small" color={COLORS.forest} />
                        ) : (
                          <LocateFixed size={14} color={COLORS.forest} />
                        )}
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.forest }}>
                          Lokasi Terkini
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setMapPickerOpen(true)}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          paddingVertical: 9,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: COLORS.slate200,
                          backgroundColor: '#FFFFFF',
                        }}
                      >
                        <MapPin size={14} color={COLORS.green} />
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.slate800 }}>
                          Pilih Titik Map
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {profileLat !== null && profileLng !== null && (
                      <Text style={{ fontSize: 11, color: COLORS.green, fontWeight: '700', marginTop: 6 }}>
                        Titik peta tersimpan: {profileLat.toFixed(5)}, {profileLng.toFixed(5)}
                      </Text>
                    )}
                    <Text style={{ fontSize: 10.5, color: COLORS.slate500, marginTop: 4, lineHeight: 15 }}>
                      Alamat &amp; titik peta ini dipakai sebagai lokasi utama Anda (tidak melacak lokasi live terus-menerus).
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveProfile}
                    disabled={saving}
                    style={styles.sheetPrimaryBtn}
                  >
                    {saving ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.sheetPrimaryBtnText}>
                        {mobileSheet === 'profile' ? 'Simpan Profil & Lokasi' : 'Simpan Lokasi Utama'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

            {mobileSheet === 'security' && (
              <View style={{ gap: 12 }}>
                <View style={styles.secBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Status Verifikasi</Text>
                    <Text style={styles.secValGreen}>
                      {user.is_verified ? 'Terverifikasi' : 'Belum Verifikasi'}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Status Akun</Text>
                    <Text style={styles.secValGreen}>
                      {(user.account_status || 'active').toUpperCase()}
                    </Text>
                  </View>
                  {!!user.email && (
                    <View style={styles.rowBetween}>
                      <Text style={styles.secKey}>Email</Text>
                      <Text style={styles.secVal}>{user.email}</Text>
                    </View>
                  )}
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Verifikasi Email</Text>
                    <Text
                      style={[
                        styles.secValGreen,
                        !(user.email && (user.email_verified ?? user.is_verified)) && { color: '#B45309' },
                      ]}
                    >
                      {user.email
                        ? (user.email_verified ?? user.is_verified)
                          ? 'Terverifikasi'
                          : 'Belum Terverifikasi'
                        : 'Belum diisi'}
                    </Text>
                  </View>
                </View>

                <View style={styles.secBox}>
                  <Text style={[styles.inputLabel, { marginBottom: 2 }]}>Tautkan Akun Sosial</Text>
                  <Text style={{ fontSize: 11, color: COLORS.slate500, marginBottom: 6 }}>
                    {microsoftCfg.enabled
                      ? 'Hubungkan Google, Facebook, GitHub, & Microsoft untuk masuk lebih cepat. Akun yang sudah tertaut bersifat permanen.'
                      : 'Hubungkan Google, Facebook, & GitHub untuk masuk lebih cepat. Akun yang sudah tertaut bersifat permanen.'}
                  </Text>
                  {[
                    {
                      key: 'google' as const,
                      label: 'Google',
                      linked: Boolean(user.google_linked),
                      detail: user.google_email || 'Masuk cepat via akun Google',
                      Icon: GoogleIconSvg,
                    },
                    {
                      key: 'facebook' as const,
                      label: 'Facebook',
                      linked: Boolean(user.facebook_linked),
                      detail: user.facebook_email || 'Sinkronisasi akun & foto Facebook',
                      Icon: FacebookIconSvg,
                    },
                    {
                      key: 'github' as const,
                      label: 'GitHub',
                      linked: Boolean(user.github_linked),
                      detail: user.github_email || 'Masuk cepat via akun GitHub',
                      Icon: GithubIconSvg,
                    },
                    ...(microsoftCfg.enabled || user.microsoft_linked
                      ? [
                          {
                            key: 'microsoft' as const,
                            label: 'Microsoft',
                            linked: Boolean(user.microsoft_linked),
                            detail: user.microsoft_email || 'Masuk cepat via akun Microsoft / Outlook',
                            Icon: MicrosoftIconSvg,
                          },
                        ]
                      : []),
                  ].map((item) => {
                    const busy = bindingProvider === item.key;
                    const IconComp = item.Icon;
                    return (
                      <View
                        key={item.key}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          paddingVertical: 8,
                          borderTopWidth: 1,
                          borderTopColor: COLORS.slate100,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          <IconComp size={18} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: COLORS.slate900 }}>
                              {item.label}{' '}
                              <Text
                                style={{
                                  fontSize: 10.5,
                                  color: item.linked ? COLORS.forest : COLORS.slate400,
                                }}
                              >
                                ({item.linked ? 'Terhubung' : 'Belum'})
                              </Text>
                            </Text>
                            <Text numberOfLines={1} style={{ fontSize: 11, color: COLORS.slate500 }}>
                              {item.detail}
                            </Text>
                          </View>
                        </View>
                        {item.linked ? (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 999,
                              backgroundColor: '#ECFDF5',
                              borderWidth: 1,
                              borderColor: '#A7F3D0',
                            }}
                          >
                            <Lock size={11} color={COLORS.forest} />
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '800',
                                color: COLORS.forest,
                              }}
                            >
                              Terkunci
                            </Text>
                          </View>
                        ) : (
                          <TouchableOpacity
                            disabled={bindingProvider !== null}
                            onPress={() =>
                              item.key === 'google'
                                ? void handleBindGoogle()
                                : item.key === 'github'
                                ? void handleBindGithub()
                                : item.key === 'microsoft'
                                ? void handleBindMicrosoft()
                                : void handleBindFacebook()
                            }
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: 999,
                              backgroundColor: COLORS.forest,
                              opacity: bindingProvider !== null ? 0.6 : 1,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: '#FFFFFF',
                              }}
                            >
                              {busy ? '...' : 'Tautkan'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>

                <View style={styles.secBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <KeyRound size={14} color={COLORS.forest} />
                    <Text style={[styles.inputLabel, { marginBottom: 0 }]}>
                      {user.has_password ? 'Ubah Kata Sandi' : 'Buat Kata Sandi Akun'}
                    </Text>
                  </View>
                  {user.has_password && (
                    <TextInput
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      placeholder="Kata sandi saat ini"
                      placeholderTextColor={COLORS.slate400}
                      secureTextEntry
                      style={styles.sheetInput}
                    />
                  )}
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Kata sandi baru (min. 8 karakter)"
                    placeholderTextColor={COLORS.slate400}
                    secureTextEntry
                    style={styles.sheetInput}
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Ulangi kata sandi baru"
                    placeholderTextColor={COLORS.slate400}
                    secureTextEntry
                    style={styles.sheetInput}
                  />
                  <TouchableOpacity
                    onPress={handleSavePassword}
                    disabled={savingPassword}
                    style={[styles.sheetPrimaryBtn, savingPassword && { opacity: 0.6 }]}
                  >
                    {savingPassword ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.sheetPrimaryBtnText}>
                        {user.has_password ? 'Simpan Kata Sandi Baru' : 'Aktifkan Kata Sandi'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.secBox}>
                  <View style={[styles.rowBetween, { marginBottom: 4 }]}>
                    <Text style={[styles.inputLabel, { marginBottom: 0 }]}>Sesi Perangkat Aktif</Text>
                    {sessions.length > 1 && (
                      <TouchableOpacity
                        onPress={() => void handleLogoutOtherSessions()}
                        disabled={revokingSessionId !== null}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: '#FECDD3',
                          backgroundColor: '#FFF1F2',
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#E11D48' }}>
                          {revokingSessionId === 'all' ? '...' : 'Putus Sesi Lain'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {loadingSessions ? (
                    <ActivityIndicator size="small" color={COLORS.forest} />
                  ) : sessions.length === 0 ? (
                    <Text style={{ fontSize: 11, color: COLORS.slate500 }}>
                      Tidak ada sesi aktif tambahan.
                    </Text>
                  ) : (
                    sessions.map((s) => (
                      <View
                        key={s.session_id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderTopColor: COLORS.slate100,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                          {s.client_platform === 'android' || s.client_platform === 'ios' ? (
                            <Smartphone size={15} color={COLORS.forest} />
                          ) : (
                            <Laptop size={15} color={COLORS.forest} />
                          )}
                          <View style={{ flex: 1 }}>
                            <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '800', color: COLORS.slate900 }}>
                              {s.device_name} {s.is_current ? '(Perangkat Ini)' : ''}
                            </Text>
                            <Text style={{ fontSize: 10, color: COLORS.slate500 }}>
                              {s.client_platform.toUpperCase()} {s.ip_address ? `• ${s.ip_address}` : ''}
                            </Text>
                          </View>
                        </View>
                        {!s.is_current && (
                          <TouchableOpacity
                            onPress={() => void handleRevokeSession(s.session_id)}
                            disabled={revokingSessionId !== null}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: '#FECDD3',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#E11D48' }}>
                              {revokingSessionId === s.session_id ? '...' : 'Putus'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))
                  )}
                </View>

                <Text style={styles.secNote}>
                  GRATOZ mendukung masuk aman menggunakan Email, Google, Facebook, atau GitHub serta QR sekali pakai saat penukaran voucher.
                </Text>
              </View>
            )}

            {mobileSheet === 'verification' && (
              <View style={{ gap: 12 }}>
                <View style={styles.privacyBanner}>
                  <ShieldCheck size={17} color="#C27803" />
                  <Text style={styles.privacyText}>
                    <Text style={{ fontWeight: '800' }}>Tanpa KTP (Privacy by Design): </Text>
                    GRATOZ hanya meminta data minimal — nama tampilan, email aktif terverifikasi, dan kota utama.
                  </Text>
                </View>
                <View style={styles.secBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Nama Tampilan</Text>
                    <Text style={styles.secValGreen}>{user.name ? 'Lengkap' : 'Belum diisi'}</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Email</Text>
                    <Text
                      style={[
                        styles.secValGreen,
                        !(user.email && (user.email_verified ?? user.is_verified)) && { color: '#B45309' },
                      ]}
                    >
                      {user.email
                        ? (user.email_verified ?? user.is_verified)
                          ? 'Terverifikasi'
                          : 'Belum Terverifikasi'
                        : 'Belum diisi'}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Kota Utama</Text>
                    <Text style={styles.secValGreen}>{user.city || 'Belum diisi'}</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Persetujuan UU PDP</Text>
                    <Text style={styles.secValGreen}>
                      {user.privacy_consent_at
                        ? `Tercatat (${user.privacy_consent_version || '2026-12-v1'})`
                        : 'Aktif'}
                    </Text>
                  </View>
                </View>
                {!!user.email && !(user.email_verified ?? user.is_verified) && (
                  <TouchableOpacity
                    onPress={async () => {
                      try {
                        const res = await apiRequest<{ message: string }>('/auth/email/resend-verification', {
                          method: 'POST',
                        });
                        showToast(res.message, 'success');
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : 'Gagal mengirim link verifikasi.',
                          'error'
                        );
                      }
                    }}
                    style={[
                      styles.sheetPrimaryBtn,
                      {
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: COLORS.forest,
                      },
                    ]}
                  >
                    <Text style={[styles.sheetPrimaryBtnText, { color: COLORS.forest }]}>
                      Kirim Ulang Link Verifikasi Email
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setMobileSheet('profile')}
                  style={styles.sheetPrimaryBtn}
                >
                  <Text style={styles.sheetPrimaryBtnText}>Perbarui Profil</Text>
                </TouchableOpacity>
              </View>
            )}

            {mobileSheet === 'points' && (
              <View style={{ gap: 12 }}>
                <LinearGradient
                  colors={['#045A38', '#0B7A4B']}
                  style={styles.pointsHero}
                >
                  <View>
                    <Text style={{ color: '#D1FAE5', fontSize: 11, fontWeight: '600' }}>
                      Total Poin Gratoz
                    </Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '900' }}>
                      {gratozPoints} Poin
                    </Text>
                  </View>
                  <View style={styles.pointsStarBig}>
                    <Star size={24} color={COLORS.gold} fill={COLORS.gold} />
                  </View>
                </LinearGradient>
                <View style={styles.secBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Voucher berhasil ditukarkan</Text>
                    <Text style={styles.secVal}>{stats.usedVouchers} Kali</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.secKey}>Perolehan per penukaran</Text>
                    <Text style={styles.secValGreen}>+50 Poin</Text>
                  </View>
                </View>
                <Text style={styles.secNote}>
                  Setiap voucher yang berhasil diverifikasi petugas mitra otomatis menambahkan 50 Poin Gratoz ke akun Anda.
                </Text>
              </View>
            )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <MapLocationPickerModal
        visible={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        initialCoords={
          profileLat !== null && profileLng !== null
            ? { lat: profileLat, lng: profileLng }
            : null
        }
        initialLabel={address || city}
        onConfirm={(lat, lng, label) => {
          setProfileLat(lat);
          setProfileLng(lng);
          setAddress(label);
          setMapPickerOpen(false);
          showToast(`Titik peta "${label}" dipilih. Ketuk Simpan untuk menyimpan.`, 'info');
        }}
      />

      <Modal
        visible={deleteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteOpen(false)}
      >
        <View style={styles.dangerBackdrop}>
          <View style={styles.dangerModalCard}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: COLORS.rose600 }]}>
                Hapus Akun Permanen
              </Text>
              <TouchableOpacity onPress={() => setDeleteOpen(false)}>
                <X size={20} color={COLORS.slate500} />
              </TouchableOpacity>
            </View>
            <Text style={styles.secNote}>
              Tindakan ini akan menghapus akun, riwayat klaim, saldo dompet, dan data profil Anda secara permanen dan tidak dapat dibatalkan.
            </Text>
            <View>
              <Text style={styles.inputLabel}>Ketik HAPUS untuk konfirmasi</Text>
              <TextInput
                value={deleteConfirmText}
                onChangeText={setDeleteConfirmText}
                placeholder="HAPUS"
                placeholderTextColor={COLORS.slate400}
                autoCapitalize="characters"
                style={styles.sheetInput}
              />
            </View>
            {user.has_password && (
              <View>
                <Text style={styles.inputLabel}>Kata Sandi Akun</Text>
                <TextInput
                  value={deletePassword}
                  onChangeText={setDeletePassword}
                  placeholder="Masukkan kata sandi Anda"
                  placeholderTextColor={COLORS.slate400}
                  secureTextEntry
                  style={styles.sheetInput}
                />
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                onPress={() => setDeleteOpen(false)}
                style={[styles.logoutBtn, { flex: 1, marginTop: 0, borderColor: COLORS.slate200 }]}
              >
                <Text style={[styles.logoutText, { color: COLORS.slate700 }]}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDeleteAccount}
                disabled={deletingAccount}
                style={[
                  styles.sheetPrimaryBtn,
                  { flex: 1, backgroundColor: COLORS.rose600 },
                  deletingAccount && { opacity: 0.6 },
                ]}
              >
                {deletingAccount ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetPrimaryBtnText}>Hapus Permanen</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <GithubLoginModal
        visible={githubPopupVisible}
        clientId={githubCfg.clientId}
        redirectUri={githubCfg.redirectUri}
        onCancel={() => {
          setGithubPopupVisible(false);
          showToast('Penautan akun GitHub dibatalkan.', 'info');
        }}
        onError={(err) => {
          setGithubPopupVisible(false);
          showToast(
            err.message,
            err instanceof GithubSignInCancelledError ? 'info' : 'error'
          );
        }}
        onSuccess={(res) => {
          setGithubPopupVisible(false);
          void handleBindSocial('github', {
            idToken: res.idToken,
            oauthAccessToken: res.oauthAccessToken,
          });
        }}
      />

      <MicrosoftLoginModal
        visible={microsoftPopupVisible}
        clientId={microsoftCfg.clientId}
        tenantId={microsoftCfg.tenantId}
        onCancel={() => {
          setMicrosoftPopupVisible(false);
          showToast('Penautan akun Microsoft dibatalkan.', 'info');
        }}
        onError={(err) => {
          setMicrosoftPopupVisible(false);
          showToast(
            err.message,
            err instanceof MicrosoftSignInCancelledError ? 'info' : 'error'
          );
        }}
        onSuccess={(res) => {
          setMicrosoftPopupVisible(false);
          void handleBindSocial('microsoft', {
            idToken: res.idToken,
            oauthAccessToken: res.oauthAccessToken,
          });
        }}
      />

      <FeedbackModal
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        pageContext="mobile_account"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7FAF8' },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  redDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.rose500,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  guestCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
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
  guestSub: { fontSize: 13, color: COLORS.slate500, textAlign: 'center', lineHeight: 19 },
  guestLoginBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 99,
    ...SHADOWS.xs,
  },
  guestLoginBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  staffLinkText: { fontSize: 12, fontWeight: '700', color: COLORS.forest },

  heroBanner: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 44,
    position: 'relative',
    overflow: 'hidden',
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 3.5,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarInitial: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  cameraBtn: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.forest,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: { fontSize: 19, fontWeight: '900', color: '#FFFFFF' },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFD23F',
    paddingHorizontal: 10,
    paddingVertical: 2.5,
    borderRadius: 99,
  },
  rolePillText: { fontSize: 10.5, fontWeight: '800', color: COLORS.slate950 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  contactText: { fontSize: 11, fontWeight: '600', color: '#ECFDF5', flexShrink: 1 },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 4 },
  verifiedText: { fontSize: 10.5, fontWeight: '700', color: '#D1FAE5' },
  memberNoText: { fontSize: 10.5, color: 'rgba(209,250,229,0.92)' },

  contentWrap: { paddingHorizontal: 14, gap: 12 },
  statsCard: {
    marginTop: -24,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    paddingVertical: 12,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOWS.md,
  },
  statCol: { flex: 1, alignItems: 'center', gap: 3 },
  statDiv: { width: 1, height: 34, backgroundColor: COLORS.slate100 },
  statLabel: { fontSize: 9, fontWeight: '500', color: COLORS.slate500 },
  statNum: { fontSize: 13, fontWeight: '900', color: COLORS.slate900 },
  goldStarBox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFF4C4',
    borderWidth: 1,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },

  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    overflow: 'hidden',
    ...SHADOWS.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuRowBorder: { borderTopWidth: 1, borderTopColor: COLORS.slate100 },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.slate900 },
  menuSubtitle: { fontSize: 10, color: COLORS.slate500, marginTop: 1 },
  menuBadge: {
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 99,
    backgroundColor: '#E6F5EE',
  },
  menuBadgeText: { fontSize: 9.5, fontWeight: '800', color: COLORS.forest },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: '#FFF3F3',
    borderWidth: 1,
    borderColor: 'rgba(254,205,211,0.9)',
  },
  logoutText: { fontSize: 13, fontWeight: '800', color: COLORS.rose600 },

  // Sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.48)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 14,
    ...SHADOWS.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate900 },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: { fontSize: 12, fontWeight: '700', color: COLORS.slate700, marginBottom: 6 },
  sheetInput: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 13.5,
    color: COLORS.slate900,
  },
  sheetPrimaryBtn: {
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 99,
    alignItems: 'center',
  },
  sheetPrimaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secBox: {
    backgroundColor: COLORS.slate50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  secKey: { fontSize: 12, color: COLORS.slate600, fontWeight: '600' },
  secVal: { fontSize: 12, color: COLORS.slate900, fontWeight: '800' },
  secValGreen: { fontSize: 12, color: COLORS.green, fontWeight: '800' },
  secNote: { fontSize: 12, color: COLORS.slate600, lineHeight: 18 },
  privacyBanner: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FFF9E8',
    borderWidth: 1,
    borderColor: '#F5E3AC',
  },
  privacyText: { flex: 1, fontSize: 12, color: COLORS.slate800, lineHeight: 17 },
  pointsHero: {
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pointsStarBig: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF4C4',
    borderWidth: 2,
    borderColor: '#FFD23F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteAccountBtn: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteAccountText: { fontSize: 13, fontWeight: '800', color: COLORS.rose600 },
  dangerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  dangerModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 12,
    ...SHADOWS.lg,
  },
});
