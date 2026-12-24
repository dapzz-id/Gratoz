import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Lock,
  Mail,
  MessageSquareWarning,
  ShieldCheck,
  Store,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { GratozLogo } from '../../components/GratozLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  AdminOverviewResponse,
  AuditLogEntry,
  Offer,
  PartnerSummary,
  SupportTicket,
} from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

type AdminTab = 'overview' | 'moderation' | 'partners' | 'tickets' | 'audit';

export function AdminPortalPage() {
  const { user, loginWithPassword, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [partners, setPartners] = useState<PartnerSummary[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const loadAll = async () => {
    if (!isAdmin) return;
    try {
      const [ov, of, pt, tk, au] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview'),
        apiRequest<{ offers: Offer[] }>('/admin/offers'),
        apiRequest<{ partners: PartnerSummary[] }>('/admin/partners'),
        apiRequest<{ tickets: SupportTicket[] }>('/admin/support-tickets'),
        apiRequest<{ audit_logs: AuditLogEntry[] }>('/admin/audit-logs'),
      ]);
      setOverview(ov);
      setOffers(of.offers);
      setPartners(pt.partners);
      setTickets(tk.tickets);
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

  return (
    <div className={`max-w-7xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div className={`bg-slate-900 text-white flex flex-col gap-3 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-5'}`}>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className={`${isMobileView ? 'text-base' : 'text-xl'} font-extrabold`}>Konsol Operasional & Tata Kelola GRATOZ</h1>
            <p className="text-xs text-slate-300">
              Moderasi kepatuhan manfaat gratis, pemantauan FOOD & FUN, dan jejak audit sistem.
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: 'KPI Ekosistem', icon: Activity },
          { id: 'moderation', label: `Moderasi Penawaran (${overview?.kpi.pending_review_offers ?? 0})`, icon: ClipboardCheck },
          { id: 'partners', label: 'Mitra Usaha', icon: Store },
          { id: 'tickets', label: `Tiket & Komplain (${overview?.kpi.open_tickets_count ?? 0})`, icon: MessageSquareWarning },
          { id: 'audit', label: 'Jejak Audit', icon: FileSearch },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                tab === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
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
    </div>
  );
}
