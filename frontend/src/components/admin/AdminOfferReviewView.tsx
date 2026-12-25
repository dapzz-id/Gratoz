import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Filter,
  Gamepad2,
  Heart,
  Hourglass,
  LayoutGrid,
  MapPin,
  Pencil,
  PlusCircle,
  Search,
  ShieldCheck,
  Store,
  Tag,
  Users,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AuditLogEntry, Category, Offer, PartnerSummary } from '../../types/gratoz';
import { formatDateId } from '../../utils/format';
import {
  AdminHeroRibbonBg,
  AdminStorefrontPercentSvg,
  AdminVerifyClipboardMagnifySvg,
} from './AdminHeroArtwork';
import {
  AdminOfferReviewDetail,
  type OfferModerationAction,
} from './AdminOfferReviewDetail';
import { AdminPagination, paginateItems } from './AdminPagination';
import {
  KpiCheckGoldSvg,
  KpiDocGreenSvg,
  KpiHourglassBlueSvg,
  KpiXCircleRedSvg,
} from '../marketing/MarketingHeroArtwork';
import { getCategoryThumb } from '../marketing/MarketingTypes';

type CatPillKey = 'all' | 'food' | 'fun' | 'care' | 'other';
type StatusFilterKey = 'all' | 'review' | 'active' | 'revision' | 'rejected';

function formatProgramCode(offer: Offer): string {
  const cat = (offer.category?.slug || 'GEN').replace('-events', '').toUpperCase().slice(0, 4);
  return `PROG-${cat}-${String(offer.id).padStart(4, '0')}`;
}

function getCatBadgeCls(slug?: string): string {
  if (slug === 'food') return 'bg-[#F59E0B] text-white';
  if (slug === 'fun') return 'bg-[#7C3AED] text-white';
  if (slug === 'care') return 'bg-[#EA580C] text-white';
  return 'bg-[#0B7A4B] text-white';
}

export function AdminOfferReviewView({
  offers,
  partners,
  categories,
  auditLogs = [],
  onReload,
  onModerate,
}: {
  offers: Offer[];
  partners: PartnerSummary[];
  categories: Category[];
  auditLogs?: AuditLogEntry[];
  onReload: () => void;
  onModerate: (
    offerId: number,
    action: OfferModerationAction,
    reason: string
  ) => Promise<void>;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const listTopRef = useRef<HTMLDivElement>(null);

  const [catPill, setCatPill] = useState<CatPillKey>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [moderating, setModerating] = useState(false);

  const [infoModal, setInfoModal] = useState<'guide' | 'rules' | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    partner_id: '',
    category_id: '',
    title: '',
    benefit_label: '',
    quota_total: '20',
    starts_at: new Date().toISOString().slice(0, 10),
    ends_at: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    description: '',
    status: 'review' as 'review' | 'active' | 'revision',
  });

  const counts = useMemo(() => {
    let review = 0;
    let active = 0;
    let revision = 0;
    let rejected = 0;
    let food = 0;
    let fun = 0;
    let care = 0;
    let other = 0;
    offers.forEach((o) => {
      if (o.status === 'review') review++;
      else if (o.status === 'active') active++;
      else if (o.status === 'revision') revision++;
      else if (o.status === 'paused' || o.status === 'closed') rejected++;

      const slug = o.category?.slug || '';
      if (slug === 'food') food++;
      else if (slug === 'fun') fun++;
      else if (slug === 'care') care++;
      else other++;
    });
    return { total: offers.length, review, active, revision, rejected, food, fun, care, other };
  }, [offers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offers.filter((o) => {
      const slug = o.category?.slug || '';
      if (catPill === 'food' && slug !== 'food') return false;
      if (catPill === 'fun' && slug !== 'fun') return false;
      if (catPill === 'care' && slug !== 'care') return false;
      if (catPill === 'other' && ['food', 'fun', 'care'].includes(slug)) return false;

      if (statusFilter === 'review' && o.status !== 'review') return false;
      if (statusFilter === 'active' && o.status !== 'active') return false;
      if (statusFilter === 'revision' && o.status !== 'revision') return false;
      if (statusFilter === 'rejected' && o.status !== 'paused' && o.status !== 'closed') return false;

      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        (o.partner?.name || '').toLowerCase().includes(q) ||
        formatProgramCode(o).toLowerCase().includes(q)
      );
    });
  }, [offers, catPill, statusFilter, search]);

  const pageSize = isMobileView ? 5 : 6;
  const paged = paginateItems(filtered, page, pageSize);

  const openDetail = (o: Offer) => {
    setSelectedOffer(o);
  };

  const handleDetailModerate = async (
    offerId: number,
    action: OfferModerationAction,
    reason: string
  ) => {
    setModerating(true);
    try {
      await onModerate(offerId, action, reason);
    } finally {
      setModerating(false);
    }
  };

  const openCreateModal = () => {
    setForm((prev) => ({
      ...prev,
      partner_id: prev.partner_id || String(partners[0]?.id || ''),
      category_id: prev.category_id || String(categories[0]?.id || ''),
    }));
    setCreateOpen(true);
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/offers', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: Number(form.partner_id),
          category_id: Number(form.category_id),
          title: form.title,
          benefit_label: form.benefit_label,
          quota_total: Number(form.quota_total),
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null,
          description: form.description || null,
          status: form.status,
        }),
      });
      showToast(res.message, 'success');
      setCreateOpen(false);
      setForm({
        partner_id: String(partners[0]?.id || ''),
        category_id: String(categories[0]?.id || ''),
        title: '',
        benefit_label: '',
        quota_total: '20',
        starts_at: new Date().toISOString().slice(0, 10),
        ends_at: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        description: '',
        status: 'review',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat program baru', 'error');
    } finally {
      setCreating(false);
    }
  };

  const renderStatusPill = (status: string) => {
    if (status === 'review') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FCE9BA] text-[#B45309] text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <Hourglass className="w-2.5 h-2.5 shrink-0" />
          Menunggu Review
        </span>
      );
    }
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEFBF3] border border-[#C6EDD6] text-[#0B7A4B] text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
          Disetujui
        </span>
      );
    }
    if (status === 'revision') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-violet-700 text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <Pencil className="w-2.5 h-2.5 shrink-0" />
          Perlu Revisi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1F3] border border-[#FCD9DF] text-rose-700 text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
        <XCircle className="w-2.5 h-2.5 shrink-0" />
        {status === 'paused' ? 'Dijeda' : 'Ditolak'}
      </span>
    );
  };

  const categoryPills: { key: CatPillKey; label: string; count: number; icon: typeof Utensils | null; iconCls: string }[] = [
    { key: 'all', label: 'Semua', count: counts.total, icon: null, iconCls: '' },
    { key: 'food', label: 'FOOD', count: counts.food, icon: Utensils, iconCls: 'text-[#0B7A4B]' },
    { key: 'fun', label: 'FUN', count: counts.fun, icon: Gamepad2, iconCls: 'text-violet-600' },
    { key: 'care', label: 'CARE', count: counts.care, icon: Heart, iconCls: 'text-amber-500' },
    { key: 'other', label: 'Lainnya', count: counts.other, icon: LayoutGrid, iconCls: 'text-slate-500' },
  ];

  if (selectedOffer) {
    const latestOffer = offers.find((o) => o.id === selectedOffer.id) ?? selectedOffer;
    return (
      <AdminOfferReviewDetail
        offer={latestOffer}
        auditLogs={auditLogs}
        isMobileView={isMobileView}
        mobilePreviewMode={mobilePreviewMode}
        submitting={moderating}
        onBack={() => setSelectedOffer(null)}
        onModerate={handleDetailModerate}
      />
    );
  }

  return (
    <div className={isMobileView ? 'rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white' : 'rounded-3xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'}>
      {/* Emerald Ribbon Hero Banner */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3 pt-3.5 pb-8' : 'px-7 pt-5 pb-11'
        }`}
        style={{
          background:
            'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
        }}
      >
        <AdminHeroRibbonBg />
        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminVerifyClipboardMagnifySvg
              className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <h2 className={`${isMobileView ? 'text-[14px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                Daftar Penawaran Menunggu Review
              </h2>
              <p className={`${isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'} text-emerald-50/92 max-w-lg`}>
                Periksa dan validasi penawaran program dari mitra, pastikan sesuai ketentuan, kuota, dan periode program.
              </p>
            </div>
          </div>
          <AdminStorefrontPercentSvg
            className={isMobileView ? 'w-[62px] h-[54px] shrink-0 -mr-1' : 'w-[86px] h-[74px] shrink-0'}
          />
        </div>
      </section>

      {/* Overlapping White Sheet */}
      <div
        ref={listTopRef}
        className={`relative z-10 -mt-5 bg-white scroll-mt-14 ${
          isMobileView ? 'rounded-t-[20px] px-2.5 pt-3 pb-3 space-y-2.5' : 'rounded-t-[26px] px-5 pt-4 pb-5 space-y-3.5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
      >
        {/* 5 Pastel KPI Tiles in One Row */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-3'}`}>
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEFBF3] border ${
              statusFilter === 'all' ? 'border-[#0B7A4B]/50 ring-1 ring-[#0B7A4B]/20' : 'border-[#D4F3E0]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <KpiDocGreenSvg className={isMobileView ? 'w-5.5 h-5.5 mb-0.5' : 'w-7 h-7 mb-1'} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.total}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Total Penawaran
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('review'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEF6FF] border ${
              statusFilter === 'review' ? 'border-sky-500/60 ring-1 ring-sky-400/25' : 'border-[#D7E9FF]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <KpiHourglassBlueSvg className={isMobileView ? 'w-5.5 h-5.5 mb-0.5' : 'w-7 h-7 mb-1'} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.review}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Menunggu Review
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('active'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF9EB] border ${
              statusFilter === 'active' ? 'border-amber-500/60 ring-1 ring-amber-400/25' : 'border-[#FCE9BA]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <KpiCheckGoldSvg className={isMobileView ? 'w-5.5 h-5.5 mb-0.5' : 'w-7 h-7 mb-1'} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.active}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Disetujui
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('rejected'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF1F3] border ${
              statusFilter === 'rejected' ? 'border-rose-500/60 ring-1 ring-rose-400/25' : 'border-[#FCD9DF]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <KpiXCircleRedSvg className={isMobileView ? 'w-5.5 h-5.5 mb-0.5' : 'w-7 h-7 mb-1'} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.rejected}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Ditolak
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('revision'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#F5F3FF] border ${
              statusFilter === 'revision' ? 'border-violet-500/60 ring-1 ring-violet-400/25' : 'border-[#DDD6FE]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <Calendar className={`${isMobileView ? 'w-5 h-5 mb-1' : 'w-6.5 h-6.5 mb-1.5'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.revision}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Perlu Revisi
            </p>
          </button>
        </div>

        {/* Category Filter Pills Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {categoryPills.map((pill) => {
            const active = catPill === pill.key;
            const Icon = pill.icon;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setCatPill(pill.key);
                  setPage(1);
                }}
                className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {Icon && <Icon className={`w-3 h-3 ${active ? 'text-white' : pill.iconCls}`} />}
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>

        {/* Search + Filter Dropdown */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama mitra, judul penawaran, atau ID program..."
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
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
            {(
              [
                { key: 'all', label: 'Semua Status' },
                { key: 'review', label: 'Menunggu Review' },
                { key: 'active', label: 'Disetujui' },
                { key: 'revision', label: 'Perlu Revisi' },
                { key: 'rejected', label: 'Ditolak / Dijeda' },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setStatusFilter(s.key);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer transition ${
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

        {/* Horizontal Offer Review Cards */}
        {paged.totalItems === 0 ? (
          <div className="bg-slate-50/70 rounded-2xl border border-dashed border-slate-300 p-7 text-center space-y-1.5">
            <Store className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-extrabold text-slate-700">
              Tidak ada penawaran pada filter ini
            </p>
            <p className="text-[11px] text-slate-500">
              Pilih filter <strong>Semua</strong> atau tambahkan program lewat <strong>Buat Program Manual</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {paged.slice.map((o) => {
              const catSlug = o.category?.slug || 'food';
              const catName = (o.category?.name || catSlug).toUpperCase();
              const branch = o.branches?.[0];
              const loc = branch?.district || branch?.city || 'Indonesia';
              const thumb = o.image_url || getCategoryThumb(catSlug, o.title);
              const showNote = Boolean(o.review_note && (o.status === 'revision' || o.status === 'closed' || o.status === 'paused'));
              const periodLabel = o.starts_at && o.ends_at
                ? `${formatDateId(o.starts_at)} – ${formatDateId(o.ends_at)}`
                : 'Fleksibel';

              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => openDetail(o)}
                  className={`w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] hover:border-emerald-300 cursor-pointer transition flex items-center ${
                    isMobileView ? 'p-2 gap-2' : 'p-3 gap-3.5'
                  }`}
                >
                  {/* Left: Photo + Category Ribbon Pill */}
                  <div
                    className={`relative rounded-xl overflow-hidden shrink-0 border border-slate-100 bg-slate-100 ${
                      isMobileView ? 'w-[78px] h-[60px]' : 'w-[108px] h-[76px]'
                    }`}
                  >
                    <img src={thumb} alt={o.title} className="w-full h-full object-cover" />
                    <span
                      className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full text-[7.5px] sm:text-[8.5px] font-black uppercase shadow-xs ${getCatBadgeCls(catSlug)}`}
                    >
                      {catName}
                    </span>
                  </div>

                  {/* Middle: Offer Title + Partner + Location + Quota */}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <h4 className={`${isMobileView ? 'text-[11px]' : 'text-sm'} font-extrabold text-slate-900 truncate leading-snug`}>
                      {o.title}
                    </h4>
                    <p className={`${isMobileView ? 'text-[9px]' : 'text-[11.5px]'} text-slate-700 font-semibold flex items-center gap-1 truncate`}>
                      <Store className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{o.partner?.name || 'Mitra GRATOZ'}</span>
                    </p>
                    <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} text-slate-600 flex items-center gap-1 truncate`}>
                      <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{loc}</span>
                    </p>
                    <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} text-slate-600 flex items-center gap-1 truncate`}>
                      <Users className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Kuota: {o.quota_total} voucher</span>
                    </p>
                  </div>

                  {/* Right: Status Pill + Period/Note + Program ID */}
                  <div
                    className={`shrink-0 flex flex-col items-end gap-0.5 border-l border-slate-100 ${
                      isMobileView ? 'pl-2 max-w-[116px]' : 'pl-3.5 min-w-[178px]'
                    }`}
                  >
                    {renderStatusPill(o.status)}
                    {showNote ? (
                      <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10px]'} text-slate-600 text-right line-clamp-2 leading-tight`}>
                        <strong className="text-slate-700">Catatan:</strong> {o.review_note}
                      </p>
                    ) : (
                      <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10px]'} text-slate-600 inline-flex items-center gap-1 whitespace-nowrap`}>
                        <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        <span>{periodLabel}</span>
                      </p>
                    )}
                    <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10px]'} font-semibold text-slate-500 inline-flex items-center gap-1 whitespace-nowrap`}>
                      <Tag className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span>ID: {formatProgramCode(o)}</span>
                    </p>
                  </div>

                  <ChevronRight className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <AdminPagination
          page={page}
          totalItems={paged.totalItems}
          pageSize={pageSize}
          itemLabel="penawaran"
          compact={isMobileView}
          scrollTargetRef={listTopRef}
          onPageChange={setPage}
        />

        {/* Bottom 3 Action Pill Buttons */}
        <div className={`grid grid-cols-3 pt-1 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
          <button
            type="button"
            onClick={() => setInfoModal('guide')}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <BookOpen className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Panduan Review</span>
          </button>

          <button
            type="button"
            onClick={() => setInfoModal('rules')}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <ShieldCheck className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Aturan Program</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <PlusCircle className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0`} />
            <span className="truncate">Buat Program Manual</span>
          </button>
        </div>
      </div>

      {/* Panduan Review / Aturan Program Modal */}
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
                  {infoModal === 'guide' ? 'Panduan Review Penawaran' : 'Aturan Program GRATOZ'}
                </h4>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 text-xs text-slate-700 space-y-2.5 leading-relaxed">
                {infoModal === 'guide' ? (
                  <>
                    <p>1. Pastikan judul, manfaat gratis, dan foto produk sesuai dengan layanan asli mitra.</p>
                    <p>2. Periksa periode aktif, kuota harian/total, dan cabang yang berlaku.</p>
                    <p>3. Gunakan <strong>Minta Revisi</strong> bila keterangan jam berlaku atau syarat kurang jelas.</p>
                    <p>4. Setujui hanya program yang lolos verifikasi tanpa biaya terselubung.</p>
                  </>
                ) : (
                  <>
                    <p>• Manfaat utama program harus <strong>transparan</strong> dan tanpa syarat tersembunyi.</p>
                    <p>• Pembelian tambahan di lokasi mitra bersifat <strong>sukarela</strong>.</p>
                    <p>• Kuota pelanggan baru &amp; lama mengikuti konfigurasi yang jelas (mis. 70/30).</p>
                    <p>• Setiap keputusan moderasi tercatat otomatis pada <strong>Jejak Audit</strong>.</p>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="w-full mt-2 py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer"
                >
                  Mengerti
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Buat Program Manual Modal */}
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
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">Buat Program Manual</h4>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateOffer} className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mitra Usaha</label>
                  <select
                    required
                    value={form.partner_id}
                    onChange={(e) => setForm((p) => ({ ...p, partner_id: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                  >
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select
                      required
                      value={form.category_id}
                      onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status Awal</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as 'review' | 'active' | 'revision' }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                    >
                      <option value="review">Menunggu Review</option>
                      <option value="active">Langsung Disetujui</option>
                      <option value="revision">Perlu Revisi</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Judul Penawaran</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Contoh: Makan Siang Gratis Nasi Ayam"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Label Manfaat</label>
                    <input
                      required
                      value={form.benefit_label}
                      onChange={(e) => setForm((p) => ({ ...p, benefit_label: e.target.value }))}
                      placeholder="Gratis 1 porsi"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Total Kuota</label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={form.quota_total}
                      onChange={(e) => setForm((p) => ({ ...p, quota_total: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mulai</label>
                    <input
                      type="date"
                      value={form.starts_at}
                      onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Berakhir</label>
                    <input
                      type="date"
                      value={form.ends_at}
                      onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Deskripsi (Opsional)</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Keterangan singkat program..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="gratoz-press w-full py-2.5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Menyimpan...' : 'Simpan Program'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
