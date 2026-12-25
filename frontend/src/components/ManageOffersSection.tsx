import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ExternalLink,
  Filter,
  MapPin,
  MoreHorizontal,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldAlert,
  Tag,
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

interface ManageOffersSectionProps {
  offers: Offer[];
  canManageOffers: boolean;
  onCreateOffer: () => void;
  onOpenDetail: (offer: Offer) => void;
  onChangeStatus: (offerId: number, status: string) => void;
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

  const tabs: Array<{ key: OfferStatusBucket; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'active', label: 'Aktif', count: counts.active },
    { key: 'scheduled', label: 'Terjadwal', count: counts.scheduled },
    { key: 'finished', label: 'Selesai', count: counts.finished },
    { key: 'inactive', label: 'Nonaktif', count: counts.inactive },
  ];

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
