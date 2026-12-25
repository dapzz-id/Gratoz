import { useState } from 'react';
import type { AdminVoucherTrendPoint } from '../../types/gratoz';

/**
 * Layered diagonal emerald ribbon background matching the GRATOZ Operations Admin banner.
 */
export function AdminHeroRibbonBg() {
  return (
    <svg
      viewBox="0 0 460 140"
      fill="none"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="admRibL" x1="0" y1="0" x2="210" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22C55E" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="admRibR" x1="270" y1="140" x2="460" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#65D64B" stopOpacity="0.68" />
        </linearGradient>
        <linearGradient id="admRibWave" x1="120" y1="140" x2="460" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#02492E" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <path d="M0 44C52 78 96 106 168 140H0V44Z" fill="url(#admRibL)" />
      <path d="M286 140C352 100 404 48 460 12V140H286Z" fill="url(#admRibR)" />
      <path d="M90 140C170 100 280 128 380 86C414 72 440 52 460 36V140H90Z" fill="url(#admRibWave)" />
      <path d="M0 0H190C125 28 65 56 0 74V0Z" fill="#10B981" fillOpacity="0.14" />
    </svg>
  );
}

/**
 * Signature GRATOZ wordmark with golden smile curve underneath + yellow Operations badge.
 */
export function AdminOperationsBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1.5 shrink-0 select-none">
      <div className="flex flex-col items-center leading-none">
        <span
          className={`font-black tracking-tight text-[#044B2F] ${
            compact ? 'text-[15px]' : 'text-[17px]'
          }`}
        >
          GRATOZ
        </span>
        <svg
          width={compact ? 48 : 54}
          height="6"
          viewBox="0 0 60 10"
          fill="none"
          className="-mt-0.5"
          aria-hidden="true"
        >
          <path
            d="M8 2C20 8.5 40 8.5 52 2"
            stroke="#F5B700"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9px] font-extrabold shadow-2xs leading-none">
        Operations
      </span>
    </div>
  );
}

/**
 * White monitor with emerald gear icon inside the screen (left hero icon).
 */
export function AdminMonitorGearSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 52" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admMonShadow" x="-12%" y="-12%" width="124%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#022C1B" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter="url(#admMonShadow)">
        {/* Stand base */}
        <path d="M22 39H34L36 45H20L22 39Z" fill="#FFFFFF" />
        <rect x="15" y="44" width="26" height="4" rx="2" fill="#E2E8F0" />
        {/* Monitor bezel */}
        <rect x="4" y="5" width="48" height="35" rx="6" fill="#FFFFFF" />
        {/* Screen */}
        <rect x="8.5" y="9.5" width="39" height="24" rx="3" fill="#0B7A4B" />
        {/* Crisp Gear inside screen */}
        <g transform="translate(28, 21.5)">
          <circle cx="0" cy="0" r="6.2" stroke="#FFFFFF" strokeWidth="3.2" />
          <path
            d="M0 -9.5V-6.5M0 6.5V9.5M-9.5 0H-6.5M6.5 0H9.5M-6.7 -6.7L-4.6 -4.6M4.6 4.6L6.7 6.7M6.7 -6.7L4.6 -4.6M-4.6 4.6L-6.7 6.7"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="2.6" fill="#0B7A4B" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Right hero artwork: ascending golden-yellow bar chart + yellow-bordered checklist clipboard + green check badge.
 */
export function AdminChecklistBarsSvg({ className = 'w-[104px] h-[74px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 132 92" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="admGoldBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <filter id="admArtShadow" x="-15%" y="-15%" width="135%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#022C1B" floodOpacity="0.38" />
        </filter>
      </defs>

      {/* Ascending golden bars on left */}
      <g filter="url(#admArtShadow)">
        <rect x="8" y="61" width="11" height="21" rx="3" fill="url(#admGoldBar)" />
        <rect x="23" y="48" width="11" height="34" rx="3" fill="url(#admGoldBar)" />
        <rect x="38" y="34" width="11" height="48" rx="3" fill="url(#admGoldBar)" />
        {/* Tiny bar highlights */}
        <rect x="10" y="63" width="3" height="17" rx="1.5" fill="#FFFFFF" fillOpacity="0.38" />
        <rect x="25" y="50" width="3" height="30" rx="1.5" fill="#FFFFFF" fillOpacity="0.38" />
        <rect x="40" y="36" width="3" height="44" rx="1.5" fill="#FFFFFF" fillOpacity="0.38" />
      </g>

      {/* Yellow-bordered Checklist Clipboard */}
      <g filter="url(#admArtShadow)">
        <rect x="54" y="14" width="60" height="68" rx="9" fill="#FFFFFF" stroke="#FDE047" strokeWidth="4.2" />
        {/* Clip */}
        <rect x="71" y="7" width="26" height="13" rx="4.5" fill="#FDE047" stroke="#EAB308" strokeWidth="1" />
        <rect x="77" y="10.5" width="14" height="5" rx="2.5" fill="#0B7A4B" />

        {/* Row 1 */}
        <path d="M64 34 L67.8 37.8 L74 31" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="80" y="32.5" width="25" height="4.2" rx="2.1" fill="#CBD5E1" />
        {/* Row 2 */}
        <path d="M64 49 L67.8 52.8 L74 46" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="80" y="47.5" width="22" height="4.2" rx="2.1" fill="#CBD5E1" />
        {/* Row 3 */}
        <path d="M64 64 L67.8 67.8 L74 61" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="80" y="62.5" width="18" height="4.2" rx="2.1" fill="#CBD5E1" />

        {/* Bottom-right green circular checkmark badge */}
        <circle cx="110" cy="70" r="14.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="3.2" />
        <path d="M103.5 70.5 L108 75 L116.5 65.5" stroke="#FFFFFF" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/**
 * Rose/pink notched voucher ticket with checkmark (KPI card #4: Voucher Digunakan).
 */
export function AdminKpiVoucherCheckSvg({ className = 'w-6.5 h-6.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 10C5 8.9 5.9 8 7 8H25C26.1 8 27 8.9 27 10V13.5C25.3 13.5 24 14.6 24 16C24 17.4 25.3 18.5 27 18.5V22C27 23.1 26.1 24 25 24H7C5.9 24 5 23.1 5 22V18.5C6.7 18.5 8 17.4 8 16C8 14.6 6.7 13.5 5 13.5V10Z"
        fill="#FFE4E6"
        stroke="#E11D48"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 16.2L15 19L20.5 13.2"
        stroke="#E11D48"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Emerald green ascending bars with upward arrow (KPI card #5: Pertumbuhan Member).
 */
export function AdminKpiGrowthGreenSvg({ className = 'w-6.5 h-6.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="19" width="4.5" height="8" rx="1.2" fill="#DCFCE7" stroke="#0B9E4E" strokeWidth="1.8" />
      <rect x="13.75" y="14" width="4.5" height="13" rx="1.2" fill="#DCFCE7" stroke="#0B9E4E" strokeWidth="1.8" />
      <rect x="21.5" y="10" width="4.5" height="17" rx="1.2" fill="#DCFCE7" stroke="#0B9E4E" strokeWidth="1.8" />
      <path d="M6.5 14.5L13.5 9.5L18 11.5L25.5 5.5" stroke="#0B9E4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 5.2H26V10.2" stroke="#0B9E4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Compact header icon badge for Admin Operasional (emerald circle with white gear).
 */
export function AdminGearCircleBadge({ size = 24 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="rounded-full bg-[#0B7A4B] text-white inline-flex items-center justify-center shrink-0 shadow-2xs"
      aria-hidden="true"
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.2" />
        <path
          d="M12 3.5V6M12 18V20.5M3.5 12H6M18 12H20.5M6 6L7.8 7.8M16.2 16.2L18 18M18 6L16.2 7.8M7.8 16.2L6 18"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/**
 * Clean pastel-colored line/filled category icons matching the 7 tiles in Admin Dashboard.
 */
export function AdminCategoryTileIcon({ slug, className = 'w-5 h-5' }: { slug: string; className?: string }) {
  if (slug === 'daily') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M8 9V7a4 4 0 0 1 8 0v2" stroke="#D97706" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M5 9h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 9Z" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (slug === 'food') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M6.5 3.5V9c0 1.4 1 2.4 2.2 2.5V20.5M4.8 3.5V8.5c0 1.2.8 2 1.9 2M8.4 3.5V8.5c0 1.2-.7 2-1.7 2" stroke="#0B9E4E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="16.5" cy="7" rx="2.6" ry="3.6" fill="#DCFCE7" stroke="#0B9E4E" strokeWidth="2" />
        <path d="M16.5 10.8V20.5" stroke="#0B9E4E" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (slug === 'fun') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M6.5 8h11c2.4 0 4.2 2.2 4.5 5.4.2 2.2-1 3.6-2.8 3.2-1.1-.2-2-1.1-2.8-2H7.6c-.8.9-1.7 1.8-2.8 2C3 17 1.8 15.6 2 13.4 2.3 10.2 4.1 8 6.5 8Z" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M7.5 11.2v3M6 12.7h3" stroke="#16A34A" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="15.8" cy="11.7" r="1" fill="#16A34A" />
        <circle cx="17.8" cy="13.5" r="1" fill="#16A34A" />
      </svg>
    );
  }
  if (slug === 'care') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 20.3S3.8 15.1 3.8 9.2c0-2.8 2.2-4.8 4.8-4.8 1.6 0 2.8.8 3.4 1.9.6-1.1 1.8-1.9 3.4-1.9 2.6 0 4.8 2 4.8 4.8 0 5.9-8.2 11.1-8.2 11.1Z" fill="#DBEAFE" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (slug === 'travel') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M20.6 3.6c.5.5.2 1.8-1 3l-3.2 3.2 2 8.7c.1.4 0 .7-.3.9l-1.2 1.2c-.3.3-.8.1-1-.3l-3.3-6.7-3.2 3.2.5 2.8c.1.3-.1.6-.3.8l-.9.8c-.3.3-.7.1-.9-.3L6.2 18l-2.9-1.6c-.4-.2-.5-.6-.2-.9l.9-.9c.2-.2.5-.3.8-.2l2.8.5 3.2-3.2L4.1 8.4c-.4-.2-.5-.7-.2-1l1.2-1.2c.2-.3.5-.4.9-.3l8.7 2 3.2-3.2c1.2-1.2 2.4-1.5 2.7-1.1Z" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (slug === 'services') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2 2 0 0 1-2.8-2.8l8.4-8.4a4 4 0 0 0-2.2-2.2Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.5 5.5l4.2 4.2M14.3 14.3l4.2 4.2" stroke="#D97706" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 4.5 21.5 9 12 13.5 2.5 9 12 4.5Z" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M6.5 11.2V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.8" stroke="#7C3AED" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 9.5V15" stroke="#7C3AED" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 30-day Voucher Trend Bar Chart with lime-to-emerald gradient bars, clean gridlines & tooltips.
 */
export function AdminVoucherTrendChart({
  data,
  metric,
}: {
  data: AdminVoucherTrendPoint[];
  metric: 'used' | 'claimed';
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const values = data.map((d) => (metric === 'used' ? d.used : d.claimed));
  const rawMax = Math.max(0, ...values);
  const niceMax = rawMax === 0 ? 4 : rawMax <= 5 ? 5 : rawMax <= 10 ? 10 : Math.ceil(rawMax / 5) * 5;
  const ticks = [niceMax, Math.round(niceMax * 0.75), Math.round(niceMax * 0.5), Math.round(niceMax * 0.25), 0];

  const chartPoints = data;
  const chartValues = chartPoints.map((d) => (metric === 'used' ? d.used : d.claimed));
  const lastIdx = Math.max(0, chartPoints.length - 1);
  const labelIndices = new Set([
    0,
    Math.round(lastIdx * 0.25),
    Math.round(lastIdx * 0.5),
    Math.round(lastIdx * 0.75),
    lastIdx,
  ]);

  const activePoint = hoveredIdx !== null ? chartPoints[hoveredIdx] : null;
  const activeVal = activePoint ? (metric === 'used' ? activePoint.used : activePoint.claimed) : 0;

  return (
    <div className="space-y-1.5">
      <div className="h-4 flex items-center justify-between text-[10px]">
        <span className="text-slate-400 font-medium">
          {rawMax === 0
            ? metric === 'used'
              ? 'Belum ada penebusan dalam 30 hari terakhir'
              : 'Belum ada klaim dalam 30 hari terakhir'
            : `Puncak harian: ${rawMax.toLocaleString('id-ID')} voucher`}
        </span>
        {activePoint && (
          <span className="px-2 py-0.5 rounded-full bg-[#044B2F] text-white font-bold">
            {activePoint.label}: {activeVal.toLocaleString('id-ID')}
          </span>
        )}
      </div>

      <div className="flex gap-2 items-stretch h-[126px]">
        {/* Y Axis */}
        <div className="flex flex-col justify-between text-[9px] font-semibold text-slate-400 text-right w-6 pb-4 shrink-0 select-none">
          {ticks.map((t, i) => (
            <span key={i} className="leading-none">
              {t}
            </span>
          ))}
        </div>

        {/* Plot Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="relative flex-1 flex items-end gap-[2.5px] sm:gap-[3.5px] border-b border-slate-200 px-0.5">
            {/* Horizontal grid lines */}
            {[0, 25, 50, 75].map((pct) => (
              <div
                key={pct}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-slate-100 pointer-events-none"
                style={{ top: `${pct}%` }}
              />
            ))}

            {chartPoints.map((pt, idx) => {
              const val = chartValues[idx];
              const heightPct = niceMax > 0 ? (val / niceMax) * 100 : 0;
              const isHovered = hoveredIdx === idx;
              const progress = idx / Math.max(1, chartPoints.length - 1);
              const barColor = isHovered
                ? 'linear-gradient(180deg, #044B2F 0%, #0B7A4B 100%)'
                : progress > 0.65
                ? 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 100%)'
                : progress > 0.3
                ? 'linear-gradient(180deg, #4ADE80 0%, #16A34A 100%)'
                : 'linear-gradient(180deg, #BEF264 0%, #4ADE80 100%)';

              return (
                <button
                  key={pt.date}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                  aria-label={`${pt.label}: ${val} voucher ${metric === 'used' ? 'digunakan' : 'terbit'}`}
                  title={`${pt.label}: ${val} voucher ${metric === 'used' ? 'digunakan' : 'terbit'}`}
                  className="relative z-10 flex-1 h-full flex items-end cursor-pointer group focus:outline-none"
                >
                  <span
                    className="w-full rounded-t-[3px] transition-all duration-300"
                    style={{
                      height: val > 0 ? `${Math.max(8, heightPct)}%` : '2px',
                      background: val > 0 ? barColor : '#E2E8F0',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* X Axis Labels */}
          <div className="h-4 flex items-center justify-between pt-1 text-[8.5px] font-semibold text-slate-500 select-none">
            {chartPoints.map((pt, idx) =>
              labelIndices.has(idx) ? (
                <span key={pt.date} className="whitespace-nowrap">
                  {pt.label}
                </span>
              ) : null
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * White checklist clipboard + magnifying glass outline SVG (Partner Verification Detail hero left icon).
 */
export function AdminVerifyClipboardMagnifySvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
      {/* Clipboard body */}
      <rect
        x="8"
        y="10"
        width="30"
        height="38"
        rx="5"
        fill="#FFFFFF"
        fillOpacity="0.14"
        stroke="#FFFFFF"
        strokeWidth="2.8"
      />
      {/* Top clip */}
      <rect x="17" y="5.5" width="12" height="8" rx="3" fill="#FFFFFF" />
      <circle cx="23" cy="9.5" r="1.6" fill="#0B7A4B" />
      {/* Checklist lines */}
      <path d="M14.5 22.5L17 25L21 20.5" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 23H32" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M14.5 31L17 33.5L21 29" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 31.5H30" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M14.5 39.5L17 42L20.5 38" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Magnifying glass overlapping bottom-right */}
      <circle cx="36" cy="36" r="10.5" fill="#097A4B" stroke="#FFFFFF" strokeWidth="2.8" />
      <path d="M31.5 36.2L34.5 39.2L40.5 32.8" stroke="#FFE169" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43.8 43.8L50 50" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}
