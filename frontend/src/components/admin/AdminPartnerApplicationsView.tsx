import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  FileCheck,
  FileText,
  Filter,
  Flower2,
  Gamepad2,
  Hourglass,
  MapPin,
  Mic,
  PlusCircle,
  Search,
  Store,
  User,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AuditLogEntry, Offer, PartnerSummary } from '../../types/gratoz';
import { AdminPartnerVerificationDetail } from './AdminPartnerVerificationDetail';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';
import { formatDateId } from '../../utils/format';
import {
  AdminClipboardUserOutlineSvg,
  KpiCheckGoldSvg,
  KpiDocGreenSvg,
  KpiHourglassBlueSvg,
  KpiUserPlusVioletSvg,
  KpiXCircleRedSvg,
  ProspectStorePlusSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv, getCategoryThumb } from '../marketing/MarketingTypes.tsx';

export interface AdminPartnerRow extends PartnerSummary {
  created_at?: string;
  offers_count?: number;
  vouchers_count?: number;
  rejection_reason?: string | null;
  owner?: { id: number; name: string; email?: string | null; phone?: string | null } | null;
}

interface AdminPartnerApplicationsViewProps {
  partners: AdminPartnerRow[];
  offers: Offer[];
  auditLogs: AuditLogEntry[];
  onReload: () => void;
  onOpenOverview: () => void;
  onExportReport?: () => void;
}

type StatusPillKey = 'semua' | 'menunggu' | 'siap_aktivasi' | 'disetujui' | 'ditolak';
const PAGE_SIZE = 5;

const REGISTRATION_STEPS = [
  { key: 'pengajuan', label: 'Pengajuan Mitra', icon: FileText },
  { key: 'verifikasi', label: 'Verifikasi Data', icon: Search },
  { key: 'validasi', label: 'Validasi Dokumen', icon: FileCheck },
  { key: 'persetujuan', label: 'Persetujuan Admin', icon: CheckCircle2 },
  { key: 'aktivasi', label: 'Aktivasi Mitra', icon: Store },
] as const;

export function AdminPartnerApplicationsView({
  partners,
  offers,
  auditLogs,
  onReload,
  onOpenOverview,
  onExportReport,
}: AdminPartnerApplicationsViewProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<StatusPillKey>('semua');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'food' | 'fun'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<AdminPartnerRow | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category_focus: 'food' as 'food' | 'fun' | 'both',
    business_type: 'Restoran',
    city: 'Bekasi',
    district: '',
    address: '',
    phone: '',
    description: '',
    status: 'pending' as 'pending' | 'active',
  });

  const pendingCount = useMemo(
    () => partners.filter((p) => p.status === 'pending').length,
    [partners]
  );
  const activeCount = useMemo(
    () => partners.filter((p) => p.status === 'active').length,
    [partners]
  );
  const readyToActivateCount = useMemo(
    () => partners.filter((p) => p.status === 'active' && (p.offers_count ?? 0) === 0).length,
    [partners]
  );
  const rejectedCount = useMemo(
    () => partners.filter((p) => p.status === 'suspended').length,
    [partners]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (statusFilter === 'menunggu' && p.status !== 'pending') return false;
      if (statusFilter === 'siap_aktivasi' && !(p.status === 'active' && (p.offers_count ?? 0) === 0)) return false;
      if (statusFilter === 'disetujui' && p.status !== 'active') return false;
      if (statusFilter === 'ditolak' && p.status !== 'suspended') return false;

      if (catFilter !== 'all' && p.category_focus !== catFilter && p.category_focus !== 'both') {
        return false;
      }
      if (!q) return true;
      const code = `MT-${String(p.id).padStart(5, '0')}`.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.owner?.name || '').toLowerCase().includes(q) ||
        (p.branches?.[0]?.city || '').toLowerCase().includes(q) ||
        (p.branches?.[0]?.district || '').toLowerCase().includes(q) ||
        code.includes(q)
      );
    });
  }, [partners, statusFilter, catFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleStatusChange = async (
    partner: AdminPartnerRow,
    nextStatus: 'active' | 'pending' | 'suspended',
    reason?: string
  ) => {
    setUpdatingStatus(true);
    try {
      const res = await apiRequest<{ message: string }>(`/admin/partners/${partner.id}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status: nextStatus,
          reason:
            reason?.trim() ||
            (nextStatus === 'active'
              ? 'Disetujui & diaktifkan oleh Admin Operasional GRATOZ'
              : nextStatus === 'suspended'
              ? 'Ditolak / ditangguhkan oleh Admin Operasional GRATOZ'
              : 'Dikembalikan ke antrean verifikasi Admin'),
        }),
      });
      showToast(res.message, 'success');
      setSelected({ ...partner, status: nextStatus });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status mitra', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/partners', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast(res.message, 'success');
      setAddOpen(false);
      setForm({
        name: '',
        category_focus: 'food',
        business_type: 'Restoran',
        city: 'Bekasi',
        district: '',
        address: '',
        phone: '',
        description: '',
        status: 'pending',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan pengajuan mitra', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'pengajuan-registrasi-mitra-gratoz.csv',
      ['ID', 'Nama Usaha', 'Kategori', 'Jenis Usaha', 'Kota', 'Pemilik', 'Status', 'Cabang', 'Program', 'Tanggal'],
      filtered.map((p) => [
        `MT-${String(p.id).padStart(5, '0')}`,
        p.name,
        (p.category_focus || 'food').toUpperCase(),
        p.business_type,
        p.branches?.[0]?.city || '-',
        p.owner?.name || '-',
        p.status || '-',
        p.branches?.length ?? 0,
        p.offers_count ?? 0,
        p.created_at || '-',
      ])
    );
    showToast('Daftar pengajuan mitra berhasil diunduh (CSV).', 'success');
  };

  const getCatIcon = (p: AdminPartnerRow) => {
    const hay = `${p.category_focus || ''} ${p.business_type || ''} ${p.name}`.toLowerCase();
    if (hay.includes('karaoke') || hay.includes('sing')) return Mic;
    if (hay.includes('biliar') || hay.includes('billiard') || hay.includes('cue')) return Gamepad2;
    if (hay.includes('spa') || hay.includes('relaks') || hay.includes('care')) return Flower2;
    if (hay.includes('kopi') || hay.includes('kafe') || hay.includes('coffee') || hay.includes('matcha') || hay.includes('teh')) return Coffee;
    return Utensils;
  };

  const renderStatusPill = (partner: AdminPartnerRow) => {
    const status = partner.status;
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FCD34D]/80 text-[#92400E] text-[9px] font-extrabold whitespace-nowrap">
          <Hourglass className="w-2.5 h-2.5 shrink-0" />
          Menunggu Verifikasi
        </span>
      );
    }
    if (status === 'suspended') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1F2] border border-rose-200 text-rose-700 text-[9px] font-extrabold whitespace-nowrap">
          <XCircle className="w-2.5 h-2.5 shrink-0" />
          Ditolak
        </span>
      );
    }
    if ((partner.offers_count ?? 0) === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 text-[#065F3B] text-[9px] font-extrabold whitespace-nowrap">
          <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#ECFDF5] shrink-0" />
          Siap Aktivasi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold whitespace-nowrap">
        <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#DCFCE7] shrink-0" />
        Aktif
      </span>
    );
  };

  const statusPills: Array<{ key: StatusPillKey; label: string; count: number }> = [
    { key: 'semua', label: 'Semua', count: partners.length },
    { key: 'menunggu', label: 'Menunggu', count: pendingCount },
    { key: 'siap_aktivasi', label: 'Siap Aktivasi', count: readyToActivateCount },
    { key: 'disetujui', label: 'Aktif', count: activeCount },
    { key: 'ditolak', label: 'Ditolak', count: rejectedCount },
  ];

  const activeSelectedPartner = selected
    ? partners.find((p) => p.id === selected.id) || selected
    : null;

  if (activeSelectedPartner) {
    return (
      <div className={isMobileView ? 'px-1 py-1' : ''}>
        <AdminPartnerVerificationDetail
          key={activeSelectedPartner.id}
          partner={activeSelectedPartner}
          offers={offers}
          auditLogs={auditLogs}
          isMobileView={isMobileView}
          mobilePreviewMode={mobilePreviewMode}
          submitting={updatingStatus}
          onBack={() => setSelected(null)}
          onUpdateStatus={handleStatusChange}
        />
      </div>
    );
  }

  return (
    <div className={isMobileView ? 'bg-white min-h-full' : ''}>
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
              <AdminClipboardUserOutlineSvg className="w-16 h-[70px] shrink-0" />
              <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
                  Daftar Pengajuan &amp; Registrasi Mitra
                </h2>
                <p className="text-[14.5px] text-emerald-50/95 font-medium">
                  Kelola pengajuan mitra baru, periksa kelengkapan data, verifikasi dokumen, dan tetapkan status registrasi.
                </p>
              </div>
            </div>

            <ProspectStorePlusSvg className="relative z-10 w-[112px] h-[102px] shrink-0 -my-2 drop-shadow-[0_8px_16px_rgba(2,44,27,0.28)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* 5 Pastel KPI Tiles Row */}
          <div className="grid grid-cols-5 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('semua');
                setPage(1);
              }}
              className={`gratoz-press rounded-[20px] bg-[#EEFBF3] border border-[#D4F3E0] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'semua' ? 'ring-2 ring-[#0B7A4B]/45' : 'hover:border-[#0B7A4B]/40'
              }`}
            >
              <KpiDocGreenSvg className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {partners.length}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Total Pengajuan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('menunggu');
                setPage(1);
              }}
              className={`gratoz-press rounded-[20px] bg-[#EEF6FF] border border-[#D7E9FF] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'menunggu' ? 'ring-2 ring-sky-500/45' : 'hover:border-sky-400/50'
              }`}
            >
              <KpiHourglassBlueSvg className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {pendingCount}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Menunggu Verifikasi
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('siap_aktivasi');
                setPage(1);
              }}
              title="Mitra yang sudah disetujui dan belum memiliki program penawaran aktif"
              className={`gratoz-press rounded-[20px] bg-[#FFF9EB] border border-[#FCE9BA] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'siap_aktivasi' ? 'ring-2 ring-amber-500/45' : 'hover:border-amber-400/60'
              }`}
            >
              <KpiCheckGoldSvg className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {readyToActivateCount}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Disetujui (Siap Aktivasi)
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ditolak');
                setPage(1);
              }}
              className={`gratoz-press rounded-[20px] bg-[#FFF1F3] border border-[#FCD9DF] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'ditolak' ? 'ring-2 ring-rose-400/45' : 'hover:border-rose-300'
              }`}
            >
              <KpiXCircleRedSvg className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {rejectedCount}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Ditolak
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('disetujui');
                setPage(1);
              }}
              className={`gratoz-press rounded-[20px] bg-[#F4F0FF] border border-[#E4DCFF] px-5 py-4 flex items-center gap-4 text-left cursor-pointer transition ${
                statusFilter === 'disetujui' ? 'ring-2 ring-violet-500/45' : 'hover:border-violet-300'
              }`}
            >
              <KpiUserPlusVioletSvg className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[28px] font-black text-slate-950 leading-none tabular-nums">
                  {activeCount}
                </p>
                <p className="text-[12.5px] font-bold text-slate-800 mt-1 leading-tight">
                  Mitra Aktif
                </p>
              </div>
            </button>
          </div>

          {/* Combined Pills + Search + Filter Row */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { key: 'semua' as StatusPillKey, label: 'Semua', count: partners.length },
                  { key: 'menunggu' as StatusPillKey, label: 'Menunggu', count: pendingCount },
                  { key: 'disetujui' as StatusPillKey, label: 'Disetujui', count: activeCount },
                  { key: 'ditolak' as StatusPillKey, label: 'Ditolak', count: rejectedCount },
                ]
              ).map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(pill.key);
                      setPage(1);
                    }}
                    className={`gratoz-press px-5 py-2.5 rounded-full text-[13.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-sm'
                        : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70 shadow-2xs'
                    }`}
                  >
                    {pill.label} ({pill.count})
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
                placeholder="Cari nama usaha, pemilik, atau ID pengajuan..."
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200/95 text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`gratoz-press px-5 py-2.5 rounded-full border text-[13.5px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition shadow-2xs ${
                showFilters || catFilter !== 'all' || statusFilter === 'siap_aktivasi'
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
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-3 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Kategori:</span>
                {(
                  [
                    { key: 'all', label: 'Semua Kategori' },
                    { key: 'food', label: 'FOOD' },
                    { key: 'fun', label: 'FUN' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setCatFilter(c.key);
                      setPage(1);
                    }}
                    className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                      catFilter === c.key ? 'bg-[#0B6B43] text-white' : 'bg-slate-50 border border-slate-200 text-slate-700'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <span className="h-5 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  setStatusFilter(statusFilter === 'siap_aktivasi' ? 'semua' : 'siap_aktivasi');
                  setPage(1);
                }}
                className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                  statusFilter === 'siap_aktivasi'
                    ? 'bg-amber-500 text-white'
                    : 'bg-[#FFF9EB] border border-[#FCE9BA] text-[#92400E]'
                }`}
              >
                Hanya Siap Aktivasi ({readyToActivateCount})
              </button>
            </div>
          )}

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* Left Column: 5 Stacked Partner Rows + Pagination */}
            <div className="col-span-7 space-y-3">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] divide-y divide-slate-100 overflow-hidden">
                {pageItems.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <Store className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-extrabold text-slate-700">
                      Belum ada pengajuan mitra pada filter ini
                    </p>
                    <p className="text-xs text-slate-500">
                      Pilih filter <strong>Semua</strong> atau klik <strong>Registrasi Manual</strong>.
                    </p>
                  </div>
                ) : (
                  pageItems.map((p) => {
                    const CatIcon = getCatIcon(p);
                    const primaryBranch = p.branches?.[0];
                    const loc = primaryBranch
                      ? primaryBranch.district || primaryBranch.city
                      : 'Indonesia';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelected(p)}
                        className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-emerald-50/40 cursor-pointer transition"
                      >
                        <img
                          src={p.logo_url || p.cover_url || getCategoryThumb(p.category_focus, p.name)}
                          alt={p.name}
                          className="w-[126px] h-[78px] rounded-xl object-cover shrink-0 border border-slate-200/70"
                        />

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <h4 className="font-black text-[15.5px] text-slate-900 truncate leading-snug">
                            {p.name}
                          </h4>
                          <p className="text-[12px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                            <CatIcon className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">
                              <span className="uppercase font-extrabold">{p.category_focus}</span> – {p.business_type}
                            </span>
                          </p>
                          <p className="text-[12px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">{loc}</span>
                          </p>
                          <p className="text-[12px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                            <User className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">
                              {p.owner?.name?.split('(')[0]?.trim() || 'Mitra GRATOZ'}
                            </span>
                          </p>
                        </div>

                        <div className="w-[205px] shrink-0 space-y-1.5 pl-3 border-l border-slate-100">
                          {renderStatusPill(p)}
                          <p className="text-[11px] text-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap">
                            <Calendar className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span>
                              {p.status === 'active'
                                ? (p.offers_count ?? 0) === 0
                                  ? 'Disetujui:'
                                  : 'Aktif:'
                                : p.status === 'suspended'
                                ? 'Ditolak:'
                                : 'Diajukan:'}{' '}
                              {formatDateId(p.created_at)}
                            </span>
                          </p>
                          {p.status === 'suspended' && p.rejection_reason ? (
                            <p className="text-[11px] text-rose-700 font-semibold flex items-center gap-1.5 truncate">
                              <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span className="truncate">Alasan: {p.rejection_reason}</span>
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap">
                              <Store className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                              <span>
                                {p.branches?.length ?? 0} Cabang • {p.offers_count ?? 0} Program
                              </span>
                            </p>
                          )}
                        </div>

                        <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3] shrink-0" />
                      </button>
                    );
                  })
                )}
              </div>

              {/* Pagination Row under Left List */}
              <div className="flex items-center justify-between gap-4 text-[13px] text-slate-600 px-1">
                <span>
                  Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} pengajuan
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
                          <span key={`ad-${idx}`} className="px-1.5 text-slate-400 font-bold">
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

            {/* Right Column: Proses Registrasi Mitra + 3 Action Tiles */}
            <div className="col-span-5 space-y-5">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-6 h-6 text-[#0A6A42] shrink-0" />
                  <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                    Proses Registrasi Mitra
                  </h3>
                </div>

                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-3 py-7 flex items-start justify-between gap-1">
                  {REGISTRATION_STEPS.map((step, idx) => {
                    const Icon = step.icon;
                    return (
                      <div key={step.key} className="contents">
                        <div className="flex-1 min-w-0 flex flex-col items-center text-center gap-2.5">
                          <Icon className="w-9 h-9 text-[#0A6A42] stroke-[2]" />
                          <span className="text-[12.5px] font-bold text-slate-800 leading-[1.2] px-0.5">
                            {step.label}
                          </span>
                        </div>
                        {idx < REGISTRATION_STEPS.length - 1 && (
                          <ChevronRight className="w-5 h-5 text-[#0A6A42]/80 shrink-0 mt-2 stroke-[2.2]" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={handleExport}
                  className="gratoz-press min-h-[108px] px-3 py-4 rounded-[20px] bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] flex flex-col items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
                >
                  <Download className="w-7 h-7 text-[#0A6A42] stroke-[2.2]" />
                  <span className="text-[14.5px] font-extrabold leading-tight text-center">
                    Unduh Daftar
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => (onExportReport ? onExportReport() : onOpenOverview())}
                  className="gratoz-press min-h-[108px] px-3 py-4 rounded-[20px] bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] flex flex-col items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
                >
                  <BarChart3 className="w-7 h-7 text-[#0A6A42] stroke-[2.2]" />
                  <span className="text-[14.5px] font-extrabold leading-tight text-center">
                    Ekspor Laporan
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="gratoz-press min-h-[108px] px-3 py-4 rounded-[20px] text-white flex flex-col items-center justify-center gap-2 shadow-[0_12px_24px_-10px_rgba(11,122,75,0.68)] cursor-pointer transition"
                  style={{
                    background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 62%, #045A38 100%)',
                  }}
                >
                  <PlusCircle className="w-7 h-7 stroke-[2.2]" />
                  <span className="text-[14.5px] font-black leading-tight text-center">
                    Registrasi Manual
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
      /* Seamless Diagonal Emerald Hero (Mobile) */
      <div className="rounded-none">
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
              <linearGradient id="admAppRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="admAppRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
              </linearGradient>
            </defs>
            <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#admAppRibL)" />
            <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#admAppRibR)" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <AdminClipboardUserOutlineSvg className={isMobileView ? 'w-10 h-11 shrink-0' : 'w-12 h-13 shrink-0'} />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Daftar Pengajuan &amp; Registrasi Mitra
                </h2>
                <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-lg`}>
                  Kelola pengajuan mitra baru, periksa kelengkapan data, verifikasi dokumen, dan tetapkan status registrasi.
                </p>
              </div>
            </div>
            <ProspectStorePlusSvg className={isMobileView ? 'w-[66px] h-[62px] shrink-0 -mr-1' : 'w-[84px] h-[78px] shrink-0'} />
          </div>
        </section>

        {/* Overlapping White Rounded Sheet */}
        <div
          className={`relative z-10 -mt-5 bg-white ${
            isMobileView ? 'rounded-t-[24px] px-3 pt-3.5 pb-4' : 'rounded-t-[28px] px-5 pt-5 pb-6'
          } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-3`}
        >
          {/* 5 Pastel KPI Tiles in One Row (Clickable Filters) */}
          <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('semua');
                setPage(1);
              }}
              className={`gratoz-press rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center justify-start cursor-pointer transition ${
                statusFilter === 'semua' ? 'ring-2 ring-[#0B7A4B]/50' : ''
              } ${isMobileView ? 'px-1 py-2.5' : 'px-3 py-3.5'}`}
            >
              <KpiDocGreenSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7 h-7 mb-1.5'} />
              <p className={`${isMobileView ? 'text-[14.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
                {partners.length}
              </p>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1.5 leading-[1.15]`}>
                Total
                <br />
                Pengajuan
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('menunggu');
                setPage(1);
              }}
              className={`gratoz-press rounded-2xl bg-[#EEF6FF] text-center flex flex-col items-center justify-start cursor-pointer transition ${
                statusFilter === 'menunggu' ? 'ring-2 ring-sky-500/50' : ''
              } ${isMobileView ? 'px-1 py-2.5' : 'px-3 py-3.5'}`}
            >
              <KpiHourglassBlueSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7 h-7 mb-1.5'} />
              <p className={`${isMobileView ? 'text-[14.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
                {pendingCount}
              </p>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1.5 leading-[1.15]`}>
                Menunggu
                <br />
                Verifikasi
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('siap_aktivasi');
                setPage(1);
              }}
              title="Mitra yang sudah disetujui dan belum memiliki program penawaran aktif"
              className={`gratoz-press rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center justify-start cursor-pointer transition ${
                statusFilter === 'siap_aktivasi' ? 'ring-2 ring-amber-500/50' : ''
              } ${isMobileView ? 'px-0.5 py-2.5' : 'px-3 py-3.5'}`}
            >
              <KpiCheckGoldSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7 h-7 mb-1.5'} />
              <p className={`${isMobileView ? 'text-[14.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
                {readyToActivateCount}
              </p>
              <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1.5 leading-[1.15]`}>
                Disetujui
                <br />
                (Siap Aktivasi)
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ditolak');
                setPage(1);
              }}
              className={`gratoz-press rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center justify-start cursor-pointer transition ${
                statusFilter === 'ditolak' ? 'ring-2 ring-rose-400/50' : ''
              } ${isMobileView ? 'px-1 py-2.5' : 'px-3 py-3.5'}`}
            >
              <KpiXCircleRedSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7 h-7 mb-1.5'} />
              <p className={`${isMobileView ? 'text-[14.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
                {rejectedCount}
              </p>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1.5 leading-[1.15]`}>
                Ditolak
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('disetujui');
                setPage(1);
              }}
              className={`gratoz-press rounded-2xl bg-[#F5F3FF] text-center flex flex-col items-center justify-start cursor-pointer transition ${
                statusFilter === 'disetujui' ? 'ring-2 ring-violet-500/50' : ''
              } ${isMobileView ? 'px-1 py-2.5' : 'px-3 py-3.5'}`}
            >
              <KpiUserPlusVioletSvg className={isMobileView ? 'w-6 h-6 mb-1' : 'w-7 h-7 mb-1.5'} />
              <p className={`${isMobileView ? 'text-[14.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
                {activeCount}
              </p>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1.5 leading-[1.15]`}>
                Mitra
                <br />
                Aktif
              </p>
            </button>
          </div>

          {/* Status Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {statusPills.map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.key);
                    setPage(1);
                  }}
                  className={`gratoz-press px-3 py-1.5 rounded-full text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition ${
                    active
                      ? 'bg-[#0B7A4B] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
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
                placeholder="Cari usaha, pemilik, atau ID..."
                className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
                showFilters || catFilter !== 'all'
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
                  { key: 'all', label: 'Semua Kategori' },
                  { key: 'food', label: 'FOOD' },
                  { key: 'fun', label: 'FUN' },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setCatFilter(c.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                    catFilter === c.key ? 'bg-[#0B7A4B] text-white' : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* Stacked White Partner Application Cards */}
          {pageItems.length === 0 ? (
            <div className="bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
              <Store className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-extrabold text-slate-700">
                Belum ada pengajuan mitra pada filter ini
              </p>
              <p className="text-[11px] text-slate-500">
                Pilih filter <strong>Semua</strong> atau klik <strong>Registrasi Manual</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {pageItems.map((p) => {
                const CatIcon = getCatIcon(p);
                const primaryBranch = p.branches?.[0];
                const loc = primaryBranch
                  ? primaryBranch.district || primaryBranch.city
                  : 'Indonesia';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelected(p)}
                    className="w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2.5 hover:border-emerald-300 cursor-pointer transition"
                  >
                    <img
                      src={p.logo_url || p.cover_url || getCategoryThumb(p.category_focus, p.name)}
                      alt={p.name}
                      className="w-[70px] h-[58px] rounded-xl object-cover shrink-0 border border-slate-100"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <h4 className="font-extrabold text-[12.5px] text-slate-900 truncate leading-snug">
                        {p.name}
                      </h4>
                      <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                        <CatIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">
                          <span className="uppercase font-bold">{p.category_focus}</span> – {p.business_type}
                        </span>
                      </p>
                      <p className="text-[9.5px] text-slate-600 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{loc}</span>
                      </p>
                      <p className="text-[9.5px] text-slate-500 flex items-center gap-1 truncate">
                        <User className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{p.owner?.name?.split('(')[0]?.trim() || 'Mitra GRATOZ'}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1 max-w-[148px]">
                      {renderStatusPill(p)}
                      <span className="text-[8.5px] text-slate-500 inline-flex items-center gap-0.5 whitespace-nowrap">
                        <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        <span>
                          {p.status === 'active'
                            ? (p.offers_count ?? 0) === 0
                              ? 'Disetujui:'
                              : 'Aktif:'
                            : p.status === 'suspended'
                            ? 'Ditolak:'
                            : 'Diajukan:'}{' '}
                          {formatDateId(p.created_at)}
                        </span>
                      </span>
                      {p.status === 'suspended' && p.rejection_reason ? (
                        <span className="text-[8.5px] text-rose-700 font-semibold truncate max-w-full">
                          Alasan: {p.rejection_reason}
                        </span>
                      ) : (
                        <span className="text-[8.5px] text-slate-600 inline-flex items-center gap-0.5 whitespace-nowrap font-semibold">
                          <Store className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                          <span>
                            {p.branches?.length ?? 0} Cabang • {p.offers_count ?? 0} Program
                          </span>
                        </span>
                      )}
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Pagination Row */}
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5 pt-0.5">
            <span>
              Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
              {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} pengajuan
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
                      <span key={`d-${idx}`} className="px-1 text-slate-400 font-bold">
                        ...
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setPage(entry)}
                        className={`w-6.5 h-6.5 rounded-lg text-[10.5px] font-extrabold flex items-center justify-center cursor-pointer ${
                          entry === safePage
                            ? 'bg-[#0B7A4B] text-white shadow-2xs'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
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
                  className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Proses Registrasi Mitra — 5-Step Horizontal Chevron Stepper */}
          <div className="rounded-2xl bg-white border border-slate-200/85 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.12)] p-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
              <h3 className="text-[12.5px] sm:text-sm font-extrabold text-slate-900">
                Proses Registrasi Mitra
              </h3>
            </div>

            <div className="rounded-xl bg-[#F2FBF6] border border-[#DCF3E5] px-2 py-3 flex items-start justify-between gap-0.5 overflow-x-auto no-scrollbar">
              {REGISTRATION_STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div key={step.key} className="contents">
                    <div className="flex-1 min-w-[54px] flex flex-col items-center text-center gap-1.5">
                      <div className="w-7 h-7 rounded-lg bg-white/80 border border-emerald-200/70 flex items-center justify-center shadow-2xs">
                        <Icon className="w-4 h-4 text-[#0B7A4B] stroke-[2.1]" />
                      </div>
                      <span className="text-[8.5px] sm:text-[10px] font-bold text-slate-800 leading-[1.15] px-0.5">
                        {step.label}
                      </span>
                    </div>
                    {idx < REGISTRATION_STEPS.length - 1 && (
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B]/70 shrink-0 mt-1.5" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom 3-Button Pill Action Bar */}
          <div className="grid grid-cols-12 gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleExport}
              className="gratoz-press col-span-4 py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 hover:bg-emerald-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              Unduh Daftar
            </button>
            <button
              type="button"
              onClick={() => (onExportReport ? onExportReport() : onOpenOverview())}
              className="gratoz-press col-span-4 py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              Ekspor Laporan
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="gratoz-press col-span-4 py-2.5 px-2 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              Registrasi Manual
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Manual Partner Registration Modal */}
      {addOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setAddOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Registrasi Manual Mitra Baru
                </h4>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAddPartner} className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Usaha</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Warung Nusantara"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select
                      value={form.category_focus}
                      onChange={(e) => setForm({ ...form, category_focus: e.target.value as 'food' | 'fun' | 'both' })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="food">FOOD</option>
                      <option value="fun">FUN</option>
                      <option value="both">FOOD &amp; FUN</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jenis Usaha</label>
                    <input
                      required
                      value={form.business_type}
                      onChange={(e) => setForm({ ...form, business_type: e.target.value })}
                      placeholder="Restoran / Kafe / Karaoke"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input
                      required
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kecamatan (Opsional)</label>
                    <input
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                      placeholder="Contoh: Bekasi Timur"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Telepon / WA</label>
                    <input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="0812..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status Awal</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as 'pending' | 'active' })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="pending">Menunggu Verifikasi</option>
                      <option value="active">Langsung Aktif</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alamat Lengkap</label>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Jl. Melati No. 12..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Singkat</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Ringkasan profil usaha & kelengkapan dokumen..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Registrasi Mitra'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
