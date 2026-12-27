import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Coins,
  Download,
  FileText,
  Flag,
  Handshake,
  Heart,
  Lightbulb,
  Scale,
  Settings,
  Share2,
  Star,
  Target,
  Ticket,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatRupiah } from '../../utils/format';

export interface MonthlyStrategicPoint {
  label: string;
  month_year: string;
  members: number;
  partners: number;
  used_vouchers: number;
  revenue: number;
  benefit_value: number;
}

export interface Projection3mPoint {
  label: string;
  short_label: string;
  actual_baseline: number;
  projected: number;
}

export interface UserSatisfactionData {
  avg_rating: number;
  review_count: number;
  feedback_count: number;
  feedback_avg_rating: number;
}

export interface StrategicCategoryRow {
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

export interface StrategicReportData {
  kpi: {
    total_members: number;
    member_growth_pct?: number;
    active_partners: number;
    active_offers: number;
    total_claims: number;
    redeemed_count: number;
    redemption_rate: number;
    no_show_rate: number;
    returning_segment_count: number;
    voluntary_upsell_total: number;
    estimated_benefit_value?: number;
    avg_upsell_per_redemption: number;
    pipeline_prospects_count: number;
    cities_total?: number;
    cities_active?: number;
  };
  comparison?: {
    active_partners: { previous: number; current: number; delta_pct: number };
    issued_vouchers: { previous: number; current: number; delta_pct: number };
    used_vouchers: { previous: number; current: number; delta_pct: number };
    benefit_value: { previous: number; current: number; delta_pct: number };
    revenue?: { previous: number; current: number; delta_pct: number };
  };
  effectiveness_breakdown?: {
    sangat_efektif: { count: number; pct: number };
    efektif: { count: number; pct: number };
    cukup_efektif: { count: number; pct: number };
    perlu_optimasi: { count: number; pct: number };
  };
  monthly_strategic_trend?: MonthlyStrategicPoint[];
  projection_3m?: Projection3mPoint[];
  user_satisfaction?: UserSatisfactionData;
  category_performance: StrategicCategoryRow[];
}

interface StrategicTargets {
  members: number;
  partners: number;
  vouchers: number;
  benefit: number;
}

type StrategicPill = 'ringkasan' | 'tren' | 'swot' | 'rekomendasi';

const TARGETS_STORAGE_KEY = 'gratoz_strategic_targets_v1';

function fmtCompactRp(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (abs >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (abs >= 1_000) return `Rp ${(val / 1_000).toFixed(0)} rb`;
  return formatRupiah(val);
}

function fmtCompactNum(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  if (Math.abs(val) >= 10_000) return `${(val / 1_000).toFixed(0)}K`;
  return val.toLocaleString('id-ID');
}

function fmtDelta(d?: number): { text: string; cls: string } {
  const n = d ?? 0;
  if (n > 0) return { text: `▲ +${n}%`, cls: 'text-[#0B7A4B]' };
  if (n < 0) return { text: `▼ ${n}%`, cls: 'text-rose-600' };
  return { text: '0%', cls: 'text-slate-500' };
}

function loadSavedTargets(fallback: StrategicTargets): StrategicTargets {
  try {
    const raw = localStorage.getItem(TARGETS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StrategicTargets>;
    return {
      members: Number(parsed.members) > 0 ? Number(parsed.members) : fallback.members,
      partners: Number(parsed.partners) > 0 ? Number(parsed.partners) : fallback.partners,
      vouchers: Number(parsed.vouchers) > 0 ? Number(parsed.vouchers) : fallback.vouchers,
      benefit: Number(parsed.benefit) > 0 ? Number(parsed.benefit) : fallback.benefit,
    };
  } catch {
    return fallback;
  }
}

export function MgmtStrategicReportView({
  data,
  orderedCategories,
  onOpenCategories,
  onOpenEffectiveness,
  onOpenEconomy,
  onOpenGrowth,
  onOpenDecisions,
  onExportCsv,
  onOpenDecisionModal,
}: {
  data: StrategicReportData;
  orderedCategories: StrategicCategoryRow[];
  onOpenCategories: () => void;
  onOpenEffectiveness: () => void;
  onOpenEconomy: () => void;
  onOpenGrowth: () => void;
  onOpenDecisions: () => void;
  onExportCsv: () => void;
  onOpenDecisionModal: () => void;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const trendRef = useRef<HTMLElement>(null);
  const swotRef = useRef<HTMLElement>(null);
  const recRef = useRef<HTMLElement>(null);

  const [activePill, setActivePill] = useState<StrategicPill>('ringkasan');
  const [satisfactionModalOpen, setSatisfactionModalOpen] = useState(false);
  const [targetEditOpen, setTargetEditOpen] = useState(false);

  const totalBenefit = data.kpi.estimated_benefit_value || data.kpi.voluntary_upsell_total;
  const totalRevenue = data.kpi.voluntary_upsell_total;

  const defaultTargets = useMemo<StrategicTargets>(
    () => ({
      members: Math.max(10, Math.ceil((data.kpi.total_members || 10) * 0.95)),
      partners: Math.max(10, Math.ceil((data.kpi.active_partners || 10) * 0.92)),
      vouchers: Math.max(20, Math.ceil((data.kpi.redeemed_count || 20) * 0.9)),
      benefit: Math.max(500_000, Math.ceil(((totalBenefit || 500_000) * 0.88) / 100_000) * 100_000),
    }),
    [data.kpi.total_members, data.kpi.active_partners, data.kpi.redeemed_count, totalBenefit]
  );

  const [targets, setTargets] = useState<StrategicTargets>(() => loadSavedTargets(defaultTargets));
  const [draftTargets, setDraftTargets] = useState<StrategicTargets>(targets);

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: StrategicTargets = {
      members: Math.max(1, Math.round(draftTargets.members || 1)),
      partners: Math.max(1, Math.round(draftTargets.partners || 1)),
      vouchers: Math.max(1, Math.round(draftTargets.vouchers || 1)),
      benefit: Math.max(1000, Math.round(draftTargets.benefit || 1000)),
    };
    setTargets(cleaned);
    try {
      localStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // ignore storage errors
    }
    setTargetEditOpen(false);
    showToast('Target strategis berhasil diperbarui.', 'success');
  };

  const handlePillClick = (pill: StrategicPill) => {
    setActivePill(pill);
    if (pill === 'tren') trendRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (pill === 'swot') swotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (pill === 'rekomendasi') recRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const topCat = useMemo(
    () => [...orderedCategories].sort((a, b) => b.redeemed_count - a.redeemed_count)[0],
    [orderedCategories]
  );
  const secondCat = useMemo(
    () => [...orderedCategories].sort((a, b) => (b.partners_count ?? 0) - (a.partners_count ?? 0))[1],
    [orderedCategories]
  );
  const inactiveCats = useMemo(
    () => orderedCategories.filter((c) => c.status !== 'active'),
    [orderedCategories]
  );

  // Real data-driven SWOT bullets
  const swot = useMemo(() => {
    const optCount = data.effectiveness_breakdown?.perlu_optimasi.count ?? 0;
    const topShare = topCat?.share_pct ?? 0;
    return {
      strengths: [
        `Rasio tebus ${data.kpi.redemption_rate}% (${data.kpi.redeemed_count} voucher)`,
        `${data.kpi.active_partners} mitra & ${data.kpi.active_offers} program aktif`,
      ],
      weaknesses: [
        `${inactiveCats.length} kategori belum aktif penuh`,
        data.kpi.no_show_rate > 0
          ? `No-show tercatat ${data.kpi.no_show_rate}% klaim`
          : `Basis member (${data.kpi.total_members}) perlu diperluas`,
      ],
      opportunities: [
        `${data.kpi.pipeline_prospects_count} prospek mitra di pipeline`,
        `Kota aktif ${data.kpi.cities_active ?? 0}/${data.kpi.cities_total ?? 0} wilayah`,
      ],
      threats: [
        topCat
          ? `Konsentrasi ${topShare}% di ${topCat.name}`
          : 'Distribusi kategori masih timpang',
        optCount > 0
          ? `${optCount} program perlu optimasi`
          : 'Persaingan promo lokal ketat',
      ],
    };
  }, [data, topCat, inactiveCats]);

  // 4 Circular Target Rings
  const ringItems = [
    {
      key: 'member',
      label: 'Member',
      pct: Math.round((data.kpi.total_members / Math.max(1, targets.members)) * 100),
      targetText: `Target ${fmtCompactNum(targets.members)}`,
      color: '#16A34A',
      track: '#DCFCE7',
    },
    {
      key: 'mitra',
      label: 'Mitra',
      pct: Math.round((data.kpi.active_partners / Math.max(1, targets.partners)) * 100),
      targetText: `Target ${fmtCompactNum(targets.partners)}`,
      color: '#2563EB',
      track: '#DBEAFE',
    },
    {
      key: 'voucher',
      label: 'Voucher',
      pct: Math.round((data.kpi.redeemed_count / Math.max(1, targets.vouchers)) * 100),
      targetText: `Target ${fmtCompactNum(targets.vouchers)}`,
      color: '#F59E0B',
      track: '#FEF3C7',
    },
    {
      key: 'manfaat',
      label: 'Manfaat',
      pct: Math.round((totalBenefit / Math.max(1, targets.benefit)) * 100),
      targetText: `Target ${fmtCompactRp(targets.benefit)}`,
      color: '#9333EA',
      track: '#F3E8FF',
    },
  ];

  // Dynamic 5 Recommendations from real DB stats
  const recommendations = useMemo(
    () => [
      {
        num: 1,
        color: '#16A34A',
        text: topCat
          ? `Perkuat program ${topCat.name} (${topCat.share_pct ?? 0}% kontribusi) dengan menambah mitra strategis di kota prioritas.`
          : 'Perkuat akuisisi mitra perdana untuk mendorong aktivasi klaim voucher.',
      },
      {
        num: 2,
        color: '#2563EB',
        text:
          inactiveCats.length > 0
            ? `Optimalkan kesiapan kategori ${inactiveCats.slice(0, 2).map((c) => c.name).join(' dan ')} menjelang peluncuran bertahap.`
            : 'Optimalkan promosi lintas kategori aktif menjelang periode puncak.',
      },
      {
        num: 3,
        color: '#F59E0B',
        text: `Tingkatkan retensi member (saat ini ${data.kpi.returning_segment_count} kunjungan berulang) lewat penawaran loyalitas.`,
      },
      {
        num: 4,
        color: '#9333EA',
        text: `Perluas nilai ekonomi platform (upsell ${fmtCompactRp(totalRevenue)}, manfaat ${fmtCompactRp(totalBenefit)}).`,
      },
      {
        num: 5,
        color: '#0D9488',
        text: `Evaluasi berkala portofolio ${data.kpi.active_offers} program aktif dan ${secondCat ? `mitra ${secondCat.name}` : 'sebaran wilayah'}.`,
      },
    ],
    [topCat, secondCat, inactiveCats, data.kpi.returning_segment_count, data.kpi.active_offers, totalRevenue, totalBenefit]
  );

  // Executive Summary Copy (used in strip & share action)
  const avgTargetPct = Math.round(
    ringItems.reduce((s, r) => s + r.pct, 0) / Math.max(1, ringItems.length)
  );
  const executiveSummary =
    data.kpi.redeemed_count > 0
      ? `GRATOZ mencatat ${data.kpi.total_members.toLocaleString('id-ID')} member, ${data.kpi.active_partners} mitra aktif, ${data.kpi.redeemed_count.toLocaleString('id-ID')} voucher digunakan (rasio ${data.kpi.redemption_rate}%), serta estimasi manfaat ${fmtCompactRp(totalBenefit)} dengan capaian target rata-rata ${avgTargetPct}%. ${avgTargetPct >= 95 ? 'Layak melanjutkan ekspansi program & penguatan ekosistem.' : 'Fokuskan akselerasi akuisisi & optimasi konversi sebelum ekspansi penuh.'}`
      : 'Belum ada transaksi voucher pada periode ini. Fokuskan tim pada aktivasi program mitra & akuisisi member awal.';

  const handleShareSummary = async () => {
    try {
      await navigator.clipboard.writeText(`Ringkasan Eksekutif GRATOZ\n${executiveSummary}`);
      showToast('Ringkasan eksekutif disalin ke clipboard.', 'success');
    } catch {
      showToast('Gagal menyalin otomatis. Gunakan Unduh Laporan.', 'error');
    }
  };

  // Multi-line SVG normalized chart (Member, Mitra, Pendapatan/Manfaat normalized to 0..100%)
  const monthlySeries = data.monthly_strategic_trend || [];
  const lastM = monthlySeries[monthlySeries.length - 1];
  const revUsesBenefit = monthlySeries.every((m) => m.revenue === 0);
  const revMax = Math.max(1, ...monthlySeries.map((m) => (revUsesBenefit ? m.benefit_value : m.revenue)));
  const memMax = Math.max(1, ...monthlySeries.map((m) => m.members));
  const patMax = Math.max(1, ...monthlySeries.map((m) => m.partners));

  const tW = 248;
  const tH = 104;
  const tPadL = 26;
  const tPadR = 32;
  const tPadT = 14;
  const tPadB = 18;
  const tPlotW = tW - tPadL - tPadR;
  const tPlotH = tH - tPadT - tPadB;
  const tStepX = monthlySeries.length > 1 ? tPlotW / (monthlySeries.length - 1) : 0;

  const lineCoords = (vals: number[], maxV: number, scaleBias = 1) =>
    vals.map((v, i) => ({
      x: monthlySeries.length === 1 ? tPadL + tPlotW / 2 : tPadL + i * tStepX,
      y: tPadT + tPlotH - (v / maxV) * tPlotH * scaleBias,
      v,
    }));

  const memPts = lineCoords(monthlySeries.map((m) => m.members), memMax, 0.92);
  const patPts = lineCoords(monthlySeries.map((m) => m.partners), patMax, 0.56);
  const revPts = lineCoords(
    monthlySeries.map((m) => (revUsesBenefit ? m.benefit_value : m.revenue)),
    revMax,
    0.3
  );
  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // 3-Month Projection Grouped Bar Chart
  const projSeries = data.projection_3m || [];
  const projMax = Math.max(4, ...projSeries.flatMap((p) => [p.actual_baseline, p.projected]));
  const pW = 220;
  const pH = 92;
  const pPadL = 24;
  const pPadR = 8;
  const pPadT = 16;
  const pPadB = 18;
  const pPlotW = pW - pPadL - pPadR;
  const pPlotH = pH - pPadT - pPadB;

  const latestMonthLabel = lastM?.month_year || 'Periode Berjalan';
  const sat = data.user_satisfaction;
  const satText = sat && sat.avg_rating > 0 ? `Rating rata-rata ${sat.avg_rating.toFixed(1)}/5 (${sat.review_count} ulasan)` : `${sat?.feedback_count ?? 0} masukan pengguna`;

  const reportLinks = [
    {
      key: 'monthly',
      title: 'Laporan Kinerja Bulanan',
      sub: `Ringkasan kinerja ${latestMonthLabel}`,
      bg: 'bg-[#EEF6FF]',
      iconCls: 'text-[#2563EB]',
      Icon: Calendar,
      onClick: onOpenCategories,
    },
    {
      key: 'effectiveness',
      title: 'Laporan Efektivitas Program',
      sub: topCat ? `Fokus evaluasi ${topCat.name} & aktif lainnya` : 'Analisis efektivitas program aktif',
      bg: 'bg-[#EEFBF3]',
      iconCls: 'text-[#16A34A]',
      Icon: Target,
      onClick: onOpenEffectiveness,
    },
    {
      key: 'economy',
      title: 'Laporan Ekonomi Platform',
      sub: `Manfaat ${fmtCompactRp(totalBenefit)} • Upsell ${fmtCompactRp(totalRevenue)}`,
      bg: 'bg-[#FFF9EB]',
      iconCls: 'text-amber-500',
      Icon: Coins,
      onClick: onOpenEconomy,
    },
    {
      key: 'growth',
      title: 'Laporan Pertumbuhan Member & Mitra',
      sub: 'Tren dan proyeksi pertumbuhan',
      bg: 'bg-[#F5F3FF]',
      iconCls: 'text-[#7C3AED]',
      Icon: TrendingUp,
      onClick: onOpenGrowth,
    },
    {
      key: 'satisfaction',
      title: 'Laporan Kepuasan Pengguna',
      sub: satText,
      bg: 'bg-[#FFF1F3]',
      iconCls: 'text-rose-500',
      Icon: Heart,
      onClick: () => setSatisfactionModalOpen(true),
    },
  ];

  const kpiCards = [
    {
      key: 'members',
      label: 'Total Member',
      value: data.kpi.total_members.toLocaleString('id-ID'),
      delta: fmtDelta(data.kpi.member_growth_pct),
      bg: 'bg-[#EEFBF3]',
      border: 'border-[#D4F3E0]',
      iconCls: 'text-[#0B9E4E]',
      Icon: Users,
    },
    {
      key: 'partners',
      label: 'Mitra Aktif',
      value: data.kpi.active_partners.toLocaleString('id-ID'),
      delta: fmtDelta(data.comparison?.active_partners.delta_pct),
      bg: 'bg-[#EEF6FF]',
      border: 'border-[#D7E9FF]',
      iconCls: 'text-[#2563EB]',
      Icon: Handshake,
    },
    {
      key: 'vouchers',
      label: 'Voucher Digunakan',
      value: data.kpi.redeemed_count.toLocaleString('id-ID'),
      delta: fmtDelta(data.comparison?.used_vouchers.delta_pct),
      bg: 'bg-[#FFF9EB]',
      border: 'border-[#FCE9BA]',
      iconCls: 'text-amber-500',
      Icon: Ticket,
    },
    {
      key: 'benefit',
      label: 'Estimasi Manfaat',
      value: fmtCompactRp(totalBenefit),
      delta: fmtDelta(data.comparison?.benefit_value.delta_pct),
      bg: 'bg-[#F5F3FF]',
      border: 'border-[#DDD6FE]',
      iconCls: 'text-[#7C3AED]',
      Icon: Star,
    },
    {
      key: 'revenue',
      label: 'Pendapatan',
      value: fmtCompactRp(totalRevenue),
      delta: fmtDelta(data.comparison?.revenue?.delta_pct),
      bg: 'bg-[#F0FDF4]',
      border: 'border-[#BBF7D0]',
      iconCls: 'text-[#16A34A]',
      Icon: TrendingUp,
    },
  ];

  const ringR = 24;
  const ringCirc = 2 * Math.PI * ringR;

  return (
    <div className={isMobileView ? 'space-y-2' : 'space-y-3.5'}>
      {!isMobileView ? (
        <>
          {/* Desktop Row 1: 4 Equal Pill Buttons */}
          <div className="grid grid-cols-4 gap-3">
            {(
              [
                { id: 'ringkasan', label: 'Ringkasan', Icon: BarChart3 },
                { id: 'tren', label: 'Tren & Proyeksi', Icon: null },
                { id: 'swot', label: 'Analisis SWOT', Icon: null },
                { id: 'rekomendasi', label: 'Rekomendasi', Icon: ChevronDown },
              ] as const
            ).map((pill) => {
              const active = activePill === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handlePillClick(pill.id)}
                  className={`gratoz-press rounded-full py-2.5 px-4 text-[13.5px] font-extrabold whitespace-nowrap inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs ${
                    active
                      ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-xs'
                      : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                  }`}
                >
                  {pill.id === 'ringkasan' && <BarChart3 className="w-4.5 h-4.5 shrink-0" />}
                  <span>{pill.label}</span>
                  {pill.id === 'rekomendasi' && <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Desktop Row 2: 5 Horizontal Pastel KPI Cards */}
          <div className="grid grid-cols-5 gap-3">
            {kpiCards.map((c) => {
              const Icon = c.Icon;
              return (
                <div
                  key={c.key}
                  className={`rounded-[18px] border ${c.bg} ${c.border} px-4 py-3.5 flex items-center gap-3.5 shadow-2xs min-w-0`}
                >
                  <Icon className={`w-10 h-10 ${c.iconCls} shrink-0 stroke-[1.9]`} />
                  <div className="min-w-0">
                    <p className="text-[22px] xl:text-[24px] font-black text-slate-950 leading-none truncate tabular-nums">
                      {c.value}
                    </p>
                    <p className="text-[11.5px] font-semibold text-slate-800 mt-1 truncate">
                      {c.label}
                    </p>
                    <span className={`text-[10.5px] font-extrabold ${c.delta.cls}`}>
                      {c.delta.text}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Row 3+4: 3-Column Bento Grid */}
          <div className="grid grid-cols-[minmax(0,1.06fr)_minmax(0,0.98fr)_minmax(0,1.14fr)] gap-3.5 items-stretch">
            {/* Left Column: Tren Kinerja Utama + Laporan Strategis */}
            <div className="flex flex-col gap-3.5 min-w-0">
              <section
                ref={trendRef}
                className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2 scroll-mt-20 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2 truncate">
                    <BarChart3 className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Tren Kinerja Utama</span>
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                    Member
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                    Mitra
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    {revUsesBenefit ? 'Manfaat' : 'Pendapatan'}
                  </span>
                </div>
                <svg viewBox={`0 0 ${tW} ${tH}`} className="w-full h-auto overflow-visible">
                  {[0, 0.5, 1].map((frac) => {
                    const y = tPadT + tPlotH - frac * tPlotH;
                    return (
                      <g key={frac}>
                        <line x1={tPadL} x2={tW - tPadR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="0.8" strokeDasharray={frac === 0 ? '' : '2,2'} />
                        <text x={tPadL - 4} y={y + 2.5} textAnchor="end" fill="#64748B" fontSize="6.2" fontWeight="600">
                          {frac === 0 ? '0' : frac === 0.5 ? '50%' : '100%'}
                        </text>
                      </g>
                    );
                  })}
                  {monthlySeries.length > 0 && (
                    <>
                      <path d={toPath(memPts)} fill="none" stroke="#16A34A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                      <path d={toPath(patPts)} fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d={toPath(revPts)} fill="none" stroke="#F59E0B" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                      {memPts.map((p, i) => (
                        <circle key={`m${i}`} cx={p.x} cy={p.y} r="2.7" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.7" />
                      ))}
                      {patPts.map((p, i) => (
                        <circle key={`p${i}`} cx={p.x} cy={p.y} r="2.5" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.7" />
                      ))}
                      {revPts.map((p, i) => (
                        <circle key={`r${i}`} cx={p.x} cy={p.y} r="2.4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.6" />
                      ))}
                      {lastM && (
                        <>
                          <g transform={`translate(${memPts[memPts.length - 1].x - 16}, ${Math.max(0, memPts[memPts.length - 1].y - 13)})`}>
                            <rect width="40" height="10.5" rx="3" fill="#16A34A" />
                            <text x="20" y="7.4" textAnchor="middle" fill="#FFFFFF" fontSize="5.8" fontWeight="800">
                              {fmtCompactNum(lastM.members)}
                            </text>
                          </g>
                          <g transform={`translate(${patPts[patPts.length - 1].x + 3}, ${patPts[patPts.length - 1].y - 5})`}>
                            <rect width="26" height="10.5" rx="3" fill="#2563EB" />
                            <text x="13" y="7.4" textAnchor="middle" fill="#FFFFFF" fontSize="5.8" fontWeight="800">
                              {fmtCompactNum(lastM.partners)}
                            </text>
                          </g>
                          <g transform={`translate(${revPts[revPts.length - 1].x + 3}, ${revPts[revPts.length - 1].y - 5})`}>
                            <rect width="28" height="10.5" rx="3" fill="#F59E0B" />
                            <text x="14" y="7.4" textAnchor="middle" fill="#FFFFFF" fontSize="5.2" fontWeight="800">
                              {fmtCompactRp(revUsesBenefit ? lastM.benefit_value : lastM.revenue).replace('Rp ', '')}
                            </text>
                          </g>
                        </>
                      )}
                      {monthlySeries.map((m, i) => (
                        <text
                          key={m.month_year}
                          x={monthlySeries.length === 1 ? tPadL + tPlotW / 2 : tPadL + i * tStepX}
                          y={tH - 3}
                          textAnchor="middle"
                          fill="#475569"
                          fontSize="6.4"
                          fontWeight="600"
                        >
                          {m.label}
                        </text>
                      ))}
                    </>
                  )}
                </svg>
              </section>

              <section className="flex-1 bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2 min-w-0">
                <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <FileText className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  Laporan Strategis
                </h2>
                <div className="divide-y divide-slate-100">
                  {reportLinks.map((rl) => {
                    const Icon = rl.Icon;
                    return (
                      <button
                        key={rl.key}
                        type="button"
                        onClick={rl.onClick}
                        className="w-full py-2.5 px-1.5 flex items-center gap-3 text-left hover:bg-emerald-50/45 rounded-xl transition cursor-pointer"
                      >
                        <span className={`w-9 h-9 rounded-xl ${rl.bg} flex items-center justify-center shrink-0`}>
                          <Icon className={`w-4.5 h-4.5 ${rl.iconCls}`} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-extrabold text-slate-950 truncate">
                            {rl.title}
                          </span>
                          <span className="block text-[11px] text-slate-500 truncate">
                            {rl.sub}
                          </span>
                        </span>
                        <ChevronRight className="w-4.5 h-4.5 text-[#16A34A] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Middle Column: Analisis SWOT + Rekomendasi Strategis */}
            <div className="flex flex-col gap-3.5 min-w-0">
              <section
                ref={swotRef}
                className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2.5 scroll-mt-20 min-w-0"
              >
                <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <Scale className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  Analisis SWOT
                </h2>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-[#E8FAEE] border border-[#C5EBD1] p-3">
                    <p className="text-[12.5px] font-black text-slate-950 text-center">Strengths</p>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-slate-800 list-disc pl-3.5">
                      {swot.strengths.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-[#EDF5FF] border border-[#CFE3FC] p-3">
                    <p className="text-[12.5px] font-black text-slate-950 text-center">Weaknesses</p>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-slate-800 list-disc pl-3.5">
                      {swot.weaknesses.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-[#FFF3E6] border border-[#F8DEC0] p-3">
                    <p className="text-[12.5px] font-black text-slate-950 text-center">Opportunities</p>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-slate-800 list-disc pl-3.5">
                      {swot.opportunities.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-[#F3EEFF] border border-[#DFD3FA] p-3">
                    <p className="text-[12.5px] font-black text-slate-950 text-center">Threats</p>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-slate-800 list-disc pl-3.5">
                      {swot.threats.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                </div>
              </section>

              <section
                ref={recRef}
                className="flex-1 bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2.5 scroll-mt-20 min-w-0"
              >
                <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <Lightbulb className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  Rekomendasi Strategis
                </h2>
                <ol className="space-y-2.5 text-[12px] leading-snug text-slate-800">
                  {recommendations.map((rec) => (
                    <li key={rec.num} className="flex items-start gap-2.5">
                      <span
                        className="w-6 h-6 rounded-full text-white text-[11.5px] font-extrabold flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: rec.color }}
                      >
                        {rec.num}
                      </span>
                      <span className="min-w-0">{rec.text}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            {/* Right Column: Pencapaian Target + Proyeksi 3 Bulan + Kesimpulan Eksekutif */}
            <div className="flex flex-col gap-3.5 min-w-0">
              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-3 min-w-0">
                <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <Target className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  Pencapaian Target
                </h2>
                <div className="grid grid-cols-4 gap-2">
                  {ringItems.map((r) => {
                    const clamped = Math.min(100, Math.max(0, r.pct));
                    const dashLen = (clamped / 100) * ringCirc;
                    return (
                      <div key={r.key} className="flex flex-col items-center text-center min-w-0">
                        <div className="relative w-[68px] h-[68px]">
                          <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
                            <circle cx="30" cy="30" r={ringR} fill="none" stroke={r.track} strokeWidth="6.2" />
                            <circle
                              cx="30"
                              cy="30"
                              r={ringR}
                              fill="none"
                              stroke={r.color}
                              strokeWidth="6.2"
                              strokeLinecap="round"
                              strokeDasharray={`${dashLen} ${ringCirc}`}
                            />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-[13px] font-black text-slate-950 tabular-nums">
                            {r.pct}%
                          </span>
                        </div>
                        <p className="text-[11.5px] font-black text-slate-900 mt-1.5 truncate max-w-full">
                          {r.label}
                        </p>
                        <p className="text-[9.5px] font-medium text-slate-500 leading-tight truncate max-w-full">
                          ({r.targetText})
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2 truncate">
                    <TrendingUp className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Proyeksi 3 Bulan ke Depan</span>
                  </h2>
                  <div className="flex items-center gap-2.5 text-[10.5px] font-bold text-slate-600 shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#0B9E4E]" />
                      Aktual
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#86EFAC]" />
                      Proyeksi
                    </span>
                  </div>
                </div>
                <svg viewBox={`0 0 ${pW} ${pH}`} className="w-full h-auto overflow-visible">
                  {[0, 0.5, 1].map((frac) => {
                    const y = pPadT + pPlotH - frac * pPlotH;
                    return (
                      <g key={frac}>
                        <line x1={pPadL} x2={pW - pPadR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="0.8" strokeDasharray={frac === 0 ? '' : '2,2'} />
                        <text x={pPadL - 4} y={y + 2.5} textAnchor="end" fill="#64748B" fontSize="6.2" fontWeight="600">
                          {fmtCompactNum(Math.round(projMax * frac))}
                        </text>
                      </g>
                    );
                  })}
                  {projSeries.map((pt, i) => {
                    const groupW = pPlotW / Math.max(1, projSeries.length);
                    const centerX = pPadL + i * groupW + groupW / 2;
                    const barW = Math.min(22, groupW * 0.32);
                    const hBase = Math.max(4, (pt.actual_baseline / projMax) * pPlotH);
                    const hProj = Math.max(6, (pt.projected / projMax) * pPlotH);
                    const yBase = pPadT + pPlotH - hBase;
                    const yProj = pPadT + pPlotH - hProj;
                    return (
                      <g key={pt.label}>
                        <rect x={centerX - barW - 2} y={yBase} width={barW} height={hBase} rx="2.5" fill="#0B9E4E" />
                        <text x={centerX - barW / 2 - 2} y={yBase - 3} textAnchor="middle" fill="#044B2F" fontSize="6" fontWeight="800">
                          {fmtCompactNum(pt.actual_baseline)}
                        </text>
                        <rect x={centerX + 2} y={yProj} width={barW} height={hProj} rx="2.5" fill="#86EFAC" />
                        <text x={centerX + barW / 2 + 2} y={yProj - 3} textAnchor="middle" fill="#15803D" fontSize="6" fontWeight="800">
                          {fmtCompactNum(pt.projected)}
                        </text>
                        <text x={centerX} y={pH - 3} textAnchor="middle" fill="#475569" fontSize="6.4" fontWeight="700">
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </section>

              <button
                type="button"
                onClick={onOpenDecisions}
                className="flex-1 w-full text-left rounded-[20px] border border-[#C6EBD3] bg-gradient-to-r from-[#E8FAEE] via-[#F4FCF7] to-[#E8FAEE] hover:from-[#DCFCE7] hover:to-[#DCFCE7] transition cursor-pointer p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <p className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                    <Flag className="w-5 h-5 text-[#0B9E4E] shrink-0" />
                    Kesimpulan Eksekutif
                  </p>
                  <p className="text-[12px] leading-relaxed text-slate-800">
                    {executiveSummary}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              </button>
            </div>
          </div>

          {/* Desktop Row 5: 4 Equal Action Pill Buttons */}
          <div className="grid grid-cols-4 gap-3.5 pt-1">
            <button
              type="button"
              onClick={onExportCsv}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Download className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Unduh Laporan</span>
            </button>

            <button
              type="button"
              onClick={handleShareSummary}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Share2 className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Bagikan Ringkasan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftTargets(targets);
                setTargetEditOpen(true);
              }}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Settings className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Atur Target</span>
            </button>

            <button
              type="button"
              onClick={onOpenDecisionModal}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 cursor-pointer transition"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Ambil Keputusan</span>
            </button>
          </div>
        </>
      ) : (
      <>
      {/* Row 1: 4 Horizontal Pills matching mockup */}
      <div className={`grid grid-cols-4 ${isMobileView ? 'gap-1' : 'gap-2'}`}>
        {(
          [
            { id: 'ringkasan', label: 'Ringkasan', Icon: BarChart3 },
            { id: 'tren', label: 'Tren & Proyeksi', Icon: null },
            { id: 'swot', label: 'Analisis SWOT', Icon: null },
            { id: 'rekomendasi', label: 'Rekomendasi', Icon: ChevronDown },
          ] as const
        ).map((pill) => {
          const active = activePill === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => handlePillClick(pill.id)}
              className={`gratoz-press rounded-full whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition font-extrabold ${
                isMobileView ? 'py-1.5 px-1 text-[8px]' : 'py-2 px-3 text-xs'
              } ${
                active
                  ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              {pill.id === 'ringkasan' && (
                <BarChart3 className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
              )}
              <span className="truncate">{pill.label}</span>
              {pill.id === 'rekomendasi' && (
                <ChevronDown className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 2: 5 Pastel KPI Tiles in 1 Horizontal Row */}
      <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
        {kpiCards.map((c) => {
          const Icon = c.Icon;
          return (
            <div
              key={c.key}
              className={`rounded-2xl border ${c.bg} ${c.border} ${
                isMobileView ? 'px-1 py-2' : 'px-2.5 py-3'
              } text-center flex flex-col items-center justify-center min-w-0`}
            >
              <Icon className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-5 h-5 mb-1'} ${c.iconCls} shrink-0`} />
              <p
                className={`${
                  isMobileView ? 'text-[10.5px]' : 'text-[16px]'
                } font-extrabold text-slate-900 leading-none truncate max-w-full`}
              >
                {c.value}
              </p>
              <p
                className={`${
                  isMobileView ? 'text-[6.5px] leading-[1.15]' : 'text-[9.5px]'
                } font-semibold text-slate-700 mt-1 line-clamp-2`}
              >
                {c.label}
              </p>
              <span className={`mt-1 ${isMobileView ? 'text-[6.5px]' : 'text-[9px]'} font-extrabold ${c.delta.cls}`}>
                {c.delta.text}
              </span>
            </div>
          );
        })}
      </div>

      {/* Row 3: Tren Kinerja Utama & Analisis SWOT (2 Columns Side-by-Side) */}
      <div className={`grid ${isMobileView ? 'grid-cols-[1.22fr_1fr] gap-1.5' : 'grid-cols-12 gap-3'}`}>
        <section
          ref={trendRef}
          className={`${isMobileView ? 'p-2' : 'col-span-7 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-1.5 scroll-mt-14 min-w-0`}
        >
          <div className="flex items-center justify-between gap-1">
            <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1 truncate`}>
              <BarChart3 className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
              <span className="truncate">Tren Kinerja Utama</span>
            </h2>
          </div>

          <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 ${isMobileView ? 'text-[6.8px]' : 'text-[9.5px]'} font-bold text-slate-600`}>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
              Member
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              Mitra
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
              {revUsesBenefit ? 'Manfaat' : 'Pendapatan'}
            </span>
          </div>

          <svg viewBox={`0 0 ${tW} ${tH}`} className="w-full h-auto overflow-visible">
            {[0, 0.5, 1].map((frac) => {
              const y = tPadT + tPlotH - frac * tPlotH;
              return (
                <g key={frac}>
                  <line
                    x1={tPadL}
                    x2={tW - tPadR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="0.8"
                    strokeDasharray={frac === 0 ? '' : '2,2'}
                  />
                  <text x={tPadL - 4} y={y + 2.5} textAnchor="end" fill="#94A3B8" fontSize="6.2" fontWeight="600">
                    {frac === 0 ? '0' : frac === 0.5 ? '50%' : '100%'}
                  </text>
                </g>
              );
            })}

            {monthlySeries.length > 0 && (
              <>
                <path d={toPath(memPts)} fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d={toPath(patPts)} fill="none" stroke="#2563EB" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d={toPath(revPts)} fill="none" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

                {memPts.map((p, i) => (
                  <circle key={`m${i}`} cx={p.x} cy={p.y} r="2.5" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.6" />
                ))}
                {patPts.map((p, i) => (
                  <circle key={`p${i}`} cx={p.x} cy={p.y} r="2.4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.6" />
                ))}
                {revPts.map((p, i) => (
                  <circle key={`r${i}`} cx={p.x} cy={p.y} r="2.3" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.5" />
                ))}

                {/* Right pill value badges on last point */}
                {lastM && (
                  <>
                    <g transform={`translate(${memPts[memPts.length - 1].x - 14}, ${Math.max(0, memPts[memPts.length - 1].y - 13)})`}>
                      <rect width="38" height="10" rx="3" fill="#16A34A" />
                      <text x="19" y="7.2" textAnchor="middle" fill="#FFFFFF" fontSize="5.8" fontWeight="800">
                        {fmtCompactNum(lastM.members)}
                      </text>
                    </g>
                    <g transform={`translate(${patPts[patPts.length - 1].x + 3}, ${patPts[patPts.length - 1].y - 5})`}>
                      <rect width="24" height="10" rx="3" fill="#2563EB" />
                      <text x="12" y="7.2" textAnchor="middle" fill="#FFFFFF" fontSize="5.8" fontWeight="800">
                        {fmtCompactNum(lastM.partners)}
                      </text>
                    </g>
                    <g transform={`translate(${revPts[revPts.length - 1].x + 3}, ${revPts[revPts.length - 1].y - 5})`}>
                      <rect width="27" height="10" rx="3" fill="#F59E0B" />
                      <text x="13.5" y="7.2" textAnchor="middle" fill="#FFFFFF" fontSize="5.2" fontWeight="800">
                        {fmtCompactRp(revUsesBenefit ? lastM.benefit_value : lastM.revenue).replace('Rp ', '')}
                      </text>
                    </g>
                  </>
                )}

                {monthlySeries.map((m, i) => (
                  <text
                    key={m.month_year}
                    x={monthlySeries.length === 1 ? tPadL + tPlotW / 2 : tPadL + i * tStepX}
                    y={tH - 3}
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="6.4"
                    fontWeight="600"
                  >
                    {m.label}
                  </text>
                ))}
              </>
            )}
          </svg>
        </section>

        <section
          ref={swotRef}
          className={`${isMobileView ? 'p-2' : 'col-span-5 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-1.5 scroll-mt-14 min-w-0`}
        >
          <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1`}>
            <Scale className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            Analisis SWOT
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            <div className={`rounded-xl bg-[#E8FAEE] border border-[#C5EBD1] ${isMobileView ? 'p-1.5' : 'p-2.5'}`}>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-extrabold text-slate-900 text-center`}>Strengths</p>
              <ul className={`mt-1 space-y-0.5 ${isMobileView ? 'text-[6.2px] leading-[1.22]' : 'text-[9.5px] leading-snug'} text-slate-700 list-disc pl-2.5`}>
                {swot.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className={`rounded-xl bg-[#EDF5FF] border border-[#CFE3FC] ${isMobileView ? 'p-1.5' : 'p-2.5'}`}>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-extrabold text-slate-900 text-center`}>Weaknesses</p>
              <ul className={`mt-1 space-y-0.5 ${isMobileView ? 'text-[6.2px] leading-[1.22]' : 'text-[9.5px] leading-snug'} text-slate-700 list-disc pl-2.5`}>
                {swot.weaknesses.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className={`rounded-xl bg-[#FFF3E6] border border-[#F8DEC0] ${isMobileView ? 'p-1.5' : 'p-2.5'}`}>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-extrabold text-slate-900 text-center`}>Opportunities</p>
              <ul className={`mt-1 space-y-0.5 ${isMobileView ? 'text-[6.2px] leading-[1.22]' : 'text-[9.5px] leading-snug'} text-slate-700 list-disc pl-2.5`}>
                {swot.opportunities.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className={`rounded-xl bg-[#F3EEFF] border border-[#DFD3FA] ${isMobileView ? 'p-1.5' : 'p-2.5'}`}>
              <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-extrabold text-slate-900 text-center`}>Threats</p>
              <ul className={`mt-1 space-y-0.5 ${isMobileView ? 'text-[6.2px] leading-[1.22]' : 'text-[9.5px] leading-snug'} text-slate-700 list-disc pl-2.5`}>
                {swot.threats.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Pencapaian Target (4 Rings) & Proyeksi 3 Bulan ke Depan */}
      <div className={`grid ${isMobileView ? 'grid-cols-[1.15fr_1fr] gap-1.5' : 'grid-cols-12 gap-3'}`}>
        <section className={`${isMobileView ? 'p-2' : 'col-span-6 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-2 min-w-0`}>
          <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1`}>
            <Target className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            Pencapaian Target
          </h2>
          <div className={`grid grid-cols-4 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
            {ringItems.map((r) => {
              const clamped = Math.min(100, Math.max(0, r.pct));
              const dashLen = (clamped / 100) * ringCirc;
              return (
                <div key={r.key} className="flex flex-col items-center text-center min-w-0">
                  <div className={`relative ${isMobileView ? 'w-[42px] h-[42px]' : 'w-[66px] h-[66px]'}`}>
                    <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
                      <circle cx="30" cy="30" r={ringR} fill="none" stroke={r.track} strokeWidth="6" />
                      <circle
                        cx="30"
                        cy="30"
                        r={ringR}
                        fill="none"
                        stroke={r.color}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={`${dashLen} ${ringCirc}`}
                      />
                    </svg>
                    <span className={`absolute inset-0 flex items-center justify-center ${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900`}>
                      {r.pct}%
                    </span>
                  </div>
                  <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-extrabold text-slate-800 mt-1 truncate max-w-full`}>
                    {r.label}
                  </p>
                  <p className={`${isMobileView ? 'text-[5.5px]' : 'text-[8.5px]'} font-medium text-slate-500 leading-tight truncate max-w-full`}>
                    ({r.targetText})
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className={`${isMobileView ? 'p-2' : 'col-span-6 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-1.5 min-w-0`}>
          <div className="flex items-center justify-between gap-1">
            <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1 truncate`}>
              <TrendingUp className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
              <span className="truncate">Proyeksi 3 Bulan ke Depan</span>
            </h2>
          </div>
          <div className={`flex items-center justify-center gap-3 ${isMobileView ? 'text-[6.8px]' : 'text-[9.5px]'} font-bold text-slate-600`}>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-[2px] bg-[#0B7A4B]" />
              Baseline
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-[2px] bg-[#86EFAC]" />
              Proyeksi
            </span>
          </div>
          <svg viewBox={`0 0 ${pW} ${pH}`} className="w-full h-auto overflow-visible">
            {[0, 0.5, 1].map((frac) => {
              const y = pPadT + pPlotH - frac * pPlotH;
              return (
                <g key={frac}>
                  <line
                    x1={pPadL}
                    x2={pW - pPadR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="0.8"
                    strokeDasharray={frac === 0 ? '' : '2,2'}
                  />
                  <text x={pPadL - 4} y={y + 2.5} textAnchor="end" fill="#94A3B8" fontSize="6.2" fontWeight="600">
                    {fmtCompactNum(Math.round(projMax * frac))}
                  </text>
                </g>
              );
            })}
            {projSeries.map((pt, i) => {
              const groupW = pPlotW / Math.max(1, projSeries.length);
              const centerX = pPadL + i * groupW + groupW / 2;
              const barW = Math.min(20, groupW * 0.32);
              const hBase = Math.max(4, (pt.actual_baseline / projMax) * pPlotH);
              const hProj = Math.max(6, (pt.projected / projMax) * pPlotH);
              const yBase = pPadT + pPlotH - hBase;
              const yProj = pPadT + pPlotH - hProj;
              return (
                <g key={pt.label}>
                  <rect x={centerX - barW - 2} y={yBase} width={barW} height={hBase} rx="2.5" fill="#0B9E4E" />
                  <text x={centerX - barW / 2 - 2} y={yBase - 3} textAnchor="middle" fill="#044B2F" fontSize="6" fontWeight="800">
                    {fmtCompactNum(pt.actual_baseline)}
                  </text>
                  <rect x={centerX + 2} y={yProj} width={barW} height={hProj} rx="2.5" fill="#86EFAC" />
                  <text x={centerX + barW / 2 + 2} y={yProj - 3} textAnchor="middle" fill="#15803D" fontSize="6" fontWeight="800">
                    {fmtCompactNum(pt.projected)}
                  </text>
                  <text x={centerX} y={pH - 3} textAnchor="middle" fill="#64748B" fontSize="6.4" fontWeight="700">
                    {isMobileView ? pt.short_label : pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Row 5: Laporan Strategis & Rekomendasi Strategis (2 Columns Side-by-Side) */}
      <div className={`grid ${isMobileView ? 'grid-cols-2 gap-1.5' : 'grid-cols-12 gap-3'}`}>
        <section className={`${isMobileView ? 'p-2' : 'col-span-6 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-1.5 min-w-0`}>
          <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1`}>
            <FileText className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            Laporan Strategis
          </h2>
          <div className="divide-y divide-slate-100">
            {reportLinks.map((rl) => {
              const Icon = rl.Icon;
              return (
                <button
                  key={rl.key}
                  type="button"
                  onClick={rl.onClick}
                  className={`w-full flex items-center gap-1.5 sm:gap-2.5 text-left hover:bg-emerald-50/40 rounded-xl transition cursor-pointer ${
                    isMobileView ? 'py-1.5 px-0.5' : 'py-2 px-1.5'
                  }`}
                >
                  <span className={`${isMobileView ? 'w-6 h-6 rounded-lg' : 'w-8 h-8 rounded-xl'} ${rl.bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${rl.iconCls}`} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${isMobileView ? 'text-[7.2px] leading-[1.15]' : 'text-[11px]'} font-extrabold text-slate-900 truncate`}>
                      {rl.title}
                    </span>
                    <span className={`block ${isMobileView ? 'text-[6px] leading-[1.15]' : 'text-[9.5px]'} text-slate-500 truncate`}>
                      {rl.sub}
                    </span>
                  </span>
                  <ChevronRight className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#16A34A] shrink-0`} />
                </button>
              );
            })}
          </div>
        </section>

        <section
          ref={recRef}
          className={`${isMobileView ? 'p-2' : 'col-span-6 p-3.5'} bg-white rounded-2xl border border-slate-200/85 shadow-2xs space-y-2 scroll-mt-14 min-w-0`}
        >
          <h2 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1`}>
            <Lightbulb className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            Rekomendasi Strategis
          </h2>
          <ol className={`space-y-1.5 ${isMobileView ? 'text-[6.5px] leading-[1.28]' : 'text-[11px] leading-snug'} text-slate-700`}>
            {recommendations.map((rec) => (
              <li key={rec.num} className="flex items-start gap-1.5 sm:gap-2">
                <span
                  className={`${isMobileView ? 'w-3.5 h-3.5 text-[7px]' : 'w-5 h-5 text-[10px]'} rounded-full text-white font-extrabold flex items-center justify-center shrink-0 mt-0.5`}
                  style={{ backgroundColor: rec.color }}
                >
                  {rec.num}
                </span>
                <span className="min-w-0">{rec.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Row 6: Kesimpulan Eksekutif Strip */}
      <button
        type="button"
        onClick={onOpenDecisions}
        className={`w-full text-left rounded-2xl border border-[#C6EBD3] bg-gradient-to-r from-[#E8FAEE] via-[#F4FCF7] to-[#E8FAEE] hover:from-[#DCFCE7] hover:to-[#DCFCE7] transition cursor-pointer flex items-center justify-between gap-2.5 ${
          isMobileView ? 'px-2.5 py-2' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Flag className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B9E4E] shrink-0 mt-0.5`} />
          <div className="min-w-0">
            <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900`}>
              Kesimpulan Eksekutif
            </p>
            <p className={`${isMobileView ? 'text-[7px] leading-[1.3]' : 'text-[11px] leading-relaxed'} text-slate-700 mt-0.5`}>
              {executiveSummary}
            </p>
          </div>
        </div>
        <ChevronRight className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B] shrink-0`} />
      </button>

      {/* Row 7: 4 Bottom Action Pill Buttons */}
      <div className={`grid grid-cols-4 pt-0.5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
        <button
          type="button"
          onClick={onExportCsv}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
          }`}
        >
          <Download className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Unduh Laporan</span>
        </button>

        <button
          type="button"
          onClick={handleShareSummary}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
          }`}
        >
          <Share2 className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Bagikan</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDraftTargets(targets);
            setTargetEditOpen(true);
          }}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
          }`}
        >
          <Settings className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
          <span className="truncate">Atur Target</span>
        </button>

        <button
          type="button"
          onClick={onOpenDecisionModal}
          className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
            isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
          }`}
        >
          <CheckCircle2 className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
          <span className="truncate">Ambil Keputusan</span>
        </button>
      </div>
      </>
      )}

      {/* User Satisfaction Modal */}
      {satisfactionModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSatisfactionModalOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-rose-500" />
                  Laporan Kepuasan Pengguna
                </h4>
                <button type="button" onClick={() => setSatisfactionModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <div className="rounded-xl bg-[#FFF1F3] border border-[#FCD9DF] p-3 flex justify-between items-center">
                  <span className="font-semibold text-slate-700">Rating Ulasan Mitra</span>
                  <span className="font-extrabold text-rose-600">{(sat?.avg_rating ?? 0).toFixed(2)} / 5.00</span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between items-center">
                  <span className="font-semibold text-slate-700">Jumlah Ulasan Tercatat</span>
                  <span className="font-extrabold text-slate-900">{sat?.review_count ?? 0} ulasan</span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between items-center">
                  <span className="font-semibold text-slate-700">Masukan Aplikasi (Feedback)</span>
                  <span className="font-extrabold text-slate-900">
                    {sat?.feedback_count ?? 0} ({(sat?.feedback_avg_rating ?? 0).toFixed(1)}/5)
                  </span>
                </div>
                <button type="button" onClick={() => setSatisfactionModalOpen(false)} className="w-full py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Edit Strategic Targets Modal */}
      {targetEditOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setTargetEditOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-[#0B7A4B]" />
                  Atur Target Strategis
                </h4>
                <button type="button" onClick={() => setTargetEditOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveTargets} className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Member</label>
                  <input
                    type="number"
                    min={1}
                    value={draftTargets.members}
                    onChange={(e) => setDraftTargets({ ...draftTargets, members: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Mitra Aktif</label>
                  <input
                    type="number"
                    min={1}
                    value={draftTargets.partners}
                    onChange={(e) => setDraftTargets({ ...draftTargets, partners: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Voucher Digunakan</label>
                  <input
                    type="number"
                    min={1}
                    value={draftTargets.vouchers}
                    onChange={(e) => setDraftTargets({ ...draftTargets, vouchers: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Estimasi Manfaat (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    step={50000}
                    value={draftTargets.benefit}
                    onChange={(e) => setDraftTargets({ ...draftTargets, benefit: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <button
                  type="submit"
                  className="gratoz-press w-full py-2.5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] text-white font-extrabold cursor-pointer"
                >
                  Simpan Target
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
