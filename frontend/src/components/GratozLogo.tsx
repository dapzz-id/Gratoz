export function GratozLogo({
  dark = false,
  subtitle,
  compact = false,
  mini = false,
  hero = false,
}: {
  dark?: boolean;
  subtitle?: string;
  compact?: boolean;
  mini?: boolean;
  hero?: boolean;
}) {
  const size = hero ? 46 : mini ? 32 : compact ? 32 : 38;
  return (
    <div
      className={`inline-flex items-center ${
        hero ? 'gap-3' : mini ? 'gap-2' : 'gap-2.5'
      } select-none`}
    >
      {/* Green-and-Gold 'G' ring emblem matching official GRATOZ brand mockup */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {dark ? (
          <>
            <path
              d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C11.3 5.6 4.5 12.4 4.5 20.8C4.5 29.2 11.3 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C15.7 28.1 12.4 24.8 12.4 20.8C12.4 16.8 15.7 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
              fill="#10B981"
            />
            <path
              d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C16.1 5.6 12.8 6.9 10.2 9.1L15.6 14.8C16.8 14 18.2 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
              fill="#6EE7B7"
            />
            <path
              d="M9.6 31.9C12.3 34.5 15.8 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C17.8 28.1 16.1 27.4 14.8 26.2L9.6 31.9Z"
              fill="#F5B700"
            />
          </>
        ) : (
          <>
            <defs>
              <linearGradient id="gratozGTeal" x1="6" y1="6" x2="28" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0D9460" />
                <stop offset="100%" stopColor="#045838" />
              </linearGradient>
              <linearGradient id="gratozGGold" x1="20" y1="18" x2="36" y2="33" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFD23F" />
                <stop offset="100%" stopColor="#F5A600" />
              </linearGradient>
            </defs>
            {/* Outer teal G arc */}
            <path
              d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
              fill="url(#gratozGTeal)"
            />
            {/* Golden-yellow right crossbar & lower sweep of G */}
            <path
              d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2C19.5 23.6 19 23 19 22.3V19.5C19 18.8 19.5 18.2 20.2 18.2Z"
              fill="url(#gratozGGold)"
            />
          </>
        )}
      </svg>
      <div className="flex flex-col leading-none text-left">
        <span
          className={`font-black tracking-tight flex items-start gap-0.5 ${
            hero
              ? 'text-[32px]'
              : mini
                ? 'text-[17px]'
                : compact
                  ? 'text-[19px]'
                  : 'text-[22px]'
          } ${dark ? 'text-white' : 'text-[#065F3B]'}`}
        >
          <span>GRATOZ</span>
          {!dark && (
            <span className="text-[7px] font-bold text-[#065F3B]/70 mt-0.5">®</span>
          )}
        </span>
        {subtitle && (
          <span
            className={`${
              mini ? 'text-[9px]' : 'text-[11px]'
            } font-semibold mt-0.5 leading-tight ${
              dark ? 'text-emerald-100' : 'text-slate-600'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
