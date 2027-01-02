import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { sanitizeExternalHttpUrl } from '../utils/safeUrl';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid2x2,
  Heart,
  Home,
  LocateFixed,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  Star,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, fetchLiveOfferStocks } from '../api/client';
import {
  BlueprintCategoryIcon,
  FunTicketsGlyph,
} from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { openCommandPalette } from '../components/CommandPaletteModal';
import { CityDropdown } from '../components/CustomSelect';
import { GratozLogo } from '../components/GratozLogo';
import { OfferCard } from '../components/OfferCard';
import { ListRowSkeleton, OfferCardSkeleton, SkeletonBox } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import type { Category, HomeBanner, Offer } from '../types/gratoz';

interface HeroBannerItem {
  id: 'main' | 'food' | 'fun' | 'drink';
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
    id: 'main',
    titleLines: ['Nikmati Berbagai', 'Manfaat Gratis'],
    subtitle:
      'Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi & event — di satu aplikasi.',
    ctaLabel: 'Lihat Penawaran',
    ctaTextColor: 'text-[#0B7A4B]',
    to: '/categories',
    imageUrl: '/images/ayam-geprek.jpg',
    imageAlt: 'Manfaat Gratis GRATOZ',
    baseColor: '#045B3A',
    gradientCss:
      'linear-gradient(125deg, #044F32 0%, #066C44 55%, #0B7A4B 100%)',
    dotColor: 'bg-[#0B7A4B]',
  },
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
];

const DESKTOP_BANNERS: HeroBannerItem[] = [MOBILE_BANNERS[1], MOBILE_BANNERS[2]];

function splitTitleTwoLines(title: string, highlight?: string | null): [string, string] {
  const clean = (title || '').trim();
  if (!clean) return ['Nikmati Berbagai', 'Manfaat Gratis'];
  if (highlight && clean.includes(highlight)) {
    const idx = clean.indexOf(highlight);
    const before = clean.slice(0, idx).trim();
    const rest = clean.slice(idx).trim();
    if (before && rest) return [before, rest];
  }
  const words = clean.split(/\s+/);
  if (words.length <= 2) return [clean, ''];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function dbBannerToHeroItem(b: HomeBanner): HeroBannerItem {
  const themeMap: Record<HomeBanner['theme_color'], { base: string; grad: string; dot: string }> = {
    emerald: {
      base: '#044B2F',
      grad: 'linear-gradient(90deg, #044B2F 0%, #065B39 42%, rgba(6, 91, 57, 0.85) 56%, rgba(6, 91, 57, 0.16) 84%, rgba(6, 91, 57, 0) 100%)',
      dot: 'bg-[#0B7A4B]',
    },
    purple: {
      base: '#120642',
      grad: 'linear-gradient(90deg, #120642 0%, #1C0A5E 44%, rgba(28, 10, 94, 0.84) 58%, rgba(28, 10, 94, 0.18) 86%, rgba(28, 10, 94, 0) 100%)',
      dot: 'bg-[#2B127C]',
    },
    amber: {
      base: '#78350F',
      grad: 'linear-gradient(90deg, #78350F 0%, #92400E 42%, rgba(146, 64, 14, 0.84) 58%, rgba(146, 64, 14, 0.18) 86%, rgba(146, 64, 14, 0) 100%)',
      dot: 'bg-[#D97706]',
    },
    blue: {
      base: '#0C4A6E',
      grad: 'linear-gradient(90deg, #0C4A6E 0%, #0369A1 42%, rgba(3, 105, 161, 0.84) 58%, rgba(3, 105, 161, 0.18) 86%, rgba(3, 105, 161, 0) 100%)',
      dot: 'bg-[#0284C7]',
    },
  };
  const theme = themeMap[b.theme_color] || themeMap.emerald;
  return {
    id: b.template_key === 'main' ? 'main' : b.template_key === 'fun' ? 'fun' : 'food',
    badgeType: b.template_key === 'fun' ? 'fun' : b.badge_text ? 'pill' : undefined,
    badgeText: b.badge_text || undefined,
    titleLines: splitTitleTwoLines(b.title, b.highlight_text),
    subtitle: b.subtitle || '',
    ctaLabel: b.cta_label || 'Lihat Penawaran',
    ctaTextColor: 'text-[#0B7A4B]',
    to: b.link_url || '/categories',
    imageUrl: b.image_url || '/images/ayam-geprek.jpg',
    imageAlt: b.title,
    baseColor: theme.base,
    gradientCss: theme.grad,
    dotColor: theme.dot,
  };
}

function BannerLinkWrapper({
  url,
  className,
  style,
  children,
}: {
  url: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const trimmed = (url || '').trim();
  const safeExternal = sanitizeExternalHttpUrl(trimmed);
  const isSafeRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
  if (safeExternal) {
    return (
      <a href={safeExternal} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <Link to={isSafeRelative ? trimmed : '/categories'} className={className} style={style}>
      {children}
    </Link>
  );
}

function UploadedImageBanner({
  banner,
  variant,
}: {
  banner: HomeBanner;
  variant: 'mobile' | 'member' | 'desktop';
}) {
  const cls =
    variant === 'member'
      ? 'relative overflow-hidden w-full h-[112px] shrink-0 block bg-slate-100'
      : variant === 'mobile'
      ? 'relative overflow-hidden w-full h-[164px] shrink-0 block bg-slate-100'
      : 'relative overflow-hidden rounded-3xl shadow-lg h-[272px] block bg-slate-900';
  return (
    <BannerLinkWrapper url={banner.link_url || '/categories'} className={cls}>
      {variant === 'desktop' && (
        <img
          src={banner.image_url || '/images/ayam-geprek.jpg'}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-55"
        />
      )}
      <img
        src={banner.image_url || '/images/ayam-geprek.jpg'}
        alt={banner.title}
        className={
          variant === 'desktop'
            ? 'relative z-10 w-full h-full object-contain object-center'
            : 'w-full h-full object-cover object-center'
        }
      />
    </BannerLinkWrapper>
  );
}

function DesktopMainHeroBanner() {
  return (
    <Link
      to="/categories"
      className="relative overflow-hidden rounded-3xl shadow-[0_14px_34px_-14px_rgba(4,75,47,0.45)] h-[312px] w-full flex items-center group block"
      style={{
        background:
          'linear-gradient(95deg, #025E36 0%, #037140 48%, #02703F 100%)',
      }}
    >
      {/* Subtle emerald spotlight halo behind the woman, meal & GRATIS voucher */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 74% 52%, rgba(52, 211, 153, 0.24) 0%, rgba(3, 113, 64, 0) 44%)',
        }}
      />

      {/* Smiling woman holding nasi ayam goreng & GRATIS QR voucher — scaled larger & shifted inward so the center feels balanced and the right arrow never covers the ticket */}
      <img
        src="/images/desktop-hero-woman.jpg"
        alt="Nikmati berbagai manfaat gratis berupa makanan dan voucher QR dari mitra terpercaya GRATOZ"
        className="absolute -top-[6%] right-0 h-[126%] lg:-top-[10%] lg:right-[6%] lg:h-[136%] xl:right-[9%] w-auto max-w-none select-none pointer-events-none"
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, transparent 38%, black 46%, black 92%, transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0%, transparent 38%, black 46%, black 92%, transparent 100%)',
        }}
      />

      {/* Sweeping golden-yellow curved ribbon spanning smoothly from bottom-left copy to far right */}
      <svg
        viewBox="0 0 1200 312"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M310 312C490 252 675 246 870 268C995 282 1105 248 1200 202V244C1082 288 945 296 815 286C660 274 530 284 445 312H310Z"
          fill="#F5B700"
          fillOpacity="0.94"
        />
        <path
          d="M0 268C145 304 285 294 455 312H0V268Z"
          fill="#02492A"
          fillOpacity="0.42"
        />
      </svg>

      {/* Left copy comfortably padded past the carousel < arrow with bold CTA pill */}
      <div className="relative z-10 max-w-[560px] pl-16 xl:pl-20 pr-6 space-y-3.5 text-white">
        <h1 className="text-[40px] lg:text-[44px] xl:text-[46px] font-extrabold leading-[1.06] tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.14)]">
          Nikmati Berbagai
          <br />
          <span className="text-[#FFD23F]">Manfaat Gratis</span>
          <br />
          dari Mitra Terpercaya
        </h1>
        <p className="text-[14.5px] lg:text-[15.5px] text-emerald-50/95 leading-relaxed max-w-[490px] font-medium">
          Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi &amp; event — di satu aplikasi.
        </p>
        <div className="pt-0.5">
          <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD23F] group-hover:bg-[#FFDC66] text-[#044B2F] text-[13.5px] font-black shadow-md shadow-emerald-950/20 transition">
            Jelajahi Penawaran Gratis
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

const SHORT_CATEGORY_LABEL: Record<string, string> = {
  food: 'Food',
  fun: 'Fun',
  care: 'Care',
  daily: 'Daily',
  services: 'Service',
  travel: 'Travel',
  'learn-events': 'Learn & Event',
};

const ROW1_SLUGS = ['food', 'fun', 'care', 'daily'];
const ROW2_SLUGS = ['services', 'travel', 'learn-events'];

function StorefrontPartnerEmblem({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="32" cy="56" rx="23" ry="3.2" fill="#0B7A4B" fillOpacity="0.14" />

      {/* Storefront main body */}
      <rect
        x="11"
        y="26"
        width="42"
        height="27"
        rx="2.5"
        fill="#FFFFFF"
        stroke="#085C3A"
        strokeWidth="2.4"
      />

      {/* Base plinth */}
      <rect x="8" y="51.5" width="48" height="4" rx="2" fill="#0B7A4B" />

      {/* Left Door */}
      <rect
        x="16.5"
        y="34"
        width="13"
        height="18.5"
        rx="1.5"
        fill="#0D8A54"
        stroke="#064E31"
        strokeWidth="2"
      />
      <rect x="19" y="36.5" width="8" height="6.5" rx="0.8" fill="#B8F0D2" />
      <circle cx="26.5" cy="46" r="1.2" fill="#FDE047" />

      {/* Right Window */}
      <rect
        x="34"
        y="34"
        width="13.5"
        height="12"
        rx="1.5"
        fill="#D6F5E3"
        stroke="#064E31"
        strokeWidth="2"
      />
      {/* Window glass shine */}
      <path d="M37 44L41.5 36" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      <path d="M41.5 44L44.5 38.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      {/* Window sill */}
      <rect x="32.5" y="45.5" width="16.5" height="2.6" rx="1.2" fill="#0B7A4B" />

      {/* Striped Awning Roof (Yellow, White, Green) */}
      <path d="M13 11H51L56.5 23.5H7.5L13 11Z" fill="#FFFDF5" stroke="#085C3A" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Awning Stripes */}
      <path d="M13 11H20.8L16.5 23.5H7.5L13 11Z" fill="#F5B700" />
      <path d="M20.8 11H28.3L26 23.5H16.5L20.8 11Z" fill="#0D8A54" />
      <path d="M28.3 11H35.7L38 23.5H26L28.3 11Z" fill="#FFFFFF" />
      <path d="M35.7 11H43.2L47.5 23.5H38L35.7 11Z" fill="#F5B700" />
      <path d="M43.2 11H51L56.5 23.5H47.5L43.2 11Z" fill="#0D8A54" />

      {/* Awning outer border re-stroke for crispness */}
      <path d="M13 11H51L56.5 23.5H7.5L13 11Z" stroke="#085C3A" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Scalloped awning flaps */}
      <path d="M7.5 23.5H16.5V26C16.5 28.5 14.5 30 12 30C9.5 30 7.5 28.5 7.5 26V23.5Z" fill="#F5B700" stroke="#085C3A" strokeWidth="2" />
      <path d="M16.5 23.5H26V26C26 28.5 23.9 30 21.25 30C18.6 30 16.5 28.5 16.5 26V23.5Z" fill="#0D8A54" stroke="#085C3A" strokeWidth="2" />
      <path d="M26 23.5H38V26C38 28.5 35.3 30 32 30C28.7 30 26 28.5 26 26V23.5Z" fill="#FFFFFF" stroke="#085C3A" strokeWidth="2" />
      <path d="M38 23.5H47.5V26C47.5 28.5 45.4 30 42.75 30C40.1 30 38 28.5 38 26V23.5Z" fill="#F5B700" stroke="#085C3A" strokeWidth="2" />
      <path d="M47.5 23.5H56.5V26C56.5 28.5 54.5 30 52 30C49.5 30 47.5 28.5 47.5 26V23.5Z" fill="#0D8A54" stroke="#085C3A" strokeWidth="2" />
    </svg>
  );
}

function MainBlueprintHeroBanner() {
  return (
    <Link
      to="/categories"
      className="relative overflow-hidden text-white flex items-center w-full shrink-0 px-4 py-4 min-h-[164px]"
      style={{ background: 'linear-gradient(125deg, #035436 0%, #066B44 52%, #0B7A4B 100%)' }}
    >
      {/* Dynamic golden-yellow swoosh wave matching Blueprint CU-01 mockup */}
      <svg
        viewBox="0 0 380 164"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M115 164C185 152 248 122 308 72C338 46 362 22 380 0V164H115Z"
          fill="#F5B700"
        />
        <path
          d="M150 164C220 156 278 130 330 84C352 64 368 42 380 22V164H150Z"
          fill="#FFD23F"
          fillOpacity="0.82"
        />
        {/* Subtle emerald ribbon curve at bottom */}
        <path
          d="M210 164C262 152 315 130 380 96V164H210Z"
          fill="#066B44"
          fillOpacity="0.16"
        />
      </svg>

      {/* Left copy matching Image 1 typography & golden highlight */}
      <div className="relative z-10 w-[64%] pr-1 space-y-1.5">
        <h2 className="font-extrabold text-[17.5px] leading-[1.16] tracking-tight text-white">
          Nikmati Berbagai
          <br />
          <span className="text-[#FFD23F]">Manfaat Gratis</span>
          <br />
          dari Mitra Terpercaya
        </h2>
        <p className="text-[9.5px] leading-[1.35] text-emerald-50/95 max-w-[218px]">
          Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi & event — di satu aplikasi.
        </p>
      </div>

      {/* Right tilted GRATOZ app phone mockup + golden burst lines */}
      <div className="relative z-10 w-[36%] flex items-center justify-end pr-0.5">
        {/* Three golden ray sparkles */}
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className="absolute -top-2 left-1 text-[#FFD23F] pointer-events-none"
          aria-hidden="true"
        >
          <path d="M12 3V9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M5 7L9.5 11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18.5 5.5L15 10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>

        <div className="relative -rotate-6 translate-y-2 w-[92px] h-[136px] rounded-[18px] bg-slate-900 p-[4px] shadow-[0_14px_26px_-8px_rgba(3,44,28,0.58)] ring-1 ring-white/40">
          {/* Dynamic notch */}
          <div className="absolute top-[7px] left-1/2 -translate-x-1/2 w-8 h-1.5 rounded-full bg-slate-900 z-20" />
          <div className="w-full h-full rounded-[14px] bg-white overflow-hidden flex flex-col">
            <div className="bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] px-2 pt-3 pb-2 text-center">
              <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white shadow-xs">
                <svg width="16" height="16" viewBox="0 0 40 40" fill="none">
                  <path
                    d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
                    fill="#0B7A4B"
                  />
                  <path
                    d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2V18.2Z"
                    fill="#F5B700"
                  />
                </svg>
              </div>
              <p className="text-[7px] font-black text-white tracking-wide mt-0.5">GRATOZ</p>
            </div>
            <div className="p-1.5 space-y-1.5 flex-1 bg-slate-50">
              <div className="relative h-[34px] rounded-lg overflow-hidden">
                <img
                  src="/images/ayam-geprek.jpg"
                  alt="FOOD"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-0.5 left-0.5 px-1 rounded bg-[#F5B700] text-[6px] font-black text-slate-950">
                  GRATIS
                </span>
              </div>
              <div className="relative h-[34px] rounded-lg overflow-hidden">
                <img
                  src="/images/karaoke-fun.jpg"
                  alt="FUN"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-0.5 left-0.5 px-1 rounded bg-[#0B7A4B] text-[6px] font-black text-white">
                  FUN
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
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
        isMobile
          ? 'w-full shrink-0 px-5 py-5 min-h-[164px]'
          : 'rounded-3xl pl-14 pr-10 py-6 shadow-lg h-[272px]'
      }`}
      style={{ backgroundColor: banner.baseColor }}
    >
      {/* Right-anchored photo with true alpha feather mask so left edge melts 100% seamlessly */}
      <img
        src={banner.imageUrl}
        alt={banner.imageAlt}
        className={`absolute inset-y-0 right-0 h-full object-cover ${
          isMobile
            ? 'w-[66%] object-center'
            : 'w-[56%] max-w-[620px] object-[center_35%]'
        }`}
        style={
          isMobile
            ? undefined
            : {
                WebkitMaskImage:
                  'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 20%, #000000 44%, #000000 100%)',
                maskImage:
                  'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 20%, #000000 44%, #000000 100%)',
              }
        }
      />
      {/* Subtle full-banner gradient tint on mobile only (desktop uses direct alpha mask above) */}
      {isMobile && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: banner.gradientCss }}
        />
      )}

      <div
        className={`relative z-10 ${
          isMobile ? 'max-w-[64%] space-y-2' : 'max-w-[50%] space-y-3'
        }`}
      >
        {banner.badgeType === 'fun' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white text-[#190854] font-black text-xs tracking-wider shadow-xs">
            <FunTicketsGlyph className="w-3.5 h-3.5" cutoutColor="#FFFFFF" />
            {banner.badgeText}
          </span>
        )}
        {banner.badgeType === 'pill' && (
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-white/15 backdrop-blur-xs text-[10.5px] font-extrabold tracking-wide text-emerald-100">
            {banner.badgeText}
          </span>
        )}

        <h2
          className={`font-extrabold leading-[1.15] tracking-tight ${
            isMobile ? 'text-[19px]' : 'text-[30px]'
          }`}
        >
          {banner.titleLines[0]}
          <br />
          {banner.titleLines[1]}
        </h2>

        <p
          className={`text-white/90 leading-snug ${
            isMobile ? 'text-[11px] max-w-[205px]' : 'text-sm max-w-sm'
          }`}
        >
          {banner.subtitle}
        </p>

        <div className="pt-1">
          <Link
            to={banner.to}
            className={`gratoz-press inline-flex items-center justify-center rounded-full bg-white hover:bg-emerald-50 font-extrabold shadow-md ${
              banner.ctaTextColor
            } ${isMobile ? 'px-4 py-2 text-[11px]' : 'px-6 py-2.5 text-xs'}`}
          >
            {banner.ctaLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

const MEMBER_CAT_ORDER = ['food', 'fun', 'daily', 'care', 'travel', 'services', 'learn-events'];

function sortCategoriesActiveFirst(list: Category[], order: string[]): Category[] {
  return [...list].sort((a, b) => {
    const aActive = a.status === 'active' ? 0 : 1;
    const bActive = b.status === 'active' ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const ia = order.indexOf(a.slug);
    const ib = order.indexOf(b.slug);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

const MEMBER_CAT_LABEL: Record<string, string> = {
  food: 'FOOD',
  daily: 'DAILY',
  fun: 'FUN',
  care: 'CARE',
  travel: 'TRAVEL',
  services: 'HOME & SERVICES',
  'learn-events': 'LEARN & EVENTS',
};

function MemberPromoHeroBanner({ banner }: { banner?: HomeBanner }) {
  const imgUrl = banner?.image_url || '/images/member-promo-food.jpg';
  const linkUrl = banner?.link_url || '/category/food';
  const title = banner?.title || 'Nikmati Berbagai Penawaran Gratis';
  const hl = banner?.highlight_text || 'Gratis';
  const mainTitle = hl && title.includes(hl) ? title.replace(hl, '').trim() : title;
  return (
    <BannerLinkWrapper
      url={linkUrl}
      className="relative overflow-hidden text-white flex items-center w-full h-[112px] shrink-0 px-3.5 bg-[#044B2F]"
    >
      <img
        src={imgUrl}
        alt={title}
        className="absolute inset-0 w-full h-full object-cover object-[100%_68%] pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(2,75,47,0.98) 0%, rgba(4,90,56,0.94) 36%, rgba(4,90,56,0.18) 52%, rgba(4,90,56,0) 64%)',
        }}
      />
      <div className="relative z-10 w-[44%] space-y-0.5 leading-[1.08]">
        <p className="text-[13.5px] font-extrabold tracking-tight text-white line-clamp-3">
          {mainTitle}
        </p>
        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#044B2F] text-[13px] font-black -rotate-2 shadow-xs">
          {hl}
        </span>
      </div>
    </BannerLinkWrapper>
  );
}

function MemberFoodCompactBanner({ banner }: { banner?: HomeBanner }) {
  const imgUrl = banner?.image_url || '/images/ayam-geprek.jpg';
  const linkUrl = banner?.link_url || '/offers/nasi-ayam-geprek-spesial';
  const lines = splitTitleTwoLines(banner?.title || 'Makan Gratis Nasi Ayam Geprek', banner?.highlight_text);
  return (
    <BannerLinkWrapper
      url={linkUrl}
      className="relative overflow-hidden text-white flex items-center w-full h-[112px] shrink-0 px-3.5 bg-[#044B2F]"
    >
      <img
        src={imgUrl}
        alt={banner?.title || 'Makan Gratis Nasi Ayam Geprek'}
        className="absolute inset-y-0 right-0 h-full w-[60%] object-cover object-center pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, #044B2F 0%, #065B39 42%, rgba(6,91,57,0.82) 56%, rgba(6,91,57,0.14) 84%, rgba(6,91,57,0) 100%)',
        }}
      />
      <div className="relative z-10 w-[62%] space-y-1">
        <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFD23F] text-[#044B2F] text-[8.5px] font-black tracking-wide">
          {banner?.badge_text || 'FOOD • GRATIS'}
        </span>
        <p className="text-[14.5px] font-extrabold leading-[1.12] tracking-tight text-white">
          {lines[0]}
          {lines[1] && (
            <>
              <br />
              {lines[1]}
            </>
          )}
        </p>
        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FFD23F]">
          {banner?.cta_label || 'Lihat Penawaran'}
          <ChevronRight className="w-3 h-3" />
        </span>
      </div>
    </BannerLinkWrapper>
  );
}

function MemberFunCompactBanner({ banner }: { banner?: HomeBanner }) {
  const imgUrl = banner?.image_url || '/images/karaoke-fun.jpg';
  const linkUrl = banner?.link_url || '/category/fun';
  const lines = splitTitleTwoLines(banner?.title || 'Nyanyi & Main, Semua Gratis!', banner?.highlight_text);
  return (
    <BannerLinkWrapper
      url={linkUrl}
      className="relative overflow-hidden text-white flex items-center w-full h-[112px] shrink-0 px-3.5 bg-[#120642]"
    >
      <img
        src={imgUrl}
        alt={banner?.title || 'Hiburan GRATOZ FUN Gratis'}
        className="absolute inset-y-0 right-0 h-full w-[60%] object-cover object-center pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, #120642 0%, #1C0A5E 44%, rgba(28,10,94,0.82) 58%, rgba(28,10,94,0.16) 86%, rgba(28,10,94,0) 100%)',
        }}
      />
      <div className="relative z-10 w-[62%] space-y-1">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-[#190854] text-[9px] font-black tracking-wider">
          <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" />
          {banner?.badge_text || 'FUN'}
        </span>
        <p className="text-[14.5px] font-extrabold leading-[1.12] tracking-tight text-white">
          {lines[0]}
          {lines[1] && (
            <>
              <br />
              {lines[1]}
            </>
          )}
        </p>
        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FFD23F]">
          {banner?.cta_label || 'Lihat Semua'}
          <ChevronRight className="w-3 h-3" />
        </span>
      </div>
    </BannerLinkWrapper>
  );
}

export function HomePage() {
  const {
    user,
    unreadNotifications,
    city,
    setCity,
    effectiveCity,
    userCoords,
    isRealtimeActive,
    locationLabel,
    enableRealtimeLocation,
    isMobileView,
    mobilePreviewMode,
    logout,
  } = useAuth();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [homeBanners, setHomeBanners] = useState<HomeBanner[]>([]);
  const [bannersLoaded, setBannersLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [comingSoonCategory, setComingSoonCategory] = useState<Category | null>(null);
const [desktopBannerIndex, setDesktopBannerIndex] = useState(0);
  const [desktopBannerPaused, setDesktopBannerPaused] = useState(false);
  const [mobileBannerIndex, setMobileBannerIndex] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [memberDrawerOpen, setMemberDrawerOpen] = useState(false);
  const bannerTouchStartX = useRef<number | null>(null);
  const feedSectionRef = useRef<HTMLElement>(null);
  const lastFeedFilterRef = useRef<string>('');
  const [mobileSearch, setMobileSearch] = useState('');
  const [memberSummary, setMemberSummary] = useState<{
    activeVouchers: number;
    usedVouchers: number;
    totalClaims: number;
    favoritesCount: number;
  } | null>(null);

  useEffect(() => {
    if (!user) {
      setMemberSummary(null);
      return;
    }
    let active = true;
    Promise.all([
      apiRequest<{ counts?: { active: number; used?: number; history?: number } }>('/vouchers?tab=active'),
      apiRequest<{ favorites: unknown[] }>('/favorites'),
    ])
      .then(([vRes, fRes]) => {
        if (active) {
          const activeCount = vRes.counts?.active ?? 0;
          const historyCount = vRes.counts?.history ?? 0;
          const usedCount = vRes.counts?.used ?? 0;
          setMemberSummary({
            activeVouchers: activeCount,
            usedVouchers: usedCount,
            totalClaims: activeCount + historyCount,
            favoritesCount: Array.isArray(fRes.favorites) ? fRes.favorites.length : 0,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      const filterKey = `${isMobileView ? 'm' : 'd'}:${effectiveCity}`;
      if (lastFeedFilterRef.current !== filterKey) {
        setLoading(true);
        lastFeedFilterRef.current = filterKey;
      }
      try {
        const qs = new URLSearchParams();
        qs.set('city', effectiveCity);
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
  }, [effectiveCity, userCoords, isRealtimeActive, isMobileView]);

  const activeMobileSlides = useMemo<HomeBanner[]>(() => {
    if (!bannersLoaded) {
      return MOBILE_BANNERS.map((b, i) => ({
        id: -(i + 1),
        title: b.titleLines.join(' '),
        highlight_text: null,
        subtitle: b.subtitle,
        badge_text: b.badgeText || null,
        cta_label: b.ctaLabel,
        link_url: b.to,
        display_mode: 'template' as const,
        template_key: b.id === 'main' ? 'main' : b.id === 'fun' ? 'fun' : 'food',
        theme_color: b.id === 'fun' ? 'purple' : 'emerald',
        image_url: b.imageUrl,
        sort_order: i + 1,
        is_active: true,
        show_on_mobile: true,
        show_on_member_mobile: b.id !== 'main',
        show_on_desktop: b.id !== 'main',
      }));
    }
    return homeBanners.filter((b) => b.is_active && b.show_on_mobile);
  }, [bannersLoaded, homeBanners]);

  const activeMemberMobileSlides = useMemo<HomeBanner[]>(() => {
    if (!bannersLoaded) {
      return [
        {
          id: -100,
          title: 'Nikmati Berbagai Penawaran Gratis',
          highlight_text: 'Gratis',
          subtitle: 'Penawaran gratis pilihan untuk member GRATOZ.',
          badge_text: 'MEMBER',
          cta_label: 'Lihat Penawaran',
          link_url: '/category/food',
          display_mode: 'template' as const,
          template_key: 'member_main' as const,
          theme_color: 'emerald' as const,
          image_url: '/images/member-promo-food.jpg',
          sort_order: 0,
          is_active: true,
          show_on_mobile: false,
          show_on_member_mobile: true,
          show_on_desktop: false,
        },
        ...MOBILE_BANNERS.filter((b) => b.id !== 'main').map((b, i) => ({
          id: -(i + 20),
          title: b.titleLines.join(' '),
          highlight_text: null,
          subtitle: b.subtitle,
          badge_text: b.badgeText || null,
          cta_label: b.ctaLabel,
          link_url: b.to,
          display_mode: 'template' as const,
          template_key: (b.id === 'fun' ? 'fun' : 'food') as HomeBanner['template_key'],
          theme_color: (b.id === 'fun' ? 'purple' : 'emerald') as HomeBanner['theme_color'],
          image_url: b.imageUrl,
          sort_order: i + 1,
          is_active: true,
          show_on_mobile: true,
          show_on_member_mobile: true,
          show_on_desktop: true,
        })),
      ];
    }
    return homeBanners.filter((b) => b.is_active && b.show_on_member_mobile);
  }, [bannersLoaded, homeBanners]);

  const activeDesktopSlides = useMemo<HomeBanner[]>(() => {
    if (!bannersLoaded) {
      return DESKTOP_BANNERS.map((b, i) => ({
        id: -(i + 10),
        title: b.titleLines.join(' '),
        highlight_text: null,
        subtitle: b.subtitle,
        badge_text: b.badgeText || null,
        cta_label: b.ctaLabel,
        link_url: b.to,
        display_mode: 'template' as const,
        template_key: b.id === 'fun' ? 'fun' : 'food',
        theme_color: b.id === 'fun' ? 'purple' : 'emerald',
        image_url: b.imageUrl,
        sort_order: i + 1,
        is_active: true,
        show_on_mobile: true,
        show_on_member_mobile: true,
        show_on_desktop: true,
      }));
    }
    return homeBanners.filter((b) => b.is_active && b.show_on_desktop);
  }, [bannersLoaded, homeBanners]);

  const safeDesktopBannerIdx =
    activeDesktopSlides.length + 1 > 0
      ? desktopBannerIndex % (activeDesktopSlides.length + 1)
      : 0;

  const desktopCarouselTotal = user
    ? activeMemberMobileSlides.length
    : activeDesktopSlides.length + 1;

  useEffect(() => {
    if (isMobileView || desktopBannerPaused || desktopCarouselTotal <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setDesktopBannerIndex((prev) => (prev + 1) % desktopCarouselTotal);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isMobileView, desktopBannerPaused, desktopCarouselTotal]);

  const safeMobileBannerIdx =
    activeMobileSlides.length > 0 ? mobileBannerIndex % activeMobileSlides.length : 0;
  const safeMemberBannerIdx =
    activeMemberMobileSlides.length > 0 ? mobileBannerIndex % activeMemberMobileSlides.length : 0;
  const currentCarouselCount = user ? activeMemberMobileSlides.length : activeMobileSlides.length;

  useEffect(() => {
    if (!isMobileView || bannerPaused || currentCarouselCount <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setMobileBannerIndex((prev) => (prev + 1) % currentCarouselCount);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isMobileView, bannerPaused, currentCarouselCount]);

  useEffect(() => {
    let active = true;
    apiRequest<{ banners: HomeBanner[] }>('/banners')
      .then((res) => {
        if (active) {
          setHomeBanners(res.banners || []);
          setBannersLoaded(true);
        }
      })
      .catch(() => {
        // Keep fallback static banners if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const offerIdsKey = useMemo(
    () => offers.map((o) => o.id).sort((a, b) => a - b).join(','),
    [offers]
  );

  useEffect(() => {
    if (!offerIdsKey) return;
    const ids = offerIdsKey.split(',').map(Number).filter((n) => n > 0);
    if (ids.length === 0) return;
    let active = true;
    const syncStocks = async () => {
      try {
        const stocks = await fetchLiveOfferStocks(ids);
        if (!active || stocks.length === 0) return;
        const stockMap = new Map(stocks.map((s) => [s.id, s]));
        setOffers((prev) =>
          prev.map((o) => {
            const live = stockMap.get(o.id);
            return live
              ? {
                  ...o,
                  quota_total: live.quota_total,
                  quota_remaining: live.quota_remaining,
                  claimed_new_count: live.claimed_new_count,
                  claimed_returning_count: live.claimed_returning_count,
                  status: live.status,
                }
              : o;
          })
        );
      } catch {
        // silent background stock sync
      }
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncStocks();
      }
    }, 20_000);
    const onFocus = () => void syncStocks();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [offerIdsKey]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Menyimpan Favorit',
      });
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

  if (isMobileView) {
    const guestOrder = [...ROW1_SLUGS, ...ROW2_SLUGS];
    const sortedGuestCats = sortCategoriesActiveFirst(categories, guestOrder);
    const row1Cats = sortedGuestCats.slice(0, 4);
    const row2Cats = sortedGuestCats.slice(4, 7);
    const extraCats = sortedGuestCats.slice(7);

    const renderBlueprintCatTile = (cat: Category) => {
      const isActive = cat.status === 'active';
      const label = SHORT_CATEGORY_LABEL[cat.slug] || cat.name;

      const inner = (
        <>
          <div className="h-9 flex items-center justify-center">
            <BlueprintCategoryIcon slug={cat.slug} size={34} />
          </div>
          <span className="text-[11px] font-extrabold text-slate-900 leading-tight mt-1 text-center truncate max-w-full">
            {label}
          </span>
          <span
            className={`mt-1.5 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap ${
              isActive
                ? 'bg-[#19B768] text-white shadow-2xs'
                : 'bg-[#ECEFF3] text-slate-600'
            }`}
          >
            {isActive ? 'Aktif' : 'Segera Hadir'}
          </span>
        </>
      );

      if (isActive) {
        return (
          <Link
            key={cat.id}
            to={`/category/${cat.slug}`}
            className="gratoz-press rounded-2xl px-1.5 py-2.5 bg-gradient-to-b from-[#F4FCF7] to-[#E9F8EF] border-[1.5px] border-[#0B7A4B]/45 shadow-2xs flex flex-col items-center justify-center min-w-0"
          >
            {inner}
          </Link>
        );
      }

      return (
        <button
          key={cat.id}
          type="button"
          onClick={() => setComingSoonCategory(cat)}
          className="gratoz-press rounded-2xl px-1.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200/85 shadow-2xs flex flex-col items-center justify-center min-w-0 cursor-pointer"
        >
          {inner}
        </button>
      );
    };

    const foodOffers = offers.filter((o) => o.category?.slug === 'food');
    const funOffers = offers.filter((o) => o.category?.slug === 'fun');

    const renderHorizontalOfferSection = (
      title: string,
      items: Offer[],
      categorySlug: 'food' | 'fun'
    ) => (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-extrabold text-slate-900 truncate">{title}</h2>
          <Link
            to={`/category/${categorySlug}`}
            className="text-xs font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 shrink-0 whitespace-nowrap"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pb-1">
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-[172px] shrink-0">
                <OfferCardSkeleton />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center space-y-2">
            <p className="font-bold text-xs text-slate-800">
              Belum ada penawaran {categorySlug.toUpperCase()} di "{city}"
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={enableRealtimeLocation}
                className="px-3 py-1 rounded-full bg-[#0B7A4B] text-white text-[11px] font-bold cursor-pointer"
              >
                Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className="px-3 py-1 rounded-full border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
              >
                Semua Tempat
              </button>
            </div>
          </div>
        ) : (
          <div className="gratoz-snap-x flex gap-2.5 overflow-x-auto no-scrollbar scroll-px-3.5 -mx-3.5 px-3.5 pb-1">
            {items.slice(0, 10).map((offer) => (
              <div key={offer.id} className="gratoz-snap-item shrink-0">
                <OfferCard
                  offer={offer}
                  layout="carousel"
                  onToggleFavorite={handleToggleFavorite}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    );

    const roleBadgeLabel =
      user?.role === 'partner_owner'
        ? 'Mitra'
        : user?.role === 'partner_staff'
        ? 'Kasir'
        : user?.role === 'superadmin'
        ? 'Super Admin'
        : user?.role === 'admin'
        ? 'Admin'
        : user?.role === 'marketing'
        ? 'Marketing'
        : user?.role === 'management'
        ? 'Management'
        : 'Member';

    // DEDICATED LOGGED-IN MOBILE MEMBER HOME (Exact Match to Reference Screenshot)
    if (user) {
      const orderedCats = sortCategoriesActiveFirst(categories, MEMBER_CAT_ORDER);
      const gratozPoints = (memberSummary?.usedVouchers ?? 0) * 50;

      return (
        <div className="flex-1 bg-[#F7FAF8] pb-4">
          {/* Sticky Top Bar: Hamburger + Left-Aligned GRATOZ Smile Logo | Location Pill + Bell + Avatar */}
          <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-2.5 sm:px-3 pt-2.5 pb-1.5 border-b border-slate-100/80 shadow-[0_3px_12px_-10px_rgba(15,23,42,0.22)] flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setMemberDrawerOpen((v) => !v)}
                aria-label="Menu cepat"
                className="w-8 h-8 rounded-full hover:bg-slate-100/80 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
              >
                {memberDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-[20px] h-[20px] stroke-[2.2]" />}
              </button>

              <Link to="/" className="inline-flex flex-col items-start leading-none select-none shrink-0">
                <div className="inline-flex flex-col items-center leading-none">
                  <span className="font-black text-[19px] sm:text-[22px] tracking-tight text-[#044B2F]">GRATOZ</span>
                  <svg viewBox="0 0 110 14" fill="none" className="w-[62px] sm:w-[74px] h-[8px] sm:h-[9px] -mt-0.5" aria-hidden="true">
                    <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-[7px] sm:text-[8.5px] font-bold text-slate-800 mt-0.5 pl-0.5 tracking-tight whitespace-nowrap">
                  Cari Gratis? Gratoz ajaa!
                </span>
              </Link>
            </div>

            <div className="flex items-center justify-end gap-1 sm:gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => openCommandPalette()}
                aria-label="Cari promo, mitra, atau perintah cepat"
                className="w-8 h-8 rounded-full bg-white hover:bg-emerald-50 border border-slate-200/80 flex items-center justify-center text-[#044B2F] cursor-pointer transition shrink-0"
              >
                <Search className="w-[16px] h-[16px] stroke-[2.2]" />
              </button>

              <CityDropdown compact />

              <Link
                to="/notifications"
                aria-label="Notifikasi"
                className="relative w-8 h-8 rounded-full hover:bg-slate-100/80 flex items-center justify-center text-[#044B2F] transition shrink-0"
              >
                <Bell className="w-[18px] h-[18px] stroke-[2.1]" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>
              <Link
                to="/account"
                aria-label="Profil Saya"
                className="w-8 h-8 rounded-full bg-[#0B7A4B] text-white font-extrabold text-xs flex items-center justify-center overflow-hidden ring-2 ring-emerald-100 shadow-2xs shrink-0"
              >
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover object-top" />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </Link>
            </div>
          </header>

          {/* Unified Seamless White + Double Emerald Wave Member Hero */}
          <section className="relative bg-white overflow-hidden min-h-[144px] flex flex-col justify-end">
            {/* Layered Emerald Double S-Wave Sweeping Up Behind the Plate */}
            <svg
              viewBox="0 0 412 140"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-x-0 bottom-0 w-full h-[126px] pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="memberWaveTop" x1="0" y1="0" x2="412" y2="140" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#14A362" />
                  <stop offset="58%" stopColor="#1BB86F" />
                  <stop offset="100%" stopColor="#0E9357" />
                </linearGradient>
                <linearGradient id="memberWaveMain" x1="0" y1="140" x2="412" y2="20" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#045936" />
                  <stop offset="48%" stopColor="#077449" />
                  <stop offset="100%" stopColor="#0A8F56" />
                </linearGradient>
                <linearGradient id="memberWaveHighlight" x1="0" y1="140" x2="360" y2="60" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#03462B" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              {/* Upper brighter emerald S-wave ribbon */}
              <path
                d="M0 32C46 18 98 20 148 38C204 58 258 46 312 22C352 4 386 6 412 18V140H0V32Z"
                fill="url(#memberWaveTop)"
              />
              {/* Main deeper emerald S-wave body */}
              <path
                d="M0 44C48 30 100 32 152 50C212 70 264 56 320 32C358 16 388 18 412 30V140H0V44Z"
                fill="url(#memberWaveMain)"
              />
              {/* Subtle soft sheen near bottom curve */}
              <path
                d="M0 96C95 72 188 118 294 86C348 70 384 74 412 88V140H0V96Z"
                fill="url(#memberWaveHighlight)"
              />
            </svg>

            {/* Greeting Text on Emerald Wave + Cutout Plate Overlapping the Wave Seam */}
            <div className="relative z-10 px-4 pt-5 pb-8 pr-[136px] space-y-0.5">
              <p className="text-[12.5px] font-semibold text-emerald-50 leading-snug drop-shadow-2xs">
                Selamat Datang,
              </p>
              <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                <h1 className="text-[16.5px] font-extrabold tracking-tight text-white truncate max-w-[168px] drop-shadow-2xs">
                  {user.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold shrink-0 shadow-xs">
                  {roleBadgeLabel}
                </span>
              </div>
            </div>

            {/* Bright Circular Dish Cutout Floating & Spinning Over Wave Seam */}
            <div
              className="gratoz-dish-float absolute right-3 bottom-[15px] z-10 w-[114px] h-[114px] pointer-events-none select-none"
              style={{ filter: 'drop-shadow(0 12px 18px rgba(2, 46, 28, 0.38))' }}
            >
              {/* Soft warm halo behind plate */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-radial from-[#FFD23F]/30 via-emerald-200/15 to-transparent scale-110"
              />
              {/* Counter-rotating golden dashed orbital ring */}
              <div
                aria-hidden="true"
                className="gratoz-dish-ring-spin absolute -inset-[5px] rounded-full border-[1.5px] border-dashed border-[#FFD23F]/70"
              />
              {/* Smooth turntable-spinning dish cutout */}
              <img
                src="/images/member-greeting-dish.png"
                alt="Menu spesial GRATOZ"
                className="gratoz-dish-spin relative w-full h-full object-contain rounded-full"
              />
            </div>
          </section>

          {/* Left Slide-in Sidebar Drawer (via Portal so it hugs frame left edge cleanly) */}
          {typeof document !== 'undefined' &&
            createPortal(
              <div
                inert={!memberDrawerOpen}
                className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 transition-opacity duration-300 ${
                  memberDrawerOpen
                    ? 'opacity-100 pointer-events-auto'
                    : 'opacity-0 pointer-events-none'
                }`}
              >
                {/* Backdrop */}
                <button
                  type="button"
                  aria-label="Tutup menu"
                  onClick={() => setMemberDrawerOpen(false)}
                  className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
                />

                {/* Slide-in Panel from Left Edge */}
                <aside
                  className={`relative z-10 h-full w-[282px] max-w-[82%] bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    memberDrawerOpen ? 'translate-x-0' : '-translate-x-full'
                  }`}
                >
                  {/* Profile header */}
                  <div
                    className="p-4 pt-4 text-white space-y-3 shrink-0"
                    style={{ background: 'linear-gradient(135deg, #0D9460 0%, #066B44 55%, #044B2F 100%)' }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                      <GratozLogo dark mini />
                      <button
                        type="button"
                        onClick={() => setMemberDrawerOpen(false)}
                        aria-label="Tutup sidebar"
                        className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-white/20 ring-2 ring-[#FFD23F] flex items-center justify-center font-extrabold text-lg overflow-hidden shrink-0">
                        {user.avatar_url ? (
                          <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          user.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-extrabold text-sm leading-tight truncate">{user.name}</p>
                          <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#044B2F] text-[9px] font-extrabold">
                            {roleBadgeLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-100 truncate">
                          {user.member_number || user.email || user.phone}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Location Quick Toggle */}
                  <div className="p-3 border-b border-slate-100 space-y-1.5 shrink-0">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Lokasi Penawaran
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0B7A4B] truncate max-w-[130px]">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {isRealtimeActive
                            ? locationLabel
                            : city === 'Semua Kota'
                            ? 'Semua Tempat'
                            : city}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          enableRealtimeLocation();
                          setMemberDrawerOpen(false);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer ${
                          isRealtimeActive
                            ? 'bg-emerald-50 border-[#0B7A4B]/40 text-[#0B7A4B]'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                        <span>Terdekat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCity('Semua Kota');
                          setMemberDrawerOpen(false);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer ${
                          !isRealtimeActive && city === 'Semua Kota'
                            ? 'bg-emerald-50 border-[#0B7A4B]/40 text-[#0B7A4B]'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>Semua</span>
                      </button>
                    </div>
                  </div>

                  {/* Navigation Links */}
                  <nav className="flex-1 overflow-y-auto p-2.5 space-y-1 text-xs font-bold">
                    <Link
                      to="/"
                      onClick={() => setMemberDrawerOpen(false)}
                      className="px-3 py-2.5 rounded-xl bg-emerald-50 text-[#044B2F] flex items-center gap-3"
                    >
                      <Home className="w-4 h-4 text-[#0B7A4B]" />
                      Beranda
                    </Link>
                    <Link
                      to="/categories"
                      onClick={() => setMemberDrawerOpen(false)}
                      className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3"
                    >
                      <Grid2x2 className="w-4 h-4 text-slate-400" />
                      Jelajahi Kategori
                    </Link>
                    <Link
                      to="/vouchers"
                      onClick={() => setMemberDrawerOpen(false)}
                      className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3"
                    >
                      <Ticket className="w-4 h-4 text-slate-400" />
                      Voucher Saya ({memberSummary?.activeVouchers ?? 0})
                    </Link>
                    <Link
                      to="/favorites"
                      onClick={() => setMemberDrawerOpen(false)}
                      className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3"
                    >
                      <Heart className="w-4 h-4 text-slate-400" />
                      Favorit Saya ({memberSummary?.favoritesCount ?? 0})
                    </Link>
                    <Link
                      to="/account"
                      onClick={() => setMemberDrawerOpen(false)}
                      className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3"
                    >
                      <UserIcon className="w-4 h-4 text-slate-400" />
                      Akun &amp; Bantuan
                    </Link>

                    <div className="my-2 border-t border-slate-100" />
                    <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Portal Mitra &amp; Operasional
                    </p>
                    {(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin') && (
                      <Link
                        to="/marketing"
                        onClick={() => setMemberDrawerOpen(false)}
                        className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition"
                      >
                        <Megaphone className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>Marketing &amp; Partnership</span>
                      </Link>
                    )}
                    {(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin') && (
                      <Link
                        to="/management"
                        onClick={() => setMemberDrawerOpen(false)}
                        className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition"
                      >
                        <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>Executive Management</span>
                      </Link>
                    )}
                    {(user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin' || user.role === 'superadmin') && (
                      <Link
                        to="/business"
                        onClick={() => setMemberDrawerOpen(false)}
                        className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition"
                      >
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        GRATOZ Business
                      </Link>
                    )}
                    {(user.role === 'admin' || user.role === 'superadmin') && (
                      <Link
                        to="/admin"
                        onClick={() => setMemberDrawerOpen(false)}
                        className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition"
                      >
                        <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                        Admin GRATOZ
                      </Link>
                    )}
                  </nav>

                  {/* Footer Logout */}
                  <div className="p-3 border-t border-slate-100 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        setMemberDrawerOpen(false);
                        const ok = await confirm({
                          title: 'Keluar dari Akun?',
                          description: 'Anda harus masuk kembali untuk mengakses voucher dan saldo Anda.',
                          confirmLabel: 'Ya, Keluar',
                          cancelLabel: 'Batal',
                          tone: 'danger',
                          icon: 'logout',
                        });
                        if (!ok) return;
                        await logout();
                        navigate('/');
                      }}
                      className="w-full py-2.5 px-3 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <LogOut className="w-4 h-4" />
                      Keluar Akun
                    </button>
                  </div>
                </aside>
              </div>,
              (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
            )}

          {/* Floating 4-Column Quick Stats Card */}
          <div className="-mt-4 mx-3 relative z-20 bg-white rounded-2xl border border-slate-200/80 shadow-md py-3 px-2 flex items-center">
            <div className="grid grid-cols-4 flex-1 divide-x divide-slate-100 text-center">
              <Link to="/vouchers" className="px-1 flex flex-col items-center gap-1 min-w-0">
                <Ticket className="w-5 h-5 text-[#044B2F]" />
                <span className="text-[8.5px] text-slate-500 font-medium leading-tight truncate">
                  Voucher Saya
                </span>
                <span className="text-[10.5px] font-extrabold text-[#044B2F] whitespace-nowrap">
                  {memberSummary?.activeVouchers ?? 0} Aktif
                </span>
              </Link>
              <Link to="/vouchers" className="px-1 flex flex-col items-center gap-1 min-w-0">
                <QrCode className="w-5 h-5 text-[#044B2F]" />
                <span className="text-[8.5px] text-slate-500 font-medium leading-tight truncate">
                  Riwayat Klaim
                </span>
                <span className="text-[10.5px] font-extrabold text-slate-900 whitespace-nowrap">
                  {memberSummary?.totalClaims ?? 0} Kali
                </span>
              </Link>
              <Link to="/favorites" className="px-1 flex flex-col items-center gap-1 min-w-0">
                <Heart className="w-5 h-5 text-[#044B2F]" />
                <span className="text-[8.5px] text-slate-500 font-medium leading-tight truncate">
                  Favorit
                </span>
                <span className="text-[10.5px] font-extrabold text-slate-900 whitespace-nowrap">
                  {memberSummary?.favoritesCount ?? 0}
                </span>
              </Link>
              <Link to="/account" className="px-1 flex flex-col items-center gap-1 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#FFF4C4] border border-[#F5B700] flex items-center justify-center">
                  <Star className="w-3 h-3 fill-[#F5B700] text-[#F5B700]" />
                </span>
                <span className="text-[8.5px] text-slate-500 font-medium leading-tight truncate">
                  Poin Gratoz
                </span>
                <span className="text-[10.5px] font-extrabold text-[#044B2F] whitespace-nowrap">
                  {gratozPoints} Poin
                </span>
              </Link>
            </div>
            <Link to="/vouchers" aria-label="Lihat detail voucher" className="pl-1 text-slate-500 shrink-0">
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="px-3.5 pt-3.5 space-y-4">
            {/* Smart Search Bar Pill (Tokopedia + Command Palette) */}
            <button
              type="button"
              onClick={() => openCommandPalette()}
              className="gratoz-press w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 shadow-2xs text-left cursor-pointer transition"
            >
              <Search className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              <span className="flex-1 min-w-0 text-xs font-medium text-slate-400 truncate">
                Cari makanan, hiburan, mitra...
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-[#0B7A4B] text-[10px] font-extrabold shrink-0">
                Cari Cerdas
              </span>
            </button>

            {/* Middle Compact 3-Banner Carousel (Logged-in Members Only — fixed 112px height) */}
            <div className="space-y-1.5">
              <div
                className="h-[112px] rounded-2xl overflow-hidden shadow-sm touch-pan-y select-none"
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
                    if (Math.abs(diff) > 36 && activeMemberMobileSlides.length > 1) {
                      const total = activeMemberMobileSlides.length;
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
                  className="flex h-[112px] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: `translateX(-${safeMemberBannerIdx * 100}%)` }}
                >
                  {activeMemberMobileSlides.map((slide) => {
                    if (slide.display_mode === 'image' && slide.image_url) {
                      return <UploadedImageBanner key={slide.id} banner={slide} variant="member" />;
                    }
                    if (slide.template_key === 'member_main' || slide.template_key === 'main') {
                      return <MemberPromoHeroBanner key={slide.id} banner={slide} />;
                    }
                    if (slide.template_key === 'food') {
                      return <MemberFoodCompactBanner key={slide.id} banner={slide} />;
                    }
                    if (slide.template_key === 'fun') {
                      return <MemberFunCompactBanner key={slide.id} banner={slide} />;
                    }
                    return (
                      <div key={slide.id} className="w-full h-[112px] shrink-0">
                        <BlendedHeroBanner banner={dbBannerToHeroItem(slide)} variant="mobile" />
                      </div>
                    );
                  })}
                </div>
              </div>

              {activeMemberMobileSlides.length > 1 && (
                <div className="flex justify-center gap-1.5">
                  {activeMemberMobileSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Banner ${idx + 1}`}
                      onClick={() => setMobileBannerIndex(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        safeMemberBannerIdx === idx ? 'w-1.5 bg-[#044B2F]' : 'w-1.5 bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Jelajahi Kategori — Single Horizontal Row Strip */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[14.5px] font-extrabold text-slate-900">Jelajahi Kategori</h2>
                <Link
                  to="/categories"
                  className="text-xs font-bold text-[#0B7A4B] inline-flex items-center gap-0.5"
                >
                  <span>Lihat Semua</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="gratoz-snap-x flex gap-2 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pb-1">
                {orderedCats.map((cat) => {
                  const isActive = cat.status === 'active';
                  const lbl = MEMBER_CAT_LABEL[cat.slug] || cat.name;
                  const inner = (
                    <>
                      <div className={`w-8 h-8 flex items-center justify-center ${isActive ? '' : 'grayscale opacity-55'}`}>
                        <BlueprintCategoryIcon slug={cat.slug} size={28} />
                      </div>
                      <span className="text-[8px] font-extrabold text-slate-900 leading-[1.1] text-center line-clamp-2 min-h-[18px] flex items-center justify-center">
                        {lbl}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[7.5px] font-extrabold whitespace-nowrap ${
                          isActive
                            ? 'bg-[#0B7A4B] text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isActive ? 'Aktif' : 'Segera Hadir'}
                      </span>
                    </>
                  );

                  if (isActive) {
                    return (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        className="gratoz-press w-[68px] shrink-0 rounded-2xl px-1.5 py-2 bg-gradient-to-b from-[#FFFCEB] to-[#EFFAF3] border border-[#DFD89E] shadow-2xs flex flex-col items-center gap-1"
                      >
                        {inner}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setComingSoonCategory(cat)}
                      className="gratoz-press w-[68px] shrink-0 rounded-2xl px-1.5 py-2 bg-white border border-slate-200/80 shadow-2xs flex flex-col items-center gap-1 cursor-pointer"
                    >
                      {inner}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Penawaran Terdekat — 2-Column Progress Bar Cards matching Reference */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="text-[14.5px] font-extrabold text-slate-900 truncate shrink-0">
                    Penawaran Terdekat
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#0B7A4B] text-[10px] font-bold truncate max-w-[116px]">
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">
                      {isRealtimeActive
                        ? locationLabel
                        : city === 'Semua Kota'
                        ? 'Semua'
                        : city}
                    </span>
                  </span>
                </div>
                <Link
                  to="/category/food"
                  className="text-xs font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 shrink-0"
                >
                  <span>Lihat Semua</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {loading ? (
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pb-1">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="w-[184px] shrink-0">
                      <OfferCardSkeleton />
                    </div>
                  ))}
                </div>
              ) : offers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-800">Belum ada penawaran di area ini</p>
                  <button
                    type="button"
                    onClick={() => setCity('Semua Kota')}
                    className="px-3.5 py-1.5 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                  >
                    Tampilkan Semua Tempat
                  </button>
                </div>
              ) : (
                <div className="gratoz-snap-x flex gap-2.5 overflow-x-auto no-scrollbar scroll-px-3.5 -mx-3.5 px-3.5 pb-1">
                  {offers.slice(0, 12).map((offer) => (
                    <div key={offer.id} className="w-[184px] shrink-0 gratoz-snap-item flex flex-col">
                      <OfferCard
                        offer={offer}
                        layout="member_card"
                        onToggleFavorite={handleToggleFavorite}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Cream Partner Recruitment / Portal Banner (adapts cleanly per role) */}
            {(() => {
              const isAdmin = user.role === 'admin' || user.role === 'superadmin';
              const isOwner = user.role === 'partner_owner';
              const isStaff = user.role === 'partner_staff';
              const isMarketing = user.role === 'marketing';
              const isManagement = user.role === 'management';
              const targetHref = isAdmin
                ? '/admin'
                : isMarketing
                ? '/marketing'
                : isManagement
                ? '/management'
                : '/business';
              const bannerHeading = isAdmin ? (
                <>
                  Kembali ke Portal
                  <br />
                  Admin Operasional
                </>
              ) : isMarketing ? (
                <>
                  Kembali ke Portal
                  <br />
                  Marketing &amp; Partnership
                </>
              ) : isManagement ? (
                <>
                  Kembali ke Portal
                  <br />
                  Executive Management
                </>
              ) : isOwner ? (
                <>
                  Kelola Usaha Anda
                  <br />
                  di GRATOZ Business
                </>
              ) : isStaff ? (
                <>
                  Portal Operasional
                  <br />
                  Staff Mitra GRATOZ
                </>
              ) : (
                <>
                  Ajak Usaha Anda
                  <br />
                  Bergabung Jadi Mitra GRATOZ
                </>
              );
              const bannerSubtitle = isAdmin
                ? 'Verifikasi program, kelola mitra, pantau voucher, transaksi, dan layanan GRATOZ.'
                : isMarketing
                ? 'Kelola prospek calon mitra, mitra aktif, sebaran kota, dan kampanye promosi.'
                : isManagement
                ? 'Pantau KPI eksekutif, performa FOOD vs FUN, dan keputusan strategis.'
                : isOwner
                ? 'Pantau performa, kelola menu gratis/berbayar, penawaran, dan validasi cabang.'
                : isStaff
                ? 'Scan & validasi voucher member serta pantau riwayat layanan cabang hari ini.'
                : 'Berikan manfaat gratis, jangkau lebih banyak pelanggan, dan tumbuh bersama.';
              const bannerCta = isAdmin
                ? 'Dashboard Admin'
                : isMarketing
                ? 'Portal Marketing'
                : isManagement
                ? 'Portal Exec'
                : isOwner
                ? 'Dashboard Mitra'
                : isStaff
                ? 'Portal Staf'
                : 'Daftar Mitra';

              return (
                <section className="rounded-2xl bg-gradient-to-r from-[#FFF9E6] via-[#FFF6D6] to-[#FFF1C4] border border-[#F5E3AC]/90 px-3 py-3 shadow-xs flex items-center gap-2.5">
                  {isAdmin ? (
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0D8E52] to-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                  ) : (
                    <StorefrontPartnerEmblem className="w-11 h-11 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[11.5px] font-extrabold leading-[1.22] tracking-tight text-slate-900">
                      {bannerHeading}
                    </h3>
                    <p className="text-[9.5px] leading-[1.3] text-slate-600 mt-1">
                      {bannerSubtitle}
                    </p>
                  </div>
                  <Link
                    to={targetHref}
                    className="gratoz-press inline-flex items-center gap-0.5 px-3 py-2 rounded-full bg-gradient-to-b from-[#0D7E52] to-[#044B2F] text-white font-bold text-[11px] shadow-sm shrink-0 whitespace-nowrap"
                  >
                    <span>{bannerCta}</span>
                    <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </Link>
                </section>
              );
            })()}
          </div>

          <ComingSoonModal
            category={comingSoonCategory}
            onClose={() => setComingSoonCategory(null)}
          />
        </div>
      );
    }

    return (
      <div className="px-3.5 py-3 space-y-4">
        {/* Auto-sliding 3-Banner Carousel (Slide 1 matches Blueprint Image 1) */}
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
                if (Math.abs(diff) > 36 && activeMobileSlides.length > 1) {
                  const total = activeMobileSlides.length;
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
              style={{ transform: `translateX(-${safeMobileBannerIdx * 100}%)` }}
            >
              {activeMobileSlides.map((slide) => {
                if (slide.display_mode === 'image' && slide.image_url) {
                  return <UploadedImageBanner key={slide.id} banner={slide} variant="mobile" />;
                }
                if (slide.template_key === 'main') {
                  return <MainBlueprintHeroBanner key={slide.id} />;
                }
                return (
                  <BlendedHeroBanner
                    key={slide.id}
                    banner={dbBannerToHeroItem(slide)}
                    variant="mobile"
                  />
                );
              })}
            </div>
          </div>

          {activeMobileSlides.length > 1 && (
            <div className="flex justify-center gap-1.5">
              {activeMobileSlides.map((slide, idx) => {
                const item = dbBannerToHeroItem(slide);
                return (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`Banner ${idx + 1}`}
                    onClick={() => setMobileBannerIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      safeMobileBannerIdx === idx ? `w-1.5 ${item.dotColor}` : 'w-1.5 bg-slate-300'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Pilih Kategori Manfaat (4 + 3 colorful icon grid matching Image 1) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-extrabold text-slate-900">Pilih Kategori Manfaat</h2>
            <Link
              to="/categories"
              className="text-xs font-bold text-[#0B7A4B] inline-flex items-center gap-0.5"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {categories.length > 0 ? (
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                {row1Cats.map(renderBlueprintCatTile)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {row2Cats.map(renderBlueprintCatTile)}
              </div>
              {extraCats.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {extraCats.map(renderBlueprintCatTile)}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonBox key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          )}
        </section>

        {/* Search Input opening Tokopedia-style Command Palette */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            openCommandPalette(mobileSearch.trim());
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={mobileSearch}
            onFocus={() => openCommandPalette(mobileSearch)}
            onChange={(e) => setMobileSearch(e.target.value)}
            placeholder="Cari menu, mitra, atau ketik perintah cepat..."
            className="w-full pl-10 pr-24 py-2.5 rounded-2xl bg-white border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
          />
          <button
            type="button"
            onClick={() => openCommandPalette(mobileSearch)}
            className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-emerald-50 text-[#0B7A4B] text-[10px] font-extrabold cursor-pointer"
          >
            Cari Cerdas
          </button>
        </form>

        {/* Horizontal Popular Offer Carousels matching Blueprint Image 1 */}
        <section ref={feedSectionRef} className="space-y-4 scroll-mt-16">
          <div className="gratoz-snap-x flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
              {isRealtimeActive ? `Terdekat • ${locationLabel}` : 'Terdekat'}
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

          {renderHorizontalOfferSection('Penawaran FOOD Terpopuler', foodOffers, 'food')}
          {renderHorizontalOfferSection('Penawaran FUN Terpopuler', funOffers, 'fun')}
        </section>

        {/* CU-01 Mobile Partner Recruitment Banner (Matches Reference Image 1) */}
        <section className="rounded-2xl bg-gradient-to-r from-[#FFF9E6] via-[#FFF6D6] to-[#FFF1C4] border border-[#F5E3AC]/90 px-3 py-3 shadow-xs flex items-center gap-2.5">
          <StorefrontPartnerEmblem className="w-11 h-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <h3 className="text-[11.5px] font-extrabold leading-[1.22] tracking-tight text-slate-900">
              Ajak Usaha Anda
              <br />
              Bergabung Jadi Mitra GRATOZ
            </h3>
            <p className="text-[9.5px] leading-[1.3] text-slate-600 mt-1">
              Berikan manfaat gratis, jangkau lebih banyak pelanggan, dan tumbuh bersama.
            </p>
          </div>
          <Link
            to={user ? '/business' : '/register'}
            className="gratoz-press inline-flex items-center gap-0.5 px-3 py-2 rounded-full bg-gradient-to-b from-[#0D7E52] to-[#044B2F] hover:from-[#0B7A4B] hover:to-[#033A24] text-white font-bold text-[11px] shadow-sm shrink-0 whitespace-nowrap"
          >
            <span>Daftar Mitra</span>
            <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </Link>
        </section>

        <ComingSoonModal
          category={comingSoonCategory}
          onClose={() => setComingSoonCategory(null)}
        />
      </div>
    );
  }

  // DESKTOP WEB LAYOUT
  const extraDesktopSlides = activeDesktopSlides.filter((b) => b.template_key !== 'main');
  const totalDesktopSlides = 1 + extraDesktopSlides.length;
  const activeSlideIdx = safeDesktopBannerIdx % totalDesktopSlides;
  const desktopFoodOffers = offers.filter((o) => o.category?.slug === 'food');
  const desktopFunOffers = offers.filter((o) => o.category?.slug === 'fun');
  const desktopOrderedCats = sortCategoriesActiveFirst(categories, [
    'food',
    'fun',
    'care',
    'daily',
    'services',
    'travel',
    'learn-events',
  ]);

  const isAdminUser = user?.role === 'admin' || user?.role === 'superadmin';
  const isOwnerUser = user?.role === 'partner_owner';
  const isStaffUser = user?.role === 'partner_staff';
  const isMarketingUser = user?.role === 'marketing';
  const isManagementUser = user?.role === 'management';
  const desktopRoleBadgeLabel = isOwnerUser
    ? 'Mitra'
    : isStaffUser
    ? 'Kasir'
    : isAdminUser
    ? 'Admin'
    : isMarketingUser
    ? 'Marketing'
    : isManagementUser
    ? 'Management'
    : 'Member';
  const ctaTargetHref = isAdminUser
    ? '/admin'
    : isMarketingUser
    ? '/marketing'
    : isManagementUser
    ? '/management'
    : user
    ? '/business'
    : '/register';
  const ctaTitle = isAdminUser
    ? 'Pusat Kontrol Operasional GRATOZ'
    : isMarketingUser
    ? 'Dashboard Marketing & Partnership'
    : isManagementUser
    ? 'Dashboard Executive Management'
    : isOwnerUser
    ? 'Kelola Gerai & Penawaran Anda'
    : isStaffUser
    ? 'Validasi Voucher Cabang Anda'
    : 'Ajak Usaha Anda Bergabung Jadi Mitra GRATOZ';
  const ctaDesc = isAdminUser
    ? 'Moderasi penawaran mitra, pantau voucher, tangani tiket bantuan, dan kelola kategori.'
    : isMarketingUser
    ? 'Tindak lanjuti prospek mitra, relasi aktif, dan pantau kampanye promosi.'
    : isManagementUser
    ? 'Pantau pertumbuhan member, performa FOOD vs FUN, dan keputusan strategis.'
    : isOwnerUser
    ? 'Atur kuota promo, kelola menu gratis & berbayar, serta unduh QR profil mitra.'
    : isStaffUser
    ? 'Scan QR voucher member, konfirmasi penyerahan manfaat, dan cek riwayat hari ini.'
    : 'Berikan manfaat gratis, jangkau lebih banyak pelanggan, dan tumbuh bersama.';
  const ctaButtonLabel = isAdminUser
    ? 'Dashboard Admin'
    : isMarketingUser
    ? 'Dashboard Marketing'
    : isManagementUser
    ? 'Portal Management'
    : isOwnerUser
    ? 'Dashboard Mitra'
    : isStaffUser
    ? 'Portal Staff Mitra'
    : 'Daftar Mitra';

  // DEDICATED LOGGED-IN DESKTOP MEMBER HOME (Matches Desktop Member Reference Mockup)
  if (user) {
    const gratozPoints = (memberSummary?.usedVouchers ?? 0) * 50;
    const memberDesktopCats = sortCategoriesActiveFirst(categories, MEMBER_CAT_ORDER);
    const memberSlides = activeMemberMobileSlides;
    const totalMemberSlides = Math.max(1, memberSlides.length);
    const activeMemberSlideIdx = desktopBannerIndex % totalMemberSlides;

    return (
      <div className="max-w-7xl mx-auto px-6 py-5 space-y-6 w-full">
        {/* Top Greeting Hero + Floating 4-Column White Stats Bar */}
        <div className="relative">
          <section
            className="relative rounded-[28px] overflow-hidden min-h-[178px] px-10 pt-5 pb-12 text-white shadow-sm flex items-center"
            style={{
              background:
                'linear-gradient(115deg, #025233 0%, #066F45 50%, #035436 100%)',
            }}
          >
            {/* Layered emerald S-wave & sweeping bright golden-yellow wave at right */}
            <svg
              viewBox="0 0 1200 180"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M0 78C145 12 315 24 495 58C680 94 865 62 1060 22C1125 9 1168 12 1200 22V180H0V78Z"
                fill="#0D965A"
                fillOpacity="0.42"
              />
              <path
                d="M0 105C180 58 370 112 585 84C760 61 955 18 1200 42V180H0V105Z"
                fill="#044D30"
                fillOpacity="0.55"
              />
              <path
                d="M845 180C945 152 1065 112 1200 58V180H845Z"
                fill="#F5B700"
              />
              <path
                d="M935 180C1025 156 1115 126 1200 84V180H935Z"
                fill="#FFD23F"
              />
            </svg>

            {/* Left corner white rounded hamburger button opening member drawer */}
            <button
              type="button"
              onClick={() => setMemberDrawerOpen((v) => !v)}
              aria-label="Buka menu cepat"
              className="absolute top-3.5 left-3.5 z-20 w-10 h-10 rounded-full bg-white hover:bg-emerald-50 text-[#044B2F] shadow-md flex items-center justify-center cursor-pointer transition"
            >
              {memberDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5 stroke-[2.4]" />}
            </button>

            {/* Greeting Typography */}
            <div className="relative z-10 pl-8 pr-[260px] space-y-1 max-w-3xl">
              <p className="text-[13.5px] font-medium text-emerald-100/95">
                Pengen Gratis, buka Gratoz
              </p>
              <p className="text-[22px] font-bold text-white leading-tight">
                Selamat Datang,
              </p>
              <div className="flex items-center gap-3 flex-wrap pt-0.5">
                <h1 className="text-[36px] font-extrabold tracking-tight text-white leading-none">
                  {user.name}
                </h1>
                <span className="px-4 py-1 rounded-full bg-[#FFD23F] text-[#044B2F] text-[13px] font-extrabold shadow-xs">
                  {desktopRoleBadgeLabel}
                </span>
              </div>
            </div>

            {/* Golden spark rays next to food plate */}
            <svg
              width="34"
              height="44"
              viewBox="0 0 34 44"
              fill="none"
              className="absolute right-[268px] top-6 z-10 text-[#FFD23F] pointer-events-none"
              aria-hidden="true"
            >
              <path d="M12 4L24 14" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
              <path d="M4 22L22 22" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
              <path d="M10 39L24 30" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
            </svg>

            {/* Right circular dish cutout */}
            <div
              className="gratoz-dish-float absolute right-14 top-1/2 -translate-y-[52%] z-10 w-[184px] h-[184px] pointer-events-none select-none"
              style={{ filter: 'drop-shadow(0 16px 26px rgba(2, 46, 28, 0.42))' }}
            >
              <div
                aria-hidden="true"
                className="gratoz-dish-ring-spin absolute -inset-[6px] rounded-full border-[2px] border-dashed border-[#FFD23F]/70"
              />
              <img
                src="/images/member-greeting-dish.png"
                alt="Menu spesial GRATOZ"
                className="gratoz-dish-spin relative w-full h-full object-contain rounded-full"
              />
            </div>
          </section>

          {/* Floating 4-Column White Quick Stats Card */}
          <div className="-mt-8 mx-10 relative z-20 bg-white rounded-2xl border border-slate-200/80 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.2)] px-6 py-4 flex items-center">
            <div className="grid grid-cols-4 flex-1 divide-x divide-slate-200">
              <Link
                to="/vouchers"
                className="px-4 flex items-center justify-center gap-3 hover:opacity-85 transition min-w-0"
              >
                <Ticket className="w-8 h-8 text-[#044B2F] shrink-0 stroke-[1.9]" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-slate-500 leading-tight truncate">
                    Voucher Saya
                  </p>
                  <p className="text-[19px] font-extrabold text-[#044B2F] leading-tight whitespace-nowrap">
                    {memberSummary?.activeVouchers ?? 0} Aktif
                  </p>
                </div>
              </Link>

              <Link
                to="/vouchers"
                className="px-4 flex items-center justify-center gap-3 hover:opacity-85 transition min-w-0"
              >
                <QrCode className="w-8 h-8 text-[#044B2F] shrink-0 stroke-[1.9]" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-slate-500 leading-tight truncate">
                    Riwayat Klaim
                  </p>
                  <p className="text-[19px] font-extrabold text-slate-900 leading-tight whitespace-nowrap">
                    {memberSummary?.totalClaims ?? 0} Kali
                  </p>
                </div>
              </Link>

              <Link
                to="/favorites"
                className="px-4 flex items-center justify-center gap-3 hover:opacity-85 transition min-w-0"
              >
                <Heart className="w-8 h-8 text-[#044B2F] shrink-0 stroke-[1.9]" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-slate-500 leading-tight truncate">
                    Favorit
                  </p>
                  <p className="text-[19px] font-extrabold text-slate-900 leading-tight whitespace-nowrap">
                    {memberSummary?.favoritesCount ?? 0}
                  </p>
                </div>
              </Link>

              <Link
                to="/account"
                className="px-4 flex items-center justify-center gap-3 hover:opacity-85 transition min-w-0"
              >
                <span className="w-8 h-8 rounded-full bg-[#FFF4C4] border-[2px] border-[#F5B700] flex items-center justify-center shrink-0">
                  <Star className="w-4.5 h-4.5 fill-[#F5B700] text-[#F5B700]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-slate-500 leading-tight truncate">
                    Poin Gratoz
                  </p>
                  <p className="text-[19px] font-extrabold text-[#044B2F] leading-tight whitespace-nowrap">
                    {gratozPoints} Poin
                  </p>
                </div>
              </Link>
            </div>

            <Link
              to="/vouchers"
              aria-label="Lihat semua voucher"
              className="pl-3 text-slate-700 hover:text-[#044B2F] shrink-0 transition"
            >
              <ChevronRight className="w-5 h-5 stroke-[2.4]" />
            </Link>
          </div>
        </div>

        {/* Desktop Member Drawer Portal (triggered by hero hamburger button) */}
        {typeof document !== 'undefined' &&
          createPortal(
            <div
              inert={!memberDrawerOpen}
              className={`fixed inset-0 z-50 transition-opacity duration-300 ${
                memberDrawerOpen
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none'
              }`}
            >
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setMemberDrawerOpen(false)}
                className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
              />
              <aside
                className={`relative z-10 h-full w-[300px] max-w-[85vw] bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  memberDrawerOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
              >
                <div
                  className="p-5 text-white space-y-3 shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #0D9460 0%, #066B44 55%, #044B2F 100%)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/15">
                    <GratozLogo dark mini />
                    <button
                      type="button"
                      onClick={() => setMemberDrawerOpen(false)}
                      aria-label="Tutup sidebar"
                      className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-white/20 ring-2 ring-[#FFD23F] flex items-center justify-center font-extrabold text-lg overflow-hidden shrink-0">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-extrabold text-sm leading-tight truncate">{user.name}</p>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#044B2F] text-[9px] font-extrabold">
                          {desktopRoleBadgeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-100 truncate">
                        {user.member_number || user.email || user.phone}
                      </p>
                    </div>
                  </div>
                </div>
                <nav className="flex-1 overflow-y-auto p-3 space-y-1 text-xs font-bold">
                  <Link to="/" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl bg-emerald-50 text-[#044B2F] flex items-center gap-3">
                    <Home className="w-4 h-4 text-[#0B7A4B]" />
                    Beranda
                  </Link>
                  <Link to="/categories" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3">
                    <Grid2x2 className="w-4 h-4 text-slate-400" />
                    Jelajahi Kategori
                  </Link>
                  <Link to="/vouchers" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3">
                    <Ticket className="w-4 h-4 text-slate-400" />
                    Voucher Saya ({memberSummary?.activeVouchers ?? 0})
                  </Link>
                  <Link to="/favorites" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3">
                    <Heart className="w-4 h-4 text-slate-400" />
                    Favorit Saya ({memberSummary?.favoritesCount ?? 0})
                  </Link>
                  <Link to="/account" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3">
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    Akun &amp; Bantuan
                  </Link>
                  <div className="my-2 border-t border-slate-100" />
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Portal Mitra &amp; Operasional
                  </p>
                  {(user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin') && (
                    <Link to="/marketing" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition">
                      <Megaphone className="w-4 h-4 text-slate-400 shrink-0" />
                      Marketing &amp; Partnership
                    </Link>
                  )}
                  {(user.role === 'management' || user.role === 'admin' || user.role === 'superadmin') && (
                    <Link to="/management" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition">
                      <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
                      Executive Management
                    </Link>
                  )}
                  {(user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin' || user.role === 'superadmin') && (
                    <Link to="/business" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition">
                      <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                      GRATOZ Business
                    </Link>
                  )}
                  {(user.role === 'admin' || user.role === 'superadmin') && (
                    <Link to="/admin" onClick={() => setMemberDrawerOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center gap-3 transition">
                      <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                      Admin GRATOZ
                    </Link>
                  )}
                </nav>
                <div className="p-3 border-t border-slate-100 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      setMemberDrawerOpen(false);
                      const ok = await confirm({
                        title: 'Keluar dari Akun?',
                        description: 'Anda harus masuk kembali untuk mengakses voucher dan saldo Anda.',
                        confirmLabel: 'Ya, Keluar',
                        cancelLabel: 'Batal',
                        tone: 'danger',
                        icon: 'logout',
                      });
                      if (!ok) return;
                      await logout();
                      navigate('/');
                    }}
                    className="w-full py-2.5 px-3 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <LogOut className="w-4 h-4" />
                    Keluar Akun
                  </button>
                </div>
              </aside>
            </div>,
            document.body
          )}

        {/* Middle Wide Promo Banner Carousel (Dynamic from Admin GRATOZ → Banner Beranda!) */}
        <section
          className="space-y-2.5"
          onMouseEnter={() => setDesktopBannerPaused(true)}
          onMouseLeave={() => setDesktopBannerPaused(false)}
        >
          <div className="relative group/mhero">
            <div className="overflow-hidden rounded-[22px] shadow-sm">
              <div
                className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translateX(-${activeMemberSlideIdx * 100}%)` }}
              >
                {memberSlides.map((slide) => {
                  if (slide.display_mode === 'image' && slide.image_url) {
                    return (
                      <div key={slide.id} className="w-full h-[272px] shrink-0 overflow-hidden bg-slate-900 relative">
                        <BannerLinkWrapper
                          url={slide.link_url || '/category/food'}
                          className="relative block w-full h-full"
                        >
                          <img
                            src={slide.image_url}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-55"
                          />
                          <img
                            src={slide.image_url}
                            alt={slide.title}
                            className="relative z-10 w-full h-full object-contain object-center"
                          />
                        </BannerLinkWrapper>
                      </div>
                    );
                  }
                  if (slide.template_key === 'member_main' || slide.template_key === 'main') {
                    const rawImgUrl = slide.image_url || '/images/member-promo-food.jpg';
                    const isDefaultFoodHero = rawImgUrl === '/images/member-promo-food.jpg';
                    const imgUrl = isDefaultFoodHero
                      ? '/images/desktop-member-promo-wide.jpg'
                      : rawImgUrl;
                    const title = slide.title || 'Nikmati Berbagai Penawaran Gratis';
                    const hl = slide.highlight_text || 'Gratis';
                    const mainTitle = hl && title.includes(hl) ? title.replace(hl, '').trim() : title;
                    return (
                      <BannerLinkWrapper
                        key={slide.id}
                        url={slide.link_url || '/category/food'}
                        className="relative w-full h-[272px] shrink-0 overflow-hidden flex items-center pl-14 pr-8 text-white"
                        style={{
                          background:
                            'linear-gradient(180deg, #06482C 0%, #05452A 50%, #06482C 100%)',
                        }}
                      >
                        {/* Wide balanced food feast anchored right so the center never looks empty */}
                        <img
                          src={imgUrl}
                          alt={title}
                          className={
                            isDefaultFoodHero
                              ? 'absolute inset-y-0 right-0 h-full w-[70%] xl:w-[71%] object-cover object-[right_68%] pointer-events-none select-none'
                              : 'absolute inset-y-0 right-0 h-full w-auto max-w-[68%] object-contain object-right pointer-events-none select-none'
                          }
                          style={{
                            WebkitMaskImage:
                              'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.72) 8%, #000000 18%, #000000 100%)',
                            maskImage:
                              'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.72) 8%, #000000 18%, #000000 100%)',
                          }}
                        />
                        <svg
                          width="30"
                          height="40"
                          viewBox="0 0 32 42"
                          fill="none"
                          className="absolute left-[390px] xl:left-[420px] top-10 z-10 hidden lg:block text-[#FFD23F] pointer-events-none"
                          aria-hidden="true"
                        >
                          <path d="M12 4L22 14" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
                          <path d="M4 21L19 21" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
                          <path d="M10 37L21 29" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
                        </svg>
                        <div className="relative z-10 max-w-[340px] lg:max-w-[360px] xl:max-w-[385px] space-y-2.5">
                          <p className="text-[34px] xl:text-[36px] font-extrabold leading-[1.08] tracking-tight text-white">
                            {mainTitle}
                          </p>
                          <span className="inline-block px-6 py-1.5 rounded-2xl bg-[#FFD23F] text-[#044B2F] text-[34px] xl:text-[36px] font-black leading-none -rotate-2 shadow-sm">
                            {hl}
                          </span>
                        </div>
                      </BannerLinkWrapper>
                    );
                  }
                  return (
                    <div key={slide.id} className="w-full shrink-0 [&>*]:!rounded-none [&>*]:!shadow-none">
                      <BlendedHeroBanner banner={dbBannerToHeroItem(slide)} variant="desktop" />
                    </div>
                  );
                })}
              </div>
            </div>

            {totalMemberSlides > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Banner sebelumnya"
                  onClick={() =>
                    setDesktopBannerIndex((prev) => (prev - 1 + totalMemberSlides) % totalMemberSlides)
                  }
                  className="opacity-0 group-hover/mhero:opacity-100 focus:opacity-100 transition-opacity absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#044B2F] shadow-md flex items-center justify-center cursor-pointer z-20"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Banner berikutnya"
                  onClick={() =>
                    setDesktopBannerIndex((prev) => (prev + 1) % totalMemberSlides)
                  }
                  className="opacity-0 group-hover/mhero:opacity-100 focus:opacity-100 transition-opacity absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#044B2F] shadow-md flex items-center justify-center cursor-pointer z-20"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {totalMemberSlides > 1 && (
            <div className="flex justify-center gap-2">
              {memberSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Banner promo ${idx + 1}`}
                  onClick={() => setDesktopBannerIndex(idx)}
                  className={`h-2 w-2 rounded-full transition-all cursor-pointer ${
                    idx === activeMemberSlideIdx ? 'bg-[#065F3B] scale-110' : 'bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          )}
        </section>

        {/* Jelajahi Kategori (7 cards 1 row — FOOD & FUN both read live DB status!) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[21px] font-extrabold text-slate-900 tracking-tight">
              Jelajahi Kategori
            </h2>
            <Link
              to="/categories"
              className="text-[13px] font-extrabold text-[#044B2F] hover:text-[#0B7A4B] inline-flex items-center gap-0.5 underline underline-offset-2 shrink-0"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-4 h-4 stroke-[2.4]" />
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-3">
            {memberDesktopCats.map((cat) => {
              const isActive = cat.status === 'active';
              const lbl = MEMBER_CAT_LABEL[cat.slug] || cat.name;

              if (isActive) {
                return (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="gratoz-press rounded-2xl px-2 py-3.5 flex flex-col items-center justify-center gap-2 transition hover:-translate-y-0.5 shadow-2xs hover:shadow-md bg-gradient-to-b from-[#F4FCF7] to-[#E9F8EF] border-[1.5px] border-[#0B7A4B]/45"
                  >
                    <div className="h-11 flex items-center justify-center">
                      <BlueprintCategoryIcon slug={cat.slug} size={42} />
                    </div>
                    <span className="text-[12.5px] font-extrabold text-slate-900 leading-tight text-center uppercase">
                      {lbl}
                    </span>
                    <span className="px-4 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-2xs bg-[#19B768]">
                      Aktif
                    </span>
                  </Link>
                );
              }

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setComingSoonCategory(cat)}
                  className="gratoz-press rounded-2xl px-2 py-3.5 bg-[#EFF2F3] hover:bg-white border border-slate-200/75 hover:border-slate-300 flex flex-col items-center justify-center gap-2 transition cursor-pointer"
                >
                  <div className="h-11 flex items-center justify-center grayscale opacity-55">
                    <BlueprintCategoryIcon slug={cat.slug} size={42} />
                  </div>
                  <span className="text-[11.5px] font-extrabold text-slate-800 leading-tight text-center uppercase line-clamp-1">
                    {lbl}
                  </span>
                  <span className="px-3 py-0.5 rounded-full text-[10.5px] font-bold bg-[#E1E5E8] text-slate-600 whitespace-nowrap">
                    Segera Hadir
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Penawaran Terdekat (2-Column Horizontal Cards matching Reference Mockup!) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[21px] font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <span>Penawaran Terdekat</span>
              {isRealtimeActive && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[11px] font-bold">
                  GPS: {locationLabel}
                </span>
              )}
            </h2>
            <Link
              to="/category/food"
              className="text-[13px] font-extrabold text-[#044B2F] hover:text-[#0B7A4B] inline-flex items-center gap-0.5 underline underline-offset-2 shrink-0"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-4 h-4 stroke-[2.4]" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <ListRowSkeleton key={i} />
              ))}
            </div>
          ) : offers.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
              <p className="font-bold text-slate-800 text-sm">
                Belum ada penawaran di &ldquo;{city}&rdquo;
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={enableRealtimeLocation}
                  className="px-4 py-2 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Terdekat
                </button>
                <button
                  type="button"
                  onClick={() => setCity('Semua Kota')}
                  className="px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Semua Tempat
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {offers.slice(0, 6).map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="desktop_member_row"
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>

        {/* Compact Portal / Mitra CTA Banner (Preserves Dashboard Admin / Mitra / Marketing / Management access!) */}
        <section className="rounded-3xl bg-gradient-to-r from-[#FFF9E3] via-[#FFF4CE] to-[#FFF9E3] border border-[#F3DFA0] px-7 py-5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <StorefrontPartnerEmblem className="w-14 h-14 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-[17px] font-extrabold text-slate-900 leading-tight">
                {ctaTitle}
              </h3>
              <p className="text-xs text-slate-700 mt-0.5 leading-snug">{ctaDesc}</p>
            </div>
          </div>
          <Link
            to={ctaTargetHref}
            className="gratoz-press px-6 py-2.5 rounded-full bg-gradient-to-b from-[#0E8352] to-[#065F3B] hover:from-[#0B7A4B] hover:to-[#044B2F] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shrink-0 transition"
          >
            <span>{ctaButtonLabel}</span>
            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          </Link>
        </section>

        <ComingSoonModal
          category={comingSoonCategory}
          onClose={() => setComingSoonCategory(null)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-7 w-full">
      {/* Desktop Hero Carousel matching Reference Artwork */}
      <section
        className="space-y-3"
        onMouseEnter={() => setDesktopBannerPaused(true)}
        onMouseLeave={() => setDesktopBannerPaused(false)}
      >
        <div className="relative group/hero">
          <div className="overflow-hidden rounded-3xl shadow-[0_14px_34px_-14px_rgba(4,75,47,0.45)]">
            <div
              className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${activeSlideIdx * 100}%)` }}
            >
              <div className="w-full shrink-0 [&>*]:!h-[312px] [&>*]:!rounded-none [&>*]:!shadow-none">
                <DesktopMainHeroBanner />
              </div>
              {extraDesktopSlides.map((slide) => (
                <div
                  key={slide.id}
                  className="w-full shrink-0 [&>*]:!h-[312px] [&>*]:!rounded-none [&>*]:!shadow-none"
                >
                  {slide.display_mode === 'image' && slide.image_url ? (
                    <UploadedImageBanner banner={slide} variant="desktop" />
                  ) : (
                    <BlendedHeroBanner banner={dbBannerToHeroItem(slide)} variant="desktop" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {totalDesktopSlides > 1 && (
            <>
              <button
                type="button"
                aria-label="Banner sebelumnya"
                onClick={() =>
                  setDesktopBannerIndex((prev) => (prev - 1 + totalDesktopSlides) % totalDesktopSlides)
                }
                className="opacity-0 group-hover/hero:opacity-100 focus:opacity-100 transition-opacity absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#044B2F] shadow-md flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Banner berikutnya"
                onClick={() =>
                  setDesktopBannerIndex((prev) => (prev + 1) % totalDesktopSlides)
                }
                className="opacity-0 group-hover/hero:opacity-100 focus:opacity-100 transition-opacity absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#044B2F] shadow-md flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Dot Indicators */}
        {totalDesktopSlides > 1 && (
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: totalDesktopSlides }).map((_, idx) => {
              const active = idx === activeSlideIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Tampilkan banner ${idx + 1}`}
                  onClick={() => setDesktopBannerIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    active ? 'w-5 bg-[#065F3B]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Pilih Kategori Manfaat (7 cards row — Food & FUN both Active!) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-extrabold text-slate-900 tracking-tight">
            Pilih Kategori Manfaat
          </h2>
          <Link
            to="/categories"
            className="text-[13px] font-bold text-[#0B7A4B] hover:text-[#044B2F] inline-flex items-center gap-0.5 shrink-0"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-4 h-4 stroke-[2.4]" />
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-3">
          {desktopOrderedCats.map((cat) => {
            const isActive = cat.status === 'active';
            const label = SHORT_CATEGORY_LABEL[cat.slug] || cat.name;

            if (isActive) {
              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="gratoz-press rounded-2xl px-2.5 py-4 flex flex-col items-center justify-center gap-2 transition-all hover:-translate-y-0.5 shadow-2xs hover:shadow-md bg-gradient-to-b from-[#F4FCF7] to-[#E9F8EF] border-[1.5px] border-[#0B7A4B]/45"
                >
                  <div className="h-11 flex items-center justify-center">
                    <BlueprintCategoryIcon slug={cat.slug} size={44} />
                  </div>
                  <span className="text-[14px] font-extrabold text-slate-900 leading-tight text-center">
                    {label}
                  </span>
                  <span className="px-3.5 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-2xs bg-[#19B768]">
                    Aktif
                  </span>
                </Link>
              );
            }

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setComingSoonCategory(cat)}
                className="gratoz-press rounded-2xl px-2.5 py-4 bg-[#F6F8F9] hover:bg-white border border-slate-200/85 hover:border-slate-300 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <div className="h-11 flex items-center justify-center">
                  <BlueprintCategoryIcon slug={cat.slug} size={44} />
                </div>
                <span className="text-[14px] font-extrabold text-slate-900 leading-tight text-center">
                  {label}
                </span>
                <span className="px-3 py-0.5 rounded-full text-[11px] font-bold bg-[#E9EDF1] text-slate-600 whitespace-nowrap">
                  Segera Hadir
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Penawaran FOOD Terpopuler (3 cards) + Partner Recruitment Cream Card */}
      <section className="grid grid-cols-12 gap-5 items-stretch">
        <div className="col-span-9 flex flex-col space-y-3.5 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <span>Penawaran FOOD Terpopuler</span>
              {isRealtimeActive && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[11px] font-bold">
                  GPS: {locationLabel}
                </span>
              )}
            </h2>
            <Link
              to="/category/food"
              className="text-[13px] font-bold text-[#0B7A4B] hover:text-[#044B2F] inline-flex items-center gap-0.5 shrink-0"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-4 h-4 stroke-[2.4]" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-3 gap-4 flex-1">
              {[1, 2, 3].map((i) => (
                <OfferCardSkeleton key={i} />
              ))}
            </div>
          ) : desktopFoodOffers.length === 0 ? (
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-8 text-center flex flex-col items-center justify-center space-y-3">
              <p className="font-bold text-slate-800 text-sm">
                Belum ada penawaran FOOD di "{city}"
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={enableRealtimeLocation}
                  className="px-4 py-2 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Terdekat
                </button>
                <button
                  type="button"
                  onClick={() => setCity('Semua Kota')}
                  className="px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Semua Tempat
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 flex-1">
              {desktopFoodOffers.slice(0, 3).map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  layout="desktop_home"
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Cream Recruitment / Portal CTA Card */}
        <aside className="col-span-3 rounded-3xl bg-gradient-to-b from-[#FFF9E3] to-[#FFF2C6] border border-[#F3DFA0] p-6 flex flex-col items-center justify-between text-center gap-4 shadow-xs">
          <div className="flex flex-col items-center gap-3 mt-1">
            <StorefrontPartnerEmblem className="w-16 h-16 drop-shadow-2xs" />
            <h3 className="text-[19px] font-extrabold text-slate-900 leading-snug">
              {ctaTitle}
            </h3>
            <p className="text-[12.5px] text-slate-700 leading-relaxed">
              {ctaDesc}
            </p>
          </div>
          <Link
            to={ctaTargetHref}
            className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#0E8352] to-[#065F3B] hover:from-[#0B7A4B] hover:to-[#044B2F] text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md transition"
          >
            <span>{ctaButtonLabel}</span>
            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          </Link>
        </aside>
      </section>

      {/* Penawaran FUN Terpopuler (FUN is already Active in GRATOZ!) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Penawaran FUN Terpopuler</span>
            <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[11px] font-extrabold">
              Aktif
            </span>
          </h2>
          <Link
            to="/category/fun"
            className="text-[13px] font-bold text-violet-700 hover:text-violet-900 inline-flex items-center gap-0.5 shrink-0"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-4 h-4 stroke-[2.4]" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <OfferCardSkeleton key={i} />
            ))}
          </div>
        ) : desktopFunOffers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-violet-200/70 p-8 text-center space-y-2.5">
            <p className="font-bold text-slate-800 text-sm">
              Belum ada penawaran FUN di "{city}"
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={enableRealtimeLocation}
                className="px-4 py-2 rounded-full bg-violet-600 text-white text-xs font-bold cursor-pointer"
              >
                Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCity('Semua Kota')}
                className="px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Semua Tempat
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4">
            {desktopFunOffers.slice(0, 4).map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                layout="desktop_home"
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}
      </section>

      <ComingSoonModal
        category={comingSoonCategory}
        onClose={() => setComingSoonCategory(null)}
      />
    </div>
  );
}
