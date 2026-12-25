export function MarketingHeroArtwork({ className = 'w-[138px] h-[94px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mktMegaBody" x1="10" y1="20" x2="72" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="48%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="mktMegaRim" x1="56" y1="8" x2="80" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="mktShopWall" x1="88" y1="60" x2="144" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="mktBarGrad" x1="142" y1="28" x2="174" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="100%" stopColor="#22C55E" />
        </linearGradient>
        <linearGradient id="mktHandGrad" x1="34" y1="74" x2="84" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="100%" stopColor="#034B2E" />
        </linearGradient>
        <filter id="mktSoftShadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#022C1B" floodOpacity="0.4" />
        </filter>
      </defs>

      {/* Growth Bars & Upward Arrow (back-right) */}
      <g filter="url(#mktSoftShadow)">
        <rect x="142" y="64" width="8" height="22" rx="3" fill="#4ADE80" />
        <rect x="153" y="54" width="8" height="32" rx="3" fill="#FBBF24" />
        <rect x="164" y="42" width="8" height="44" rx="3" fill="url(#mktBarGrad)" />
        <path
          d="M138 56 L151 44 L158 48 L171 30"
          stroke="#FFE169"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M163 29 H172 V38"
          stroke="#FFE169"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* 3D Orange-Gold Megaphone (top-left) */}
      <g transform="translate(8, 2) rotate(-14 48 40)" filter="url(#mktSoftShadow)">
        {/* Handle */}
        <path
          d="M24 46 L29 66 C30 69 34 70 37 68 L39 67 L34 45 Z"
          fill="#C2410C"
        />
        {/* Back tail cap */}
        <rect x="12" y="31" width="12" height="19" rx="5" fill="#EA580C" />
        {/* Cone body */}
        <path
          d="M21 31 L62 12 C64 11 66 12 66 15 L66 64 C66 67 64 68 62 67 L21 50 Z"
          fill="url(#mktMegaBody)"
        />
        {/* Glossy stripe */}
        <path
          d="M26 35 L58 20 L58 26 L26 39 Z"
          fill="#FFFFFF"
          fillOpacity="0.4"
        />
        {/* Front elliptic opening */}
        <ellipse cx="66" cy="39.5" rx="7" ry="27" fill="url(#mktMegaRim)" />
        <ellipse cx="66" cy="39.5" rx="3.5" ry="18" fill="#B45309" />
        {/* Sound wave bursts */}
        <path d="M77 25 L86 19" stroke="#FFE169" strokeWidth="3" strokeLinecap="round" />
        <path d="M79 39 L89 39" stroke="#FFE169" strokeWidth="3" strokeLinecap="round" />
        <path d="M77 53 L86 58" stroke="#FFE169" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Striped Yellow-Orange Mini Storefront (bottom-right) */}
      <g filter="url(#mktSoftShadow)">
        {/* Base shadow ledge */}
        <rect x="85" y="102" width="60" height="6" rx="3" fill="#034B2E" fillOpacity="0.45" />
        {/* Walls */}
        <rect x="90" y="68" width="50" height="36" rx="3" fill="url(#mktShopWall)" />
        {/* Side roof stripe body */}
        <path d="M84 68 L90 52 H140 L146 68 Z" fill="#F59E0B" />
        {/* Alternating white/orange awning stripes */}
        <path d="M92 52 H102 L98 68 H88 Z" fill="#FFFFFF" />
        <path d="M111 52 H121 L120 68 H110 Z" fill="#FFFFFF" />
        <path d="M130 52 H140 L143 68 H133 Z" fill="#FFFFFF" />
        {/* Scalloped awning bottom */}
        <circle cx="90" cy="68" r="6" fill="#EA580C" />
        <circle cx="102" cy="68" r="6" fill="#FDE047" />
        <circle cx="115" cy="68" r="6" fill="#EA580C" />
        <circle cx="127" cy="68" r="6" fill="#FDE047" />
        <circle cx="139" cy="68" r="6" fill="#EA580C" />
        {/* Door & Glowing Window */}
        <rect x="98" y="80" width="14" height="24" rx="2" fill="#0B7A4B" />
        <circle cx="108.5" cy="92" r="1.4" fill="#FFD23F" />
        <rect x="118" y="80" width="16" height="14" rx="2" fill="#34D399" fillOpacity="0.7" stroke="#0B7A4B" strokeWidth="1.5" />
        <path d="M120 82 L127 82 L121 91 Z" fill="#FFFFFF" fillOpacity="0.55" />
      </g>

      {/* Outlined Emerald Handshake Badge (bottom-left) */}
      <g transform="translate(26, 68)" filter="url(#mktSoftShadow)">
        <path
          d="M5 17 L16 8 C19 6 22 6 25 8 L33 15 C36 17 36 21 33 23 L29 27 L34 31 C36 33 35 37 32 38 L29 39 L24 41 C22 42 19 41 18 39 L7 28 C4 25 3 20 5 17 Z"
          fill="url(#mktHandGrad)"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M50 17 L39 8 C36 6 33 6 30 8 L22 15 C19 17 19 21 22 23 L28 28 L33 32 C35 34 38 34 41 32 L48 26 C51 23 52 19 50 17 Z"
          fill="#065F3B"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Cuff sleeves */}
        <path d="M0 24 L8 15 L14 21 L6 30 Z" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M55 24 L47 15 L41 21 L49 30 Z" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
        {/* Clasp lines */}
        <path d="M23 25 L29 30 M26 21 L32 26 M20 29 L25 34" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function KpiStoreSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M5 13 L7.5 6 H24.5 L27 13" stroke="#0B9E4E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 13 C5 15.2 6.8 17 9 17 C11.2 17 13 15.2 13 13 C13 15.2 14.8 17 17 17 C19.2 17 21 15.2 21 13 C21 15.2 22.8 17 25 17 C26.3 17 27 15.7 27 13" stroke="#0B9E4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 16.5 V26 H25 V16.5" stroke="#0B9E4E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="13" y="20" width="6" height="6" rx="1" stroke="#0B9E4E" strokeWidth="2.1" />
    </svg>
  );
}

export function KpiUsersSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="10.5" r="4" stroke="#0284C7" strokeWidth="2.2" />
      <path d="M9.5 25 C9.5 20.8 12.4 18 16 18 C19.6 18 22.5 20.8 22.5 25" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="7.5" cy="13" r="2.8" stroke="#0284C7" strokeWidth="2" />
      <path d="M3.5 24 C3.5 21 5.2 19 7.8 19" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24.5" cy="13" r="2.8" stroke="#0284C7" strokeWidth="2" />
      <path d="M28.5 24 C28.5 21 26.8 19 24.2 19" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function KpiVoucherPercentSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 10 C5 8.9 5.9 8 7 8 H25 C26.1 8 27 8.9 27 10 V13.5 C25.3 13.5 24 14.6 24 16 C24 17.4 25.3 18.5 27 18.5 V22 C27 23.1 26.1 24 25 24 H7 C5.9 24 5 23.1 5 22 V18.5 C6.7 18.5 8 17.4 8 16 C8 14.6 6.7 13.5 5 13.5 V10 Z"
        fill="#FEF3C7"
        stroke="#F59E0B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M12.5 19.5 L19.5 12.5" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="13" cy="13.2" r="1.4" fill="#D97706" />
      <circle cx="19" cy="18.8" r="1.4" fill="#D97706" />
    </svg>
  );
}

export function KpiGrowthBarsSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="19" width="4.5" height="8" rx="1.2" fill="#E11D48" />
      <rect x="13.75" y="14" width="4.5" height="13" rx="1.2" fill="#E11D48" />
      <rect x="21.5" y="10" width="4.5" height="17" rx="1.2" fill="#E11D48" />
      <path d="M6.5 14.5 L13.5 9.5 L18 11.5 L25.5 5.5" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 5.2 H26 V10.2" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiUsersGreenSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="10.5" r="4" stroke="#0B9E4E" strokeWidth="2.2" />
      <path d="M9.5 25 C9.5 20.8 12.4 18 16 18 C19.6 18 22.5 20.8 22.5 25" stroke="#0B9E4E" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="7.5" cy="13" r="2.8" stroke="#0B9E4E" strokeWidth="2" />
      <path d="M3.5 24 C3.5 21 5.2 19 7.8 19" stroke="#0B9E4E" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24.5" cy="13" r="2.8" stroke="#0B9E4E" strokeWidth="2" />
      <path d="M28.5 24 C28.5 21 26.8 19 24.2 19" stroke="#0B9E4E" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function KpiClockBlueSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="10.5" stroke="#0284C7" strokeWidth="2.3" />
      <path d="M16 10.5 V16 L20 18.5" stroke="#0284C7" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiCheckGoldSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="10.5" stroke="#F59E0B" strokeWidth="2.3" />
      <path d="M11.5 16.5 L14.5 19.5 L21 13" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiHandshakeGreenSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M4.5 15 L10.5 9.5 C12 8.2 14.3 8.2 15.8 9.5 L18.5 12" stroke="#0B9E4E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M27.5 15 L21.5 9.5 C20 8.2 17.7 8.2 16.2 9.5 L13.2 12.2 C12.4 13 12.4 14.3 13.2 15.1 C14 15.9 15.3 15.9 16.1 15.1 L18 13.5" stroke="#0B9E4E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 15 L11.5 22 C13 23.4 15.2 23.6 17 22.8 L22.5 20 C24.3 19 25.9 17 27.5 15" stroke="#0B9E4E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 19 L14 22 M14.5 18 L17.5 21 M18 16.5 L21 19.5" stroke="#0B9E4E" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function ProspectClipboardSvg({ className = 'w-10 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 48" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="8" width="34" height="36" rx="6" fill="#0B7A4B" fillOpacity="0.32" stroke="#FFFFFF" strokeWidth="2.8" />
      <rect x="14" y="4" width="14" height="8" rx="3" fill="#FFFFFF" />
      <circle cx="21" cy="21" r="5" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M12.5 35 C12.5 30.2 16.2 27 21 27 C25.8 27 29.5 30.2 29.5 35" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function ProspectStorePlusSvg({ className = 'w-[76px] h-[72px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 82" fill="none" className={className} aria-hidden="true">
      {/* Golden Sparkle Rays Above Awning */}
      <path d="M36 4 L38 12" stroke="#FFE169" strokeWidth="3" strokeLinecap="round" />
      <path d="M23 9 L28 15" stroke="#FFE169" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M49 9 L45 15" stroke="#FFE169" strokeWidth="2.8" strokeLinecap="round" />

      {/* Storefront body */}
      <rect x="14" y="34" width="52" height="36" rx="6" fill="#FFFFFF" stroke="#0B9E4E" strokeWidth="3" />
      {/* Roof awning */}
      <path d="M10 34 L16 18 H64 L70 34 Z" fill="#F59E0B" />
      <path d="M18 18 H28 L24 34 H14 Z" fill="#FFFFFF" />
      <path d="M36 18 H46 L45 34 H35 Z" fill="#FFFFFF" />
      <path d="M54 18 H64 L67 34 H57 Z" fill="#FFFFFF" />
      <circle cx="15" cy="34" r="5.5" fill="#F59E0B" />
      <circle cx="27" cy="34" r="5.5" fill="#FDE047" />
      <circle cx="39" cy="34" r="5.5" fill="#F59E0B" />
      <circle cx="51" cy="34" r="5.5" fill="#FDE047" />
      <circle cx="63" cy="34" r="5.5" fill="#F59E0B" />
      {/* Green door + window cutout */}
      <rect x="24" y="48" width="14" height="22" rx="2.5" fill="#0B7A4B" />
      <rect x="44" y="48" width="14" height="12" rx="2" fill="#D1FAE5" stroke="#0B7A4B" strokeWidth="2" />

      {/* Floating Green Plus Badge */}
      <circle cx="65" cy="60" r="14" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="3" />
      <path d="M65 53 V67 M58 60 H72" stroke="#0B7A4B" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function PartnerStoreCheckOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 44" fill="none" className={className} aria-hidden="true">
      <path d="M5 17 L9 7 H35 L39 17" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17 C5 19.8 7.2 22 10 22 C12.8 22 15 19.8 15 17 C15 19.8 17.2 22 20 22 C22.8 22 25 19.8 25 17 C25 19.8 27.2 22 30 22 C32.8 22 35 19.8 35 17 C35 19.8 37 22 39 20" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 21.5 V36 H25" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="14" y="27" width="8" height="9" rx="1.5" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="34" cy="31" r="8.5" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M30 31.2 L32.8 34 L38 28.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PartnerStoreCheck3DSvg({ className = 'w-[74px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 80" fill="none" className={className} aria-hidden="true">
      <rect x="12" y="34" width="54" height="36" rx="5" fill="#FFFBEB" stroke="#D1FAE5" strokeWidth="2" />
      <path d="M8 34 L14 16 H64 L70 34 Z" fill="#F59E0B" />
      <path d="M18 16 H28 L24 34 H14 Z" fill="#FFFFFF" />
      <path d="M36 16 H46 L45 34 H35 Z" fill="#FFFFFF" />
      <path d="M54 16 H64 L67 34 H57 Z" fill="#FFFFFF" />
      <circle cx="13" cy="34" r="5.5" fill="#F59E0B" />
      <circle cx="25" cy="34" r="5.5" fill="#FDE047" />
      <circle cx="38" cy="34" r="5.5" fill="#F59E0B" />
      <circle cx="51" cy="34" r="5.5" fill="#FDE047" />
      <circle cx="64" cy="34" r="5.5" fill="#F59E0B" />
      <rect x="22" y="47" width="15" height="23" rx="2" fill="#0B7A4B" />
      <rect x="43" y="47" width="14" height="12" rx="2" fill="#A7F3D0" stroke="#0B7A4B" strokeWidth="1.8" />
      <circle cx="66" cy="59" r="14" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M60 59.5 L64.5 64 L73 54.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiGiftBlueSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="13" width="20" height="5" rx="1.5" stroke="#0284C7" strokeWidth="2.2" fill="#E0F2FE" />
      <path d="M8 18 V26 C8 26.8 8.7 27.5 9.5 27.5 H22.5 C23.3 27.5 24 26.8 24 26 V18" stroke="#0284C7" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 13 V27.5" stroke="#0284C7" strokeWidth="2.2" />
      <path d="M16 13 C14 9 9.5 8 9.5 10.5 C9.5 12.2 12 13 16 13 Z" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 13 C18 9 22.5 8 22.5 10.5 C22.5 12.2 20 13 16 13 Z" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function PartnerStoreOutlineWhiteSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 40" fill="none" className={className} aria-hidden="true">
      <path d="M4 15 L8 5 H34 L38 15" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 15 C4 18 6.5 20.5 9.5 20.5 C12.5 20.5 15 18 15 15 C15 18 17.8 20.5 21 20.5 C24.2 20.5 27 18 27 15 C27 18 29.5 20.5 32.5 20.5 C35.5 20.5 38 18 38 15" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 20 V35 H35 V20" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="16" y="25" width="10" height="10" rx="1.5" stroke="#FFFFFF" strokeWidth="2.4" />
    </svg>
  );
}

export function PartnerChecklistHandshakeSvg({ className = 'w-[74px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 84" fill="none" className={className} aria-hidden="true">
      {/* Yellow-bordered Clipboard */}
      <rect x="26" y="10" width="54" height="62" rx="8" fill="#FFFFFF" stroke="#FDE047" strokeWidth="4" />
      <rect x="42" y="4" width="22" height="12" rx="4" fill="#FDE047" />
      <rect x="47" y="7" width="12" height="5" rx="2" fill="#0B7A4B" />
      {/* Checklist rows */}
      <path d="M35 28 L38.5 31.5 L44 25.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="49" y="27" width="22" height="3.5" rx="1.75" fill="#CBD5E1" />
      <path d="M35 42 L38.5 45.5 L44 39.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="49" y="41" width="22" height="3.5" rx="1.75" fill="#CBD5E1" />
      <path d="M35 56 L38.5 59.5 L44 53.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="49" y="55" width="18" height="3.5" rx="1.75" fill="#CBD5E1" />

      {/* Overlapping Emerald & Gold Handshake */}
      <g transform="translate(2, 34)">
        <path d="M8 18 L18 9 C21 6.5 25 6.5 28 9 L35 16 C38 18.5 37 23 34 25 L29 29 L35 34 C37 36 36 40 33 41 L26 42 C24 43 21 42 19 40 L9 29 C6 26 5 21 8 18 Z" fill="#F59E0B" stroke="#034B2E" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M51 18 L41 9 C38 6.5 34 6.5 31 9 L24 16 C21 18.5 21 23 24 25 L31 30 L36 34 C38 36 41 36 44 34 L50 28 C53 25 54 21 51 18 Z" fill="#FBBF24" stroke="#034B2E" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M1 24 L10 15 L16 21 L7 30 Z" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M58 24 L49 15 L43 21 L52 30 Z" fill="#065F3B" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M24 26 L30 31 M28 22 L34 27 M21 30 L26 35" stroke="#034B2E" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function CampaignMegaphoneOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Golden sound rays */}
      <path d="M35 10 L40 6" stroke="#FFE169" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M38 18 L44 17" stroke="#FFE169" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M36 27 L41 30" stroke="#FFE169" strokeWidth="2.6" strokeLinecap="round" />
      {/* Outlined tilted megaphone */}
      <g transform="rotate(-18 22 24)">
        <path
          d="M11 20 H17 L30 11 V35 L17 26 H11 C9.3 26 8 24.7 8 23 C8 21.3 9.3 20 11 20 Z"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M15 26 L18 36 C18.5 37.5 20.5 37.8 21.5 36.8 L22.8 35.4 L19.8 27"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M17 20 V26" stroke="#FFFFFF" strokeWidth="2.2" />
      </g>
    </svg>
  );
}

export function CampaignCalendarStarSvg({ className = 'w-[74px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 80" fill="none" className={className} aria-hidden="true">
      {/* Calendar Card */}
      <rect x="10" y="14" width="58" height="52" rx="9" fill="#FFFFFF" stroke="#D1FAE5" strokeWidth="2" />
      {/* Green Top Header Strip */}
      <path d="M10 23 C10 18 14 14 19 14 H59 C64 14 68 18 68 23 V30 H10 V23 Z" fill="#16A34A" />
      {/* Top Binding Rings */}
      <rect x="23" y="8" width="6" height="12" rx="3" fill="#DCFCE7" stroke="#0B7A4B" strokeWidth="1.5" />
      <rect x="49" y="8" width="6" height="12" rx="3" fill="#DCFCE7" stroke="#0B7A4B" strokeWidth="1.5" />
      {/* Date Grid Squares */}
      <rect x="18" y="37" width="8" height="6" rx="1.8" fill="#10B981" />
      <rect x="30" y="37" width="8" height="6" rx="1.8" fill="#94A3B8" />
      <rect x="42" y="37" width="8" height="6" rx="1.8" fill="#94A3B8" />
      <rect x="54" y="37" width="8" height="6" rx="1.8" fill="#CBD5E1" />
      <rect x="18" y="48" width="8" height="6" rx="1.8" fill="#94A3B8" />
      <rect x="30" y="48" width="8" height="6" rx="1.8" fill="#10B981" />
      <rect x="42" y="48" width="8" height="6" rx="1.8" fill="#CBD5E1" />
      <rect x="18" y="57" width="8" height="4" rx="1.5" fill="#CBD5E1" />
      <rect x="30" y="57" width="8" height="4" rx="1.5" fill="#CBD5E1" />
      {/* Overlapping Golden Star Medallion */}
      <circle cx="62" cy="54" r="16.5" fill="#F5B700" stroke="#FFFFFF" strokeWidth="3.2" />
      <path
        d="M62 43.5 L64.9 49.6 L71.6 50.5 L66.7 55.2 L67.9 61.8 L62 58.6 L56.1 61.8 L57.3 55.2 L52.4 50.5 L59.1 49.6 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function KpiMegaphoneGreenSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g transform="rotate(-14 16 16)">
        <path
          d="M6 13 H10 L21 7.5 V24.5 L10 19 H6 C4.9 19 4 18.1 4 17 V15 C4 13.9 4.9 13 6 13 Z"
          fill="#DCFCE7"
          stroke="#0B9E4E"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M9 19 L11.2 25.2 C11.5 26 12.6 26.2 13.2 25.6 L14 24.8 L12 19.5"
          stroke="#0B9E4E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M24 12 L27 10.5 M25 16 H28 M24 20 L27 21.5" stroke="#0B9E4E" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function AdminStorePlusOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 44" fill="none" className={className} aria-hidden="true">
      <path d="M5 17 L9 7 H35 L39 17" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17 C5 19.8 7.2 22 10 22 C12.8 22 15 19.8 15 17 C15 19.8 17.2 22 20 22 C22.8 22 25 19.8 25 17 C25 19.8 27.2 22 30 22 C32.8 22 35 19.8 35 17 C35 19.8 37 22 39 20" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 21.5 V36 H25" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="14" y="27" width="8" height="9" rx="1.5" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="34" cy="31" r="8.5" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2" />
      <path d="M34 26.8 V35.2 M29.8 31 H38.2" stroke="#0B7A4B" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function AdminChecklistUserSvg({ className = 'w-[74px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 82" fill="none" className={className} aria-hidden="true">
      {/* Yellow-bordered Clipboard */}
      <rect x="12" y="10" width="52" height="60" rx="8" fill="#FFFFFF" stroke="#FDE047" strokeWidth="4" />
      <rect x="27" y="4" width="22" height="11" rx="4" fill="#FDE047" />
      <rect x="32" y="7" width="12" height="5" rx="2" fill="#0B7A4B" />
      {/* Check rows */}
      <path d="M21 26 L24.5 29.5 L30 23.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="35" y="25" width="21" height="3.5" rx="1.75" fill="#CBD5E1" />
      <path d="M21 40 L24.5 43.5 L30 37.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="35" y="39" width="21" height="3.5" rx="1.75" fill="#CBD5E1" />
      <path d="M21 54 L24.5 57.5 L30 51.5" stroke="#0B9E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="35" y="53" width="16" height="3.5" rx="1.75" fill="#CBD5E1" />
      {/* Overlapping Golden User Badge */}
      <circle cx="62" cy="54" r="16.5" fill="#F5B700" stroke="#FFFFFF" strokeWidth="3.2" />
      <circle cx="62" cy="49.5" r="4.6" fill="#FFFFFF" />
      <path d="M53.5 62 C53.5 57.5 57.2 55 62 55 C66.8 55 70.5 57.5 70.5 62" fill="#FFFFFF" />
    </svg>
  );
}

export function KpiDocGreenSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M9 5.5 H19 L24 10.5 V25.5 C24 26.6 23.1 27.5 22 27.5 H9 C7.9 27.5 7 26.6 7 25.5 V7.5 C7 6.4 7.9 5.5 9 5.5 Z" fill="#DCFCE7" stroke="#0B9E4E" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M19 5.5 V10.5 H24" stroke="#0B9E4E" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M11 15 H20 M11 19 H20 M11 23 H16" stroke="#0B9E4E" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function KpiHourglassBlueSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M9 6 H23 M9 26 H23" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10.5 6 C10.5 11 14 14 16 16 C18 14 21.5 11 21.5 6" stroke="#0284C7" strokeWidth="2.1" fill="#E0F2FE" />
      <path d="M10.5 26 C10.5 21 14 18 16 16 C18 18 21.5 21 21.5 26" stroke="#0284C7" strokeWidth="2.1" fill="#BAE6FD" />
    </svg>
  );
}

export function KpiXCircleRedSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="10.5" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.2" />
      <path d="M12 12 L20 20 M20 12 L12 20" stroke="#E11D48" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

export function AdminClipboardUserOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 48" fill="none" className={className} aria-hidden="true">
      {/* Clipboard body */}
      <rect
        x="4"
        y="8"
        width="28"
        height="34"
        rx="5"
        fill="#0B7A4B"
        fillOpacity="0.28"
        stroke="#FFFFFF"
        strokeWidth="2.6"
      />
      {/* Top clip */}
      <rect x="12" y="4" width="12" height="7.5" rx="2.5" fill="#FFFFFF" />
      {/* Checklist lines */}
      <path d="M10 19 L12.2 21.2 L16 17.4" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 19.5 H26" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M10 26.5 L12.2 28.7 L16 24.9" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 27 H26" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M10 34 H17" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      {/* Overlapping outlined user badge */}
      <circle cx="33" cy="34" r="9.5" fill="#05643A" stroke="#05643A" strokeWidth="2.5" />
      <circle cx="33" cy="29.8" r="4" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M25.5 41 C25.5 37.2 28.8 35 33 35 C37.2 35 40.5 37.2 40.5 41" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function KpiUserPlusVioletSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="13.5" cy="11" r="4.2" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="2.1" />
      <path
        d="M6 25 C6 20.6 9.3 18 13.5 18 C17.7 18 21 20.6 21 25"
        stroke="#7C3AED"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M24 12.5 V19.5 M20.5 16 H27.5" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function AdminUsersOutlineWhiteSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="14" r="5.6" stroke="#FFFFFF" strokeWidth="2.8" />
      <path d="M14.5 34.5 C14.5 28.5 18.6 24.8 24 24.8 C29.4 24.8 33.5 28.5 33.5 34.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="11.5" cy="18" r="4.2" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M5 32.5 C5 27.8 7.6 24.8 11.4 24.8" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="36.5" cy="18" r="4.2" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M43 32.5 C43 27.8 40.4 24.8 36.6 24.8" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function AdminMemberIdCardCheckSvg({ className = 'w-[70px] h-[62px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 78" fill="none" className={className} aria-hidden="true">
      {/* Main white ID card with golden top bar */}
      <rect x="8" y="10" width="66" height="48" rx="9" fill="#FFFFFF" stroke="#FDE047" strokeWidth="3.5" />
      <path d="M8 19 C8 14 12 10 17 10 H65 C70 10 74 14 74 19 V24 H8 V19 Z" fill="#FDE047" />
      {/* Avatar circle on left */}
      <circle cx="27" cy="37" r="6" fill="#16A34A" />
      <path d="M18.5 51 C18.5 46.5 22 44 27 44 C32 44 35.5 46.5 35.5 51" fill="#16A34A" />
      {/* Text lines */}
      <rect x="42" y="33" width="23" height="4" rx="2" fill="#0B7A4B" />
      <rect x="42" y="42" width="17" height="3.5" rx="1.75" fill="#94A3B8" />
      {/* Overlapping green check medallion */}
      <circle cx="69" cy="54" r="14.5" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M62.5 54.5 L67 59 L76 49.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminHeadsetOutlineWhiteSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 46" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 24 V21 C9 13.3 15.3 7 23 7 C30.7 7 37 13.3 37 21 V24"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="6" y="21" width="7" height="12" rx="3.5" stroke="#FFFFFF" strokeWidth="2.8" />
      <rect x="33" y="21" width="7" height="12" rx="3.5" stroke="#FFFFFF" strokeWidth="2.8" />
      <path
        d="M36 33 C36 37 32 39 26 39 H23"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="21" cy="39" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function AdminChatBubbleCheckSvg({ className = 'w-[70px] h-[62px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 78" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 20 C14 13.4 19.4 8 26 8 H68 C74.6 8 80 13.4 80 20 V44 C80 50.6 74.6 56 68 56 H38 L22 68 V56 C17.6 54.8 14 49.9 14 44 V20 Z"
        fill="#0B7A4B"
        fillOpacity="0.28"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="32" r="3.6" fill="#FFFFFF" />
      <circle cx="47" cy="32" r="3.6" fill="#FFFFFF" />
      <circle cx="59" cy="32" r="3.6" fill="#FFFFFF" />
      <circle cx="70" cy="54" r="14.5" fill="#F5B700" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M63.5 54.5 L68 59 L77 49.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminAuditDocClockSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 48" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="6" width="29" height="36" rx="5" fill="#0B7A4B" fillOpacity="0.28" stroke="#FFFFFF" strokeWidth="2.8" />
      <path d="M11 16 H26 M11 23 H26 M11 30 H19" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="33" cy="34" r="9.5" fill="#05643A" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M33 29.5 V34 L36.2 36" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminShieldLockOutlineSvg({ className = 'w-[60px] h-[58px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 68 72" fill="none" className={className} aria-hidden="true">
      <path
        d="M34 6 L58 15 V34 C58 49.5 47.4 61 34 66 C20.6 61 10 49.5 10 34 V15 L34 6 Z"
        fill="#0B7A4B"
        fillOpacity="0.3"
        stroke="#FFFFFF"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <rect x="24" y="34" width="20" height="15" rx="3.5" fill="#FFFFFF" />
      <path
        d="M28 34 V29 C28 25.7 30.7 23 34 23 C37.3 23 40 25.7 40 29 V34"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="34" cy="40.5" r="2.2" fill="#0B7A4B" />
      <path d="M34 42.5 V45.5" stroke="#0B7A4B" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function ManagementBarsArrowSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 44" fill="none" className={className} aria-hidden="true">
      <rect x="5" y="29" width="7" height="10" rx="1.8" fill="#FFFFFF" />
      <rect x="15" y="23" width="7" height="16" rx="1.8" fill="#FFFFFF" />
      <rect x="25" y="18" width="7" height="21" rx="1.8" fill="#FFFFFF" />
      <rect x="35" y="12" width="7" height="27" rx="1.8" fill="#FFFFFF" />
      <path d="M6 23 L17 15 L25 18 L39 6" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 6 H39.5 V13.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ManagementTargetGrowthSvg({ className = 'w-[84px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 84" fill="none" className={className} aria-hidden="true">
      {/* Subtle rising translucent bars */}
      <rect x="24" y="54" width="9" height="24" rx="2" fill="#FFFFFF" fillOpacity="0.22" />
      <rect x="37" y="44" width="9" height="34" rx="2" fill="#FFFFFF" fillOpacity="0.28" />
      <rect x="50" y="34" width="9" height="44" rx="2" fill="#FFFFFF" fillOpacity="0.34" />
      <rect x="63" y="26" width="9" height="52" rx="2" fill="#FFFFFF" fillOpacity="0.4" />
      {/* Upward sweeping white arrow */}
      <path d="M12 46 Q46 32 76 10" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M66 9 H77.5 V20.5" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Bullseye target */}
      <circle cx="84" cy="54" r="20" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2.5" />
      <circle cx="84" cy="54" r="13" fill="none" stroke="#0B7A4B" strokeWidth="3" />
      <circle cx="84" cy="54" r="6" fill="#0B7A4B" />
      {/* Golden dart hitting center */}
      <path d="M84 54 L103 33" stroke="#F5B700" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M99 31 L107 29 L105 37 Z" fill="#FFD23F" />
    </svg>
  );
}

export function GrowthUsersBarsSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="none" className={className} aria-hidden="true">
      <circle cx="19" cy="12" r="4.8" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M10.5 28 C10.5 23 14.3 20 19 20 C22.5 20 25.6 21.8 26.8 25" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="9.5" cy="15.5" r="3.2" stroke="#FFFFFF" strokeWidth="2.2" />
      <path d="M4.5 27 C4.5 23.5 6.8 21.2 9.5 21.2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="13" y="33" width="5.5" height="7" rx="1.5" fill="#FFFFFF" />
      <rect x="21" y="29" width="5.5" height="11" rx="1.5" fill="#FFFFFF" />
      <rect x="29" y="24" width="5.5" height="16" rx="1.5" fill="#FFFFFF" />
      <rect x="37" y="18" width="5.5" height="22" rx="1.5" fill="#FFFFFF" />
      <path d="M22 23 L30 17 L35 19 L42 10" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M37 10 H42.5 V15.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GrowthSproutBarsSvg({ className = 'w-[84px] h-[68px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 84" fill="none" className={className} aria-hidden="true">
      {/* Rising translucent emerald-white bars */}
      <rect x="52" y="56" width="10" height="22" rx="2.5" fill="#FFFFFF" fillOpacity="0.48" />
      <rect x="66" y="44" width="10" height="34" rx="2.5" fill="#FFFFFF" fillOpacity="0.62" />
      <rect x="80" y="32" width="10" height="46" rx="2.5" fill="#FFFFFF" fillOpacity="0.78" />
      <rect x="94" y="22" width="10" height="56" rx="2.5" fill="#FFFFFF" fillOpacity="0.92" />
      {/* Upward sweeping arrow */}
      <path d="M40 48 Q72 30 99 10" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M89 9 H100.5 V20.5" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
      {/* Growing green sprout leaf */}
      <path d="M36 74 V52" stroke="#BEF264" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M36 58 C22 58 14 48 16 36 C28 36 38 44 36 58 Z" fill="#84CC16" />
      <path d="M36 52 C38 38 48 30 58 32 C58 44 48 54 36 52 Z" fill="#A3E635" />
      <path d="M22 42 Q30 48 36 56" stroke="#ECFCCB" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function EconomyCoinsArrowSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="none" className={className} aria-hidden="true">
      <ellipse cx="17" cy="12" rx="10.5" ry="4.5" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M6.5 12 V20 C6.5 22.5 11.2 24.5 17 24.5 C22.8 24.5 27.5 22.5 27.5 20 V12" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M6.5 20 V28 C6.5 30.5 11.2 32.5 17 32.5 C22.8 32.5 27.5 30.5 27.5 28 V20" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M6.5 28 V36 C6.5 38.5 11.2 40.5 17 40.5 C22.8 40.5 27.5 38.5 27.5 36 V28" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M31 28 L42 13" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M35 12 H43 V20" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
