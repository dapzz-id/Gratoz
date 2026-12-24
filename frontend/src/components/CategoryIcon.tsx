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
