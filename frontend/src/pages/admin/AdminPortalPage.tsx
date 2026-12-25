import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  FileSearch,
  FileText,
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
  PlusCircle,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  TrendingUp,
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
import type {
  AdminOverviewResponse,
  AppFeedback,
  AuditLogEntry,
  Category,
  Offer,
  SupportTicket,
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
type TransaksiSubTab = 'transactions' | 'members';
type LaporanSubTab = 'summary' | 'audit' | 'roles' | 'settings';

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
  const { user, loginWithPassword, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [verifikasiSub, setVerifikasiSub] = useState<VerifikasiSubTab>('offers');
  const [programSub, setProgramSub] = useState<ProgramSubTab>('offers');
  const [transaksiSub, setTransaksiSub] = useState<TransaksiSubTab>('transactions');
  const [laporanSub, setLaporanSub] = useState<LaporanSubTab>('summary');
  const [trendMetric, setTrendMetric] = useState<'used' | 'claimed'>('used');
  const [drawerOpen, setDrawerOpen] = useState(false);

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
      <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-6">
        <div className="max-w-4xl w-full bg-white rounded-[32px] border border-slate-200 shadow-xl overflow-hidden grid grid-cols-5">
          <div className="col-span-2 relative text-white p-8 flex flex-col justify-between bg-slate-950 overflow-hidden min-h-[480px]">
            <img
              src="/images/kopi-susu.jpg"
              alt="Admin Operasional GRATOZ"
              className="absolute inset-0 w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-slate-950/95" />
            <div className="relative z-10 space-y-4">
              <div>
                <GratozLogo dark />
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 mt-1.5">
                  Admin Operasional
                </p>
              </div>
              <h1 className="text-xl font-extrabold leading-snug">
                Tata Kelola &amp; Moderasi Ekosistem GRATOZ
              </h1>
              <p className="text-xs text-slate-200 leading-relaxed">
                Meninjau kepatuhan manfaat gratis, mengelola mitra, menyelesaikan tiket bantuan, dan memantau jejak audit.
              </p>
            </div>
            <p className="relative z-10 text-[11px] text-emerald-200/90">
              Akses terbatas hanya untuk akun Admin GRATOZ.
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="col-span-3 p-8 lg:p-10 flex flex-col justify-center space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Masuk Admin GRATOZ</h2>
              <p className="text-xs text-slate-500 mt-1">
                Masukkan kredensial Admin Operasional Anda.
              </p>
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
              className="gratoz-press w-full py-3.5 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-sm shadow-lg shadow-emerald-950/20 cursor-pointer transition"
            >
              {loggingIn ? 'Memverifikasi...' : 'Masuk Admin GRATOZ'}
            </button>
          </form>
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

      {/* Main Content Wrapper */}
      <div className={`max-w-6xl mx-auto w-full flex-1 ${isMobileView ? 'pb-4' : 'px-6 py-5 space-y-4'}`}>
        {/* Emerald Ribbon Hero + Overlapping Rounded White 7-Tab Navigation Card */}
        {tab === 'mitra' ? (
          !isMobileView && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2">
              <div className="grid grid-cols-7 gap-2">
                {primaryTabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`gratoz-press flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 transition cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-sm shadow-emerald-900/20'
                          : 'bg-white text-slate-700 hover:bg-emerald-50/70'
                      }`}
                    >
                      <Icon className={`w-4.5 h-4.5 ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                      <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )
        ) : (
        <div
          className={`${
            isMobileView ? 'rounded-none' : 'rounded-3xl overflow-hidden shadow-md border border-emerald-900/10'
          }`}
        >
          <section
            className={`relative overflow-hidden text-white ${
              isMobileView ? 'px-3.5 pt-3.5 pb-7' : 'px-7 pt-6 pb-10'
            }`}
            style={{
              background:
                'linear-gradient(122deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />

            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                <div
                  className={`${
                    isMobileView ? 'w-10 h-10' : 'w-14 h-14'
                  } shrink-0 flex items-center justify-center`}
                >
                  <AdminMonitorGearSvg className={isMobileView ? 'w-10 h-10' : 'w-14 h-14'} />
                </div>
                <div className="min-w-0 space-y-0.5 sm:space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1
                      className={`${
                        isMobileView ? 'text-[14.5px]' : 'text-[23px]'
                      } font-extrabold leading-tight tracking-tight text-white drop-shadow-2xs`}
                    >
                      Dashboard Admin Operasional
                    </h1>
                    {!isMobileView && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[10px] font-extrabold">
                        Operations
                      </span>
                    )}
                  </div>
                  <p
                    className={`${
                      isMobileView ? 'text-[9.5px] leading-[1.3]' : 'text-xs leading-relaxed'
                    } text-emerald-50/92 max-w-md`}
                  >
                    Pusat kontrol operasional GRATOZ: verifikasi, program, mitra, voucher, transaksi, dan layanan.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {!isMobileView && (
                  <div className="hidden lg:flex flex-col gap-1.5 mr-1">
                    <Link
                      to="/marketing"
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white text-[11px] font-bold whitespace-nowrap transition"
                    >
                      Portal Marketing →
                    </Link>
                    <Link
                      to="/management"
                      className="px-3 py-1.5 rounded-xl bg-[#FFD23F] hover:bg-[#F5B700] text-slate-950 text-[11px] font-extrabold whitespace-nowrap transition"
                    >
                      Executive Management →
                    </Link>
                  </div>
                )}
                <AdminChecklistBarsSvg
                  className={
                    isMobileView
                      ? 'w-[78px] h-[56px] -mr-1 shrink-0'
                      : 'w-[122px] h-[86px] shrink-0'
                  }
                />
              </div>
            </div>
          </section>

          {/* Overlapping White Rounded Top Sheet: 7 Primary Tabs */}
          <div
            className={`relative z-10 -mt-5 bg-white border-b border-slate-200/75 ${
              isMobileView
                ? 'rounded-t-[20px] px-2 pt-2 pb-2'
                : 'rounded-t-[26px] px-4 pt-3 pb-3'
            } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
          >
            <div
              className={`${
                isMobileView
                  ? 'flex items-stretch gap-1 overflow-x-auto no-scrollbar'
                  : 'grid grid-cols-7 gap-2'
              }`}
            >
              {primaryTabs.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`gratoz-press flex flex-col items-center justify-center gap-1 rounded-xl transition cursor-pointer ${
                      isMobileView ? 'min-w-[54px] flex-1 py-2 px-1' : 'py-2.5 px-2'
                    } ${
                      active
                        ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-sm shadow-emerald-900/20'
                        : 'bg-white text-slate-700 hover:bg-emerald-50/70'
                    }`}
                  >
                    <Icon className={`${isMobileView ? 'w-4 h-4' : 'w-4.5 h-4.5'} ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                    <span className={`${isMobileView ? 'text-[9px]' : 'text-[11px]'} font-bold leading-none whitespace-nowrap`}>
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}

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
            <div key="adm-dashboard" className="gratoz-page-enter space-y-3">
              {/* Row 1: 5 Pastel KPI Tiles */}
              <div
                className={
                  isMobileView
                    ? 'flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5'
                    : 'grid grid-cols-5 gap-3'
                }
              >
                <div
                  className={`rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] text-center flex flex-col items-center justify-center ${
                    isMobileView ? 'min-w-[70px] flex-1 px-1 py-2.5' : 'px-3 py-4'
                  }`}
                >
                  <KpiStoreSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7.5 h-7.5 mb-1.5'} />
                  <p className={`${isMobileView ? 'text-[14px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none tracking-tight`}>
                    {activePartners.toLocaleString('id-ID')}
                  </p>
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-slate-700 mt-1.5 leading-tight`}>
                    Mitra Aktif
                  </p>
                </div>

                <div
                  className={`rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] text-center flex flex-col items-center justify-center ${
                    isMobileView ? 'min-w-[70px] flex-1 px-1 py-2.5' : 'px-3 py-4'
                  }`}
                >
                  <KpiUsersSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7.5 h-7.5 mb-1.5'} />
                  <p className={`${isMobileView ? 'text-[14px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none tracking-tight`}>
                    {totalMembers.toLocaleString('id-ID')}
                  </p>
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-slate-700 mt-1.5 leading-tight`}>
                    Member
                  </p>
                </div>

                <div
                  className={`rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] text-center flex flex-col items-center justify-center ${
                    isMobileView ? 'min-w-[70px] flex-1 px-1 py-2.5' : 'px-3 py-4'
                  }`}
                >
                  <KpiVoucherPercentSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7.5 h-7.5 mb-1.5'} />
                  <p className={`${isMobileView ? 'text-[14px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none tracking-tight`}>
                    {totalClaims.toLocaleString('id-ID')}
                  </p>
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-slate-700 mt-1.5 leading-tight`}>
                    Voucher Terbit
                  </p>
                </div>

                <div
                  className={`rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] text-center flex flex-col items-center justify-center ${
                    isMobileView ? 'min-w-[70px] flex-1 px-1 py-2.5' : 'px-3 py-4'
                  }`}
                >
                  <AdminKpiVoucherCheckSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7.5 h-7.5 mb-1.5'} />
                  <p className={`${isMobileView ? 'text-[14px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none tracking-tight`}>
                    {redeemedCount.toLocaleString('id-ID')}
                  </p>
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-slate-700 mt-1.5 leading-tight`}>
                    Voucher Digunakan
                  </p>
                </div>

                <div
                  className={`rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] text-center flex flex-col items-center justify-center ${
                    isMobileView ? 'min-w-[72px] flex-1 px-1 py-2.5' : 'px-3 py-4'
                  }`}
                >
                  <AdminKpiGrowthGreenSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7.5 h-7.5 mb-1.5'} />
                  <p className={`${isMobileView ? 'text-[14px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none tracking-tight`}>
                    {memberGrowthPct >= 0 ? `+${memberGrowthPct}%` : `${memberGrowthPct}%`}
                  </p>
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-slate-700 mt-1.5 leading-tight`}>
                    Pertumbuhan Member
                  </p>
                </div>
              </div>

              {/* Row 2: Aktivitas Hari Ini & Status Operasional */}
              <div className={`grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {/* Aktivitas Hari Ini */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0B7A4B]" />
                    Aktivitas Hari Ini
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {todayActivityRows.map((row) => {
                      const Icon = row.icon;
                      return (
                        <button
                          key={row.label}
                          type="button"
                          onClick={row.onClick}
                          className="w-full py-2 flex items-center gap-2.5 text-left hover:bg-emerald-50/45 rounded-xl px-1.5 cursor-pointer transition"
                        >
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="min-w-[30px] h-6 px-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-extrabold text-slate-900 inline-flex items-center justify-center shrink-0">
                            {row.count}
                          </span>
                          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">
                            {row.label}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Status Operasional */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#0B7A4B]" />
                    Status Operasional
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {operationalRows.map((item) => {
                      const Icon = statusIconMap[item.key] || CheckCircle2;
                      return (
                        <div
                          key={item.key}
                          className="py-2 flex items-center gap-2.5 px-1.5"
                        >
                          <Icon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">
                            {item.label}
                          </span>
                          <span className="px-3 py-0.5 rounded-full bg-[#E6F7ED] border border-[#C6EDD6] text-[#0B7A4B] text-[10.5px] font-extrabold shrink-0">
                            {item.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Row 3: Tren Penggunaan Voucher (30 Hari) & Tugas & Persetujuan */}
              <div className={`grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {/* Tren Penggunaan Voucher (30 Hari) */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5 min-w-0">
                      <TrendingUp className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Tren Penggunaan Voucher (30 Hari)</span>
                    </h2>
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[9.5px] font-bold shrink-0">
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

                {/* Tugas & Persetujuan */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#0B7A4B]" />
                      Tugas &amp; Persetujuan
                    </h2>
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-500 text-white text-[10.5px] font-extrabold inline-flex items-center justify-center shadow-2xs">
                      {totalPendingTasks}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {taskApprovalRows.map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={row.onClick}
                        className="w-full py-2.5 flex items-center gap-2 text-left hover:bg-amber-50/45 rounded-xl px-1.5 cursor-pointer transition"
                      >
                        <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate">
                          {row.label}
                        </span>
                        <span
                          className={`min-w-[24px] h-6 px-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                            row.count > 0
                              ? 'bg-[#FEF3C7] text-amber-900 border border-[#FDE68A]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {row.count}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Row 4: Ringkasan Kategori Mitra Aktif */}
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#0B7A4B]" />
                    Ringkasan Kategori Mitra Aktif
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setProgramSub('categories');
                      setTab('program');
                    }}
                    className="text-[11px] font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 hover:underline cursor-pointer shrink-0"
                  >
                    Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div
                  className={
                    isMobileView
                      ? 'flex gap-2 overflow-x-auto no-scrollbar pb-0.5'
                      : 'grid grid-cols-7 gap-2.5'
                  }
                >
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
                        className={`gratoz-press rounded-2xl border ${style.bg} ${style.border} px-1.5 py-2.5 flex flex-col items-center justify-center text-center gap-1 cursor-pointer transition hover:brightness-[0.98] ${
                          isMobileView ? 'min-w-[66px] shrink-0' : ''
                        }`}
                      >
                        <AdminCategoryTileIcon slug={cat.slug} className="w-5 h-5" />
                        <span className="text-[8.5px] font-extrabold text-slate-700 leading-[1.15] tracking-tight min-h-[19px] flex items-center justify-center">
                          {style.label}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 leading-none">
                          {cat.partners_count.toLocaleString('id-ID')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Row 5: Bottom 5 Quick Actions */}
              <section
                className={
                  isMobileView
                    ? 'grid grid-cols-5 gap-1.5'
                    : 'grid grid-cols-5 gap-3'
                }
              >
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.label}
                      type="button"
                      onClick={act.onClick}
                      className={`gratoz-press bg-white hover:bg-emerald-50/55 rounded-2xl border border-slate-200/85 shadow-2xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition ${
                        isMobileView ? 'py-2.5 px-1' : 'py-3.5 px-2'
                      }`}
                    >
                      <Icon className={`${isMobileView ? 'w-5 h-5' : 'w-6 h-6'} text-[#0B7A4B]`} />
                      <span
                        className={`${
                          isMobileView ? 'text-[8.5px]' : 'text-xs'
                        } font-extrabold text-slate-800 leading-[1.15]`}
                      >
                        {act.label}
                      </span>
                    </button>
                  );
                })}
              </section>
            </div>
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
                      { id: 'summary' as const, label: 'Ringkasan KPI', icon: BarChart3 },
                      { id: 'audit' as const, label: 'Jejak Audit', icon: FileSearch },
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

      {/* Left Slide-in Navigation Drawer (opened from top-left 2-line sidebar button) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden={!drawerOpen}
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
                  <p className="text-xs font-extrabold">Admin Operasional</p>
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
