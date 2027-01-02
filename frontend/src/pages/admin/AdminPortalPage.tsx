import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRightCircle,
  BarChart3,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSearch,
  FileText,
  FlaskConical,
  Gift,
  Handshake,
  Home,
  Images,
  Layers,
  Lock,
  Mail,
  Megaphone,
  MessageSquareHeart,
  MessageSquareWarning,
  MoreVertical,
  PlusCircle,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Terminal,
  Ticket,
  TrendingUp,
  User,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import {
  AdminCategoryTileIcon,
  AdminChecklistBarsSvg,
  AdminGearCircleBadge,
  AdminHeroRibbonBg,
  AdminKpiGrowthGreenSvg,
  AdminKpiVoucherCheckSvg,
  AdminMonitorGearSvg,
  AdminOperationsBrand,
  AdminVoucherTrendChart,
} from '../../components/admin/AdminHeroArtwork';
import { AdminPagination, paginateItems } from '../../components/admin/AdminPagination';
import { AdminHeroSlotContext } from '../../components/admin/AdminHeroSlot';
import {
  AdminMembersView,
  type AdminMemberItem,
} from '../../components/admin/AdminMembersView';
import { AdminAuditLogView } from '../../components/admin/AdminAuditLogView';
import { AdminOfferReviewView } from '../../components/admin/AdminOfferReviewView';
import { AdminSupportTicketsView } from '../../components/admin/AdminSupportTicketsView';
import { AdminCategoryManagementView } from '../../components/admin/AdminCategoryManagementView';
import { AdminBannerManagementView } from '../../components/admin/AdminBannerManagementView';
import {
  AdminVoucherMonitoringView,
  type AdminMonitorVoucherRow,
} from '../../components/admin/AdminVoucherMonitoringView';
import {
  AdminRolesAccessView,
  type AdminInternalUserItem,
  type AdminRoleMatrixItem,
  type AdminRolesSummary,
} from '../../components/admin/AdminRolesAccessView';
import { AdminSystemSettingsView } from '../../components/admin/AdminSystemSettingsView';
import { AdminAnalyticsView } from '../../components/admin/AdminAnalyticsView';
import { AdminUserManagementView } from '../../components/admin/AdminUserManagementView';
import { AdminFeatureFlagsView } from '../../components/admin/AdminFeatureFlagsView';
import { AdminSystemLogsView } from '../../components/admin/AdminSystemLogsView';
import {
  AdminPartnerApplicationsView,
  type AdminPartnerRow,
} from '../../components/admin/AdminPartnerApplicationsView';
import { GratozLogo } from '../../components/GratozLogo';
import {
  KpiStoreSvg,
  KpiUsersSvg,
  KpiVoucherPercentSvg,
} from '../../components/marketing/MarketingHeroArtwork';
import { downloadCsv } from '../../components/marketing/MarketingTypes';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  isAdminRole,
  type AdminOverviewResponse,
  type AppFeedback,
  type AuditLogEntry,
  type Category,
  type Offer,
  type SupportTicket,
} from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

type AdminTab =
  | 'dashboard'
  | 'verifikasi'
  | 'mitra'
  | 'program'
  | 'voucher'
  | 'transaksi'
  | 'laporan';

type VerifikasiSubTab = 'offers' | 'tickets' | 'feedbacks';
type ProgramSubTab = 'offers' | 'categories' | 'banners';
type TransaksiSubTab = 'transactions' | 'all_users' | 'members';
type LaporanSubTab = 'analytics' | 'summary' | 'features' | 'audit' | 'system_logs' | 'roles' | 'settings';

type AdminMemberRow = AdminMemberItem;

type AdminVoucherRow = AdminMonitorVoucherRow;

type RoleMatrixRow = AdminRoleMatrixItem;

const CATEGORY_TILE_ORDER = ['daily', 'food', 'fun', 'care', 'travel', 'services', 'learn-events'];

const CATEGORY_TILE_STYLE: Record<
  string,
  { label: string; bg: string; border: string }
> = {
  daily: { label: 'DAILY', bg: 'bg-[#FFF9EB]', border: 'border-[#FCE9BA]' },
  food: { label: 'FOOD', bg: 'bg-[#EEFBF3]', border: 'border-[#D4F3E0]' },
  fun: { label: 'FUN', bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]' },
  care: { label: 'CARE', bg: 'bg-[#EEF6FF]', border: 'border-[#D7E9FF]' },
  travel: { label: 'TRAVEL', bg: 'bg-[#FFF1F3]', border: 'border-[#FCD9DF]' },
  services: { label: 'HOME & SERVICES', bg: 'bg-[#FEFCE8]', border: 'border-[#FEF08A]' },
  'learn-events': { label: 'LEARN & EVENTS', bg: 'bg-[#F5F3FF]', border: 'border-[#DDD6FE]' },
};

export function AdminPortalPage() {
  const { user, loginWithPassword, isMobileView, mobilePreviewMode, unreadNotifications } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isAdmin = isAdminRole(user?.role);
  const isSuperAdmin = user?.role === 'superadmin';
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [verifikasiSub, setVerifikasiSub] = useState<VerifikasiSubTab>('offers');
  const [programSub, setProgramSub] = useState<ProgramSubTab>('offers');
  const [transaksiSub, setTransaksiSub] = useState<TransaksiSubTab>('transactions');
  const [laporanSub, setLaporanSub] = useState<LaporanSubTab>('analytics');
  const [trendMetric, setTrendMetric] = useState<'used' | 'claimed'>('used');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopHeroSlot, setDesktopHeroSlot] = useState<HTMLDivElement | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [vouchers, setVouchers] = useState<AdminVoucherRow[]>([]);
  const [rolesMatrix, setRolesMatrix] = useState<RoleMatrixRow[]>([]);
  const [internalUsers, setInternalUsers] = useState<AdminInternalUserItem[]>([]);
  const [rolesSummary, setRolesSummary] = useState<AdminRolesSummary | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [feedbacks, setFeedbacks] = useState<AppFeedback[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | AppFeedback['status']>('all');
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, string>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const contentTopRef = useRef<HTMLDivElement>(null);
  const [feedbacksPage, setFeedbacksPage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminShowPass, setAdminShowPass] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [ov, cat, of, pt, mb, vc, rm, tk, fb, au] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview'),
        apiRequest<{ categories: Category[] }>('/admin/categories'),
        apiRequest<{ offers: Offer[] }>('/admin/offers'),
        apiRequest<{ partners: AdminPartnerRow[] }>('/admin/partners'),
        apiRequest<{ members: AdminMemberRow[] }>('/admin/members'),
        apiRequest<{ vouchers: AdminVoucherRow[] }>('/admin/vouchers'),
        apiRequest<{
          matrix: RoleMatrixRow[];
          internal_users?: AdminInternalUserItem[];
          summary?: AdminRolesSummary;
        }>('/admin/roles-matrix'),
        apiRequest<{ tickets: SupportTicket[] }>('/admin/support-tickets'),
        apiRequest<{ feedbacks: AppFeedback[] }>('/admin/feedbacks'),
        apiRequest<{ audit_logs: AuditLogEntry[] }>('/admin/audit-logs'),
      ]);
      setOverview(ov);
      setCategories(cat.categories);
      setOffers(of.offers);
      setPartners(pt.partners);
      setMembers(mb.members);
      setVouchers(vc.vouchers);
      setRolesMatrix(rm.matrix);
      setInternalUsers(rm.internal_users || []);
      setRolesSummary(rm.summary || null);
      setTickets(tk.tickets);
      setFeedbacks(fb.feedbacks || []);
      setAuditLogs(au.audit_logs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Admin GRATOZ', 'error');
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const categoryTiles = useMemo(() => {
    if (overview?.category_partner_counts?.length) {
      return overview.category_partner_counts;
    }
    const sorted = [...categories].sort((a, b) => {
      const ia = CATEGORY_TILE_ORDER.indexOf(a.slug);
      const ib = CATEGORY_TILE_ORDER.indexOf(b.slug);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return sorted.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      status: c.status,
      partners_count: 0,
    }));
  }, [overview, categories]);

  const usedVouchers = useMemo(
    () => vouchers.filter((v) => v.status === 'used'),
    [vouchers]
  );

  if (!isAdmin) {
    const handleAdminLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoggingIn(true);
      try {
        const logged = await loginWithPassword(adminEmail, adminPass);
        showToast(`Masuk sebagai ${logged.name}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Login admin gagal', 'error');
      } finally {
        setLoggingIn(false);
      }
    };

    if (isMobileView) {
      return (
        <div className="relative flex-1 min-h-full w-full flex flex-col justify-between text-white overflow-hidden bg-slate-950">
          <img
            src="/images/kopi-susu.jpg"
            alt="Admin Operasional GRATOZ"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-x-0 top-0 h-60 bg-gradient-to-b from-slate-950/90 via-slate-950/65 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-slate-950/95 via-slate-950/85 to-transparent" />

          <div className="relative z-20 flex flex-col">
            <div className="px-4 pt-4">
              <Link
                to="/"
                className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/45 hover:bg-slate-950/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </Link>
            </div>

            <div className="px-6 pt-5 text-center flex flex-col items-center">
              <GratozLogo dark hero />
              <span className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold uppercase tracking-widest text-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Operasional
              </span>
              <p className="mt-2.5 text-[14px] font-medium leading-snug text-white/90 max-w-[265px] drop-shadow-xs">
                Moderasi penawaran, pemantauan FOOD & FUN, dan jejak audit sistem.
              </p>
            </div>
          </div>

          <div className="relative z-10 px-4 pb-5 pt-4 space-y-3">
            <form
              onSubmit={handleAdminLogin}
              className="gratoz-pop bg-white/95 backdrop-blur-md text-slate-900 rounded-[28px] p-5 space-y-3.5 shadow-2xl border border-white/40"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto" />
              <div className="flex items-center gap-2.5 pt-0.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-base font-extrabold text-slate-900 leading-tight">
                    Masuk Admin GRATOZ
                  </h1>
                  <p className="text-[11px] text-slate-500">
                    Gunakan kredensial Admin Operasional
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Admin</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Email akun admin"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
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
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="gratoz-press w-full py-3.5 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-sm shadow-lg shadow-emerald-950/25 cursor-pointer transition"
              >
                {loggingIn ? 'Memverifikasi...' : 'Masuk Admin GRATOZ'}
              </button>
            </form>

            <p className="text-center text-[11px] text-white/70">
              Akses terbatas hanya untuk tim Admin Operasional GRATOZ.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="relative flex-1 min-h-[calc(100vh-73px)] w-full overflow-hidden flex items-center"
        style={{
          background:
            'radial-gradient(ellipse 65% 58% at 18% 18%, #E6F9EE 0%, rgba(230,249,238,0) 65%), radial-gradient(ellipse 52% 48% at 88% 15%, #FEF9C3 0%, rgba(254,249,195,0) 62%), linear-gradient(150deg, #F6FCF8 0%, #EEF6F2 55%, #E7F3EC 100%)',
        }}
      >
        {/* Subtle decorative emerald grid lines */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full opacity-[0.045] pointer-events-none"
        >
          <defs>
            <pattern id="admLoginGrid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#044B2F" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#admLoginGrid)" />
        </svg>

        {/* Soft glowing emerald orbs */}
        <div
          aria-hidden="true"
          className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#16A34A]/12 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-12 left-[22%] w-[320px] h-[320px] rounded-full bg-[#FACC15]/14 blur-3xl pointer-events-none"
        />

        {/* Sweeping Bottom Green + Lime + Golden-Yellow Wave */}
        <div className="absolute inset-x-0 bottom-0 h-[104px] pointer-events-none z-10 overflow-hidden">
          <svg
            viewBox="0 0 1440 120"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <path d="M0 36C125 14 235 46 390 120H0V36Z" fill="#FFD23F" />
            <path d="M0 64C150 38 300 72 520 96C800 126 1120 34 1440 6V120H0V64Z" fill="#0B8A4B" />
            <path d="M620 120C890 88 1170 46 1440 18V120H620Z" fill="#4ADE80" fillOpacity="0.35" />
            <path d="M840 120C1060 94 1260 64 1440 42V120H840Z" fill="#045A38" fillOpacity="0.65" />
          </svg>
          <ShieldCheck className="w-12 h-12 text-white/30 absolute right-10 bottom-3.5" />
        </div>

        {/* Main 2-Column Content */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-8 py-12 pb-24 grid grid-cols-12 gap-10 items-center">
          {/* Left Command Center Showcase */}
          <div className="col-span-6 lg:col-span-7 space-y-6">
            <Link
              to="/"
              className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-xs font-extrabold shadow-2xs backdrop-blur-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Katalog Publik</span>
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
                  Operations
                </span>
              </div>

              <div>
                <span className="inline-flex items-center gap-2 px-4.5 py-1.5 rounded-full bg-[#0B6B43] text-white text-[13.5px] font-extrabold shadow-sm">
                  <ShieldCheck className="w-4.5 h-4.5" />
                  <span>Admin Operasional</span>
                </span>
              </div>

              <h1 className="text-[36px] xl:text-[44px] font-black text-[#033A24] tracking-tight leading-[1.08] max-w-xl pt-1">
                Tata Kelola &amp; Moderasi Ekosistem GRATOZ
              </h1>
              <p className="text-[15.5px] font-medium text-slate-700 leading-relaxed max-w-lg">
                Pusat kontrol operasional terpadu untuk menjaga kualitas program gratis, validasi mitra, penanganan keluhan, serta keamanan sistem.
              </p>
            </div>

            {/* 3 Frosted Feature Cards */}
            <div className="grid grid-cols-3 gap-3.5 max-w-xl pt-1">
              {[
                {
                  icon: ClipboardCheck,
                  title: 'Moderasi Program',
                  desc: 'Validasi penawaran & prinsip gratis.',
                },
                {
                  icon: Store,
                  title: 'Aktivasi Mitra',
                  desc: 'Verifikasi dokumen & cabang usaha.',
                },
                {
                  icon: FileSearch,
                  title: 'Audit & Keamanan',
                  desc: 'Pantau seluruh log aktivitas sistem.',
                },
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
              onSubmit={handleAdminLogin}
              className="gratoz-pop w-full max-w-[465px] bg-white rounded-[32px] border border-white/95 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] p-9 space-y-5"
            >
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] text-white flex items-center justify-center shadow-lg shadow-emerald-900/25">
                  <ShieldCheck className="w-9 h-9" />
                </div>
                <h2 className="text-[28px] font-black text-[#044B2F] tracking-tight leading-tight pt-1">
                  Masuk Admin GRATOZ
                </h2>
                <p className="text-[13.5px] text-slate-600 font-medium">
                  Masukkan kredensial Admin Operasional Anda.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Email Admin</label>
                  <div className="relative">
                    <Mail className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="Email akun admin"
                      className="w-full pl-12 pr-5 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Kata Sandi</label>
                  <div className="relative">
                    <Lock className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={adminShowPass ? 'text' : 'password'}
                      required
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                    <button
                      type="button"
                      onClick={() => setAdminShowPass((v) => !v)}
                      aria-label={adminShowPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {adminShowPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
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
                <span>{loggingIn ? 'Memverifikasi...' : 'Masuk Admin GRATOZ'}</span>
              </button>

              <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3 flex items-start gap-2.5 text-[11.5px] text-slate-700 leading-snug">
                <Lock className="w-4 h-4 text-[#0A6A42] shrink-0 mt-0.5" />
                <span>
                  Akses terbatas khusus akun <strong>Admin Operasional GRATOZ</strong>. Seluruh aktivitas terekam pada Jejak Audit.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const moderate = async (
    offerId: number,
    action: 'approve_publish' | 'request_revision' | 'pause' | 'close',
    customReason?: string
  ) => {
    const reason =
      customReason?.trim() ||
      (action === 'request_revision'
        ? 'Mohon perjelas ketentuan jam berlaku dan pastikan tidak ada syarat pembelian terselubung.'
        : 'Memenuhi prinsip manfaat gratis GRATOZ.');

    try {
      const res = await apiRequest<{ message: string }>(`/admin/offers/${offerId}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ action, reason }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Moderasi gagal', 'error');
    }
  };

  const updateFeedbackStatus = async (feedbackId: number, status: AppFeedback['status']) => {
    try {
      const note = feedbackNotes[feedbackId];
      const res = await apiRequest<{ message: string; feedback: AppFeedback }>(
        `/admin/feedbacks/${feedbackId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            admin_note: note !== undefined ? note : undefined,
          }),
        }
      );
      setFeedbacks((prev) => prev.map((f) => (f.id === feedbackId ? res.feedback : f)));
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui masukan', 'error');
    }
  };

  const toggleCategoryStatus = async (
    cat: Category,
    nextStatus: 'active' | 'coming_soon',
    customNote?: string
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/categories/${cat.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: nextStatus,
          activation_note:
            customNote?.trim() ||
            (nextStatus === 'active'
              ? `Diaktifkan dari Konsol Admin pada ${new Date().toLocaleDateString('id-ID')}`
              : 'Ditahan sementara pada tahap Segera Hadir'),
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status kategori', 'error');
    }
  };

  const toggleFlagVoucher = async (
    v: AdminVoucherRow,
    isFlagged: boolean,
    reason: string | null
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/vouchers/${v.id}/flag`, {
        method: 'POST',
        body: JSON.stringify({
          is_flagged: isFlagged,
          flag_reason: isFlagged ? reason || 'Tinjauan kepatuhan klaim / no-show' : null,
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui penandaan voucher', 'error');
    }
  };

  const handleExportReport = () => {
    if (!overview) {
      showToast('Data laporan belum siap dimuat.', 'info');
      return;
    }
    const kpiData = overview.kpi;
    const rows: (string | number)[][] = [
      ['Ringkasan KPI', 'Mitra Aktif', kpiData.active_partners],
      ['Ringkasan KPI', 'Mitra Menunggu Persetujuan', kpiData.pending_partners_count ?? 0],
      ['Ringkasan KPI', 'Member Terdaftar', kpiData.total_members],
      ['Ringkasan KPI', 'Pertumbuhan Member 30 Hari (%)', `${kpiData.member_growth_pct ?? 0}%`],
      ['Ringkasan KPI', 'Program Aktif', kpiData.active_offers],
      ['Ringkasan KPI', 'Program Menunggu Review', kpiData.pending_review_offers],
      ['Ringkasan KPI', 'Voucher Terbit', kpiData.total_claims],
      ['Ringkasan KPI', 'Voucher Digunakan', kpiData.redeemed_count],
      ['Ringkasan KPI', 'Redemption Rate (%)', `${kpiData.redemption_rate}%`],
      ['Ringkasan KPI', 'No-Show', kpiData.no_show_count],
      ['Ringkasan KPI', 'Transaksi Tambahan Sukarela (Rp)', kpiData.voluntary_upsell_total],
      ['Ringkasan KPI', 'Tiket Terbuka', kpiData.open_tickets_count],
      ['Ringkasan KPI', 'Masukan Baru', kpiData.new_feedbacks_count ?? 0],
      ...categoryTiles.map((c) => ['Mitra per Kategori', c.name, c.partners_count]),
      ...(overview.daily_voucher_trend || []).map((d) => [
        `Tren Voucher (${d.date})`,
        `Terbit: ${d.claimed} / Digunakan: ${d.used}`,
        d.used,
      ]),
    ];
    downloadCsv(`laporan-admin-gratoz-${new Date().toISOString().slice(0, 10)}.csv`, ['Bagian', 'Indikator', 'Nilai'], rows);
    showToast('Laporan operasional Admin berhasil diunduh (CSV).', 'success');
  };

  const kpi = overview?.kpi;
  const activePartners = kpi?.active_partners ?? 0;
  const totalMembers = kpi?.total_members ?? 0;
  const totalClaims = kpi?.total_claims ?? 0;
  const redeemedCount = kpi?.redeemed_count ?? 0;
  const memberGrowthPct = kpi?.member_growth_pct ?? 0;

  const pendingReviewOffers = kpi?.pending_review_offers ?? 0;
  const pendingPartners = kpi?.pending_partners_count ?? partners.filter((p) => p.status === 'pending').length;
  const revisionOffers = kpi?.revision_offers_count ?? offers.filter((o) => o.status === 'revision').length;
  const openTickets = kpi?.open_tickets_count ?? tickets.filter((t) => t.status === 'open').length;
  const newFeedbacks = kpi?.new_feedbacks_count ?? feedbacks.filter((f) => f.status === 'new').length;

  const totalPendingTasks = pendingReviewOffers + pendingPartners + openTickets + newFeedbacks;

  const primaryTabs: { id: AdminTab; label: string; icon: typeof Home }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'verifikasi', label: 'Verifikasi', icon: ShieldCheck },
    { id: 'mitra', label: 'Mitra', icon: Store },
    { id: 'program', label: 'Program', icon: Gift },
    { id: 'voucher', label: 'Voucher', icon: Ticket },
    { id: 'transaksi', label: 'Transaksi', icon: ArrowLeftRight },
    { id: 'laporan', label: 'Laporan', icon: BarChart3 },
  ];

  const operationalRows = overview?.operational_status ?? [
    { key: 'system', label: 'Sistem & Layanan', status: 'Normal' },
    { key: 'voucher', label: 'Layanan Voucher', status: 'Aktif' },
    { key: 'partnership', label: 'Kemitraan', status: 'Aktif' },
    { key: 'sync', label: 'Sinkronisasi Data', status: 'Normal' },
  ];

  const statusIconMap: Record<string, typeof CheckCircle2> = {
    system: CheckCircle2,
    voucher: Ticket,
    partnership: Handshake,
    sync: Database,
  };

  const todayActivityRows = [
    {
      label: 'Pendaftaran mitra baru',
      count: kpi?.today_new_partners ?? 0,
      icon: UserPlus,
      onClick: () => setTab('mitra'),
    },
    {
      label: 'Program menunggu review',
      count: pendingReviewOffers,
      icon: FileText,
      onClick: () => {
        setVerifikasiSub('offers');
        setTab('verifikasi');
      },
    },
    {
      label: 'Penawaran perlu revisi',
      count: revisionOffers,
      icon: ClipboardCheck,
      onClick: () => {
        setVerifikasiSub('offers');
        setTab('verifikasi');
      },
    },
    {
      label: 'Voucher digunakan',
      count: kpi?.today_redeemed_count ?? 0,
      icon: Ticket,
      onClick: () => setTab('voucher'),
    },
  ];

  const taskApprovalRows = [
    {
      label: 'Program menunggu validasi',
      count: pendingReviewOffers,
      onClick: () => {
        setVerifikasiSub('offers');
        setTab('verifikasi');
      },
    },
    {
      label: 'Mitra menunggu persetujuan',
      count: pendingPartners,
      onClick: () => setTab('mitra'),
    },
    {
      label: 'Tiket bantuan terbuka',
      count: openTickets,
      onClick: () => {
        setVerifikasiSub('tickets');
        setTab('verifikasi');
      },
    },
    {
      label: 'Masukan & saran baru',
      count: newFeedbacks,
      onClick: () => {
        setVerifikasiSub('feedbacks');
        setTab('verifikasi');
      },
    },
  ];

  const quickActions = [
    {
      label: 'Registrasi Mitra',
      icon: PlusCircle,
      onClick: () => navigate('/marketing'),
    },
    {
      label: 'Buat Program',
      icon: Gift,
      onClick: () => {
        setProgramSub('offers');
        setTab('program');
      },
    },
    {
      label: 'Kelola Voucher',
      icon: Ticket,
      onClick: () => setTab('voucher'),
    },
    {
      label: 'Buat Kampanye',
      icon: Megaphone,
      onClick: () => navigate('/marketing'),
    },
    {
      label: 'Unduh Laporan',
      icon: FileText,
      onClick: handleExportReport,
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F7F5]">
      {/* Tailored Mobile Sticky Top Bar with Left 2-Line Sidebar Toggle */}
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Buka menu sidebar Admin"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
            >
              {drawerOpen ? (
                <X className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M4 8.5H20"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M4 15.5H20"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>

            <AdminOperationsBrand compact />
          </div>

          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <AdminGearCircleBadge size={22} />
            <span className="text-[11.5px] font-extrabold text-slate-900 truncate">
              Admin Operasional
            </span>
          </div>
        </header>
      )}

      {/* Desktop Sub-Header: ← GRATOZ [Operations] | (icon) Admin Operasional   ⋮ */}
      {!isMobileView && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 h-14 shrink-0">
          <div className="max-w-7xl mx-auto px-6 h-full flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (tab === 'dashboard' ? navigate('/') : setTab('dashboard'))}
                aria-label="Kembali"
                className="w-9 h-9 -ml-1 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
              </button>
              <AdminOperationsBrand compact />
              <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 min-w-0">
                <AdminGearCircleBadge size={30} />
                <span className="text-[18px] font-extrabold text-slate-900 tracking-tight truncate">
                  Admin Operasional
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/marketing"
                className="hidden lg:inline-flex px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-[11px] font-extrabold transition"
              >
                Marketing →
              </Link>
              <Link
                to="/management"
                className="hidden lg:inline-flex px-3 py-1.5 rounded-full bg-[#FFD23F]/85 hover:bg-[#FFD23F] text-slate-950 text-[11px] font-extrabold transition"
              >
                Management →
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                aria-label="Menu lainnya Admin"
                className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Wrapper */}
      <AdminHeroSlotContext.Provider value={!isMobileView ? desktopHeroSlot : null}>
      <div className={`mx-auto w-full flex-1 ${isMobileView ? 'max-w-6xl pb-4' : 'max-w-7xl px-6 py-4 space-y-3.5'}`}>
        {/* Emerald Ribbon Hero + Overlapping Rounded White 7-Tab Navigation Card */}
        {isMobileView ? (
          tab === 'mitra' ? null : (
            <div className="rounded-none">
              <section
                className="relative overflow-hidden text-white px-3.5 pt-3.5 pb-7"
                style={{
                  background:
                    'linear-gradient(122deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
                }}
              >
                <AdminHeroRibbonBg />

                <div className="relative z-10 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                      <AdminMonitorGearSvg className="w-10 h-10" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h1 className="text-[14.5px] font-extrabold leading-tight tracking-tight text-white drop-shadow-2xs">
                        Dashboard Admin Operasional
                      </h1>
                      <p className="text-[9.5px] leading-[1.3] text-emerald-50/92 max-w-md">
                        Pusat kontrol operasional GRATOZ: verifikasi, program, mitra, voucher, transaksi, dan layanan.
                      </p>
                    </div>
                  </div>
                  <AdminChecklistBarsSvg className="w-[78px] h-[56px] -mr-1 shrink-0" />
                </div>
              </section>

              <div className="relative z-10 -mt-5 bg-white border-b border-slate-200/75 rounded-t-[20px] px-2 pt-2 pb-2 shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]">
                <div className="flex items-stretch gap-1 overflow-x-auto no-scrollbar">
                  {primaryTabs.map((t) => {
                    const Icon = t.icon;
                    const active = tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={`gratoz-press flex flex-col items-center justify-center gap-1 rounded-xl transition cursor-pointer min-w-[54px] flex-1 py-2 px-1 ${
                          active
                            ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-sm shadow-emerald-900/20'
                            : 'bg-white text-slate-700 hover:bg-emerald-50/70'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                        <span className="text-[9px] font-bold leading-none whitespace-nowrap">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )
        ) : (() => {
          const hasChildHero =
            tab === 'mitra' ||
            tab === 'voucher' ||
            (tab === 'verifikasi' && (verifikasiSub === 'offers' || verifikasiSub === 'tickets')) ||
            (tab === 'program' && (programSub === 'offers' || programSub === 'categories')) ||
            (tab === 'transaksi' && transaksiSub === 'members') ||
            (tab === 'laporan' && (laporanSub === 'roles' || laporanSub === 'audit' || laporanSub === 'settings'));

          return (
            <div className="space-y-3">
              {/* Single consistent desktop Hero Banner slot (child hero portals here when active) */}
              <div
                ref={setDesktopHeroSlot}
                className="min-h-[118px] [&>section]:min-h-[118px] [&>section]:rounded-[22px]"
              >
                {!hasChildHero && (
                  <section
                    className="relative overflow-hidden rounded-[22px] text-white px-8 py-4.5 min-h-[108px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)]"
                    style={{
                      background:
                        'linear-gradient(114deg, #035A36 0%, #077E49 46%, #11A057 80%, #1CB65A 100%)',
                    }}
                  >
                    <AdminHeroRibbonBg />
                    <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
                      <AdminMonitorGearSvg className="w-[62px] h-[62px] shrink-0" />
                      <span className="h-[58px] w-px bg-white/38 shrink-0" aria-hidden="true" />
                      <div className="min-w-0 space-y-1">
                        <h1 className="text-[30px] font-black leading-tight tracking-tight text-white">
                          Dashboard Admin Operasional
                        </h1>
                        <p className="text-[14px] text-emerald-50/95 font-medium leading-snug">
                          Pusat kontrol operasional GRATOZ: verifikasi, program, mitra, voucher, transaksi, dan layanan.
                        </p>
                      </div>
                    </div>
                    <AdminChecklistBarsSvg className="relative z-10 w-[132px] h-[90px] shrink-0 mr-1" />
                  </section>
                )}
              </div>

              {/* Desktop 7 Pill Navigation Tabs — ALWAYS directly BELOW the hero banner */}
              <div className="grid grid-cols-7 gap-2.5">
                {primaryTabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`gratoz-press flex items-center justify-center gap-2 rounded-full py-2.5 px-3 transition cursor-pointer shadow-2xs ${
                        active
                          ? 'bg-[#0B6B43] text-white shadow-sm'
                          : 'bg-white border border-slate-200/85 text-slate-800 hover:bg-emerald-50/70'
                      }`}
                    >
                      <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                      <span className="text-[13px] font-extrabold leading-none whitespace-nowrap">
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Content Body */}
        <div
          ref={contentTopRef}
          className={
            isMobileView
              ? tab === 'mitra'
                ? 'scroll-mt-14'
                : 'px-3 pt-3 space-y-3 scroll-mt-14'
              : 'space-y-4 scroll-mt-20'
          }
        >
          {/* =================== DASHBOARD TAB (Matches Uploaded Reference Image) =================== */}
          {tab === 'dashboard' && (
            isMobileView ? (
            <div key="adm-dashboard-mobile" className="gratoz-page-enter space-y-3">
              {/* Row 1: 5 Pastel KPI Tiles */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] text-center flex flex-col items-center justify-center min-w-[70px] flex-1 px-1 py-2.5">
                  <KpiStoreSvg className="w-6 h-6 mb-1" />
                  <p className="text-[14px] font-extrabold text-slate-900 leading-none tracking-tight">{activePartners.toLocaleString('id-ID')}</p>
                  <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-tight">Mitra Aktif</p>
                </div>
                <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] text-center flex flex-col items-center justify-center min-w-[70px] flex-1 px-1 py-2.5">
                  <KpiUsersSvg className="w-6 h-6 mb-1" />
                  <p className="text-[14px] font-extrabold text-slate-900 leading-none tracking-tight">{totalMembers.toLocaleString('id-ID')}</p>
                  <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-tight">Member</p>
                </div>
                <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] text-center flex flex-col items-center justify-center min-w-[70px] flex-1 px-1 py-2.5">
                  <KpiVoucherPercentSvg className="w-6 h-6 mb-1" />
                  <p className="text-[14px] font-extrabold text-slate-900 leading-none tracking-tight">{totalClaims.toLocaleString('id-ID')}</p>
                  <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-tight">Voucher Terbit</p>
                </div>
                <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] text-center flex flex-col items-center justify-center min-w-[70px] flex-1 px-1 py-2.5">
                  <AdminKpiVoucherCheckSvg className="w-6 h-6 mb-1" />
                  <p className="text-[14px] font-extrabold text-slate-900 leading-none tracking-tight">{redeemedCount.toLocaleString('id-ID')}</p>
                  <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-tight">Voucher Digunakan</p>
                </div>
                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] text-center flex flex-col items-center justify-center min-w-[72px] flex-1 px-1 py-2.5">
                  <AdminKpiGrowthGreenSvg className="w-6 h-6 mb-1" />
                  <p className="text-[14px] font-extrabold text-slate-900 leading-none tracking-tight">{memberGrowthPct >= 0 ? `+${memberGrowthPct}%` : `${memberGrowthPct}%`}</p>
                  <p className="text-[8.5px] font-semibold text-slate-700 mt-1.5 leading-tight">Pertumbuhan Member</p>
                </div>
              </div>

              <div className="grid gap-3 grid-cols-1">
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-2"><Clock className="w-4 h-4 text-[#0B7A4B]" />Aktivitas Hari Ini</h2>
                  <div className="divide-y divide-slate-100">
                    {todayActivityRows.map((row) => {
                      const Icon = row.icon;
                      return (
                        <button key={row.label} type="button" onClick={row.onClick} className="w-full py-2 flex items-center gap-2.5 text-left hover:bg-emerald-50/45 rounded-xl px-1.5 cursor-pointer transition">
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="min-w-[30px] h-6 px-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-extrabold text-slate-900 inline-flex items-center justify-center shrink-0">{row.count}</span>
                          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">{row.label}</span>
                          <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-2"><Layers className="w-4 h-4 text-[#0B7A4B]" />Status Operasional</h2>
                  <div className="divide-y divide-slate-100">
                    {operationalRows.map((item) => {
                      const Icon = statusIconMap[item.key] || CheckCircle2;
                      return (
                        <div key={item.key} className="py-2 flex items-center gap-2.5 px-1.5">
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">{item.label}</span>
                          <span className="px-3 py-0.5 rounded-full bg-[#E6F7ED] border border-[#C6EDD6] text-[#0B7A4B] text-[10.5px] font-extrabold shrink-0">{item.status}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 min-w-0"><TrendingUp className="w-4 h-4 text-[#0B7A4B] shrink-0" /><span className="truncate">Tren Penggunaan Voucher (30 Hari)</span></h2>
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[9.5px] font-bold shrink-0">
                      <button type="button" onClick={() => setTrendMetric('used')} className={`px-2 py-0.5 rounded-md cursor-pointer transition ${trendMetric === 'used' ? 'bg-white text-[#044B2F] shadow-2xs' : 'text-slate-500'}`}>Pakai</button>
                      <button type="button" onClick={() => setTrendMetric('claimed')} className={`px-2 py-0.5 rounded-md cursor-pointer transition ${trendMetric === 'claimed' ? 'bg-white text-[#044B2F] shadow-2xs' : 'text-slate-500'}`}>Terbit</button>
                    </div>
                  </div>
                  <AdminVoucherTrendChart data={overview?.daily_voucher_trend || []} metric={trendMetric} />
                </section>
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"><ClipboardCheck className="w-4 h-4 text-[#0B7A4B]" />Tugas &amp; Persetujuan</h2>
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-500 text-white text-[10.5px] font-extrabold inline-flex items-center justify-center shadow-2xs">{totalPendingTasks}</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {taskApprovalRows.map((row) => (
                      <button key={row.label} type="button" onClick={row.onClick} className="w-full py-2.5 flex items-center gap-2 text-left hover:bg-amber-50/45 rounded-xl px-1.5 cursor-pointer transition">
                        <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">{row.label}</span>
                        <span className={`min-w-[24px] h-6 px-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 ${row.count > 0 ? 'bg-[#FEF3C7] text-amber-900 border border-[#FDE68A]' : 'bg-slate-100 text-slate-500'}`}>{row.count}</span>
                        <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"><Layers className="w-4 h-4 text-[#0B7A4B]" />Ringkasan Kategori Mitra Aktif</h2>
                  <button type="button" onClick={() => { setProgramSub('categories'); setTab('program'); }} className="text-[11px] font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 hover:underline cursor-pointer shrink-0">Lihat Semua <ChevronRight className="w-3.5 h-3.5" /></button>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {categoryTiles.map((cat) => {
                    const style = CATEGORY_TILE_STYLE[cat.slug] || { label: cat.name, bg: 'bg-slate-50', border: 'border-slate-200' };
                    return (
                      <button key={cat.slug} type="button" onClick={() => { setProgramSub('categories'); setTab('program'); }} className={`gratoz-press rounded-2xl border ${style.bg} ${style.border} px-1.5 py-2.5 flex flex-col items-center justify-center text-center gap-1 cursor-pointer transition hover:brightness-[0.98] min-w-[66px] shrink-0`}>
                        <AdminCategoryTileIcon slug={cat.slug} className="w-5 h-5" />
                        <span className="text-[8.5px] font-extrabold text-slate-700 leading-[1.15] tracking-tight min-h-[19px] flex items-center justify-center">{style.label}</span>
                        <span className="text-sm font-extrabold text-slate-900 leading-none">{cat.partners_count.toLocaleString('id-ID')}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="grid grid-cols-5 gap-1.5">
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button key={act.label} type="button" onClick={act.onClick} className="gratoz-press bg-white hover:bg-emerald-50/55 rounded-2xl border border-slate-200/85 shadow-2xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition py-2.5 px-1">
                      <Icon className="w-5 h-5 text-[#0B7A4B]" />
                      <span className="text-[8.5px] font-extrabold text-slate-800 leading-[1.15]">{act.label}</span>
                    </button>
                  );
                })}
              </section>
            </div>
            ) : (
            <div key="adm-dashboard-desktop" className="gratoz-page-enter space-y-3.5">
              {/* Row 1: 5 Horizontal Pastel KPI Tiles */}
              <div className="grid grid-cols-5 gap-3">
                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                  <KpiStoreSvg className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[26px] font-black text-slate-900 leading-none tabular-nums">
                      {activePartners.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                      Mitra Aktif
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                  <KpiUsersSvg className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[26px] font-black text-slate-900 leading-none tabular-nums">
                      {totalMembers.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                      Member
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                  <KpiVoucherPercentSvg className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[26px] font-black text-slate-900 leading-none tabular-nums">
                      {totalClaims.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                      Voucher Terbit
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                  <AdminKpiVoucherCheckSvg className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[26px] font-black text-slate-900 leading-none tabular-nums">
                      {redeemedCount.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                      Voucher Digunakan
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                  <AdminKpiGrowthGreenSvg className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[26px] font-black text-slate-900 leading-none tabular-nums">
                      {memberGrowthPct >= 0 ? `+${memberGrowthPct}%` : `${memberGrowthPct}%`}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                      Pertumbuhan Member
                    </p>
                  </div>
                </div>
              </div>

              {/* Row 2: 4-Column Analytics Grid */}
              <div className="grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.22fr)_minmax(0,0.88fr)_minmax(0,0.95fr)] gap-3 items-stretch">
                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-[14.5px] font-black text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Aktivitas Hari Ini</span>
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {todayActivityRows.map((row) => {
                      const Icon = row.icon;
                      return (
                        <button
                          key={row.label}
                          type="button"
                          onClick={row.onClick}
                          className="w-full py-2 flex items-center gap-2 text-left hover:bg-emerald-50/45 rounded-xl px-1 cursor-pointer transition"
                        >
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="min-w-[28px] h-6 px-1.5 rounded-lg bg-emerald-50/60 border border-emerald-100 text-[12px] font-black text-slate-900 inline-flex items-center justify-center shrink-0 tabular-nums">
                            {row.count}
                          </span>
                          <span className="flex-1 min-w-0 text-[11.5px] font-semibold text-slate-700 truncate">
                            {row.label}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 space-y-2 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14px] font-black text-slate-900 flex items-center gap-1.5 min-w-0">
                      <TrendingUp className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Tren Voucher (30 Hari)</span>
                    </h2>
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold shrink-0">
                      <button
                        type="button"
                        onClick={() => setTrendMetric('used')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                          trendMetric === 'used' ? 'bg-white text-[#044B2F] shadow-2xs' : 'text-slate-500'
                        }`}
                      >
                        Pakai
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrendMetric('claimed')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                          trendMetric === 'claimed' ? 'bg-white text-[#044B2F] shadow-2xs' : 'text-slate-500'
                        }`}
                      >
                        Terbit
                      </button>
                    </div>
                  </div>
                  <AdminVoucherTrendChart
                    data={overview?.daily_voucher_trend || []}
                    metric={trendMetric}
                  />
                </section>

                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-[14.5px] font-black text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Status Operasional</span>
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {operationalRows.map((item) => {
                      const Icon = statusIconMap[item.key] || CheckCircle2;
                      return (
                        <div key={item.key} className="py-2 flex items-center gap-2 px-0.5">
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="flex-1 min-w-0 text-[11.5px] font-semibold text-slate-700 truncate">
                            {item.label}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7ED] border border-[#C6EDD6] text-[#0B7A4B] text-[10px] font-extrabold shrink-0">
                            {item.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14.5px] font-black text-slate-900 flex items-center gap-1.5 min-w-0">
                      <ClipboardCheck className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Tugas &amp; Persetujuan</span>
                    </h2>
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-extrabold inline-flex items-center justify-center shadow-2xs shrink-0">
                      {totalPendingTasks}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {taskApprovalRows.map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={row.onClick}
                        className="w-full py-2 flex items-center gap-2 text-left hover:bg-amber-50/45 rounded-xl px-1 cursor-pointer transition"
                      >
                        <span className="flex-1 min-w-0 text-[11.5px] font-semibold text-slate-700 truncate">
                          {row.label}
                        </span>
                        <span
                          className={`min-w-[24px] h-5.5 px-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums ${
                            row.count > 0
                              ? 'bg-[#FEF3C7] text-amber-900 border border-[#FDE68A]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {row.count}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Row 3: Ringkasan Kategori (Left) + 5 Quick Actions Card (Right) */}
              <div className="grid grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] gap-3 items-stretch">
                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14.5px] font-black text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4.5 h-4.5 text-[#0B7A4B]" />
                      Ringkasan Kategori Mitra Aktif
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setProgramSub('categories');
                        setTab('program');
                      }}
                      className="text-[12px] font-extrabold text-[#0B7A4B] inline-flex items-center gap-0.5 hover:underline cursor-pointer shrink-0"
                    >
                      Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {categoryTiles.map((cat) => {
                      const style = CATEGORY_TILE_STYLE[cat.slug] || {
                        label: cat.name,
                        bg: 'bg-slate-50',
                        border: 'border-slate-200',
                      };
                      return (
                        <button
                          key={cat.slug}
                          type="button"
                          onClick={() => {
                            setProgramSub('categories');
                            setTab('program');
                          }}
                          className={`gratoz-press rounded-2xl border ${style.bg} ${style.border} px-1.5 py-2.5 flex flex-col items-center justify-center text-center gap-1 cursor-pointer transition hover:brightness-[0.98]`}
                        >
                          <AdminCategoryTileIcon slug={cat.slug} className="w-6 h-6" />
                          <span className="text-[9px] font-extrabold text-slate-700 leading-[1.12] tracking-tight min-h-[20px] flex items-center justify-center">
                            {style.label}
                          </span>
                          <span className="text-[16px] font-black text-slate-900 leading-none tabular-nums">
                            {cat.partners_count.toLocaleString('id-ID')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 grid grid-cols-5 gap-2 items-stretch">
                  {quickActions.map((act) => {
                    const Icon = act.icon;
                    return (
                      <button
                        key={act.label}
                        type="button"
                        onClick={act.onClick}
                        className="gratoz-press rounded-2xl bg-[#F4FBF7] hover:bg-[#E6F5EE] border border-emerald-100/90 py-3 px-1.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition"
                      >
                        <Icon className="w-7 h-7 text-[#0B7A4B] stroke-[1.9]" />
                        <span className="text-[11px] font-extrabold text-slate-800 leading-tight">
                          {act.label}
                        </span>
                      </button>
                    );
                  })}
                </section>
              </div>

              {/* Desktop Bottom Dark-Emerald Navigation Dock */}
              <nav
                aria-label="Navigasi Cepat Admin"
                className="rounded-full bg-[#0B6B43] px-3 py-1.5 grid grid-cols-5 gap-2 shadow-md text-white"
              >
                <button
                  type="button"
                  onClick={() => setTab('dashboard')}
                  className="gratoz-press rounded-full bg-[#16A34A] py-2 px-4 flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-extrabold cursor-pointer transition shadow-xs"
                >
                  <Home className="w-5 h-5" />
                  <span>Beranda</span>
                </button>
                <Link
                  to="/notifications"
                  className="rounded-full hover:bg-white/10 py-2 px-4 flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold transition relative"
                >
                  <span className="relative">
                    <Bell className="w-5 h-5" />
                    {unreadNotifications > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#0B6B43] absolute -top-0.5 -right-1" />
                    )}
                  </span>
                  <span>Notifikasi{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setTab('verifikasi')}
                  className="rounded-full hover:bg-white/10 py-2 px-4 flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold cursor-pointer transition"
                >
                  <PlusCircle className="w-5 h-5" />
                  <span>Tugas Saya</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgramSub('categories');
                    setTab('program');
                  }}
                  className="rounded-full hover:bg-white/10 py-2 px-4 flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold cursor-pointer transition"
                >
                  <Bookmark className="w-5 h-5" />
                  <span>Panduan</span>
                </button>
                <Link
                  to="/account"
                  className="rounded-full hover:bg-white/10 py-2 px-4 flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold transition"
                >
                  <User className="w-5 h-5" />
                  <span>Profil</span>
                </Link>
              </nav>
            </div>
            )
          )}

          {/* =================== VERIFIKASI TAB =================== */}
          {tab === 'verifikasi' && (
            <div key="adm-verifikasi" className="gratoz-page-enter space-y-3">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { id: 'offers' as const, label: `Moderasi Penawaran (${pendingReviewOffers})`, icon: ClipboardCheck },
                  { id: 'tickets' as const, label: `Tiket Bantuan (${openTickets})`, icon: MessageSquareWarning },
                  { id: 'feedbacks' as const, label: `Masukan & Saran (${newFeedbacks})`, icon: MessageSquareHeart },
                ].map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setVerifikasiSub(sub.id)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                        verifikasiSub === sub.id
                          ? 'bg-[#044B2F] text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {sub.label}
                    </button>
                  );
                })}
              </div>

              {verifikasiSub === 'offers' && (
                <AdminOfferReviewView
                  offers={offers}
                  partners={partners}
                  categories={categories}
                  auditLogs={auditLogs}
                  onReload={loadAll}
                  onModerate={moderate}
                />
              )}

              {verifikasiSub === 'tickets' && (
                <AdminSupportTicketsView
                  tickets={tickets}
                  members={members}
                  partners={partners}
                  onReload={loadAll}
                />
              )}

              {verifikasiSub === 'feedbacks' && (() => {
                const filteredFb = feedbacks.filter(
                  (f) => feedbackFilter === 'all' || f.status === feedbackFilter
                );
                const fbPageSize = isMobileView ? 5 : 6;
                const fbPaged = paginateItems(filteredFb, feedbacksPage, fbPageSize);
                const rated = feedbacks.filter((f) => typeof f.rating === 'number' && f.rating > 0);
                const avgRating =
                  rated.length > 0
                    ? (rated.reduce((s, f) => s + (f.rating || 0), 0) / rated.length).toFixed(1)
                    : '-';
                const catLabels: Record<AppFeedback['category'], string> = {
                  feature: 'Fitur Baru',
                  ui_ux: 'Tampilan / UI',
                  bug: 'Kendala / Bug',
                  partner: 'Saran Mitra',
                  suggestion: 'Masukan Umum',
                };
                const statusMeta: Record<AppFeedback['status'], { label: string; cls: string }> = {
                  new: { label: 'Baru', cls: 'bg-sky-100 text-sky-800' },
                  reviewed: { label: 'Ditinjau', cls: 'bg-amber-100 text-amber-800' },
                  planned: { label: 'Masuk Roadmap', cls: 'bg-violet-100 text-violet-800' },
                  done: { label: 'Selesai', cls: 'bg-emerald-100 text-[#044B2F]' },
                };

                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="bg-white rounded-2xl border border-slate-200 p-3 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total Masukan</p>
                        <p className="text-xl font-extrabold text-slate-900 mt-0.5">{feedbacks.length}</p>
                      </div>
                      <div className="bg-[#EEF6FF] rounded-2xl border border-[#D7E9FF] p-3 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">Masukan Baru</p>
                        <p className="text-xl font-extrabold text-sky-900 mt-0.5">
                          {feedbacks.filter((f) => f.status === 'new').length}
                        </p>
                      </div>
                      <div className="bg-[#FFF9EB] rounded-2xl border border-[#FCE9BA] p-3 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">Rata-rata Rating</p>
                        <p className="text-xl font-extrabold text-slate-900 mt-0.5 inline-flex items-center gap-1 justify-center">
                          <Star className="w-4 h-4 fill-[#F5B700] text-[#F5B700]" />
                          {avgRating}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {(
                        [
                          { id: 'all', label: `Semua (${feedbacks.length})` },
                          { id: 'new', label: 'Baru' },
                          { id: 'reviewed', label: 'Ditinjau' },
                          { id: 'planned', label: 'Roadmap' },
                          { id: 'done', label: 'Selesai' },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => {
                            setFeedbackFilter(pill.id);
                            setFeedbacksPage(1);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                            feedbackFilter === pill.id
                              ? 'bg-[#0B7A4B] text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>

                    {filteredFb.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-1.5">
                        <MessageSquareHeart className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="text-sm font-bold text-slate-700">Belum ada masukan &amp; saran</p>
                        <p className="text-xs text-slate-500">
                          Saran yang dikirim pengguna dari menu Akun → Masukan &amp; Saran akan langsung tampil di sini.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {fbPaged.slice.map((fb) => {
                          const st = statusMeta[fb.status] || statusMeta.new;
                          const noteVal = feedbackNotes[fb.id] ?? fb.admin_note ?? '';
                          return (
                            <div
                              key={fb.id}
                              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-2xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${st.cls}`}>
                                    {st.label}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                                    {catLabels[fb.category] || fb.category}
                                  </span>
                                  {fb.rating && (
                                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-extrabold text-amber-800">
                                      <Star className="w-3 h-3 fill-[#F5B700] text-[#F5B700]" />
                                      {fb.rating}/5
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10.5px] text-slate-400">
                                  {formatDateTimeId(fb.created_at)}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                                {fb.message}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Pengirim:{' '}
                                <strong className="text-slate-700">
                                  {fb.user?.name || fb.sender_name || 'Pengguna Tamu'}
                                </strong>
                                {fb.user?.role ? ` (${fb.user.role})` : ''}
                                {fb.sender_contact ? ` • ${fb.sender_contact}` : ''}
                                {fb.page_context ? ` • Halaman: ${fb.page_context}` : ''}
                              </p>
                              <div className={`pt-2 border-t border-slate-100 flex gap-2 ${isMobileView ? 'flex-col' : 'flex-row items-center'}`}>
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setFeedbackNotes((prev) => ({ ...prev, [fb.id]: e.target.value }))
                                  }
                                  placeholder="Tulis balasan / catatan tindak lanjut (opsional)..."
                                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                                />
                                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => updateFeedbackStatus(fb.id, 'reviewed')}
                                    className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                                  >
                                    Ditinjau
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateFeedbackStatus(fb.id, 'planned')}
                                    className="px-3 py-1.5 rounded-xl bg-violet-100 hover:bg-violet-200 text-violet-900 text-[11px] font-bold cursor-pointer"
                                  >
                                    Roadmap
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateFeedbackStatus(fb.id, 'done')}
                                    className="px-3 py-1.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Selesai
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        <AdminPagination
                          page={feedbacksPage}
                          totalItems={fbPaged.totalItems}
                          pageSize={fbPageSize}
                          itemLabel="masukan"
                          compact={isMobileView}
                          scrollTargetRef={contentTopRef}
                          onPageChange={setFeedbacksPage}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* =================== MITRA TAB =================== */}
          {tab === 'mitra' && (
            <div key="adm-mitra" className="gratoz-page-enter">
              <AdminPartnerApplicationsView
                partners={partners}
                offers={offers}
                auditLogs={auditLogs}
                onReload={loadAll}
                onOpenOverview={() => setTab('dashboard')}
                onExportReport={handleExportReport}
              />
            </div>
          )}

          {/* =================== PROGRAM TAB =================== */}
          {tab === 'program' && (
            <div key="adm-program" className="gratoz-page-enter space-y-3">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setProgramSub('offers')}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                    programSub === 'offers'
                      ? 'bg-[#044B2F] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" />
                  Semua Program ({offers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProgramSub('categories')}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                    programSub === 'categories'
                      ? 'bg-[#044B2F] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Aktivasi Kategori ({categories.filter((c) => c.status === 'active').length}/{categories.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProgramSub('banners')}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                    programSub === 'banners'
                      ? 'bg-[#044B2F] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  Banner Beranda
                </button>
              </div>

              {programSub === 'offers' ? (
                <AdminOfferReviewView
                  offers={offers}
                  partners={partners}
                  categories={categories}
                  auditLogs={auditLogs}
                  onReload={loadAll}
                  onModerate={moderate}
                />
              ) : programSub === 'categories' ? (
                <AdminCategoryManagementView
                  categories={categories}
                  categoryPartnerCounts={overview?.category_partner_counts || []}
                  auditLogs={auditLogs}
                  onToggleCategory={toggleCategoryStatus}
                />
              ) : (
                <AdminBannerManagementView />
              )}
            </div>
          )}

          {/* =================== VOUCHER TAB =================== */}
          {tab === 'voucher' && (
            <div key="adm-voucher" className="gratoz-page-enter">
              <AdminVoucherMonitoringView
                vouchers={vouchers}
                overview={overview}
                onFlagVoucher={toggleFlagVoucher}
                onOpenProgramTab={() => {
                  setProgramSub('offers');
                  setTab('program');
                }}
              />
            </div>
          )}

          {/* =================== TRANSAKSI TAB =================== */}
          {tab === 'transaksi' && (() => {
            const txPageSize = isMobileView ? 6 : 10;
            const txPaged = paginateItems(usedVouchers, txPage, txPageSize);

            return (
              <div key="adm-transaksi" className="gratoz-page-enter space-y-3">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setTransaksiSub('transactions')}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                      transaksiSub === 'transactions'
                        ? 'bg-[#044B2F] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Penebusan &amp; Upsell ({usedVouchers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransaksiSub('all_users')}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                      transaksiSub === 'all_users'
                        ? 'bg-[#044B2F] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    Semua User (CRUD / Suspend / Ban)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransaksiSub('members')}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                      transaksiSub === 'members'
                        ? 'bg-[#044B2F] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Member ({members.length})
                  </button>
                </div>

                {transaksiSub === 'transactions' ? (
                  <div className="space-y-3">
                    <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-2' : 'grid-cols-3'}`}>
                      <div className="bg-[#EEFBF3] rounded-2xl border border-[#D4F3E0] p-3.5">
                        <p className="text-[10.5px] font-bold text-[#044B2F]">Total Upsell Sukarela</p>
                        <p className="text-lg font-extrabold text-[#0B7A4B] mt-0.5">
                          {formatRupiah(kpi?.voluntary_upsell_total ?? 0)}
                        </p>
                      </div>
                      <div className="bg-[#EEF6FF] rounded-2xl border border-[#D7E9FF] p-3.5">
                        <p className="text-[10.5px] font-bold text-sky-900">Voucher Ditebus</p>
                        <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                          {redeemedCount.toLocaleString('id-ID')}
                        </p>
                      </div>
                      <div className={`bg-[#FFF9EB] rounded-2xl border border-[#FCE9BA] p-3.5 ${isMobileView ? 'col-span-2' : ''}`}>
                        <p className="text-[10.5px] font-bold text-amber-900">Rasio Penebusan</p>
                        <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                          {kpi?.redemption_rate ?? 0}%
                        </p>
                      </div>
                    </div>

                    {usedVouchers.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                        Belum ada transaksi penebusan voucher tercatat.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {txPaged.slice.map((v) => (
                          <div
                            key={v.id}
                            className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-extrabold text-slate-900 truncate">
                                {v.offer?.title || v.voucher_code}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {v.partner?.name} • {v.user?.name} • {formatDateTimeId(v.verified_at || v.claimed_at)}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#EEFBF3] border border-[#D4F3E0] text-[#0B7A4B] text-[11px] font-extrabold shrink-0">
                              {formatRupiah(v.voluntary_upsell_amount ?? 0)}
                            </span>
                          </div>
                        ))}
                        <AdminPagination
                          page={txPage}
                          totalItems={txPaged.totalItems}
                          pageSize={txPageSize}
                          itemLabel="transaksi"
                          compact={isMobileView}
                          scrollTargetRef={contentTopRef}
                          onPageChange={setTxPage}
                        />
                      </div>
                    )}
                  </div>
                ) : transaksiSub === 'all_users' ? (
                  <AdminUserManagementView />
                ) : (
                  <AdminMembersView
                    members={members}
                    onReload={loadAll}
                    onOpenReport={() => setTab('laporan')}
                  />
                )}
              </div>
            );
          })()}

          {/* =================== LAPORAN TAB =================== */}
          {tab === 'laporan' && (
            <div key="adm-laporan" className="gratoz-page-enter space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {[
                      { id: 'analytics' as const, label: 'Grafik & Profit', icon: TrendingUp },
                      { id: 'features' as const, label: 'Izin Fitur', icon: FlaskConical },
                      { id: 'audit' as const, label: 'Jejak Audit', icon: FileSearch },
                      { id: 'system_logs' as const, label: 'Log Sistem', icon: Terminal },
                      { id: 'summary' as const, label: 'Ringkasan KPI', icon: BarChart3 },
                      { id: 'roles' as const, label: 'Hak Akses', icon: Lock },
                      { id: 'settings' as const, label: 'Pengaturan', icon: Settings },
                    ].map((sub) => {
                      const Icon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setLaporanSub(sub.id)}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition ${
                            laporanSub === sub.id
                              ? 'bg-[#044B2F] text-white shadow-xs'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportReport}
                    className="gratoz-press px-3.5 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh CSV
                  </button>
                </div>

                {laporanSub === 'analytics' && (
                  <AdminAnalyticsView
                    onOpenUsers={() => {
                      setTransaksiSub('all_users');
                      setTab('transaksi');
                    }}
                    onOpenFeatureFlags={() => setLaporanSub('features')}
                    onOpenLogs={() => setLaporanSub('system_logs')}
                  />
                )}

                {laporanSub === 'features' && <AdminFeatureFlagsView />}

                {laporanSub === 'system_logs' && <AdminSystemLogsView />}

                {laporanSub === 'summary' && overview && (
                  <div className={`grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-4'}`}>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs text-slate-500 font-semibold">Member &amp; Mitra Aktif</p>
                      <p className="text-xl font-extrabold text-slate-900 mt-1">
                        {overview.kpi.total_members} Member • {overview.kpi.active_partners} Mitra
                      </p>
                      <p className="text-[11px] text-[#0B7A4B] font-semibold mt-1">
                        {overview.kpi.active_offers} penawaran berjalan
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs text-slate-500 font-semibold">Klaim FOOD vs FUN</p>
                      <p className="text-xl font-extrabold text-slate-900 mt-1">
                        {overview.kpi.food_claims} FOOD / {overview.kpi.fun_claims} FUN
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Redemption Rate: {overview.kpi.redemption_rate}% ({overview.kpi.redeemed_count} ditebus)
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs text-slate-500 font-semibold">Pelanggan Baru vs Lama</p>
                      <p className="text-xl font-extrabold text-slate-900 mt-1">
                        {overview.kpi.new_segment_claims} / {overview.kpi.returning_segment_claims}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        No-show tercatat: {overview.kpi.no_show_count}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs text-slate-500 font-semibold">Ekonomi Tambahan Sukarela</p>
                      <p className="text-xl font-extrabold text-[#0B7A4B] mt-1">
                        {formatRupiah(overview.kpi.voluntary_upsell_total)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Menunggu moderasi: {overview.kpi.pending_review_offers}
                      </p>
                    </div>
                  </div>
                )}

                {laporanSub === 'audit' && (
                  <AdminAuditLogView
                    logs={auditLogs}
                    onOpenSummary={() => setLaporanSub('summary')}
                  />
                )}

                {laporanSub === 'roles' && (
                  <AdminRolesAccessView
                    rolesMatrix={rolesMatrix}
                    internalUsers={internalUsers}
                    summary={rolesSummary}
                    onReload={loadAll}
                    onOpenAuditLog={() => setLaporanSub('audit')}
                  />
                )}

                {laporanSub === 'settings' && <AdminSystemSettingsView />}
              </div>
          )}
        </div>
      </div>
      </AdminHeroSlotContext.Provider>

      {/* Left Slide-in Navigation Drawer (opened from top-left 2-line sidebar button) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            inert={!drawerOpen}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 transition-opacity duration-300 ${
              drawerOpen
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Backdrop */}
            <button
              type="button"
              aria-label="Tutup menu sidebar"
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />

            {/* Slide-in Panel from Left Edge */}
            <aside
              className={`relative z-10 w-[274px] max-w-[82%] h-full bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                drawerOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              <div
                className="p-4 text-white space-y-2.5 shrink-0"
                style={{ background: 'linear-gradient(135deg, #044B2F 0%, #0B7A4B 100%)' }}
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
                  <p className="text-xs font-extrabold">
                    {isSuperAdmin ? 'Super Admin GRATOZ' : 'Admin Operasional'}
                  </p>
                  <p className="text-[10.5px] text-emerald-100 truncate">{user?.name}</p>
                </div>
              </div>
              <nav className="p-3 space-y-1 flex-1 overflow-y-auto text-xs font-bold">
                {primaryTabs.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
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
                <button
                  type="button"
                  onClick={() => {
                    setVerifikasiSub('tickets');
                    setTab('verifikasi');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <MessageSquareWarning className="w-4 h-4 text-slate-400" />
                  Keluhan &amp; Pengaduan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTransaksiSub('all_users');
                    setTab('transaksi');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <UserCog className="w-4 h-4 text-slate-400" />
                  Kelola Semua User
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaporanSub('analytics');
                    setTab('laporan');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <TrendingUp className="w-4 h-4 text-slate-400" />
                  Grafik &amp; Profit Net
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaporanSub('features');
                    setTab('laporan');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <FlaskConical className="w-4 h-4 text-slate-400" />
                  Izin Fitur (Feature Flags)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaporanSub('system_logs');
                    setTab('laporan');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Terminal className="w-4 h-4 text-slate-400" />
                  Log Sistem (Dev)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTransaksiSub('members');
                    setTab('transaksi');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-slate-400" />
                  Manajemen Member
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgramSub('banners');
                    setTab('program');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Images className="w-4 h-4 text-slate-400" />
                  Banner Beranda
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgramSub('categories');
                    setTab('program');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-slate-400" />
                  Aktivasi Kategori
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaporanSub('audit');
                    setTab('laporan');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <FileSearch className="w-4 h-4 text-slate-400" />
                  Jejak Audit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaporanSub('settings');
                    setTab('laporan');
                    setDrawerOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  Pengaturan Sistem
                </button>
                <Link
                  to="/marketing"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50"
                >
                  <Handshake className="w-4 h-4 text-slate-400" />
                  Portal Marketing
                </Link>
                <Link
                  to="/management"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50"
                >
                  <TrendingUp className="w-4 h-4 text-slate-400" />
                  Executive Management
                </Link>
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
