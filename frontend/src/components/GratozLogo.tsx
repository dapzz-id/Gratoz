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
  const size = hero ? 46 : mini ? 26 : compact ? 30 : 38;
  return (
    <div
      className={`inline-flex items-center ${
        hero ? 'gap-3' : mini ? 'gap-1.5' : 'gap-2.5'
      } select-none`}
    >
      {/* Multi-tone emerald/mint C-ring emblem matching GRATOZ brand mockups */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {/* Main emerald C body */}
        <path
          d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C11.3 5.6 4.5 12.4 4.5 20.8C4.5 29.2 11.3 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C15.7 28.1 12.4 24.8 12.4 20.8C12.4 16.8 15.7 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
          fill={dark ? '#10B981' : '#0B7A4B'}
        />
        {/* Upper mint highlight arc */}
        {dark && (
          <path
            d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C16.1 5.6 12.8 6.9 10.2 9.1L15.6 14.8C16.8 14 18.2 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
            fill="#6EE7B7"
          />
        )}
        {/* Lower curve accent wedge */}
        <path
          d="M9.6 31.9C12.3 34.5 15.8 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C17.8 28.1 16.1 27.4 14.8 26.2L9.6 31.9Z"
          fill={dark ? '#D1FAE5' : '#065F3B'}
        />
      </svg>
      <div className="flex flex-col leading-none text-left">
        <span
          className={`font-black tracking-tight ${
            hero
              ? 'text-[32px]'
              : mini
                ? 'text-[17px]'
                : compact
                  ? 'text-[19px]'
                  : 'text-[22px]'
          } ${dark ? 'text-white' : 'text-[#0B7A4B]'}`}
        >
          GRATOZ
        </span>
        {subtitle && (
          <span
            className={`text-[11px] font-semibold mt-0.5 ${
              dark ? 'text-emerald-100' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
