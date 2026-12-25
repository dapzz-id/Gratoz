export function FoodGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      {/* Bold Fork (left) */}
      <path
        d="M6.5 3.5V9C6.5 10.7 7.6 11.8 9 12V20.5M4.5 3.5V8.5C4.5 9.9 5.5 11 6.8 11M9 3.5V8.5C9 9.9 8 11 6.7 11M6.75 3.5V9.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bold Spoon (right) */}
      <ellipse cx="16.5" cy="7.2" rx="2.7" ry="3.7" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M16.5 11V20.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FunDualTicketEmblem({
  className = 'w-11 h-11',
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="gratozFunBack" x1="8" y1="6" x2="26" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B855FF" />
          <stop offset="100%" stopColor="#7C22E8" />
        </linearGradient>
        <linearGradient id="gratozFunFront" x1="20" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C46BFF" />
          <stop offset="55%" stopColor="#8E2BF5" />
          <stop offset="100%" stopColor="#6516CE" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="24" cy="42.5" rx="13" ry="2.2" fill="#7C3AED" fillOpacity="0.16" />

      {/* Back left tilted tall ticket */}
      <g transform="rotate(-11 18 24)">
        <rect
          x="8.5"
          y="7"
          width="17.5"
          height="30"
          rx="4.2"
          fill="url(#gratozFunBack)"
          stroke="#6D18D4"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        {/* Bottom curved ticket stub */}
        <path
          d="M 11.5 34.5 Q 17.25 32 23 34.5"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* White ticket/music symbol */}
        <circle cx="15.2" cy="24" r="2.2" stroke="#FFFFFF" strokeWidth="1.7" />
        <path
          d="M 17.4 24 V 16.5 L 21 15.8 V 19.5"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Front right tilted tall ticket */}
      <g transform="rotate(10 30 24)">
        <rect
          x="21.5"
          y="8"
          width="17.5"
          height="30"
          rx="4.2"
          fill="url(#gratozFunFront)"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
        {/* Bottom curved ticket stub */}
        <path
          d="M 24.5 35.5 Q 30.25 33 36 35.5"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* White pass / ticket frame & star */}
        <rect
          x="26"
          y="16.2"
          width="8.5"
          height="11.2"
          rx="2"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
        <path
          d="M 30.25 19 L 31.1 21.1 L 33.3 21.3 L 31.6 22.8 L 32.1 25 L 30.25 23.8 L 28.4 25 L 28.9 22.8 L 27.2 21.3 L 29.4 21.1 Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}

export function FunTicketsGlyph({
  className = 'w-4 h-4',
  cutoutColor = 'currentColor',
}: {
  className?: string;
  cutoutColor?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none">
      {/* Back tilted ticket */}
      <g transform="rotate(-12 14 16)">
        <rect x="4" y="9" width="17" height="11" rx="2.5" fill="currentColor" fillOpacity="0.65" />
        <circle cx="4" cy="14.5" r="2" fill={cutoutColor} />
        <circle cx="21" cy="14.5" r="2" fill={cutoutColor} />
      </g>
      {/* Front ticket */}
      <g transform="rotate(10 18 17)">
        <rect x="10" y="10" width="18" height="12" rx="2.5" fill="currentColor" />
        <circle cx="10" cy="16" r="2" fill={cutoutColor} />
        <circle cx="28" cy="16" r="2" fill={cutoutColor} />
        <path
          d="M19 13L19.8 14.8L21.7 15L20.3 16.3L20.7 18.2L19 17.2L17.3 18.2L17.7 16.3L16.3 15L18.2 14.8L19 13Z"
          fill={cutoutColor}
        />
      </g>
    </svg>
  );
}

export function WahanaFerrisGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="10.5" r="1.5" fill="currentColor" />
      <path d="M12 4V17M5.5 10.5H18.5M7.5 6L16.5 15M16.5 6L7.5 15" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8.5 21L12 12L15.5 21M7 21H17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SpaLotusGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <path
        d="M12 4C10 7.2 9.5 10.5 12 14.5C14.5 10.5 14 7.2 12 4Z"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M5 9C6.2 13 8.8 15.5 12 15.5C9.8 12.2 7.5 10 5 9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M19 9C17.8 13 15.2 15.5 12 15.5C14.2 12.2 16.5 10 19 9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M4 18.5C7 17.2 17 17.2 20 18.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function CategoryIcon({
  slug,
  variant = 'card',
  size = 44,
}: {
  slug: string;
  variant?: 'card' | 'circle';
  size?: number;
}) {
  if (slug === 'food') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`${
          variant === 'circle' ? 'rounded-full' : 'rounded-2xl'
        } bg-gradient-to-br from-[#10935B] to-[#0B7A4B] text-white flex items-center justify-center shadow-xs shrink-0`}
      >
        <FoodGlyph className="w-[56%] h-[56%]" />
      </div>
    );
  }

  if (slug === 'fun') {
    if (variant === 'circle') {
      return (
        <div
          style={{ width: size, height: size }}
          className="rounded-full bg-gradient-to-br from-[#F3E8FF] to-white border border-violet-200/80 flex items-center justify-center shadow-xs shrink-0"
        >
          <FunDualTicketEmblem className="w-[82%] h-[82%]" />
        </div>
      );
    }
    return (
      <div style={{ width: size, height: size }} className="flex items-center justify-center shrink-0">
        <FunDualTicketEmblem className="w-full h-full" />
      </div>
    );
  }

  if (slug === 'daily') {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#EAEEF3] text-[#5C697A] flex items-center justify-center shrink-0"
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
          <path
            d="M3.2 4.5H5.5L7.6 14C7.8 14.9 8.6 15.5 9.5 15.5H17.8C18.7 15.5 19.5 14.9 19.8 14L21 8.5H6.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 8.5V15.5M14 8.5V15.5M17.5 8.5V15M7.2 12H19.6"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="9.6" cy="19.2" r="1.7" fill="currentColor" />
          <circle cx="17.2" cy="19.2" r="1.7" fill="currentColor" />
        </svg>
      </div>
    );
  }

  if (slug === 'care') {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#EAEEF3] text-[#5C697A] flex items-center justify-center shrink-0"
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
          <path
            d="M12 20.4C12 20.4 3.8 15 3.8 9.2C3.8 6.4 6 4.4 8.6 4.4C10.2 4.4 11.4 5.2 12 6.3C12.6 5.2 13.8 4.4 15.4 4.4C18 4.4 20.2 6.4 20.2 9.2C20.2 15 12 20.4 12 20.4Z"
            fill="currentColor"
          />
          <path
            d="M5.5 11.6H8.6L10.1 8.6L12.1 14.3L14.1 10.1L15.4 11.6H18.5"
            stroke="#EAEEF3"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (slug === 'travel') {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#EAEEF3] text-[#5C697A] flex items-center justify-center shrink-0"
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
          <path
            d="M20.6 3.4C21.1 3.9 20.8 5.2 19.6 6.4L16.3 9.7L18.4 18.6C18.5 19 18.4 19.3 18.1 19.5L16.8 20.8C16.5 21.1 16 20.9 15.8 20.5L12.4 13.6L9.1 16.9L9.6 19.8C9.7 20.1 9.5 20.4 9.3 20.6L8.4 21.5C8.1 21.8 7.7 21.6 7.5 21.2L5.8 18.2L2.8 16.5C2.4 16.3 2.2 15.9 2.5 15.6L3.4 14.7C3.6 14.5 3.9 14.3 4.2 14.4L7.1 14.9L10.4 11.6L3.5 8.2C3.1 8 2.9 7.5 3.2 7.2L4.5 5.9C4.7 5.6 5 5.5 5.4 5.6L14.3 7.7L17.6 4.4C18.8 3.2 20.1 2.9 20.6 3.4Z"
            fill="currentColor"
          />
        </svg>
      </div>
    );
  }

  if (slug === 'services') {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#EAEEF3] text-[#5C697A] flex items-center justify-center shrink-0"
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
          {/* Screwdriver (top-left to bottom-right) */}
          <path
            d="M4.2 4.2L6.6 5L7.4 6.6L13 12.2L11.8 13.4L6.2 7.8L4.6 7L4.2 4.2Z"
            fill="currentColor"
          />
          <rect
            x="11.5"
            y="14.5"
            width="8.5"
            height="3.2"
            rx="1.5"
            transform="rotate(45 14.2 14.2)"
            fill="currentColor"
          />
          {/* Crossed Wrench (top-right to bottom-left) */}
          <path
            d="M19.8 5.2C18.5 3.9 16.4 4.1 15.4 5.6L16.9 7.1L15.1 8.9L13.6 7.4C12.1 8.4 11.9 10.5 13.2 11.8C13.6 12.2 14 12.4 14.5 12.6L6.4 20.7C5.8 21.3 4.8 21.3 4.2 20.7L3.8 20.3C3.2 19.7 3.2 18.7 3.8 18.1L11.9 10C12.1 10.5 12.3 10.9 12.7 11.3"
            fill="currentColor"
          />
          <path
            d="M20.3 8.8C20.5 7.5 20.3 6.1 19.4 5.2L17.4 7.2L15.8 5.6L17.8 3.6C16.2 3.1 14.3 3.6 13.2 4.9C12.2 6.1 12 7.8 12.6 9.2L4.2 17.6C3.4 18.4 3.4 19.6 4.2 20.4C5 21.2 6.2 21.2 7 20.4L15.4 12C16.8 12.6 18.5 12.4 19.7 11.4C20.2 10.7 20.4 9.7 20.3 8.8Z"
            fill="currentColor"
            stroke="#EAEEF3"
            strokeWidth="0.9"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-full bg-[#EAEEF3] text-[#5C697A] flex items-center justify-center shrink-0"
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path
          d="M3 6.2C3 5.3 3.7 4.6 4.6 4.6H8.6C10.2 4.6 11.5 5.6 11.9 7V19.2C11.1 18.3 9.9 17.8 8.6 17.8H4.6C3.7 17.8 3 17.1 3 16.2V6.2Z"
          fill="currentColor"
        />
        <path
          d="M21 6.2C21 5.3 20.3 4.6 19.4 4.6H15.4C13.8 4.6 12.5 5.6 12.1 7V19.2C12.9 18.3 14.1 17.8 15.4 17.8H19.4C20.3 17.8 21 17.1 21 16.2V6.2Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

/**
 * Full-color Blueprint v1.1 category illustrations matching official mobile home mockup:
 * Food (bowl), Fun (gamepad), Care (heart+cross), Daily (basket),
 * Service (wrench), Travel (plane), Learn & Event (graduation cap).
 */
export function BlueprintCategoryIcon({
  slug,
  size = 34,
}: {
  slug: string;
  size?: number;
}) {
  if (slug === 'food') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        {/* Chopsticks */}
        <path d="M23 18L31.5 7.5" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M25.5 18.5L34.5 11" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        {/* Warm noodles / rice dome */}
        <path d="M10.5 19.5C10.5 14 14.8 11 20 11C25.2 11 29.5 14 29.5 19.5H10.5Z" fill="#FDE047" />
        <path d="M13 17.5C15 14.5 18 14.2 21 16.5C23.2 14.5 26 14.8 27.5 17.5" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
        {/* Green herbs garnish */}
        <circle cx="16.5" cy="15" r="1.4" fill="#16A34A" />
        <circle cx="22.5" cy="14" r="1.2" fill="#16A34A" />
        {/* Deep emerald bowl */}
        <path d="M7 19.5H33C32.4 27.2 27.2 31.8 20 31.8C12.8 31.8 7.6 27.2 7 19.5Z" fill="#0B7A4B" />
        <path d="M7 19.5H33V21.5H7V19.5Z" fill="#065F3B" />
        <rect x="14.5" y="31.2" width="11" height="2.8" rx="1.4" fill="#044B2F" />
        {/* Highlight curve */}
        <path d="M11.5 23.2C12.1 26.2 14.2 28.1 17 28.8" stroke="#34D399" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  if (slug === 'fun') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        {/* Controller body */}
        <path
          d="M12.5 13H27.5C31.8 13 35.1 17.5 35.8 24.4C36.2 28.4 33.8 31 30.8 30.4C29 30 27.4 28.2 26.2 26.5H13.8C12.6 28.2 11 30 9.2 30.4C6.2 31 3.8 28.4 4.2 24.4C4.9 17.5 8.2 13 12.5 13Z"
          fill="#F5B700"
          stroke="#D97706"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* D-Pad */}
        <path d="M13 17.5V23.5M10 20.5H16" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        {/* Action Buttons */}
        <circle cx="27" cy="18.2" r="1.7" fill="#FFFFFF" />
        <circle cx="30" cy="20.7" r="1.7" fill="#0B7A4B" />
        <circle cx="24" cy="20.7" r="1.7" fill="#EF4444" />
        <circle cx="27" cy="23.2" r="1.7" fill="#FFFFFF" />
        {/* Highlight */}
        <path d="M12 15.2H28" stroke="#FEF08A" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      </svg>
    );
  }

  if (slug === 'care') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        <path
          d="M20 33.5C20 33.5 6.5 25.2 6.5 15.2C6.5 10.6 10.1 7.2 14.5 7.2C17.2 7.2 19 8.7 20 10.4C21 8.7 22.8 7.2 25.5 7.2C29.9 7.2 33.5 10.6 33.5 15.2C33.5 25.2 20 33.5 20 33.5Z"
          fill="#EF4444"
        />
        <path
          d="M14.5 10C11.8 10 9.6 12 9.4 14.6"
          stroke="#FCA5A5"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Medical White Cross */}
        <path d="M20 15V25M15 20H25" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (slug === 'daily') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        {/* Basket handles */}
        <path d="M13 17.5L17.2 9.5M27 17.5L22.8 9.5" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
        {/* Rim */}
        <rect x="6" y="16.5" width="28" height="4.2" rx="2.1" fill="#F59E0B" />
        {/* Basket body */}
        <path d="M8.5 20.5H31.5L29 31.2C28.7 32.5 27.6 33.4 26.2 33.4H13.8C12.4 33.4 11.3 32.5 11 31.2L8.5 20.5Z" fill="#F5B700" />
        {/* Vertical cutouts */}
        <path d="M14.5 23.5V30M20 23.5V30M25.5 23.5V30" stroke="#FFFBEB" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (slug === 'services') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        <path
          d="M27.8 9.2C25 8.5 22 9.6 20.3 12C19 13.8 18.8 16.1 19.6 18.1L8.8 28.9C7.5 30.2 7.5 32.3 8.8 33.6C10.1 34.9 12.2 34.9 13.5 33.6L24.3 22.8C26.3 23.6 28.6 23.4 30.4 22.1C32.8 20.4 33.9 17.4 33.2 14.6L28.7 19.1L24.4 18L23.3 13.7L27.8 9.2Z"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="11.4" cy="31" r="1.4" fill="#FFFBEB" />
      </svg>
    );
  }

  if (slug === 'travel') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
        <path
          d="M33.2 7.2C34.1 8.1 33.5 10.6 31.4 12.7L26.2 17.9L29.6 32.6C29.8 33.3 29.6 33.9 29.1 34.3L27.1 35.8C26.6 36.2 25.8 35.9 25.5 35.3L20.1 24.1L14.9 29.3L15.7 33.8C15.8 34.3 15.6 34.8 15.2 35.1L13.7 36.2C13.2 36.6 12.5 36.4 12.2 35.8L9.6 30.9L4.7 28.3C4.1 28 3.9 27.3 4.3 26.8L5.4 25.3C5.7 24.9 6.2 24.7 6.7 24.8L11.2 25.6L16.4 20.4L5.2 15C4.6 14.7 4.3 13.9 4.7 13.4L6.2 11.4C6.6 10.9 7.2 10.7 7.9 10.9L22.6 14.3L27.8 9.1C29.9 7 32.3 6.4 33.2 7.2Z"
          fill="#0B8F63"
        />
        <path d="M27.8 9.1L16.4 20.4" stroke="#6EE7B7" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className="shrink-0">
      {/* Graduation cap base */}
      <path d="M11 20.5V27.2C11 29.8 15 32 20 32C25 32 29 29.8 29 27.2V20.5L20 24.8L11 20.5Z" fill="#065F3B" />
      {/* Diamond mortarboard */}
      <path d="M20 9L36 16.5L20 24L4 16.5L20 9Z" fill="#0D9460" stroke="#044B2F" strokeWidth="1" strokeLinejoin="round" />
      {/* Gold tassel */}
      <path d="M20 16.5L31.5 19V27" stroke="#F5B700" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="31.5" cy="27.8" r="2.2" fill="#F5B700" />
      <circle cx="20" cy="16.5" r="2" fill="#FDE047" />
    </svg>
  );
}
