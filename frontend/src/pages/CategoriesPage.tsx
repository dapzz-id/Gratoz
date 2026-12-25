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
      className={`relative overflow-hidden rounded-3xl text-white flex items-center justify-between shadow-md ${
        compact ? 'px-4 py-4 min-h-[132px]' : 'px-7 py-6 min-h-[160px]'
      }`}
      style={{ background: 'linear-gradient(125deg, #02492E 0%, #066B44 55%, #0B7A4B 100%)' }}
    >
      {/* Golden-yellow swoosh accent */}
      <svg
        viewBox="0 0 380 140"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M150 140C215 128 275 102 332 60C350 46 366 34 380 22V140H150Z"
          fill="#F5B700"
        />
        <path
          d="M210 140C268 128 324 104 380 68V140H210Z"
          fill="#FFD23F"
          fillOpacity="0.82"
        />
      </svg>

      {/* Left copy */}
      <div className={`relative z-10 ${compact ? 'w-[58%] space-y-1.5' : 'max-w-md space-y-2'}`}>
        <h2
          className={`font-extrabold leading-[1.15] tracking-tight ${
            compact ? 'text-[17px]' : 'text-2xl'
          }`}
        >
          7 Kategori Manfaat
          <br />
          <span className="text-[#FFD23F]">Gratis di GRATOZ</span>
        </h2>
        <p className={`text-emerald-50/95 leading-snug ${compact ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>
          Nikmati berbagai manfaat gratis dari mitra terpercaya, sesuai kebutuhan Anda.
        </p>
      </div>

      {/* Right vector illustration: awning storefront phone + G logo + bowl + ticket + plane */}
      <div className={`relative z-10 shrink-0 flex items-center justify-end ${compact ? 'w-[42%]' : 'w-52'}`}>
        <svg
          viewBox="0 0 160 116"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={compact ? 'w-[142px] h-[104px]' : 'w-48 h-32'}
          aria-hidden="true"
        >
          {/* Burst lines top-left */}
          <path d="M22 24L29 31" stroke="#FFD23F" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 35L25 38" stroke="#FFD23F" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 16L35 25" stroke="#FFD23F" strokeWidth="2.8" strokeLinecap="round" />

          {/* Small shopping bag behind phone */}
          <g transform="translate(30, 50) rotate(-8)">
            <path d="M8 8C8 3.5 11 1 14 1C17 1 20 3.5 20 8" stroke="#D97706" strokeWidth="2.2" />
            <rect x="2" y="7" width="24" height="24" rx="4" fill="#F59E0B" />
            <rect x="2" y="7" width="24" height="6" rx="2" fill="#FBBF24" />
          </g>

          {/* White plane top-right */}
          <g transform="translate(122, 22) rotate(6)">
            <path
              d="M27.5 3.2C28.3 4 27.6 6.2 25.8 8L21.5 12.2L24.5 24.4L22.2 26.8L17.4 17.4L13.1 21.7L13.8 25.4L12.1 27.1L9.8 23.1L5.8 20.8L7.5 19.1L11.2 19.8L15.5 15.5L6.1 10.7L8.5 8.4L20.7 11.4L24.9 7.1C26.7 5.3 26.8 2.5 27.5 3.2Z"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
          </g>

          {/* Center tilted phone with storefront awning */}
          <g transform="translate(56, 10) rotate(4)">
            {/* Phone frame */}
            <rect
              x="4"
              y="14"
              width="58"
              height="88"
              rx="11"
              fill="#0F2920"
              stroke="#FFFFFF"
              strokeOpacity="0.4"
              strokeWidth="1.5"
            />
            <rect x="8.5" y="19" width="49" height="78" rx="8" fill="#FFFFFF" />

            {/* Striped Awning on top of phone */}
            <path d="M5 6H61L66 22H0L5 6Z" fill="#FFFFFF" stroke="#065F3B" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M5 6H16L12 22H0L5 6Z" fill="#F5B700" />
            <path d="M16 6H27L25 22H12L16 6Z" fill="#0B7A4B" />
            <path d="M27 6H39L41 22H25L27 6Z" fill="#FFFFFF" />
            <path d="M39 6H50L54 22H41L39 6Z" fill="#F5B700" />
            <path d="M50 6H61L66 22H54L50 6Z" fill="#0B7A4B" />
            <path d="M0 22H12V24.5C12 27.2 9.3 28.8 6 28.8C2.7 28.8 0 27.2 0 24.5V22Z" fill="#F5B700" />
            <path d="M12 22H25V24.5C25 27.2 22.1 28.8 18.5 28.8C14.9 28.8 12 27.2 12 24.5V22Z" fill="#0B7A4B" />
            <path d="M25 22H41V24.5C41 27.2 37.4 28.8 33 28.8C28.6 28.8 25 27.2 25 24.5V22Z" fill="#FFFFFF" />
            <path d="M41 22H54V24.5C54 27.2 51.1 28.8 47.5 28.8C43.9 28.8 41 27.2 41 24.5V22Z" fill="#F5B700" />
            <path d="M54 22H66V24.5C66 27.2 63.3 28.8 60 28.8C56.7 28.8 54 27.2 54 24.5V22Z" fill="#0B7A4B" />

            {/* GRATOZ G logo inside phone screen */}
            <g transform="translate(15, 39)">
              <path
                d="M28.6 10.3C26 6.8 22 4.5 17.5 4.5C9.8 4.5 3.6 10.7 3.6 18.4C3.6 26.1 9.8 32.3 17.5 32.3C21.1 32.3 24.4 30.9 26.9 28.6L22.2 23.6C20.9 24.7 19.3 25.3 17.5 25.3C13.7 25.3 10.6 22.2 10.6 18.4C10.6 14.6 13.7 11.5 17.5 11.5C19.8 11.5 21.8 12.6 23 14.3L28.6 10.3Z"
                fill="#0B7A4B"
              />
              <path
                d="M18.2 16.4H31.8C32.1 17.4 32.3 18.5 32.3 19.6C32.3 25.5 28.8 30.5 23.7 32.3L21.1 26.2C23.3 25.3 24.9 23.5 25.4 21.2H18.2V16.4Z"
                fill="#F5B700"
              />
            </g>
            {/* Accent lines inside screen */}
            <rect x="19" y="79" width="28" height="3.5" rx="1.75" fill="#E2E8F0" />
            <rect x="23" y="85" width="20" height="3" rx="1.5" fill="#D1FAE5" />
          </g>

          {/* Small food bowl bottom-left */}
          <g transform="translate(8, 66)">
            <path d="M12 20C12 13 18 10 25 10C32 10 38 13 38 20H12Z" fill="#FDE047" />
            <path d="M31 19L41 6" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M6 20H44C43 32 35.5 39 25 39C14.5 39 7 32 6 20Z" fill="#0B7A4B" stroke="#044B2F" strokeWidth="1.2" />
            <path d="M6 20H44V22.5H6V20Z" fill="#065F3B" />
            <circle cx="20" cy="15" r="2.2" fill="#FFFFFF" />
            <circle cx="27" cy="14" r="1.6" fill="#16A34A" />
          </g>

          {/* Golden star ticket bottom-right */}
          <g transform="translate(96, 76) rotate(-6)">
            <rect x="0" y="0" width="46" height="28" rx="5" fill="#FFD23F" stroke="#F59E0B" strokeWidth="1.4" />
            <circle cx="0" cy="14" r="4.5" fill="#F5B700" />
            <circle cx="46" cy="14" r="4.5" fill="#F5B700" />
            <path
              d="M23 7L25.2 11.6L30.2 12.2L26.5 15.6L27.5 20.6L23 18.1L18.5 20.6L19.5 15.6L15.8 12.2L20.8 11.6L23 7Z"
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
      <rect x="6" y="10" width="36" height="32" rx="6" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2.4" />
      <path d="M6 16C6 12.7 8.7 10 12 10H36C39.3 10 42 12.7 42 16V19.5H6V16Z" fill="#0B7A4B" />
      <rect x="14" y="6" width="4" height="8" rx="2" fill="#F5B700" stroke="#065F3B" strokeWidth="1.4" />
      <rect x="30" y="6" width="4" height="8" rx="2" fill="#F5B700" stroke="#065F3B" strokeWidth="1.4" />
      <rect x="12.5" y="25" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <rect x="21.5" y="25" width="5" height="4.5" rx="1.2" fill="#F5B700" />
      <rect x="30.5" y="25" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <rect x="12.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.4" />
      <rect x="21.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <rect x="30.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.4" />
    </svg>
  );
}

export function CategoriesPage() {
  const { isMobileView } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'coming_soon'>('all');
  const [selectedComingSoon, setSelectedComingSoon] = useState<Category | null>(null);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories').then((res) => {
      const sorted = [...res.categories].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.slug);
        const ib = CATEGORY_ORDER.indexOf(b.slug);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      setCategories(sorted);
    });
  }, []);

  const renderCategoryRow = (cat: Category) => {
    const isActive = cat.status === 'active';
    const subtitle = CATEGORY_SUBTITLE[cat.slug] || cat.tagline;

    const rowContent = (
      <>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 flex items-center justify-center shrink-0">
            <BlueprintCategoryIcon slug={cat.slug} size={40} />
          </div>
          <div className="min-w-0">
            <h2 className="font-extrabold text-slate-900 text-[15px] leading-tight uppercase tracking-tight">
              {cat.name}
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-3 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap ${
              isActive
                ? 'bg-[#19B768] text-white shadow-2xs'
                : 'bg-[#ECEFF3] text-slate-700'
            }`}
          >
            {isActive ? 'Aktif' : 'Segera Hadir'}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-600" />
        </div>
      </>
    );

    if (isActive) {
      return (
        <Link
          key={cat.id}
          to={`/category/${cat.slug}`}
          className="gratoz-press rounded-2xl px-3.5 py-3 bg-gradient-to-r from-[#F4FCF7] to-[#EBF9F1] border-[1.5px] border-[#0B7A4B]/55 shadow-2xs hover:shadow-md transition flex items-center justify-between gap-2.5"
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
        className="gratoz-press w-full rounded-2xl px-3.5 py-3 bg-white hover:bg-slate-50 border border-slate-200/85 shadow-2xs transition flex items-center justify-between gap-2.5 text-left cursor-pointer"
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
              : categories.map(renderCategoryRow)}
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

  // Desktop Web View — aligned cleanly with the same Blueprint visual language
  const filtered = categories.filter((c) => (filter === 'all' ? true : c.status === filter));
  const activeCount = categories.filter((c) => c.status === 'active').length;
  const comingCount = categories.filter((c) => c.status === 'coming_soon').length;

  return (
    <div className="max-w-5xl mx-auto w-full px-6 py-6 space-y-5">
      <CategoriesHeroBanner />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Jelajahi Kategori</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih kategori manfaat aktif atau lihat roadmap layanan GRATOZ berikutnya.
          </p>
        </div>

        <div className="bg-white p-1 rounded-2xl border border-slate-200 inline-flex gap-1">
          {[
            { id: 'all', label: `Semua (${categories.length})` },
            { id: 'active', label: `Aktif (${activeCount})` },
            { id: 'coming_soon', label: `Segera Hadir (${comingCount})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as 'all' | 'active' | 'coming_soon')}
              className={`px-3.5 py-2 text-xs rounded-xl font-bold transition cursor-pointer ${
                filter === t.id ? 'bg-[#0B7A4B] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div key={filter} className="gratoz-page-enter grid grid-cols-2 gap-3">
        {filtered.map(renderCategoryRow)}
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FFF9E6] via-[#FFF6D6] to-[#FFF1C4] border border-[#F5E3AC]/90 px-5 py-4 flex items-center gap-4">
        <CalendarComingSoonEmblem className="w-12 h-12 shrink-0" />
        <div className="w-px h-10 bg-[#E5D39E] shrink-0" />
        <div>
          <h3 className="text-sm font-extrabold text-[#065F3B]">Kategori Lainnya Segera Hadir</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Kami terus menyiapkan lebih banyak manfaat gratis dari berbagai mitra pilihan.
          </p>
        </div>
      </div>

      <ComingSoonModal
        category={selectedComingSoon}
        onClose={() => setSelectedComingSoon(null)}
      />
    </div>
  );
}
