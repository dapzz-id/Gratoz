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

/**
 * Yellow-white striped storefront awning with white notched % tag badge (Offer Review hero right artwork).
 */
export function AdminStorefrontPercentSvg({ className = 'w-[76px] h-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 78" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admPctShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#022C1B" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter="url(#admPctShadow)">
        {/* Storefront walls */}
        <rect x="14" y="32" width="54" height="36" rx="5" fill="#FFFFFF" />
        {/* Striped yellow-white awning */}
        <path d="M10 32 L16 14 H66 L72 32 Z" fill="#F5B700" />
        <path d="M19 14 H29 L25 32 H15 Z" fill="#FFFFFF" />
        <path d="M38 14 H48 L47 32 H37 Z" fill="#FFFFFF" />
        <path d="M56 14 H66 L69 32 H59 Z" fill="#FFFFFF" />
        {/* Scallops */}
        <circle cx="15" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="27" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="40" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="53" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="65" cy="32" r="5.5" fill="#F5B700" />
        {/* Emerald door & window */}
        <rect x="23" y="45" width="15" height="23" rx="2.5" fill="#0B7A4B" />
        <rect x="44" y="45" width="15" height="12" rx="2" fill="#DCFCE7" stroke="#0B7A4B" strokeWidth="1.8" />
        {/* White price/voucher % badge overlapping bottom-right */}
        <path
          d="M48 53 C48 50.8 49.8 49 52 49 H79 C81.2 49 83 50.8 83 53 V67 C83 69.2 81.2 71 79 71 H52 C49.8 71 48 69.2 48 67 V53 Z"
          fill="#FFFFFF"
          stroke="#16A34A"
          strokeWidth="2.8"
        />
        <circle cx="52.5" cy="60" r="2.2" fill="#16A34A" />
        <path d="M62 65 L72 55" stroke="#044B2F" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="63" cy="56" r="2.1" fill="#044B2F" />
        <circle cx="71" cy="64" r="2.1" fill="#044B2F" />
      </g>
    </svg>
  );
}

/**
 * White 3-layer stacked diamonds SVG (Category Management hero left icon).
 */
export function AdminLayersStackSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
      <path d="M28 7 L50 18.5 L28 30 L6 18.5 Z" fill="#FFFFFF" />
      <path
        d="M6 28 L28 39.5 L50 28"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 38.5 L28 50 L50 38.5"
        stroke="#DCFCE7"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Yellow-white striped storefront awning with crisp emerald gear badge (Category Management hero right artwork).
 */
export function AdminStorefrontGearSvg({ className = 'w-[76px] h-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 78" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admCatGearShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#022C1B" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter="url(#admCatGearShadow)">
        <rect x="12" y="32" width="54" height="36" rx="5" fill="#FFFFFF" />
        <path d="M8 32 L14 14 H64 L70 32 Z" fill="#F5B700" />
        <path d="M17 14 H27 L23 32 H13 Z" fill="#FFFFFF" />
        <path d="M36 14 H46 L45 32 H35 Z" fill="#FFFFFF" />
        <path d="M54 14 H64 L67 32 H57 Z" fill="#FFFFFF" />
        <circle cx="13" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="25" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="38" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="51" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="63" cy="32" r="5.5" fill="#F5B700" />
        <rect x="21" y="45" width="15" height="23" rx="2.5" fill="#0B7A4B" />
        <rect x="42" y="45" width="15" height="12" rx="2" fill="#DCFCE7" stroke="#0B7A4B" strokeWidth="1.8" />
        {/* Emerald gear medallion bottom-right */}
        <circle cx="68" cy="57" r="15.5" fill="#FFFFFF" stroke="#DCFCE7" strokeWidth="2.5" />
        <g transform="translate(68, 57)">
          <circle cx="0" cy="0" r="6.2" stroke="#0B7A4B" strokeWidth="3.2" />
          <path
            d="M0 -9.8V-6.6M0 6.6V9.8M-9.8 0H-6.6M6.6 0H9.8M-6.9 -6.9L-4.6 -4.6M4.6 4.6L6.9 6.9M6.9 -6.9L4.6 -4.6M-4.6 4.6L-6.9 6.9"
            stroke="#0B7A4B"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="2.6" fill="#FFFFFF" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Tilted white notched voucher ticket containing a crisp QR grid (Voucher Monitoring hero left icon).
 */
export function AdminQrTicketOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 52" fill="none" className={className} aria-hidden="true">
      <g transform="rotate(-12 30 26)">
        <path
          d="M6 12 C6 9.8 7.8 8 10 8 H50 C52.2 8 54 9.8 54 12 V20 C50.5 20 48 22.7 48 26 C48 29.3 50.5 32 54 32 V40 C54 42.2 52.2 44 50 44 H10 C7.8 44 6 42.2 6 40 V32 C9.5 32 12 29.3 12 26 C12 22.7 9.5 20 6 20 V12 Z"
          fill="#FFFFFF"
          fillOpacity="0.16"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Crisp QR squares */}
        <rect x="20" y="16" width="8" height="8" rx="1.2" stroke="#FFFFFF" strokeWidth="2.2" />
        <rect x="22.8" y="18.8" width="2.4" height="2.4" fill="#FFFFFF" />
        <rect x="32" y="16" width="8" height="8" rx="1.2" stroke="#FFFFFF" strokeWidth="2.2" />
        <rect x="34.8" y="18.8" width="2.4" height="2.4" fill="#FFFFFF" />
        <rect x="20" y="28" width="8" height="8" rx="1.2" stroke="#FFFFFF" strokeWidth="2.2" />
        <rect x="22.8" y="30.8" width="2.4" height="2.4" fill="#FFFFFF" />
        <rect x="32" y="28" width="3.5" height="3.5" rx="0.6" fill="#FFE169" />
        <rect x="36.5" y="28" width="3.5" height="3.5" rx="0.6" fill="#FFFFFF" />
        <rect x="32" y="32.5" width="3.5" height="3.5" rx="0.6" fill="#FFFFFF" />
        <rect x="36.5" y="32.5" width="3.5" height="3.5" rx="0.6" fill="#FFE169" />
      </g>
    </svg>
  );
}

/**
 * Yellow-white striped storefront awning with crisp QR code card bottom-right (Voucher Monitoring hero right artwork).
 */
export function AdminStorefrontQrSvg({ className = 'w-[76px] h-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 78" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admQrShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#022C1B" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter="url(#admQrShadow)">
        <rect x="10" y="32" width="54" height="36" rx="5" fill="#FFFFFF" />
        <path d="M6 32 L12 14 H62 L68 32 Z" fill="#F5B700" />
        <path d="M15 14 H25 L21 32 H11 Z" fill="#FFFFFF" />
        <path d="M34 14 H44 L43 32 H33 Z" fill="#FFFFFF" />
        <path d="M52 14 H62 L65 32 H55 Z" fill="#FFFFFF" />
        <circle cx="11" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="23" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="36" cy="32" r="5.5" fill="#F5B700" />
        <circle cx="49" cy="32" r="5.5" fill="#FFFFFF" />
        <circle cx="61" cy="32" r="5.5" fill="#F5B700" />
        <rect x="19" y="45" width="15" height="23" rx="2.5" fill="#0B7A4B" />
        <rect x="40" y="45" width="14" height="12" rx="2" fill="#DCFCE7" stroke="#0B7A4B" strokeWidth="1.8" />
        {/* White QR card overlapping bottom-right */}
        <rect x="48" y="38" width="34" height="34" rx="6" fill="#FFFFFF" stroke="#DCFCE7" strokeWidth="2.5" />
        <rect x="53" y="43" width="9" height="9" rx="1.5" stroke="#0F172A" strokeWidth="2.2" />
        <rect x="56" y="46" width="3" height="3" fill="#0F172A" />
        <rect x="68" y="43" width="9" height="9" rx="1.5" stroke="#0F172A" strokeWidth="2.2" />
        <rect x="71" y="46" width="3" height="3" fill="#0F172A" />
        <rect x="53" y="58" width="9" height="9" rx="1.5" stroke="#0F172A" strokeWidth="2.2" />
        <rect x="56" y="61" width="3" height="3" fill="#0F172A" />
        <rect x="68" y="58" width="4" height="4" fill="#0B7A4B" />
        <rect x="73" y="58" width="4" height="4" fill="#0F172A" />
        <rect x="68" y="63" width="4" height="4" fill="#0F172A" />
        <rect x="73" y="63" width="4" height="4" fill="#0B7A4B" />
      </g>
    </svg>
  );
}

/**
 * White team/users outline with tiny gear bottom-right (Role & Access hero left icon).
 */
export function AdminUsersGearOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 54" fill="none" className={className} aria-hidden="true">
      {/* Center user */}
      <circle cx="28" cy="17" r="7" stroke="#FFFFFF" strokeWidth="2.8" />
      <path d="M15 41 C15 32.5 20.8 27 28 27 C31 27 33.8 28 36 29.8" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
      {/* Left user */}
      <circle cx="13" cy="21" r="4.8" stroke="#FFFFFF" strokeWidth="2.4" />
      <path d="M4.5 39 C4.5 33.5 7.5 30 12 29.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      {/* Right user */}
      <circle cx="43" cy="21" r="4.8" stroke="#FFFFFF" strokeWidth="2.4" />
      <path d="M51 35 C50 31.5 47.5 29.5 44 29.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      {/* Gear badge bottom-right */}
      <circle cx="42" cy="40" r="9.5" fill="#097A4B" stroke="#FFFFFF" strokeWidth="2.2" />
      <g transform="translate(42, 40)">
        <circle cx="0" cy="0" r="3.4" stroke="#FFE169" strokeWidth="2" />
        <path
          d="M0 -6V-4.2M0 4.2V6M-6 0H-4.2M4.2 0H6M-4.2 -4.2L-3 -3M3 3L4.2 4.2M4.2 -4.2L3 -3M-3 3L-4.2 4.2"
          stroke="#FFE169"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * White emerald shield with crisp key icon inside (Role & Access hero right artwork).
 */
export function AdminShieldKeySvg({ className = 'w-[60px] h-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 70" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admShieldShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#022C1B" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter="url(#admShieldShadow)">
        <path
          d="M32 6 L54 14.5 V34 C54 48.5 44.5 58.8 32 64 C19.5 58.8 10 48.5 10 34 V14.5 L32 6 Z"
          fill="#FFFFFF"
        />
        <path
          d="M32 11.5 L49 18 V33.5 C49 45.2 41.5 53.5 32 58 C22.5 53.5 15 45.2 15 33.5 V18 L32 11.5 Z"
          fill="#0B8F52"
        />
        {/* Crisp angled white key */}
        <g transform="rotate(-38 32 34)">
          <circle cx="24" cy="34" r="6" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M30 34 H44 M38 34 V39.5 M43 34 V38.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Dual white interlocked gears outline SVG (System Settings hero left icon).
 */
export function AdminDualGearsOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 54" fill="none" className={className} aria-hidden="true">
      {/* Large gear */}
      <g transform="translate(24, 24)">
        <circle cx="0" cy="0" r="10.5" stroke="#FFFFFF" strokeWidth="3.2" />
        <circle cx="0" cy="0" r="4.5" stroke="#DCFCE7" strokeWidth="2.4" />
        <path
          d="M0 -17V-12.5M0 12.5V17M-17 0H-12.5M12.5 0H17M-12 -12L-8.8 -8.8M8.8 8.8L12 12M12 -12L8.8 -8.8M-8.8 8.8L-12 12"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      </g>
      {/* Small gear bottom-right */}
      <g transform="translate(44, 37)">
        <circle cx="0" cy="0" r="6.2" stroke="#FFE169" strokeWidth="2.6" />
        <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" />
        <path
          d="M0 -10V-7.2M0 7.2V10M-10 0H-7.2M7.2 0H10M-7 -7L-5 -5M5 5L7 7M7 -7L5 -5M-5 5L-7 7"
          stroke="#FFE169"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * White rounded settings box with 3 emerald slider toggles (System Settings hero right artwork).
 */
export function AdminSlidersBoxSvg({ className = 'w-[60px] h-[54px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 68 60" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="admSlidersShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#022C1B" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter="url(#admSlidersShadow)">
        <rect x="6" y="6" width="56" height="48" rx="11" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="3.5" />
        {/* Slider 1 */}
        <line x1="16" y1="19" x2="52" y2="19" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="42" cy="19" r="5" fill="#FFE169" stroke="#FFFFFF" strokeWidth="2.2" />
        {/* Slider 2 */}
        <line x1="16" y1="30" x2="52" y2="30" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="26" cy="30" r="5" fill="#FFFFFF" stroke="#044B2F" strokeWidth="2" />
        {/* Slider 3 */}
        <line x1="16" y1="41" x2="52" y2="41" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="44" cy="41" r="5" fill="#FFFFFF" stroke="#044B2F" strokeWidth="2" />
      </g>
    </svg>
  );
}

/**
 * White ascending bar chart with magnifying glass (Management Category Analysis hero left icon).
 */
export function MgmtBarsMagnifyOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 54" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="29" width="8" height="17" rx="2" fill="#FFFFFF" />
      <rect x="17" y="18" width="8" height="28" rx="2" fill="#DCFCE7" />
      <rect x="28" y="9" width="8" height="22" rx="2" fill="#FFFFFF" />
      {/* Magnifying glass bottom-right */}
      <circle cx="36" cy="34" r="11" fill="#097A4B" stroke="#FFFFFF" strokeWidth="3" />
      <circle cx="36" cy="34" r="6" fill="#044B2F" fillOpacity="0.4" />
      <path d="M44.2 42.2 L52 50" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Crisp white bullseye target with golden-yellow arrow & green sprout leaves (Management hero right artwork).
 */
export function MgmtTargetArrowSvg({ className = 'w-[68px] h-[58px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 84 68" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="mgmtTargetShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#022C1B" floodOpacity="0.38" />
        </filter>
      </defs>
      {/* Green sprout leaves left */}
      <path d="M22 58 C12 56 7 49 6 42 C14 43 20 49 22 58 Z" fill="#84CC16" />
      <path d="M24 58 C18 50 18 42 22 36 C27 42 27 50 24 58 Z" fill="#4ADE80" />
      {/* Bullseye target */}
      <g filter="url(#mgmtTargetShadow)">
        <circle cx="54" cy="36" r="24" fill="#FFFFFF" />
        <circle cx="54" cy="36" r="17.5" fill="#0B7A4B" />
        <circle cx="54" cy="36" r="11.5" fill="#FFFFFF" />
        <circle cx="54" cy="36" r="6" fill="#0B7A4B" />
        {/* Golden arrow piercing center */}
        <path d="M74 16 L54 36" stroke="#F5B700" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M67 16 L74 16 L74 23" stroke="#FFE169" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M53.5 31 L54 36 L59 36.5" fill="#F5B700" />
      </g>
    </svg>
  );
}

/**
 * Crisp white bullseye target with arrow outline (Effectiveness hero left icon).
 */
export function MgmtTargetOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 56" fill="none" className={className} aria-hidden="true">
      <circle cx="28" cy="30" r="20" stroke="#FFFFFF" strokeWidth="3.2" />
      <circle cx="28" cy="30" r="12.5" stroke="#DCFCE7" strokeWidth="2.8" />
      <circle cx="28" cy="30" r="5" fill="#FFFFFF" />
      <path d="M49 9 L29 29" stroke="#FFE169" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M42 8 H50 V16" stroke="#FFE169" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * White ascending bar chart with upward arrow & fresh green sprout leaves (Effectiveness hero right artwork).
 */
export function MgmtBarsSproutSvg({ className = 'w-[72px] h-[58px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 68" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="mgmtSprShadow" x="-12%" y="-12%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#022C1B" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter="url(#mgmtSprShadow)">
        {/* Fresh green sprout leaves on top-left */}
        <path d="M36 27 C24 26 17 19 15 11 C25 12 33 18 36 27 Z" fill="#84CC16" />
        <path d="M38 27 C34 17 36 9 44 5 C46 13 44 21 38 27 Z" fill="#4ADE80" />
        {/* Ascending white bars */}
        <rect x="14" y="45" width="11" height="15" rx="2.5" fill="#DCFCE7" />
        <rect x="30" y="38" width="11" height="22" rx="2.5" fill="#FFFFFF" />
        <rect x="46" y="30" width="11" height="30" rx="2.5" fill="#DCFCE7" />
        <rect x="62" y="20" width="11" height="40" rx="2.5" fill="#FFFFFF" />
        {/* Upward diagonal trend arrow */}
        <path d="M12 40 L36 30 L50 24 L74 10" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M66 9 L75 10 L73 19" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/**
 * Crisp white ascending bars with bold upward arrow (Strategic Report hero left icon).
 */
export function MgmtBarsArrowOutlineSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 56" fill="none" className={className} aria-hidden="true">
      <rect x="8" y="38" width="8.5" height="12" rx="2" fill="#FFFFFF" />
      <rect x="20" y="32" width="8.5" height="18" rx="2" fill="#FFFFFF" />
      <rect x="32" y="25" width="8.5" height="25" rx="2" fill="#FFFFFF" />
      <rect x="44" y="18" width="8.5" height="32" rx="2" fill="#FFFFFF" />
      <path d="M6 31 C18 28 32 21 48 9" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M40 8.5 L49.5 8 L48 17.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * White chess knight with fresh green sprout leaves (Strategic Report hero right artwork).
 */
export function MgmtChessKnightSproutSvg({ className = 'w-[78px] h-[64px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 72" fill="none" className={className} aria-hidden="true">
      <defs>
        <filter id="mgmtKnightShadow" x="-15%" y="-15%" width="135%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.2" floodColor="#022C1B" floodOpacity="0.4" />
        </filter>
      </defs>
      <g filter="url(#mgmtKnightShadow)">
        {/* Fresh green sprout cluster on left */}
        <path d="M26 57 C14 55 7 47 6 39 C16 40 24 47 26 57 Z" fill="#84CC16" />
        <path d="M30 56 C24 44 26 35 35 29 C38 39 36 48 30 56 Z" fill="#4ADE80" />
        <path d="M28 57 C33 50 40 46 47 47 C43 54 36 58 28 57 Z" fill="#22C55E" />
        {/* Crisp white chess knight */}
        <path
          d="M52 57 H78 V62 C78 63.6 76.6 65 75 65 H51 C49.4 65 48 63.6 48 62 V59 C48 57.9 48.9 57 50 57 H52 Z"
          fill="#FFFFFF"
        />
        <path
          d="M53 55 C54 45 59 41 61 36 L55 38 C52 39 49 38 47.5 35.5 C46 33 47.5 29.5 51 27 L57 22 C56 17 57 12.5 60 10 L62 15 C64 13.5 66.5 11.5 68 9.5 C71 14 73.5 19.5 74.5 26 C76 34 75.5 44 74.5 55 H53 Z"
          fill="#FFFFFF"
        />
        {/* Knight mane & eye accent */}
        <path
          d="M66 13 C69.5 17.5 71.5 23 72.2 29.5 C73.2 38 72.8 46.5 72 55"
          stroke="#CBD5E1"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="57" cy="28" r="1.8" fill="#044B2F" />
        <path d="M49.5 34.2 C51 34.8 52.5 34.6 54 33.8" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
