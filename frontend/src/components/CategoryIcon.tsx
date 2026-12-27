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
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        {/* Soft ground shadow */}
        <ellipse cx="24" cy="41.5" rx="11.5" ry="2.2" fill="#065F3B" fillOpacity="0.16" />
        {/* Two golden chopsticks angled up-right */}
        <path d="M27 21L38.5 7.5" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M29.8 21.8L41.5 11.5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
        {/* Creamy yellow noodles dome */}
        <path d="M10.5 22.5C10.5 16.5 16.2 13 24 13C31.8 13 37.5 16.5 37.5 22.5H10.5Z" fill="#FEF08A" />
        <path d="M13 20.5C16.5 17 20.5 16.8 24.5 19.5C27.5 17 31.2 17.2 34.5 20.5" stroke="#F59E0B" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M15.5 21.8C18.5 19.5 22.5 19.8 26 21.8" stroke="#EAB308" strokeWidth="1.4" strokeLinecap="round" />
        {/* Half boiled egg */}
        <ellipse cx="18.5" cy="18.5" rx="4.2" ry="3" transform="rotate(-14 18.5 18.5)" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.9" />
        <circle cx="18.9" cy="18.6" r="1.9" fill="#FACC15" />
        {/* Green scallion slices */}
        <circle cx="27.5" cy="17.2" r="1.5" fill="#16A34A" />
        <circle cx="31.2" cy="19.2" r="1.3" fill="#22C55E" />
        <circle cx="24" cy="15.4" r="1.2" fill="#16A34A" />
        {/* Deep emerald bowl */}
        <path d="M7.5 22H40.5C39.6 32.5 33 39.2 24 39.2C15 39.2 8.4 32.5 7.5 22Z" fill="#0B7A4B" />
        <path d="M7.5 22H40.5V24.6H7.5V22Z" fill="#055A38" />
        <path d="M16.5 38.2H31.5C30.8 40.4 28 41.2 24 41.2C20 41.2 17.2 40.4 16.5 38.2Z" fill="#044B2F" />
        {/* Glossy curve highlight */}
        <path d="M12.5 27.5C13.4 31.8 16.2 34.4 20 35.4" stroke="#34D399" strokeWidth="1.9" strokeLinecap="round" opacity="0.72" />
      </svg>
    );
  }

  if (slug === 'fun') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        <ellipse cx="24" cy="40.5" rx="12" ry="2.1" fill="#D97706" fillOpacity="0.14" />
        {/* Golden-yellow rounded controller */}
        <path
          d="M14.5 14H33.5C38.8 14 42.8 19.6 43.6 28.2C44.1 33.4 41 36.8 37 35.8C34.6 35.2 32.8 32.8 31.2 30.8H16.8C15.2 32.8 13.4 35.2 11 35.8C7 36.8 3.9 33.4 4.4 28.2C5.2 19.6 9.2 14 14.5 14Z"
          fill="#FBBF24"
          stroke="#F59E0B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M14 16.5H34" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        {/* Crisp white D-pad */}
        <path d="M15 20V27.5M11.25 23.75H18.75" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        {/* Right action buttons */}
        <circle cx="33" cy="20.8" r="2.1" fill="#FFFFFF" />
        <circle cx="36.8" cy="23.8" r="2.1" fill="#FFFBEB" />
        <circle cx="29.2" cy="23.8" r="2.1" fill="#FFFBEB" />
        <circle cx="33" cy="26.8" r="2.1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (slug === 'care') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        <ellipse cx="24" cy="41.5" rx="10" ry="2" fill="#EF4444" fillOpacity="0.14" />
        <path
          d="M24 39.5C24 39.5 7 29.2 7 17.5C7 11.8 11.4 7.8 16.8 7.8C20.2 7.8 22.7 9.6 24 11.8C25.3 9.6 27.8 7.8 31.2 7.8C36.6 7.8 41 11.8 41 17.5C41 29.2 24 39.5 24 39.5Z"
          fill="#F43F5E"
        />
        <path d="M16.5 11.4C13.4 11.4 10.8 13.8 10.5 16.8" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
        {/* Crisp white medical plus */}
        <path d="M24 17.5V29.5M18 23.5H30" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (slug === 'daily') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        <ellipse cx="24" cy="41.5" rx="11" ry="2" fill="#D97706" fillOpacity="0.14" />
        <path d="M15 20L20.5 9.5M33 20L27.5 9.5" stroke="#F59E0B" strokeWidth="3.6" strokeLinecap="round" />
        <rect x="6.5" y="18.8" width="35" height="5.2" rx="2.6" fill="#F59E0B" />
        <path d="M9.5 24H38.5L35.4 36.8C35 38.4 33.6 39.6 31.8 39.6H16.2C14.4 39.6 13 38.4 12.6 36.8L9.5 24Z" fill="#FBBF24" />
        <path d="M17.5 27.5V35.2M24 27.5V35.2M30.5 27.5V35.2" stroke="#FFFBEB" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (slug === 'services') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        <ellipse cx="23" cy="41.5" rx="11" ry="2" fill="#D97706" fillOpacity="0.12" />
        <path
          d="M33.4 10.6C29.8 9.8 26.2 11.1 24 14.2C22.4 16.5 22.1 19.3 23.1 21.8L9.9 35C8.3 36.6 8.3 39.2 9.9 40.8C11.5 42.4 14.1 42.4 15.7 40.8L28.9 27.6C31.4 28.6 34.2 28.3 36.5 26.7C39.5 24.6 40.9 20.9 40 17.3L34.5 22.8L29.2 21.4L27.8 16.1L33.4 10.6Z"
          fill="#FBBF24"
          stroke="#F59E0B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="13.2" cy="37.4" r="1.9" fill="#FFFBEB" />
      </svg>
    );
  }

  if (slug === 'travel') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
        <ellipse cx="24" cy="42" rx="10" ry="1.8" fill="#0B7A4B" fillOpacity="0.12" />
        <path
          d="M40.2 8.2C41.3 9.3 40.6 12.4 38 15L31.6 21.4L35.8 39.4C36 40.3 35.8 41 35.1 41.5L32.7 43.3C32.1 43.8 31.1 43.4 30.8 42.7L24.2 29L17.8 35.4L18.8 40.8C18.9 41.4 18.7 42 18.2 42.4L16.4 43.7C15.8 44.2 14.9 43.9 14.5 43.2L11.4 37.2L5.4 34.1C4.7 33.7 4.4 32.8 4.9 32.2L6.2 30.4C6.6 29.9 7.2 29.7 7.8 29.8L13.2 30.8L19.6 24.4L5.9 17.8C5.2 17.5 4.8 16.5 5.3 15.9L7.1 13.5C7.6 12.8 8.3 12.6 9.2 12.8L27.2 17L33.6 10.6C36.2 8 39.1 7.1 40.2 8.2Z"
          fill="#0B9E68"
        />
        <path d="M33.6 10.6L19.6 24.4" stroke="#6EE7B7" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0">
      <ellipse cx="24" cy="40.5" rx="11" ry="2" fill="#0B7A4B" fillOpacity="0.14" />
      <path d="M13 24.5V32.8C13 36 17.9 38.6 24 38.6C30.1 38.6 35 36 35 32.8V24.5L24 29.8L13 24.5Z" fill="#065F3B" />
      <path d="M24 10.5L43.5 19.6L24 28.7L4.5 19.6L24 10.5Z" fill="#10B06A" stroke="#065F3B" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M24 19.6L38 22.8V32.6" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="38" cy="33.8" r="2.8" fill="#F5B700" />
      <circle cx="24" cy="19.6" r="2.3" fill="#FEF08A" />
    </svg>
  );
}
