import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { BlueprintCategoryIcon } from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { useAuth } from '../context/AuthContext';
import type { Category } from '../types/gratoz';

const CATEGORY_ORDER = ['food', 'fun', 'care', 'daily', 'services', 'travel', 'learn-events'];

const CATEGORY_SUBTITLE: Record<string, string> = {
  food: 'Makanan dan Minuman',
  fun: 'Hiburan dan Rekreasi',
  care: 'Perawatan dan Kebugaran',
  daily: 'Kebutuhan Sehari-hari',
  services: 'Jasa dan Layanan',
  travel: 'Wisata, Perjalanan, Haji dan Umroh',
  'learn-events': 'Pendidikan, Pelatihan dan Kegiatan',
};

function CategoriesHeroBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden text-white flex items-center justify-between shadow-md ${
        compact
          ? 'rounded-3xl px-4 py-4 min-h-[132px]'
          : 'rounded-[24px] px-10 py-8 min-h-[214px]'
      }`}
      style={{
        background:
          'linear-gradient(115deg, #025233 0%, #056E44 48%, #035436 74%, #02462C 100%)',
      }}
    >
      {/* Subtle radial glow behind right illustration */}
      <div
        className="absolute right-0 bottom-0 w-[62%] h-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 74% 88%, rgba(25, 183, 104, 0.28) 0%, rgba(2, 82, 51, 0) 68%)',
        }}
        aria-hidden="true"
      />

      {/* Sweeping golden-yellow S-curve waves from bottom-center-right to top-right */}
      <svg
        viewBox="0 0 960 220"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M445 220C535 212 615 162 710 132C785 108 860 72 960 8V220H445Z"
          fill="#F5B700"
        />
        <path
          d="M525 220C605 210 688 168 776 138C842 115 898 84 960 36V220H525Z"
          fill="#FFD23F"
          fillOpacity="0.92"
        />
      </svg>

      {/* Left copy */}
      <div
        className={`relative z-10 ${
          compact ? 'w-[58%] space-y-1.5' : 'max-w-[540px] space-y-2.5'
        }`}
      >
        <h2
          className={`font-extrabold tracking-tight ${
            compact
              ? 'text-[17px] leading-[1.15]'
              : 'text-[40px] leading-[1.08]'
          }`}
        >
          7 Kategori Manfaat
          <br />
          <span className="text-[#FFD23F]">Gratis di GRATOZ</span>
        </h2>
        <p
          className={`text-emerald-50/95 leading-snug ${
            compact ? 'text-[10px]' : 'text-[15.5px] max-w-[440px]'
          }`}
        >
          Nikmati berbagai manfaat gratis dari mitra terpercaya, sesuai kebutuhan Anda.
        </p>
      </div>

      {/* Right flat-vector illustration matching desktop reference artwork */}
      <div
        className={`relative z-10 shrink-0 flex items-end justify-end ${
          compact ? 'w-[42%]' : 'w-[360px] self-end -mb-8 -mr-2'
        }`}
      >
        <svg
          viewBox="0 0 320 198"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={compact ? 'w-[142px] h-[104px]' : 'w-[344px] h-[202px]'}
          aria-hidden="true"
        >
          <defs>
            <filter id="catHeroDrop" x="-15%" y="-15%" width="135%" height="135%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#022C1B" floodOpacity="0.26" />
            </filter>
            <linearGradient id="catAwningGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16A34A" />
              <stop offset="100%" stopColor="#0B7A4B" />
            </linearGradient>
            <linearGradient id="catTicketGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE169" />
              <stop offset="100%" stopColor="#F5B700" />
            </linearGradient>
            <linearGradient id="catBowlGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#109E61" />
              <stop offset="100%" stopColor="#044B2F" />
            </linearGradient>
          </defs>

          {/* 3 golden burst rays upper-left of awning */}
          <path d="M52 38L66 56" stroke="#FFD23F" strokeWidth="6" strokeLinecap="round" />
          <path d="M36 62L55 70" stroke="#FFD23F" strokeWidth="6" strokeLinecap="round" />
          <path d="M74 26L78 46" stroke="#FFD23F" strokeWidth="5.5" strokeLinecap="round" />

          {/* Paper / passenger white airplane top-right */}
          <g transform="translate(232, 34) rotate(8)" filter="url(#catHeroDrop)">
            <path
              d="M52 6C53.6 7.6 52.2 12 48.6 15.6L40.4 23.8L46.4 47.4L42 51.8L32.6 33.8L24.4 42L25.8 49.2L22.6 52.4L18.2 44.6L10.4 40.2L13.6 37L20.8 38.4L29 30.2L11 20.8L15.4 16.4L39 22.4L47.2 14.2C50.8 10.6 51 4.4 52 6Z"
              fill="#FFFFFF"
              fillOpacity="0.98"
            />
          </g>

          {/* Yellow shopping bag tucked behind-left of smartphone */}
          <g transform="translate(66, 86) rotate(-10)" filter="url(#catHeroDrop)">
            <path
              d="M14 14C14 5.5 19.5 1 25.5 1C31.5 1 37 5.5 37 14"
              stroke="#B45309"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="4" y="13" width="43" height="44" rx="7" fill="#F59E0B" />
            <path d="M4 20C4 16.1 7.1 13 11 13H40C43.9 13 47 16.1 47 20V24H4V20Z" fill="#FBBF24" />
            <circle cx="15" cy="21" r="2.2" fill="#B45309" fillOpacity="0.45" />
            <circle cx="36" cy="21" r="2.2" fill="#B45309" fillOpacity="0.45" />
          </g>

          {/* Center tilted storefront smartphone with yellow/white scalloped awning */}
          <g transform="translate(110, 14) rotate(5)" filter="url(#catHeroDrop)">
            {/* Phone dark forest body */}
            <rect
              x="8"
              y="26"
              width="102"
              height="156"
              rx="18"
              fill="#073D28"
              stroke="#FFFFFF"
              strokeOpacity="0.45"
              strokeWidth="2.5"
            />
            {/* Crisp white screen */}
            <rect x="15" y="34" width="88" height="140" rx="13" fill="#FFFFFF" />

            {/* Striped golden-yellow & white awning roof matching reference image */}
            <path
              d="M10 10H108L118 42H0L10 10Z"
              fill="#FFFFFF"
              stroke="#044B2F"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M10 10H30L21 42H0L10 10Z" fill="#FFD23F" />
            <path d="M30 10H50L45 42H21L30 10Z" fill="#FFFFFF" />
            <path d="M50 10H68L73 42H45L50 10Z" fill="#F5B700" />
            <path d="M68 10H88L97 42H73L68 10Z" fill="#FFFFFF" />
            <path d="M88 10H108L118 42H97L88 10Z" fill="#FFD23F" />

            {/* Scalloped awning bottom flaps */}
            <path d="M0 42H21V46.5C21 51.6 16.3 55 10.5 55C4.7 55 0 51.6 0 46.5V42Z" fill="#F5B700" />
            <path d="M21 42H45V46.5C45 51.6 39.6 55 33 55C26.4 55 21 51.6 21 46.5V42Z" fill="#F1F5F9" />
            <path d="M45 42H73V46.5C73 51.6 66.7 55 59 55C51.3 55 45 51.6 45 46.5V42Z" fill="#F5B700" />
            <path d="M73 42H97V46.5C97 51.6 91.6 55 85 55C78.4 55 73 51.6 73 46.5V42Z" fill="#F1F5F9" />
            <path d="M97 42H118V46.5C118 51.6 113.3 55 107.5 55C101.7 55 97 51.6 97 46.5V42Z" fill="#F5B700" />

            {/* Bold emerald GRATOZ G logo inside phone screen */}
            <g transform="translate(27, 72)">
              <path
                d="M50.5 18.2C45.9 12 38.8 8 30.8 8C17.2 8 6.4 18.9 6.4 32.5C6.4 46.1 17.2 57 30.8 57C37.2 57 43 54.5 47.4 50.5L39.2 41.7C36.8 43.6 34 44.7 30.8 44.7C24.2 44.7 18.7 39.2 18.7 32.5C18.7 25.8 24.2 20.3 30.8 20.3C34.9 20.3 38.4 22.3 40.6 25.2L50.5 18.2Z"
                fill="#0B7A4B"
              />
              <path
                d="M32 29H56C56.5 30.8 56.8 32.6 56.8 34.6C56.8 45 50.6 53.8 41.7 57L37.2 46.2C41 44.6 43.9 41.5 44.8 37.4H32V29Z"
                fill="url(#catAwningGreen)"
              />
            </g>

            {/* Minimal UI placeholder bars inside phone */}
            <rect x="33" y="141" width="52" height="6.5" rx="3.25" fill="#CBD5E1" />
            <rect x="41" y="152" width="36" height="5.5" rx="2.75" fill="#86EFAC" />
            <rect x="29" y="162" width="60" height="4.5" rx="2.25" fill="#E2E8F0" />
          </g>

          {/* Foreground emerald ramen bowl with boiled egg & chopsticks */}
          <g transform="translate(22, 110)" filter="url(#catHeroDrop)">
            {/* Chopsticks */}
            <path d="M58 34L83 4" stroke="#D97706" strokeWidth="5.2" strokeLinecap="round" />
            <path d="M64 36L90 12" stroke="#FBBF24" strokeWidth="4.6" strokeLinecap="round" />
            {/* Creamy noodles mound */}
            <path d="M18 36C18 22 31 15 48 15C65 15 78 22 78 36H18Z" fill="#FEF08A" />
            <path d="M24 31C31 23 39 22 48 28C55 22 63 23 71 31" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M30 34C37 29 45 29 53 34" stroke="#EAB308" strokeWidth="2.4" strokeLinecap="round" />
            {/* Half boiled egg */}
            <ellipse cx="35" cy="28" rx="9.5" ry="6.8" transform="rotate(-12 35 28)" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
            <circle cx="36" cy="28.2" r="4.3" fill="#FACC15" />
            {/* Green scallion & orange topping */}
            <circle cx="56" cy="24.5" r="3" fill="#16A34A" />
            <circle cx="65" cy="29" r="2.6" fill="#22C55E" />
            <circle cx="48" cy="21" r="2.4" fill="#EA580C" />
            {/* Glossy emerald bowl */}
            <path d="M10 35H86C84 59 69 73 48 73C27 73 12 59 10 35Z" fill="url(#catBowlGrad)" />
            <path d="M10 35H86V40.5H10V35Z" fill="#044B2F" />
            <path d="M32 71.5H64C62.5 76.2 56.5 78 48 78C39.5 78 33.5 76.2 32 71.5Z" fill="#033B25" />
            <path d="M21 47C23 56.5 29.5 62.5 38 64.5" stroke="#34D399" strokeWidth="3.6" strokeLinecap="round" opacity="0.72" />
          </g>

          {/* Golden star ticket overlapping phone bottom-right */}
          <g transform="translate(184, 126) rotate(-7)" filter="url(#catHeroDrop)">
            <rect
              x="0"
              y="0"
              width="98"
              height="60"
              rx="10"
              fill="url(#catTicketGold)"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <rect
              x="7"
              y="7"
              width="84"
              height="46"
              rx="6"
              stroke="#FFFFFF"
              strokeOpacity="0.6"
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />
            <circle cx="0" cy="30" r="8.5" fill="#F5B700" />
            <circle cx="98" cy="30" r="8.5" fill="#F5B700" />
            <path
              d="M49 14L53.8 23.8L64.6 25.3L56.8 32.9L58.6 43.7L49 38.6L39.4 43.7L41.2 32.9L33.4 25.3L44.2 23.8L49 14Z"
              fill="#FFFFFF"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}

function CalendarComingSoonEmblem({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="10" width="36" height="32" rx="6" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2.8" />
      <path d="M14 6V13.5M34 6V13.5" stroke="#0B7A4B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M6.5 19H41.5" stroke="#0B7A4B" strokeWidth="2.6" />
      <rect x="13" y="24.5" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" />
      <rect x="21.6" y="24.5" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" />
      <rect x="30.2" y="24.5" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" />
      <rect x="13" y="32" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" />
      <rect x="21.6" y="32" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" />
      <rect x="30.2" y="32" width="4.8" height="4.8" rx="1.2" fill="#0B7A4B" fillOpacity="0.35" />
    </svg>
  );
}

export function CategoriesPage() {
  const { isMobileView } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedComingSoon, setSelectedComingSoon] = useState<Category | null>(null);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories').then((res) => {
      const sorted = [...res.categories].sort((a, b) => {
        const aActive = a.status === 'active' ? 0 : 1;
        const bActive = b.status === 'active' ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        const ia = CATEGORY_ORDER.indexOf(a.slug);
        const ib = CATEGORY_ORDER.indexOf(b.slug);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      setCategories(sorted);
    });
  }, []);

  const renderCategoryRow = (cat: Category, desktop = false) => {
    const isActive = cat.status === 'active';
    const subtitle = CATEGORY_SUBTITLE[cat.slug] || cat.tagline;

    const rowContent = (
      <>
        <div className={`flex items-center min-w-0 ${desktop ? 'gap-5' : 'gap-3.5'}`}>
          <div
            className={`flex items-center justify-center shrink-0 ${
              desktop ? 'w-14 h-14' : 'w-11 h-11'
            }`}
          >
            <BlueprintCategoryIcon slug={cat.slug} size={desktop ? 48 : 40} />
          </div>
          <div className="min-w-0">
            <h2
              className={`font-extrabold text-slate-900 leading-tight uppercase tracking-tight ${
                desktop ? 'text-[17px]' : 'text-[15px]'
              }`}
            >
              {cat.name}
            </h2>
            <p className={`text-slate-600 mt-0.5 truncate ${desktop ? 'text-[13px]' : 'text-[11px]'}`}>
              {subtitle}
            </p>
          </div>
        </div>

        <div className={`flex items-center shrink-0 ${desktop ? 'gap-3' : 'gap-2'}`}>
          <span
            className={`rounded-full font-bold whitespace-nowrap ${
              desktop ? 'px-4 py-1 text-[12px]' : 'px-3 py-1 text-[10.5px]'
            } ${
              isActive
                ? 'bg-[#10B954] text-white shadow-2xs'
                : 'bg-[#E5E9EE] text-slate-800'
            }`}
          >
            {isActive ? 'Aktif' : 'Segera Hadir'}
          </span>
          <ChevronRight
            className={`${desktop ? 'w-5 h-5 stroke-[2.4]' : 'w-4 h-4'} text-slate-800`}
          />
        </div>
      </>
    );

    if (isActive) {
      return (
        <Link
          key={cat.id}
          to={`/category/${cat.slug}`}
          className={`gratoz-press rounded-2xl bg-gradient-to-r from-[#FCFEFD] to-[#F3FBF6] border-[1.5px] border-[#0B7A4B]/70 shadow-[0_3px_12px_-4px_rgba(6,95,59,0.12)] hover:shadow-md transition flex items-center justify-between gap-2.5 ${
            desktop ? 'px-6 py-4' : 'px-3.5 py-3'
          }`}
        >
          {rowContent}
        </Link>
      );
    }

    return (
      <button
        key={cat.id}
        type="button"
        onClick={() => setSelectedComingSoon(cat)}
        className={`gratoz-press w-full rounded-2xl bg-white hover:bg-slate-50/90 border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.08)] transition flex items-center justify-between gap-2.5 text-left cursor-pointer ${
          desktop ? 'px-6 py-4' : 'px-3.5 py-3'
        }`}
      >
        {rowContent}
      </button>
    );
  };

  if (isMobileView) {
    return (
      <div className="flex-1 bg-[#F7F9F8]">
        {/* Custom clean mobile header replacing global GRATOZ header (matches Image 1) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 h-13 flex items-center gap-2.5">
          <Link
            to="/"
            aria-label="Kembali ke Beranda"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </Link>
          <h1 className="text-[17px] font-extrabold text-[#044B2F] tracking-tight">
            Jelajahi Kategori
          </h1>
        </header>

        <div className="px-3.5 py-3.5 space-y-3">
          <CategoriesHeroBanner compact />

          <div className="space-y-2">
            {categories.length === 0
              ? [1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-[66px] rounded-2xl bg-white border border-slate-100 animate-pulse"
                  />
                ))
              : categories.map((cat) => renderCategoryRow(cat, false))}
          </div>

          {/* Bottom cream notice card matching Image 1 */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FFF9E6] via-[#FFF6D6] to-[#FFF1C4] border border-[#F5E3AC]/90 px-4 py-3.5 flex items-center gap-3.5">
            {/* Three small golden rays at top-right */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="absolute top-2 right-2.5 text-[#F5B700] pointer-events-none"
              aria-hidden="true"
            >
              <path d="M12 4V9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M6 12H10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M18 6L15 9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>

            <CalendarComingSoonEmblem className="w-11 h-11 shrink-0" />
            <div className="w-px h-10 bg-[#E5D39E] shrink-0" />
            <div className="min-w-0 pr-4">
              <h3 className="text-[13px] font-extrabold text-[#065F3B] leading-tight">
                Kategori Lainnya Segera Hadir
              </h3>
              <p className="text-[10.5px] text-slate-600 leading-snug mt-0.5">
                Kami terus menyiapkan lebih banyak manfaat gratis dari berbagai mitra pilihan.
              </p>
            </div>
          </div>
        </div>

        <ComingSoonModal
          category={selectedComingSoon}
          onClose={() => setSelectedComingSoon(null)}
        />
      </div>
    );
  }

  // Desktop Web View — faithfully aligned with Desktop Reference Mockup
  // (FUN dynamically follows real DB status — stays 'Aktif' when enabled in DB)
  return (
    <div className="max-w-6xl mx-auto w-full px-6 py-5 space-y-5">
      {/* Page Title with emerald vertical accent bar */}
      <div className="flex items-center gap-3">
        <span className="w-1.5 h-7 rounded-full bg-[#0B7A4B] shrink-0" aria-hidden="true" />
        <h1 className="text-[26px] font-extrabold text-[#034A2D] tracking-tight leading-none">
          Jelajahi Kategori
        </h1>
      </div>

      <CategoriesHeroBanner />

      {/* 2-Column 7-Category Grid (4 rows: FOOD|FUN, CARE|DAILY, SERVICES|TRAVEL, LEARN & EVENTS) */}
      <div className="gratoz-page-enter grid grid-cols-2 gap-4">
        {categories.length === 0
          ? [1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="h-[88px] rounded-2xl bg-white border border-slate-100 animate-pulse"
              />
            ))
          : categories.map((cat) => renderCategoryRow(cat, true))}
      </div>

      {/* Bottom warm cream callout banner with golden spark rays */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FFF8E1] via-[#FFF6D6] to-[#FFF9E6] border border-[#F3E4B5]/70 px-8 py-4.5 flex items-center gap-5">
        <CalendarComingSoonEmblem className="w-12 h-12 shrink-0" />
        <div className="w-px h-11 bg-[#D6D0BC] shrink-0" />
        <div className="min-w-0">
          <h3 className="text-[18.5px] font-extrabold text-[#0A251B] leading-tight">
            Kategori Lainnya Segera Hadir
          </h3>
          <p className="text-[13px] text-slate-700 mt-0.5">
            Kami terus menyiapkan lebih banyak manfaat gratis dari berbagai mitra pilihan.
          </p>
        </div>

        {/* 3 bold golden-yellow spark rays positioned right-of-center like mockup */}
        <svg
          width="48"
          height="42"
          viewBox="0 0 48 42"
          fill="none"
          className="ml-auto mr-[18%] shrink-0 text-[#F5B700] pointer-events-none"
          aria-hidden="true"
        >
          <path d="M12 6L18 19" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M29 11L23 23" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M40 25L27 29" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" />
        </svg>
      </div>

      <ComingSoonModal
        category={selectedComingSoon}
        onClose={() => setSelectedComingSoon(null)}
      />
    </div>
  );
}
