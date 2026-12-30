import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Eye,
  Filter,
  Flag,
  MapPin,
  MoreHorizontal,
  PauseCircle,
  PlayCircle,
  Plus,
  PlusCircle,
  Power,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Offer } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type OfferStatusBucket = 'all' | 'active' | 'scheduled' | 'finished' | 'inactive';

function getOfferBucket(offer: Offer): Exclude<OfferStatusBucket, 'all'> {
  if (offer.status === 'active') return 'active';
  if (offer.status === 'draft' || offer.status === 'review') return 'scheduled';
  if (offer.status === 'ended' || offer.status === 'expired') return 'finished';
  return 'inactive';
}

function getBucketMeta(bucket: Exclude<OfferStatusBucket, 'all'>, rawStatus: string) {
  switch (bucket) {
    case 'active':
      return { label: 'Aktif', cls: 'bg-[#16A34A] text-white' };
    case 'scheduled':
      return {
        label: rawStatus === 'draft' ? 'Draft' : rawStatus === 'review' ? 'Review' : 'Terjadwal',
        cls: 'bg-[#FEF08A] text-amber-950',
      };
    case 'finished':
      return { label: 'Selesai', cls: 'bg-slate-200 text-slate-700' };
    default:
      return {
        label: rawStatus === 'revision' ? 'Revisi' : 'Nonaktif',
        cls: 'bg-rose-100 text-rose-700',
      };
  }
}

function getOfferScheduleLines(
  offer: Offer,
  bucket: Exclude<OfferStatusBucket, 'all'>
): { line1: string; line2: string } {
  if (bucket === 'active') {
    const line1 = offer.operating_days || 'Setiap hari';
    const line2 =
      offer.time_window_label ||
      (offer.ends_at ? `s.d. ${formatDateId(offer.ends_at)}` : 'Berlaku sekarang');
    return { line1, line2 };
  }
  if (bucket === 'scheduled') {
    return {
      line1: 'Mulai berlaku:',
      line2: offer.starts_at ? formatDateId(offer.starts_at) : 'Menunggu jadwal',
    };
  }
  if (offer.starts_at && offer.ends_at) {
    return {
      line1: 'Periode:',
      line2: `${formatDateId(offer.starts_at)} – ${formatDateId(offer.ends_at)}`,
    };
  }
  return {
    line1: 'Berakhir:',
    line2: formatDateId(offer.ends_at),
  };
}

function DesktopOfferStorefrontSticker() {
  return (
    <svg
      width="206"
      height="136"
      viewBox="0 0 220 144"
      fill="none"
      className="shrink-0 drop-shadow-[0_14px_20px_rgba(2,56,34,0.38)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="moAwningO" x1="0" y1="12" x2="0" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD43B" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#E58C00" />
        </linearGradient>
        <linearGradient id="moAwningW" x1="0" y1="12" x2="0" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FEF3C7" />
        </linearGradient>
        <linearGradient id="moGlass" x1="28" y1="58" x2="122" y2="118" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0C8250" />
          <stop offset="100%" stopColor="#045233" />
        </linearGradient>
        <linearGradient id="moTicket" x1="120" y1="64" x2="206" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE14D" />
          <stop offset="100%" stopColor="#F5B700" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="104" cy="133" rx="88" ry="6.5" fill="#034229" fillOpacity="0.32" />

      {/* Cream storefront body */}
      <rect x="20" y="48" width="114" height="74" rx="9" fill="#FFFDF5" />
      <rect x="29" y="57" width="96" height="58" rx="6" fill="url(#moGlass)" />
      <path d="M36 57H60L42 115H29V63C29 59.7 31.7 57 35 57H36Z" fill="#FFFFFF" fillOpacity="0.09" />
      <rect x="14" y="117" width="126" height="10" rx="5" fill="#FFFDF5" />
      <rect x="16" y="122.5" width="122" height="4" rx="2" fill="#E6E1C6" />

      {/* Hanging OPEN sign */}
      <path d="M62 71L77 60L92 71" stroke="#D1FAE5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="77" cy="60" r="2.2" fill="#FFD43B" />
      <rect x="42" y="70" width="70" height="34" rx="7" fill="#033F27" fillOpacity="0.28" />
      <rect x="42" y="68" width="70" height="34" rx="7" fill="#FFFFFF" />
      <rect x="45.5" y="71.5" width="63" height="27" rx="5" fill="none" stroke="#E2EFE8" strokeWidth="1.4" />
      <text x="77" y="92" textAnchor="middle" fill="#055837" fontSize="19" fontWeight="900" letterSpacing="0.8">
        OPEN
      </text>

      {/* Striped awning canopy */}
      <path d="M18 11H40L33 42H9L18 11Z" fill="url(#moAwningO)" />
      <path d="M40 11H62L57 42H33L40 11Z" fill="url(#moAwningW)" />
      <path d="M62 11H82L82 42H57L62 11Z" fill="url(#moAwningO)" />
      <path d="M82 11H102L105 42H82V11Z" fill="url(#moAwningW)" />
      <path d="M102 11H124L129 42H105L102 11Z" fill="url(#moAwningO)" />
      <path d="M124 11H136L146 42H129L124 11Z" fill="url(#moAwningW)" />
      <rect x="18" y="11" width="118" height="4.5" rx="2.25" fill="#FFFFFF" fillOpacity="0.28" />

      {/* Scalloped flaps */}
      <path d="M9 42H33V46C33 52 27.5 56 21 56C14.5 56 9 52 9 46V42Z" fill="#E58D00" />
      <path d="M33 42H57V46C57 52 51.5 56 45 56C38.5 56 33 52 33 46V42Z" fill="#FDE68A" />
      <path d="M57 42H82V46C82 52 76.5 56 69.5 56C62.5 56 57 52 57 46V42Z" fill="#E58D00" />
      <path d="M82 42H105V46C105 52 99.8 56 93.5 56C87.2 56 82 52 82 46V42Z" fill="#FDE68A" />
      <path d="M105 42H129V46C129 52 123.6 56 117 56C110.4 56 105 52 105 46V42Z" fill="#E58D00" />
      <path d="M129 42H146V46C146 52 142.2 56 137.5 56C132.8 56 129 52 129 46V42Z" fill="#FDE68A" />

      {/* Tilted glossy golden % voucher ticket overlapping right */}
      <g transform="rotate(-11 163 95)">
        <rect x="115" y="61" width="94" height="66" rx="13" fill="#034229" fillOpacity="0.28" />
        <rect x="115" y="59" width="94" height="64" rx="12" fill="#FFFFFF" />
        <path
          d="M124 63H200C202.8 63 205 65.2 205 68V83C200.6 83 197 86.6 197 91C197 95.4 200.6 99 205 99V114C205 116.8 202.8 119 200 119H124C121.2 119 119 116.8 119 114V99C123.4 99 127 95.4 127 91C127 86.6 123.4 83 119 83V68C119 65.2 121.2 63 124 63Z"
          fill="url(#moTicket)"
        />
        <text x="162" y="106" textAnchor="middle" fill="#055033" fontSize="44" fontWeight="900">
          %
        </text>
      </g>
    </svg>
  );
}

interface ManageOffersSectionProps {
  offers: Offer[];
  canManageOffers: boolean;
  onCreateOffer: () => void;
  onOpenDetail: (offer: Offer) => void;
  onChangeStatus: (offerId: number, status: string) => void;
  onDeleteOffer?: (offerId: number) => void;
  onOpenTrash?: () => void;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  renderPagination: (totalItems: number) => React.ReactNode;
  offersSectionRef: React.RefObject<HTMLDivElement | null>;
}

export function ManageOffersSection({
  offers,
  canManageOffers,
  onCreateOffer,
  onOpenDetail,
  onChangeStatus,
  onDeleteOffer,
  onOpenTrash,
  page,
  pageSize,
  onPageChange,
  renderPagination,
  offersSectionRef,
}: ManageOffersSectionProps) {
  const { isMobileView } = useAuth();
  const [bucket, setBucket] = useState<OfferStatusBucket>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'food' | 'fun'>('all');
  const [showFilterRow, setShowFilterRow] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const counts = useMemo(() => {
    const res = { all: offers.length, active: 0, scheduled: 0, finished: 0, inactive: 0 };
    for (const o of offers) {
      res[getOfferBucket(o)] += 1;
    }
    return res;
  }, [offers]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return offers.filter((o) => {
      if (bucket !== 'all' && getOfferBucket(o) !== bucket) return false;
      if (categoryFilter !== 'all' && o.category?.slug !== categoryFilter) return false;
      if (!needle) return true;
      return (
        o.title.toLowerCase().includes(needle) ||
        o.benefit_label.toLowerCase().includes(needle) ||
        (o.description || '').toLowerCase().includes(needle) ||
        (o.subcategory || '').toLowerCase().includes(needle) ||
        (o.partner?.name || '').toLowerCase().includes(needle)
      );
    });
  }, [offers, bucket, categoryFilter, search]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const tabs: Array<{ key: OfferStatusBucket; label: string; count: number; icon: typeof Tag }> = [
    { key: 'all', label: 'Semua', count: counts.all, icon: SlidersHorizontal },
    { key: 'active', label: 'Aktif', count: counts.active, icon: CheckCircle2 },
    { key: 'scheduled', label: 'Terjadwal', count: counts.scheduled, icon: CalendarDays },
    { key: 'finished', label: 'Selesai', count: counts.finished, icon: Flag },
    { key: 'inactive', label: 'Nonaktif', count: counts.inactive, icon: Power },
  ];

  const renderActionMenu = (offer: Offer) => (
    <div className="gratoz-dropdown absolute right-0 top-full mt-1.5 w-48 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-50 text-xs">
      <button
        type="button"
        onClick={() => {
          setOpenMenuId(null);
          onOpenDetail(offer);
        }}
        className="w-full px-3.5 py-2 hover:bg-emerald-50 text-left text-slate-800 font-bold flex items-center gap-2 cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5 text-[#0B7A4B]" />
        Detail &amp; Kelola
      </button>
      <Link
        to={`/offers/${offer.slug}`}
        onClick={() => setOpenMenuId(null)}
        className="w-full px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-2"
      >
        <ExternalLink className="w-3.5 h-3.5 text-[#0B7A4B]" />
        Lihat Halaman Publik
      </Link>
      {canManageOffers && offer.status === 'active' && (
        <button
          type="button"
          onClick={() => {
            setOpenMenuId(null);
            onChangeStatus(offer.id, 'paused');
          }}
          className="w-full px-3.5 py-2 hover:bg-amber-50 text-left text-amber-800 font-bold flex items-center gap-2 cursor-pointer"
        >
          <PauseCircle className="w-3.5 h-3.5" />
          Jeda Penawaran
        </button>
      )}
      {canManageOffers && (offer.status === 'paused' || offer.status === 'draft') && (
        <button
          type="button"
          onClick={() => {
            setOpenMenuId(null);
            onChangeStatus(offer.id, 'active');
          }}
          className="w-full px-3.5 py-2 hover:bg-emerald-50 text-left text-[#0B7A4B] font-bold flex items-center gap-2 cursor-pointer"
        >
          <PlayCircle className="w-3.5 h-3.5" />
          {offer.status === 'draft' ? 'Publikasikan' : 'Aktifkan'}
        </button>
      )}
      {canManageOffers && onDeleteOffer && (
        <button
          type="button"
          onClick={() => {
            setOpenMenuId(null);
            onDeleteOffer(offer.id);
          }}
          className="w-full px-3.5 py-2 hover:bg-rose-50 text-left text-rose-600 font-bold flex items-center gap-2 border-t border-slate-100 mt-1 pt-2 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Arsipkan Penawaran
        </button>
      )}
    </div>
  );

  if (!isMobileView) {
    return (
      <div
        key="biz-tab-offers-desktop"
        ref={offersSectionRef}
        className="gratoz-page-enter space-y-4 scroll-mt-16 lg:scroll-mt-20"
      >
        {/* Desktop Emerald Wave + Golden Swoosh Hero Banner */}
        <section
          className="relative overflow-hidden rounded-[28px] text-white px-9 py-5 min-h-[148px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
          style={{
            background:
              'linear-gradient(112deg, #035A38 0%, #097A4B 44%, #109B5E 76%, #1CB86E 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 180"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="offerDeskDeep" x1="0" y1="0" x2="400" y2="180" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#023F27" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="offerDeskYellow" x1="800" y1="180" x2="1200" y2="40" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F5B700" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#FFD23F" stopOpacity="0.98" />
              </linearGradient>
            </defs>
            <path d="M0 0H420C310 50 170 90 0 148V0Z" fill="url(#offerDeskDeep)" />
            <path d="M560 180C720 130 900 145 1070 86C1124 67 1166 44 1200 22V180H560Z" fill="#4ADE80" fillOpacity="0.28" />
            <path d="M880 180C990 156 1100 118 1200 72V180H880Z" fill="url(#offerDeskYellow)" />
          </svg>

          <div className="relative z-10 flex items-center gap-6 min-w-0 flex-1">
            <div className="w-[88px] h-[88px] rounded-full bg-white/10 border-[4px] border-white flex items-center justify-center shadow-lg shrink-0">
              <Tag className="w-11 h-11 text-white -rotate-12 stroke-[2.2]" />
            </div>

            <span className="h-[82px] w-px bg-white/35 shrink-0" aria-hidden="true" />

            <div className="min-w-0 space-y-1.5 max-w-[540px]">
              <h2 className="text-[33px] font-black leading-[1.08] tracking-tight text-white">
                Kelola Penawaran
              </h2>
              <p className="text-[14.5px] text-emerald-50/95 leading-snug font-medium">
                Buat, atur, dan pantau semua penawaran (voucher) bisnis Anda, termasuk kuota, jadwal, dan performanya.
              </p>
            </div>
          </div>

          <div className="relative z-10 shrink-0 flex items-center select-none pointer-events-none">
            <svg
              width="34"
              height="44"
              viewBox="0 0 36 48"
              fill="none"
              className="-mr-2 -mt-6 text-[#FFD23F]"
              aria-hidden="true"
            >
              <path d="M18 6L26 17" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              <path d="M6 21L21 25" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              <path d="M9 38L23 33" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <DesktopOfferStorefrontSticker />
          </div>
        </section>

        {/* Desktop 5-Tab Status Pill Bar */}
        <div
          role="tablist"
          aria-label="Filter status penawaran"
          className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.22)] p-1.5 flex items-center"
        >
          {tabs.map((t, idx) => {
            const Icon = t.icon;
            const active = bucket === t.key;
            const showDivider = idx > 0 && !active && bucket !== tabs[idx - 1].key;
            return (
              <div key={t.key} className="flex items-center flex-1 min-w-0">
                {showDivider && (
                  <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setBucket(t.key);
                    onPageChange(1);
                  }}
                  className={`gratoz-press w-full py-2.5 px-4 rounded-xl text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition ${
                    active
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-slate-800 hover:bg-emerald-50/70'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      active ? 'text-white' : 'text-[#0A6A42]'
                    }`}
                  />
                  <span>
                    {t.label} ({t.count})
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Desktop Search + Filter + Yellow Create Offer CTA */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none stroke-[2.2]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                onPageChange(1);
              }}
              placeholder="Cari penawaran (contoh: nasi gratis, diskon, dll)"
              className="w-full pl-12 pr-9 py-3 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/55 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  onPageChange(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilterRow((v) => !v)}
            className={`gratoz-press px-6 py-3 rounded-full border-[1.5px] text-[14px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition ${
              showFilterRow || categoryFilter !== 'all'
                ? 'bg-[#E6F5EE] border-[#0B7A4B] text-[#044B2F]'
                : 'bg-white border-[#0B7A4B]/55 text-[#044B2F] hover:bg-emerald-50/70'
            }`}
          >
            <Filter className="w-4 h-4 stroke-[2.2]" />
            <span>Filter</span>
          </button>

          {canManageOffers && onOpenTrash && (
            <button
              type="button"
              onClick={onOpenTrash}
              title="Lihat Arsip Penawaran & Cabang Terhapus"
              className="gratoz-press px-4 py-3 rounded-full border-[1.5px] border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-[13px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>Arsip</span>
            </button>
          )}

          {canManageOffers ? (
            <button
              type="button"
              onClick={onCreateOffer}
              className="gratoz-press px-6 py-3 rounded-full border border-[#E2A500] text-[#053C26] text-[14px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-[0_6px_16px_-8px_rgba(245,183,0,0.65)] hover:brightness-[0.98] transition"
              style={{
                background: 'linear-gradient(180deg, #FFE04A 0%, #F5B700 100%)',
              }}
            >
              <PlusCircle className="w-5 h-5 stroke-[2.2]" />
              <span>Buat Penawaran Baru</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 px-4 py-3 rounded-full border border-amber-200 shrink-0">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Khusus Pemilik Mitra
            </span>
          )}
        </div>

        {/* Collapsible Category Filter Row */}
        {showFilterRow && (
          <div className="gratoz-dropdown flex items-center gap-2 px-1">
            {[
              { key: 'all' as const, label: 'Semua Kategori' },
              { key: 'food' as const, label: 'FOOD' },
              { key: 'fun' as const, label: 'FUN' },
            ].map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  setCategoryFilter(c.key);
                  onPageChange(1);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition ${
                  categoryFilter === c.key
                    ? 'bg-[#0B6B43] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {/* Desktop Data Table */}
        <div
          ref={menuContainerRef}
          className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.2)] overflow-visible"
        >
          {/* Soft Mint Header Strip */}
          <div className="grid grid-cols-[minmax(280px,2.35fr)_minmax(190px,1.55fr)_minmax(160px,1.15fr)_minmax(170px,1.2fr)_116px_84px] items-center bg-[#EBF7F0] border-b border-emerald-100 rounded-t-[24px] px-5 py-3 text-[13.5px] font-extrabold text-[#0A5A39]">
            <span className="pr-3">Penawaran</span>
            <span className="px-3 border-l border-emerald-200/70 text-center">Kategori &amp; Lokasi</span>
            <span className="px-3 border-l border-emerald-200/70 text-center">Jadwal / Periode</span>
            <span className="px-3 border-l border-emerald-200/70 text-center">Kuota &amp; Penggunaan</span>
            <span className="px-3 border-l border-emerald-200/70 text-center">Status</span>
            <span className="pl-3 border-l border-emerald-200/70 text-center">Aksi</span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-1.5">
              <p className="font-extrabold text-base text-slate-800">Penawaran tidak ditemukan</p>
              <p className="text-xs text-slate-500">
                Ubah kata kunci pencarian, kategori, atau filter status di atas.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {paged.map((offer, idx) => {
                const b = getOfferBucket(offer);
                const meta = getBucketMeta(b, offer.status);
                const isFun = offer.category?.slug === 'fun';
                const usedCount = Math.max(0, offer.quota_total - offer.quota_remaining);
                const pct =
                  offer.quota_total > 0 ? Math.round((usedCount / offer.quota_total) * 100) : 0;
                const branchLabel =
                  offer.branches && offer.branches.length > 1
                    ? 'Semua Cabang'
                    : offer.branches?.[0]?.district ||
                      offer.branches?.[0]?.name ||
                      offer.partner?.name ||
                      'Semua Cabang';
                const schedule = getOfferScheduleLines(offer, b);
                const isMenuOpen = openMenuId === offer.id;
                const statusPillCls =
                  b === 'active'
                    ? 'bg-[#0B7A4B] text-white'
                    : b === 'scheduled'
                    ? 'bg-[#FDE68A] text-[#5C3D00]'
                    : b === 'finished'
                    ? 'bg-[#DCE8F2] text-slate-700'
                    : 'bg-rose-100 text-rose-700';

                return (
                  <div
                    key={offer.id}
                    className={`grid grid-cols-[minmax(280px,2.35fr)_minmax(190px,1.55fr)_minmax(160px,1.15fr)_minmax(170px,1.2fr)_116px_84px] items-center px-5 py-3.5 hover:bg-emerald-50/35 transition ${
                      idx === paged.length - 1 ? 'rounded-b-[24px]' : ''
                    }`}
                  >
                    {/* Col 1: Thumbnail + Title + Desc */}
                    <button
                      type="button"
                      onClick={() => onOpenDetail(offer)}
                      className="flex items-center gap-3.5 pr-3 text-left min-w-0 cursor-pointer group"
                    >
                      <div className="w-[88px] h-[58px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
                        <img
                          src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
                          alt={offer.title}
                          onError={(e) => {
                            e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-[14.5px] font-extrabold text-slate-900 truncate group-hover:text-[#0B7A4B] transition">
                          {offer.title}
                        </h3>
                        <p className="text-[12px] text-slate-600 leading-snug line-clamp-2">
                          {offer.description || offer.benefit_label}
                        </p>
                      </div>
                    </button>

                    {/* Col 2: Kategori & Lokasi */}
                    <div className="px-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12.5px] min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold uppercase shrink-0 ${
                          isFun ? 'text-violet-700' : 'text-[#0A6A42]'
                        }`}
                      >
                        {isFun ? (
                          <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                        ) : (
                          <FoodGlyph className="w-4 h-4 shrink-0" />
                        )}
                        <span>{offer.category?.name || (isFun ? 'FUN' : 'FOOD')}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-700 font-semibold truncate max-w-[140px]">
                        <MapPin className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                        <span className="truncate">{branchLabel}</span>
                      </span>
                    </div>

                    {/* Col 3: Jadwal / Periode */}
                    <div className="px-3 flex items-center justify-center gap-2 text-[12px] min-w-0">
                      <CalendarDays className="w-5 h-5 text-[#0A6A42] stroke-[1.9] shrink-0" />
                      <div className="leading-tight min-w-0">
                        <p className="text-slate-600 font-medium truncate">{schedule.line1}</p>
                        <p className="text-slate-900 font-extrabold truncate">{schedule.line2}</p>
                      </div>
                    </div>

                    {/* Col 4: Kuota & Penggunaan */}
                    <div className="px-3 flex items-center justify-center">
                      {b === 'active' ? (
                        <div className="rounded-xl bg-[#E6F7ED] border border-emerald-100/90 px-3.5 py-2 text-center leading-snug text-[12px] w-full max-w-[180px]">
                          <p className="text-slate-700 font-semibold">
                            Kuota: <strong className="text-[#044129] font-black">{offer.quota_total}</strong>
                          </p>
                          <p className="text-slate-700 font-semibold">
                            Digunakan:{' '}
                            <strong className="text-[#044129] font-black">
                              {usedCount} ({pct}%)
                            </strong>
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-extrabold text-base">—</span>
                      )}
                    </div>

                    {/* Col 5: Status */}
                    <div className="px-2 flex items-center justify-center">
                      <span
                        className={`min-w-[88px] text-center px-3.5 py-1.5 rounded-full text-[12.5px] font-extrabold ${statusPillCls}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {/* Col 6: Aksi */}
                    <div className="pl-2 flex items-center justify-center relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(isMenuOpen ? null : offer.id)}
                        aria-label={`Opsi ${offer.title}`}
                        className="px-3 py-1.5 rounded-full border border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 text-[#054A2E] flex items-center justify-center cursor-pointer transition"
                      >
                        <MoreHorizontal className="w-4 h-4 stroke-[2.6]" />
                      </button>
                      {isMenuOpen && renderActionMenu(offer)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {renderPagination(filtered.length)}
      </div>
    );
  }

  return (
    <div
      key="biz-tab-offers"
      ref={offersSectionRef}
      className="gratoz-page-enter space-y-3 scroll-mt-16 lg:scroll-mt-20"
    >
      {/* Emerald Wave Hero Banner: Kelola Penawaran */}
      <section
        className={`relative overflow-hidden text-white flex items-center justify-between gap-2.5 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5 min-h-[100px]' : 'rounded-3xl px-6 py-5 min-h-[120px]'
        }`}
        style={{
          background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
        }}
      >
        <svg
          viewBox="0 0 420 112"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="offerWave1" x1="140" y1="0" x2="420" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="offerWave2" x1="0" y1="112" x2="260" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 80C80 100 175 62 280 86C344 100 388 54 420 28V112H0V80Z" fill="url(#offerWave1)" />
          <path d="M0 0H120C82 22 50 62 0 104V0Z" fill="url(#offerWave2)" />
        </svg>

        <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`${
              isMobileView ? 'w-12 h-12' : 'w-14 h-14'
            } rounded-full bg-white/15 ring-2 ring-white/85 flex items-center justify-center shadow-md shrink-0`}
          >
            <Tag className={`${isMobileView ? 'w-6 h-6' : 'w-7 h-7'} text-white -rotate-12 stroke-[2.2]`} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2
              className={`${
                isMobileView ? 'text-[17.5px]' : 'text-[22px]'
              } font-extrabold leading-tight tracking-tight text-white`}
            >
              Kelola Penawaran
            </h2>
            <p
              className={`${
                isMobileView ? 'text-[10px] max-w-[205px]' : 'text-xs max-w-md'
              } text-emerald-50/95 leading-snug`}
            >
              Buat, atur, dan pantau semua penawaran (voucher) bisnis Anda, termasuk kuota, jadwal, dan performanya.
            </p>
          </div>
        </div>

        {/* Storefront OPEN + Golden % Ticket SVG Sticker */}
        <svg
          width={isMobileView ? '76' : '98'}
          height={isMobileView ? '60' : '76'}
          viewBox="0 0 102 76"
          fill="none"
          className="relative z-10 shrink-0 drop-shadow-[0_8px_14px_rgba(2,63,39,0.42)]"
          aria-hidden="true"
        >
          <rect x="6" y="30" width="58" height="36" rx="5" fill="#FFFFFF" />
          <rect x="12" y="36" width="46" height="24" rx="3" fill="#0B7A4B" />
          <rect x="19" y="42" width="32" height="13" rx="3" fill="#FFFFFF" />
          <text x="35" y="51.5" textAnchor="middle" fill="#044B2F" fontSize="8.5" fontWeight="900">OPEN</text>
          <path d="M8 10H62L68 28C68 32 65 35 61 35C57 35 54 32 54 28C54 32 51 35 47 35C43 35 40 32 40 28C40 32 37 35 33 35C29 35 26 32 26 28C26 32 23 35 19 35C15 35 12 32 12 28C12 32 9 35 5 35C3 35 1.5 33 2 30L8 10Z" fill="#FFF7ED" />
          <path d="M8 10H20L14 32C13 34 10 35 5 35C3 35 1.5 33 2 30L8 10Z" fill="#F59E0B" />
          <path d="M30 10H42L40 32C40 34 37 35 33 35C29 35 26 33 26 30L30 10Z" fill="#F59E0B" />
          <path d="M52 10H62L68 28C68 32 65 35 61 35C57 35 54 32 54 28L52 10Z" fill="#F59E0B" />
          {/* Tilted Golden % Voucher Ticket */}
          <g transform="rotate(-10 74 52)">
            <rect x="52" y="34" width="44" height="30" rx="6" fill="#FFFFFF" />
            <rect x="55" y="37" width="38" height="24" rx="4" fill="#FFD23F" />
            <text x="74" y="55" textAnchor="middle" fill="#044B2F" fontSize="16" fontWeight="900">%</text>
          </g>
        </svg>
      </section>

      {/* 5-Tab Status Pill Bar */}
      <div
        role="tablist"
        aria-label="Filter status penawaran"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
      >
        {tabs.map((t) => {
          const active = bucket === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setBucket(t.key);
                onPageChange(1);
              }}
              className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                active
                  ? 'bg-[#0B6B43] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              {t.label} ({t.count})
            </button>
          );
        })}
      </div>

      {/* Search Bar + Filter Button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#044B2F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              onPageChange(1);
            }}
            placeholder="Cari penawaran (contoh: nasi gratis, diskon, dll)"
            className="w-full pl-10 pr-8 py-2.5 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/50 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                onPageChange(1);
              }}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilterRow((v) => !v)}
          className={`gratoz-press px-3.5 py-2.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
            showFilterRow || categoryFilter !== 'all'
              ? 'bg-[#E6F5EE] border-[#0B7A4B] text-[#044B2F]'
              : 'bg-white border-[#0B7A4B]/50 text-[#044B2F] hover:bg-emerald-50/60'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filter</span>
        </button>
      </div>

      {/* Collapsible Category Filter Row */}
      {showFilterRow && (
        <div className="gratoz-dropdown flex items-center gap-1.5 px-1">
          {[
            { key: 'all' as const, label: 'Semua Kategori' },
            { key: 'food' as const, label: 'FOOD' },
            { key: 'fun' as const, label: 'FUN' },
          ].map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setCategoryFilter(c.key);
                onPageChange(1);
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                categoryFilter === c.key
                  ? 'bg-[#0B6B43] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {/* Prominent Buat Penawaran Baru Action Row */}
      {canManageOffers ? (
        <button
          type="button"
          onClick={onCreateOffer}
          className="gratoz-press w-full py-2.5 px-3.5 rounded-2xl bg-white hover:bg-emerald-50/50 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-2 cursor-pointer transition"
        >
          <span className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-[#0B7A4B] text-white flex items-center justify-center shadow-xs">
              <Plus className="w-4 h-4 stroke-[2.8]" />
            </span>
            <span className="text-[13px] font-extrabold text-slate-900">
              Buat Penawaran Baru
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#044B2F]" />
        </button>
      ) : (
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200 w-full">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Mode Petugas Cabang: pembuatan penawaran hanya untuk Pemilik Mitra
        </div>
      )}

      {/* Offers Cards List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-1.5">
          <p className="font-extrabold text-sm text-slate-800">Penawaran tidak ditemukan</p>
          <p className="text-xs text-slate-500">Ubah kata kunci pencarian, kategori, atau filter status.</p>
        </div>
      ) : (
        <div
          ref={menuContainerRef}
          className={`grid gap-2.5 sm:gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}
        >
          {paged.map((offer) => {
            const b = getOfferBucket(offer);
            const meta = getBucketMeta(b, offer.status);
            const isFun = offer.category?.slug === 'fun';
            const usedCount = Math.max(0, offer.quota_total - offer.quota_remaining);
            const pct =
              offer.quota_total > 0 ? Math.round((usedCount / offer.quota_total) * 100) : 0;
            const branchLabel =
              offer.branches && offer.branches.length > 1
                ? 'Semua Cabang'
                : offer.branches?.[0]?.name || offer.partner?.name || 'Semua Cabang';
            const isMenuOpen = openMenuId === offer.id;

            return (
              <article
                key={offer.id}
                className="relative bg-white rounded-2xl border border-slate-200/80 shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)] p-2.5 flex items-center gap-2.5"
              >
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => onOpenDetail(offer)}
                  className="w-[74px] h-[68px] sm:w-[86px] sm:h-[76px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60 block cursor-pointer"
                >
                  <img
                    src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
                    alt={offer.title}
                    onError={(e) => {
                      e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>

                {/* Info Middle */}
                <button
                  type="button"
                  onClick={() => onOpenDetail(offer)}
                  className="flex-1 min-w-0 space-y-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <h3 className="font-extrabold text-[12px] sm:text-[13px] text-slate-900 truncate">
                      {offer.title}
                    </h3>
                  </div>

                  <p className="text-[10px] text-slate-600 leading-snug line-clamp-2">
                    {offer.description || offer.benefit_label}
                  </p>

                  <div className="flex items-center gap-2.5 text-[9.5px] font-bold text-slate-700 pt-0.5 min-w-0">
                    <span className={`inline-flex items-center gap-0.5 shrink-0 ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
                      {isFun ? (
                        <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" />
                      ) : (
                        <FoodGlyph className="w-3 h-3" />
                      )}
                      <span>{offer.category?.name || (isFun ? 'FUN' : 'FOOD')}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 truncate text-slate-600 font-semibold">
                      <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{branchLabel}</span>
                    </span>
                  </div>
                </button>

                {/* Right Mint Stat Box + Actions Menu */}
                <div className="flex items-center gap-1 shrink-0">
                  <div className="w-[74px] sm:w-[86px] rounded-xl bg-[#EEF8F2] border border-emerald-100/90 py-1.5 px-1.5 text-center leading-tight">
                    {b === 'active' ? (
                      <>
                        <p className="text-[8.5px] font-semibold text-slate-500">Kuota</p>
                        <p className="text-[13px] font-extrabold text-[#044B2F]">{offer.quota_total}</p>
                        <p className="text-[8px] text-slate-500 mt-0.5">Digunakan</p>
                        <p className="text-[9px] font-extrabold text-slate-800 whitespace-nowrap">
                          {usedCount} ({pct}%)
                        </p>
                      </>
                    ) : b === 'scheduled' ? (
                      <>
                        <p className="text-[8.5px] font-semibold text-slate-500">
                          {offer.starts_at ? 'Mulai Berlaku' : 'Status'}
                        </p>
                        <p className="text-[9.5px] font-extrabold text-[#044B2F] mt-0.5 leading-snug">
                          {offer.starts_at ? formatDateId(offer.starts_at) : meta.label}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[8.5px] font-semibold text-slate-500">Berakhir</p>
                        <p className="text-[9.5px] font-extrabold text-slate-800 mt-0.5 leading-snug">
                          {formatDateId(offer.ends_at)}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex flex-col items-center justify-between gap-2 self-stretch py-0.5 relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(isMenuOpen ? null : offer.id)}
                      aria-label={`Opsi ${offer.title}`}
                      className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(offer)}
                      aria-label={`Detail ${offer.title}`}
                      className="text-[#044B2F] hover:bg-emerald-50 rounded-full p-0.5 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {isMenuOpen && (
                      <div className="gratoz-dropdown absolute right-0 top-7 w-44 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-40 text-xs">
                        <Link
                          to={`/offers/${offer.slug}`}
                          onClick={() => setOpenMenuId(null)}
                          className="w-full px-3 py-2 hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-2"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#0B7A4B]" />
                          Lihat Halaman Publik
                        </Link>
                        {canManageOffers && offer.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onChangeStatus(offer.id, 'paused');
                            }}
                            className="w-full px-3 py-2 hover:bg-amber-50 text-left text-amber-800 font-bold flex items-center gap-2 cursor-pointer"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            Jeda Penawaran
                          </button>
                        )}
                        {canManageOffers && (offer.status === 'paused' || offer.status === 'draft') && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onChangeStatus(offer.id, 'active');
                            }}
                            className="w-full px-3 py-2 hover:bg-emerald-50 text-left text-[#0B7A4B] font-bold flex items-center gap-2 cursor-pointer"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            {offer.status === 'draft' ? 'Publikasikan' : 'Aktifkan'}
                          </button>
                        )}
                        {canManageOffers && onDeleteOffer && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onDeleteOffer(offer.id);
                            }}
                            className="w-full px-3 py-2 hover:bg-rose-50 text-left text-rose-600 font-bold flex items-center gap-2 border-t border-slate-100 mt-1 pt-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Arsipkan
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {renderPagination(filtered.length)}
    </div>
  );
}
