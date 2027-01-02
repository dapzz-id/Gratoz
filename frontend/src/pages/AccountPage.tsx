import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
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
  Loader2,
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
  Ticket,
  Trash2,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FeedbackModal } from '../components/FeedbackModal';
import { MapLocationPickerModal } from '../components/MapLocationPickerModal';
import { useUserGuide } from '../components/UserGuideModal';
import type { WalletSummaryResponse } from '../types/gratoz';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import {
  mapFirebaseAuthError,
  signInWithFacebookAndGetFirebaseToken,
  signInWithGithubAndGetFirebaseToken,
  signInWithGoogleAndGetFirebaseToken,
  signInWithMicrosoftAndGetFirebaseToken,
  useWebMicrosoftEnabled,
} from '../lib/firebase';
import { reverseGeocodeDetailed } from '../utils/geo';
import { prepareSafeImageUpload } from '../utils/mediaUpload';

interface ActiveSessionItem {
  session_id: string;
  device_name: string;
  client_platform: string;
  ip_address: string | null;
  last_used_at: string | null;
  expires_at: string | null;
  is_current: boolean;
}

type AccountPanelKey = 'profile' | 'security' | 'verification' | 'points' | 'location';

function getRolePillLabel(role?: string): string {
  switch (role) {
    case 'superadmin':
      return 'Super Admin GRATOZ';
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

export function AccountPage() {
  const {
    user,
    logout,
    refreshUser,
    linkSocialAccount,
    setPinnedLocation,
    unreadNotifications,
    isMobileView,
    mobilePreviewMode,
  } = useAuth();
  const { openGuide } = useUserGuide();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const navigate = useNavigate();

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
  const [bindingProvider, setBindingProvider] = useState<'google' | 'facebook' | 'microsoft' | 'github' | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const microsoftEnabled = useWebMicrosoftEnabled();

  const [stats, setStats] = useState({
    activeVouchers: 0,
    totalClaims: 0,
    usedVouchers: 0,
    favoritesCount: 0,
  });

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<AccountPanelKey | null>(null);
  const [desktopModal, setDesktopModal] = useState<AccountPanelKey | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [walletMeta, setWalletMeta] = useState<{ balance: number; pendingCount: number; topupsCount: number }>({
    balance: Number(user?.wallet_balance ?? 0),
    pendingCount: 0,
    topupsCount: 0,
  });
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city || 'Bekasi');
    setAddress(user.address || '');
    setProfileLat(typeof user.latitude === 'number' ? user.latitude : null);
    setProfileLng(typeof user.longitude === 'number' ? user.longitude : null);

    let active = true;
    Promise.all([
      apiRequest<{ counts?: { active: number; used?: number; history?: number } }>('/vouchers?tab=active'),
      apiRequest<{ favorites: unknown[] }>('/favorites'),
      apiRequest<WalletSummaryResponse>('/wallet').catch(() => null),
    ])
      .then(([vRes, fRes, wRes]) => {
        if (!active) return;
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
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!desktopModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesktopModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [desktopModal]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const safeFile = await prepareSafeImageUpload(file, {
        maxDimension: 1024,
        maxBytes: 4 * 1024 * 1024,
        quality: 0.88,
      });
      const formData = new FormData();
      formData.append('avatar', safeFile);
      const res = await apiRequest<{ message: string }>('/auth/avatar', {
        method: 'POST',
        body: formData,
      });
      await refreshUser();
      showToast(res.message || 'Foto profil diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await apiRequest<{ sessions: ActiveSessionItem[] }>('/auth/sessions');
      setSessions(Array.isArray(res.sessions) ? res.sessions : []);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    if (desktopModal === 'security' || mobileSheet === 'security') {
      void loadSessions();
    }
  }, [desktopModal, mobileSheet]);

  const handleUseCurrentLocation = async () => {
    setLocatingProfileGps(true);
    try {
      let lat: number;
      let lng: number;
      if (Capacitor.isNativePlatform()) {
        let perms = await Geolocation.checkPermissions();
        if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
          perms = await Geolocation.requestPermissions();
        }
        if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
          showToast('Izin lokasi belum diaktifkan di perangkat.', 'warning');
          return;
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        if (!navigator.geolocation) {
          showToast('Browser tidak mendukung akses lokasi GPS.', 'error');
          return;
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }
      const fixedLat = Number(lat.toFixed(6));
      const fixedLng = Number(lng.toFixed(6));
      setProfileLat(fixedLat);
      setProfileLng(fixedLng);
      const info = await reverseGeocodeDetailed(fixedLat, fixedLng);
      const resolvedLabel = info
        ? [info.shortLabel, info.subtitle].filter(Boolean).join(', ')
        : `Titik GPS (${fixedLat.toFixed(4)}, ${fixedLng.toFixed(4)})`;
      setAddress(resolvedLabel);
      if (info?.shortLabel && !city.trim()) {
        setCity(info.shortLabel);
      }
      showToast('Lokasi terkini diterapkan. Klik Simpan untuk menyimpan ke profil.', 'success');
    } catch {
      showToast('Gagal mengambil lokasi GPS terkini. Pastikan izin lokasi aktif atau pilih titik di peta.', 'warning');
    } finally {
      setLocatingProfileGps(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanCity = city.trim() || 'Bekasi';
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
        setPinnedLocation(profileLat, profileLng, cleanAddress || cleanCity);
      }
      showToast('Profil dan alamat berhasil diperbarui.', 'success');
      if (isMobileView) {
        setMobileSheet(null);
      } else {
        setDesktopModal(null);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: 'Keluar dari Akun?',
      description: 'Anda harus masuk kembali untuk mengakses voucher, saldo, dan riwayat pembayaran Anda.',
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      tone: 'danger',
      icon: 'logout',
    });
    if (!ok) return;
    await logout();
    showToast('Anda telah keluar.', 'info');
    navigate('/');
  };

  const handleExportPersonalData = async () => {
    setExportingData(true);
    try {
      const data = await apiRequest<Record<string, unknown>>('/auth/export-data');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gratoz-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Salinan data pribadi Anda (UU PDP) berhasil diunduh.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunduh salinan data pribadi.', 'error');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== 'HAPUS') {
      showToast('Ketik HAPUS untuk mengonfirmasi penghapusan akun.', 'warning');
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/me', {
        method: 'DELETE',
        body: JSON.stringify({
          confirmation: deleteConfirmText.trim().toUpperCase(),
          password: deletePassword || undefined,
        }),
      });
      setDeleteOpen(false);
      setDeleteConfirmText('');
      setDeletePassword('');
      await logout();
      showToast(res.message || 'Akun berhasil dihapus secara permanen.', 'success');
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus akun.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const openPanel = (key: AccountPanelKey) => {
    if (isMobileView) {
      setMobileSheet(key);
    } else {
      setDesktopModal(key);
    }
  };

  const mobileHeader = isMobileView && (
    <header className="sticky top-0 z-30 bg-white px-4 h-13 flex items-center justify-between gap-2 border-b border-slate-100 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link to="/" className="inline-flex flex-col items-center leading-none shrink-0">
          <span className="font-black text-[21px] tracking-tight text-[#044B2F]">GRATOZ</span>
          <svg width="72" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
            <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
          </svg>
        </Link>
        <h1 className="text-[14.5px] font-extrabold text-slate-900 truncate">Akun Saya</h1>
      </div>

      {user && (
        <div className="flex items-center gap-1 shrink-0">
          <Link
            to="/notifications"
            aria-label="Notifikasi"
            className="relative w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F]"
          >
            <Bell className="w-[19px] h-[19px] stroke-[2]" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </Link>
          <button
            type="button"
            onClick={() => openPanel('security')}
            aria-label="Pengaturan & keamanan akun"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer"
          >
            <Settings className="w-[19px] h-[19px] stroke-[2]" />
          </button>
        </div>
      )}
    </header>
  );

  if (!user) {
    return (
      <div className="flex-1 flex flex-col bg-[#F7FAF8]">
        {mobileHeader}
        <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto shadow-2xs">
            <UserIcon className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Akun GRATOZ</h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            Masuk dengan akun member, mitra usaha (GRATOZ Business), atau admin untuk mengelola profil Anda.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full">
            <Link
              to="/"
              className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold"
            >
              Lanjut Jelajah
            </Link>
            <Link
              to="/login"
              className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm"
            >
              Masuk / Daftar
            </Link>
          </div>
        </div>
      </div>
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

  const PANEL_TITLES: Record<AccountPanelKey, string> = {
    profile: 'Profil Saya',
    security: 'Keamanan Akun',
    verification: 'Data Verifikasi (Opsional)',
    points: 'Poin Gratoz',
    location: 'Alamat & Lokasi',
  };

  const handleBindSocial = async (provider: 'google' | 'facebook' | 'microsoft' | 'github') => {
    const label =
      provider === 'facebook'
        ? 'Facebook'
        : provider === 'microsoft'
        ? 'Microsoft'
        : provider === 'github'
        ? 'GitHub'
        : 'Google';
    setBindingProvider(provider);
    try {
      const socialRes =
        provider === 'facebook'
          ? await signInWithFacebookAndGetFirebaseToken()
          : provider === 'microsoft'
          ? await signInWithMicrosoftAndGetFirebaseToken()
          : provider === 'github'
          ? await signInWithGithubAndGetFirebaseToken()
          : await signInWithGoogleAndGetFirebaseToken();
      await linkSocialAccount({
        provider,
        idToken: socialRes.idToken,
        oauthAccessToken: socialRes.oauthAccessToken,
      });
      showToast(`Akun ${label} berhasil ditautkan ke profil GRATOZ Anda.`, 'success');
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, label);
      showToast(mapped.message, mapped.type);
    } finally {
      setBindingProvider(null);
    }
  };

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

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.has_password && !currentPassword.trim()) {
      showToast('Masukkan kata sandi saat ini.', 'warning');
      return;
    }
    if (newPassword.length < 8) {
      showToast('Kata sandi baru minimal 8 karakter.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi kata sandi baru tidak cocok.', 'warning');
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
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const renderLocationFields = () => (
    <>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">Kota Utama</label>
        <div className="relative">
          <MapPin className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Mis. Bekasi, Jakarta, Bandung"
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Alamat / Titik Lokasi Tersimpan
        </label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Nama jalan, area, atau patokan alamat Anda"
          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
        />
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button
            type="button"
            disabled={locatingProfileGps}
            onClick={() => void handleUseCurrentLocation()}
            className="gratoz-press py-2 px-2.5 rounded-xl border border-[#0B7A4B]/35 bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {locatingProfileGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            <span>Lokasi Terkini</span>
          </button>
          <button
            type="button"
            onClick={() => setMapPickerOpen(true)}
            className="gratoz-press py-2 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#0B7A4B]" />
            <span>Pilih Titik Map</span>
          </button>
        </div>
        {profileLat !== null && profileLng !== null && (
          <p className="text-[11px] text-[#0B7A4B] font-bold mt-1.5">
            Titik peta tersimpan: {profileLat.toFixed(5)}, {profileLng.toFixed(5)}
          </p>
        )}
        <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">
          Alamat &amp; titik peta ini yang dipakai aplikasi untuk mencari penawaran terdekat (tidak melacak lokasi live terus-menerus).
        </p>
      </div>
    </>
  );

  const renderPanelContent = (panel: AccountPanelKey) => {
    if (panel === 'profile') {
      return (
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100">
            <div className="w-12 h-12 rounded-full bg-[#0B7A4B] text-white font-extrabold text-lg flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-white shadow-sm">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-xs text-slate-900 truncate">{user.name}</p>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {uploadingAvatar ? 'Mengunggah...' : 'Ubah Foto Profil'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Tampilan</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>

          {renderLocationFields()}

          <button
            type="submit"
            disabled={saving}
            className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold shadow-sm cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Profil & Lokasi'}
          </button>
        </form>
      );
    }

    if (panel === 'location') {
      return (
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Atur alamat utama dan titik peta Anda agar rekomendasi penawaran FOOD &amp; FUN menyesuaikan area pilihan tanpa menyalakan pelacakan GPS terus-menerus.
          </p>
          {renderLocationFields()}
          <button
            type="submit"
            disabled={saving}
            className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold shadow-sm cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Lokasi Utama'}
          </button>
        </form>
      );
    }

    if (panel === 'security') {
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">Status Verifikasi</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                  user.is_verified ? 'bg-[#0B7A4B] text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {user.is_verified ? 'Terverifikasi' : 'Belum Verifikasi'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">Status Akun</span>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[#044B2F] font-extrabold uppercase text-[10px]">
                {user.account_status || 'active'}
              </span>
            </div>
            {user.email && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">Email</span>
                <span className="font-bold text-slate-900 truncate max-w-[190px]">{user.email}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">Verifikasi Email</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                  (user.email_verified ?? (Boolean(user.email) && user.is_verified))
                    ? 'bg-emerald-100 text-[#044B2F]'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {user.email
                  ? (user.email_verified ?? user.is_verified)
                    ? 'Terverifikasi'
                    : 'Belum Terverifikasi'
                  : 'Belum diisi'}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div>
              <p className="font-extrabold text-slate-900">Tautkan Akun Sosial</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {microsoftEnabled
                  ? 'Hubungkan Google, Facebook, GitHub, dan/atau Microsoft untuk masuk lebih cepat. Akun yang sudah tertaut bersifat permanen.'
                  : 'Hubungkan Google, Facebook, dan/atau GitHub untuk masuk lebih cepat. Akun yang sudah tertaut bersifat permanen.'}
              </p>
            </div>
            {[
              {
                key: 'google' as const,
                label: 'Google',
                linked: Boolean(user.google_linked),
                detail: user.google_email || 'Masuk sekali ketuk via Google',
              },
              {
                key: 'facebook' as const,
                label: 'Facebook',
                linked: Boolean(user.facebook_linked),
                detail: user.facebook_email || 'Masuk & sinkronisasi foto profil Facebook',
              },
              {
                key: 'github' as const,
                label: 'GitHub',
                linked: Boolean(user.github_linked),
                detail: user.github_email || 'Masuk cepat via akun GitHub',
              },
              ...(microsoftEnabled || user.microsoft_linked
                ? [
                    {
                      key: 'microsoft' as const,
                      label: 'Microsoft',
                      linked: Boolean(user.microsoft_linked),
                      detail: user.microsoft_email || 'Masuk cepat via akun Microsoft / Outlook',
                    },
                  ]
                : []),
            ].map((item) => {
              const busy = bindingProvider === item.key;
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-900">{item.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          item.linked
                            ? 'bg-emerald-100 text-[#0B7A4B]'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {item.linked ? 'Terhubung' : 'Belum Tertaut'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 truncate mt-0.5">{item.detail}</p>
                  </div>
                  {item.linked ? (
                    <span className="shrink-0 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Terkunci</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={bindingProvider !== null}
                      onClick={() => void handleBindSocial(item.key)}
                      className="gratoz-press shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer disabled:opacity-60 bg-[#0B7A4B] text-white hover:bg-[#065F3B]"
                    >
                      {busy ? 'Memproses...' : 'Tautkan'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-extrabold text-slate-900">Kelola Sesi Perangkat Aktif</p>
                <p className="text-[10.5px] text-slate-500 mt-0.5">
                  Pantau perangkat yang sedang login menggunakan akun GRATOZ Anda.
                </p>
              </div>
              {sessions.length > 1 && (
                <button
                  type="button"
                  disabled={revokingSessionId !== null}
                  onClick={() => void handleLogoutOtherSessions()}
                  className="shrink-0 px-2.5 py-1 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-[10px] font-extrabold cursor-pointer"
                >
                  {revokingSessionId === 'all' ? 'Memproses...' : 'Putus Sesi Lain'}
                </button>
              )}
            </div>
            {loadingSessions ? (
              <div className="py-3 flex items-center justify-center text-slate-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0B7A4B]" />
                <span>Memuat sesi perangkat...</span>
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-[11px] text-slate-500 py-1">Tidak ada data sesi aktif tambahan.</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div
                    key={s.session_id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 text-[#044B2F] flex items-center justify-center shrink-0">
                        {s.client_platform === 'android' || s.client_platform === 'ios' ? (
                          <Smartphone className="w-4 h-4" />
                        ) : (
                          <Laptop className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 truncate">{s.device_name}</span>
                          {s.is_current && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#044B2F] text-[9.5px] font-extrabold">
                              Perangkat Ini
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 truncate">
                          {s.client_platform.toUpperCase()} {s.ip_address ? `• ${s.ip_address}` : ''}
                        </p>
                      </div>
                    </div>
                    {!s.is_current && (
                      <button
                        type="button"
                        disabled={revokingSessionId !== null}
                        onClick={() => void handleRevokeSession(s.session_id)}
                        className="shrink-0 px-2.5 py-1 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-[10.5px] font-extrabold cursor-pointer"
                      >
                        {revokingSessionId === s.session_id ? '...' : 'Putus'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSavePassword} className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#044B2F]" />
              <p className="font-extrabold text-slate-900">
                {user.has_password ? 'Ubah Kata Sandi' : 'Buat Kata Sandi Akun'}
              </p>
            </div>
            {user.has_password && (
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Kata sandi saat ini"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
              />
            )}
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi baru (min. 8 karakter)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <button
              type="submit"
              disabled={savingPassword}
              className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {savingPassword
                ? 'Menyimpan...'
                : user.has_password
                ? 'Simpan Kata Sandi Baru'
                : 'Aktifkan Kata Sandi'}
            </button>
          </form>
        </div>
      );
    }

    if (panel === 'verification') {
      const isEmailVerified = Boolean(user.email && (user.email_verified ?? user.is_verified));
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
            <p className="text-slate-800 leading-snug">
              <strong>Tanpa KTP (Privacy by Design):</strong> GRATOZ hanya meminta data minimal — nama tampilan, email aktif terverifikasi, dan kota utama.
            </p>
          </div>
          <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Nama Tampilan</span>
              <span className="font-bold text-[#0B7A4B]">{user.name ? 'Lengkap' : 'Belum diisi'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600">Email</span>
              <span className={`font-bold ${isEmailVerified ? 'text-[#0B7A4B]' : 'text-amber-700'}`}>
                {user.email ? (isEmailVerified ? 'Terverifikasi' : 'Belum Terverifikasi') : 'Belum diisi'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Kota Utama</span>
              <span className="font-bold text-[#0B7A4B]">{user.city || 'Belum diisi'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Persetujuan UU PDP</span>
              <span className="font-bold text-[#0B7A4B]">
                {user.privacy_consent_at
                  ? `Tercatat (${user.privacy_consent_version || '2026-12-v1'})`
                  : 'Aktif'}
              </span>
            </div>
          </div>
          {user.email && !isEmailVerified && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await apiRequest<{ message: string }>('/auth/email/resend-verification', {
                    method: 'POST',
                  });
                  showToast(res.message, 'success');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Gagal mengirim link verifikasi.', 'error');
                }
              }}
              className="gratoz-press w-full py-2.5 rounded-full border border-[#0B7A4B] text-[#044B2F] hover:bg-emerald-50 font-extrabold cursor-pointer"
            >
              Kirim Ulang Link Verifikasi Email
            </button>
          )}
          <button
            type="button"
            onClick={() => openPanel('profile')}
            className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
          >
            Perbarui Profil
          </button>
        </div>
      );
    }

    if (panel === 'points') {
      return (
        <div className="space-y-3 text-xs">
          <div
            className="rounded-2xl p-4 text-white flex items-center justify-between"
            style={{ background: 'linear-gradient(125deg, #045A38 0%, #0B7A4B 100%)' }}
          >
            <div>
              <p className="text-emerald-100 text-[11px] font-semibold">Total Poin Gratoz</p>
              <p className="text-2xl font-extrabold tracking-tight">{gratozPoints} Poin</p>
            </div>
            <span className="w-12 h-12 rounded-full bg-[#FFF4C4] border-2 border-[#FFD23F] flex items-center justify-center shadow-md">
              <Star className="w-6 h-6 fill-[#F5B700] text-[#F5B700]" />
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Voucher berhasil ditukarkan</span>
              <span className="font-extrabold text-slate-900">{stats.usedVouchers} Kali</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Perolehan per penukaran</span>
              <span className="font-extrabold text-[#0B7A4B]">+50 Poin</span>
            </div>
          </div>
          <p className="text-slate-500 leading-relaxed">
            Setiap voucher yang berhasil diverifikasi petugas mitra otomatis menambahkan 50 Poin Gratoz ke akun Anda.
          </p>
        </div>
      );
    }

    return null;
  };

  const MenuRowButton = ({
    icon: Icon,
    title,
    subtitle,
    onClick,
    badge,
  }: {
    icon: typeof UserIcon;
    title: string;
    subtitle: string;
    onClick: () => void;
    badge?: string;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-3.5 py-3 flex items-center gap-3 text-left hover:bg-emerald-50/40 transition cursor-pointer"
    >
      <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#044B2F] flex items-center justify-center shrink-0">
        <Icon className="w-[18px] h-[18px] stroke-[2]" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[12.5px] font-extrabold text-slate-900 leading-tight truncate">
          {title}
        </span>
        <span className="block text-[10px] text-slate-500 mt-0.5 truncate">
          {subtitle}
        </span>
      </span>
      {badge && (
        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F5EE] text-[#044B2F] text-[9.5px] font-extrabold whitespace-nowrap shrink-0">
          {badge}
        </span>
      )}
      <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
    </button>
  );

  const MenuRowLink = ({
    icon: Icon,
    title,
    subtitle,
    to,
  }: {
    icon: typeof UserIcon;
    title: string;
    subtitle: string;
    to: string;
  }) => (
    <Link
      to={to}
      className="w-full px-3.5 py-3 flex items-center gap-3 hover:bg-emerald-50/40 transition"
    >
      <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#044B2F] flex items-center justify-center shrink-0">
        <Icon className="w-[18px] h-[18px] stroke-[2]" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[12.5px] font-extrabold text-slate-900 leading-tight truncate">
          {title}
        </span>
        <span className="block text-[10px] text-slate-500 mt-0.5 truncate">
          {subtitle}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
    </Link>
  );

  const groupedMenusEl = (
    <div className="space-y-3">
      {/* Group 1: Profil & Keamanan */}
      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)]">
        <MenuRowButton
          icon={UserIcon}
          title="Profil Saya"
          subtitle="Ubah data profil, nama, dan foto"
          onClick={() => openPanel('profile')}
        />
        <MenuRowButton
          icon={ShieldCheck}
          title="Keamanan Akun"
          subtitle="Kata sandi, verifikasi email, dan keamanan login"
          onClick={() => openPanel('security')}
        />
        <MenuRowButton
          icon={CreditCard}
          title="Data Verifikasi (Opsional)"
          subtitle="Lengkapi data untuk akses promo khusus"
          badge={isProfileComplete ? 'Lengkap' : 'Belum Lengkap'}
          onClick={() => openPanel('verification')}
        />
      </div>

      {/* Group 2: Aktivitas Member */}
      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)]">
        <MenuRowLink
          icon={Ticket}
          title="Riwayat Voucher"
          subtitle="Lihat riwayat klaim dan penggunaan voucher"
          to="/vouchers"
        />
        <MenuRowLink
          icon={Heart}
          title="Favorit Saya"
          subtitle="Kelola penawaran yang disimpan"
          to="/favorites"
        />
        <MenuRowButton
          icon={Wallet}
          title="Saldo Gratoz & Top-up"
          subtitle={`Rp ${Number(walletMeta.balance || user?.wallet_balance || 0).toLocaleString('id-ID')} • Min. Rp 2.000 via FluxPay`}
          badge={walletMeta.pendingCount > 0 ? `${walletMeta.pendingCount} Pending` : undefined}
          onClick={() => navigate(`/wallet?tab=${walletMeta.pendingCount > 0 ? 'pending' : 'topup'}`)}
        />
        <MenuRowButton
          icon={FileText}
          title="Riwayat Pembayaran & Struk"
          subtitle={
            walletMeta.topupsCount > 0
              ? `${walletMeta.topupsCount} transaksi top-up • Lanjut bayar & cetak PDF`
              : 'Lihat tagihan pending & cetak struk pembayaran'
          }
          onClick={() => navigate('/wallet?tab=history')}
        />
        <MenuRowButton
          icon={Coins}
          title="Poin Gratoz"
          subtitle="Lihat perolehan dan penggunaan poin"
          onClick={() => openPanel('points')}
        />
      </div>

      {/* Group 3: Pengaturan & Bantuan */}
      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)]">
        <MenuRowLink
          icon={Bell}
          title="Notifikasi"
          subtitle="Atur informasi dan promo yang ingin diterima"
          to="/notifications"
        />
        <MenuRowButton
          icon={MapPin}
          title="Alamat & Lokasi"
          subtitle="Atur lokasi utama untuk rekomendasi penawaran"
          onClick={() => openPanel('location')}
        />
        <MenuRowLink
          icon={HelpCircle}
          title="Pusat Bantuan"
          subtitle="Panduan, pertanyaan umum, dan hubungi kami"
          to="/help"
        />
        <MenuRowButton
          icon={BookOpen}
          title="Panduan Pengguna (Pop-up & PDF)"
          subtitle={`Panduan lengkap khusus ${getRolePillLabel(user.role)}`}
          onClick={() => openGuide(user.role)}
        />
        <MenuRowButton
          icon={MessageSquareHeart}
          title="Masukan & Saran"
          subtitle="Kirim saran fitur atau masukan ke tim Admin GRATOZ"
          onClick={() => setFeedbackOpen(true)}
        />
        <MenuRowLink
          icon={Info}
          title="Tentang GRATOZ"
          subtitle="Informasi aplikasi dan ekosistem layanan"
          to="/help?topic=about"
        />
        <MenuRowLink
          icon={FileText}
          title="Syarat & Ketentuan"
          subtitle="Ketentuan penggunaan layanan (ID / EN)"
          to="/terms"
        />
        <MenuRowLink
          icon={ShieldCheck}
          title="Kebijakan Privasi & UU PDP"
          subtitle="Perlindungan data pribadi & izin aplikasi (ID / EN)"
          to="/privacy"
        />
        <MenuRowButton
          icon={Download}
          title={exportingData ? 'Menyiapkan Data Pribadi...' : 'Unduh Salinan Data Pribadi'}
          subtitle="Hak akses & portabilitas data sesuai UU PDP (JSON)"
          onClick={handleExportPersonalData}
        />
      </div>

      {/* Conditional Portal Access (only shown for Mitra / Marketing / Management / Admin) */}
      {hasPortalAccess && (
        <div className="bg-white rounded-2xl border border-emerald-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
          {(user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin' || user.role === 'superadmin') && (
            <MenuRowLink
              icon={Building2}
              title="Portal GRATOZ Business"
              subtitle="Kelola penawaran, kuota, cabang & validasi kasir"
              to="/business"
            />
          )}
          {(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin') && (
            <MenuRowLink
              icon={Megaphone}
              title="Portal Marketing & Partnership"
              subtitle="Akuisisi mitra, kampanye & promo"
              to="/marketing"
            />
          )}
          {(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin') && (
            <MenuRowLink
              icon={BarChart3}
              title="Portal Executive Management"
              subtitle="Ringkasan performa & pertumbuhan"
              to="/management"
            />
          )}
          {(user.role === 'admin' || user.role === 'superadmin') && (
            <MenuRowLink
              icon={Shield}
              title={user.role === 'superadmin' ? 'Super Admin GRATOZ' : 'Admin Operasional GRATOZ'}
              subtitle="Moderasi user, feature flags, grafik & log"
              to="/admin"
            />
          )}
        </div>
      )}

      {/* Logout Button */}
      <button
        type="button"
        onClick={handleLogout}
        className="gratoz-press w-full py-3 px-4 rounded-2xl bg-[#FFF3F3] hover:bg-rose-100/80 border border-rose-200/80 text-rose-600 text-[13px] font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
      >
        <LogOut className="w-4 h-4 stroke-[2.3]" />
        <span>Keluar dari Akun</span>
      </button>

      {/* Delete Account Button (Google Play & App Store Compliance) */}
      {(user.role === 'member' || user.role === 'partner_staff' || user.role === 'partner_owner') && (
        <button
          type="button"
          onClick={() => {
            setDeleteConfirmText('');
            setDeletePassword('');
            setDeleteOpen(true);
          }}
          className="w-full py-2.5 px-4 rounded-2xl text-slate-500 hover:text-rose-600 hover:bg-rose-50/70 text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Hapus Akun Permanen</span>
        </button>
      )}
    </div>
  );

  const DesktopMenuButton = ({
    icon: Icon,
    title,
    subtitle,
    onClick,
    badge,
    badgeTone = 'mint',
    className = '',
  }: {
    icon: typeof UserIcon;
    title: string;
    subtitle: string;
    onClick: () => void;
    badge?: string;
    badgeTone?: 'mint' | 'rose';
    className?: string;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-6 py-[18px] flex items-center gap-4 text-left hover:bg-emerald-50/45 transition cursor-pointer ${className}`}
    >
      <Icon className="w-[27px] h-[27px] text-[#0A6A42] stroke-[1.9] shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2">
          <span className="text-[15.5px] font-extrabold text-[#063A24] leading-snug truncate">
            {title}
          </span>
        </span>
        <span className="block text-[12px] text-slate-600 mt-0.5 leading-snug truncate">
          {subtitle}
        </span>
      </span>
      {badge && (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 ${
            badgeTone === 'rose'
              ? 'bg-rose-50 text-rose-600 border border-rose-200/70'
              : 'bg-[#E6F5EE] text-[#044B2F]'
          }`}
        >
          {badge}
        </span>
      )}
      <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.2] shrink-0" />
    </button>
  );

  const DesktopMenuLink = ({
    icon: Icon,
    title,
    subtitle,
    to,
    badge,
    badgeTone = 'mint',
    className = '',
  }: {
    icon: typeof UserIcon;
    title: string;
    subtitle: string;
    to: string;
    badge?: string;
    badgeTone?: 'mint' | 'rose';
    className?: string;
  }) => (
    <Link
      to={to}
      className={`w-full px-6 py-[18px] flex items-center gap-4 hover:bg-emerald-50/45 transition ${className}`}
    >
      <Icon className="w-[27px] h-[27px] text-[#0A6A42] stroke-[1.9] shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block text-[15.5px] font-extrabold text-[#063A24] leading-snug truncate">
          {title}
        </span>
        <span className="block text-[12px] text-slate-600 mt-0.5 leading-snug truncate">
          {subtitle}
        </span>
      </span>
      {badge && (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 ${
            badgeTone === 'rose'
              ? 'bg-rose-50 text-rose-600 border border-rose-200/70'
              : 'bg-[#E6F5EE] text-[#044B2F]'
          }`}
        >
          {badge}
        </span>
      )}
      <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.2] shrink-0" />
    </Link>
  );

  const portalShortcuts = [
    ...(user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin' || user.role === 'superadmin'
      ? [{ to: '/business', icon: Building2, title: 'Portal GRATOZ Business', subtitle: 'Kelola penawaran, kuota, cabang & validasi kasir' }]
      : []),
    ...(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin'
      ? [{ to: '/marketing', icon: Megaphone, title: 'Portal Marketing & Partnership', subtitle: 'Akuisisi mitra, kampanye & promo' }]
      : []),
    ...(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin'
      ? [{ to: '/management', icon: BarChart3, title: 'Portal Executive Management', subtitle: 'Ringkasan performa & pertumbuhan' }]
      : []),
    ...(user.role === 'admin' || user.role === 'superadmin'
      ? [{ to: '/admin', icon: Shield, title: user.role === 'superadmin' ? 'Super Admin GRATOZ' : 'Admin Operasional GRATOZ', subtitle: 'Moderasi user, feature flags, grafik & log' }]
      : []),
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F7FAF8]">
      {/* Hidden Avatar File Input */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarUpload}
        className="hidden"
      />

      {mobileHeader}

      {isMobileView ? (
        <>
          {/* Mobile Emerald Wave Profile Hero Banner */}
          <section
            className="relative overflow-hidden text-white px-4 pt-5 pb-11"
            style={{
              background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
            }}
          >
            {/* Layered Emerald Wave Vector Background */}
            <svg
              viewBox="0 0 420 132"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="accWaveBright" x1="180" y1="0" x2="420" y2="132" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.48" />
                </linearGradient>
                <linearGradient id="accWaveDeep" x1="0" y1="132" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#023F27" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 90C90 112 190 66 290 92C350 108 388 64 420 42V132H0V90Z" fill="url(#accWaveBright)" />
              <path d="M180 132C250 102 330 62 420 22V132H180Z" fill="#22C55E" fillOpacity="0.24" />
              <path d="M0 0H140C92 26 58 68 0 118V0Z" fill="url(#accWaveDeep)" />
            </svg>

            <div className="relative z-10 max-w-4xl mx-auto flex items-center gap-4">
              {/* Avatar + Camera Button */}
              <div className="relative shrink-0">
                <div className="w-[76px] h-[76px] rounded-full bg-white/20 ring-4 ring-white/40 shadow-lg flex items-center justify-center font-extrabold text-2xl text-white overflow-hidden">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.charAt(0).toUpperCase()
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  title="Upload foto profil"
                  aria-label="Upload foto profil"
                  className="gratoz-press absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#044B2F] hover:bg-[#033A24] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer"
                >
                  <Camera className={`w-3.5 h-3.5 ${uploadingAvatar ? 'animate-pulse' : ''}`} />
                </button>
              </div>

              {/* User Details */}
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-[19px] font-extrabold leading-tight tracking-tight text-white truncate">
                  {user.name}
                </h2>
                <div>
                  <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[10.5px] font-extrabold shadow-2xs">
                    {roleLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-emerald-50/95 pt-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold truncate max-w-full">
                    <Mail className="w-3 h-3 text-emerald-200 shrink-0" />
                    <span className="truncate">{user.email || 'Akun Terhubung'}</span>
                  </span>
                  {user.is_verified && (
                    <span className="inline-flex items-center gap-1 text-emerald-100 font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 fill-[#4ADE80] text-[#044B2F]" />
                      Terverifikasi
                    </span>
                  )}
                </div>
                <p className="text-[10.5px] text-emerald-100/90 truncate">
                  {user.member_number ? `No. ${user.member_number} • ` : ''}Kota {user.city}
                </p>
              </div>
            </div>
          </section>

          {/* Mobile Main Content overlapping Hero Wave */}
          <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col px-3.5 pb-5 space-y-3">
            {/* Floating 4-Column Stats Card */}
            <div className="-mt-6 relative z-10 bg-white rounded-2xl border border-slate-200/80 shadow-md py-3 px-2 flex items-center">
              <div className="grid grid-cols-4 flex-1 divide-x divide-slate-100 text-center">
                <Link to="/vouchers" className="px-1 flex flex-col items-center gap-1 min-w-0">
                  <Ticket className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9px] text-slate-500 font-medium leading-tight truncate">
                    Voucher Aktif
                  </span>
                  <span className="text-[12.5px] font-extrabold text-slate-900">
                    {stats.activeVouchers}
                  </span>
                </Link>
                <Link to="/vouchers" className="px-1 flex flex-col items-center gap-1 min-w-0">
                  <Layers className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9px] text-slate-500 font-medium leading-tight truncate">
                    Total Klaim
                  </span>
                  <span className="text-[12.5px] font-extrabold text-slate-900">
                    {stats.totalClaims}
                  </span>
                </Link>
                <Link to="/favorites" className="px-1 flex flex-col items-center gap-1 min-w-0">
                  <Heart className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9px] text-slate-500 font-medium leading-tight truncate">
                    Favorit
                  </span>
                  <span className="text-[12.5px] font-extrabold text-slate-900">
                    {stats.favoritesCount}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => openPanel('points')}
                  className="px-1 flex flex-col items-center gap-1 min-w-0 cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-full bg-[#FFF4C4] border border-[#F5B700] flex items-center justify-center">
                    <Star className="w-3 h-3 fill-[#F5B700] text-[#F5B700]" />
                  </span>
                  <span className="text-[9px] text-slate-500 font-medium leading-tight truncate">
                    Poin Gratoz
                  </span>
                  <span className="text-[11px] font-extrabold text-[#044B2F] whitespace-nowrap">
                    {gratozPoints} Poin
                  </span>
                </button>
              </div>
              <Link to="/vouchers" aria-label="Lihat detail voucher" className="pl-1 text-slate-500 shrink-0">
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {groupedMenusEl}
          </div>
        </>
      ) : (
        <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col px-6 pt-4 pb-10 space-y-5">
          {/* Desktop Sub-Header Row */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Kembali"
                className="w-9 h-9 -ml-1.5 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
              </button>
              <h1 className="text-[19px] font-extrabold text-slate-900 truncate">Akun Saya</h1>
            </div>

            <button
              type="button"
              onClick={() => openPanel('security')}
              aria-label="Pengaturan & keamanan akun"
              title="Pengaturan & keamanan akun"
              className="w-10 h-10 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] transition cursor-pointer shrink-0"
            >
              <Settings className="w-6 h-6 stroke-[2]" />
            </button>
          </div>

          {/* Desktop Rounded Emerald Wave Profile Hero Banner */}
          <section
            className="gratoz-pop relative overflow-hidden rounded-[28px] text-white px-9 py-6 min-h-[184px] flex items-center justify-between gap-8 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.5)]"
            style={{
              background:
                'linear-gradient(115deg, #035A38 0%, #097A4B 46%, #119E5F 78%, #1CBC70 100%)',
            }}
          >
            {/* Layered Emerald & Bright Lime Wave SVG Background */}
            <svg
              viewBox="0 0 1200 220"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="accDeskWaveLight" x1="560" y1="220" x2="1200" y2="20" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#22C55E" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.52" />
                </linearGradient>
                <linearGradient id="accDeskWaveDeep" x1="0" y1="0" x2="480" y2="220" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#023F27" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 0H420C310 56 170 96 0 165V0Z"
                fill="url(#accDeskWaveDeep)"
              />
              <path
                d="M520 220C680 156 850 184 1030 98C1104 62 1156 28 1200 0V220H520Z"
                fill="url(#accDeskWaveLight)"
              />
              <path
                d="M720 220C840 168 990 132 1200 62V220H720Z"
                fill="#4ADE80"
                fillOpacity="0.32"
              />
              <path
                d="M0 198C190 160 360 220 580 176C720 148 800 196 930 166V220H0V198Z"
                fill="#10B981"
                fillOpacity="0.18"
              />
            </svg>

            {/* Left Profile Cluster */}
            <div className="relative z-10 flex items-center gap-7 min-w-0 flex-1">
              {/* Avatar + Camera Button */}
              <div className="relative shrink-0">
                <div className="w-[122px] h-[122px] rounded-full bg-white/20 ring-[5px] ring-white shadow-[0_10px_28px_rgba(2,47,30,0.35)] flex items-center justify-center font-black text-4xl text-white overflow-hidden">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.charAt(0).toUpperCase()
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  title="Upload foto profil"
                  aria-label="Upload foto profil"
                  className="gratoz-press absolute bottom-0.5 right-0.5 w-9 h-9 rounded-full bg-[#044B2F] hover:bg-[#033A24] text-white border-[3px] border-white shadow-md flex items-center justify-center cursor-pointer"
                >
                  <Camera className={`w-4 h-4 ${uploadingAvatar ? 'animate-pulse' : ''}`} />
                </button>
              </div>

              <span className="h-[104px] w-px bg-white/30 shrink-0" aria-hidden="true" />

              {/* Details */}
              <div className="min-w-0 space-y-2">
                <h2 className="text-[32px] font-black leading-[1.08] tracking-tight text-white truncate drop-shadow-2xs">
                  {user.name}
                </h2>
                <div>
                  <span className="inline-flex px-3.5 py-1 rounded-full bg-[#FFD23F] text-[#053C26] text-[13px] font-extrabold shadow-xs">
                    {roleLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[14.5px] font-semibold text-white/95 pt-0.5">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Mail className="w-4 h-4 text-emerald-100 shrink-0" />
                    <span className="truncate">{user.email || 'Akun Terhubung'}</span>
                  </span>
                  {user.is_verified && (
                    <span className="inline-flex items-center gap-1.5 text-white font-bold shrink-0">
                      <CheckCircle2 className="w-[19px] h-[19px] fill-[#88F26C] text-[#044B2F]" />
                      Terverifikasi
                    </span>
                  )}
                </div>
                <p className="flex items-center gap-2 text-[14px] font-medium text-emerald-50/95 truncate">
                  <Calendar className="w-4 h-4 text-emerald-100 shrink-0" />
                  <span className="truncate">
                    {user.member_number ? `No. ${user.member_number} • Kota ${user.city}` : `Kota ${user.city}`}
                  </span>
                </p>
              </div>
            </div>

            {/* Right Sparkle Rays + Plate Dish Cutout */}
            <div className="relative z-10 shrink-0 flex items-center justify-end pr-2 select-none pointer-events-none">
              <svg
                width="44"
                height="42"
                viewBox="0 0 44 42"
                fill="none"
                className="mr-1 -mt-20 text-[#FFD23F] shrink-0"
                aria-hidden="true"
              >
                <path d="M22 6L27 16" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" />
                <path d="M9 17L20 22" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" />
                <path d="M10 34L22 29" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" />
              </svg>
              <img
                src="/images/member-greeting-dish.png"
                alt="Hidangan spesial GRATOZ"
                className="w-[184px] h-[184px] -my-5 object-contain drop-shadow-[0_18px_22px_rgba(2,47,30,0.45)]"
              />
            </div>
          </section>

          {/* Desktop 2-Column Content Grid */}
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* Left Vertical Stats Card */}
            <aside className="col-span-3 bg-white rounded-[26px] border border-slate-200/75 shadow-[0_8px_28px_-14px_rgba(6,78,59,0.16)] divide-y divide-slate-100 overflow-hidden">
              <Link
                to="/vouchers"
                className="px-6 py-6 flex items-center gap-4 hover:bg-emerald-50/45 transition"
              >
                <Ticket className="w-10 h-10 text-[#0A6A42] stroke-[1.85] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-slate-600 leading-tight">Voucher Aktif</p>
                  <p className="text-[30px] font-black text-[#044129] leading-tight mt-0.5 tabular-nums">
                    {stats.activeVouchers}
                  </p>
                </div>
              </Link>

              <Link
                to="/vouchers"
                className="px-6 py-6 flex items-center gap-4 hover:bg-emerald-50/45 transition"
              >
                <Layers className="w-10 h-10 text-[#0A6A42] stroke-[1.85] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-slate-600 leading-tight">Total Klaim</p>
                  <p className="text-[30px] font-black text-[#044129] leading-tight mt-0.5 tabular-nums">
                    {stats.totalClaims}
                  </p>
                </div>
              </Link>

              <Link
                to="/favorites"
                className="px-6 py-6 flex items-center gap-4 hover:bg-emerald-50/45 transition"
              >
                <Heart className="w-10 h-10 text-[#0A6A42] stroke-[1.85] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-slate-600 leading-tight">Favorit</p>
                  <p className="text-[30px] font-black text-[#044129] leading-tight mt-0.5 tabular-nums">
                    {stats.favoritesCount}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => navigate(`/wallet?tab=${walletMeta.pendingCount > 0 ? 'pending' : 'topup'}`)}
                className="w-full px-6 py-6 flex items-center gap-3.5 text-left hover:bg-emerald-50/45 transition cursor-pointer"
              >
                <span className="w-11 h-11 rounded-full bg-[#E6F5EE] border-[2.5px] border-[#0A6A42]/30 flex items-center justify-center shrink-0 shadow-2xs">
                  <Wallet className="w-5 h-5 text-[#0A6A42]" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-slate-600 leading-tight">Saldo Gratoz</p>
                    {walletMeta.pendingCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                        {walletMeta.pendingCount} Pending
                      </span>
                    )}
                  </div>
                  <p className="text-[20px] font-black text-[#044129] leading-tight mt-0.5 whitespace-nowrap">
                    Rp {Number(walletMeta.balance || user?.wallet_balance || 0).toLocaleString('id-ID')}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.2] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => openPanel('points')}
                className="w-full px-6 py-6 flex items-center gap-3.5 text-left hover:bg-emerald-50/45 transition cursor-pointer"
              >
                <span className="w-11 h-11 rounded-full bg-[#FFF4C4] border-[2.5px] border-[#F5B700] flex items-center justify-center shrink-0 shadow-2xs">
                  <Star className="w-6 h-6 fill-[#F5B700] text-[#F5B700]" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-bold text-slate-600 leading-tight">Poin Gratoz</p>
                  <p className="text-[23px] font-black text-[#044129] leading-tight mt-0.5 whitespace-nowrap">
                    {gratozPoints} <span className="text-[18px]">Poin</span>
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.2] shrink-0" />
              </button>
            </aside>

            {/* Right 2-Column Menu Grid + Actions */}
            <div className="col-span-9 space-y-4">
              {walletMeta.pendingCount > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-3.5 flex items-center justify-between gap-4 shadow-2xs">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-extrabold text-amber-950">
                      Anda memiliki {walletMeta.pendingCount} pembayaran top-up yang masih menunggu (berlaku 24 jam)
                    </p>
                    <p className="text-[12px] text-amber-800">
                      Klik untuk membuka kode QRIS/VA Anda atau perbarui otomatis jika masa 30 menit sudah lewat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/wallet?tab=pending')}
                    className="px-4 py-2 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    Bayar Pending Sekarang
                  </button>
                </div>
              )}

              <div className="bg-white rounded-[26px] border border-slate-200/75 shadow-[0_8px_28px_-14px_rgba(6,78,59,0.16)] overflow-hidden divide-y divide-slate-100">
                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuButton
                    icon={Wallet}
                    title="Saldo Gratoz & Top-up"
                    subtitle={`Saldo Rp ${Number(walletMeta.balance || user?.wallet_balance || 0).toLocaleString('id-ID')} • Min. Rp 2.000 via FluxPay`}
                    badge={walletMeta.pendingCount > 0 ? `${walletMeta.pendingCount} Pending` : undefined}
                    badgeTone={walletMeta.pendingCount > 0 ? 'rose' : 'mint'}
                    onClick={() => navigate('/wallet?tab=topup')}
                  />
                  <DesktopMenuButton
                    icon={FileText}
                    title="Riwayat Pembayaran & Struk"
                    subtitle={
                      walletMeta.topupsCount > 0
                        ? `${walletMeta.topupsCount} transaksi top-up • Lanjut bayar & cetak PDF`
                        : 'Cek tagihan pending, status & cetak struk pembayaran'
                    }
                    onClick={() => navigate('/wallet?tab=history')}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuButton
                    icon={UserIcon}
                    title="Profil Saya"
                    subtitle="Ubah data profil, nama, dan foto"
                    onClick={() => openPanel('profile')}
                  />
                  <DesktopMenuButton
                    icon={ShieldCheck}
                    title="Keamanan Akun"
                    subtitle="Kata sandi, verifikasi email, dan keamanan login"
                    onClick={() => openPanel('security')}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuButton
                    icon={CreditCard}
                    title="Data Verifikasi (Opsional)"
                    subtitle="Lengkapi data untuk akses promo khusus"
                    badge={isProfileComplete ? 'Lengkap' : 'Belum Lengkap'}
                    onClick={() => openPanel('verification')}
                  />
                  <DesktopMenuLink
                    icon={Ticket}
                    title="Riwayat Voucher"
                    subtitle="Lihat riwayat klaim dan penggunaan voucher"
                    to="/vouchers"
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuLink
                    icon={Heart}
                    title="Favorit Saya"
                    subtitle="Kelola penawaran yang disimpan"
                    to="/favorites"
                  />
                  <DesktopMenuButton
                    icon={Coins}
                    title="Poin Gratoz"
                    subtitle="Lihat perolehan dan penggunaan poin"
                    onClick={() => openPanel('points')}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuLink
                    icon={Bell}
                    title="Notifikasi"
                    subtitle="Atur informasi dan promo yang ingin diterima"
                    badge={unreadNotifications > 0 ? `${unreadNotifications} Baru` : undefined}
                    badgeTone="rose"
                    to="/notifications"
                  />
                  <DesktopMenuButton
                    icon={MapPin}
                    title="Alamat & Lokasi"
                    subtitle="Atur lokasi utama untuk rekomendasi penawaran"
                    onClick={() => openPanel('location')}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuLink
                    icon={HelpCircle}
                    title="Pusat Bantuan"
                    subtitle="Panduan, pertanyaan umum, dan hubungi kami"
                    to="/help"
                  />
                  <DesktopMenuButton
                    icon={BookOpen}
                    title="Panduan Pengguna (PDF)"
                    subtitle={`Pop-up & unduh PDF khusus ${getRolePillLabel(user.role)}`}
                    onClick={() => openGuide(user.role)}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <DesktopMenuLink
                    icon={Info}
                    title="Tentang GRATOZ"
                    subtitle="Informasi aplikasi, syarat & ketentuan, dan kebijakan privasi"
                    to="/help?topic=about"
                  />
                  <DesktopMenuButton
                    icon={MessageSquareHeart}
                    title="Masukan & Saran"
                    subtitle="Kirim saran fitur atau masukan untuk meningkatkan aplikasi GRATOZ"
                    onClick={() => setFeedbackOpen(true)}
                  />
                </div>
              </div>

              {/* Conditional Portal Access */}
              {hasPortalAccess && portalShortcuts.length > 0 && (
                <div className="bg-white rounded-[24px] border border-emerald-200/80 shadow-[0_6px_20px_-14px_rgba(4,75,47,0.2)] overflow-hidden grid grid-cols-2 divide-x divide-y divide-slate-100">
                  {portalShortcuts.map((item) => (
                    <DesktopMenuLink
                      key={item.to}
                      icon={item.icon}
                      title={item.title}
                      subtitle={item.subtitle}
                      to={item.to}
                    />
                  ))}
                </div>
              )}

              {/* Full-width Logout Button */}
              <button
                type="button"
                onClick={handleLogout}
                className="gratoz-press w-full py-4 px-6 rounded-2xl bg-[#FFF2F2] hover:bg-[#FFE4E4] border border-rose-200/85 text-[#C81E2B] text-[17px] font-extrabold flex items-center justify-center gap-3 cursor-pointer transition shadow-2xs"
              >
                <LogOut className="w-5 h-5 stroke-[2.3]" />
                <span>Keluar dari Akun</span>
              </button>

              {/* Subtle Delete Account Link (Google Play & App Store Compliance) */}
              {(user.role === 'member' || user.role === 'partner_staff' || user.role === 'partner_owner') && (
                <div className="flex justify-center pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmText('');
                      setDeletePassword('');
                      setDeleteOpen(true);
                    }}
                    className="py-2 px-4 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50/75 text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Akun Permanen</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Modal Dialog for Account Editing Panels */}
      {!isMobileView &&
        desktopModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              type="button"
              aria-label="Tutup panel"
              onClick={() => setDesktopModal(null)}
              className="gratoz-backdrop absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-md max-h-[88vh] bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-slate-900 text-[16px]">
                  {PANEL_TITLES[desktopModal]}
                </h3>
                <button
                  type="button"
                  onClick={() => setDesktopModal(null)}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto no-scrollbar">
                {renderPanelContent(desktopModal)}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Bottom Sheet Modal (portaled cleanly inside mobile frame if previewing) */}
      {isMobileView &&
        mobileSheet &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 flex items-end justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup panel"
              onClick={() => setMobileSheet(null)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-md max-h-[82%] bg-white rounded-t-3xl shadow-2xl flex flex-col overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {PANEL_TITLES[mobileSheet]}
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileSheet(null)}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar">
                {renderPanelContent(mobileSheet)}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        pageContext="/account"
      />

      <MapLocationPickerModal
        open={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        initialQuery={address || city}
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
          showToast(`Titik peta "${label}" dipilih. Klik Simpan untuk menyimpan ke profil.`, 'info');
        }}
      />

      {/* Delete Account Confirmation Modal */}
      {deleteOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 flex items-center justify-center p-4`}
          >
            <button
              type="button"
              aria-label="Tutup dialog hapus akun"
              onClick={() => !deletingAccount && setDeleteOpen(false)}
              className="gratoz-backdrop absolute inset-0 w-full h-full bg-slate-950/55 backdrop-blur-[2px] cursor-pointer"
            />
            <form
              onSubmit={handleDeleteAccount}
              className="gratoz-pop relative z-10 w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-rose-100 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">Hapus Akun Permanen</h3>
                    <p className="text-[11px] text-slate-500">Tindakan ini tidak dapat dibatalkan</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !deletingAccount && setDeleteOpen(false)}
                  aria-label="Tutup"
                  className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-rose-50/80 border border-rose-200/70 p-3 text-[11.5px] text-rose-800 leading-relaxed">
                Nama, email, nomor HP, foto profil, favorit, dan notifikasi Anda akan dihapus permanen. Semua sesi login akan langsung dihentikan.
              </div>

              {user.has_password && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kata Sandi Saat Ini
                  </label>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Masukkan kata sandi akun Anda"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-rose-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ketik <span className="text-rose-600 font-extrabold">HAPUS</span> untuk konfirmasi
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="HAPUS"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold tracking-wider uppercase focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteOpen(false)}
                  className="flex-1 py-2.5 rounded-full border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'HAPUS'}
                  className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  {deletingAccount ? 'Menghapus...' : 'Hapus Permanen'}
                </button>
              </div>
            </form>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
