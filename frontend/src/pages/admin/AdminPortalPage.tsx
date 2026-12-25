import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Flag,
  Layers,
  Lock,
  Mail,
  MessageSquareHeart,
  MessageSquareWarning,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { GratozLogo } from '../../components/GratozLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  AdminOverviewResponse,
  AppFeedback,
  AuditLogEntry,
  Category,
  Offer,
  PartnerSummary,
  SupportTicket,
} from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

type AdminTab =
  | 'overview'
  | 'categories'
  | 'moderation'
  | 'partners'
  | 'members'
  | 'vouchers'
  | 'tickets'
  | 'feedbacks'
  | 'audit'
  | 'roles';

interface AdminMemberRow {
  id: number;
  member_number: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string;
  account_status: 'active' | 'restricted' | 'suspended';
  risk_note: string | null;
  vouchers_count: number;
  redeemed_vouchers_count: number;
  no_show_count: number;
}

interface AdminVoucherRow {
  id: number;
  voucher_code: string;
  status: string;
  customer_segment: string;
  is_flagged: boolean;
  flag_reason: string | null;
  claimed_at: string;
  offer?: { id: number; title: string; benefit_label: string };
  partner?: { id: number; name: string };
  branch?: { id: number; name: string };
  user?: { id: number; name: string; member_number?: string | null };
}

interface RoleMatrixRow {
  role: string;
  label: string;
  scope: string;
  capabilities: string[];
}

export function AdminPortalPage() {
  const { user, loginWithPassword, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [partners, setPartners] = useState<PartnerSummary[]>([]);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [vouchers, setVouchers] = useState<AdminVoucherRow[]>([]);
  const [rolesMatrix, setRolesMatrix] = useState<RoleMatrixRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [feedbacks, setFeedbacks] = useState<AppFeedback[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | AppFeedback['status']>('all');
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, string>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const loadAll = async () => {
    if (!isAdmin) return;
    try {
      const [ov, cat, of, pt, mb, vc, rm, tk, fb, au] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview'),
        apiRequest<{ categories: Category[] }>('/admin/categories'),
        apiRequest<{ offers: Offer[] }>('/admin/offers'),
        apiRequest<{ partners: PartnerSummary[] }>('/admin/partners'),
        apiRequest<{ members: AdminMemberRow[] }>('/admin/members'),
        apiRequest<{ vouchers: AdminVoucherRow[] }>('/admin/vouchers'),
        apiRequest<{ matrix: RoleMatrixRow[] }>('/admin/roles-matrix'),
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
      setTickets(tk.tickets);
      setFeedbacks(fb.feedbacks || []);
      setAuditLogs(au.audit_logs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Admin GRATOZ', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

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
                Tata Kelola & Moderasi Ekosistem GRATOZ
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

  const moderate = async (offerId: number, action: 'approve_publish' | 'request_revision' | 'pause') => {
    const reason =
      action === 'request_revision'
        ? 'Mohon perjelas ketentuan jam berlaku dan pastikan tidak ada syarat pembelian terselubung.'
        : 'Memenuhi prinsip manfaat gratis GRATOZ.';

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

  const resolveTicket = async (ticketId: number) => {
    try {
      await apiRequest(`/admin/support-tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          response_note: 'Sudah dikoordinasikan dengan cabang mitra terkait. Silakan cek Voucher Saya.',
        }),
      });
      showToast('Tiket bantuan diselesaikan.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui tiket', 'error');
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

  const toggleCategoryStatus = async (cat: Category, nextStatus: 'active' | 'coming_soon') => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/categories/${cat.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: nextStatus,
          activation_note:
            nextStatus === 'active'
              ? `Diaktifkan dari Konsol Admin pada ${new Date().toLocaleDateString('id-ID')}`
              : 'Ditahan sementara pada tahap Segera Hadir',
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status kategori', 'error');
    }
  };

  const updateMemberStatus = async (member: AdminMemberRow, nextStatus: 'active' | 'restricted' | 'suspended') => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/members/${member.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          account_status: nextStatus,
          risk_note:
            nextStatus === 'active'
              ? 'Status dipulihkan ke normal oleh Admin'
              : `Moderasi status ${nextStatus} oleh Admin GRATOZ`,
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status member', 'error');
    }
  };

  const toggleFlagVoucher = async (v: AdminVoucherRow) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/vouchers/${v.id}/flag`, {
        method: 'POST',
        body: JSON.stringify({
          is_flagged: !v.is_flagged,
          flag_reason: !v.is_flagged ? 'Tinjauan kepatuhan klaim / no-show' : null,
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui penandaan voucher', 'error');
    }
  };

  return (
    <div className={`max-w-7xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div className={`bg-gradient-to-br from-[#044B2F] via-[#065F3B] to-[#0B7A4B] text-white flex flex-col gap-3 shadow-md ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'}`}>
        <div className="flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F5B700] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className={`${isMobileView ? 'text-base' : 'text-xl'} font-extrabold`}>Konsol Admin & Tata Kelola GRATOZ</h1>
              <p className="text-xs text-emerald-100">
                Kontrol aktivasi kategori terpusat, moderasi penawaran/mitra/member, monitoring voucher & jejak audit.
              </p>
            </div>
          </div>
          {!isMobileView && (
            <div className="flex gap-2 shrink-0">
              <Link
                to="/marketing"
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
              >
                Portal Marketing →
              </Link>
              <Link
                to="/management"
                className="px-3.5 py-2 rounded-xl bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold"
              >
                Executive Management →
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'overview', label: 'KPI Ekosistem', icon: Activity },
          { id: 'categories', label: `Kategori (${categories.filter((c) => c.status === 'active').length}/${categories.length})`, icon: Layers },
          { id: 'moderation', label: `Moderasi (${overview?.kpi.pending_review_offers ?? 0})`, icon: ClipboardCheck },
          { id: 'partners', label: 'Mitra Usaha', icon: Store },
          { id: 'members', label: `Member (${members.length})`, icon: Users },
          { id: 'vouchers', label: 'Monitoring Voucher', icon: Ticket },
          { id: 'tickets', label: `Tiket (${overview?.kpi.open_tickets_count ?? 0})`, icon: MessageSquareWarning },
          { id: 'feedbacks', label: `Masukan & Saran (${overview?.kpi.new_feedbacks_count ?? feedbacks.filter((f) => f.status === 'new').length})`, icon: MessageSquareHeart },
          { id: 'audit', label: 'Jejak Audit', icon: FileSearch },
          { id: 'roles', label: 'Hak Akses', icon: Lock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition ${
                tab === t.id ? 'bg-[#0B7A4B] text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && overview && (
        <div key="adm-overview" className={`gratoz-page-enter grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-4'}`}>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500 font-semibold">Member & Mitra Aktif</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {overview.kpi.total_members} Member • {overview.kpi.active_partners} Mitra
            </p>
            <p className="text-[11px] text-[#0B7A4B] font-semibold mt-1">
              {overview.kpi.active_offers} penawaran berjalan
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500 font-semibold">Klaim FOOD vs FUN</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {overview.kpi.food_claims} FOOD / {overview.kpi.fun_claims} FUN
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Redemption Rate: {overview.kpi.redemption_rate}% ({overview.kpi.redeemed_count} ditebus)
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500 font-semibold">Pelanggan Baru vs Lama</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {overview.kpi.new_segment_claims} / {overview.kpi.returning_segment_claims}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">No-show tercatat: {overview.kpi.no_show_count}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500 font-semibold">Ekonomi Tambahan Sukarela</p>
            <p className="text-2xl font-extrabold text-[#0B7A4B] mt-1">
              {formatRupiah(overview.kpi.voluntary_upsell_total)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Menunggu moderasi: {overview.kpi.pending_review_offers}
            </p>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div key="adm-categories" className="gratoz-page-enter space-y-3">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-slate-700">
            <strong className="text-[#0B7A4B]">Kontrol Aktivasi Kategori Terpusat (AD-06):</strong> Kategori berstatus <strong>Aktif</strong> tampil langsung di katalog pengguna dan dapat dipilih oleh mitra usaha. Kategori <strong>Segera Hadir</strong> tampil sebagai persiapan ekosistem.
          </div>
          <div className={`grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {categories.map((cat) => {
              const isCatActive = cat.status === 'active';
              return (
                <div key={cat.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-slate-900 text-sm">{cat.name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        isCatActive ? 'bg-emerald-100 text-[#0B7A4B]' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {isCatActive ? 'Aktif' : 'Segera Hadir'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-1">{cat.tagline}</p>
                    <p className="text-[11px] text-slate-400">
                      {cat.active_offers_count ?? 0} penawaran aktif {cat.activation_note ? `• ${cat.activation_note}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {isCatActive ? (
                      <button
                        type="button"
                        onClick={() => toggleCategoryStatus(cat, 'coming_soon')}
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Jadikan Segera Hadir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleCategoryStatus(cat, 'active')}
                        className="px-3.5 py-2 rounded-xl bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Aktifkan Kategori
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'moderation' && (
        <div key="adm-moderation" className="gratoz-page-enter space-y-3">
          {offers.map((o) => (
            <div key={o.id} className={`bg-white rounded-2xl border border-slate-200 p-4 flex justify-between gap-3.5 ${isMobileView ? 'flex-col' : 'flex-row items-center gap-4'}`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-extrabold uppercase">
                    {o.status}
                  </span>
                  <span className="text-xs font-bold text-[#0B7A4B]">{o.category?.name}</span>
                  <span className="text-xs text-slate-500">• {o.partner?.name}</span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-sm">{o.title}</h3>
                <p className="text-xs text-slate-600">
                  {o.benefit_label} — {o.requires_purchase ? o.purchase_requirement_note : 'Tanpa syarat pembelian'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {o.status !== 'active' && (
                  <button
                    type="button"
                    onClick={() => moderate(o.id, 'approve_publish')}
                    className="px-3.5 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Setujui & Aktifkan
                  </button>
                )}
                {o.status === 'review' && (
                  <button
                    type="button"
                    onClick={() => moderate(o.id, 'request_revision')}
                    className="px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Minta Revisi
                  </button>
                )}
                {o.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => moderate(o.id, 'pause')}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    Jeda
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'partners' && (
        <div key="adm-partners" className={`gratoz-page-enter grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {partners.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-slate-900 text-base">{p.name}</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase">
                  {p.status}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {p.business_type} • Fokus: {p.category_focus?.toUpperCase()} • ★ {p.rating}
              </p>
              <p className="text-xs text-slate-600">{p.branches?.length ?? 0} cabang terdaftar</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'tickets' && (
        <div key="adm-tickets" className="gratoz-page-enter space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className={`bg-white rounded-2xl border border-slate-200 p-4 flex justify-between gap-3.5 ${isMobileView ? 'flex-col' : 'flex-row items-center gap-4'}`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold uppercase text-[10px]">
                    {t.status}
                  </span>
                  <span className="font-bold text-slate-900">{t.subject}</span>
                </div>
                <p className="text-xs text-slate-600">{t.message}</p>
                <p className="text-[11px] text-slate-400">
                  Pelapor: {t.user?.name} • {formatDateTimeId(t.created_at)}
                </p>
              </div>
              {t.status !== 'resolved' && (
                <button
                  type="button"
                  onClick={() => resolveTicket(t.id)}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Tandai Selesai
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'feedbacks' && (() => {
        const filteredFb = feedbacks.filter(
          (f) => feedbackFilter === 'all' || f.status === feedbackFilter
        );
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
          <div key="adm-feedbacks" className="gratoz-page-enter space-y-3">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-white rounded-2xl border border-slate-200 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total Masukan</p>
                <p className="text-xl font-extrabold text-slate-900 mt-0.5">{feedbacks.length}</p>
              </div>
              <div className="bg-sky-50/80 rounded-2xl border border-sky-200 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">Masukan Baru</p>
                <p className="text-xl font-extrabold text-sky-900 mt-0.5">
                  {feedbacks.filter((f) => f.status === 'new').length}
                </p>
              </div>
              <div className="bg-amber-50/80 rounded-2xl border border-amber-200 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">Rata-rata Rating</p>
                <p className="text-xl font-extrabold text-slate-900 mt-0.5 inline-flex items-center gap-1 justify-center">
                  <Star className="w-4 h-4 fill-[#F5B700] text-[#F5B700]" />
                  {avgRating}
                </p>
              </div>
            </div>

            {/* Filter Pills */}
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
                  onClick={() => setFeedbackFilter(pill.id)}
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

            {/* Feedback Cards */}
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
                {filteredFb.map((fb) => {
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
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'audit' && (
        <div key="adm-audit" className="gratoz-page-enter bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aktor</th>
                  <th className="px-4 py-3">Entitas</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Transisi Status</th>
                  <th className="px-4 py-3">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTimeId(log.created_at)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{log.actor?.name || 'Sistem'}</td>
                    <td className="px-4 py-3 font-mono">{log.entity_type} #{log.entity_id}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{log.action}</td>
                    <td className="px-4 py-3 font-mono">
                      {log.from_status || '-'} → {log.to_status || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{log.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <div key="adm-members" className="gratoz-page-enter space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Cari nama, nomor member (GRZ-M-...), atau kota..."
              className="w-full max-w-md px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <div className="space-y-2.5">
            {members
              .filter((m) => {
                const q = memberSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  m.name.toLowerCase().includes(q) ||
                  (m.member_number || '').toLowerCase().includes(q) ||
                  m.city.toLowerCase().includes(q)
                );
              })
              .map((m) => (
                <div key={m.id} className={`bg-white rounded-2xl border border-slate-200 p-4 flex justify-between gap-3 ${isMobileView ? 'flex-col' : 'flex-row items-center'}`}>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {m.member_number}
                      </span>
                      <h3 className="font-extrabold text-slate-900 text-sm">{m.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        m.account_status === 'active'
                          ? 'bg-emerald-100 text-[#0B7A4B]'
                          : m.account_status === 'restricted'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}>
                        {m.account_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Kota {m.city} • {m.vouchers_count} klaim • {m.redeemed_vouchers_count} ditebus • No-Show: {m.no_show_count}
                    </p>
                    {m.risk_note && <p className="text-[11px] text-amber-700 font-medium">Catatan: {m.risk_note}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {m.account_status !== 'active' && (
                      <button
                        type="button"
                        onClick={() => updateMemberStatus(m, 'active')}
                        className="px-3 py-1.5 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                      >
                        Aktifkan
                      </button>
                    )}
                    {m.account_status !== 'restricted' && (
                      <button
                        type="button"
                        onClick={() => updateMemberStatus(m, 'restricted')}
                        className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
                      >
                        Batasi Klaim
                      </button>
                    )}
                    {m.account_status !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => updateMemberStatus(m, 'suspended')}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        Tangguhkan
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'vouchers' && (
        <div key="adm-vouchers" className="gratoz-page-enter space-y-2.5">
          {vouchers.map((v) => (
            <div key={v.id} className={`bg-white rounded-2xl border p-4 flex justify-between gap-3 ${v.is_flagged ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'} ${isMobileView ? 'flex-col' : 'flex-row items-center'}`}>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-extrabold text-slate-900">{v.voucher_code}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase">
                    {v.status}
                  </span>
                  {v.is_flagged && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                      Ditandai Audit
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800">
                  {v.offer?.title} — {v.partner?.name} ({v.branch?.name})
                </p>
                <p className="text-[11px] text-slate-500">
                  Member: {v.user?.name} ({v.user?.member_number || '-'}) • {formatDateTimeId(v.claimed_at)}
                </p>
                {v.flag_reason && <p className="text-[11px] text-rose-700 font-semibold">Catatan Audit: {v.flag_reason}</p>}
              </div>
              <button
                type="button"
                onClick={() => toggleFlagVoucher(v)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  v.is_flagged ? 'bg-slate-800 text-white' : 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {v.is_flagged ? 'Lepas Tanda Audit' : 'Tandai Audit'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'roles' && (
        <div key="adm-roles" className={`gratoz-page-enter grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {rolesMatrix.map((row) => (
            <div key={row.role} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold text-slate-900 text-sm">{row.label}</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] font-mono text-[10px] font-bold">
                  {row.role}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500">Cakupan: {row.scope}</p>
              <ul className="space-y-1 text-xs text-slate-600">
                {row.capabilities.map((cap, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
