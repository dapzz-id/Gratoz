import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  History,
  LayoutGrid,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Search,
  Settings,
  Store,
  Tag,
  UserCheck,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { PartnerSummary, SupportTicket } from '../../types/gratoz';
import { formatDateTimeId } from '../../utils/format';
import {
  AdminChatBubbleCheckSvg,
  AdminHeadsetOutlineWhiteSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv, getCategoryThumb } from '../marketing/MarketingTypes.tsx';
import type { AdminMemberItem } from './AdminMembersView';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';

interface AdminSupportTicketsViewProps {
  tickets: SupportTicket[];
  members: AdminMemberItem[];
  partners: PartnerSummary[];
  onReload: () => void;
}

type RoleFilterKey = 'all' | 'member' | 'mitra' | 'other';
type StatusFilterKey = 'all' | 'open' | 'in_progress' | 'resolved';
const PAGE_SIZE = 5;

const RESPONSE_TEMPLATES = [
  'Terima kasih telah menghubungi GRATOZ. Kendala sedang kami koordinasikan dengan cabang mitra terkait.',
  'Masalah verifikasi QR sudah kami tindak lanjuti. Silakan muat ulang halaman Voucher Saya dan coba kembali.',
  'Terima kasih atas saran dan masukannya. Akan kami pertimbangkan pada pembaruan berikutnya.',
];

function getRoleBucket(role?: string): 'member' | 'mitra' | 'other' {
  if (role === 'member') return 'member';
  if (role === 'partner_owner' || role === 'partner_staff') return 'mitra';
  return 'other';
}

function getRoleLabel(role?: string): string {
  if (role === 'member') return 'Member';
  if (role === 'partner_owner' || role === 'partner_staff') return 'Mitra';
  return 'Lainnya';
}

export function AdminSupportTicketsView({
  tickets,
  members,
  partners,
  onReload,
}: AdminSupportTicketsViewProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [roleFilter, setRoleFilter] = useState<RoleFilterKey>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [responseNote, setResponseNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    user_id: '',
    partner_id: '',
    category: 'voucher',
    subject: '',
    message: '',
    status: 'open' as 'open' | 'in_progress' | 'resolved',
  });

  const [infoModal, setInfoModal] = useState<'templates' | 'guide' | 'sla' | null>(null);

  const counts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let resolved = 0;
    let memberRole = 0;
    let mitraRole = 0;
    let otherRole = 0;

    tickets.forEach((t) => {
      if (t.status === 'open') open++;
      else if (t.status === 'in_progress') inProgress++;
      else if (t.status === 'resolved') resolved++;

      const bucket = getRoleBucket(t.user?.role);
      if (bucket === 'member') memberRole++;
      else if (bucket === 'mitra') mitraRole++;
      else otherRole++;
    });

    return {
      total: tickets.length,
      open,
      inProgress,
      resolved,
      closed: 0,
      memberRole,
      mitraRole,
      otherRole,
    };
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (roleFilter !== 'all' && getRoleBucket(t.user?.role) !== roleFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;

      if (!q) return true;
      const code = `TK-${String(t.id).padStart(5, '0')}`.toLowerCase();
      return (
        code.includes(q) ||
        (t.user?.name || '').toLowerCase().includes(q) ||
        (t.partner?.name || '').toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q)
      );
    });
  }, [tickets, roleFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openDetail = (t: SupportTicket) => {
    setSelected(t);
    setResponseNote(t.response_note || '');
  };

  const handleUpdateTicket = async (
    ticket: SupportTicket,
    status: 'open' | 'in_progress' | 'resolved'
  ) => {
    setUpdating(true);
    const note =
      responseNote.trim() ||
      (status === 'resolved'
        ? 'Sudah dikoordinasikan dan diselesaikan oleh tim Admin Operasional GRATOZ.'
        : status === 'in_progress'
        ? 'Tiket sedang dalam proses penanganan oleh tim terkait.'
        : 'Tiket dikembalikan ke antrean menunggu tindak lanjut.');

    try {
      const res = await apiRequest<{ message: string; ticket: SupportTicket }>(
        `/admin/support-tickets/${ticket.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, response_note: note }),
        }
      );
      showToast(res.message, 'success');
      setSelected({ ...ticket, status, response_note: note });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui tiket', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/support-tickets', {
        method: 'POST',
        body: JSON.stringify({
          user_id: form.user_id ? Number(form.user_id) : null,
          partner_id: form.partner_id ? Number(form.partner_id) : null,
          category: form.category,
          subject: form.subject,
          message: form.message,
          status: form.status,
        }),
      });
      showToast(res.message, 'success');
      setCreateOpen(false);
      setForm({
        user_id: '',
        partner_id: '',
        category: 'voucher',
        subject: '',
        message: '',
        status: 'open',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat tiket keluhan', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'keluhan-pengaduan-gratoz.csv',
      ['ID Tiket', 'Pelapor', 'Peran', 'Mitra Terkait', 'Kategori', 'Topik', 'Pesan', 'Status', 'Tanggapan', 'Waktu'],
      filtered.map((t) => [
        `TK-${String(t.id).padStart(5, '0')}`,
        t.user?.name || '-',
        getRoleLabel(t.user?.role),
        t.partner?.name || '-',
        t.category,
        t.subject,
        t.message,
        t.status,
        t.response_note || '-',
        t.created_at,
      ])
    );
    showToast('Laporan keluhan berhasil diunduh (CSV).', 'success');
  };

  const renderStatusPill = (status: SupportTicket['status']) => {
    if (status === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] border border-emerald-200 text-[#065F3B] text-[9px] font-extrabold whitespace-nowrap">
          <RefreshCw className="w-2.5 h-2.5 shrink-0" />
          Dalam Proses
        </span>
      );
    }
    if (status === 'resolved') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEFBF3] border border-emerald-300 text-[#044B2F] text-[9px] font-extrabold whitespace-nowrap">
          <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#EEFBF3] shrink-0" />
          Selesai
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FCD34D]/80 text-[#92400E] text-[9px] font-extrabold whitespace-nowrap">
        <Clock className="w-2.5 h-2.5 shrink-0" />
        Menunggu Tindak Lanjut
      </span>
    );
  };

  const rolePills: Array<{ key: RoleFilterKey; label: string; count: number; icon: typeof Users | null }> = [
    { key: 'all', label: 'Semua', count: counts.total, icon: null },
    { key: 'member', label: 'Member', count: counts.memberRole, icon: Users },
    { key: 'mitra', label: 'Mitra', count: counts.mitraRole, icon: Store },
    { key: 'other', label: 'Lainnya', count: counts.otherRole, icon: LayoutGrid },
  ];

  const quickActions = [
    {
      label: 'Buat Tiket Manual',
      icon: PlusCircle,
      onClick: () => setCreateOpen(true),
    },
    {
      label: 'Penugasan Tiket',
      icon: UserCheck,
      onClick: () => {
        setStatusFilter('open');
        setPage(1);
      },
    },
    {
      label: 'Template Respon',
      icon: FileText,
      onClick: () => setInfoModal('templates'),
    },
    {
      label: 'Panduan Penanganan',
      icon: BookOpen,
      onClick: () => setInfoModal('guide'),
    },
    {
      label: 'SLA & Prioritas',
      icon: Settings,
      onClick: () => setInfoModal('sla'),
    },
    {
      label: 'Notifikasi Tiket',
      icon: Bell,
      onClick: () => {
        setStatusFilter('open');
        setPage(1);
        showToast(`${counts.open} tiket menunggu tindak lanjut.`, 'info');
      },
    },
  ];

  return (
    <>
      {!isMobileView ? (
        <div className="space-y-4">
          {/* Desktop Emerald Wave Hero Banner */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[26px] text-white px-7 py-5 min-h-[124px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <svg
              viewBox="0 0 1200 140"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0H295C210 52 115 92 0 132V0Z" fill="#023F27" fillOpacity="0.28" />
              <path d="M680 140C855 88 1020 58 1200 10V140H680Z" fill="#4ADE80" fillOpacity="0.34" />
            </svg>

            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminHeadsetOutlineWhiteSvg className="w-16 h-16 shrink-0" />
              <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
                  Pengelolaan Keluhan &amp; Pengaduan
                </h2>
                <p className="text-[14.5px] text-emerald-50/95 font-medium">
                  Tangani keluhan dan pengaduan dari member maupun mitra secara cepat, transparan, dan terukur.
                </p>
              </div>
            </div>

            <AdminChatBubbleCheckSvg className="relative z-10 w-[112px] h-[96px] shrink-0 -my-2 drop-shadow-[0_8px_16px_rgba(2,44,27,0.28)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* 5 Pastel KPI Tiles Row */}
          <div className="grid grid-cols-5 gap-3.5">
            <button
              type="button"
              onClick={() => { setStatusFilter('all'); setPage(1); }}
              className={`gratoz-press rounded-[20px] bg-[#EEFBF3] border border-[#D4F3E0] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'all' ? 'ring-2 ring-[#0B7A4B]/45' : ''
              }`}
            >
              <MessageSquare className="w-10 h-10 text-[#0A6A42] shrink-0 stroke-[2]" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {counts.total.toLocaleString('id-ID')}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Total Tiket
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('open'); setPage(1); }}
              className={`gratoz-press rounded-[20px] bg-[#EEF6FF] border border-[#D7E9FF] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'open' ? 'ring-2 ring-sky-500/45' : ''
              }`}
            >
              <Clock className="w-10 h-10 text-sky-600 shrink-0 stroke-[2]" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {counts.open.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-bold text-slate-800 mt-1 leading-tight">
                  Menunggu Tindak Lanjut
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('in_progress'); setPage(1); }}
              className={`gratoz-press rounded-[20px] bg-[#FFF9EB] border border-[#FCE9BA] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'in_progress' ? 'ring-2 ring-amber-500/45' : ''
              }`}
            >
              <RefreshCw className="w-10 h-10 text-amber-500 shrink-0 stroke-[2]" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {counts.inProgress.toLocaleString('id-ID')}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Dalam Proses
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('resolved'); setPage(1); }}
              className={`gratoz-press rounded-[20px] bg-[#ECFDF8] border border-[#C9F0DA] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'resolved' ? 'ring-2 ring-emerald-500/45' : ''
              }`}
            >
              <CheckCircle2 className="w-10 h-10 text-[#0A6A42] shrink-0 stroke-[2]" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {counts.resolved.toLocaleString('id-ID')}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Selesai
                </p>
              </div>
            </button>

            <div
              title="Status tiket ditutup/ditolak belum digunakan terpisah dari Selesai"
              className="rounded-[20px] bg-[#FFF1F3] border border-[#FCD9DF] px-5 py-4 flex items-center gap-4 text-left"
            >
              <XCircle className="w-10 h-10 text-rose-500 shrink-0 stroke-[2]" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {counts.closed.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-bold text-slate-800 mt-1 leading-tight">
                  Ditutup/ Ditolak
                </p>
              </div>
            </div>
          </div>

          {/* Combined Role Pills + Search + Filter Row */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              {rolePills.map((pill) => {
                const active = roleFilter === pill.key;
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setRoleFilter(pill.key);
                      setPage(1);
                    }}
                    className={`gratoz-press px-5 py-2.5 rounded-full text-[13.5px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-sm'
                        : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70 shadow-2xs'
                    }`}
                  >
                    {Icon && <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#0A6A42]'}`} />}
                    <span>{pill.label} ({pill.count.toLocaleString('id-ID')})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4.5 h-4.5 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari ID tiket, nama, topik, atau kata kunci..."
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200/95 text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`gratoz-press px-5 py-2.5 rounded-full border text-[13.5px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition shadow-2xs ${
                showFilters || statusFilter !== 'all'
                  ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                  : 'bg-white border-slate-200/95 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4 text-[#0A6A42]" />
              <span>Filter</span>
              <ChevronDown className="w-4 h-4 text-[#0A6A42]" />
            </button>
          </div>

          {showFilters && (
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-2 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 mr-1">Status:</span>
              {(
                [
                  { key: 'all', label: 'Semua Status' },
                  { key: 'open', label: 'Menunggu' },
                  { key: 'in_progress', label: 'Dalam Proses' },
                  { key: 'resolved', label: 'Selesai' },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(s.key);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                    statusFilter === s.key
                      ? 'bg-[#0B6B43] text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* Left Column: 5 Stacked Ticket Rows + Pagination */}
            <div className="col-span-7 space-y-3">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] divide-y divide-slate-100 overflow-hidden">
                {pageItems.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-extrabold text-slate-700">
                      Belum ada tiket keluhan pada filter ini
                    </p>
                    <p className="text-xs text-slate-500">
                      Pilih filter <strong>Semua</strong> atau klik <strong>Buat Tiket Manual</strong>.
                    </p>
                  </div>
                ) : (
                  pageItems.map((t) => {
                    const bucket = getRoleBucket(t.user?.role);
                    const isMitra = bucket === 'mitra';
                    const senderName = t.partner?.name && isMitra ? t.partner.name : t.user?.name || 'Pengguna';
                    const RoleIcon = isMitra ? Store : Users;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openDetail(t)}
                        className="w-full px-4 py-3 flex items-center gap-4 text-left hover:bg-emerald-50/40 cursor-pointer transition"
                      >
                        {isMitra ? (
                          <img
                            src={t.partner?.cover_url || getCategoryThumb('food', senderName)}
                            alt={senderName}
                            className="w-[82px] h-[66px] rounded-xl object-cover shrink-0 border border-slate-200/70"
                          />
                        ) : (
                          <div className="w-[82px] h-[66px] rounded-xl overflow-hidden shrink-0 border border-slate-200/70 bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] flex items-center justify-center text-white font-black text-2xl">
                            {t.user?.avatar_url ? (
                              <img src={t.user.avatar_url} alt={senderName} className="w-full h-full object-cover" />
                            ) : (
                              senderName.charAt(0).toUpperCase()
                            )}
                          </div>
                        )}

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="font-black text-[15px] text-slate-900 font-mono leading-tight">
                            TK-{String(t.id).padStart(5, '0')}
                          </p>
                          <p className="text-[12px] text-slate-800 flex items-center gap-1.5 truncate font-bold">
                            <RoleIcon className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">
                              {senderName} ({getRoleLabel(t.user?.role)})
                            </span>
                          </p>
                          <p className="text-[12px] text-slate-700 flex items-center gap-1.5 truncate font-semibold">
                            <Tag className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">{t.subject}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate font-medium">
                            <Calendar className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">{formatDateTimeId(t.created_at)}</span>
                          </p>
                        </div>

                        <span className="h-14 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                        <div className="w-[230px] shrink-0 space-y-1.5">
                          {renderStatusPill(t.status)}
                          <p className="text-[11.5px] text-slate-700 font-medium leading-snug line-clamp-2">
                            {t.response_note && t.status === 'resolved' ? t.response_note : t.message}
                          </p>
                        </div>

                        <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3] shrink-0" />
                      </button>
                    );
                  })
                )}
              </div>

              {/* Pagination Row */}
              <div className="flex items-center justify-between gap-4 text-[13px] text-slate-600 px-1">
                <span>
                  Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} dari{' '}
                  {filtered.length.toLocaleString('id-ID')} tiket
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    {(() => {
                      const pages: (number | 'dots')[] = [];
                      if (totalPages <= 5) {
                        for (let i = 1; i <= totalPages; i++) pages.push(i);
                      } else {
                        const start = Math.max(1, Math.min(safePage - 1, totalPages - 3));
                        for (let i = start; i <= Math.min(totalPages - 1, start + 2); i++) pages.push(i);
                        if (start + 2 < totalPages - 1) pages.push('dots');
                        pages.push(totalPages);
                      }
                      return pages.map((entry, idx) =>
                        entry === 'dots' ? (
                          <span key={`td-${idx}`} className="px-1.5 text-slate-400 font-bold">
                            …
                          </span>
                        ) : (
                          <button
                            key={entry}
                            type="button"
                            onClick={() => setPage(entry)}
                            className={`w-8 h-8 rounded-lg text-[13px] font-extrabold flex items-center justify-center cursor-pointer ${
                              entry === safePage
                                ? 'bg-[#0B6B43] text-white shadow-2xs'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {entry}
                          </button>
                        )
                      );
                    })()}
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Akses Cepat Penanganan (3x2 Mint Tiles) */}
            <div className="col-span-5">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-6 h-6 text-[#0A6A42] shrink-0" />
                  <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                    Akses Cepat Penanganan
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {quickActions.map((qa) => {
                    const Icon = qa.icon;
                    return (
                      <button
                        key={qa.label}
                        type="button"
                        onClick={qa.onClick}
                        className="gratoz-press min-h-[138px] p-4 rounded-2xl bg-[#EEFBF3] hover:bg-emerald-100/75 border border-[#D7F4E2] flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition"
                      >
                        <Icon className="w-10 h-10 text-[#0A6A42] stroke-[2]" />
                        <span className="text-[13.5px] font-bold text-slate-800 leading-[1.25]">
                          {qa.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 Full-Width Pill Buttons */}
          <div className="grid grid-cols-3 gap-5 pt-0.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <BarChart3 className="w-5 h-5 text-[#0A6A42]" />
              <span>Laporan Keluhan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('resolved');
                setPage(1);
              }}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <History className="w-5 h-5 text-[#0A6A42]" />
              <span>Riwayat Penanganan</span>
            </button>

            <button
              type="button"
              onClick={() => setInfoModal('sla')}
              className="gratoz-press py-3.5 px-6 rounded-full text-white text-[15.5px] font-black inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)]"
              style={{
                background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
              }}
            >
              <Settings className="w-5 h-5" />
              <span>Atur Kategori &amp; SLA</span>
            </button>
          </div>
        </div>
      ) : (
    <div className="rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white">
      {/* Seamless Diagonal Emerald Hero */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3.5 pt-3.5 pb-9' : 'px-7 pt-5 pb-11'
        }`}
        style={{
          background:
            'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
        }}
      >
        <svg
          viewBox="0 0 420 120"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="admTkRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="admTkRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#admTkRibL)" />
          <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#admTkRibR)" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminHeadsetOutlineWhiteSvg className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'} />
            <div className="min-w-0 space-y-0.5">
              <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                Pengelolaan Keluhan &amp; Pengaduan
              </h2>
              <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-xl`}>
                Tangani keluhan dan pengaduan dari member maupun mitra secara cepat, transparan, dan terukur.
              </p>
            </div>
          </div>
          <AdminChatBubbleCheckSvg className={isMobileView ? 'w-[64px] h-[56px] shrink-0 -mr-1' : 'w-[84px] h-[74px] shrink-0'} />
        </div>
      </section>

      {/* Overlapping White Rounded Top Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView ? 'rounded-t-[24px] px-2.5 pt-3 pb-3.5' : 'rounded-t-[28px] px-5 pt-4 pb-5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-2.5`}
      >
        {/* 5 Clickable Pastel KPI Tiles */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center cursor-pointer transition ${
              statusFilter === 'all' ? 'ring-2 ring-[#0B7A4B]/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <MessageSquare className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.total}
            </p>
            <p className={`${isMobileView ? 'text-[6.8px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Total Tiket
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('open'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEF6FF] text-center flex flex-col items-center cursor-pointer transition ${
              statusFilter === 'open' ? 'ring-2 ring-sky-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <Clock className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-sky-600`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.open}
            </p>
            <p className={`${isMobileView ? 'text-[6.5px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Menunggu Tindak Lanjut
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('in_progress'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center cursor-pointer transition ${
              statusFilter === 'in_progress' ? 'ring-2 ring-amber-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <RefreshCw className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.inProgress}
            </p>
            <p className={`${isMobileView ? 'text-[6.8px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Dalam Proses
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('resolved'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#ECFDF8] text-center flex flex-col items-center cursor-pointer transition ${
              statusFilter === 'resolved' ? 'ring-2 ring-emerald-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <CheckCircle2 className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.resolved}
            </p>
            <p className={`${isMobileView ? 'text-[6.8px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Selesai
            </p>
          </button>

          <div
            title="Status tiket ditutup/ditolak belum digunakan terpisah dari Selesai"
            className={`rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center ${
              isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'
            }`}
          >
            <XCircle className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-rose-500`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.closed}
            </p>
            <p className={`${isMobileView ? 'text-[6.5px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Ditutup / Ditolak
            </p>
          </div>
        </div>

        {/* Sender Role Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {rolePills.map((pill) => {
            const active = roleFilter === pill.key;
            const Icon = pill.icon;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setRoleFilter(pill.key);
                  setPage(1);
                }}
                className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {Icon && <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />}
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>

        {/* Search + Filter Pill */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID tiket, nama, atau topik..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
              showFilters || statusFilter !== 'all'
                ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                : 'bg-white border-slate-200/90 text-slate-700'
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-[#0B7A4B]" />
            <span>Filter</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#0B7A4B]" />
          </button>
        </div>

        {showFilters && (
          <div className="bg-slate-50/90 rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
            {(
              [
                { key: 'all', label: 'Semua Status' },
                { key: 'open', label: 'Menunggu' },
                { key: 'in_progress', label: 'Dalam Proses' },
                { key: 'resolved', label: 'Selesai' },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setStatusFilter(s.key);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                  statusFilter === s.key
                    ? 'bg-[#0B7A4B] text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {/* Stacked Ticket Rows */}
        {pageItems.length === 0 ? (
          <div className="bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-1.5">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-extrabold text-slate-700">
              Belum ada tiket keluhan pada filter ini
            </p>
            <p className="text-[11px] text-slate-500">
              Pilih filter <strong>Semua</strong> atau klik <strong>Buat Tiket Manual</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {pageItems.map((t) => {
              const bucket = getRoleBucket(t.user?.role);
              const isMitra = bucket === 'mitra';
              const senderName = t.partner?.name && isMitra ? t.partner.name : t.user?.name || 'Pengguna';
              const RoleIcon = isMitra ? Store : Users;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openDetail(t)}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2.5 hover:border-emerald-300 cursor-pointer transition"
                >
                  {isMitra ? (
                    <img
                      src={t.partner?.cover_url || getCategoryThumb('food', senderName)}
                      alt={senderName}
                      className="w-[48px] h-[48px] rounded-xl object-cover shrink-0 border border-slate-100"
                    />
                  ) : (
                    <div className="w-[48px] h-[48px] rounded-full overflow-hidden shrink-0 ring-2 ring-emerald-100 bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] flex items-center justify-center text-white font-extrabold text-base">
                      {t.user?.avatar_url ? (
                        <img src={t.user.avatar_url} alt={senderName} className="w-full h-full object-cover" />
                      ) : (
                        senderName.charAt(0).toUpperCase()
                      )}
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="font-extrabold text-[12px] text-slate-900 font-mono leading-tight">
                      TK-{String(t.id).padStart(5, '0')}
                    </p>
                    <p className="text-[9.5px] text-slate-700 flex items-center gap-1 truncate font-semibold">
                      <RoleIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">
                        {senderName} ({getRoleLabel(t.user?.role)})
                      </span>
                    </p>
                    <p className="text-[9.5px] text-slate-600 flex items-center gap-1 truncate">
                      <Tag className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{t.subject}</span>
                    </p>
                    <p className="text-[8.5px] text-slate-400 flex items-center gap-1 truncate">
                      <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{formatDateTimeId(t.created_at)}</span>
                    </p>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1 max-w-[144px]">
                    {renderStatusPill(t.status)}
                    <p className="text-[8.5px] text-slate-600 leading-snug line-clamp-2 text-right">
                      {t.response_note && t.status === 'resolved' ? t.response_note : t.message}
                    </p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5 pt-0.5">
          <span>
            Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
            {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} tiket
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .slice(Math.max(0, safePage - 2), Math.max(3, safePage + 1))
                .map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`w-6.5 h-6.5 rounded-lg text-[10.5px] font-extrabold flex items-center justify-center cursor-pointer ${
                      num === safePage
                        ? 'bg-[#0B7A4B] text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Akses Cepat Penanganan */}
        <div className="rounded-2xl bg-white border border-slate-200/85 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.12)] p-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <h3 className="text-[12px] sm:text-sm font-extrabold text-slate-900">
              Akses Cepat Penanganan
            </h3>
          </div>
          <div className="rounded-xl bg-[#F2FBF6] border border-[#DCF3E5] px-1.5 py-2.5 grid grid-cols-6 gap-0.5 divide-x divide-emerald-200/70">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={qa.onClick}
                  className="gratoz-press px-0.5 flex flex-col items-center text-center gap-1 cursor-pointer group"
                >
                  <Icon className="w-4.5 h-4.5 text-[#0B7A4B] group-hover:scale-105 transition" />
                  <span className="text-[7.5px] sm:text-[9.5px] font-bold text-slate-700 leading-[1.15]">
                    {qa.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom 3-Button Pill Bar */}
        <div className="grid grid-cols-12 gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 hover:bg-emerald-50 text-[#044B2F] text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            <span className="truncate">Laporan Keluhan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('resolved');
              setPage(1);
            }}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            <span className="truncate">Riwayat</span>
          </button>
          <button
            type="button"
            onClick={() => setInfoModal('sla')}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Kategori &amp; SLA</span>
          </button>
        </div>
      </div>
    </div>
      )}

      {/* Ticket Detail & Handling Modal */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelected(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Penanganan Tiket TK-{String(selected.id).padStart(5, '0')}
                </h4>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {renderStatusPill(selected.status)}
                  <span className="text-[10.5px] text-slate-400">
                    {formatDateTimeId(selected.created_at)}
                  </span>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5">
                  <h5 className="font-extrabold text-sm text-slate-900">{selected.subject}</h5>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">{selected.message}</p>
                  <p className="text-[10.5px] text-slate-500 pt-1 border-t border-slate-200/70">
                    Pelapor: <strong>{selected.user?.name || '-'}</strong> ({getRoleLabel(selected.user?.role)})
                    {selected.partner?.name ? ` • Mitra: ${selected.partner.name}` : ''}
                    {selected.voucher?.voucher_code ? ` • Voucher: ${selected.voucher.voucher_code}` : ''}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Template Balasan Cepat</label>
                  <div className="flex flex-wrap gap-1.5">
                    {RESPONSE_TEMPLATES.map((tpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setResponseNote(tpl)}
                        className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-[10px] font-bold cursor-pointer"
                      >
                        Template {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggapan / Catatan Admin</label>
                  <textarea
                    rows={3}
                    value={responseNote}
                    onChange={(e) => setResponseNote(e.target.value)}
                    placeholder="Tulis balasan untuk pelapor (otomatis dikirim ke notifikasi pengguna)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={updating || selected.status === 'open'}
                    onClick={() => handleUpdateTicket(selected, 'open')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-amber-100 hover:bg-amber-200 disabled:opacity-45 text-amber-900 text-[10px] font-extrabold cursor-pointer"
                  >
                    Menunggu
                  </button>
                  <button
                    type="button"
                    disabled={updating || selected.status === 'in_progress'}
                    onClick={() => handleUpdateTicket(selected, 'in_progress')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-sky-100 hover:bg-sky-200 disabled:opacity-45 text-sky-900 text-[10px] font-extrabold cursor-pointer"
                  >
                    Dalam Proses
                  </button>
                  <button
                    type="button"
                    disabled={updating || selected.status === 'resolved'}
                    onClick={() => handleUpdateTicket(selected, 'resolved')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] disabled:opacity-45 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Create Ticket Manual Modal */}
      {createOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setCreateOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Buat Tiket Keluhan Manual</h4>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateTicket} className="p-4 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Member Pelapor</label>
                    <select
                      value={form.user_id}
                      onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">Admin Internal</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mitra Terkait</label>
                    <select
                      value={form.partner_id}
                      onChange={(e) => setForm({ ...form, partner_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">Tidak ada</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="voucher">Kendala Voucher</option>
                      <option value="partner">Kendala Mitra</option>
                      <option value="menu">Info Menu / Promo</option>
                      <option value="account">Akun Member</option>
                      <option value="other">Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status Awal</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as 'open' | 'in_progress' | 'resolved' })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="open">Menunggu Tindak Lanjut</option>
                      <option value="in_progress">Dalam Proses</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Topik / Judul</label>
                  <input
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Contoh: Voucher tidak bisa dipindai di cabang"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Isi Keluhan</label>
                  <textarea
                    required
                    rows={3}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Jelaskan kronologi kendala..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                >
                  {creating ? 'Menyimpan...' : 'Simpan Tiket Keluhan'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Templates / Guide / SLA Modal */}
      {infoModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setInfoModal(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  {infoModal === 'templates'
                    ? 'Template Respon Cepat'
                    : infoModal === 'guide'
                    ? 'Panduan Penanganan Keluhan'
                    : 'Target SLA & Prioritas Tiket'}
                </h4>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 text-xs text-slate-700 leading-relaxed">
                {infoModal === 'templates' &&
                  RESPONSE_TEMPLATES.map((tpl, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-[#EEFBF3] border border-[#DCF3E5]">
                      <strong className="text-[#044B2F] block mb-0.5">Template {i + 1}</strong>
                      {tpl}
                    </div>
                  ))}
                {infoModal === 'guide' && (
                  <>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <strong className="text-slate-900 block">1. Verifikasi Bukti</strong>
                      Cek kode voucher, status klaim, dan catatan cabang mitra terkait.
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <strong className="text-slate-900 block">2. Ubah Status &amp; Balas</strong>
                      Perbarui ke <em>Dalam Proses</em> saat investigasi, lalu <em>Selesai</em> dengan catatan balasan jelas.
                    </div>
                  </>
                )}
                {infoModal === 'sla' && (
                  <>
                    <div className="p-2.5 rounded-xl bg-[#FFF1F3] border border-rose-200">
                      <strong className="text-rose-800 block">Prioritas Tinggi (Kendala Voucher / QR)</strong>
                      Target respon awal ≤ 2 jam, penyelesaian ≤ 24 jam.
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FFF9EB] border border-[#FCE9BA]">
                      <strong className="text-amber-900 block">Prioritas Normal (Info Menu / Akun)</strong>
                      Target respon awal ≤ 6 jam, penyelesaian ≤ 48 jam.
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#EEFBF3] border border-[#DCF3E5]">
                      <strong className="text-[#044B2F] block">Masukan &amp; Saran</strong>
                      Target tinjauan ≤ 3 hari kerja.
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </>
  );
}
