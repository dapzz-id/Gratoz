import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Gamepad2,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  MapPin,
  Ticket,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FoodGlyph } from '../components/CategoryIcon';
import { PullToRefresh } from '../components/PullToRefresh';
import { ListRowSkeleton } from '../components/Skeleton';
import { SwipeToDismissRow } from '../components/SwipeToDismissRow';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';

type FavoriteFilterTab = 'all' | 'food' | 'fun' | 'other';

function getQuotaUnit(offer: Offer): string {
  const slug = offer.category?.slug?.toLowerCase() || '';
  if (slug === 'fun') return 'sesi';
  const hay = `${offer.subcategory || ''} ${offer.title || ''}`.toLowerCase();
  if (/(minum|teh|kopi|jus|es\b|latte|boba|susu|matcha)/.test(hay)) {
    return 'gelas';
  }
  return 'porsi';
}

function getPartnerMonogramColors(slug?: string): string {
  switch (slug) {
    case 'fun':
      return 'text-violet-700';
    default:
      return 'text-[#7C3A10]';
  }
}

export function FavoritesPage() {
  const navigate = useNavigate();
  const { user, isMobileView } = useAuth();
  const { showToast } = useToast();
  const [favorites, setFavorites] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FavoriteFilterTab>('all');

  const loadFavorites = async () => {
    if (!user) return;
    const res = await apiRequest<{ favorites: Offer[] }>('/favorites');
    setFavorites(res.favorites);
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    apiRequest<{ favorites: Offer[] }>('/favorites')
      .then((res) => {
        if (active) setFavorites(res.favorites);
      })
      .catch((err) => {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Gagal memuat penawaran favorit',
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleToggleFavorite = async (offerId: number) => {
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      if (!res.is_favorited) {
        setFavorites((prev) => prev.filter((o) => o.id !== offerId));
      }
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  const counts = useMemo(() => {
    let food = 0;
    let fun = 0;
    let other = 0;
    for (const offer of favorites) {
      const slug = offer.category?.slug?.toLowerCase() || '';
      if (slug === 'food') food += 1;
      else if (slug === 'fun') fun += 1;
      else other += 1;
    }
    return { all: favorites.length, food, fun, other };
  }, [favorites]);

  const filteredFavorites = useMemo(() => {
    if (activeTab === 'all') return favorites;
    if (activeTab === 'food') {
      return favorites.filter((o) => o.category?.slug?.toLowerCase() === 'food');
    }
    if (activeTab === 'fun') {
      return favorites.filter((o) => o.category?.slug?.toLowerCase() === 'fun');
    }
    return favorites.filter((o) => {
      const slug = o.category?.slug?.toLowerCase() || '';
      return slug !== 'food' && slug !== 'fun';
    });
  }, [favorites, activeTab]);

  const mobileHeader = isMobileView && (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={() => navigate(-1)}
        aria-label="Kembali"
        className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
      >
        <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
      </button>
      <Link to="/" className="inline-flex flex-col items-center leading-none shrink-0">
        <span className="font-black text-[19px] tracking-tight text-[#044B2F]">GRATOZ</span>
        <svg width="68" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
          <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
        </svg>
      </Link>
      <h1 className="text-[14px] font-extrabold text-slate-900 truncate">Favorit Saya</h1>
    </header>
  );

  if (!user) {
    return (
      <div className="flex-1 flex flex-col bg-[#F7FAF8]">
        {mobileHeader}
        <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto shadow-2xs">
            <Heart className="w-8 h-8 fill-rose-500" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Favorit Saya</h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            Masuk dengan akun member untuk menyimpan penawaran FOOD &amp; FUN favorit Anda.
          </p>
          <Link
            to="/login"
            className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm"
          >
            Masuk / Daftar
          </Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    key: FavoriteFilterTab;
    label: string;
    count: number;
    icon?: 'food' | 'fun' | 'other';
  }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'food', label: 'FOOD', count: counts.food, icon: 'food' },
    { key: 'fun', label: 'FUN', count: counts.fun, icon: 'fun' },
    { key: 'other', label: 'Lainnya', count: counts.other, icon: 'other' },
  ];

  return (
    <PullToRefresh onRefresh={loadFavorites} className="flex-1 flex flex-col bg-[#F7FAF8]">
      {mobileHeader}

      <div
        className={`${
          isMobileView ? 'max-w-5xl px-3.5 py-3 space-y-3' : 'max-w-7xl px-6 py-5 space-y-4'
        } mx-auto w-full flex-1 flex flex-col`}
      >
        {/* Desktop Sub-header: ← GRATOZ | Favorit Saya */}
        {!isMobileView && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Kembali"
              className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
            </button>
            <Link to="/" className="inline-flex flex-col items-center leading-none shrink-0">
              <span className="font-black text-[22px] tracking-tight text-[#044B2F]">GRATOZ</span>
              <svg width="78" height="9" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.2" strokeLinecap="round" />
              </svg>
            </Link>
            <span className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />
            <h1 className="text-[16px] font-extrabold text-slate-900">Favorit Saya</h1>
          </div>
        )}

        {/* Emerald Wave Hero Banner */}
        <section
          className={`gratoz-pop relative overflow-hidden rounded-[22px] text-white flex items-center justify-between gap-4 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.55)] ${
            isMobileView ? 'px-3.5 py-3.5 min-h-[96px]' : 'px-8 py-5 min-h-[116px]'
          }`}
          style={{
            background:
              'linear-gradient(118deg, #035937 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
          }}
        >
          {/* Layered Emerald Wave Vector Background */}
          <svg
            viewBox="0 0 420 112"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="favWaveBright" x1="120" y1="0" x2="420" y2="112" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
              </linearGradient>
              <linearGradient id="favWaveDeep" x1="0" y1="112" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#023F27" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="favGlowLeft" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(46 56) scale(76 62)">
                <stop stopColor="#4ADE80" stopOpacity="0.28" />
                <stop offset="1" stopColor="#4ADE80" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="420" height="112" fill="url(#favGlowLeft)" />
            <path d="M0 78C64 98 118 68 182 88C246 108 328 54 420 26V112H0V78Z" fill="url(#favWaveBright)" />
            <path d="M0 96C80 112 130 62 210 92C290 122 350 74 420 48V112H0V96Z" fill="#22C55E" fillOpacity="0.2" />
            <path d="M0 0H126C86 24 62 64 0 102V0Z" fill="url(#favWaveDeep)" />
            <path d="M294 0C328 24 374 16 420 0V38C366 44 332 22 294 0Z" fill="#6EE7B7" fillOpacity="0.14" />
          </svg>

          {/* Left: Glossy Lime Heart Emblem + Yellow Sparkle Rays */}
          <div className={`relative z-10 flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-3' : 'gap-6'}`}>
            <div className="relative shrink-0">
              <svg
                width={isMobileView ? '20' : '26'}
                height={isMobileView ? '16' : '20'}
                viewBox="0 0 24 18"
                fill="none"
                className="absolute -top-2.5 -right-1 text-[#FFD23F] rotate-18"
                aria-hidden="true"
              >
                <path d="M5 14L2 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M12 11V3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M18 13L22 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <div
                className={`${
                  isMobileView ? 'w-12 h-12' : 'w-15 h-15'
                } rounded-full flex items-center justify-center shadow-[0_8px_18px_rgba(2,63,39,0.45),inset_0_2px_4px_rgba(255,255,255,0.55)] ring-2 ring-[#86EFAC]/55`}
                style={{
                  background: 'linear-gradient(155deg, #6CEB7E 0%, #22C55E 52%, #159A43 100%)',
                }}
              >
                <Heart
                  className={`${
                    isMobileView ? 'w-6 h-6' : 'w-8 h-8'
                  } fill-white text-white drop-shadow-xs`}
                />
              </div>
            </div>

            {!isMobileView && <span className="h-12 w-px bg-white/35 shrink-0" aria-hidden="true" />}

            <div className="min-w-0 space-y-0.5">
              <h2
                className={`${
                  isMobileView ? 'text-[17.5px]' : 'text-[32px] xl:text-[36px]'
                } font-extrabold leading-tight tracking-tight text-white drop-shadow-2xs`}
              >
                Penawaran Favorit
              </h2>
              <p
                className={`${
                  isMobileView ? 'text-[10.5px] max-w-[205px]' : 'text-[14.5px]'
                } text-emerald-50/95 leading-snug`}
              >
                Kumpulan penawaran yang Anda simpan untuk diakses kembali dengan mudah.
              </p>
            </div>
          </div>

          {/* Right: Tilted Golden Voucher Ticket Sticker with Red Heart */}
          <div className="relative z-10 shrink-0 flex items-center">
            <svg
              width={isMobileView ? '74' : '116'}
              height={isMobileView ? '52' : '78'}
              viewBox="0 0 100 68"
              fill="none"
              className="-rotate-12 drop-shadow-[0_8px_14px_rgba(2,63,39,0.45)]"
              aria-hidden="true"
            >
              <path
                d="M14 6H86C91.5 6 96 10.5 96 16V25C91.2 25 87.5 28.9 87.5 34C87.5 39.1 91.2 43 96 43V52C96 57.5 91.5 62 86 62H14C8.5 62 4 57.5 4 52V43C8.8 43 12.5 39.1 12.5 34C12.5 28.9 8.8 25 4 25V16C4 10.5 8.5 6 14 6Z"
                fill="#FFFFFF"
              />
              <path
                d="M15 11H85C88.3 11 91 13.7 91 17V22.5C85.5 24 82 28.6 82 34C82 39.4 85.5 44 91 45.5V51C91 54.3 88.3 57 85 57H15C11.7 57 9 54.3 9 51V45.5C14.5 44 18 39.4 18 34C18 28.6 14.5 24 9 22.5V17C9 13.7 11.7 11 15 11Z"
                fill="#F5B700"
              />
              <path
                d="M17.5 14.5H82.5C85 14.5 87 16.5 87 19V20.5C81 22.8 77.5 28 77.5 34C77.5 40 81 45.2 87 47.5V49C87 51.5 85 53.5 82.5 53.5H17.5C15 53.5 13 51.5 13 49V47.5C19 45.2 22.5 40 22.5 34C22.5 28 19 22.8 13 20.5V19C13 16.5 15 14.5 17.5 14.5Z"
                fill="#FFE066"
              />
              <rect
                x="29"
                y="18.5"
                width="42"
                height="31"
                rx="6"
                fill="#FFFDF5"
              />
              <path
                d="M50 43.2L48.4 41.7C42.6 36.4 38.8 33 38.8 28.8C38.8 25.4 41.5 22.8 44.8 22.8C46.7 22.8 48.6 23.7 50 25.2C51.4 23.7 53.3 22.8 55.2 22.8C58.5 22.8 61.2 25.4 61.2 28.8C61.2 33 57.4 36.4 51.6 41.7L50 43.2Z"
                fill="#EF4444"
              />
            </svg>
            {!isMobileView && (
              <svg width="24" height="44" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] -ml-1" aria-hidden="true">
                <path d="M5 10L17 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M7 22H20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M5 34L17 40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            )}
          </div>
        </section>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter kategori favorit"
          className="bg-white rounded-2xl border border-slate-200/75 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab, idx) => {
            const active = activeTab === tab.key;
            return (
              <div key={tab.key} className="flex items-center flex-1 min-w-fit">
                {idx > 0 && !active && activeTab !== tabs[idx - 1].key && (
                  <span className="w-px h-4 bg-slate-200/80 mr-1 shrink-0" aria-hidden="true" />
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={`gratoz-press w-full inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition ${
                    isMobileView
                      ? 'gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold'
                      : 'gap-2 px-4 py-2 rounded-full text-[14px] font-extrabold'
                  } ${
                    active
                      ? 'bg-[#0B6B43] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-emerald-50/70'
                  }`}
                >
                  {tab.icon === 'food' && (
                    <FoodGlyph className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                  )}
                  {tab.icon === 'fun' && (
                    <Gamepad2 className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                  )}
                  {tab.icon === 'other' && (
                    <LayoutGrid className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                  )}
                  <span>
                    {tab.label} ({tab.count})
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Favorites List */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((item) => (
              <ListRowSkeleton key={item} />
            ))}
          </div>
        ) : favorites.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
                <Heart className="w-7 h-7 fill-rose-500" />
              </div>
              <p className="font-extrabold text-slate-900">Belum ada penawaran favorit</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Tekan ikon hati pada penawaran FOOD atau FUN untuk menyimpannya di sini.
              </p>
              <Link
                to="/"
                className="gratoz-press inline-block px-5 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold shadow-xs"
              >
                Jelajahi Penawaran
              </Link>
            </div>
          </div>
        ) : filteredFavorites.length === 0 ? (
          <div className="gratoz-pop bg-white rounded-2xl border border-slate-200/80 p-6 text-center space-y-2.5">
            <p className="font-bold text-sm text-slate-800">
              Belum ada favorit di kategori ini
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="gratoz-press px-4 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-bold cursor-pointer"
            >
              Tampilkan Semua ({counts.all})
            </button>
          </div>
        ) : !isMobileView ? (
          <div className="space-y-3">
            {filteredFavorites.map((offer) => {
              const isFun = offer.category?.slug?.toLowerCase() === 'fun';
              const partnerName = offer.partner?.name || 'Mitra GRATOZ';
              const partnerLogo = offer.partner?.logo_url;
              const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
              const branch = offer.primary_branch || offer.branches?.[0];
              const locationLabel = branch
                ? `${partnerName} – ${branch.district || branch.city}`
                : partnerName;
              const unit = getQuotaUnit(offer);

              return (
                <SwipeToDismissRow
                  key={offer.id}
                  dismissLabel="Hapus Favorit"
                  onDismiss={() => handleToggleFavorite(offer.id)}
                >
                  <article
                    className="gratoz-press bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.16)] hover:shadow-md hover:border-emerald-200/80 transition overflow-hidden flex items-center min-h-[96px]"
                  >
                  {/* Full-bleed Left Photo + Category Pill + Partner Emblem */}
                  <Link
                    to={`/offers/${offer.slug}`}
                    className="relative w-[198px] self-stretch min-h-[96px] bg-slate-100 shrink-0 block group overflow-hidden"
                  >
                    <img
                      src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
                      alt={offer.title}
                      onError={(e) => {
                        e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                      }}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <span
                      className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wide uppercase text-white shadow-xs ${
                        isFun ? 'bg-violet-600' : 'bg-[#0B7A4B]'
                      }`}
                    >
                      {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
                    </span>

                    <div className="absolute bottom-2 left-2 w-11 h-11 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                      {partnerLogo ? (
                        <img
                          src={partnerLogo}
                          alt={partnerName}
                          className="w-full h-full object-contain rounded"
                        />
                      ) : (
                        <span
                          className={`text-[7.5px] leading-[1.05] font-black text-center line-clamp-2 ${getPartnerMonogramColors(
                            offer.category?.slug
                          )}`}
                        >
                          {shortPartner}
                        </span>
                      )}
                    </div>
                  </Link>

                  {/* Center Title + Single-Line Metadata Row */}
                  <Link to={`/offers/${offer.slug}`} className="flex-1 min-w-0 px-5 py-3 space-y-1.5">
                    <h3 className="font-extrabold text-[19px] text-slate-900 leading-tight truncate">
                      {offer.title}
                    </h3>
                    <div className="flex items-center gap-4 text-[13px] text-slate-700 min-w-0 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 min-w-0 max-w-[270px]">
                        <MapPin className={`w-4 h-4 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`} />
                        <span className="truncate">{locationLabel}</span>
                      </span>
                      <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                        <Calendar className={`w-4 h-4 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`} />
                        <span>s.d. {formatDateId(offer.ends_at)}</span>
                      </span>
                      <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                        <Ticket className={`w-4 h-4 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`} />
                        <span>
                          Sisa Kuota:{' '}
                          <strong className={`font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
                            {offer.quota_remaining} {unit}
                          </strong>
                        </span>
                      </span>
                    </div>
                  </Link>

                  {/* Right Actions: Red Heart + Lihat Detail Pill */}
                  <div className="flex items-center gap-3.5 pr-5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(offer.id)}
                      aria-label={`Hapus ${offer.title} dari favorit`}
                      className="w-10 h-10 rounded-full hover:bg-rose-50 flex items-center justify-center cursor-pointer transition"
                    >
                      <Heart className="w-6 h-6 fill-rose-500 text-rose-500 gratoz-heart-pop" />
                    </button>

                    <Link
                      to={`/offers/${offer.slug}`}
                      className="gratoz-press px-4 py-2.5 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/55 text-[#044B2F] text-[13.5px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap"
                    >
                      <Ticket className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span>Lihat Detail</span>
                      <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0 -mr-0.5" />
                    </Link>
                  </div>
                  </article>
                </SwipeToDismissRow>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-2.5 grid-cols-1">
            {filteredFavorites.map((offer) => {
              const isFun = offer.category?.slug?.toLowerCase() === 'fun';
              const partnerName = offer.partner?.name || 'Mitra GRATOZ';
              const partnerLogo = offer.partner?.logo_url;
              const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
              const branch = offer.primary_branch || offer.branches?.[0];
              const locationLabel = branch
                ? `${partnerName} – ${branch.district || branch.city}`
                : partnerName;
              const unit = getQuotaUnit(offer);

              return (
                <SwipeToDismissRow
                  key={offer.id}
                  dismissLabel="Hapus Favorit"
                  onDismiss={() => handleToggleFavorite(offer.id)}
                >
                  <article
                    className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_14px_-10px_rgba(15,23,42,0.18)] hover:shadow-md transition p-2.5 flex items-center gap-2.5 sm:gap-3"
                  >
                  {/* Thumbnail + Category Badge + Partner Emblem */}
                  <Link
                    to={`/offers/${offer.slug}`}
                    className="relative w-[112px] sm:w-[128px] h-[84px] sm:h-[92px] rounded-xl overflow-hidden bg-slate-100 shrink-0 block group"
                  >
                    <img
                      src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
                      alt={offer.title}
                      onError={(e) => {
                        e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <span
                      className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[8.5px] font-extrabold tracking-wide uppercase text-white shadow-xs ${
                        isFun ? 'bg-violet-600' : 'bg-[#0B7A4B]'
                      }`}
                    >
                      {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
                    </span>

                    <div className="absolute bottom-1.5 left-1.5 w-9 h-9 rounded-lg bg-white shadow-md border border-slate-100 flex items-center justify-center p-0.5 overflow-hidden">
                      {partnerLogo ? (
                        <img
                          src={partnerLogo}
                          alt={partnerName}
                          className="w-full h-full object-contain rounded"
                        />
                      ) : (
                        <span
                          className={`text-[7px] leading-[1.05] font-black text-center line-clamp-2 ${getPartnerMonogramColors(
                            offer.category?.slug
                          )}`}
                        >
                          {shortPartner}
                        </span>
                      )}
                    </div>
                  </Link>

                  {/* Offer Info */}
                  <Link to={`/offers/${offer.slug}`} className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-extrabold text-[13px] sm:text-[14px] text-slate-900 leading-snug line-clamp-1">
                      {offer.title}
                    </h3>
                    <p className="flex items-center gap-1 text-[10px] text-slate-600 min-w-0">
                      <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{locationLabel}</span>
                    </p>
                    <p className="flex items-center gap-1 text-[10px] text-slate-600">
                      <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">s.d. {formatDateId(offer.ends_at)}</span>
                    </p>
                    <p className="flex items-center gap-1 text-[10px] text-slate-600">
                      <Layers className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">
                        Sisa Kuota:{' '}
                        <strong className="font-extrabold text-[#0B7A4B]">
                          {offer.quota_remaining} {unit}
                        </strong>
                      </span>
                    </p>
                  </Link>

                  {/* Right Actions: Red Heart + Lihat Detail Pill */}
                  <div className="flex flex-col items-end justify-between self-stretch shrink-0 py-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(offer.id)}
                      aria-label={`Hapus ${offer.title} dari favorit`}
                      className="w-7 h-7 rounded-full hover:bg-rose-50 flex items-center justify-center cursor-pointer transition"
                    >
                      <Heart className="w-4 h-4 fill-rose-500 text-rose-500 gratoz-heart-pop" />
                    </button>

                    <Link
                      to={`/offers/${offer.slug}`}
                      className="gratoz-press px-2.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/50 text-[#044B2F] inline-flex items-center gap-1 shadow-2xs transition"
                    >
                      <Ticket className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                      <span className="text-[9.5px] font-extrabold leading-[1.1] text-left">
                        Lihat
                        <br />
                        Detail
                      </span>
                      <ChevronRight className="w-3 h-3 text-[#044B2F] shrink-0 -mr-0.5" />
                    </Link>
                  </div>
                  </article>
                </SwipeToDismissRow>
              );
            })}
          </div>
        )}

        {/* Bottom Cream Quota Notice */}
        {!loading && (
          <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-2.5 flex items-start gap-2.5 mt-auto">
            <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
            <p className="text-[10.5px] sm:text-xs text-slate-800 leading-snug">
              <strong className="font-extrabold text-slate-900">Catatan:</strong> Penawaran favorit
              tidak otomatis menjamin ketersediaan kuota. Pastikan kuota masih tersedia saat Anda
              melakukan klaim voucher.
            </p>
          </div>
        )}
      </div>
    </PullToRefresh>
  );
}
