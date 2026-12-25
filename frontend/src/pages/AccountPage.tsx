import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Coins,
  CreditCard,
  Heart,
  HelpCircle,
  Info,
  Layers,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquareHeart,
  Phone,
  Settings,
  Shield,
  ShieldCheck,
  Star,
  Ticket,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FeedbackModal } from '../components/FeedbackModal';
import { WalletTopupModal } from '../components/WalletTopupModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

type AccountPanelKey = 'profile' | 'security' | 'verification' | 'points' | 'location';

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

export function AccountPage() {
  const { user, logout, refreshUser, unreadNotifications, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bekasi');
  const [saving, setSaving] = useState(false);

  const [stats, setStats] = useState({
    activeVouchers: 0,
    totalClaims: 0,
    usedVouchers: 0,
    favoritesCount: 0,
  });

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<AccountPanelKey | null>(null);
  const [desktopPanel, setDesktopPanel] = useState<AccountPanelKey>('profile');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city || 'Bekasi');

    let active = true;
    Promise.all([
      apiRequest<{ counts?: { active: number; used?: number; history?: number } }>('/vouchers?tab=active'),
      apiRequest<{ favorites: unknown[] }>('/favorites'),
    ])
      .then(([vRes, fRes]) => {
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
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, city }),
      });
      await refreshUser();
      showToast('Profil berhasil diperbarui.', 'success');
      if (isMobileView) setMobileSheet(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Anda telah keluar.', 'info');
    navigate('/');
  };

  const openPanel = (key: AccountPanelKey) => {
    if (isMobileView) {
      setMobileSheet(key);
    } else {
      setDesktopPanel(key);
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
          <Link
            to="/login"
            className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm"
          >
            Masuk / Daftar OTP
          </Link>
        </div>
      </div>
    );
  }

  const gratozPoints = stats.usedVouchers * 50;
  const isProfileComplete = Boolean(user.name && user.city && (user.phone || user.email) && user.email && user.phone);
  const roleLabel = getRolePillLabel(user.role);
  const hasPortalAccess =
    user.role === 'partner_owner' ||
    user.role === 'partner_staff' ||
    user.role === 'marketing' ||
    user.role === 'management' ||
    user.role === 'admin';

  const PANEL_TITLES: Record<AccountPanelKey, string> = {
    profile: 'Profil Saya',
    security: 'Keamanan Akun',
    verification: 'Data Verifikasi (Opsional)',
    points: 'Poin Gratoz',
    location: 'Alamat & Lokasi',
  };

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

          <button
            type="submit"
            disabled={saving}
            className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold shadow-sm cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>
      );
    }

    if (panel === 'location') {
      return (
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Atur kota utama Anda agar rekomendasi penawaran FOOD &amp; FUN di Beranda menyesuaikan wilayah terdekat Anda.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kota / Wilayah Utama</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ketik kota pilihan Anda (mis. Bekasi, Jakarta, Bandung)"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
              />
            </div>
          </div>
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
            {user.phone && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">Nomor HP</span>
                <span className="font-mono font-bold text-slate-900">{user.phone}</span>
              </div>
            )}
            {user.email && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">Email</span>
                <span className="font-bold text-slate-900 truncate max-w-[190px]">{user.email}</span>
              </div>
            )}
          </div>
          <p className="text-slate-600 leading-relaxed">
            GRATOZ mendukung masuk aman menggunakan kode OTP sekali pakai (berlaku 10 menit) serta QR dinamis anti-screenshot saat penukaran voucher.
          </p>
          <Link
            to="/login"
            className="gratoz-press block w-full text-center py-2.5 rounded-full border border-[#0B7A4B] text-[#044B2F] hover:bg-emerald-50 font-extrabold"
          >
            Masuk Ulang / Verifikasi OTP
          </Link>
        </div>
      );
    }

    if (panel === 'verification') {
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
            <p className="text-slate-800 leading-snug">
              <strong>Tanpa KTP (Privacy by Design):</strong> GRATOZ hanya meminta data minimal — nama tampilan, kontak aktif (HP/Email), dan kota utama.
            </p>
          </div>
          <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Nama Tampilan</span>
              <span className="font-bold text-[#0B7A4B]">{user.name ? 'Lengkap' : 'Belum diisi'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Nomor HP</span>
              <span className={`font-bold ${user.phone ? 'text-[#0B7A4B]' : 'text-amber-700'}`}>
                {user.phone ? 'Terisi' : 'Opsional'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Email</span>
              <span className={`font-bold ${user.email ? 'text-[#0B7A4B]' : 'text-amber-700'}`}>
                {user.email ? 'Terisi' : 'Opsional'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Kota Utama</span>
              <span className="font-bold text-[#0B7A4B]">{user.city || 'Belum diisi'}</span>
            </div>
          </div>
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
          icon={Phone}
          title="Keamanan Akun"
          subtitle="Kata sandi, verifikasi nomor, dan keamanan login"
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
          subtitle={`Rp ${Number(user?.wallet_balance ?? 0).toLocaleString('id-ID')} • Top-up via FluxPay`}
          onClick={() => setWalletOpen(true)}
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
          icon={MessageSquareHeart}
          title="Masukan & Saran"
          subtitle="Kirim saran fitur atau masukan ke tim Admin GRATOZ"
          onClick={() => setFeedbackOpen(true)}
        />
        <MenuRowLink
          icon={Info}
          title="Tentang GRATOZ"
          subtitle="Informasi aplikasi, syarat & ketentuan, dan kebijakan privasi"
          to="/help?topic=about"
        />
      </div>

      {/* Conditional Portal Access (only shown for Mitra / Marketing / Management / Admin) */}
      {hasPortalAccess && (
        <div className="bg-white rounded-2xl border border-emerald-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
          {(user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin') && (
            <MenuRowLink
              icon={Building2}
              title="Portal GRATOZ Business"
              subtitle="Kelola penawaran, kuota, cabang & validasi kasir"
              to="/business"
            />
          )}
          {(user.role === 'marketing' || user.role === 'admin') && (
            <MenuRowLink
              icon={Megaphone}
              title="Portal Marketing & Partnership"
              subtitle="Akuisisi mitra, kampanye & promo"
              to="/marketing"
            />
          )}
          {(user.role === 'management' || user.role === 'admin') && (
            <MenuRowLink
              icon={BarChart3}
              title="Portal Executive Management"
              subtitle="Ringkasan performa & pertumbuhan"
              to="/management"
            />
          )}
          {user.role === 'admin' && (
            <MenuRowLink
              icon={Shield}
              title="Admin Operasional GRATOZ"
              subtitle="Moderasi mitra, kategori & laporan"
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
    </div>
  );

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

      {/* Emerald Wave Profile Hero Banner */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-4 pt-5 pb-11' : 'px-6 pt-7 pb-12'
        }`}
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
            <div
              className={`${
                isMobileView ? 'w-[76px] h-[76px]' : 'w-[84px] h-[84px]'
              } rounded-full bg-white/20 ring-4 ring-white/40 shadow-lg flex items-center justify-center font-extrabold text-2xl text-white overflow-hidden`}
            >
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
            <h2
              className={`${
                isMobileView ? 'text-[19px]' : 'text-[22px]'
              } font-extrabold leading-tight tracking-tight text-white truncate`}
            >
              {user.name}
            </h2>
            <div>
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[10.5px] font-extrabold shadow-2xs">
                {roleLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-emerald-50/95 pt-0.5">
              <span className="inline-flex items-center gap-1 font-semibold truncate max-w-full">
                <Phone className="w-3 h-3 text-emerald-200 shrink-0" />
                <span className="truncate">{user.phone || user.email}</span>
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

      {/* Main Content overlapping Hero Wave */}
      <div
        className={`max-w-4xl mx-auto w-full flex-1 flex flex-col ${
          isMobileView ? 'px-3.5 pb-5 space-y-3' : 'px-6 pb-8 space-y-5'
        }`}
      >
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

        {/* Mobile: Single Column Grouped Cards | Desktop: 2-Column Menus + Inline Detail Panel */}
        {isMobileView ? (
          groupedMenusEl
        ) : (
          <div className="grid grid-cols-5 gap-5 items-start">
            <div className="col-span-3">{groupedMenusEl}</div>
            <div className="col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4 sticky top-20">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center justify-between">
                <span>{PANEL_TITLES[desktopPanel]}</span>
              </h3>
              {renderPanelContent(desktopPanel)}
            </div>
          </div>
        )}
      </div>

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
      <WalletTopupModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  );
}
