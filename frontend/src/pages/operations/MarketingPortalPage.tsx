import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  BarChart3,
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Handshake,
  Home,
  LayoutGrid,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Store,
  Target,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { GratozLogo } from '../../components/GratozLogo';
import { CampaignsModule } from '../../components/marketing/CampaignsModule';
import {
  KpiGrowthBarsSvg,
  KpiStoreSvg,
  KpiUsersSvg,
  KpiVoucherPercentSvg,
  MarketingHeroArtwork,
} from '../../components/marketing/MarketingHeroArtwork.tsx';
import {
  EmeraldWaveSvg,
  type MarketingOverviewResponse,
  type MarketingView,
} from '../../components/marketing/MarketingTypes.tsx';
import { PartnersModule } from '../../components/marketing/PartnersModule';
import { ProspectsModule } from '../../components/marketing/ProspectsModule';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateId } from '../../utils/format';

export function MarketingPortalPage() {
  const { user, loginWithPassword, isMobileView, mobilePreviewMode, unreadNotifications } =
    useAuth();
  const { showToast } = useToast();

  const isAuthorized = user?.role === 'marketing' || user?.role === 'admin' || user?.role === 'superadmin';
  const [view, setView] = useState<MarketingView>('dashboard');
  const [openProspectAdd, setOpenProspectAdd] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [data, setData] = useState<MarketingOverviewResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const res = await apiRequest<MarketingOverviewResponse>('/operations/marketing/overview');
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Portal Marketing', 'error');
    }
  }, [isAuthorized, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!isAuthorized) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoggingIn(true);
      try {
        const logged = await loginWithPassword(loginEmail, loginPass);
        showToast(`Masuk sebagai ${logged.name}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Login Marketing gagal', 'error');
      } finally {
        setLoggingIn(false);
      }
    };

    if (isMobileView) {
      return (
        <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-4">
          <div className="gratoz-pop max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-lg space-y-5">
            <div className="flex items-center justify-between">
              <GratozLogo compact />
              <Link
                to="/"
                className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </Link>
            </div>
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase">
                GRATOZ Operations
              </span>
              <h1 className="text-xl font-extrabold text-slate-900">
                Portal Marketing &amp; Partnership
              </h1>
              <p className="text-xs text-slate-500">
                Kelola prospek mitra FOOD &amp; FUN, relasi mitra aktif, sebaran kota, dan kampanye promosi.
              </p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Tim Marketing
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Email akun marketing"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    aria-label={showLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="gratoz-press w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer"
              >
                {loggingIn ? 'Memverifikasi...' : 'Masuk Portal Marketing'}
              </button>
            </form>
          </div>
        </div>
      );
    }

    return (
      <div
        className="relative flex-1 min-h-[calc(100vh-73px)] w-full overflow-hidden flex items-center"
        style={{
          background:
            'radial-gradient(ellipse 65% 58% at 18% 18%, #E6F9EE 0%, rgba(230,249,238,0) 65%), radial-gradient(ellipse 52% 48% at 88% 15%, #FEF9C3 0%, rgba(254,249,195,0) 62%), linear-gradient(150deg, #F6FCF8 0%, #EEF6F2 55%, #E7F3EC 100%)',
        }}
      >
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full opacity-[0.045] pointer-events-none">
          <defs>
            <pattern id="mktLoginGrid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#044B2F" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mktLoginGrid)" />
        </svg>

        <div aria-hidden="true" className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#16A34A]/12 blur-3xl pointer-events-none" />
        <div aria-hidden="true" className="absolute bottom-12 left-[24%] w-[320px] h-[320px] rounded-full bg-[#FACC15]/15 blur-3xl pointer-events-none" />

        {/* Sweeping Bottom Green + Lime + Golden-Yellow Wave */}
        <div className="absolute inset-x-0 bottom-0 h-[104px] pointer-events-none z-10 overflow-hidden">
          <svg viewBox="0 0 1440 120" fill="none" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <path d="M0 36C125 14 235 46 390 120H0V36Z" fill="#FFD23F" />
            <path d="M0 64C150 38 300 72 520 96C800 126 1120 34 1440 6V120H0V64Z" fill="#0B8A4B" />
            <path d="M620 120C890 88 1170 46 1440 18V120H620Z" fill="#4ADE80" fillOpacity="0.35" />
            <path d="M840 120C1060 94 1260 64 1440 42V120H840Z" fill="#045A38" fillOpacity="0.65" />
          </svg>
          <Megaphone className="w-12 h-12 text-white/30 absolute right-10 bottom-3.5" />
        </div>

        <div className="relative z-20 max-w-7xl mx-auto w-full px-8 py-12 pb-24 grid grid-cols-12 gap-10 items-center">
          {/* Left Showcase */}
          <div className="col-span-6 lg:col-span-7 space-y-6">
            <Link
              to="/"
              className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-xs font-extrabold shadow-2xs backdrop-blur-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex flex-col items-center leading-none">
                  <span className="font-black text-[46px] xl:text-[52px] tracking-tight text-[#045834]">
                    GRATOZ
                  </span>
                  <svg width="160" height="16" viewBox="0 0 110 14" fill="none" className="-mt-2" aria-hidden="true">
                    <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="px-4 py-1.5 rounded-2xl bg-[#FFD23F] text-[#053C26] text-[20px] font-black shadow-xs -mt-2">
                  Growth
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-2 px-4.5 py-1.5 rounded-full bg-[#0B6B43] text-white text-[13.5px] font-extrabold shadow-sm">
                  <Handshake className="w-4.5 h-4.5" />
                  <span>Marketing &amp; Partnership</span>
                </span>
              </div>

              <h1 className="text-[36px] xl:text-[44px] font-black text-[#033A24] tracking-tight leading-[1.08] max-w-xl pt-1">
                Kembangkan Mitra &amp; Kampanye GRATOZ
              </h1>
              <p className="text-[15.5px] font-medium text-slate-700 leading-relaxed max-w-lg">
                Kelola prospek mitra FOOD &amp; FUN, perkuat relasi mitra aktif, perluas sebaran kota, dan jalankan kampanye promosi terukur.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3.5 max-w-xl pt-1">
              {[
                { icon: UserPlus, title: 'Pipeline Prospek', desc: 'Tindak lanjut calon mitra terstruktur.' },
                { icon: Store, title: 'Mitra Aktif', desc: 'Pantau performa & program mitra.' },
                { icon: Megaphone, title: 'Kampanye Promo', desc: 'Evaluasi jangkauan & penukaran.' },
              ].map((feat) => {
                const FIcon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-white/85 backdrop-blur-xs border border-emerald-100 shadow-[0_8px_22px_-14px_rgba(4,75,47,0.22)] p-4 space-y-2"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#EEFBF3] border border-[#D4F3E0] text-[#0A6A42] flex items-center justify-center">
                      <FIcon className="w-5 h-5" />
                    </span>
                    <p className="text-[13px] font-black text-slate-900 leading-tight">{feat.title}</p>
                    <p className="text-[11px] text-slate-600 leading-snug">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Floating White Login Card */}
          <div className="col-span-6 lg:col-span-5 flex items-center justify-end">
            <form
              onSubmit={handleLogin}
              className="gratoz-pop w-full max-w-[465px] bg-white rounded-[32px] border border-white/95 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] p-9 space-y-5"
            >
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] text-white flex items-center justify-center shadow-lg shadow-emerald-900/25">
                  <Handshake className="w-9 h-9" />
                </div>
                <h2 className="text-[28px] font-black text-[#044B2F] tracking-tight leading-tight pt-1">
                  Masuk Portal Marketing
                </h2>
                <p className="text-[13.5px] text-slate-600 font-medium">
                  Gunakan akun Tim Marketing &amp; Partnership terdaftar.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Email Tim Marketing</label>
                  <div className="relative">
                    <Mail className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Email akun marketing"
                      className="w-full pl-12 pr-5 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Kata Sandi</label>
                  <div className="relative">
                    <Lock className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={showLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="gratoz-press w-full py-3.5 rounded-full text-white font-black text-[16px] inline-flex items-center justify-center gap-2.5 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)] cursor-pointer transition disabled:opacity-60"
                style={{
                  background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                }}
              >
                <ArrowRightCircle className="w-5 h-5" />
                <span>{loggingIn ? 'Memverifikasi...' : 'Masuk Portal Marketing'}</span>
              </button>

              <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3 flex items-start gap-2.5 text-[11.5px] text-slate-700 leading-snug">
                <Lock className="w-4 h-4 text-[#0A6A42] shrink-0 mt-0.5" />
                <span>
                  Akses khusus akun <strong>Marketing &amp; Partnership</strong> atau <strong>Admin GRATOZ</strong>.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const totalPartners = kpi?.active_partners ?? 0;
  const totalMembers = kpi?.total_members ?? 0;
  const redeemed30d = kpi?.redeemed_vouchers_30d ?? 0;
  const growthPct = kpi?.member_growth_pct ?? 0;
  const totalTargetCampaigns = (data?.campaigns || []).reduce((s, c) => s + (c.target_claims || 0), 0);
  const totalAchievedCampaigns = (data?.campaigns || []).reduce((s, c) => s + (c.achieved_claims || 0), 0);
  const partnerTarget = Math.max(totalPartners + (kpi?.ready_to_activate ?? 0) + 5, 25);
  const partnerPct = Math.min(100, Math.round((totalPartners / partnerTarget) * 100));
  const campaignPct =
    totalTargetCampaigns > 0
      ? Math.min(100, Math.round((totalAchievedCampaigns / totalTargetCampaigns) * 100))
      : 0;

  // Honest recent activity feed built from real DB rows
  const recentActivities = [
    ...(data?.prospects || []).slice(0, 2).map((p) => ({
      id: `p-${p.id}`,
      icon: Store,
      title: `Prospek: ${p.business_name}`,
      sub: `${p.category_slug.toUpperCase()} • ${p.city} • ${p.contact_name}`,
      time: formatDateId(p.created_at),
      onClick: () => setView('prospects'),
    })),
    ...(data?.campaigns || []).slice(0, 2).map((c) => ({
      id: `c-${c.id}`,
      icon: Megaphone,
      title: `Kampanye "${c.title}"`,
      sub: `${c.achieved_claims}/${c.target_claims} klaim • ${c.status === 'active' ? 'Berjalan' : c.status}`,
      time: formatDateId(c.starts_at),
      onClick: () => setView('campaigns'),
    })),
    ...(kpi?.new_members_today
      ? [
          {
            id: 'mem-today',
            icon: Users,
            title: `Pertumbuhan member +${kpi.new_members_today} hari ini`,
            sub: `Total ${totalMembers} member terdaftar`,
            time: 'Hari ini',
            onClick: () => {},
          },
        ]
      : []),
  ].slice(0, 4);

  const navDrawerItems: Array<{ key: MarketingView; label: string; icon: typeof Store }> = [
    { key: 'dashboard', label: 'Dashboard Marketing', icon: Home },
    { key: 'prospects', label: 'Daftar Calon Mitra', icon: Handshake },
    { key: 'partners', label: 'Mitra Aktif GRATOZ', icon: Store },
    { key: 'campaigns', label: 'Kampanye & Promosi', icon: Megaphone },
    { key: 'coverage', label: 'Sebaran Kota', icon: MapPin },
  ];

  const mainMenuItems = [
    { label: 'Kelola\nCalon Mitra', icon: Handshake, onClick: () => setView('prospects') },
    {
      label: 'Registrasi &\nAktivasi Mitra',
      icon: UserPlus,
      onClick: () => {
        setOpenProspectAdd(true);
        setView('prospects');
      },
    },
    { label: 'Kampanye\n& Promosi', icon: Megaphone, onClick: () => setView('campaigns') },
    { label: 'Mitra Aktif\n& Program', icon: Store, onClick: () => setView('partners') },
    { label: 'Program\nMember', icon: Users, onClick: () => setView('partners') },
    { label: 'Sebaran\nKota', icon: MapPin, onClick: () => setView('coverage') },
    { label: 'Laporan\n& Kinerja', icon: BarChart3, onClick: () => setView('campaigns') },
    {
      label: 'Materi &\nBranding',
      icon: FileText,
      onClick: () => showToast('Unduh materi QR & branding langsung dari halaman Profil Mitra.', 'info'),
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7F6]">
      {/* Tailored Sticky Top Bar (Matches Images 1–7 & Desktop Reference) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 h-14 shrink-0">
        <div className={`${isMobileView ? 'px-3.5' : 'max-w-7xl mx-auto px-6'} h-full flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {view === 'dashboard' ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Menu Marketing"
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                aria-label="Kembali ke Dashboard Marketing"
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
              </button>
            )}
            <div className="flex items-center gap-2 min-w-0">
              {isMobileView ? (
                <span className="font-black text-[17px] tracking-tight text-[#044B2F]">GRATOZ</span>
              ) : (
                <Link to="/" className="shrink-0">
                  <GratozLogo compact />
                </Link>
              )}
              <span className={`${isMobileView ? 'px-2 py-0.5 rounded-full text-[9px]' : 'px-2.5 py-0.5 rounded-lg text-xs'} bg-[#FFD23F] text-[#053C26] font-extrabold shrink-0`}>
                Business
              </span>
              {!isMobileView && <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />}
              <span className={`hidden sm:inline-flex items-center gap-2 shrink-0 ${isMobileView ? 'px-2 py-0.5 rounded-full bg-emerald-50 text-[#044B2F] text-[10px] font-extrabold' : 'text-[18px] font-extrabold text-slate-900 tracking-tight'}`}>
                {isMobileView ? (
                  <Handshake className="w-3 h-3" />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-xs shrink-0">
                    <Handshake className="w-4.5 h-4.5" />
                  </span>
                )}
                <span>Marketing &amp; Partnership</span>
              </span>
            </div>
          </div>

          <Link
            to="/notifications"
            aria-label="Notifikasi"
            className="relative w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] shrink-0"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </Link>
        </div>
      </header>

      {/* Main Content Container */}
      <div className={`mx-auto w-full flex-1 ${isMobileView ? 'max-w-5xl px-3.5 py-3 space-y-3' : 'max-w-7xl px-6 py-5 space-y-5'}`}>
        {/* IMAGE 1: DASHBOARD MARKETING & PARTNERSHIP */}
        {view === 'dashboard' && (
          isMobileView ? (
          <div key="mkt-dashboard" className="gratoz-page-enter space-y-3">
            {/* Seamless Emerald Wave Hero + Overlapping White 4-KPI Sheet (Matches Reference Image) */}
            <div className="-mx-3.5 -mt-3 rounded-none">
              <section
                className="relative overflow-hidden text-white px-4 pt-4 pb-8"
                style={{
                  background:
                    'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
                }}
              >
                <svg
                  viewBox="0 0 420 130"
                  fill="none"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="mHeroRibL" x1="0" y1="0" x2="180" y2="130" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                      <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
                    </linearGradient>
                    <linearGradient id="mHeroRibR" x1="250" y1="130" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#16A34A" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
                    </linearGradient>
                  </defs>
                  <path d="M0 36C44 68 82 96 146 130H0V36Z" fill="url(#mHeroRibL)" />
                  <path d="M270 130C336 92 380 42 420 10V130H270Z" fill="url(#mHeroRibR)" />
                  <path d="M0 0H180C120 26 60 52 0 70V0Z" fill="#10B981" fillOpacity="0.14" />
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h1 className="text-[16.5px] font-extrabold leading-[1.15] tracking-tight text-white drop-shadow-2xs">
                      Dashboard
                      <br />
                      <span className="whitespace-nowrap">Marketing &amp; Partnership</span>
                    </h1>
                    <p className="text-[10.5px] text-emerald-50/92 leading-[1.32] max-w-[235px] pt-0.5">
                      Pengembangan mitra, promosi program, dan pertumbuhan pengguna GRATOZ.
                    </p>
                  </div>

                  <MarketingHeroArtwork className="w-[126px] h-[88px] -mr-2 shrink-0" />
                </div>
              </section>

              <div className="relative z-10 -mt-5 bg-white rounded-t-[24px] px-3 pt-3 pb-2 shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]">
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiStoreSvg className="w-6.5 h-6.5 mb-1" />
                    <p className="text-[16px] font-extrabold text-slate-900 leading-none tracking-tight">
                      {totalPartners.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[9px] font-semibold text-slate-700 mt-1.5 leading-tight">
                      Mitra Aktif
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiUsersSvg className="w-6.5 h-6.5 mb-1" />
                    <p className="text-[16px] font-extrabold text-slate-900 leading-none tracking-tight">
                      {totalMembers.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[9px] font-semibold text-slate-700 mt-1.5 leading-tight">
                      Member Aktif
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiVoucherPercentSvg className="w-6.5 h-6.5 mb-1" />
                    <p className="text-[16px] font-extrabold text-slate-900 leading-none tracking-tight">
                      {redeemed30d.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                      Voucher Digunakan
                      <br />
                      <span className="text-slate-500 font-medium">(30 Hari)</span>
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiGrowthBarsSvg className="w-6.5 h-6.5 mb-1" />
                    <p className="text-[16px] font-extrabold text-slate-900 leading-none tracking-tight">
                      +{growthPct}%
                    </p>
                    <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                      Pertumbuhan
                      <br />
                      Member
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Target & Pencapaian Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-[#0B7A4B]" />
                  Target &amp; Pencapaian
                </h2>
                <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-600 inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#0B7A4B]" />
                  Data Live
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-700">Mitra Aktif vs Target</span>
                    <span>
                      <span className="text-slate-600">{totalPartners} / {partnerTarget}</span>{' '}
                      <strong className="text-[#0B7A4B] ml-1">{partnerPct}%</strong>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#22C55E] transition-all duration-500"
                      style={{ width: `${partnerPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-700">Realisasi Klaim Kampanye</span>
                    <span>
                      <span className="text-slate-600">{totalAchievedCampaigns} / {totalTargetCampaigns || 0}</span>{' '}
                      <strong className="text-[#0B7A4B] ml-1">{campaignPct}%</strong>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#22C55E] transition-all duration-500"
                      style={{ width: `${campaignPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Menu Utama 4x2 Grid */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
              <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#0B7A4B]" />
                Menu Utama
              </h2>
              <div className="grid grid-cols-4 gap-2">
                {mainMenuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="gratoz-press rounded-2xl bg-[#F1FAF5] hover:bg-[#E4F6EC] border border-emerald-100/90 py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition"
                    >
                      <Icon className="w-5 h-5 text-[#0B7A4B]" />
                      <span className="text-[9.5px] font-extrabold text-[#044B2F] leading-[1.15] whitespace-pre-line">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aktivitas Terbaru */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#0B7A4B]" />
                  Aktivitas Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setView('prospects')}
                  className="text-[11px] font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                >
                  Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentActivities.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">Belum ada aktivitas terbaru.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentActivities.map((act) => {
                    const Icon = act.icon;
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={act.onClick}
                        className="w-full py-2.5 flex items-center gap-2.5 text-left hover:bg-emerald-50/40 rounded-xl px-1 cursor-pointer transition"
                      >
                        <span className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 text-[#0B7A4B] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">{act.title}</p>
                          <p className="text-[10.5px] text-slate-500 truncate">{act.sub}</p>
                        </div>
                        <span className="text-[9.5px] font-semibold text-slate-400 shrink-0">
                          {act.time}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          ) : (
          <div key="mkt-dashboard-desktop" className="gratoz-page-enter space-y-5">
            {/* Full-Width Desktop Emerald Wave Hero Banner */}
            <section
              className="relative overflow-hidden rounded-[28px] text-white px-9 py-5 min-h-[152px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
              style={{
                background:
                  'linear-gradient(112deg, #035A38 0%, #098A4E 48%, #16A34A 82%, #22C55E 100%)',
              }}
            >
              <svg
                viewBox="0 0 1200 180"
                fill="none"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <path d="M0 44C95 92 175 130 290 180H0V44Z" fill="#4ADE80" fillOpacity="0.32" />
                <path d="M680 180C860 120 1030 62 1200 10V180H680Z" fill="#86EFAC" fillOpacity="0.3" />
                <path d="M0 0H420C280 42 150 74 0 98V0Z" fill="#023F27" fillOpacity="0.3" />
              </svg>

              <div className="relative z-10 min-w-0 flex-1 space-y-1.5">
                <h1 className="text-[36px] xl:text-[42px] font-black leading-[1.06] tracking-tight text-white drop-shadow-2xs">
                  Dashboard Marketing &amp; Partnership
                </h1>
                <p className="text-[16px] text-emerald-50/95 font-medium leading-snug max-w-[650px]">
                  Pengembangan mitra, promosi program, dan pertumbuhan pengguna GRATOZ.
                </p>
              </div>

              <MarketingHeroArtwork className="relative z-10 w-[290px] h-[146px] -my-3 -mr-2 shrink-0" />
            </section>

            {/* 2-Column Balanced Main Desktop Grid */}
            <div className="grid grid-cols-12 gap-5 items-stretch">
              {/* Left Column: 4 Pastel KPIs + Target & Pencapaian */}
              <div className="col-span-6 flex flex-col gap-5 min-w-0">
                <div className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4">
                  <div className="grid grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-2.5 py-5 text-center flex flex-col items-center justify-center">
                      <KpiStoreSvg className="w-10 h-10 mb-2" />
                      <p className="text-[28px] font-black text-slate-950 leading-none tracking-tight tabular-nums">
                        {totalPartners.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[12.5px] font-semibold text-slate-700 mt-2 leading-tight">
                        Mitra Aktif
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-2.5 py-5 text-center flex flex-col items-center justify-center">
                      <KpiUsersSvg className="w-10 h-10 mb-2" />
                      <p className="text-[28px] font-black text-slate-950 leading-none tracking-tight tabular-nums">
                        {totalMembers.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[12.5px] font-semibold text-slate-700 mt-2 leading-tight">
                        Member Aktif
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-2.5 py-5 text-center flex flex-col items-center justify-center">
                      <KpiVoucherPercentSvg className="w-10 h-10 mb-2" />
                      <p className="text-[28px] font-black text-slate-950 leading-none tracking-tight tabular-nums">
                        {redeemed30d.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[12px] font-semibold text-slate-700 mt-2 leading-[1.2]">
                        Voucher Digunakan
                        <br />
                        <span className="text-slate-500 font-medium">(30 Hari)</span>
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-2.5 py-5 text-center flex flex-col items-center justify-center">
                      <KpiGrowthBarsSvg className="w-10 h-10 mb-2" />
                      <p className="text-[28px] font-black text-slate-950 leading-none tracking-tight tabular-nums">
                        +{growthPct}%
                      </p>
                      <p className="text-[12px] font-semibold text-slate-700 mt-2 leading-[1.2]">
                        Pertumbuhan
                        <br />
                        Member
                      </p>
                    </div>
                  </div>
                </div>

                {/* Target & Pencapaian Card */}
                <div className="flex-1 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-6 space-y-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-[21px] font-black text-[#043D26] flex items-center gap-2.5">
                      <Target className="w-7 h-7 text-[#0A6A42]" />
                      <span>Target &amp; Pencapaian</span>
                    </h2>
                    <span className="px-4 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-[12.5px] font-bold text-slate-700 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#0A6A42]" />
                      <span>Data Live</span>
                    </span>
                  </div>

                  <div className="space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-end justify-between gap-2">
                        <span className="text-[15.5px] font-bold text-slate-800">
                          Akuisisi Mitra Aktif vs Target
                        </span>
                        <div className="flex items-baseline gap-4 shrink-0">
                          <span className="text-[15px] font-semibold text-slate-700 tabular-nums">
                            {totalPartners} / {partnerTarget}
                          </span>
                          <span className="text-[22px] font-black text-[#0B7A4B] tabular-nums">
                            {partnerPct}%
                          </span>
                        </div>
                      </div>
                      <div className="h-4 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#047857] via-[#16A34A] to-[#4ADE80] transition-all duration-500"
                          style={{ width: `${Math.max(3, partnerPct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-end justify-between gap-2">
                        <span className="text-[15.5px] font-bold text-slate-800">
                          Realisasi Klaim Kampanye
                        </span>
                        <div className="flex items-baseline gap-4 shrink-0">
                          <span className="text-[15px] font-semibold text-slate-700 tabular-nums">
                            {totalAchievedCampaigns} / {totalTargetCampaigns || 0}
                          </span>
                          <span className="text-[22px] font-black text-[#0B7A4B] tabular-nums">
                            {campaignPct}%
                          </span>
                        </div>
                      </div>
                      <div className="h-4 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#047857] via-[#16A34A] to-[#4ADE80] transition-all duration-500"
                          style={{ width: `${Math.max(3, campaignPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Menu Utama (4×2) + Aktivitas Terbaru */}
              <div className="col-span-6 flex flex-col gap-5 min-w-0">
                <div className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-5 space-y-3.5">
                  <h2 className="text-[20px] font-black text-[#043D26] flex items-center gap-2.5">
                    <LayoutGrid className="w-6 h-6 text-[#0A6A42]" />
                    <span>Menu Utama</span>
                  </h2>
                  <div className="grid grid-cols-4 gap-3">
                    {mainMenuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={item.onClick}
                          className="gratoz-press rounded-2xl bg-[#F1FAF5] hover:bg-[#E1F4E9] border border-emerald-100/90 py-4 px-2 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition"
                        >
                          <Icon className="w-7 h-7 text-[#0A6A42] stroke-[1.9]" />
                          <span className="text-[12.5px] font-extrabold text-[#044B2F] leading-[1.2] whitespace-pre-line">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Aktivitas Terbaru Card */}
                <div className="flex-1 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-5 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <h2 className="text-[20px] font-black text-[#043D26] flex items-center gap-2.5">
                      <Clock className="w-6 h-6 text-[#0A6A42]" />
                      <span>Aktivitas Terbaru</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setView('prospects')}
                      className="text-[13.5px] font-extrabold text-[#0A6A42] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                    >
                      <span>Lihat Semua</span>
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  {recentActivities.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center flex-1 flex items-center justify-center">
                      Belum ada aktivitas terbaru.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-center">
                      {recentActivities.slice(0, 3).map((act) => {
                        const Icon = act.icon;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={act.onClick}
                            className="w-full py-3 px-2 -mx-2 flex items-center gap-3.5 text-left hover:bg-emerald-50/45 rounded-xl cursor-pointer transition"
                          >
                            <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-[#0A6A42] flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" />
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] font-extrabold text-slate-900 truncate">
                                {act.title}
                              </p>
                              <p className="text-[12px] text-slate-600 truncate">{act.sub}</p>
                            </div>
                            <span className="text-[12.5px] font-semibold text-slate-600 shrink-0 whitespace-nowrap">
                              {act.time}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          )
        )}

        {/* IMAGES 2, 3, 4: PROSPECTS MODULE */}
        {view === 'prospects' && data && (
          <ProspectsModule
            prospects={data.prospects}
            stageCounts={data.stage_counts}
            activePartnersCount={totalPartners}
            onReload={loadOverview}
            onBackDashboard={() => setView('dashboard')}
            onOpenPartners={() => setView('partners')}
            openAddOnMount={openProspectAdd}
            onConsumeAddOnMount={() => setOpenProspectAdd(false)}
          />
        )}

        {/* IMAGES 5, 6: ACTIVE PARTNERS MODULE */}
        {view === 'partners' && data && (
          <PartnersModule
            partners={data.partner_relations}
            totalActiveOffers={kpi?.total_active_offers ?? 0}
            redeemedVouchers30d={redeemed30d}
            memberGrowthPct={growthPct}
            onAddNewPartnerProspect={() => {
              setOpenProspectAdd(true);
              setView('prospects');
            }}
          />
        )}

        {/* IMAGE 7: CAMPAIGNS MODULE */}
        {view === 'campaigns' && data && (
          <CampaignsModule
            campaigns={data.campaigns}
            redeemed30d={redeemed30d}
            active30d={kpi?.active_vouchers_30d ?? 0}
            expired30d={kpi?.expired_vouchers_30d ?? 0}
            total30d={kpi?.total_vouchers_30d ?? 0}
            onReload={loadOverview}
          />
        )}

        {/* COVERAGE VIEW */}
        {view === 'coverage' && data && (
          <div key="mkt-coverage" className="gratoz-page-enter space-y-3">
            <section
              className={`relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
                isMobileView ? 'rounded-[20px] px-4 py-3.5' : 'rounded-3xl px-6 py-5'
              }`}
              style={{
                background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
              }}
            >
              <EmeraldWaveSvg idPrefix="covWave" />
              <div className="relative z-10 flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <MapPin className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-[15px] sm:text-lg font-extrabold">Sebaran Mitra per Kota</h2>
                  <p className="text-[10.5px] sm:text-xs text-emerald-50/90">
                    {data.city_coverage.length} kota aktif dengan cabang terverifikasi GRATOZ.
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.city_coverage.map((city) => (
                <div
                  key={city.city}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{city.city}</p>
                      <p className="text-[11px] text-slate-500">{city.partners_count} mitra usaha</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#044B2F] text-[10.5px] font-extrabold">
                    {city.branches_count} cabang
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Desktop 5-Item Bottom Navigation Bar */}
        {!isMobileView && (
          <nav
            aria-label="Navigasi Marketing Desktop"
            className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-14px_rgba(4,75,47,0.18)] p-1.5 grid grid-cols-5 gap-1.5"
          >
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className={`gratoz-press py-3 px-4 rounded-[18px] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                view === 'dashboard'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>Beranda</span>
            </button>

            <button
              type="button"
              onClick={() => setView('partners')}
              className={`gratoz-press py-3 px-4 rounded-[18px] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                view === 'partners' || view === 'prospects'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              <Store className="w-5 h-5" />
              <span>Mitra</span>
            </button>

            <button
              type="button"
              onClick={() => setView('campaigns')}
              className={`gratoz-press py-3 px-4 rounded-[18px] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                view === 'campaigns'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              <Megaphone className="w-5 h-5" />
              <span>Promosi</span>
            </button>

            <button
              type="button"
              onClick={() => setView('coverage')}
              className={`gratoz-press py-3 px-4 rounded-[18px] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                view === 'coverage'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span>Laporan</span>
            </button>

            <Link
              to="/account"
              className="gratoz-press py-3 px-4 rounded-[18px] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 text-slate-700 hover:bg-emerald-50/70 transition"
            >
              <UserIcon className="w-5 h-5" />
              <span>Akun</span>
            </Link>
          </nav>
        )}
      </div>

      {/* Left Slide-in Drawer */}
      {drawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setDrawerOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex`}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-[270px] max-w-[82%] h-full bg-white shadow-2xl flex flex-col"
            >
              <div
                className="p-4 text-white space-y-2.5 shrink-0"
                style={{ background: 'linear-gradient(135deg, #045A38 0%, #0B7A4B 100%)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <GratozLogo dark mini />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Tutup menu"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="pt-2 border-t border-white/15">
                  <p className="text-xs font-extrabold">Marketing &amp; Partnership</p>
                  <p className="text-[10.5px] text-emerald-100 truncate">{user?.name}</p>
                </div>
              </div>
              <nav className="p-3 space-y-1 flex-1 text-xs font-bold">
                {navDrawerItems.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setView(item.key);
                        setDrawerOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 cursor-pointer transition ${
                        active ? 'bg-emerald-50 text-[#044B2F] font-extrabold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#0B7A4B]" />
                      {item.label}
                    </button>
                  );
                })}
                <div className="my-2 border-t border-slate-100" />
                <Link
                  to="/"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50"
                >
                  <Home className="w-4 h-4 text-slate-400" />
                  Kembali ke Beranda
                </Link>
              </nav>
            </aside>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
