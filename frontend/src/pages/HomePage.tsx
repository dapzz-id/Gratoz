import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  LocateFixed,
  Lock,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import {
  CategoryIcon,
  FoodGlyph,
  FunDualTicketEmblem,
  FunTicketsGlyph,
} from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Category, Offer } from '../types/gratoz';

interface HeroBannerItem {
  id: 'food' | 'fun' | 'drink';
  badgeType?: 'fun' | 'pill';
  badgeText?: string;
  titleLines: [string, string];
  subtitle: string;
  ctaLabel: string;
  ctaTextColor: string;
  to: string;
  imageUrl: string;
  imageAlt: string;
  baseColor: string;
  gradientCss: string;
  dotColor: string;
}

const MOBILE_BANNERS: HeroBannerItem[] = [
  {
    id: 'food',
    titleLines: ['Makan Gratis', 'Nasi Ayam Geprek'],
    subtitle: 'Hanya untuk pengguna GRATOZ',
    ctaLabel: 'Lihat Penawaran',
    ctaTextColor: 'text-[#0B7A4B]',
    to: '/offers/nasi-ayam-geprek-spesial',
    imageUrl: '/images/ayam-geprek.jpg',
    imageAlt: 'Makan Gratis Nasi Ayam Geprek',
    baseColor: '#044B2F',
    gradientCss:
      'linear-gradient(90deg, #044B2F 0%, #065B39 42%, rgba(6, 91, 57, 0.85) 56%, rgba(6, 91, 57, 0.16) 84%, rgba(6, 91, 57, 0) 100%)',
    dotColor: 'bg-[#0B7A4B]',
  },
  {
    id: 'fun',
    badgeType: 'fun',
    badgeText: 'FUN',
    titleLines: ['Nonton, Nyanyi,', 'Main, Semua Gratis!'],
    subtitle: 'Nikmati berbagai penawaran hiburan seru dari mitra GRATOZ.',
    ctaLabel: 'Lihat Semua',
    ctaTextColor: 'text-[#0B7A4B]',
    to: '/category/fun',
    imageUrl: '/images/karaoke-fun.jpg',
    imageAlt: 'Hiburan GRATOZ FUN Gratis',
    baseColor: '#120642',
    gradientCss:
      'linear-gradient(90deg, #120642 0%, #1C0A5E 44%, rgba(28, 10, 94, 0.84) 58%, rgba(28, 10, 94, 0.18) 86%, rgba(28, 10, 94, 0) 100%)',
    dotColor: 'bg-[#2B127C]',
  },
  {
    id: 'drink',
    badgeType: 'pill',
    badgeText: 'MINUMAN • GRATIS',
    titleLines: ['Segarnya Es Teh', 'Manis Gratis!'],
    subtitle: 'Klaim langsung tanpa syarat pembelian menu lain.',
    ctaLabel: 'Klaim Sekarang',
    ctaTextColor: 'text-[#0A4A4F]',
    to: '/offers/es-teh-manis-segar',
    imageUrl: '/images/es-teh-manis.jpg',
    imageAlt: 'Es Teh Manis Segar Gratis',
    baseColor: '#0A3B40',
    gradientCss:
      'linear-gradient(90deg, #0A3B40 0%, #0E4D53 42%, rgba(14, 77, 83, 0.85) 56%, rgba(14, 77, 83, 0.18) 84%, rgba(14, 77, 83, 0) 100%)',
    dotColor: 'bg-[#0E4D53]',
  },
];

const DESKTOP_BANNERS: HeroBannerItem[] = [MOBILE_BANNERS[0], MOBILE_BANNERS[1]];

function getVisiblePageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function BlendedHeroBanner({
  banner,
  variant,
}: {
  banner: HeroBannerItem;
  variant: 'mobile' | 'desktop';
}) {
  const isMobile = variant === 'mobile';
  return (
    <div
      className={`relative overflow-hidden text-white flex items-center ${
        isMobile ? 'w-full shrink-0 px-5 py-5 min-h-[164px]' : 'rounded-3xl p-7 shadow-lg min-h-[214px]'
      }`}
      style={{ backgroundColor: banner.baseColor }}
    >
      {/* Full-bleed photo anchored right, blended seamlessly into gradient overlay */}
      <img
        src={banner.imageUrl}
        alt={banner.imageAlt}
        className={`absolute inset-y-0 right-0 h-full object-cover object-center ${
          isMobile ? 'w-[66%]' : 'w-[62%]'
        }`}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: banner.gradientCss }}
      />

      <div className={`relative z-10 ${isMobile ? 'max-w-[64%] space-y-2' : 'max-w-[58%] space-y-3'}`}>
        {banner.badgeType === 'fun' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-[#190854] font-black text-xs tracking-wider shadow-xs">
            <FunTicketsGlyph className="w-3.5 h-3.5" cutoutColor="#FFFFFF" />
            {banner.badgeText}
          </span>
        )}
        {banner.badgeType === 'pill' && (
          <span className="inline-block px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-xs text-[10px] font-extrabold tracking-wide text-emerald-100">
            {banner.badgeText}
          </span>
        )}

        <h2
          className={`font-extrabold leading-[1.18] tracking-tight ${
            isMobile ? 'text-[19px]' : 'text-[26px]'
          }`}
        >
          {banner.titleLines[0]}
          <br />
          {banner.titleLines[1]}
        </h2>

        <p
          className={`text-white/90 leading-snug ${
            isMobile ? 'text-[11px] max-w-[205px]' : 'text-xs sm:text-sm max-w-xs'
          }`}
        >
          {banner.subtitle}
        </p>

        <div className="pt-1">
          <Link
            to={banner.to}
            className={`gratoz-press inline-flex items-center justify-center rounded-full bg-white hover:bg-emerald-50 font-extrabold shadow-md ${
              banner.ctaTextColor
            } ${isMobile ? 'px-4 py-2 text-[11px]' : 'px-5 py-2.5 text-xs'}`}
          >
            {banner.ctaLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const {
    user,
    city,
    setCity,
    effectiveCity,
    userCoords,
    isRealtimeActive,
    locationLabel,
    enableRealtimeLocation,
    isMobileView,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFeedTab, setActiveFeedTab] = useState<'all' | 'food' | 'fun'>('all');
  const [feedPage, setFeedPage] = useState(1);
  const [comingSoonCategory, setComingSoonCategory] = useState<Category | null>(null);
  const [mobileBannerIndex, setMobileBannerIndex] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const bannerTouchStartX = useRef<number | null>(null);
  const feedSectionRef = useRef<HTMLElement>(null);
  const lastFeedFilterRef = useRef<string>('');
  const [mobileSearch, setMobileSearch] = useState('');

  useEffect(() => {
    setFeedPage(1);
  }, [effectiveCity, activeFeedTab, isRealtimeActive, isMobileView]);

  useEffect(() => {
    if (!isMobileView || bannerPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setMobileBannerIndex((prev) => (prev + 1) % MOBILE_BANNERS.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isMobileView, bannerPaused]);

  useEffect(() => {
    let active = true;
    async function load() {
      const filterKey = `${effectiveCity}:${activeFeedTab}`;
      if (lastFeedFilterRef.current !== filterKey) {
        setLoading(true);
        lastFeedFilterRef.current = filterKey;
      }
      try {
        const qs = new URLSearchParams();
        qs.set('city', effectiveCity);
        if (activeFeedTab !== 'all') qs.set('category', activeFeedTab);
        if (userCoords) {
          qs.set('lat', String(userCoords.lat));
          qs.set('lng', String(userCoords.lng));
        }
        if (isRealtimeActive) {
          qs.set('sort', 'nearest');
        }

        const [catRes, offerRes] = await Promise.all([
          apiRequest<{ categories: Category[] }>('/categories'),
          apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`),
        ]);
        if (active) {
          setCategories(catRes.categories);
          setOffers(offerRes.offers);
        }
      } catch {
        // silent
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [effectiveCity, activeFeedTab, userCoords, isRealtimeActive]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menyimpan favorit.', 'info');
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      setOffers((prev) =>
        prev.map((o) => (o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o))
      );
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  // MOBILE BERANDA LAYOUT (Matches Image 1 & 2 Screen 2!)
  const pageSize = isMobileView ? 5 : 6;
  const totalPages = Math.max(1, Math.ceil(offers.length / pageSize));
  const safePage = Math.min(feedPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedOffers = offers.slice(startIdx, startIdx + pageSize);
  const visiblePageNumbers = getVisiblePageNumbers(safePage, totalPages);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (clamped === safePage) return;
    setFeedPage(clamped);
    feedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderFeedPagination = () => {
    if (loading || offers.length === 0 || totalPages <= 1) return null;

    const rangeStart = startIdx + 1;
    const rangeEnd = Math.min(startIdx + pageSize, offers.length);

    if (isMobileView) {
      return (
        <div className="pt-1 space-y-2">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-2 shadow-xs flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Halaman sebelumnya"
              className="gratoz-press h-8 px-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {visiblePageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span key={`m-el-${idx}`} className="px-1 text-xs font-bold text-slate-400">
                    …
                  </span>
                ) : (
                  <button
                    key={`m-pg-${item}`}
                    type="button"
                    onClick={() => handlePageChange(item)}
                    className={`gratoz-press w-8 h-8 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition ${
                      item === safePage
                        ? 'bg-[#0B7A4B] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => handlePageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              className={`gratoz-press h-8 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 transition ${
                safePage >= totalPages
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'bg-[#0B7A4B] hover:bg-[#065F3B] text-white shadow-xs cursor-pointer'
              }`}
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-center text-[11px] font-medium text-slate-500">
            Menampilkan {rangeStart}–{rangeEnd} dari {offers.length} penawaran • Hal {safePage}/{totalPages}
          </p>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 shadow-xs flex items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-500">
          Menampilkan <span className="font-bold text-slate-800">{rangeStart}–{rangeEnd}</span> dari{' '}
          <span className="font-bold text-slate-800">{offers.length}</span> penawaran
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handlePageChange(safePage - 1)}
            disabled={safePage <= 1}
            className="gratoz-press h-9 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          {visiblePageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`d-el-${idx}`} className="px-1.5 text-xs font-bold text-slate-400">
                …
              </span>
            ) : (
              <button
                key={`d-pg-${item}`}
                type="button"
                onClick={() => handlePageChange(item)}
                className={`gratoz-press w-9 h-9 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  item === safePage
                    ? 'bg-[#0B7A4B] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => handlePageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            className={`gratoz-press h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition ${
              safePage >= totalPages
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#0B7A4B] hover:bg-[#065F3B] text-white shadow-xs cursor-pointer'
            }`}
          >
            <span>Selanjutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  if (isMobileView) {
    const activeCats = categories.filter((c) => c.status === 'active');
    const comingCats = categories.filter((c) => c.status === 'coming_soon');

    return (
      <div className="px-4 py-3.5 space-y-5">
        {/* Search Input matching Screen 2 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(
              mobileSearch.trim()
                ? `/category/food?q=${encodeURIComponent(mobileSearch.trim())}`
                : '/categories'
            );
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={mobileSearch}
            onChange={(e) => setMobileSearch(e.target.value)}
            placeholder="Cari penawaran, mitra, atau kategori..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
          />
        </form>

        {/* Auto-sliding 3-Banner Blended Hero Carousel */}
        <div className="space-y-2">
          <div
            className="rounded-3xl overflow-hidden shadow-md touch-pan-y select-none"
            onMouseEnter={() => setBannerPaused(true)}
            onMouseLeave={() => setBannerPaused(false)}
            onTouchStart={(e) => {
              bannerTouchStartX.current = e.touches[0]?.clientX ?? null;
              setBannerPaused(true);
            }}
            onTouchEnd={(e) => {
              const startX = bannerTouchStartX.current;
              const endX = e.changedTouches[0]?.clientX;
              if (startX !== null && endX !== undefined) {
                const diff = startX - endX;
                if (Math.abs(diff) > 36) {
                  const total = MOBILE_BANNERS.length;
                  setMobileBannerIndex((prev) =>
                    diff > 0 ? (prev + 1) % total : (prev - 1 + total) % total
                  );
                }
              }
              bannerTouchStartX.current = null;
              setBannerPaused(false);
            }}
          >
            <div
              className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${mobileBannerIndex * 100}%)` }}
            >
              {MOBILE_BANNERS.map((banner) => (
                <BlendedHeroBanner key={banner.id} banner={banner} variant="mobile" />
              ))}
            </div>
          </div>

          <div className="flex justify-center gap-1.5">
            {MOBILE_BANNERS.map((banner, idx) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Banner ${idx + 1}`}
                onClick={() => setMobileBannerIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  mobileBannerIndex === idx ? `w-5 ${banner.dotColor}` : 'w-1.5 bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Kategori Grid matching Image 1 & 2 Screen 2 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">Kategori</h2>
            <Link to="/categories" className="text-xs font-bold text-[#0B7A4B]">
              Lihat Semua
            </Link>
          </div>

          {/* Active Row: FOOD & FUN matching exact mockup cards */}
          <div className="grid grid-cols-2 gap-2.5">
            {activeCats.map((cat) => {
              const isFun = cat.slug === 'fun';
              if (isFun) {
                return (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="gratoz-press relative overflow-hidden rounded-2xl px-3.5 py-3.5 bg-gradient-to-br from-[#F8FAFC] via-white to-[#F2F4F8] border border-slate-200/80 shadow-xs hover:shadow-md flex items-center gap-3"
                  >
                    <FunDualTicketEmblem className="w-11 h-11 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-slate-900 text-sm leading-tight">
                        {cat.name}
                      </h3>
                      <span className="inline-block mt-1.5 px-3 py-0.5 rounded-full bg-[#15804D] text-white text-[10px] font-extrabold shadow-2xs">
                        Aktif
                      </span>
                    </div>
                  </Link>
                );
              }

              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="gratoz-press relative overflow-hidden rounded-2xl px-3.5 py-3.5 bg-gradient-to-br from-[#2B9A60] via-[#1B8652] to-[#116F41] text-white shadow-sm hover:shadow-md flex items-center gap-3"
                >
                  {/* Subtle organic decorative corner curve matching mockup */}
                  <span className="pointer-events-none absolute -top-2 -left-2 w-7 h-7 rounded-full border-4 border-white/20" />
                  <span className="pointer-events-none absolute bottom-2 left-2 w-1.5 h-1.5 rounded-full bg-white/40" />

                  <span className="relative z-10 w-11 h-11 rounded-full bg-white text-[#15804D] flex items-center justify-center shadow-xs shrink-0">
                    <FoodGlyph className="w-6 h-6" />
                  </span>
                  <div className="relative z-10 min-w-0">
                    <h3 className="font-extrabold text-white text-sm leading-tight">
                      {cat.name}
                    </h3>
                    <span className="inline-block mt-1.5 px-3 py-0.5 rounded-full bg-white text-[#15804D] text-[10px] font-extrabold shadow-2xs">
                      Aktif
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Coming Soon Rows: 2-col grid + full-width LEARN & EVENTS matching exact mockup */}
          <div className="grid grid-cols-2 gap-2.5">
            {comingCats.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setComingSoonCategory(cat)}
                className={`gratoz-press rounded-2xl px-3.5 py-3 bg-[#F6F8FA] hover:bg-white border border-slate-200/70 flex items-center gap-3 text-left cursor-pointer ${
                  cat.slug === 'learn-events' ? 'col-span-2' : ''
                }`}
              >
                <CategoryIcon slug={cat.slug} size={40} />
                <div className="min-w-0">
                  <h3 className="font-extrabold text-slate-800 text-xs leading-tight">{cat.name}</h3>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">Segera hadir</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Offers Feed (Row layout with Terdekat / Semua Tempat switcher + Pagination) */}
        <section ref={feedSectionRef} className="space-y-3 scroll-mt-16">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 truncate min-w-0 flex items-center gap-1.5">
                {isRealtimeActive && <span className="w-2 h-2 rounded-full bg-[#0B7A4B] shrink-0" />}
                <span className="truncate">
                  {isRealtimeActive
                    ? `Terdekat • ${locationLabel}`
                    : city === 'Semua Kota'
                    ? 'Semua Tempat'
                    : `Kota ${city}`}
                </span>
              </h2>
              <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200 shrink-0">
                {(['all', 'food', 'fun'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveFeedTab(t)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      activeFeedTab === t
                        ? t === 'fun'
                          ? 'bg-violet-600 text-white'
                          : 'bg-[#0B7A4B] text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    {t === 'all' ? 'Semua' : t.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={enableRealtimeLocation}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                  isRealtimeActive
                    ? 'bg-emerald-50 border-[#0B7A4B]/35 text-[#0B7A4B]'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-200'
                }`}
              >
                <LocateFixed className="w-3 h-3" />
                Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                  !isRealtimeActive && city === 'Semua Kota'
                    ? 'bg-emerald-50 border-[#0B7A4B]/35 text-[#0B7A4B]'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-200'
                }`}
              >
                <Compass className="w-3 h-3" />
                Semua Tempat
              </button>
              {!isRealtimeActive && city !== 'Semua Kota' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-900 text-white shrink-0">
                  <MapPin className="w-3 h-3 text-emerald-400" />
                  {city}
                </span>
              )}
            </div>
          </div>

          <div key={`${activeFeedTab}-p${safePage}`} className="gratoz-page-enter space-y-2.5">
            {loading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-white border border-slate-100 animate-pulse" />
              ))
            ) : offers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2.5">
                <p className="font-bold text-sm text-slate-900">
                  Belum ada penawaran di "{city}"
                </p>
                <p className="text-xs text-slate-500">
                  Coba pilih Terdekat atau Semua Tempat untuk melihat gerai mitra GRATOZ lainnya.
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={enableRealtimeLocation}
                    className="px-3 py-1.5 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                  >
                    Lokasi Terdekat
                  </button>
                  <button
                    type="button"
                    onClick={() => setCity('Semua Kota')}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Semua Tempat
                  </button>
                </div>
              </div>
            ) : (
              paginatedOffers.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="row"
                  onToggleFavorite={handleToggleFavorite}
                />
              ))
            )}
          </div>

          {renderFeedPagination()}
        </section>

        <ComingSoonModal
          category={comingSoonCategory}
          onClose={() => setComingSoonCategory(null)}
        />
      </div>
    );
  }

  // DESKTOP WEB LAYOUT
  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-8">
      {/* Dual Hero Banners (Desktop: 2 Banners matching Blended Style) */}
      <section className="grid grid-cols-2 gap-5">
        {DESKTOP_BANNERS.map((banner) => (
          <BlendedHeroBanner key={banner.id} banner={banner} variant="desktop" />
        ))}
      </section>

      {/* 7 Categories Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Kategori</h2>
            <p className="text-xs text-slate-500">
              Satu akun GRATOZ berlaku untuk gabungan berbagai gerai FOOD dan jasa hiburan FUN.
            </p>
          </div>
          <Link to="/categories" className="text-xs font-bold text-[#0B7A4B] hover:underline shrink-0">
            Lihat Semua →
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-3">
          {categories.map((cat) => {
            const isActive = cat.status === 'active';
            const isFun = cat.slug === 'fun';

            if (isActive) {
              if (isFun) {
                return (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="gratoz-press rounded-2xl p-4 border border-slate-200/80 bg-gradient-to-br from-[#F8FAFC] via-white to-[#F2F4F8] transition-all flex flex-col justify-between gap-3 shadow-xs hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <FunDualTicketEmblem className="w-11 h-11 shrink-0" />
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#15804D] text-white">
                        Aktif
                      </span>
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-sm">{cat.name}</h3>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {cat.active_offers_count ?? 0} penawaran
                      </p>
                    </div>
                  </Link>
                );
              }

              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="gratoz-press relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#2B9A60] via-[#1B8652] to-[#116F41] text-white transition-all flex flex-col justify-between gap-3 shadow-sm hover:shadow-md hover:-translate-y-0.5"
                >
                  <span className="pointer-events-none absolute -top-2 -left-2 w-7 h-7 rounded-full border-4 border-white/20" />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="w-10 h-10 rounded-full bg-white text-[#15804D] flex items-center justify-center shadow-xs shrink-0">
                      <FoodGlyph className="w-5 h-5" />
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-[#15804D]">
                      Aktif
                    </span>
                  </div>
                  <div className="relative z-10">
                    <h3 className="font-extrabold text-white text-sm">{cat.name}</h3>
                    <p className="text-[11px] text-emerald-100 line-clamp-1 mt-0.5">
                      {cat.active_offers_count ?? 0} penawaran
                    </p>
                  </div>
                </Link>
              );
            }

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setComingSoonCategory(cat)}
                className="gratoz-press rounded-2xl p-4 border border-slate-200/70 bg-[#F6F8FA] hover:bg-white text-left flex flex-col justify-between gap-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <CategoryIcon slug={cat.slug} size={40} />
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-xs">{cat.name}</h3>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">Segera hadir</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Offers Feed */}
      <section ref={feedSectionRef} className="space-y-4 scroll-mt-20">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              {isRealtimeActive
                ? `Penawaran Terdekat • ${locationLabel}`
                : city === 'Semua Kota'
                ? 'Semua Tempat & Kota'
                : `Penawaran Gratis & Pilihan di ${city}`}
              {isRealtimeActive && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[11px] font-bold">
                  GPS Real-Time
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500">
              {isRealtimeActive
                ? 'Diurutkan otomatis dari jarak terdekat ke lokasi GPS Anda saat ini.'
                : 'Semua penawaran berlabel GRATIS dijamin tidak mewajibkan pembelian menu lain.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={enableRealtimeLocation}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                  isRealtimeActive
                    ? 'bg-emerald-50 text-[#0B7A4B]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                  !isRealtimeActive && city === 'Semua Kota'
                    ? 'bg-emerald-50 text-[#0B7A4B]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Semua Tempat
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'food', label: 'FOOD' },
                { id: 'fun', label: 'FUN' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFeedTab(tab.id as 'all' | 'food' | 'fun')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeFeedTab === tab.id
                      ? tab.id === 'fun'
                        ? 'bg-violet-600 text-white'
                        : 'bg-[#0B7A4B] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div key={activeFeedTab} className="gratoz-page-enter grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-white border border-slate-100 animate-pulse" />
            ))}
          </div>
        ) : offers.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <p className="font-bold text-slate-800">Belum ada penawaran di kota "{city}"</p>
            <p className="text-xs text-slate-500">
              Coba pilih "Semua Tempat" atau aktifkan lokasi terdekat untuk melihat seluruh gerai mitra.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={enableRealtimeLocation}
                className="px-4 py-2 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
              >
                Lokasi Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Semua Tempat
              </button>
            </div>
          </div>
        ) : (
          <div key={`${activeFeedTab}-p${safePage}`} className="gratoz-page-enter grid grid-cols-3 gap-4">
            {paginatedOffers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout="grid"
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}

        {renderFeedPagination()}
      </section>

      {/* Desktop Highlight Sections */}
      <section className="grid grid-cols-3 gap-4 pt-2">
        <div className="col-span-2 bg-white rounded-3xl border border-slate-200/80 p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-slate-900">Cara Kerja Ekosistem GRATOZ</h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B7A4B] bg-emerald-50 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Privacy by Design
            </span>
          </div>
          <div key={activeFeedTab} className="gratoz-page-enter grid grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 space-y-1.5">
              <div className="w-8 h-8 rounded-xl bg-[#0B7A4B] text-white flex items-center justify-center font-extrabold text-sm">
                1
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Daftar Ringan Tanpa KTP</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Cukup email atau nomor HP + OTP. Satu akun berlaku untuk FOOD & FUN di seluruh mitra.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 space-y-1.5">
              <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center font-extrabold text-sm">
                2
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Klaim atau Pilih Slot</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                FOOD langsung terbit voucher. FUN mendukung reservasi jam & pencegahan bentrok jadwal.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 space-y-1.5">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center font-extrabold text-sm">
                <QrCode className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Verifikasi QR Dinamis</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Tunjukkan QR/kode ke kasir mitra. Pembelian tambahan di lokasi murni bersifat sukarela.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" />
              GRATOZ Business
            </span>
            <h3 className="text-xl font-extrabold leading-snug">
              Ubah Kapasitas Kosong & Anggaran Promosi Jadi Pelanggan Nyata
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Kelola kuota pelanggan baru/lama, verifikasi QR di cabang, dan pantau transaksi tambahan sukarela.
            </p>
            <ul className="space-y-1 text-xs text-emerald-200 pt-1">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Atur kuota baru vs lama (mis. 70/30)
              </li>
              <li className="flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5" /> Kontrol akses kasir per cabang
              </li>
            </ul>
          </div>
          <Link
            to="/business"
            className="w-full py-3 px-4 rounded-xl bg-[#0B7A4B] hover:bg-emerald-600 text-white text-xs font-extrabold text-center transition"
          >
            Masuk Portal GRATOZ Business →
          </Link>
        </div>
      </section>

      <ComingSoonModal
        category={comingSoonCategory}
        onClose={() => setComingSoonCategory(null)}
      />
    </div>
  );
}
