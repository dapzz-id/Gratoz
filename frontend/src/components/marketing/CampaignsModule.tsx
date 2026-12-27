import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FilePenLine,
  Filter,
  Flower2,
  Gamepad2,
  Info,
  MapPin,
  PauseCircle,
  PlayCircle,
  PlusSquare,
  Search,
  Ticket,
  TrendingUp,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MarketingCampaign } from '../../types/gratoz';
import { formatDateId } from '../../utils/format';
import {
  CampaignCalendarStarSvg,
  CampaignMegaphoneOutlineSvg,
  KpiGrowthBarsSvg,
  KpiMegaphoneGreenSvg,
  KpiUsersSvg,
  KpiVoucherPercentSvg,
} from './MarketingHeroArtwork.tsx';
import { downloadCsv, getCategoryThumb } from './MarketingTypes.tsx';

interface CampaignsModuleProps {
  campaigns: MarketingCampaign[];
  redeemed30d: number;
  active30d: number;
  expired30d: number;
  total30d: number;
  onReload: () => void;
}

const CHANNEL_LABEL: Record<string, string> = {
  app_banner: 'Banner Aplikasi',
  community: 'Komunitas',
  merchant_promo: 'Promo Mitra',
  referral: 'Referral Member',
};

function getCampaignBannerOverlay(categorySlug: string): { label: string; cls: string } {
  switch (categorySlug) {
    case 'fun':
      return { label: 'FUN GRATOZ', cls: 'bg-violet-700/90 text-white' };
    case 'care':
      return { label: 'CARE & RELAX', cls: 'bg-teal-700/90 text-white' };
    case 'travel':
      return { label: 'TRAVEL', cls: 'bg-sky-700/90 text-white' };
    case 'all':
      return { label: 'PROMO GRATOZ', cls: 'bg-[#0B7A4B]/90 text-white' };
    default:
      return { label: 'Makan Gratis', cls: 'bg-rose-600/90 text-white' };
  }
}

export function CampaignsModule({
  campaigns,
  redeemed30d,
  active30d,
  expired30d,
  total30d,
  onReload,
}: CampaignsModuleProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<'all' | MarketingCampaign['status']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<MarketingCampaign | null>(null);
  const [showPerfDetail, setShowPerfDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category_slug: 'food',
    city: '',
    channel: 'app_banner',
    status: 'active',
    target_claims: 300,
    starts_at: '',
    ends_at: '',
    budget_note: '',
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.category_slug.toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
      );
    });
  }, [campaigns, statusFilter, searchQuery]);

  const activeCount = campaigns.filter((c) => c.status === 'active').length;
  const pausedCount = campaigns.filter((c) => c.status === 'paused').length;
  const draftCount = campaigns.filter((c) => c.status === 'draft').length;
  const completedCount = campaigns.filter((c) => c.status === 'completed').length;
  const totalTarget = campaigns.reduce((s, c) => s + (c.target_claims || 0), 0);

  // Real 30-day voucher donut calculations
  const donutTotal = Math.max(1, redeemed30d + active30d + expired30d);
  const usedPct = total30d > 0 ? Math.round((redeemed30d / donutTotal) * 100) : 0;
  const unusedPct = total30d > 0 ? Math.round((active30d / donutTotal) * 100) : 0;
  const expPct = total30d > 0 ? Math.max(0, 100 - usedPct - unusedPct) : 0;

  const r = 40;
  const circ = 2 * Math.PI * r;
  const usedLen = (usedPct / 100) * circ;
  const unusedLen = (unusedPct / 100) * circ;
  const expLen = (expPct / 100) * circ;

  const handleStatusChange = async (
    c: MarketingCampaign,
    nextStatus: MarketingCampaign['status']
  ) => {
    try {
      const res = await apiRequest<{ message: string; campaign?: MarketingCampaign }>(
        `/operations/marketing/campaigns/${c.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      showToast(res.message, 'success');
      if (selectedCampaign?.id === c.id) {
        setSelectedCampaign({ ...c, status: nextStatus });
      }
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status kampanye', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/operations/marketing/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          city: form.city.trim() || null,
          budget_note: form.budget_note.trim() || null,
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null,
        }),
      });
      showToast(res.message, 'success');
      setCreateOpen(false);
      setForm({
        title: '',
        category_slug: 'food',
        city: '',
        channel: 'app_banner',
        status: 'active',
        target_claims: 300,
        starts_at: '',
        ends_at: '',
        budget_note: '',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat kampanye', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'kampanye-promosi-gratoz.csv',
      ['Judul Kampanye', 'Kategori', 'Kota', 'Channel', 'Status', 'Target Klaim', 'Tercapai', 'Mulai', 'Berakhir'],
      filtered.map((c) => [
        c.title,
        c.category_slug.toUpperCase(),
        c.city || 'Semua Kota',
        CHANNEL_LABEL[c.channel] || c.channel,
        c.status,
        c.target_claims,
        c.achieved_claims,
        c.starts_at || '',
        c.ends_at || '',
      ])
    );
    showToast('Laporan kampanye berhasil diunduh (CSV).', 'success');
  };

  const renderStatusBadge = (status: MarketingCampaign['status']) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9.5px] font-extrabold whitespace-nowrap">
            <PlayCircle className="w-3 h-3 fill-[#0B9E4E] text-[#DCFCE7]" />
            Berjalan
          </span>
        );
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0369A1] text-[9.5px] font-extrabold whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Dijeda
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#0B7A4B] text-[9.5px] font-extrabold whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            Selesai
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[9.5px] font-extrabold whitespace-nowrap">
            <FilePenLine className="w-3 h-3" />
            Draft
          </span>
        );
    }
  };

  const getCatIcon = (slug: string) => {
    if (slug === 'fun') return Gamepad2;
    if (slug === 'care') return Flower2;
    if (slug === 'travel') return MapPin;
    return Utensils;
  };

  const desktopViewContent = (
    <div className="space-y-4">
      {/* Desktop Emerald Wave Hero Banner */}
      <section
        className="relative overflow-hidden rounded-[26px] text-white px-8 py-5 min-h-[124px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
        style={{
          background:
            'linear-gradient(112deg, #035A38 0%, #098A4E 50%, #16A34A 82%, #22C55E 100%)',
        }}
      >
        <svg
          viewBox="0 0 1200 140"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path d="M0 0H280C205 46 110 82 0 128V0Z" fill="#023F27" fillOpacity="0.28" />
          <path d="M700 140C865 92 1030 62 1200 16V140H700Z" fill="#4ADE80" fillOpacity="0.34" />
        </svg>

        <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
          <CampaignMegaphoneOutlineSvg className="w-16 h-16 shrink-0" />
          <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
              Pengelolaan Kampanye &amp; Promosi
            </h2>
            <p className="text-[14.5px] text-emerald-50/95 font-medium">
              Rencanakan, jalankan, dan pantau efektivitas kampanye GRATOZ bersama mitra.
            </p>
          </div>
        </div>

        <CampaignCalendarStarSvg className="relative z-10 w-[116px] h-[102px] -my-2 shrink-0" />
      </section>

      {/* Top Metrics + Search/Status Filters Row */}
      <div className="grid grid-cols-12 gap-4 items-center">
        <div className="col-span-7 grid grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-3.5 py-3.5 flex items-center gap-2.5 shadow-2xs">
            <KpiMegaphoneGreenSvg className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                {activeCount.toLocaleString('id-ID')}
              </p>
              <p className="text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                Kampanye Aktif
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-3.5 py-3.5 flex items-center gap-2.5 shadow-2xs">
            <KpiUsersSvg className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                {totalTarget.toLocaleString('id-ID')}
              </p>
              <p className="text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                Target Klaim
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-3.5 py-3.5 flex items-center gap-2.5 shadow-2xs">
            <KpiVoucherPercentSvg className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                {redeemed30d.toLocaleString('id-ID')}
              </p>
              <p className="text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                Terpakai (30h)
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-3.5 py-3.5 flex items-center gap-2.5 shadow-2xs">
            <KpiGrowthBarsSvg className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                {usedPct}%
              </p>
              <p className="text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                Efektivitas
              </p>
            </div>
          </div>
        </div>

        <div className="col-span-5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama kampanye, kategori, atau kota..."
                className="w-full pl-10 pr-3 py-2 rounded-full bg-white border border-slate-300/85 text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'all' ? 'active' : 'all')}
              className="gratoz-press px-4 py-2 rounded-full bg-white border border-slate-300/85 text-[12.5px] font-extrabold text-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:bg-emerald-50"
            >
              <Filter className="w-3.5 h-3.5 text-[#0A6A42]" />
              <span>Filter</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { key: 'all', label: `Semua (${campaigns.length})` },
                { key: 'active', label: `Berjalan (${activeCount})` },
                { key: 'paused', label: `Dijeda (${pausedCount})` },
                { key: 'completed', label: `Selesai (${completedCount})` },
                { key: 'draft', label: `Draft (${draftCount})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  statusFilter === pill.key
                    ? 'bg-[#0B6B43] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-12 gap-5 items-start">
        {/* Left: Campaign Cards Table */}
        <div className="col-span-6 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] divide-y divide-slate-100 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              Belum ada kampanye pada filter ini.
            </div>
          ) : (
            filtered.map((c) => {
              const CatIcon = getCatIcon(c.category_slug);
              const overlay = getCampaignBannerOverlay(c.category_slug);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCampaign(c)}
                  className="w-full text-left px-4 py-3.5 flex items-center gap-3.5 hover:bg-emerald-50/40 cursor-pointer transition"
                >
                  <div className="relative w-[124px] h-[74px] rounded-xl overflow-hidden shrink-0 border border-slate-200/60 bg-slate-100">
                    <img
                      src={getCategoryThumb(c.category_slug, c.title)}
                      alt={c.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <span
                      className={`absolute bottom-1.5 left-1.5 right-1.5 text-center px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none truncate shadow-2xs ${overlay.cls}`}
                    >
                      {overlay.label}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="font-black text-[14.5px] text-slate-900 leading-snug line-clamp-2">
                      {c.title}
                    </h4>
                    <p className="text-[11.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                      <CatIcon className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                      <span className="uppercase font-extrabold">{c.category_slug}</span>
                      <span className="truncate">– {c.city || 'Semua Kota'}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                      <span className="truncate">
                        {c.starts_at ? formatDateId(c.starts_at) : 'Aktif'} –{' '}
                        {c.ends_at ? formatDateId(c.ends_at) : 'Seterusnya'}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 flex flex-col items-start gap-1 text-[11px] min-w-[108px]">
                    {renderStatusBadge(c.status)}
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold whitespace-nowrap pl-0.5">
                      <Users className="w-3.5 h-3.5 text-[#0B9E4E] shrink-0" />
                      {c.target_claims > 0 ? `${c.target_claims.toLocaleString('id-ID')} target` : '-'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold whitespace-nowrap pl-0.5">
                      <Ticket className="w-3.5 h-3.5 text-[#0B9E4E] shrink-0" />
                      {c.achieved_claims > 0 ? `${c.achieved_claims.toLocaleString('id-ID')} klaim` : '-'}
                    </span>
                  </div>

                  <ChevronRight className="w-4 h-4 text-[#0A6A42] stroke-[2.5] shrink-0" />
                </button>
              );
            })
          )}
        </div>

        {/* Right: 5-Tile Quick Actions + Performa Kampanye Donut Card */}
        <div className="col-span-6 space-y-4">
          <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-3.5 grid grid-cols-5 gap-2.5">
            {[
              { label: 'Buat\nKampanye Baru', icon: PlusSquare, onClick: () => setCreateOpen(true) },
              { label: 'Jadwal\nKampanye', icon: Calendar, onClick: () => setStatusFilter('active') },
              {
                label: 'Kelola\nVoucher',
                icon: Ticket,
                onClick: () =>
                  showToast('Pengaturan kuota voucher tersedia di portal Mitra / Admin.', 'info'),
              },
              {
                label: 'Publikasi &\nMateri',
                icon: Users,
                onClick: () =>
                  showToast('Gunakan QR & materi resmi GRATOZ dari halaman Profil Mitra.', 'info'),
              },
              { label: 'Laporan\nKampanye', icon: BarChart3, onClick: handleExport },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={act.onClick}
                  className="gratoz-press rounded-2xl bg-[#EEF9F3] hover:bg-[#DCF3E6] border border-emerald-100/90 py-4 px-1.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition"
                >
                  <Icon className="w-7 h-7 text-[#0B9E4E] stroke-[1.9]" />
                  <span className="text-[11px] font-extrabold text-[#044B2F] leading-[1.18] whitespace-pre-line">
                    {act.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[17px] font-black text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#0B9E4E]" />
                <span>
                  Performa Kampanye{' '}
                  <span className="font-semibold text-slate-500 text-[13.5px]">(30 Hari Terakhir)</span>
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setShowPerfDetail(true)}
                className="text-[13px] font-extrabold text-[#0A6A42] inline-flex items-center gap-0.5 cursor-pointer hover:underline shrink-0"
              >
                <span>Lihat Detail</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <div className="grid grid-cols-[132px_1fr_168px] items-center gap-5">
              <div className="relative w-[132px] h-[132px] mx-auto">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r={r} fill="none" stroke="#E2E8F0" strokeWidth="14" />
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke="#0B9E4E"
                    strokeWidth="14"
                    strokeDasharray={`${usedLen} ${circ}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="14"
                    strokeDasharray={`${unusedLen} ${circ}`}
                    strokeDashoffset={-usedLen}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="14"
                    strokeDasharray={`${expLen} ${circ}`}
                    strokeDashoffset={-(usedLen + unusedLen)}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[21px] font-black text-slate-900 leading-none tabular-nums">
                    {total30d.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-0.5">Voucher</span>
                </div>
              </div>

              <div className="min-w-0 space-y-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-semibold truncate">
                    <span className="w-3 h-3 rounded-[4px] bg-[#0B9E4E] shrink-0" />
                    Digunakan ({usedPct}%)
                  </span>
                  <strong className="text-slate-900 font-black tabular-nums">
                    {redeemed30d.toLocaleString('id-ID')}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-semibold truncate">
                    <span className="w-3 h-3 rounded-[4px] bg-[#FACC15] shrink-0" />
                    Belum Digunakan ({unusedPct}%)
                  </span>
                  <strong className="text-slate-900 font-black tabular-nums">
                    {active30d.toLocaleString('id-ID')}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-semibold truncate">
                    <span className="w-3 h-3 rounded-[4px] bg-[#94A3B8] shrink-0" />
                    Kedaluwarsa ({expPct}%)
                  </span>
                  <strong className="text-slate-900 font-black tabular-nums">
                    {expired30d.toLocaleString('id-ID')}
                  </strong>
                </div>
              </div>

              <div className="rounded-2xl bg-[#EEF9F3] border border-emerald-100 p-3.5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <TrendingUp className="w-7 h-7 text-[#0B9E4E] shrink-0" />
                  <div className="leading-tight">
                    <div className="flex items-center gap-1">
                      <span className="text-[11.5px] font-bold text-slate-700">Efektivitas</span>
                      <Info className="w-3 h-3 text-slate-400" />
                    </div>
                    <p className="text-[24px] font-black text-[#044129] leading-none mt-0.5 tabular-nums">
                      {usedPct}%
                    </p>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-600 italic leading-snug border-t border-emerald-200/70 pt-2">
                  Persentase voucher yang berhasil digunakan dari total klaim.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {!isMobileView ? (
        desktopViewContent
      ) : (
        <>
          {/* Seamless Diagonal Emerald Hero + Overlapping White 4-KPI Sheet */}
          <div className="-mx-3.5 -mt-3 rounded-none">
        <section
          className={`relative overflow-hidden text-white ${
            isMobileView ? 'px-4 pt-3.5 pb-8' : 'px-7 pt-5 pb-10'
          }`}
          style={{
            background:
              'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
          }}
        >
          {/* Diagonal green wave ribbons */}
          <svg
            viewBox="0 0 420 120"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cmpRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="cmpRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
              </linearGradient>
            </defs>
            <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#cmpRibL)" />
            <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#cmpRibR)" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <CampaignMegaphoneOutlineSvg className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Pengelolaan Kampanye &amp; Promosi
                </h2>
                <p className="text-[10px] sm:text-xs text-emerald-50/92 leading-snug">
                  Rencanakan, jalankan, dan pantau efektivitas kampanye GRATOZ bersama mitra.
                </p>
              </div>
            </div>
            <CampaignCalendarStarSvg className="w-[68px] h-[62px] sm:w-[84px] sm:h-[76px] shrink-0 -mr-1" />
          </div>
        </section>

        {/* Overlapping White Rounded Top Sheet with 4 Soft Flat Pastel KPI Cards */}
        <div
          className={`relative z-10 -mt-5 bg-white ${
            isMobileView ? 'rounded-t-[24px] px-3 pt-3 pb-3' : 'rounded-t-[28px] px-5 pt-4 pb-4'
          } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
        >
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiMegaphoneGreenSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {activeCount.toLocaleString('id-ID')}
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Kampanye
                <br />
                Berjalan
              </p>
            </div>

            <div className="rounded-2xl bg-[#EEF6FF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiUsersSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {totalTarget.toLocaleString('id-ID')}
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Target
                <br />
                Klaim
              </p>
            </div>

            <div className="rounded-2xl bg-[#FFF9EB] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiVoucherPercentSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {redeemed30d.toLocaleString('id-ID')}
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Voucher
                <br />
                Terpakai
              </p>
            </div>

            <div className="rounded-2xl bg-[#FFF1F3] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiGrowthBarsSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {usedPct}%
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Efektivitas
                <br />
                Voucher
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { key: 'all', label: `Semua (${campaigns.length})` },
            { key: 'active', label: `Berjalan (${activeCount})` },
            { key: 'paused', label: `Dijeda (${pausedCount})` },
            { key: 'completed', label: `Selesai (${completedCount})` },
            { key: 'draft', label: `Draft (${draftCount})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setStatusFilter(pill.key)}
            className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
              statusFilter === pill.key
                ? 'bg-[#0B7A4B] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Campaign List Cards (Matches Reference Image cleanly) */}
      <div className="space-y-1.5">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
            Belum ada kampanye pada filter ini.
          </div>
        ) : (
          filtered.map((c) => {
            const CatIcon = getCatIcon(c.category_slug);
            const overlay = getCampaignBannerOverlay(c.category_slug);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCampaign(c)}
                className="w-full text-left bg-white rounded-2xl border border-slate-200/75 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2.5 hover:border-emerald-300 cursor-pointer transition"
              >
                {/* Promo Thumbnail with miniature themed ribbon */}
                <div className="relative w-[82px] h-[58px] rounded-xl overflow-hidden shrink-0 border border-slate-100 bg-slate-100">
                  <img
                    src={getCategoryThumb(c.category_slug, c.title)}
                    alt={c.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  <span
                    className={`absolute bottom-1 left-1 right-1 text-center px-1 py-0.5 rounded-md text-[7.5px] font-extrabold leading-none truncate shadow-2xs ${overlay.cls}`}
                  >
                    {overlay.label}
                  </span>
                </div>

                {/* Middle Info */}
                <div className="flex-1 min-w-0 space-y-0.5">
                  <h4 className="font-extrabold text-[12px] sm:text-[13px] text-slate-900 leading-snug line-clamp-2">
                    {c.title}
                  </h4>
                  <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                    <CatIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span className="uppercase font-bold">{c.category_slug}</span>
                    <span className="truncate">– {c.city || 'Semua Kota'}</span>
                  </p>
                  <p className="text-[9.5px] text-slate-500 flex items-center gap-1 truncate">
                    <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">
                      {c.starts_at ? formatDateId(c.starts_at) : 'Aktif'} –{' '}
                      {c.ends_at ? formatDateId(c.ends_at) : 'Seterusnya'}
                    </span>
                  </p>
                </div>

                {/* Right Status + Metrics */}
                <div className="shrink-0 flex flex-col items-start gap-1 text-[9.5px] min-w-[82px]">
                  {renderStatusBadge(c.status)}
                  <span className="inline-flex items-center gap-1 text-slate-700 font-semibold whitespace-nowrap pl-0.5">
                    <Users className="w-3 h-3 text-[#0B9E4E] shrink-0" />
                    {c.target_claims > 0 ? `${c.target_claims.toLocaleString('id-ID')} target` : '-'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-700 font-semibold whitespace-nowrap pl-0.5">
                    <Ticket className="w-3 h-3 text-[#0B9E4E] shrink-0" />
                    {c.achieved_claims > 0 ? `${c.achieved_claims.toLocaleString('id-ID')} klaim` : '-'}
                  </span>
                </div>

                <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              </button>
            );
          })
        )}
      </div>

      {/* 5-Action Mint Quick Strip with vertical dividers (Matches Reference Image) */}
      <div className="bg-[#EEF9F3] rounded-2xl border border-emerald-200/75 py-2.5 px-1 grid grid-cols-5 divide-x divide-emerald-200/80 text-center">
        {[
          { label: 'Buat\nKampanye Baru', icon: PlusSquare, onClick: () => setCreateOpen(true) },
          { label: 'Jadwal\nKampanye', icon: Calendar, onClick: () => setStatusFilter('active') },
          {
            label: 'Kelola\nVoucher',
            icon: Ticket,
            onClick: () =>
              showToast('Pengaturan kuota voucher tersedia di portal Mitra / Admin.', 'info'),
          },
          {
            label: 'Publikasi &\nMateri Promosi',
            icon: Users,
            onClick: () =>
              showToast('Gunakan QR & materi resmi GRATOZ dari halaman Profil Mitra.', 'info'),
          },
          { label: 'Laporan\nKampanye', icon: BarChart3, onClick: handleExport },
        ].map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className="gratoz-press px-1 py-0.5 hover:bg-white/60 rounded-lg flex flex-col items-center justify-start gap-1 cursor-pointer transition"
            >
              <Icon className="w-6 h-6 text-[#0B9E4E] stroke-[1.9]" />
              <span className="text-[8.5px] sm:text-[9.5px] font-extrabold text-[#044B2F] leading-[1.15] whitespace-pre-line">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Performa Kampanye (30 Hari Terakhir) Donut Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs sm:text-[13px] font-extrabold text-slate-900 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#0B9E4E]" />
            Performa Kampanye{' '}
            <span className="font-medium text-slate-500 text-[10.5px]">(30 Hari Terakhir)</span>
          </h4>
          <button
            type="button"
            onClick={() => setShowPerfDetail(true)}
            className="text-[10.5px] font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 cursor-pointer hover:underline shrink-0"
          >
            Lihat Detail <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[110px_1fr_152px] items-center gap-3">
          {/* Real SVG Donut */}
          <div className="relative w-[96px] h-[96px] sm:w-[110px] sm:h-[110px] mx-auto">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r={r} fill="none" stroke="#E2E8F0" strokeWidth="14" />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="#0B9E4E"
                strokeWidth="14"
                strokeDasharray={`${usedLen} ${circ}`}
                strokeDashoffset={0}
              />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="#FACC15"
                strokeWidth="14"
                strokeDasharray={`${unusedLen} ${circ}`}
                strokeDashoffset={-usedLen}
              />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="14"
                strokeDasharray={`${expLen} ${circ}`}
                strokeDashoffset={-(usedLen + unusedLen)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[14px] font-extrabold text-slate-900 leading-none">
                {total30d.toLocaleString('id-ID')}
              </span>
              <span className="text-[9px] font-semibold text-slate-500 mt-0.5">Voucher</span>
            </div>
          </div>

          {/* Legend */}
          <div className="min-w-0 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold truncate">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#0B9E4E] shrink-0" />
                Digunakan ({usedPct}%)
              </span>
              <strong className="text-slate-900 font-extrabold">
                {redeemed30d.toLocaleString('id-ID')}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold truncate">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#FACC15] shrink-0" />
                Belum Digunakan ({unusedPct}%)
              </span>
              <strong className="text-slate-900 font-extrabold">
                {active30d.toLocaleString('id-ID')}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold truncate">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#94A3B8] shrink-0" />
                Kedaluwarsa ({expPct}%)
              </span>
              <strong className="text-slate-900 font-extrabold">
                {expired30d.toLocaleString('id-ID')}
              </strong>
            </div>
          </div>

          {/* Effectiveness Card */}
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#F4FBF7] border border-emerald-100 p-2.5 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-[#0B9E4E] shrink-0" />
              <div className="leading-tight">
                <div className="flex items-center gap-1">
                  <span className="text-[10.5px] font-bold text-slate-700">Efektivitas</span>
                  <Info className="w-3 h-3 text-slate-400" />
                </div>
                <p className="text-[19px] font-extrabold text-[#044B2F] leading-none mt-0.5">
                  {usedPct}%
                </p>
              </div>
            </div>
            <p className="text-[9.5px] text-slate-500 italic leading-snug sm:border-t sm:border-emerald-100 sm:pt-1.5 max-w-[190px] sm:max-w-none text-right sm:text-left">
              Persentase voucher yang berhasil digunakan dari total klaim.
            </p>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Campaign Detail & Quick Toggle Modal */}
      {selectedCampaign &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedCampaign(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-sm bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Detail Kampanye</h4>
                <button
                  type="button"
                  onClick={() => setSelectedCampaign(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="flex items-start gap-3">
                  <img
                    src={getCategoryThumb(selectedCampaign.category_slug, selectedCampaign.title)}
                    alt={selectedCampaign.title}
                    className="w-16 h-14 rounded-xl object-cover shrink-0 border border-slate-100"
                  />
                  <div className="min-w-0 space-y-1">
                    <h5 className="font-extrabold text-sm text-slate-900 leading-snug">
                      {selectedCampaign.title}
                    </h5>
                    {renderStatusBadge(selectedCampaign.status)}
                  </div>
                </div>

                <dl className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Kategori</dt>
                    <dd className="font-bold uppercase text-slate-900">
                      {selectedCampaign.category_slug}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Kota</dt>
                    <dd className="font-bold text-slate-900">
                      {selectedCampaign.city || 'Semua Kota'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Channel</dt>
                    <dd className="font-bold text-slate-900">
                      {CHANNEL_LABEL[selectedCampaign.channel] || selectedCampaign.channel}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Periode</dt>
                    <dd className="font-bold text-slate-800">
                      {selectedCampaign.starts_at ? formatDateId(selectedCampaign.starts_at) : '-'} –{' '}
                      {selectedCampaign.ends_at ? formatDateId(selectedCampaign.ends_at) : 'Seterusnya'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Realisasi Klaim</dt>
                    <dd className="font-extrabold text-[#0B7A4B]">
                      {selectedCampaign.achieved_claims} / {selectedCampaign.target_claims}
                    </dd>
                  </div>
                </dl>

                {selectedCampaign.budget_note && (
                  <p className="text-[11px] text-slate-600 bg-emerald-50/60 border border-emerald-100 rounded-xl p-2.5 leading-relaxed">
                    {selectedCampaign.budget_note}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {selectedCampaign.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(selectedCampaign, 'paused')}
                      className="gratoz-press py-2.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <PauseCircle className="w-4 h-4" />
                      Jeda
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(selectedCampaign, 'active')}
                      className="gratoz-press py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                      Aktifkan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedCampaign, 'completed')}
                    className="gratoz-press py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Tandai Selesai
                  </button>
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Performance Detail Modal */}
      {showPerfDetail &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowPerfDetail(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-sm bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Ringkasan Performa (30 Hari)
                </h4>
                <button
                  type="button"
                  onClick={() => setShowPerfDetail(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-2xl bg-[#EEFBF3] p-3">
                    <p className="text-lg font-extrabold text-[#044B2F]">{redeemed30d}</p>
                    <p className="text-[10px] font-bold text-slate-600">Digunakan ({usedPct}%)</p>
                  </div>
                  <div className="rounded-2xl bg-[#FFF9EB] p-3">
                    <p className="text-lg font-extrabold text-amber-900">{active30d}</p>
                    <p className="text-[10px] font-bold text-slate-600">Belum Digunakan ({unusedPct}%)</p>
                  </div>
                  <div className="rounded-2xl bg-slate-100 p-3">
                    <p className="text-lg font-extrabold text-slate-800">{expired30d}</p>
                    <p className="text-[10px] font-bold text-slate-600">Kedaluwarsa ({expPct}%)</p>
                  </div>
                  <div className="rounded-2xl bg-[#EEF6FF] p-3">
                    <p className="text-lg font-extrabold text-sky-900">{total30d}</p>
                    <p className="text-[10px] font-bold text-slate-600">Total Klaim (30h)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleExport();
                    setShowPerfDetail(false);
                  }}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer"
                >
                  Unduh Laporan Kampanye (CSV)
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Create Campaign Modal */}
      {createOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setCreateOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Buat Kampanye Promosi Baru</h4>
                <button type="button" onClick={() => setCreateOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreate} className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Judul Kampanye</label>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Contoh: Pekan Kuliner Gratis Bekasi" className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="food">FOOD</option>
                      <option value="fun">FUN</option>
                      <option value="all">Semua Kategori</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Target Kota</label>
                    <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Kosong = Nasional" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Channel</label>
                    <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="app_banner">Banner Aplikasi</option>
                      <option value="community">Komunitas</option>
                      <option value="merchant_promo">Promo Mitra</option>
                      <option value="referral">Referral Member</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Target Klaim</label>
                    <input type="number" min={10} required value={form.target_claims} onChange={(e) => setForm({ ...form, target_claims: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tanggal Mulai</label>
                    <input type="date" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tanggal Selesai</label>
                    <input type="date" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Awal</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="active">Berjalan</option>
                    <option value="draft">Draft</option>
                    <option value="paused">Dijeda</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Kampanye</label>
                  <textarea rows={2} value={form.budget_note} onChange={(e) => setForm({ ...form, budget_note: e.target.value })} placeholder="Ringkasan strategi atau kolaborasi mitra..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <button type="submit" disabled={saving} className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Publikasikan Kampanye'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
