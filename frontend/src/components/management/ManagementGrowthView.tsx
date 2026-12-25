import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  Handshake,
  Lightbulb,
  MapPin,
  RefreshCw,
  Store,
  Target,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  GrowthSproutBarsSvg,
  GrowthUsersBarsSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv } from '../marketing/MarketingTypes.tsx';

type GrowthRangeKey = '30d' | '3m' | '6m' | '12m' | 'custom';

interface GrowthTrendPoint {
  date: string;
  label: string;
  count: number;
}

interface GrowthRegionRow {
  city: string;
  total_members: number;
  new_members: number;
  member_growth_pct: number;
  total_partners: number;
  new_partners: number;
  partner_growth_pct: number;
}

interface ManagementGrowthResponse {
  kpi: {
    total_members: number;
    new_members: number;
    member_growth_pct: number;
    member_retention_pct: number;
    retained_members_count: number;
    total_partners: number;
    new_partners: number;
    partner_growth_pct: number;
    active_partners: number;
    active_partner_pct: number;
  };
  member_trend: GrowthTrendPoint[];
  partner_trend: GrowthTrendPoint[];
  member_composition: {
    active: number;
    new_in_range: number;
    unverified: number;
    restricted: number;
    suspended: number;
  };
  partner_composition: {
    active: number;
    new_in_range: number;
    pending: number;
    suspended: number;
  };
  regions: GrowthRegionRow[];
}

function ComboTrendChart({
  title,
  icon: Icon,
  points,
  gradId,
}: {
  title: string;
  icon: typeof Users;
  points: GrowthTrendPoint[];
  gradId: string;
}) {
  const safePts = points.length ? points : [{ date: '', label: '-', count: 0 }];
  const w = 240;
  const h = 88;
  const padX = 16;
  const padTop = 12;
  const padBottom = 10;
  const usableW = w - padX * 2;
  const usableH = h - padTop - padBottom;
  const maxVal = Math.max(1, ...safePts.map((p) => p.count));
  const barW = Math.min(18, usableW / Math.max(1, safePts.length) - 6);

  const coords = safePts.map((pt, i) => ({
    x: safePts.length === 1 ? w / 2 : padX + (i / (safePts.length - 1)) * usableW,
    y: padTop + usableH - (pt.count / maxVal) * usableH,
    ...pt,
  }));
  const lineD = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const latest = coords[coords.length - 1]?.count ?? 0;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
          <Icon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
          <span className="truncate">{title}</span>
        </h3>
        <span className="px-1.5 py-0.5 rounded-md bg-[#0B7A4B] text-white text-[8.5px] font-extrabold shrink-0">
          {latest.toLocaleString('id-ID')}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[76px] sm:h-[104px]" aria-label={title}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22C55E" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#BBF7D0" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line
            key={g}
            x1={padX - 6}
            x2={w - padX + 6}
            y1={padTop + (1 - g) * usableH}
            y2={padTop + (1 - g) * usableH}
            stroke="#E2E8F0"
            strokeWidth="1"
          />
        ))}
        {coords.map((p, i) => (
          <rect
            key={`b-${i}`}
            x={p.x - barW / 2}
            y={p.y}
            width={barW}
            height={Math.max(2, padTop + usableH - p.y)}
            rx="3"
            fill={`url(#${gradId})`}
          />
        ))}
        <path d={lineD} fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((p, i) => (
          <circle
            key={`c-${i}`}
            cx={p.x}
            cy={p.y}
            r={i === coords.length - 1 ? 3.6 : 2.5}
            fill="#FFFFFF"
            stroke="#15803D"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="flex justify-between text-[7.5px] sm:text-[9px] text-slate-500 px-1 truncate">
        <span>{safePts[0]?.label}</span>
        <span>{safePts[safePts.length - 1]?.label}</span>
      </div>
    </div>
  );
}

function CompositionDonutCard({
  title,
  icon: Icon,
  centerValue,
  centerLabel,
  slices,
}: {
  title: string;
  icon: typeof Users;
  centerValue: number;
  centerLabel: string;
  slices: { key: string; label: string; value: number; color: string }[];
}) {
  const sum = Math.max(1, slices.reduce((acc, s) => acc + s.value, 0));
  const r = 25;
  const circ = 2 * Math.PI * r;
  let offsetAcc = 0;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1.5 min-w-0">
      <h3 className="text-[10px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
        <Icon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
        <span className="truncate">{title}</span>
      </h3>
      <div className="flex items-center gap-2">
        <div className="relative w-[64px] h-[64px] sm:w-[86px] sm:h-[86px] shrink-0">
          <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
            <circle cx="36" cy="36" r={r} fill="none" stroke="#F1F5F9" strokeWidth="11" />
            {slices.map((s) => {
              if (s.value <= 0) return null;
              const dash = (s.value / sum) * circ;
              const off = offsetAcc;
              offsetAcc += dash;
              return (
                <circle
                  key={s.key}
                  cx="36"
                  cy="36"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="11"
                  strokeDasharray={`${dash} ${circ}`}
                  strokeDashoffset={-off}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11.5px] sm:text-sm font-extrabold text-slate-900 leading-none">
              {centerValue.toLocaleString('id-ID')}
            </span>
            <span className="text-[6.2px] sm:text-[8px] font-bold text-slate-500 mt-0.5">
              {centerLabel}
            </span>
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-1 text-[7.5px] sm:text-[9.5px]">
          {slices.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-slate-700 truncate font-semibold">
                <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: s.color }} />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="font-extrabold text-slate-900 shrink-0">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ManagementGrowthView({
  onBack,
  onOpenDecisions,
  onOpenRoadmap,
}: {
  onBack: () => void;
  onOpenDecisions: () => void;
  onOpenRoadmap: () => void;
}) {
  const { isMobileView } = useAuth();
  const { showToast } = useToast();

  const [range, setRange] = useState<GrowthRangeKey>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [regionFocus, setRegionFocus] = useState<'member' | 'mitra'>('member');
  const [growth, setGrowth] = useState<ManagementGrowthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadGrowth = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && customFrom) qs.set('from', customFrom);
      if (range === 'custom' && customTo) qs.set('to', customTo);
      const res = await apiRequest<ManagementGrowthResponse>(
        `/operations/management/growth?${qs.toString()}`
      );
      setGrowth(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat analisis pertumbuhan', 'error');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo, showToast]);

  useEffect(() => {
    loadGrowth();
  }, [loadGrowth]);

  const topCity = useMemo(() => {
    if (!growth?.regions?.length) return null;
    return growth.regions.find((r) => r.city !== 'Lainnya') || growth.regions[0];
  }, [growth]);

  const totals = useMemo(() => {
    const rows = growth?.regions || [];
    return rows.reduce(
      (acc, r) => ({
        totalMembers: acc.totalMembers + r.total_members,
        newMembers: acc.newMembers + r.new_members,
        totalPartners: acc.totalPartners + r.total_partners,
        newPartners: acc.newPartners + r.new_partners,
      }),
      { totalMembers: 0, newMembers: 0, totalPartners: 0, newPartners: 0 }
    );
  }, [growth]);

  const handleExport = () => {
    if (!growth) return;
    downloadCsv(
      `pertumbuhan-member-mitra-gratoz-${range}.csv`,
      ['Wilayah', 'Total Member', 'Member Baru', 'Pertumbuhan Member (%)', 'Total Mitra', 'Mitra Baru', 'Pertumbuhan Mitra (%)'],
      growth.regions.map((r) => [
        r.city,
        r.total_members,
        r.new_members,
        `${r.member_growth_pct}%`,
        r.total_partners,
        r.new_partners,
        `${r.partner_growth_pct}%`,
      ])
    );
    showToast('Laporan pertumbuhan member & mitra berhasil diunduh (CSV).', 'success');
  };

  const kpi = growth?.kpi;
  const mc = growth?.member_composition;
  const pc = growth?.partner_composition;

  return (
    <div
      className={
        isMobileView
          ? 'bg-white min-h-full'
          : 'rounded-3xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'
      }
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
            <linearGradient id="grwRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="grwRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#grwRibL)" />
          <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#grwRibR)" />
        </svg>

        <div className="relative z-10 space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold cursor-pointer transition"
          >
            <ArrowLeft className="w-3 h-3" />
            Kembali ke Ringkasan Eksekutif
          </button>

          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <GrowthUsersBarsSvg className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'} />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Analisis Pertumbuhan Member dan Mitra
                </h2>
                <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-xl`}>
                  Memantau pertumbuhan, kualitas, aktivitas, dan retensi member serta mitra GRATOZ.
                </p>
              </div>
            </div>
            <GrowthSproutBarsSvg className={isMobileView ? 'w-[74px] h-[58px] shrink-0 -mr-1' : 'w-[100px] h-[76px] shrink-0'} />
          </div>
        </div>
      </section>

      {/* Overlapping White Rounded Top Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView ? 'rounded-t-[24px] px-2.5 pt-3 pb-4' : 'rounded-t-[28px] px-6 pt-5 pb-6'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-3`}
      >
        {/* Range Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { key: '30d', label: '30 Hari' },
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
                {(pill.key === '30d' || pill.key === 'custom') && (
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

        {/* 6 Pastel KPI Tiles */}
        <div className={`grid grid-cols-6 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <div className={`rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <Users className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.total_members ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Total Member
            </p>
            <span className={`${isMobileView ? 'text-[6px]' : 'text-[9.5px]'} font-extrabold text-[#0B7A4B] mt-0.5`}>
              +{kpi?.member_growth_pct ?? 0}%
            </span>
          </div>

          <div className={`rounded-2xl bg-[#EEF6FF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <UserPlus className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-teal-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.new_members ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Member Baru
            </p>
            <span className={`${isMobileView ? 'text-[6px]' : 'text-[9.5px]'} font-extrabold text-teal-700 mt-0.5`}>
              {range.toUpperCase()}
            </span>
          </div>

          <div className={`rounded-2xl bg-[#F5F3FF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <RefreshCw className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[12px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.member_retention_pct ?? 0}%
            </p>
            <p className={`${isMobileView ? 'text-[6.1px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Retensi Member
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9.5px]'} font-extrabold text-violet-700 mt-0.5`}>
              {kpi?.retained_members_count ?? 0} Tebus
            </span>
          </div>

          <div className={`rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <Store className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.total_partners ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Total Mitra
            </p>
            <span className={`${isMobileView ? 'text-[6px]' : 'text-[9.5px]'} font-extrabold text-amber-700 mt-0.5`}>
              +{kpi?.partner_growth_pct ?? 0}%
            </span>
          </div>

          <div className={`rounded-2xl bg-[#ECFEFF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <Store className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-cyan-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.new_partners ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Mitra Baru
            </p>
            <span className={`${isMobileView ? 'text-[6px]' : 'text-[9.5px]'} font-extrabold text-cyan-700 mt-0.5`}>
              {range.toUpperCase()}
            </span>
          </div>

          <div className={`rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}>
            <Handshake className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-rose-500`} />
            <p className={`${isMobileView ? 'text-[12px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi?.active_partner_pct ?? 0}%
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
              Mitra Aktif
            </p>
            <span className={`${isMobileView ? 'text-[5.8px]' : 'text-[9.5px]'} font-extrabold text-[#0B7A4B] mt-0.5`}>
              {kpi?.active_partners ?? 0} Gerai
            </span>
          </div>
        </div>

        {loading && !growth ? (
          <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
        ) : (
          <>
            {/* 2-Column Combo Trend Charts */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <ComboTrendChart
                title="Tren Pertumbuhan Member"
                icon={Users}
                points={growth?.member_trend || []}
                gradId="grwMemBar"
              />
              <ComboTrendChart
                title="Tren Pertumbuhan Mitra"
                icon={Store}
                points={growth?.partner_trend || []}
                gradId="grwPrtBar"
              />
            </div>

            {/* 2-Column Composition Donuts */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <CompositionDonutCard
                title="Komposisi Member"
                icon={Users}
                centerValue={kpi?.total_members ?? 0}
                centerLabel="Member"
                slices={[
                  { key: 'active', label: 'Aktif', value: mc?.active ?? 0, color: '#16A34A' },
                  { key: 'new', label: 'Baru', value: mc?.new_in_range ?? 0, color: '#4ADE80' },
                  { key: 'unv', label: 'Belum Verif', value: mc?.unverified ?? 0, color: '#FACC15' },
                  { key: 'res', label: 'Dibatasi/Off', value: (mc?.restricted ?? 0) + (mc?.suspended ?? 0), color: '#94A3B8' },
                ]}
              />
              <CompositionDonutCard
                title="Komposisi Mitra"
                icon={Store}
                centerValue={kpi?.total_partners ?? 0}
                centerLabel="Mitra"
                slices={[
                  { key: 'active', label: 'Aktif', value: pc?.active ?? 0, color: '#16A34A' },
                  { key: 'new', label: 'Baru', value: pc?.new_in_range ?? 0, color: '#4ADE80' },
                  { key: 'pending', label: 'Verifikasi', value: pc?.pending ?? 0, color: '#FACC15' },
                  { key: 'suspended', label: 'Ditolak/Off', value: pc?.suspended ?? 0, color: '#94A3B8' },
                ]}
              />
            </div>

            {/* Pertumbuhan per Wilayah Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] sm:text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#0B7A4B]" />
                  Pertumbuhan per Wilayah
                </h3>
                <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-[10px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setRegionFocus('member')}
                    className={`px-3 py-1 rounded-full cursor-pointer transition ${
                      regionFocus === 'member' ? 'bg-[#0B7A4B] text-white' : 'text-slate-600'
                    }`}
                  >
                    Member
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegionFocus('mitra')}
                    className={`px-3 py-1 rounded-full cursor-pointer transition ${
                      regionFocus === 'mitra' ? 'bg-[#0B7A4B] text-white' : 'text-slate-600'
                    }`}
                  >
                    Mitra
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-[9.5px] sm:text-xs min-w-[350px]">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[8.5px] sm:text-[10.5px] text-slate-500 font-bold">
                    <tr>
                      <th className="py-2 pl-3 pr-2">Wilayah</th>
                      <th className={`py-2 px-1.5 text-right ${regionFocus === 'member' ? 'text-[#044B2F]' : ''}`}>
                        Member
                      </th>
                      <th className={`py-2 px-1.5 text-right ${regionFocus === 'member' ? 'text-[#044B2F]' : ''}`}>
                        Baru
                      </th>
                      <th className={`py-2 px-1.5 text-right ${regionFocus === 'member' ? 'text-[#044B2F]' : ''}`}>
                        Tumbuh
                      </th>
                      <th className={`py-2 px-1.5 text-right ${regionFocus === 'mitra' ? 'text-[#044B2F]' : ''}`}>
                        Mitra
                      </th>
                      <th className="py-2 pl-1.5 pr-3 text-right">Tumbuh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(growth?.regions || []).map((r) => (
                      <tr key={r.city} className="hover:bg-slate-50/60">
                        <td className="py-2 pl-3 pr-2">
                          <span className="inline-flex items-center gap-1 font-bold text-slate-900 whitespace-nowrap">
                            <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                            {r.city}
                          </span>
                        </td>
                        <td className="py-2 px-1.5 text-right font-semibold text-slate-800">{r.total_members}</td>
                        <td className="py-2 px-1.5 text-right text-slate-600">{r.new_members}</td>
                        <td className="py-2 px-1.5 text-right font-extrabold text-[#0B7A4B]">
                          +{r.member_growth_pct}%
                        </td>
                        <td className="py-2 px-1.5 text-right font-semibold text-slate-800">{r.total_partners}</td>
                        <td className="py-2 pl-1.5 pr-3 text-right font-extrabold text-[#0B7A4B]">
                          +{r.partner_growth_pct}%
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#EEFBF3] font-extrabold text-slate-900">
                      <td className="py-2 pl-3 pr-2">Total</td>
                      <td className="py-2 px-1.5 text-right">{totals.totalMembers}</td>
                      <td className="py-2 px-1.5 text-right">{totals.newMembers}</td>
                      <td className="py-2 px-1.5 text-right text-[#0B7A4B]">+{kpi?.member_growth_pct ?? 0}%</td>
                      <td className="py-2 px-1.5 text-right">{totals.totalPartners}</td>
                      <td className="py-2 pl-1.5 pr-3 text-right text-[#0B7A4B]">+{kpi?.partner_growth_pct ?? 0}%</td>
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
                    <span>Pertumbuhan member +{kpi?.member_growth_pct ?? 0}% ({kpi?.member_retention_pct ?? 0}% aktif).</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>Tingkat mitra aktif {kpi?.active_partner_pct ?? 0}% ({kpi?.active_partners ?? 0} dari {kpi?.total_partners ?? 0}).</span>
                  </li>
                  <li className="flex items-start gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>Kontribusi terbesar dari wilayah <strong>{topCity?.city || 'Indonesia'}</strong>.</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-[#FFFDF0] border border-[#FCE9BA] p-2.5 sm:p-3.5 space-y-1.5">
                <h3 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  Rekomendasi Manajemen
                </h3>
                <ol className="space-y-1.5 text-[8.5px] sm:text-[10.5px] text-slate-700 leading-snug">
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">1</span>
                    <span>Perkuat akuisisi di wilayah potensial sekitar {topCity?.city || 'kota utama'}.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">2</span>
                    <span>Dorong aktivasi member baru agar cepat menebus voucher perdana.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#0B7A4B] text-white text-[8px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">3</span>
                    <span>Tindak lanjuti {pc?.pending ?? 0} mitra yang masih menunggu verifikasi.</span>
                  </li>
                </ol>
              </div>
            </div>
          </>
        )}

        {/* Bottom Action Pill Bar */}
        <div className={`grid ${isMobileView ? 'grid-cols-2 gap-1.5' : 'grid-cols-5 gap-2'} pt-1`}>
          <button
            type="button"
            onClick={onBack}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/55 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Detail Wilayah
          </button>
          <button
            type="button"
            onClick={() => setRegionFocus('member')}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Segmentasi Member
          </button>
          <button
            type="button"
            onClick={onOpenRoadmap}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9.5px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Store className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Kinerja Mitra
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
            Rencana Pertumbuhan
          </button>
        </div>
      </div>
    </div>
  );
}
