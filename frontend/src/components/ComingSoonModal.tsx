import { createPortal } from 'react-dom';
import { Clock, Sparkles, Store, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Category } from '../types/gratoz';
import { BlueprintCategoryIcon } from './CategoryIcon';

function GoldenPadlockArtwork() {
  return (
    <div className="relative w-[84px] h-[84px] flex items-center justify-center select-none">
      {/* Ambient pulsing glow halo */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-radial from-[#FFD23F]/55 via-[#FFD23F]/15 to-transparent scale-125"
      />

      {/* Crisp white layered medallion */}
      <div className="gratoz-lock-bob relative w-[76px] h-[76px] rounded-[24px] bg-white shadow-[0_14px_28px_-8px_rgba(4,75,47,0.42)] ring-4 ring-white/80 flex items-center justify-center">
        {/* Soft inner gold tint */}
        <div
          aria-hidden="true"
          className="absolute inset-[4px] rounded-[20px] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/70 to-[#E8F5EE]"
        />

        {/* Custom 3D metallic gold & emerald padlock SVG */}
        <svg
          width="48"
          height="48"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 drop-shadow-[0_4px_6px_rgba(180,115,0,0.28)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="lockShackleGrad" x1="18" y1="6" x2="46" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="45%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="lockBodyGrad" x1="14" y1="26" x2="50" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE169" />
              <stop offset="50%" stopColor="#F5B700" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="lockGlossGrad" x1="16" y1="28" x2="36" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lockKeyholeGrad" x1="32" y1="36" x2="32" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#044B2F" />
              <stop offset="100%" stopColor="#0B7A4B" />
            </linearGradient>
          </defs>

          {/* Shackle */}
          <path
            d="M21 29V20C21 13.9249 25.9249 9 32 9C38.0751 9 43 13.9249 43 20V29"
            stroke="url(#lockShackleGrad)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M22.5 22C23.4 16 27.2 12.2 32 12.2"
            stroke="#FFFFFF"
            strokeOpacity="0.7"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Main Lock Body */}
          <rect
            x="13"
            y="27"
            width="38"
            height="30"
            rx="10"
            fill="url(#lockBodyGrad)"
          />
          {/* Subtle darker bottom bevel */}
          <rect
            x="13"
            y="49"
            width="38"
            height="8"
            rx="4"
            fill="#B45309"
            fillOpacity="0.22"
          />
          {/* Top-left glossy highlight */}
          <path
            d="M17 37C17 32.5 20.5 29.5 25 29.5H39C31 32 23 36.5 18 45.5C17.3 43.2 17 40.3 17 37Z"
            fill="url(#lockGlossGrad)"
          />
          {/* Emerald keyhole plate */}
          <circle cx="32" cy="40" r="4.6" fill="url(#lockKeyholeGrad)" />
          <path
            d="M29.8 42.5L28.6 50.2C28.4 51.1 29.1 52 30.1 52H33.9C34.9 52 35.6 51.1 35.4 50.2L34.2 42.5H29.8Z"
            fill="url(#lockKeyholeGrad)"
          />
          {/* Tiny center glint inside keyhole */}
          <circle cx="30.6" cy="38.8" r="1.1" fill="#6EE7B7" fillOpacity="0.85" />
        </svg>
      </div>

      {/* Decorative golden sparkle dots */}
      <span
        aria-hidden="true"
        className="absolute -top-1 right-0 w-2.5 h-2.5 rounded-full bg-[#FFD23F] shadow-[0_0_8px_#FFD23F]"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-2 -left-1.5 w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_6px_#6EE7B7]"
      />
      <Sparkles
        aria-hidden="true"
        className="absolute top-2 -left-2.5 w-4 h-4 text-[#FFD23F] drop-shadow-xs"
      />
    </div>
  );
}

export function ComingSoonModal({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  const { mobilePreviewMode } = useAuth();

  if (!category || typeof document === 'undefined') return null;

  return createPortal(
    <div
      onClick={onClose}
      className={`gratoz-backdrop ${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-50 bg-slate-950/55 backdrop-blur-[3px] flex items-center justify-center p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gratoz-pop bg-white rounded-[28px] max-w-sm w-full shadow-[0_24px_56px_-16px_rgba(2,44,28,0.45)] border border-emerald-100/80 overflow-hidden relative"
      >
        {/* Emerald Wave Hero Header */}
        <div
          className="relative px-5 pt-6 pb-9 text-center overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #045A38 0%, #097A4B 52%, #13A765 100%)',
          }}
        >
          {/* Decorative background curves */}
          <svg
            viewBox="0 0 380 140"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0 96C80 72 160 124 256 88C314 66 350 72 380 86V140H0V96Z"
              fill="#FFFFFF"
              fillOpacity="0.1"
            />
            <circle cx="48" cy="28" r="46" fill="#FFD23F" fillOpacity="0.09" />
            <circle cx="332" cy="36" r="54" fill="#6EE7B7" fillOpacity="0.12" />
            {/* Smooth bottom cutout wave blending into white card body */}
            <path
              d="M0 116C95 142 285 96 380 120V140H0V116Z"
              fill="#FFFFFF"
            />
          </svg>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="gratoz-press absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex flex-col items-center gap-2.5">
            <GoldenPadlockArtwork />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD23F] text-slate-950 text-[10px] font-extrabold tracking-wide shadow-sm">
              <Clock className="w-3 h-3 stroke-[2.5]" />
              Dalam Persiapan
            </span>
          </div>
        </div>

        {/* Body Content */}
        <div className="px-5 pt-1 pb-5 text-center space-y-3.5">
          {/* Category Pill + Heading + Description */}
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100/90 border border-slate-200/80">
              <BlueprintCategoryIcon slug={category.slug} size={18} />
              <span className="text-[11px] font-bold text-slate-600">
                GRATOZ {category.name}
              </span>
            </div>
            <h3 className="text-[21px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
              Kategori Ini Segera Hadir!
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-[300px] mx-auto">
              GRATOZ sedang mempersiapkan kategori ini untuk menghadirkan lebih banyak manfaat bagi masyarakat.
            </p>
          </div>

          {/* Partner Recruitment Info Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#F0FBF5] via-[#F7FCF9] to-[#F5F1FF] border border-emerald-200/75 p-3.5 text-left space-y-1.5">
            <p className="text-[13px] font-extrabold text-[#044B2F] leading-snug">
              Punya usaha atau layanan di kategori ini?
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Daftarkan usaha Anda sebagai calon mitra dan ikut menjadi bagian dari pengembangan GRATOZ.
            </p>
          </div>

          {/* Primary Pill CTA + Disclaimer */}
          <div className="space-y-2 pt-0.5">
            <Link
              to="/business?mode=register"
              onClick={onClose}
              className="gratoz-press w-full flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#10995E] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[13px] font-extrabold shadow-md shadow-emerald-900/15"
            >
              <Store className="w-4 h-4 shrink-0" />
              Daftarkan Usaha Anda
            </Link>
            <p className="text-[10.5px] text-slate-500 leading-relaxed max-w-[300px] mx-auto">
              Pendaftaran calon mitra belum menjamin aktivasi kategori maupun persetujuan kemitraan.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer pt-0.5"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
  );
}
