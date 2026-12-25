import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  FileText,
  Gift,
  Handshake,
  Home,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Store,
  Target,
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

  const isAuthorized = user?.role === 'marketing' || user?.role === 'admin';
  const [view, setView] = useState<MarketingView>('dashboard');
  const [openProspectAdd, setOpenProspectAdd] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [data, setData] = useState<MarketingOverviewResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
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

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-4 sm:p-6">
        <div className="gratoz-pop max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-lg space-y-5">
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
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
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
      {/* Tailored Sticky Top Bar (Matches Images 1–7) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 h-14 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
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
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-[17px] tracking-tight text-[#044B2F]">GRATOZ</span>
            <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9px] font-extrabold shrink-0">
              Business
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#044B2F] text-[10px] font-extrabold shrink-0">
              <Handshake className="w-3 h-3" />
              Marketing &amp; Partnership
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
      </header>

      {/* Main Content Container */}
      <div className={`max-w-5xl mx-auto w-full flex-1 ${isMobileView ? 'px-3.5 py-3 space-y-3' : 'px-6 py-5 space-y-4'}`}>
        {/* IMAGE 1: DASHBOARD MARKETING & PARTNERSHIP */}
        {view === 'dashboard' && (
          <div key="mkt-dashboard" className="gratoz-page-enter space-y-3">
            {/* Seamless Emerald Wave Hero + Overlapping White 4-KPI Sheet (Matches Reference Image) */}
            <div
              className={`${
                isMobileView ? '-mx-3.5 -mt-3 rounded-none' : 'rounded-3xl overflow-hidden shadow-md'
              }`}
            >
              <section
                className={`relative overflow-hidden text-white ${
                  isMobileView ? 'px-4 pt-4 pb-8' : 'px-7 pt-6 pb-10'
                }`}
                style={{
                  background:
                    'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
                }}
              >
                {/* Layered diagonal green ribbons matching reference background */}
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
                  {/* Sweeping bottom-left bright green arc */}
                  <path d="M0 36C44 68 82 96 146 130H0V36Z" fill="url(#mHeroRibL)" />
                  {/* Sweeping bottom-right vibrant green arc */}
                  <path d="M270 130C336 92 380 42 420 10V130H270Z" fill="url(#mHeroRibR)" />
                  {/* Subtle top-left gloss wave */}
                  <path d="M0 0H180C120 26 60 52 0 70V0Z" fill="#10B981" fillOpacity="0.14" />
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h1
                      className={`${
                        isMobileView ? 'text-[16.5px]' : 'text-[26px]'
                      } font-extrabold leading-[1.15] tracking-tight text-white drop-shadow-2xs`}
                    >
                      Dashboard
                      <br />
                      <span className="whitespace-nowrap">Marketing &amp; Partnership</span>
                    </h1>
                    <p
                      className={`${
                        isMobileView ? 'text-[10.5px]' : 'text-xs'
                      } text-emerald-50/92 leading-[1.32] max-w-[235px] sm:max-w-sm pt-0.5`}
                    >
                      Pengembangan mitra, promosi program, dan pertumbuhan pengguna GRATOZ.
                    </p>
                  </div>

                  {/* Custom 3D Megaphone + Storefront + Handshake + Chart Artwork */}
                  <MarketingHeroArtwork
                    className={
                      isMobileView
                        ? 'w-[126px] h-[88px] -mr-2 shrink-0'
                        : 'w-[196px] h-[126px] shrink-0'
                    }
                  />
                </div>
              </section>

              {/* Overlapping White Rounded Top Sheet with 4 Pastel KPI Tiles */}
              <div
                className={`relative z-10 -mt-5 bg-white ${
                  isMobileView ? 'rounded-t-[24px] px-3 pt-3 pb-2' : 'rounded-t-[28px] px-5 pt-4 pb-4'
                } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
              >
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiStoreSvg className="w-6.5 h-6.5 sm:w-7.5 sm:h-7.5 mb-1" />
                    <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                      {totalPartners.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[9px] sm:text-[10.5px] font-semibold text-slate-700 mt-1.5 leading-tight">
                      Mitra Aktif
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiUsersSvg className="w-6.5 h-6.5 sm:w-7.5 sm:h-7.5 mb-1" />
                    <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                      {totalMembers.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[9px] sm:text-[10.5px] font-semibold text-slate-700 mt-1.5 leading-tight">
                      Member Aktif
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiVoucherPercentSvg className="w-6.5 h-6.5 sm:w-7.5 sm:h-7.5 mb-1" />
                    <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                      {redeemed30d.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                      Voucher Digunakan
                      <br />
                      <span className="text-slate-500 font-medium">(30 Hari)</span>
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
                    <KpiGrowthBarsSvg className="w-6.5 h-6.5 sm:w-7.5 sm:h-7.5 mb-1" />
                    <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                      +{growthPct}%
                    </p>
                    <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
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
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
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
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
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
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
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
