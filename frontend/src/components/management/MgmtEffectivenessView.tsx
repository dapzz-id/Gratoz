import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  Heart,
  Layers,
  Lightbulb,
  Music2,
  Network,
  Plane,
  Rocket,
  ShoppingBag,
  Store,
  Target,
  Ticket,
  Users,
  Utensils,
  Wrench,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatRupiah } from '../../utils/format';

export interface EffectivenessCategoryRow {
  id: number;
  slug: string;
  name: string;
  status: string;
  partners_count?: number;
  offers_count: number;
  active_offers_count: number;
  claims_count: number;
  redeemed_count: number;
  benefit_value?: number;
  redemption_rate: number;
  share_pct?: number;
}

export interface EffectivenessTier {
  count: number;
  pct: number;
}

export interface BenefitTrendPoint {
  label: string;
  benefit_value: number;
  used_count: number;
}

export interface EffectivenessData {
  kpi: {
    active_offers: number;
    total_claims: number;
    redeemed_count: number;
    unique_members_served?: number;
    participating_partners?: number;
    active_partners: number;
    redemption_rate: number;
    estimated_benefit_value?: number;
    voluntary_upsell_total: number;
  };
  comparison?: {
    active_partners: { delta_pct: number };
    issued_vouchers: { delta_pct: number };
    used_vouchers: { delta_pct: number };
    benefit_value: { delta_pct: number };
  };
  effectiveness_breakdown?: {
    sangat_efektif: EffectivenessTier;
    efektif: EffectivenessTier;
    cukup_efektif: EffectivenessTier;
    perlu_optimasi: EffectivenessTier;
  };
  stakeholder_impact?: {
    member_rate: number;
    partner_rate: number;
    ecosystem_rate: number;
  };
  daily_benefit_trend?: BenefitTrendPoint[];
  category_performance: EffectivenessCategoryRow[];
}

const CAT_ICON_MAP: Record<string, { Icon: typeof Utensils; cls: string; color: string }> = {
  food: { Icon: Utensils, cls: 'text-[#0B9E4E]', color: '#0B7A4B' },
  fun: { Icon: Music2, cls: 'text-[#7C3AED]', color: '#7C3AED' },
  care: { Icon: Heart, cls: 'text-[#E11D48]', color: '#F5B700' },
  daily: { Icon: ShoppingBag, cls: 'text-[#F59E0B]', color: '#94A3B8' },
  travel: { Icon: Plane, cls: 'text-[#0284C7]', color: '#38BDF8' },
  services: { Icon: Wrench, cls: 'text-[#9333EA]', color: '#A855F7' },
  'learn-events': { Icon: Calendar, cls: 'text-[#DB2777]', color: '#EC4899' },
};

function fmtRpShort(val: number): string {
  if (Math.abs(val) >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (Math.abs(val) >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (Math.abs(val) >= 1_000) return `Rp ${(val / 1_000).toFixed(0)} rb`;
  return formatRupiah(val);
}

function fmtDelta(d?: number): { text: string; cls: string } {
  const n = d ?? 0;
  if (n > 0) return { text: `▲ +${n}%`, cls: 'text-[#0B7A4B]' };
  if (n < 0) return { text: `▼ ${n}%`, cls: 'text-rose-600' };
  return { text: '0%', cls: 'text-slate-500' };
}

export function MgmtEffectivenessView({
  data,
  orderedCategories,
  onOpenCategories,
  onOpenRegions,
  onExportCsv,
  onOpenTargetModal,
}: {
  data: EffectivenessData;
  orderedCategories: EffectivenessCategoryRow[];
  onOpenCategories: () => void;
  onOpenRegions: () => void;
  onExportCsv: () => void;
  onOpenTargetModal: () => void;
}) {
  const { isMobileView } = useAuth();
  const benefitDistRef = useRef<HTMLElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalBenefit = data.kpi.estimated_benefit_value || data.kpi.voluntary_upsell_total;
  const membersServed = data.kpi.unique_members_served ?? 0;
  const partnersJoined = data.kpi.participating_partners ?? data.kpi.active_partners;
  const overallRate = data.kpi.redemption_rate;

  const breakdown = data.effectiveness_breakdown ?? {
    sangat_efektif: { count: 0, pct: 0 },
    efektif: { count: 0, pct: 0 },
    cukup_efektif: { count: 0, pct: 0 },
    perlu_optimasi: { count: 0, pct: 0 },
  };

  const stakeholder = data.stakeholder_impact ?? {
    member_rate: overallRate,
    partner_rate: 0,
    ecosystem_rate: 0,
  };

  // Semicircle gauge segments (sweep from 180deg to 0deg)
  const gaugeR = 48;
  const gaugeHalfCirc = Math.PI * gaugeR;
  const gaugeSegs = [
    { key: 'se', pct: breakdown.sangat_efektif.pct, color: '#0B7A4B', label: 'Sangat Efektif' },
    { key: 'ef', pct: breakdown.efektif.pct, color: '#4ADE80', label: 'Efektif' },
    { key: 'ce', pct: breakdown.cukup_efektif.pct, color: '#FACC15', label: 'Cukup Efektif' },
    { key: 'po', pct: breakdown.perlu_optimasi.pct, color: '#CBD5E1', label: 'Perlu Optimasi' },
  ];

  // Combo Benefit Trend Chart
  const trendSeries = data.daily_benefit_trend || [];
  const hasBenefitValues = trendSeries.some((t) => t.benefit_value > 0);
  const rawSeriesVals = trendSeries.map((t) => (hasBenefitValues ? t.benefit_value : t.used_count));
  const maxTrend = Math.max(hasBenefitValues ? 100000 : 4, ...rawSeriesVals);
  const peakTrendVal = Math.max(0, ...rawSeriesVals);

  const svgW = 240;
  const svgH = 98;
  const padL = 28;
  const padR = 10;
  const padT = 14;
  const padB = 18;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const stepX = trendSeries.length > 1 ? plotW / (trendSeries.length - 1) : 0;

  const comboPts = trendSeries.map((pt, i) => {
    const val = hasBenefitValues ? pt.benefit_value : pt.used_count;
    const x = trendSeries.length === 1 ? padL + plotW / 2 : padL + i * stepX;
    const y = padT + plotH - (val / maxTrend) * plotH;
    return { ...pt, val, x, y };
  });
  const linePath = comboPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Donut for Benefit Value distribution
  const benefitDonut = useMemo(() => {
    const bySlug = new Map(
      orderedCategories.map((c) => [c.slug, c.benefit_value ?? 0])
    );
    const totalRaw = orderedCategories.reduce((s, c) => s + (c.benefit_value ?? 0), 0);
    const useFallbackClaims = totalRaw <= 0;
    const valFor = (slug: string) => {
      if (!useFallbackClaims) return bySlug.get(slug) ?? 0;
      return orderedCategories.find((c) => c.slug === slug)?.redeemed_count ?? 0;
    };
    const allTotal = useFallbackClaims
      ? orderedCategories.reduce((s, c) => s + c.redeemed_count, 0)
      : totalRaw;
    const f = valFor('food');
    const fn = valFor('fun');
    const cr = valFor('care');
    const dl = valFor('daily');
    const oth = Math.max(0, allTotal - f - fn - cr - dl);
    const denom = Math.max(1, allTotal);
    return {
      total: allTotal,
      isClaims: useFallbackClaims,
      items: [
        { key: 'food', label: 'FOOD', val: f, color: '#0B7A4B', pct: ((f / denom) * 100).toFixed(1) },
        { key: 'fun', label: 'FUN', val: fn, color: '#7C3AED', pct: ((fn / denom) * 100).toFixed(1) },
        { key: 'care', label: 'CARE', val: cr, color: '#FACC15', pct: ((cr / denom) * 100).toFixed(1) },
        { key: 'daily', label: 'DAILY', val: dl, color: '#CBD5E1', pct: ((dl / denom) * 100).toFixed(1) },
        { key: 'other', label: 'Lainnya', val: oth, color: '#4ADE80', pct: ((oth / denom) * 100).toFixed(1) },
      ],
    };
  }, [orderedCategories]);

  const donutR = 31;
  const donutCirc = 2 * Math.PI * donutR;

  // Dynamic Insights & Recommendations strictly from real data
  const topCat = [...orderedCategories].sort((a, b) => b.redemption_rate - a.redemption_rate)[0];
  const lowCats = orderedCategories.filter((c) => c.active_offers_count > 0 && c.redemption_rate < 70);
  const benefitDelta = data.comparison?.benefit_value.delta_pct ?? 0;

  const insights = [
    `Efektivitas program keseluruhan ${overallRate}%${topCat ? ` (tertinggi ${topCat.name}: ${topCat.redemption_rate}%)` : ''}.`,
    `Estimasi nilai manfaat ${fmtRpShort(totalBenefit)}${benefitDelta > 0 ? `, naik +${benefitDelta}%` : benefitDelta < 0 ? `, turun ${benefitDelta}%` : ''} pada periode berjalan.`,
    `${membersServed.toLocaleString('id-ID')} member unik terlayani oleh ${partnersJoined.toLocaleString('id-ID')} mitra berpartisipasi.`,
  ];

  const recs = [
    topCat
      ? `Pertahankan dan perluas variasi program ${topCat.name} dengan efektivitas tinggi (${topCat.redemption_rate}%).`
      : 'Tingkatkan variasi program aktif untuk mendorong penukaran voucher.',
    lowCats.length > 0
      ? `Evaluasi program pada ${lowCats.map((c) => c.name).slice(0, 2).join(' & ')} agar efektivitas mendekati ≥ 75%.`
      : 'Jaga konsistensi SLA verifikasi QR dan kejelasan syarat di seluruh cabang mitra.',
    `Optimalkan aktivasi ekosistem wilayah (${stakeholder.ecosystem_rate}% kota aktif) melalui kolaborasi kampanye.`,
  ];

  if (!isMobileView) {
    const fullDonutR = 40;
    const fullDonutCirc = 2 * Math.PI * fullDonutR;
    const dSvgW = 300;
    const dSvgH = 148;
    const dPadL = 34;
    const dPadR = 12;
    const dPadT = 18;
    const dPadB = 22;
    const dPlotW = dSvgW - dPadL - dPadR;
    const dPlotH = dSvgH - dPadT - dPadB;
    const dStepX = trendSeries.length > 1 ? dPlotW / (trendSeries.length - 1) : 0;
    const dPts = trendSeries.map((pt, i) => {
      const val = hasBenefitValues ? pt.benefit_value : pt.used_count;
      const x = trendSeries.length === 1 ? dPadL + dPlotW / 2 : dPadL + i * dStepX;
      const y = dPadT + dPlotH - (val / maxTrend) * dPlotH;
      return { ...pt, val, x, y };
    });
    const dLinePath = dPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    return (
      <div key="mgmt-eff-desk" className="gratoz-page-enter space-y-4">
        {/* Row 1: 6 Horizontal Pastel KPI Cards */}
        <div className="grid grid-cols-6 gap-3">
          {[
            {
              label: 'Program Aktif',
              val: data.kpi.active_offers.toLocaleString('id-ID'),
              delta: data.comparison?.active_partners.delta_pct,
              bg: 'bg-[#EEFBF3]',
              border: 'border-[#D4F3E0]',
              Icon: Target,
              iconCls: 'text-[#0B9E4E]',
            },
            {
              label: 'Voucher Diterbitkan',
              val: data.kpi.total_claims.toLocaleString('id-ID'),
              delta: data.comparison?.issued_vouchers.delta_pct,
              bg: 'bg-[#FFF9EB]',
              border: 'border-[#FCE9BA]',
              Icon: Ticket,
              iconCls: 'text-amber-500',
            },
            {
              label: 'Voucher Digunakan',
              val: data.kpi.redeemed_count.toLocaleString('id-ID'),
              delta: data.comparison?.used_vouchers.delta_pct,
              bg: 'bg-[#F0FDF4]',
              border: 'border-[#BBF7D0]',
              Icon: CheckCircle2,
              iconCls: 'text-[#0B9E4E]',
            },
            {
              label: 'Member Terlayani',
              val: membersServed.toLocaleString('id-ID'),
              delta: data.comparison?.used_vouchers.delta_pct,
              bg: 'bg-[#F5F3FF]',
              border: 'border-[#DDD6FE]',
              Icon: Users,
              iconCls: 'text-violet-600',
            },
            {
              label: 'Mitra Berpartisipasi',
              val: partnersJoined.toLocaleString('id-ID'),
              delta: data.comparison?.active_partners.delta_pct,
              bg: 'bg-[#EEF6FF]',
              border: 'border-[#D7E9FF]',
              Icon: Store,
              iconCls: 'text-[#0284C7]',
            },
            {
              label: 'Estimasi Nilai Manfaat',
              val: fmtRpShort(totalBenefit),
              delta: data.comparison?.benefit_value.delta_pct,
              bg: 'bg-[#FFF1F3]',
              border: 'border-[#FCD9DF]',
              Icon: Database,
              iconCls: 'text-rose-500',
            },
          ].map((card) => {
            const Icon = card.Icon;
            const dp = fmtDelta(card.delta);
            return (
              <div
                key={card.label}
                className={`rounded-[20px] border ${card.bg} ${card.border} px-3.5 py-3.5 flex items-center gap-3 shadow-2xs`}
              >
                <Icon className={`w-9 h-9 shrink-0 stroke-[1.9] ${card.iconCls}`} />
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-[22px] font-black text-slate-950 leading-none truncate tabular-nums">
                    {card.val}
                  </p>
                  <p className="text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                    {card.label}
                  </p>
                  <span className={`inline-block mt-1 text-[11px] font-extrabold ${dp.cls}`}>
                    {dp.text}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Row 2: 4-Column Analytics Row */}
        <div className="grid grid-cols-12 gap-3.5 items-stretch">
          {/* Card 1: Tingkat Efektivitas Program (Full Circular Donut Gauge) */}
          <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
            <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5">
              <Target className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span className="truncate">Tingkat Efektivitas Program</span>
            </h3>
            <div className="flex items-center gap-3 my-auto">
              <div className="relative w-[124px] h-[124px] shrink-0">
                <svg viewBox="0 0 108 108" className="w-full h-full -rotate-90">
                  <circle cx="54" cy="54" r={fullDonutR} fill="none" stroke="#E2E8F0" strokeWidth="14" />
                  {(() => {
                    let offset = 0;
                    return gaugeSegs.map((seg) => {
                      if (seg.pct <= 0) return null;
                      const len = (seg.pct / 100) * fullDonutCirc;
                      const el = (
                        <circle
                          key={seg.key}
                          cx="54"
                          cy="54"
                          r={fullDonutR}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="14"
                          strokeDasharray={`${len} ${fullDonutCirc}`}
                          strokeDashoffset={-offset}
                        />
                      );
                      offset += len;
                      return el;
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight px-2">
                  <span className="text-[19px] font-black text-slate-950 tabular-nums">
                    {overallRate.toFixed(1).replace('.', ',')}%
                  </span>
                  <span className="text-[9px] font-semibold text-slate-600 leading-tight">
                    Efektivitas Keseluruhan
                  </span>
                </div>
              </div>
              <div className="flex-1 min-w-0 space-y-2 text-[11px]">
                {gaugeSegs.map((seg) => (
                  <div key={seg.key} className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-semibold text-slate-700 truncate">{seg.label}</span>
                    </span>
                    <span className="font-black text-slate-900 shrink-0 tabular-nums">
                      {seg.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Card 2: Tren Manfaat yang Diberikan */}
          <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-1.5">
              <h3 className="text-[14.5px] font-black text-slate-900 flex items-center gap-1.5 min-w-0">
                <BarChart3 className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                <span className="truncate">Tren Manfaat yang Diberikan</span>
              </h3>
            </div>
            <div className="relative">
              <span className="absolute right-1 -top-1 px-2.5 py-0.5 rounded-md bg-[#16A34A] text-white text-[10px] font-extrabold shadow-2xs z-10">
                {hasBenefitValues
                  ? fmtRpShort(hoveredIdx !== null ? dPts[hoveredIdx]?.val ?? 0 : peakTrendVal)
                  : `${hoveredIdx !== null ? dPts[hoveredIdx]?.val ?? 0 : peakTrendVal} tebus`}
              </span>
              <svg viewBox={`0 0 ${dSvgW} ${dSvgH}`} className="w-full h-auto overflow-visible">
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = dPadT + dPlotH - frac * dPlotH;
                  const raw = Math.round(maxTrend * frac);
                  const txt = hasBenefitValues
                    ? raw >= 1000000
                      ? `${(raw / 1000000).toFixed(0)} jt`
                      : `${Math.round(raw / 1000)} rb`
                    : String(raw);
                  return (
                    <g key={frac}>
                      <line
                        x1={dPadL}
                        x2={dSvgW - dPadR}
                        y1={y}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                        strokeDasharray={frac === 0 ? '' : '3,3'}
                      />
                      <text
                        x={dPadL - 5}
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        {txt}
                      </text>
                    </g>
                  );
                })}
                {dPts.map((pt, i) => {
                  const barH = (pt.val / maxTrend) * dPlotH;
                  return (
                    <rect
                      key={`dbar-${i}`}
                      x={pt.x - 8}
                      y={pt.y}
                      width="16"
                      height={Math.max(3, barH)}
                      rx="3"
                      fill={hoveredIdx === i ? '#16A34A' : '#86EFAC'}
                      fillOpacity="0.88"
                    />
                  );
                })}
                {dLinePath && (
                  <path
                    d={dLinePath}
                    fill="none"
                    stroke="#0B7A4B"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {dPts.map((pt, i) => (
                  <g
                    key={`dpt-${i}`}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={pt.x} cy={pt.y} r="9" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === i ? 5 : 3.8}
                      fill="#FFFFFF"
                      stroke="#0B7A4B"
                      strokeWidth="2.4"
                    />
                    <text
                      x={pt.x}
                      y={dSvgH - 5}
                      textAnchor="middle"
                      fill="#475569"
                      fontSize="7.5"
                      fontWeight="600"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </section>

          {/* Card 3: Dampak per Pihak */}
          <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
            <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span className="truncate">Dampak per Pihak</span>
            </h3>
            <div className="space-y-2 flex-1 flex flex-col justify-center">
              {[
                {
                  title: 'Member',
                  desc: 'Akses manfaat, hemat biaya, dan pengalaman baru.',
                  metricLabel: 'Tingkat Manfaat',
                  metricVal: `${stakeholder.member_rate.toFixed(1).replace('.', ',')}%`,
                  Icon: Users,
                  iconBg: 'bg-[#EEF6FF] text-[#0284C7]',
                },
                {
                  title: 'Mitra',
                  desc: 'Peningkatan kunjungan, eksposur, dan pelanggan.',
                  metricLabel: 'Dampak Bisnis',
                  metricVal: `${stakeholder.partner_rate.toFixed(1).replace('.', ',')}%`,
                  Icon: Store,
                  iconBg: 'bg-[#FFF9EB] text-amber-500',
                },
                {
                  title: 'Ekosistem',
                  desc: 'Perluasan jaringan, kolaborasi, dan aktivasi wilayah.',
                  metricLabel: 'Dampak Ekosistem',
                  metricVal: `${stakeholder.ecosystem_rate.toFixed(1).replace('.', ',')}%`,
                  Icon: Network,
                  iconBg: 'bg-[#F5F3FF] text-violet-600',
                },
              ].map((row) => {
                const Icon = row.Icon;
                return (
                  <div
                    key={row.title}
                    className="flex items-center gap-2 border-b last:border-b-0 border-slate-100 pb-2 last:pb-0"
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${row.iconBg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11.5px] font-black text-slate-900 leading-tight">
                        {row.title}
                      </p>
                      <p className="text-[9px] text-slate-600 leading-snug line-clamp-2">
                        {row.desc}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#EEFBF3] border border-[#D4F3E0] px-2 py-1 text-center shrink-0 min-w-[74px]">
                      <p className="text-[7.5px] font-bold text-[#044B2F] leading-none whitespace-nowrap">
                        {row.metricLabel}
                      </p>
                      <p className="text-[12.5px] font-black text-[#0B7A4B] mt-0.5 tabular-nums">
                        {row.metricVal}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Card 4: Distribusi Nilai Manfaat */}
          <section
            ref={benefitDistRef}
            className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2 scroll-mt-14"
          >
            <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5">
              <Target className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span className="truncate">Distribusi Nilai Manfaat</span>
            </h3>
            <div className="flex items-center gap-3 my-auto">
              <div className="relative w-[124px] h-[124px] shrink-0">
                <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                  <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="13" />
                  {(() => {
                    const sum = Math.max(1, benefitDonut.items.reduce((s, x) => s + x.val, 0));
                    return benefitDonut.items.map((it, idx) => {
                      if (it.val <= 0) return null;
                      const priorVal = benefitDonut.items
                        .slice(0, idx)
                        .reduce((s, x) => s + (x.val > 0 ? x.val : 0), 0);
                      const len = (it.val / sum) * donutCirc;
                      const offset = (priorVal / sum) * donutCirc;
                      return (
                        <circle
                          key={it.key}
                          cx="44"
                          cy="44"
                          r={donutR}
                          fill="none"
                          stroke={it.color}
                          strokeWidth="13"
                          strokeDasharray={`${len} ${donutCirc}`}
                          strokeDashoffset={-offset}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight text-center px-2">
                  <span className="text-[12.5px] font-black text-slate-950">
                    {benefitDonut.isClaims ? `${benefitDonut.total}` : fmtRpShort(benefitDonut.total)}
                  </span>
                  <span className="text-[8.5px] font-semibold text-slate-500">
                    {benefitDonut.isClaims ? 'Total Tebus' : 'Total Manfaat'}
                  </span>
                </div>
              </div>
              <div className="flex-1 min-w-0 space-y-2 text-[11px]">
                {benefitDonut.items.map((it) => (
                  <div key={it.key} className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: it.color }}
                      />
                      <span className="font-bold text-slate-700 truncate">{it.label}</span>
                    </span>
                    <span className="font-black text-slate-900 shrink-0 tabular-nums">
                      {it.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Row 3: 3-Panel Summary Row (Table 6 cols | Insight Utama 3 cols | Rekomendasi 3 cols) */}
        <div className="grid grid-cols-12 gap-3.5 items-stretch">
          <section className="col-span-7 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-black text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#0A6A42]" />
                Kinerja Program (Ringkasan)
              </h3>
              <button
                type="button"
                onClick={onOpenCategories}
                className="px-3 py-1 rounded-full bg-white border border-slate-200 text-[11.5px] font-bold text-[#044B2F] hover:bg-emerald-50 inline-flex items-center gap-0.5 cursor-pointer transition"
              >
                Lihat Detail Program <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-slate-50/75 text-slate-600 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Kategori</th>
                    <th className="px-2 py-2.5 font-bold text-right">Program Aktif</th>
                    <th className="px-2 py-2.5 font-bold text-right">Voucher Diterbitkan</th>
                    <th className="px-2 py-2.5 font-bold text-right">Voucher Digunakan</th>
                    <th className="px-2 py-2.5 font-bold text-right">Nilai Manfaat</th>
                    <th className="px-4 py-2.5 font-bold w-[170px]">Efektivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orderedCategories.map((cat) => {
                    const ic = CAT_ICON_MAP[cat.slug] || CAT_ICON_MAP.food;
                    const Icon = ic.Icon;
                    const eff = cat.redemption_rate;
                    return (
                      <tr key={cat.id} className="hover:bg-emerald-50/35 transition">
                        <td className="px-4 py-2.5 font-extrabold text-slate-900">
                          <span className="inline-flex items-center gap-2">
                            <Icon className={`w-4 h-4 ${ic.cls} shrink-0`} />
                            {cat.name}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold text-slate-700 tabular-nums">
                          {cat.active_offers_count}
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold text-slate-700 tabular-nums">
                          {cat.claims_count.toLocaleString('id-ID')}
                        </td>
                        <td className="px-2 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                          {cat.redeemed_count.toLocaleString('id-ID')}
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                          {fmtRpShort(cat.benefit_value ?? 0)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] via-[#16A34A] to-[#84CC16]"
                                style={{ width: `${Math.min(100, eff)}%` }}
                              />
                            </div>
                            <span className="w-11 text-right font-black text-slate-900 text-[11.5px] tabular-nums">
                              {eff.toFixed(1).replace('.', ',')}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="col-span-2 rounded-[22px] bg-[#F4FCF7] border border-[#D4F3E0] p-4 space-y-3">
            <h3 className="text-[15.5px] font-black text-slate-900 flex items-center gap-1.5">
              <Lightbulb className="w-5 h-5 text-[#0A6A42] shrink-0" />
              <span>Insight Utama</span>
            </h3>
            <ul className="space-y-3 text-[11.5px] text-slate-800">
              {insights.map((txt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span className="leading-snug">{txt}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="col-span-3 rounded-[22px] bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-3">
            <h3 className="text-[15.5px] font-black text-slate-900 flex items-center gap-1.5">
              <Target className="w-5 h-5 text-amber-500 shrink-0" />
              <span>Rekomendasi Tindak Lanjut</span>
            </h3>
            <ol className="space-y-3 text-[11.5px] text-slate-800">
              {recs.map((txt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#16A34A] text-white text-[10.5px] font-black flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{txt}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Row 4: Bottom 5 Full-Width Action Pill Buttons */}
        <div className="grid grid-cols-5 gap-4 pt-0.5">
          <button
            type="button"
            onClick={onOpenCategories}
            className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <BarChart3 className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
            <span>Detail Program</span>
          </button>

          <button
            type="button"
            onClick={() => benefitDistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <Layers className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
            <span>Analisis Manfaat</span>
          </button>

          <button
            type="button"
            onClick={onOpenRegions}
            className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <Users className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
            <span>Dampak Ekosistem</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <Download className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
            <span>Unduh Laporan</span>
          </button>

          <button
            type="button"
            onClick={onOpenTargetModal}
            className="gratoz-press py-3 px-4 rounded-full text-white text-[14px] font-black inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)]"
            style={{
              background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
            }}
          >
            <Target className="w-4.5 h-4.5 shrink-0" />
            <span>Rencana Optimasi</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div key="mgmt-eff" className="gratoz-page-enter space-y-2.5 sm:space-y-3.5">
      {/* Row 1: 6 Pastel KPI Cards */}
      <div
        className={
          isMobileView
            ? 'grid grid-cols-3 gap-1.5'
            : 'grid grid-cols-6 gap-2.5'
        }
      >
        {[
          { label: 'Program Aktif', val: data.kpi.active_offers.toLocaleString('id-ID'), delta: data.comparison?.active_partners.delta_pct, bg: 'bg-[#EEFBF3]', border: 'border-[#D4F3E0]', Icon: Target, iconCls: 'text-[#0B9E4E]' },
          { label: 'Voucher Diterbitkan', val: data.kpi.total_claims.toLocaleString('id-ID'), delta: data.comparison?.issued_vouchers.delta_pct, bg: 'bg-[#FFF9EB]', border: 'border-[#FCE9BA]', Icon: Ticket, iconCls: 'text-amber-500' },
          { label: 'Voucher Digunakan', val: data.kpi.redeemed_count.toLocaleString('id-ID'), delta: data.comparison?.used_vouchers.delta_pct, bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]', Icon: CheckCircle2, iconCls: 'text-[#0B9E4E]' },
          { label: 'Member Terlayani', val: membersServed.toLocaleString('id-ID'), delta: data.comparison?.used_vouchers.delta_pct, bg: 'bg-[#F5F3FF]', border: 'border-[#DDD6FE]', Icon: Users, iconCls: 'text-violet-600' },
          { label: 'Mitra Berpartisipasi', val: partnersJoined.toLocaleString('id-ID'), delta: data.comparison?.active_partners.delta_pct, bg: 'bg-[#EEF6FF]', border: 'border-[#D7E9FF]', Icon: Store, iconCls: 'text-[#0284C7]' },
          { label: 'Estimasi Nilai Manfaat', val: fmtRpShort(totalBenefit), delta: data.comparison?.benefit_value.delta_pct, bg: 'bg-[#FFF1F3]', border: 'border-[#FCD9DF]', Icon: Database, iconCls: 'text-rose-500' },
        ].map((card) => {
          const Icon = card.Icon;
          const dp = fmtDelta(card.delta);
          return (
            <div
              key={card.label}
              className={`rounded-2xl border ${card.bg} ${card.border} text-center flex flex-col items-center justify-center ${
                isMobileView ? 'px-1.5 py-2.5' : 'px-2 py-3'
              }`}
            >
              <Icon className={`${isMobileView ? 'w-4 h-4 mb-1' : 'w-5 h-5 mb-1'} ${card.iconCls}`} />
              <p className={`${isMobileView ? 'text-[12.5px]' : 'text-lg'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
                {card.val}
              </p>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[9.5px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
                {card.label}
              </p>
              <span className={`mt-1 text-[8px] sm:text-[9px] font-extrabold ${dp.cls}`}>
                {dp.text}
              </span>
            </div>
          );
        })}
      </div>

      {/* Row 2: Semicircle Gauge & Benefit Trend Combo Chart */}
      <div className={`grid ${isMobileView ? 'grid-cols-1 gap-2.5' : 'grid-cols-12 gap-3'}`}>
        {/* Left: Tingkat Efektivitas Program (Semicircle Gauge) */}
        <section className={`${isMobileView ? '' : 'col-span-6'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3 sm:p-3.5 space-y-2`}>
          <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-[#0B7A4B]" />
            Tingkat Efektivitas Program
          </h3>
          <div className="flex items-center gap-3">
            <div className="relative w-[132px] h-[78px] shrink-0">
              <svg viewBox="0 0 124 72" className="w-full h-full">
                {/* Base gray arc */}
                <path
                  d="M14 62 A48 48 0 0 1 110 62"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="12"
                  strokeLinecap="butt"
                />
                {(() => {
                  let offset = 0;
                  return gaugeSegs.map((seg) => {
                    if (seg.pct <= 0) return null;
                    const len = (seg.pct / 100) * gaugeHalfCirc;
                    const el = (
                      <path
                        key={seg.key}
                        d="M14 62 A48 48 0 0 1 110 62"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="12"
                        strokeDasharray={`${len} ${gaugeHalfCirc * 2}`}
                        strokeDashoffset={-offset}
                      />
                    );
                    offset += len;
                    return el;
                  });
                })()}
              </svg>
              <div className="absolute inset-x-0 bottom-0.5 flex flex-col items-center leading-none">
                <span className="text-lg font-extrabold text-slate-900">
                  {overallRate.toFixed(1).replace('.', ',')}%
                </span>
                <span className="text-[8px] font-semibold text-slate-500 mt-0.5">
                  Efektivitas Keseluruhan
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5 text-[10.5px]">
              {gaugeSegs.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: seg.color }} />
                    <span className="font-semibold text-slate-700 truncate">{seg.label}</span>
                  </span>
                  <span className="font-extrabold text-slate-900 shrink-0">{seg.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Tren Manfaat yang Diberikan (Combo Bar + Line Chart) */}
        <section className={`${isMobileView ? '' : 'col-span-6'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3 sm:p-3.5 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 min-w-0">
              <Rocket className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              <span className="truncate">Tren Manfaat yang Diberikan</span>
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[9.5px] font-extrabold shrink-0">
              {hasBenefitValues
                ? fmtRpShort(hoveredIdx !== null ? comboPts[hoveredIdx]?.val ?? 0 : peakTrendVal)
                : `${hoveredIdx !== null ? comboPts[hoveredIdx]?.val ?? 0 : peakTrendVal} tebus`}
            </span>
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
            {[0, 0.5, 1].map((frac) => {
              const y = padT + plotH - frac * plotH;
              const raw = Math.round(maxTrend * frac);
              const txt = hasBenefitValues ? (raw >= 1000000 ? `${(raw / 1000000).toFixed(1)}jt` : `${Math.round(raw / 1000)}rb`) : String(raw);
              return (
                <g key={frac}>
                  <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="0.8" strokeDasharray={frac === 0 ? '' : '2,2'} />
                  <text x={padL - 4} y={y + 2.5} textAnchor="end" fill="#94A3B8" fontSize="6.5" fontWeight="600">
                    {txt}
                  </text>
                </g>
              );
            })}
            {/* Bars behind line */}
            {comboPts.map((pt, i) => {
              const barH = (pt.val / maxTrend) * plotH;
              return (
                <rect
                  key={`bar-${i}`}
                  x={pt.x - 6}
                  y={pt.y}
                  width="12"
                  height={Math.max(2, barH)}
                  rx="2.5"
                  fill={hoveredIdx === i ? '#16A34A' : '#86EFAC'}
                  fillOpacity="0.85"
                />
              );
            })}
            {/* Trend Line */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#0B7A4B"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {comboPts.map((pt, i) => (
              <g
                key={`pt-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={pt.x} cy={pt.y} r="7" fill="transparent" />
                <circle cx={pt.x} cy={pt.y} r={hoveredIdx === i ? 4 : 2.8} fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="1.8" />
                {(i === 0 || i === comboPts.length - 1 || i === Math.floor(comboPts.length / 2)) && (
                  <text x={pt.x} y={svgH - 3} textAnchor="middle" fill="#64748B" fontSize="6.5" fontWeight="600">
                    {pt.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </section>
      </div>

      {/* Row 3: Dampak per Pihak & Distribusi Nilai Manfaat */}
      <div className={`grid ${isMobileView ? 'grid-cols-1 gap-2.5' : 'grid-cols-12 gap-3'}`}>
        {/* Left: Dampak per Pihak */}
        <section className={`${isMobileView ? '' : 'col-span-6'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3 sm:p-3.5 space-y-2`}>
          <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0B7A4B]" />
            Dampak per Pihak
          </h3>
          <div className="space-y-2">
            {[
              {
                title: 'Member',
                desc: 'Akses manfaat gratis, hemat biaya, dan pengalaman baru.',
                metricLabel: 'Tingkat Manfaat',
                metricVal: `${stakeholder.member_rate.toFixed(1).replace('.', ',')}%`,
                Icon: Users,
                iconBg: 'bg-[#EEF6FF] text-[#0284C7]',
              },
              {
                title: 'Mitra',
                desc: 'Peningkatan kunjungan, eksposur brand, dan pelanggan baru.',
                metricLabel: 'Dampak Bisnis',
                metricVal: `${stakeholder.partner_rate.toFixed(1).replace('.', ',')}%`,
                Icon: Store,
                iconBg: 'bg-[#FFF9EB] text-amber-600',
              },
              {
                title: 'Ekosistem',
                desc: 'Perluasan jaringan, kolaborasi, dan aktivasi wilayah.',
                metricLabel: 'Dampak Ekosistem',
                metricVal: `${stakeholder.ecosystem_rate.toFixed(1).replace('.', ',')}%`,
                Icon: Network,
                iconBg: 'bg-[#F5F3FF] text-violet-600',
              },
            ].map((row) => {
              const Icon = row.Icon;
              return (
                <div
                  key={row.title}
                  className="rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 flex items-center gap-2.5"
                >
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${row.iconBg}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 leading-tight">{row.title}</p>
                    <p className="text-[10px] text-slate-500 leading-snug line-clamp-2 mt-0.5">{row.desc}</p>
                  </div>
                  <div className="rounded-xl bg-[#EEFBF3] border border-[#D4F3E0] px-2.5 py-1.5 text-center shrink-0 min-w-[78px]">
                    <p className="text-[8px] font-semibold text-[#044B2F] leading-none">{row.metricLabel}</p>
                    <p className="text-xs font-extrabold text-[#0B7A4B] mt-0.5">{row.metricVal}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Distribusi Nilai Manfaat */}
        <section
          ref={benefitDistRef}
          className={`${isMobileView ? '' : 'col-span-6'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-3 sm:p-3.5 space-y-2 scroll-mt-14`}
        >
          <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#0B7A4B]" />
            Distribusi Nilai Manfaat
          </h3>
          <div className="flex items-center gap-3.5 pt-2">
            <div className={`relative shrink-0 ${isMobileView ? 'w-[96px] h-[96px]' : 'w-[120px] h-[120px]'}`}>
              <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="13" />
                {(() => {
                  const sum = Math.max(1, benefitDonut.items.reduce((s, x) => s + x.val, 0));
                  return benefitDonut.items.map((it, idx) => {
                    if (it.val <= 0) return null;
                    const priorVal = benefitDonut.items
                      .slice(0, idx)
                      .reduce((s, x) => s + (x.val > 0 ? x.val : 0), 0);
                    const len = (it.val / sum) * donutCirc;
                    const offset = (priorVal / sum) * donutCirc;
                    return (
                      <circle
                        key={it.key}
                        cx="44"
                        cy="44"
                        r={donutR}
                        fill="none"
                        stroke={it.color}
                        strokeWidth="13"
                        strokeDasharray={`${len} ${donutCirc}`}
                        strokeDashoffset={-offset}
                      />
                    );
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center px-1">
                <span className={`${isMobileView ? 'text-[10.5px]' : 'text-xs'} font-extrabold text-slate-900`}>
                  {benefitDonut.isClaims ? `${benefitDonut.total} Tebus` : fmtRpShort(benefitDonut.total)}
                </span>
                <span className="text-[7.5px] font-semibold text-slate-500 mt-0.5">Total Manfaat</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5 text-[11px]">
              {benefitDonut.items.map((it) => (
                <div key={it.key} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: it.color }} />
                    <span className="font-bold text-slate-700 truncate">{it.label}</span>
                  </span>
                  <span className="font-extrabold text-slate-900 shrink-0">{it.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Kinerja Program (Ringkasan) Table */}
      <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#0B7A4B]" />
            Kinerja Program (Ringkasan)
          </h3>
          <button
            type="button"
            onClick={onOpenCategories}
            className="text-[10.5px] font-bold text-[#0B7A4B] inline-flex items-center gap-0.5 hover:underline cursor-pointer"
          >
            Lihat Detail Program <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[10px] sm:text-xs min-w-[540px]">
            <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-3 py-2 font-bold">Kategori</th>
                <th className="px-2 py-2 font-bold text-right">Program Aktif</th>
                <th className="px-2 py-2 font-bold text-right">Diterbitkan</th>
                <th className="px-2 py-2 font-bold text-right">Digunakan</th>
                <th className="px-2 py-2 font-bold text-right">Nilai Manfaat</th>
                <th className="px-3 py-2 font-bold w-[150px]">Efektivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orderedCategories.map((cat) => {
                const ic = CAT_ICON_MAP[cat.slug] || CAT_ICON_MAP.food;
                const Icon = ic.Icon;
                const eff = cat.redemption_rate;
                return (
                  <tr key={cat.id} className="hover:bg-emerald-50/30 transition">
                    <td className="px-3 py-2.5 font-extrabold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${ic.cls} shrink-0`} />
                        {cat.name}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-700">{cat.active_offers_count}</td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-700">{cat.claims_count.toLocaleString('id-ID')}</td>
                    <td className="px-2 py-2.5 text-right font-bold text-slate-900">{cat.redeemed_count.toLocaleString('id-ID')}</td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-700 whitespace-nowrap">
                      {fmtRpShort(cat.benefit_value ?? 0)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] via-[#16A34A] to-[#84CC16]"
                            style={{ width: `${Math.min(100, eff)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-extrabold text-slate-900 text-[10px]">
                          {eff.toFixed(1).replace('.', ',')}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Row 5: Insight Utama & Rekomendasi Tindak Lanjut */}
      <div className={`grid ${isMobileView ? 'grid-cols-1 gap-2.5' : 'grid-cols-2 gap-3'}`}>
        <section className="rounded-2xl bg-[#F4FCF7] border border-[#D4F3E0] p-3.5 space-y-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Lightbulb className="w-4 h-4 text-[#0B7A4B]" />
            Insight Utama
          </h3>
          <ul className="space-y-1.5 text-[11px] sm:text-xs text-slate-700">
            {insights.map((txt, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span className="leading-snug">{txt}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-amber-600" />
            Rekomendasi Tindak Lanjut
          </h3>
          <ol className="space-y-1.5 text-[11px] sm:text-xs text-slate-700">
            {recs.map((txt, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="w-4.5 h-4.5 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-snug">{txt}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Row 6: Bottom 5 Action Pill Buttons */}
      <div className={`grid grid-cols-5 pt-0.5 ${isMobileView ? 'gap-1' : 'gap-2'}`}>
        <button
          type="button"
          onClick={onOpenCategories}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7px]' : 'py-2.5 px-2 gap-1 text-[11px]'
          }`}
        >
          <BarChart3 className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Detail Program</span>
        </button>

        <button
          type="button"
          onClick={() => benefitDistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7px]' : 'py-2.5 px-2 gap-1 text-[11px]'
          }`}
        >
          <Layers className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Analisis Manfaat</span>
        </button>

        <button
          type="button"
          onClick={onOpenRegions}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7px]' : 'py-2.5 px-2 gap-1 text-[11px]'
          }`}
        >
          <Users className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Dampak Ekosistem</span>
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7px]' : 'py-2.5 px-2 gap-1 text-[11px]'
          }`}
        >
          <Download className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Unduh Laporan</span>
        </button>

        <button
          type="button"
          onClick={onOpenTargetModal}
          className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7px]' : 'py-2.5 px-2 gap-1 text-[11px]'
          }`}
        >
          <Target className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
          <span className="truncate">Rencana Optimasi</span>
        </button>
      </div>
    </div>
  );
}
