import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Coins,
  Download,
  GraduationCap,
  Heart,
  HeartPulse,
  Layers,
  Lightbulb,
  Music,
  Percent,
  PieChart,
  Plane,
  RefreshCw,
  ShoppingBag,
  Store,
  Target,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatRupiah } from '../../utils/format';
import {
  EconomyCoinsArrowSvg,
  GrowthSproutBarsSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv } from '../marketing/MarketingTypes.tsx';

type EconRangeKey = 'month' | '3m' | '6m' | '12m' | 'all' | 'custom';

interface EconomyResponse {
  kpi: {
    benefit_value: number;
    upsell_value: number;
    gmv_total: number;
    upsell_share_pct: number;
    redemption_rate: number;
    compliance_rate: number;
    member_retention_pct: number;
    active_partner_pct: number;
    avg_per_member: number;
    avg_per_partner: number;
    avg_per_redemption: number;
    used_count: number;
    total_claims: number;
    active_partners: number;
    total_members: number;
  };
  trend: { date: string; label: string; benefit: number; upsell: number; total: number }[];
  composition: {
    food_benefit: number;
    fun_benefit: number;
    upsell: number;
    other_benefit: number;
  };
  categories: {
    id: number;
    slug: string;
    name: string;
    status: string;
    benefit_value: number;
    upsell_value: number;
    total_value: number;
    share_pct: number;
    used_count: number;
    claims_count: number;
    redemption_rate: number;
  }[];
}

function formatCompactRp(value: number): string {
  if (value >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (value >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (value >= 1_000) return `Rp ${Math.round(value / 1_000)} rb`;
  return formatRupiah(value);
}

function getCatMeta(slug: string) {
  switch (slug) {
    case 'food':
      return { Icon: Utensils, color: 'text-[#0B7A4B]' };
    case 'fun':
      return { Icon: Music, color: 'text-violet-600' };
    case 'care':
      return { Icon: Heart, color: 'text-rose-500' };
    case 'daily':
      return { Icon: ShoppingBag, color: 'text-amber-500' };
    case 'travel':
      return { Icon: Plane, color: 'text-sky-600' };
    case 'services':
      return { Icon: Wrench, color: 'text-indigo-600' };
    case 'learn-events':
      return { Icon: GraduationCap, color: 'text-rose-600' };
    default:
      return { Icon: Layers, color: 'text-slate-600' };
  }
}

export function ManagementEconomyView({
  onBack,
  onOpenDecisions,
}: {
  onBack: () => void;
  onOpenDecisions: () => void;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [range, setRange] = useState<EconRangeKey>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [econ, setEcon] = useState<EconomyResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [simOpen, setSimOpen] = useState(false);
  const [simPartners, setSimPartners] = useState(50);
  const [simClaimsPerPartner, setSimClaimsPerPartner] = useState(40);
  const [simAvgBenefit, setSimAvgBenefit] = useState(20000);
  const [simAvgUpsell, setSimAvgUpsell] = useState(15000);

  const loadEconomy = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && customFrom) qs.set('from', customFrom);
      if (range === 'custom' && customTo) qs.set('to', customTo);
      const res = await apiRequest<EconomyResponse>(
        `/operations/management/economy?${qs.toString()}`
      );
      setEcon(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat analisis ekonomi', 'error');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo, showToast]);

  useEffect(() => {
    loadEconomy();
  }, [loadEconomy]);

  const kpi = econ?.kpi;
  const topCat = useMemo(() => {
    if (!econ?.categories?.length) return null;
    return [...econ.categories].sort((a, b) => b.total_value - a.total_value)[0];
  }, [econ]);

  const compSlices = useMemo(() => {
    const c = econ?.composition;
    const total = Math.max(1, kpi?.gmv_total ?? 0);
    return [
      { key: 'food', label: 'Manfaat FOOD', value: c?.food_benefit ?? 0, pct: kpi?.gmv_total ? Math.round(((c?.food_benefit ?? 0) / total) * 100) : 0, color: '#16A34A' },
      { key: 'fun', label: 'Manfaat FUN', value: c?.fun_benefit ?? 0, pct: kpi?.gmv_total ? Math.round(((c?.fun_benefit ?? 0) / total) * 100) : 0, color: '#84CC16' },
      { key: 'upsell', label: 'Upsell Sukarela', value: c?.upsell ?? 0, pct: kpi?.gmv_total ? Math.round(((c?.upsell ?? 0) / total) * 100) : 0, color: '#FACC15' },
      { key: 'other', label: 'Kategori Lain', value: c?.other_benefit ?? 0, pct: kpi?.gmv_total ? Math.round(((c?.other_benefit ?? 0) / total) * 100) : 0, color: '#8B5CF6' },
    ];
  }, [econ, kpi]);

  const handleExport = () => {
    if (!econ) return;
    downloadCsv(
      `ekonomi-platform-gratoz-${range}.csv`,
      ['Kategori', 'Status', 'Nilai Manfaat Gratis (Rp)', 'Kontribusi (%)', 'Upsell Sukarela (Rp)', 'Total Ekonomi (Rp)', 'Redemption (%)'],
      econ.categories.map((c) => [
        c.name,
        c.status,
        c.benefit_value,
        `${c.share_pct}%`,
        c.upsell_value,
        c.total_value,
        `${c.redemption_rate}%`,
      ])
    );
    showToast('Laporan ekonomi platform berhasil diunduh (CSV).', 'success');
  };

  // Dual-line SVG chart geometry
  const trend = econ?.trend?.length ? econ.trend : [{ date: '', label: '-', benefit: 0, upsell: 0, total: 0 }];
  const w = 240;
  const h = 88;
  const padX = 14;
  const padTop = 12;
  const padBottom = 10;
  const usableW = w - padX * 2;
  const usableH = h - padTop - padBottom;
  const maxY = Math.max(1, ...trend.map((p) => Math.max(p.benefit, p.upsell)));

  const benefitPts = trend.map((p, i) => ({
    x: trend.length === 1 ? w / 2 : padX + (i / (trend.length - 1)) * usableW,
    y: padTop + usableH - (p.benefit / maxY) * usableH,
    v: p.benefit,
  }));
  const upsellPts = trend.map((p, i) => ({
    x: trend.length === 1 ? w / 2 : padX + (i / (trend.length - 1)) * usableW,
    y: padTop + usableH - (p.upsell / maxY) * usableH,
    v: p.upsell,
  }));
  const bLine = benefitPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const bArea = `${bLine} L${benefitPts[benefitPts.length - 1].x.toFixed(1)},${padTop + usableH} L${benefitPts[0].x.toFixed(1)},${padTop + usableH} Z`;
  const uLine = upsellPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const uArea = `${uLine} L${upsellPts[upsellPts.length - 1].x.toFixed(1)},${padTop + usableH} L${upsellPts[0].x.toFixed(1)},${padTop + usableH} Z`;

  // Donut
  const dR = 25;
  const dCirc = 2 * Math.PI * dR;
  let dOffset = 0;

  const simRedemptions = simPartners * simClaimsPerPartner;
  const simBenefit = simRedemptions * simAvgBenefit;
  const simUpsell = simRedemptions * simAvgUpsell;
  const simGmv = simBenefit + simUpsell;

  return (
    <>
      {!isMobileView ? (
        <div className="space-y-4">
          {/* Desktop Emerald Wave Hero Banner */}
          <section
            className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[112px] flex items-center justify-between gap-6 shadow-[0_12px_28px_-14px_rgba(4,75,47,0.52)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <svg
              viewBox="0 0 1200 140"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0H295C210 52 115 92 0 132V0Z" fill="#023F27" fillOpacity="0.28" />
              <path d="M680 140C855 88 1020 58 1200 10V140H680Z" fill="#4ADE80" fillOpacity="0.34" />
            </svg>

            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <EconomyCoinsArrowSvg className="w-16 h-16 shrink-0" />
              <span className="h-[60px] w-px bg-white/35 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[30px] font-black leading-[1.08] tracking-tight">
                  Analisis Ekonomi Platform dan Kinerja Keuangan
                </h2>
                <p className="text-[14.5px] text-emerald-50/95 font-medium">
                  Memantau nilai manfaat gratis, transaksi sukarela, efisiensi, dan keberlanjutan ekonomi GRATOZ secara menyeluruh.
                </p>
              </div>
            </div>

            <GrowthSproutBarsSvg className="relative z-10 w-[112px] h-[84px] shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
          </section>

          {/* 6 Period Filter Pills */}
          <div className="grid grid-cols-6 gap-2.5">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'month', label: 'Bulan Ini' },
                { key: '3m', label: '3 Bulan' },
                { key: '6m', label: '6 Bulan' },
                { key: '12m', label: '12 Bulan' },
                { key: 'custom', label: 'Periode Custom' },
              ] as const
            ).map((pill) => {
              const active = range === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setRange(pill.key)}
                  className={`gratoz-press py-2.5 px-3 rounded-full text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition shadow-2xs ${
                    active
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                  }`}
                >
                  {(pill.key === 'month' || pill.key === 'custom') && (
                    <Calendar className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0A6A42]'}`} />
                  )}
                  <span>{pill.label}</span>
                  {pill.key === 'custom' && <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {range === 'custom' && (
            <div className="grid grid-cols-2 gap-3 bg-white rounded-2xl border border-slate-200 p-3 text-xs shadow-2xs">
              <label className="space-y-1 font-bold text-slate-600">
                <span>Dari Tanggal</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
                />
              </label>
              <label className="space-y-1 font-bold text-slate-600">
                <span>Sampai Tanggal</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
                />
              </label>
            </div>
          )}

          {/* Row 1: 5 Horizontal Pastel KPI Cards */}
          <div className="grid grid-cols-5 gap-3">
            {[
              {
                label: 'Nilai Manfaat',
                val: formatCompactRp(kpi?.benefit_value ?? 0),
                sub: `${kpi?.used_count ?? 0} Tebus`,
                bg: 'bg-[#EEFBF3]',
                border: 'border-[#D4F3E0]',
                Icon: Coins,
                iconCls: 'text-[#0B9E4E]',
                subCls: 'text-[#0B7A4B]',
              },
              {
                label: 'Upsell Sukarela',
                val: formatCompactRp(kpi?.upsell_value ?? 0),
                sub: 'Sukarela',
                bg: 'bg-[#EEF6FF]',
                border: 'border-[#D7E9FF]',
                Icon: Wallet,
                iconCls: 'text-teal-600',
                subCls: 'text-teal-700',
              },
              {
                label: 'Rata2 / Tebus',
                val: formatCompactRp(kpi?.avg_per_redemption ?? 0),
                sub: 'Nilai Rata2',
                bg: 'bg-[#FFF9EB]',
                border: 'border-[#FCE9BA]',
                Icon: TrendingUp,
                iconCls: 'text-amber-500',
                subCls: 'text-amber-700',
              },
              {
                label: 'Porsi Upsell',
                val: `${kpi?.upsell_share_pct ?? 0}%`,
                sub: 'dr GMV',
                bg: 'bg-[#F5F3FF]',
                border: 'border-[#DDD6FE]',
                Icon: Percent,
                iconCls: 'text-violet-600',
                subCls: 'text-violet-700',
              },
              {
                label: 'GMV Ekonomi',
                val: formatCompactRp(kpi?.gmv_total ?? 0),
                sub: `${kpi?.redemption_rate ?? 0}% Tebus`,
                bg: 'bg-[#FFF1F3]',
                border: 'border-[#FCD9DF]',
                Icon: RefreshCw,
                iconCls: 'text-rose-500',
                subCls: 'text-[#0B7A4B]',
              },
            ].map((card) => {
              const Icon = card.Icon;
              return (
                <div
                  key={card.label}
                  className={`rounded-[20px] border ${card.bg} ${card.border} px-4 py-3.5 flex items-center gap-3.5 shadow-2xs`}
                >
                  <Icon className={`w-10 h-10 shrink-0 stroke-[1.9] ${card.iconCls}`} />
                  <div className="min-w-0 flex-1 text-center">
                    <p className="text-[22px] font-black text-slate-950 leading-none truncate tabular-nums">
                      {card.val}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                      {card.label}
                    </p>
                    <span className={`inline-block mt-1 text-[11px] font-extrabold ${card.subCls}`}>
                      {card.sub}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {loading && !econ ? (
            <div className="h-64 rounded-[22px] bg-slate-100 animate-pulse" />
          ) : (
            <>
              {/* Row 2: 4-Column Analytics Row */}
              <div className="grid grid-cols-12 gap-3.5 items-stretch">
                {/* Card 1: Tren Manfaat & Upsell */}
                <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5 truncate">
                      <BarChart3 className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                      <span className="truncate">Tren Manfaat &amp; Upsell</span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-extrabold">
                    <span className="px-2 py-0.5 rounded-md bg-[#16A34A] text-white">
                      {formatCompactRp(kpi?.benefit_value ?? 0)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-violet-600 text-white">
                      {formatCompactRp(kpi?.upsell_value ?? 0)}
                    </span>
                  </div>
                  <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[126px]" aria-label="Tren nilai manfaat dan upsell">
                    <defs>
                      <linearGradient id="ecoBenFillD" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#16A34A" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#16A34A" stopOpacity="0.02" />
                      </linearGradient>
                      <linearGradient id="ecoUpsFillD" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#9333EA" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#9333EA" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {[0.25, 0.5, 0.75, 1].map((g) => (
                      <line key={g} x1={padX} x2={w - padX} y1={padTop + (1 - g) * usableH} y2={padTop + (1 - g) * usableH} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3,3" />
                    ))}
                    <path d={bArea} fill="url(#ecoBenFillD)" />
                    <path d={bLine} fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d={uArea} fill="url(#ecoUpsFillD)" />
                    <path d={uLine} fill="none" stroke="#9333EA" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    {benefitPts.map((p, i) => (
                      <circle key={`dbp-${i}`} cx={p.x} cy={p.y} r="3" fill="#FFFFFF" stroke="#16A34A" strokeWidth="2" />
                    ))}
                    {upsellPts.map((p, i) => (
                      <circle key={`dup-${i}`} cx={p.x} cy={p.y} r="2.6" fill="#FFFFFF" stroke="#9333EA" strokeWidth="1.9" />
                    ))}
                  </svg>
                  <div className="flex items-center justify-center gap-4 text-[10.5px] font-bold text-slate-600">
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1 rounded-full bg-[#16A34A]" />Nilai Manfaat</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1 rounded-full bg-violet-600" />Upsell</span>
                  </div>
                </section>

                {/* Card 2: Komposisi Nilai Ekonomi */}
                <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
                  <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5 truncate">
                    <PieChart className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                    <span className="truncate">Komposisi Nilai Ekonomi</span>
                  </h3>
                  <div className="flex items-center gap-3 my-auto">
                    <div className="relative w-[124px] h-[124px] shrink-0">
                      <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                        <circle cx="36" cy="36" r={dR} fill="none" stroke="#F1F5F9" strokeWidth="11" />
                        {(() => {
                          let localOff = 0;
                          return compSlices.map((s) => {
                            if (s.value <= 0) return null;
                            const dash = (s.value / Math.max(1, kpi?.gmv_total ?? 1)) * dCirc;
                            const off = localOff;
                            localOff += dash;
                            return (
                              <circle key={s.key} cx="36" cy="36" r={dR} fill="none" stroke={s.color} strokeWidth="11" strokeDasharray={`${dash} ${dCirc}`} strokeDashoffset={-off} />
                            );
                          });
                        })()}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                        <span className="text-[13px] font-black text-slate-950 leading-none truncate max-w-full">
                          {formatCompactRp(kpi?.gmv_total ?? 0).replace('Rp ', '')}
                        </span>
                        <span className="text-[8.5px] font-semibold text-slate-500 mt-0.5">GMV</span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 space-y-2 text-[11px]">
                      {compSlices.map((s) => (
                        <div key={s.key} className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-slate-700 truncate font-semibold">
                            <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: s.color }} />
                            <span className="truncate">{s.label}</span>
                          </span>
                          <span className="font-black text-slate-900 shrink-0 tabular-nums">{s.pct}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Card 3: Kinerja Ekonomi Platform */}
                <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
                  <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5 truncate">
                    <Target className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                    <span className="truncate">Kinerja Ekonomi Platform</span>
                  </h3>
                  <div className="space-y-2.5 text-[12px] my-auto">
                    {[
                      { icon: TrendingUp, label: 'GMV Ekonomi', value: formatCompactRp(kpi?.gmv_total ?? 0) },
                      { icon: Users, label: 'Rata2 / Member', value: formatCompactRp(kpi?.avg_per_member ?? 0) },
                      { icon: Store, label: 'Rata2 / Mitra', value: formatCompactRp(kpi?.avg_per_partner ?? 0) },
                      { icon: Coins, label: 'Rata2 / Tebus', value: formatCompactRp(kpi?.avg_per_redemption ?? 0) },
                      { icon: Wallet, label: 'Upsell Sukarela', value: formatCompactRp(kpi?.upsell_value ?? 0) },
                    ].map((row) => {
                      const RIcon = row.icon;
                      return (
                        <div key={row.label} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-slate-700 font-semibold truncate">
                            <RIcon className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span className="truncate">{row.label}</span>
                          </span>
                          <span className="font-black text-slate-950 shrink-0 tabular-nums">{row.value}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Card 4: Rasio & Kesehatan Bisnis */}
                <section className="col-span-3 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] p-4 flex flex-col justify-between gap-2">
                  <h3 className="text-[15px] font-black text-slate-900 flex items-center gap-1.5 truncate">
                    <HeartPulse className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                    <span className="truncate">Rasio &amp; Kesehatan Bisnis</span>
                  </h3>
                  <div className="space-y-2.5 text-[11.5px] my-auto">
                    {[
                      { label: 'Redemption Rate', pct: kpi?.redemption_rate ?? 0 },
                      { label: 'Porsi Upsell', pct: kpi?.upsell_share_pct ?? 0 },
                      { label: 'Kepatuhan Klaim', pct: kpi?.compliance_rate ?? 0 },
                      { label: 'Retensi Member', pct: kpi?.member_retention_pct ?? 0 },
                      { label: 'Mitra Aktif', pct: kpi?.active_partner_pct ?? 0 },
                    ].map((bar) => (
                      <div key={bar.label} className="flex items-center gap-2">
                        <span className="w-[106px] shrink-0 text-slate-700 font-semibold truncate">{bar.label}</span>
                        <span className="w-10 text-right font-black text-slate-950 shrink-0 tabular-nums">{bar.pct}%</span>
                        <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] via-[#16A34A] to-[#84CC16]"
                            style={{ width: `${Math.min(100, Math.max(0, bar.pct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Row 3: Table (7 cols) | Insight Utama (2 cols) | Rekomendasi Strategis (3 cols) */}
              <div className="grid grid-cols-12 gap-3.5 items-stretch">
                <section className="col-span-7 bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden flex flex-col">
                  <div className="px-4 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#0A6A42]" />
                    <h3 className="text-[16px] font-black text-slate-900">
                      Kinerja Ekonomi per Kategori
                    </h3>
                  </div>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left text-[12px]">
                      <thead className="bg-slate-50/75 border-b border-slate-100 text-slate-600 font-bold">
                        <tr>
                          <th className="py-2.5 pl-4 pr-2">Kategori</th>
                          <th className="py-2.5 px-2 text-center">Status</th>
                          <th className="py-2.5 px-2 text-right">Manfaat</th>
                          <th className="py-2.5 px-2 text-right">% Kontribusi</th>
                          <th className="py-2.5 px-2 text-right">Upsell</th>
                          <th className="py-2.5 px-2 text-right">Total Ekonomi</th>
                          <th className="py-2.5 pl-2 pr-4 text-right">Tebus</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(econ?.categories || []).map((c) => {
                          const meta = getCatMeta(c.slug);
                          const Icon = meta.Icon;
                          const isActive = c.status === 'active';
                          return (
                            <tr key={c.id} className="hover:bg-emerald-50/35">
                              <td className="py-2.5 pl-4 pr-2">
                                <span className="inline-flex items-center gap-2 font-extrabold text-slate-900 whitespace-nowrap">
                                  <Icon className={`w-4 h-4 ${meta.color} shrink-0`} />
                                  {c.name}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  isActive ? 'bg-[#DCFCE7] text-[#044B2F]' : 'bg-[#FFF9EB] text-amber-800 border border-[#FCE9BA]'
                                }`}>
                                  {isActive ? 'Aktif' : 'Persiapan'}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-right font-semibold text-slate-800 whitespace-nowrap tabular-nums">{formatCompactRp(c.benefit_value)}</td>
                              <td className="py-2.5 px-2 text-right text-slate-600 tabular-nums">{c.share_pct}%</td>
                              <td className="py-2.5 px-2 text-right font-semibold text-violet-700 whitespace-nowrap tabular-nums">{formatCompactRp(c.upsell_value)}</td>
                              <td className="py-2.5 px-2 text-right font-black text-slate-950 whitespace-nowrap tabular-nums">{formatCompactRp(c.total_value)}</td>
                              <td className="py-2.5 pl-2 pr-4 text-right font-black text-[#0B7A4B] tabular-nums">{c.redemption_rate}%</td>
                            </tr>
                          );
                        })}
                        <tr className="bg-[#EEFBF3] font-black text-slate-950">
                          <td className="py-2.5 pl-4 pr-2" colSpan={2}>Total</td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap tabular-nums">{formatCompactRp(kpi?.benefit_value ?? 0)}</td>
                          <td className="py-2.5 px-2 text-right tabular-nums">100%</td>
                          <td className="py-2.5 px-2 text-right text-violet-700 whitespace-nowrap tabular-nums">{formatCompactRp(kpi?.upsell_value ?? 0)}</td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap tabular-nums">{formatCompactRp(kpi?.gmv_total ?? 0)}</td>
                          <td className="py-2.5 pl-2 pr-4 text-right text-[#0B7A4B] tabular-nums">{kpi?.redemption_rate ?? 0}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="col-span-2 rounded-[22px] bg-[#F4FCF7] border border-[#D4F3E0] p-4 space-y-3">
                  <h3 className="text-[15.5px] font-black text-slate-900 flex items-center gap-1.5">
                    <Lightbulb className="w-5 h-5 text-[#0A6A42] shrink-0" />
                    <span>Insight Utama</span>
                  </h3>
                  <ul className="space-y-3 text-[11.5px] text-slate-800 leading-snug">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>Total GMV ekonomi mencapai <strong>{formatCompactRp(kpi?.gmv_total ?? 0)}</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>Kategori <strong>{topCat?.name || 'FOOD'}</strong> menyumbang {topCat?.share_pct ?? 0}% nilai ekonomi.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>Rasio upsell sukarela berada di <strong>{kpi?.upsell_share_pct ?? 0}%</strong> dari total nilai.</span>
                    </li>
                  </ul>
                </section>

                <section className="col-span-3 rounded-[22px] bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-3">
                  <h3 className="text-[15.5px] font-black text-slate-900 flex items-center gap-1.5">
                    <Target className="w-5 h-5 text-amber-500 shrink-0" />
                    <span>Rekomendasi Strategis</span>
                  </h3>
                  <ol className="space-y-3 text-[11.5px] text-slate-800 leading-snug">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#16A34A] text-white text-[10.5px] font-black flex items-center justify-center shrink-0 mt-0.5">1</span>
                      <span>Pertahankan prinsip nol wajib belanja agar tingkat kepercayaan member tinggi.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#16A34A] text-white text-[10.5px] font-black flex items-center justify-center shrink-0 mt-0.5">2</span>
                      <span>Siapkan katalog &amp; kemitraan kategori berikutnya menjelang aktivasi.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#16A34A] text-white text-[10.5px] font-black flex items-center justify-center shrink-0 mt-0.5">3</span>
                      <span>Jaga tingkat kepatuhan klaim ≥ 90% untuk efisiensi kuota mitra.</span>
                    </li>
                  </ol>
                </section>
              </div>
            </>
          )}

          {/* Bottom 5 Full-Width Pill Buttons */}
          <div className="grid grid-cols-5 gap-4 pt-0.5">
            <button
              type="button"
              onClick={onBack}
              className="gratoz-press py-3 px-4 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <BarChart3 className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span>Detail Nilai</span>
            </button>
            <button
              type="button"
              onClick={() => setRange('all')}
              className="gratoz-press py-3 px-4 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <Wallet className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span>Semua Periode</span>
            </button>
            <button
              type="button"
              onClick={() => setSimOpen(true)}
              className="gratoz-press py-3 px-4 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <Calculator className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span>Simulasi Proyeksi</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="gratoz-press py-3 px-4 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <Download className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
              <span>Unduh Laporan</span>
            </button>
            <button
              type="button"
              onClick={onOpenDecisions}
              className="gratoz-press py-3 px-4 rounded-full text-white text-[14px] font-black inline-flex items-center justify-center gap-2 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)] cursor-pointer transition"
              style={{
                background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
              }}
            >
              <TrendingUp className="w-4.5 h-4.5 shrink-0" />
              <span>Rencana Keuangan</span>
            </button>
          </div>
        </div>
      ) : (
    <div
      className="bg-white min-h-full"
    >
      {/* Seamless Diagonal Emerald Hero */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3.5 pt-2.5 pb-9' : 'px-7 pt-4 pb-11'
        }`}
        style={{
          background:
            'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
        }}
      >
        <svg
          viewBox="0 0 420 120"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ecoRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="ecoRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#ecoRibL)" />
          <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#ecoRibR)" />
        </svg>

        <div className="relative z-10 space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold cursor-pointer transition"
          >
            <ArrowLeft className="w-3 h-3" />
            Kembali ke Analisis Kategori
          </button>

          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <EconomyCoinsArrowSvg className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'} />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[14px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Analisis Ekonomi Platform dan Kinerja Keuangan
                </h2>
                <p className={`${isMobileView ? 'text-[9px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-xl`}>
                  Memantau nilai manfaat gratis, transaksi sukarela, efisiensi, dan keberlanjutan ekonomi GRATOZ secara transparan.
                </p>
              </div>
            </div>
            <GrowthSproutBarsSvg className={isMobileView ? 'w-[70px] h-[54px] shrink-0 -mr-1' : 'w-[98px] h-[74px] shrink-0'} />
          </div>
        </div>
      </section>

      {/* Overlapping White Rounded Top Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView ? 'rounded-t-[24px] px-2.5 pt-3 pb-4' : 'rounded-t-[28px] px-6 pt-5 pb-6'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-3`}
      >
        {/* Time Range Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'month', label: 'Bulan Ini' },
              { key: '3m', label: '3 Bulan' },
              { key: '6m', label: '6 Bulan' },
              { key: '12m', label: '12 Bulan' },
              { key: 'custom', label: 'Periode Custom' },
            ] as const
          ).map((pill) => {
            const active = range === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setRange(pill.key)}
                className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {(pill.key === 'month' || pill.key === 'custom') && (
                  <Calendar className={`w-3 h-3 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                {pill.label}
                {pill.key === 'custom' && <ChevronDown className="w-3 h-3" />}
              </button>
            );
          })}
        </div>

        {range === 'custom' && (
          <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl border border-slate-200 p-2.5 text-[11px]">
            <label className="space-y-1 font-bold text-slate-600">
              <span>Dari Tanggal</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
              />
            </label>
            <label className="space-y-1 font-bold text-slate-600">
              <span>Sampai Tanggal</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
              />
            </label>
          </div>
        )}

        {/* 5 Pastel Economy KPI Tiles */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <div className={`rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}>
            <Coins className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[10px]' : 'text-lg'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
              {formatCompactRp(kpi?.benefit_value ?? 0)}
            </p>
            <p className={`${isMobileView ? 'text-[6.1px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Nilai Manfaat
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9px]'} font-extrabold text-[#0B7A4B] mt-0.5`}>
              {kpi?.used_count ?? 0} Tebus
            </span>
          </div>

          <div className={`rounded-2xl bg-[#EEF6FF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}>
            <Wallet className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-teal-600`} />
            <p className={`${isMobileView ? 'text-[10px]' : 'text-lg'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
              {formatCompactRp(kpi?.upsell_value ?? 0)}
            </p>
            <p className={`${isMobileView ? 'text-[6.1px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Upsell Sukarela
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9px]'} font-extrabold text-teal-700 mt-0.5`}>
              Sukarela
            </span>
          </div>

          <div className={`rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}>
            <TrendingUp className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[10px]' : 'text-lg'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
              {formatCompactRp(kpi?.avg_per_redemption ?? 0)}
            </p>
            <p className={`${isMobileView ? 'text-[6.1px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Rata2 / Tebus
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9px]'} font-extrabold text-amber-700 mt-0.5`}>
              Nilai Rata2
            </span>
          </div>

          <div className={`rounded-2xl bg-[#F5F3FF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}>
            <Percent className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[12px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.upsell_share_pct ?? 0}%
            </p>
            <p className={`${isMobileView ? 'text-[6.1px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Porsi Upsell
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9px]'} font-extrabold text-violet-700 mt-0.5`}>
              dr GMV
            </span>
          </div>

          <div className={`rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}>
            <RefreshCw className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-rose-500`} />
            <p className={`${isMobileView ? 'text-[10px]' : 'text-lg'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
              {formatCompactRp(kpi?.gmv_total ?? 0)}
            </p>
            <p className={`${isMobileView ? 'text-[6px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              GMV Ekonomi
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9px]'} font-extrabold text-[#0B7A4B] mt-0.5`}>
              {kpi?.redemption_rate ?? 0}% Tebus
            </span>
          </div>
        </div>

        {loading && !econ ? (
          <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
        ) : (
          <>
            {/* 2-Column Charts Row */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {/* Dual Line Chart: Nilai Manfaat vs Upsell Sukarela */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
                    <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Tren Manfaat &amp; Upsell</span>
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 text-[7.5px] sm:text-[9px] font-bold">
                  <span className="px-1.5 py-0.5 rounded bg-[#0B7A4B] text-white">
                    {formatCompactRp(kpi?.benefit_value ?? 0)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-violet-600 text-white">
                    {formatCompactRp(kpi?.upsell_value ?? 0)}
                  </span>
                </div>
                <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[70px] sm:h-[96px]" aria-label="Tren nilai manfaat dan upsell">
                  <defs>
                    <linearGradient id="ecoBenFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#16A34A" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#16A34A" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="ecoUpsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9333EA" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#9333EA" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.5, 0.75, 1].map((g) => (
                    <line key={g} x1={padX} x2={w - padX} y1={padTop + (1 - g) * usableH} y2={padTop + (1 - g) * usableH} stroke="#E2E8F0" strokeWidth="1" />
                  ))}
                  <path d={bArea} fill="url(#ecoBenFill)" />
                  <path d={bLine} fill="none" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={uArea} fill="url(#ecoUpsFill)" />
                  <path d={uLine} fill="none" stroke="#9333EA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  {benefitPts.map((p, i) => (
                    <circle key={`bp-${i}`} cx={p.x} cy={p.y} r="2.4" fill="#FFFFFF" stroke="#16A34A" strokeWidth="2" />
                  ))}
                  {upsellPts.map((p, i) => (
                    <circle key={`up-${i}`} cx={p.x} cy={p.y} r="2.2" fill="#FFFFFF" stroke="#9333EA" strokeWidth="1.8" />
                  ))}
                </svg>
                <div className="flex items-center justify-center gap-3 text-[7.5px] sm:text-[9px] font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-[#16A34A]" />Nilai Manfaat</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-violet-600" />Upsell</span>
                </div>
              </div>

              {/* Multi-Color Donut: Komposisi Nilai Ekonomi */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1.5 min-w-0">
                <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
                  <PieChart className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">Komposisi Nilai Ekonomi</span>
                </h3>
                <div className="flex items-center gap-2">
                  <div className="relative w-[68px] h-[68px] sm:w-[90px] sm:h-[90px] shrink-0">
                    <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                      <circle cx="36" cy="36" r={dR} fill="none" stroke="#F1F5F9" strokeWidth="11" />
                      {compSlices.map((s) => {
                        if (s.value <= 0) return null;
                        const dash = (s.value / Math.max(1, kpi?.gmv_total ?? 1)) * dCirc;
                        const off = dOffset;
                        dOffset += dash;
                        return (
                          <circle key={s.key} cx="36" cy="36" r={dR} fill="none" stroke={s.color} strokeWidth="11" strokeDasharray={`${dash} ${dCirc}`} strokeDashoffset={-off} />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
                      <span className="text-[9.5px] sm:text-xs font-extrabold text-slate-900 leading-none truncate max-w-full">
                        {formatCompactRp(kpi?.gmv_total ?? 0).replace('Rp ', '')}
                      </span>
                      <span className="text-[6px] sm:text-[7.5px] font-bold text-slate-500 mt-0.5">GMV</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1 text-[7.5px] sm:text-[9.5px]">
                    {compSlices.map((s) => (
                      <div key={s.key} className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-slate-700 truncate font-semibold">
                          <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{s.label}</span>
                        </span>
                        <span className="font-extrabold text-slate-900 shrink-0">{s.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column Analytical Cards */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {/* Kinerja Ekonomi Platform */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1.5 min-w-0">
                <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
                  <Target className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">Kinerja Ekonomi Platform</span>
                </h3>
                <div className="space-y-1.5 text-[8.5px] sm:text-[10.5px]">
                  {[
                    { icon: TrendingUp, label: 'GMV Ekonomi', value: formatCompactRp(kpi?.gmv_total ?? 0) },
                    { icon: Users, label: 'Rata2 / Member', value: formatCompactRp(kpi?.avg_per_member ?? 0) },
                    { icon: Store, label: 'Rata2 / Mitra', value: formatCompactRp(kpi?.avg_per_partner ?? 0) },
                    { icon: Coins, label: 'Rata2 / Tebus', value: formatCompactRp(kpi?.avg_per_redemption ?? 0) },
                    { icon: Wallet, label: 'Upsell Sukarela', value: formatCompactRp(kpi?.upsell_value ?? 0) },
                  ].map((row) => {
                    const RIcon = row.icon;
                    return (
                      <div key={row.label} className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold truncate">
                          <RIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">{row.label}</span>
                        </span>
                        <span className="font-extrabold text-slate-900 shrink-0">{row.value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Rasio & Kesehatan Bisnis */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1.5 min-w-0">
                <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
                  <HeartPulse className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">Rasio &amp; Kesehatan Bisnis</span>
                </h3>
                <div className="space-y-1.5 text-[8px] sm:text-[10px]">
                  {[
                    { label: 'Redemption Rate', pct: kpi?.redemption_rate ?? 0 },
                    { label: 'Porsi Upsell', pct: kpi?.upsell_share_pct ?? 0 },
                    { label: 'Kepatuhan Klaim', pct: kpi?.compliance_rate ?? 0 },
                    { label: 'Retensi Member', pct: kpi?.member_retention_pct ?? 0 },
                    { label: 'Mitra Aktif', pct: kpi?.active_partner_pct ?? 0 },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-slate-700 font-semibold truncate">{bar.label}</span>
                        <span className="font-extrabold text-slate-900 shrink-0">{bar.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${Math.min(100, Math.max(0, bar.pct))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Table: Kinerja Ekonomi per Kategori */}
            <div className="space-y-2">
              <h3 className="text-[12.5px] sm:text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#0B7A4B]" />
                Kinerja Ekonomi per Kategori
              </h3>
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-[9.5px] sm:text-xs min-w-[360px]">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[8.5px] sm:text-[10.5px] text-slate-500 font-bold">
                    <tr>
                      <th className="py-2 pl-3 pr-2">Kategori</th>
                      <th className="py-2 px-1 text-center">Status</th>
                      <th className="py-2 px-1.5 text-right">Manfaat</th>
                      <th className="py-2 px-1 text-right">%</th>
                      <th className="py-2 px-1.5 text-right">Upsell</th>
                      <th className="py-2 px-1.5 text-right">Total</th>
                      <th className="py-2 pl-1.5 pr-3 text-right">Tebus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(econ?.categories || []).map((c) => {
                      const meta = getCatMeta(c.slug);
                      const Icon = meta.Icon;
                      const isActive = c.status === 'active';
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/60">
                          <td className="py-2 pl-3 pr-2">
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 whitespace-nowrap">
                              <Icon className={`w-3.5 h-3.5 ${meta.color} shrink-0`} />
                              {c.name}
                            </span>
                          </td>
                          <td className="py-2 px-1 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[8px] sm:text-[9px] font-extrabold ${
                              isActive ? 'bg-[#DCFCE7] text-[#044B2F]' : 'bg-[#FFF9EB] text-amber-800 border border-[#FCE9BA]'
                            }`}>
                              {isActive ? 'Aktif' : 'Persiapan'}
                            </span>
                          </td>
                          <td className="py-2 px-1.5 text-right font-semibold text-slate-800 whitespace-nowrap">{formatCompactRp(c.benefit_value)}</td>
                          <td className="py-2 px-1 text-right text-slate-600">{c.share_pct}%</td>
                          <td className="py-2 px-1.5 text-right font-semibold text-violet-700 whitespace-nowrap">{formatCompactRp(c.upsell_value)}</td>
                          <td className="py-2 px-1.5 text-right font-extrabold text-slate-900 whitespace-nowrap">{formatCompactRp(c.total_value)}</td>
                          <td className="py-2 pl-1.5 pr-3 text-right font-extrabold text-[#0B7A4B]">{c.redemption_rate}%</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#EEFBF3] font-extrabold text-slate-900">
                      <td className="py-2 pl-3 pr-2" colSpan={2}>Total</td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">{formatCompactRp(kpi?.benefit_value ?? 0)}</td>
                      <td className="py-2 px-1 text-right">100%</td>
                      <td className="py-2 px-1.5 text-right text-violet-700 whitespace-nowrap">{formatCompactRp(kpi?.upsell_value ?? 0)}</td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">{formatCompactRp(kpi?.gmv_total ?? 0)}</td>
                      <td className="py-2 pl-1.5 pr-3 text-right text-[#0B7A4B]">{kpi?.redemption_rate ?? 0}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2-Column Insight & Recommendations */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <div className="rounded-2xl bg-[#F2FBF6] border border-[#DCF3E5] p-2.5 sm:p-3.5 space-y-1.5">
                <h3 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1">
                  <Lightbulb className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  Insight Utama
                </h3>
                <ul className="space-y-1.5 text-[8.5px] sm:text-[10.5px] text-slate-700 leading-snug">
                  <li className="flex items-start gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>Total GMV ekonomi mencapai <strong>{formatCompactRp(kpi?.gmv_total ?? 0)}</strong>.</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>Kategori <strong>{topCat?.name || 'FOOD'}</strong> menyumbang {topCat?.share_pct ?? 0}% nilai ekonomi.</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>Rasio upsell sukarela berada di <strong>{kpi?.upsell_share_pct ?? 0}%</strong> dari total nilai.</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-[#FFFDF0] border border-[#FCE9BA] p-2.5 sm:p-3.5 space-y-1.5">
                <h3 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  Rekomendasi Strategis
                </h3>
                <ol className="space-y-1.5 text-[8.5px] sm:text-[10.5px] text-slate-700 leading-snug">
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">1</span>
                    <span>Pertahankan prinsip nol wajib belanja agar tingkat kepercayaan member tinggi.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">2</span>
                    <span>Siapkan katalog &amp; kemitraan kategori berikutnya menjelang aktivasi.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">3</span>
                    <span>Jaga tingkat kepatuhan klaim ≥ 90% untuk efisiensi kuota mitra.</span>
                  </li>
                </ol>
              </div>
            </div>
          </>
        )}

        {/* Bottom 5-Button Pill Bar */}
        <div className={`grid ${isMobileView ? 'grid-cols-2 gap-1.5' : 'grid-cols-5 gap-2'} pt-1`}>
          <button
            type="button"
            onClick={onBack}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/55 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Detail Nilai
          </button>
          <button
            type="button"
            onClick={() => setRange('all')}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Semua Periode
          </button>
          <button
            type="button"
            onClick={() => setSimOpen(true)}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Simulasi Proyeksi
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Unduh Laporan
          </button>
          <button
            type="button"
            onClick={onOpenDecisions}
            className={`gratoz-press py-2.5 px-2 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer whitespace-nowrap ${isMobileView ? 'col-span-2' : ''}`}
          >
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            Rencana Keuangan
          </button>
        </div>
      </div>
    </div>
      )}

      {/* Interactive Projection Simulator Modal */}
      {simOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSimOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-[#0B7A4B]" />
                  Simulasi Proyeksi Ekonomi
                </h4>
                <button type="button" onClick={() => setSimOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 font-bold text-slate-700">
                    <span>Target Mitra Aktif</span>
                    <input type="number" min={1} value={simPartners} onChange={(e) => setSimPartners(Math.max(1, Number(e.target.value)))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="space-y-1 font-bold text-slate-700">
                    <span>Tebus / Mitra / Bln</span>
                    <input type="number" min={1} value={simClaimsPerPartner} onChange={(e) => setSimClaimsPerPartner(Math.max(1, Number(e.target.value)))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="space-y-1 font-bold text-slate-700">
                    <span>Nilai Manfaat (Rp)</span>
                    <input type="number" min={0} step={1000} value={simAvgBenefit} onChange={(e) => setSimAvgBenefit(Math.max(0, Number(e.target.value)))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="space-y-1 font-bold text-slate-700">
                    <span>Upsell Rata2 (Rp)</span>
                    <input type="number" min={0} step={1000} value={simAvgUpsell} onChange={(e) => setSimAvgUpsell(Math.max(0, Number(e.target.value)))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                </div>

                <div className="rounded-2xl bg-[#EEFBF3] border border-[#DCF3E5] p-3 space-y-1.5">
                  <div className="flex justify-between"><span className="text-slate-600">Total Penebusan/bln</span><strong>{simRedemptions.toLocaleString('id-ID')} voucher</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Nilai Manfaat Gratis</span><strong className="text-[#0B7A4B]">{formatRupiah(simBenefit)}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Proyeksi Upsell Sukarela</span><strong className="text-violet-700">{formatRupiah(simUpsell)}</strong></div>
                  <div className="flex justify-between pt-1.5 border-t border-emerald-200"><span className="font-extrabold text-[#044B2F]">Total GMV / Bulan</span><strong className="text-sm font-extrabold text-[#044B2F]">{formatRupiah(simGmv)}</strong></div>
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </>
  );
}
