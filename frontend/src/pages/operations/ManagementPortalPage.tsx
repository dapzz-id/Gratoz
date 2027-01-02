import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Coins,
  Compass,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  Lightbulb,
  Lock,
  Mail,
  Megaphone,
  Menu,
  MoreVertical,
  Music2,
  Plane,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Store,
  Target,
  Ticket,
  TrendingUp,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import {
  AdminHeroRibbonBg,
  MgmtBarsArrowOutlineSvg,
  MgmtBarsMagnifyOutlineSvg,
  MgmtBarsSproutSvg,
  MgmtChessKnightSproutSvg,
  MgmtTargetArrowSvg,
  MgmtTargetOutlineSvg,
} from '../../components/admin/AdminHeroArtwork';
import {
  MgmtEffectivenessView,
  type BenefitTrendPoint,
  type EffectivenessTier,
} from '../../components/management/MgmtEffectivenessView';
import {
  MgmtStrategicReportView,
  type MonthlyStrategicPoint,
  type Projection3mPoint,
  type UserSatisfactionData,
} from '../../components/management/MgmtStrategicReportView';
import { ManagementGrowthView } from '../../components/management/ManagementGrowthView';
import { ManagementEconomyView } from '../../components/management/ManagementEconomyView';
import { CustomSelect } from '../../components/CustomSelect';
import { GratozLogo } from '../../components/GratozLogo';
import { downloadCsv } from '../../components/marketing/MarketingTypes';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { StrategicDecision } from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

type MgmtRange = '30d' | '3m' | '6m' | '12m' | 'custom';
type MgmtView = 'dashboard' | 'strategic' | 'effectiveness' | 'categories' | 'growth' | 'economy' | 'regions' | 'decisions';
type SortKey = 'share' | 'issued' | 'partners' | 'name';

interface ComparisonMetric {
  previous: number;
  current: number;
  delta_pct: number;
}

interface CategoryPerfRow {
  id: number;
  slug: string;
  name: string;
  status: string;
  activation_note?: string | null;
  partners_count?: number;
  offers_count: number;
  active_offers_count: number;
  claims_count: number;
  redeemed_count: number;
  benefit_value?: number;
  redemption_rate: number;
  share_pct?: number;
}

interface CategoryTrendBucket {
  label: string;
  values: Record<string, number>;
}

interface ManagementOverviewResponse {
  kpi: {
    total_members: number;
    unique_members_served?: number;
    participating_partners?: number;
    member_growth_pct?: number;
    active_partners: number;
    total_branches: number;
    active_offers: number;
    total_claims: number;
    redeemed_count: number;
    all_time_claims?: number;
    all_time_redeemed?: number;
    redemption_rate: number;
    no_show_rate: number;
    new_segment_count: number;
    returning_segment_count: number;
    voluntary_upsell_total: number;
    estimated_benefit_value?: number;
    avg_upsell_per_redemption: number;
    pipeline_prospects_count: number;
    cities_total?: number;
    cities_active?: number;
  };
  comparison?: {
    active_partners: ComparisonMetric;
    issued_vouchers: ComparisonMetric;
    used_vouchers: ComparisonMetric;
    benefit_value: ComparisonMetric;
    revenue?: ComparisonMetric;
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
  monthly_strategic_trend?: MonthlyStrategicPoint[];
  projection_3m?: Projection3mPoint[];
  user_satisfaction?: UserSatisfactionData;
  daily_category_trend?: CategoryTrendBucket[];
  daily_benefit_trend?: BenefitTrendPoint[];
  category_performance: CategoryPerfRow[];
  regional_growth: {
    city: string;
    partners_count: number;
    branches_count: number;
    claims_count: number;
    redeemed_count: number;
    conversion_rate: number;
  }[];
  decisions: StrategicDecision[];
}

const CAT_STYLE: Record<
  string,
  { label: string; short: string; bg: string; border: string; iconCls: string; lineColor: string; Icon: typeof Utensils }
> = {
  all: {
    label: 'Semua Kategori',
    short: 'Semua',
    bg: 'bg-[#EEFBF3]',
    border: 'border-[#D4F3E0]',
    iconCls: 'text-[#0B9E4E]',
    lineColor: '#0B9E4E',
    Icon: LayoutGrid,
  },
  food: {
    label: 'FOOD',
    short: 'FOOD',
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#BBF7D0]',
    iconCls: 'text-[#0B9E4E]',
    lineColor: '#16A34A',
    Icon: Utensils,
  },
  fun: {
    label: 'FUN',
    short: 'FUN',
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#DDD6FE]',
    iconCls: 'text-[#7C3AED]',
    lineColor: '#7C3AED',
    Icon: Music2,
  },
  care: {
    label: 'CARE',
    short: 'CARE',
    bg: 'bg-[#FFF1F3]',
    border: 'border-[#FCD9DF]',
    iconCls: 'text-[#E11D48]',
    lineColor: '#E11D48',
    Icon: Heart,
  },
  daily: {
    label: 'DAILY',
    short: 'DAILY',
    bg: 'bg-[#FFF9EB]',
    border: 'border-[#FCE9BA]',
    iconCls: 'text-[#F59E0B]',
    lineColor: '#F59E0B',
    Icon: ShoppingBag,
  },
  travel: {
    label: 'TRAVEL',
    short: 'TRAVEL',
    bg: 'bg-[#EEF6FF]',
    border: 'border-[#D7E9FF]',
    iconCls: 'text-[#0284C7]',
    lineColor: '#0284C7',
    Icon: Plane,
  },
  services: {
    label: 'SERVICES',
    short: 'SERVICES',
    bg: 'bg-[#FAF5FF]',
    border: 'border-[#E9D5FF]',
    iconCls: 'text-[#9333EA]',
    lineColor: '#9333EA',
    Icon: Wrench,
  },
  'learn-events': {
    label: 'LEARN & EVENTS',
    short: 'LEARN & EVENTS',
    bg: 'bg-[#FDF2F8]',
    border: 'border-[#FBCFE8]',
    iconCls: 'text-[#DB2777]',
    lineColor: '#DB2777',
    Icon: Calendar,
  },
};

const CAT_ORDER = ['food', 'fun', 'care', 'daily', 'travel', 'services', 'learn-events'];

function formatCompactRp(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (abs >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (abs >= 1_000) return `Rp ${(value / 1_000).toFixed(0)} rb`;
  return formatRupiah(value);
}

function formatDeltaPill(delta?: number): { text: string; cls: string } {
  const d = delta ?? 0;
  if (d > 0) return { text: `▲ +${d}%`, cls: 'text-[#0B7A4B]' };
  if (d < 0) return { text: `▼ ${d}%`, cls: 'text-rose-600' };
  return { text: '0%', cls: 'text-slate-500' };
}

export function ManagementPortalPage() {
  const { user, loginWithPassword, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const detailTableRef = useRef<HTMLElement>(null);

  const isAuthorized = user?.role === 'management' || user?.role === 'admin' || user?.role === 'superadmin';
  const [view, setView] = useState<MgmtView>('dashboard');
  const [range, setRange] = useState<MgmtRange>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('share');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [targetModalOpen, setTargetModalOpen] = useState(false);

  const [data, setData] = useState<ManagementOverviewResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  const [decisionForm, setDecisionForm] = useState({
    title: '',
    decision_type: 'expansion',
    target_region: 'Jabodetabek',
    summary: '',
  });
  const [savingDecision, setSavingDecision] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const qs = new URLSearchParams();
      qs.set('range', range);
      if (range === 'custom') {
        if (customFrom) qs.set('from', customFrom);
        if (customTo) qs.set('to', customTo);
      }
      const res = await apiRequest<ManagementOverviewResponse>(
        `/operations/management/overview?${qs.toString()}`
      );
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Executive Management', 'error');
    }
  }, [isAuthorized, range, customFrom, customTo, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const orderedCategories = useMemo(() => {
    const list = [...(data?.category_performance || [])];
    return list.sort((a, b) => {
      const ia = CAT_ORDER.indexOf(a.slug);
      const ib = CAT_ORDER.indexOf(b.slug);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [data]);

  const sortedTableRows = useMemo(() => {
    const rows = [...orderedCategories];
    if (sortBy === 'issued') return rows.sort((a, b) => b.claims_count - a.claims_count);
    if (sortBy === 'partners') return rows.sort((a, b) => (b.partners_count ?? 0) - (a.partners_count ?? 0));
    if (sortBy === 'name') return rows.sort((a, b) => a.name.localeCompare(b.name));
    return rows.sort((a, b) => (b.share_pct ?? 0) - (a.share_pct ?? 0) || b.claims_count - a.claims_count);
  }, [orderedCategories, sortBy]);

  const selectedCatRow =
    selectedCat === 'all' ? null : orderedCategories.find((c) => c.slug === selectedCat) || null;

  const displayKpi = useMemo(() => {
    if (!data) {
      return {
        label: 'Semua',
        partners: 0,
        issued: 0,
        used: 0,
        benefit: 0,
      };
    }
    if (selectedCatRow) {
      return {
        label: selectedCatRow.name,
        partners: selectedCatRow.partners_count ?? 0,
        issued: selectedCatRow.claims_count,
        used: selectedCatRow.redeemed_count,
        benefit: selectedCatRow.benefit_value ?? 0,
      };
    }
    return {
      label: 'Semua',
      partners: data.kpi.active_partners,
      issued: data.kpi.total_claims,
      used: data.kpi.redeemed_count,
      benefit: data.kpi.estimated_benefit_value || data.kpi.voluntary_upsell_total,
    };
  }, [data, selectedCatRow]);

  const donutStats = useMemo(() => {
    const bySlug = new Map(orderedCategories.map((c) => [c.slug, c.claims_count]));
    const food = bySlug.get('food') ?? 0;
    const fun = bySlug.get('fun') ?? 0;
    const care = bySlug.get('care') ?? 0;
    const totalRaw = orderedCategories.reduce((s, c) => s + c.claims_count, 0);
    const other = Math.max(0, totalRaw - food - fun - care);
    const denom = Math.max(1, totalRaw);
    const items = [
      { key: 'food', label: 'FOOD', count: food, color: '#0B7A4B', pct: Math.round((food / denom) * 100) },
      { key: 'fun', label: 'FUN', count: fun, color: '#64748B', pct: Math.round((fun / denom) * 100) },
      { key: 'care', label: 'CARE', count: care, color: '#94A3B8', pct: Math.round((care / denom) * 100) },
      { key: 'other', label: 'Lainnya', count: other, color: '#CBD5E1', pct: Math.round((other / denom) * 100) },
    ];
    return { total: totalRaw, items };
  }, [orderedCategories]);

  // Dynamic Insights & Recommendations strictly from real data
  const insightsAndRecs = useMemo(() => {
    const sorted = [...orderedCategories].sort((a, b) => b.claims_count - a.claims_count);
    const top = sorted[0];
    const second = sorted[1];
    const prepCats = orderedCategories.filter((c) => c.status !== 'active').slice(0, 2);
    const usedDelta = data?.comparison?.used_vouchers.delta_pct ?? 0;

    const insights = [
      top
        ? `Kategori ${top.name} menjadi kontributor utama (${top.share_pct ?? 0}%) dengan ${top.redeemed_count} voucher digunakan.`
        : 'Belum ada transaksi kategori yang tercatat pada periode ini.',
      usedDelta > 0
        ? `Penggunaan voucher meningkat +${usedDelta}% dibanding periode sebelumnya.`
        : usedDelta < 0
        ? `Penggunaan voucher turun ${usedDelta}% dibanding periode sebelumnya.`
        : `Rasio penebusan saat ini berada di angka ${data?.kpi.redemption_rate ?? 0}% (${data?.kpi.redeemed_count ?? 0}/${data?.kpi.total_claims ?? 0} klaim).`,
      second
        ? `Kategori ${second.name} mencatat ${second.partners_count ?? 0} mitra terdaftar (${second.share_pct ?? 0}% kontribusi).`
        : 'Perluasan mitra aktif membantu pemerataan kontribusi lintas kategori.',
    ];

    const recs = [
      top
        ? `Pertahankan momentum kategori ${top.name} lewat retensi mitra & variasi kuota program.`
        : 'Dorong publikasi program perdana bersama mitra aktif FOOD & FUN.',
      second
        ? `Optimalkan kategori ${second.name} (${second.active_offers_count} program aktif) dengan kampanye lintas kota.`
        : 'Tingkatkan jumlah program aktif pada kategori prioritas.',
      prepCats.length > 0
        ? `Siapkan kesiapan kategori ${prepCats.map((c) => c.name).join(' & ')} sebelum aktivasi penuh.`
        : 'Evaluasi kinerja berkala seluruh kategori aktif setiap bulan.',
    ];

    return { insights, recs };
  }, [orderedCategories, data]);

  if (!isAuthorized) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoggingIn(true);
      try {
        const logged = await loginWithPassword(loginEmail, loginPass);
        showToast(`Masuk sebagai ${logged.name}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
      } finally {
        setLoggingIn(false);
      }
    };

    if (isMobileView) {
      return (
        <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-lg space-y-5">
            <div className="flex items-center justify-between">
              <GratozLogo compact />
              <Link to="/" className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </Link>
            </div>
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F5B700]/20 text-slate-900 text-[10px] font-extrabold uppercase">
                GRATOZ Executive
              </span>
              <h1 className="text-xl font-extrabold text-slate-900">Portal Management &amp; Strategi</h1>
              <p className="text-xs text-slate-500">
                Ringkasan KPI nasional, analisis performa kategori, pertumbuhan wilayah, dan keputusan strategis.
              </p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Eksekutif</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Email akun management"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    aria-label={showLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-xl bg-[#044B2F] hover:bg-[#0B7A4B] text-white font-bold text-sm cursor-pointer"
              >
                {loggingIn ? 'Memverifikasi...' : 'Masuk Portal Management'}
              </button>
            </form>
          </div>
        </div>
      );
    }

    return (
      <div
        className="relative flex-1 min-h-[calc(100vh-73px)] w-full overflow-hidden flex items-center"
        style={{
          background:
            'radial-gradient(ellipse 65% 58% at 18% 18%, #E6F9EE 0%, rgba(230,249,238,0) 65%), radial-gradient(ellipse 52% 48% at 88% 15%, #FEF9C3 0%, rgba(254,249,195,0) 62%), linear-gradient(150deg, #F6FCF8 0%, #EEF6F2 55%, #E7F3EC 100%)',
        }}
      >
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full opacity-[0.045] pointer-events-none">
          <defs>
            <pattern id="mgmtLoginGrid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#044B2F" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mgmtLoginGrid)" />
        </svg>

        <div aria-hidden="true" className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#16A34A]/12 blur-3xl pointer-events-none" />
        <div aria-hidden="true" className="absolute bottom-12 left-[24%] w-[320px] h-[320px] rounded-full bg-[#FACC15]/15 blur-3xl pointer-events-none" />

        {/* Sweeping Bottom Green + Lime + Golden-Yellow Wave */}
        <div className="absolute inset-x-0 bottom-0 h-[104px] pointer-events-none z-10 overflow-hidden">
          <svg viewBox="0 0 1440 120" fill="none" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <path d="M0 36C125 14 235 46 390 120H0V36Z" fill="#FFD23F" />
            <path d="M0 64C150 38 300 72 520 96C800 126 1120 34 1440 6V120H0V64Z" fill="#0B8A4B" />
            <path d="M620 120C890 88 1170 46 1440 18V120H620Z" fill="#4ADE80" fillOpacity="0.35" />
            <path d="M840 120C1060 94 1260 64 1440 42V120H840Z" fill="#045A38" fillOpacity="0.65" />
          </svg>
          <BarChart3 className="w-12 h-12 text-white/30 absolute right-10 bottom-3.5" />
        </div>

        <div className="relative z-20 max-w-7xl mx-auto w-full px-8 py-12 pb-24 grid grid-cols-12 gap-10 items-center">
          {/* Left Showcase */}
          <div className="col-span-6 lg:col-span-7 space-y-6">
            <Link
              to="/"
              className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-xs font-extrabold shadow-2xs backdrop-blur-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex flex-col items-center leading-none">
                  <span className="font-black text-[46px] xl:text-[52px] tracking-tight text-[#045834]">
                    GRATOZ
                  </span>
                  <svg width="160" height="16" viewBox="0 0 110 14" fill="none" className="-mt-2" aria-hidden="true">
                    <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="px-4 py-1.5 rounded-2xl bg-[#FFD23F] text-[#053C26] text-[20px] font-black shadow-xs -mt-2">
                  Executive
                </span>
              </div>

              <div>
                <span className="inline-flex items-center gap-2 px-4.5 py-1.5 rounded-full bg-[#0B6B43] text-white text-[13.5px] font-extrabold shadow-sm">
                  <BarChart3 className="w-4.5 h-4.5" />
                  <span>Management &amp; Strategi</span>
                </span>
              </div>

              <h1 className="text-[36px] xl:text-[44px] font-black text-[#033A24] tracking-tight leading-[1.08] max-w-xl pt-1">
                Ringkasan Eksekutif &amp; Keputusan Strategis
              </h1>
              <p className="text-[15.5px] font-medium text-slate-700 leading-relaxed max-w-lg">
                Pantau KPI nasional, analisis efektivitas program, kinerja ekonomi platform, dan arah pertumbuhan GRATOZ secara menyeluruh.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3.5 max-w-xl pt-1">
              {[
                { icon: Target, title: 'Efektivitas Program', desc: 'Evaluasi dampak & tingkat penebusan.' },
                { icon: Coins, title: 'Ekonomi Platform', desc: 'Nilai manfaat & tren upsell sukarela.' },
                { icon: TrendingUp, title: 'Pertumbuhan', desc: 'Kinerja kategori & ekspansi wilayah.' },
              ].map((feat) => {
                const FIcon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-white/85 backdrop-blur-xs border border-emerald-100 shadow-[0_8px_22px_-14px_rgba(4,75,47,0.22)] p-4 space-y-2"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#EEFBF3] border border-[#D4F3E0] text-[#0A6A42] flex items-center justify-center">
                      <FIcon className="w-5 h-5" />
                    </span>
                    <p className="text-[13px] font-black text-slate-900 leading-tight">{feat.title}</p>
                    <p className="text-[11px] text-slate-600 leading-snug">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Floating White Login Card */}
          <div className="col-span-6 lg:col-span-5 flex items-center justify-end">
            <form
              onSubmit={handleLogin}
              className="gratoz-pop w-full max-w-[465px] bg-white rounded-[32px] border border-white/95 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] p-9 space-y-5"
            >
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] text-white flex items-center justify-center shadow-lg shadow-emerald-900/25">
                  <BarChart3 className="w-9 h-9" />
                </div>
                <h2 className="text-[28px] font-black text-[#044B2F] tracking-tight leading-tight pt-1">
                  Masuk Portal Management
                </h2>
                <p className="text-[13.5px] text-slate-600 font-medium">
                  Gunakan akun Executive Management terdaftar.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Email Eksekutif</label>
                  <div className="relative">
                    <Mail className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Email akun management"
                      className="w-full pl-12 pr-5 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700 pl-2">Kata Sandi</label>
                  <div className="relative">
                    <Lock className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={showLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="gratoz-press w-full py-3.5 rounded-full text-white font-black text-[16px] inline-flex items-center justify-center gap-2.5 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)] cursor-pointer transition disabled:opacity-60"
                style={{
                  background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                }}
              >
                <ArrowRightCircle className="w-5 h-5" />
                <span>{loggingIn ? 'Memverifikasi...' : 'Masuk Portal Management'}</span>
              </button>

              <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3 flex items-start gap-2.5 text-[11.5px] text-slate-700 leading-snug">
                <Lock className="w-4 h-4 text-[#0A6A42] shrink-0 mt-0.5" />
                <span>
                  Akses khusus akun <strong>Executive Management</strong> atau <strong>Admin GRATOZ</strong>.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const handleLogDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDecision(true);
    try {
      const res = await apiRequest<{ message: string }>('/operations/management/decisions', {
        method: 'POST',
        body: JSON.stringify(decisionForm),
      });
      showToast(res.message, 'success');
      setDecisionForm({ title: '', decision_type: 'expansion', target_region: 'Jabodetabek', summary: '' });
      setTargetModalOpen(false);
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat keputusan', 'error');
    } finally {
      setSavingDecision(false);
    }
  };

  const handleExportCsv = () => {
    const filePrefix =
      view === 'strategic'
        ? 'laporan-strategis'
        : view === 'effectiveness'
        ? 'efektivitas-program-manfaat'
        : 'analisis-kinerja-kategori';
    downloadCsv(
      `${filePrefix}-gratoz-${range}.csv`,
      [
        'Kategori',
        'Status',
        'Mitra',
        'Program Aktif',
        'Voucher Diterbitkan',
        'Voucher Digunakan',
        'Nilai Manfaat (Rp)',
        'Kontribusi (%)',
        'Efektivitas (%)',
      ],
      sortedTableRows.map((c) => [
        c.name,
        c.status,
        c.partners_count ?? 0,
        c.active_offers_count,
        c.claims_count,
        c.redeemed_count,
        c.benefit_value ?? 0,
        `${c.share_pct ?? 0}%`,
        `${c.redemption_rate ?? 0}%`,
      ])
    );
    showToast(
      view === 'strategic'
        ? 'Laporan strategis berhasil diunduh (CSV).'
        : view === 'effectiveness'
        ? 'Laporan efektivitas program berhasil diunduh (CSV).'
        : 'Analisis kinerja kategori berhasil diunduh (CSV).',
      'success'
    );
  };

  // Multi-line SVG chart calculations
  const trendSeries = data?.daily_category_trend || [];
  const lineSlugs = selectedCat === 'all' ? CAT_ORDER : [selectedCat];
  const maxTrendVal = Math.max(
    4,
    ...trendSeries.flatMap((b) => lineSlugs.map((s) => b.values[s] ?? 0))
  );
  const svgW = 240;
  const svgH = 98;
  const padL = 24;
  const padR = 8;
  const padT = 10;
  const padB = 18;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const stepX = trendSeries.length > 1 ? plotW / (trendSeries.length - 1) : 0;

  const buildPath = (slug: string) =>
    trendSeries
      .map((b, i) => {
        const x = trendSeries.length === 1 ? padL + plotW / 2 : padL + i * stepX;
        const val = b.values[slug] ?? 0;
        const y = padT + plotH - (val / maxTrendVal) * plotH;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const primaryAreaSlug = selectedCat === 'all' ? 'food' : selectedCat;
  const primaryAreaPath =
    trendSeries.length > 0
      ? `${buildPath(primaryAreaSlug)} L${(
          trendSeries.length === 1 ? padL + plotW / 2 : padL + (trendSeries.length - 1) * stepX
        ).toFixed(1)},${(padT + plotH).toFixed(1)} L${(
          trendSeries.length === 1 ? padL + plotW / 2 : padL
        ).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const donutR = 31;
  const donutCirc = 2 * Math.PI * donutR;

  const comparisonRows = [
    {
      label: 'Mitra Aktif',
      prev: data?.comparison?.active_partners.previous ?? 0,
      curr: data?.comparison?.active_partners.current ?? data?.kpi.active_partners ?? 0,
      delta: data?.comparison?.active_partners.delta_pct ?? 0,
      isRp: false,
    },
    {
      label: 'Voucher Diterbitkan',
      prev: data?.comparison?.issued_vouchers.previous ?? 0,
      curr: data?.comparison?.issued_vouchers.current ?? data?.kpi.total_claims ?? 0,
      delta: data?.comparison?.issued_vouchers.delta_pct ?? 0,
      isRp: false,
    },
    {
      label: 'Voucher Digunakan',
      prev: data?.comparison?.used_vouchers.previous ?? 0,
      curr: data?.comparison?.used_vouchers.current ?? data?.kpi.redeemed_count ?? 0,
      delta: data?.comparison?.used_vouchers.delta_pct ?? 0,
      isRp: false,
    },
    {
      label: 'Nilai Manfaat',
      prev: data?.comparison?.benefit_value.previous ?? 0,
      curr: data?.comparison?.benefit_value.current ?? data?.kpi.estimated_benefit_value ?? 0,
      delta: data?.comparison?.benefit_value.delta_pct ?? 0,
      isRp: true,
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F7F5]">
      {/* Tailored Mobile Sticky Header */}
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Menu Management"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-black text-[15px] tracking-tight text-[#044B2F]">GRATOZ</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[8.5px] font-extrabold shrink-0">
                Executive
              </span>
            </div>
          </div>
          <span className="text-[11px] font-extrabold text-slate-800 truncate">
            Management
          </span>
          <Link
            to="/"
            aria-label="Beranda"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#0B7A4B] shrink-0"
          >
            <Home className="w-4.5 h-4.5" />
          </Link>
        </header>
      )}

      {/* Desktop Sub-Header: ← GRATOZ [Executive] | (icon) Management (MG)   ⋮ */}
      {!isMobileView && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 h-14 shrink-0">
          <div className="max-w-7xl mx-auto px-6 h-full flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (view === 'dashboard' ? window.history.back() : setView('dashboard'))}
                aria-label="Kembali"
                className="w-9 h-9 -ml-1 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
              </button>
              <div className="inline-flex items-center gap-1.5 shrink-0 select-none">
                <div className="flex flex-col items-center leading-none">
                  <span className="font-black text-[16px] tracking-tight text-[#044B2F]">GRATOZ</span>
                  <svg width="48" height="6" viewBox="0 0 60 10" fill="none" className="-mt-0.5" aria-hidden="true">
                    <path d="M8 2C20 8.5 40 8.5 52 2" stroke="#F5B700" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold leading-none">
                  Executive
                </span>
              </div>
              <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7.5 h-7.5 rounded-full bg-[#0B7A4B] text-white inline-flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <span className="text-[18px] font-extrabold text-slate-900 tracking-tight truncate">
                  Management (MG)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/marketing"
                className="hidden lg:inline-flex px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-[11px] font-extrabold transition"
              >
                Marketing →
              </Link>
              <Link
                to="/admin"
                className="hidden lg:inline-flex px-3 py-1.5 rounded-full bg-[#FFD23F]/85 hover:bg-[#FFD23F] text-slate-950 text-[11px] font-extrabold transition"
              >
                Admin →
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                aria-label="Menu lainnya Management"
                className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>
      )}

      <div className={`mx-auto w-full flex-1 ${isMobileView ? 'max-w-6xl p-2.5 space-y-2.5' : 'max-w-7xl px-6 py-4 space-y-3.5'}`}>
        {view === 'dashboard' ? (
          (() => {
            const totalTrendSeries = trendSeries.map((b) => ({
              label: b.label,
              val: Object.values(b.values || {}).reduce((s, n) => s + Number(n || 0), 0),
            }));
            const dashMaxVal = Math.max(4, ...totalTrendSeries.map((p) => p.val));
            const dashPeakVal = totalTrendSeries.reduce((mx, p) => Math.max(mx, p.val), 0);
            const dashW = 240;
            const dashH = 98;
            const dPadL = 26;
            const dPadR = 10;
            const dPadT = 14;
            const dPadB = 18;
            const dPlotW = dashW - dPadL - dPadR;
            const dPlotH = dashH - dPadT - dPadB;
            const dStepX = totalTrendSeries.length > 1 ? dPlotW / (totalTrendSeries.length - 1) : 0;
            const dashPoints = totalTrendSeries.map((pt, i) => ({
              ...pt,
              x: totalTrendSeries.length === 1 ? dPadL + dPlotW / 2 : dPadL + i * dStepX,
              y: dPadT + dPlotH - (pt.val / dashMaxVal) * dPlotH,
            }));
            const dashLinePath = dashPoints
              .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(' ');
            const dashAreaPath =
              dashPoints.length > 0
                ? `${dashLinePath} L${dashPoints[dashPoints.length - 1].x.toFixed(1)},${(dPadT + dPlotH).toFixed(1)} L${dashPoints[0].x.toFixed(1)},${(dPadT + dPlotH).toFixed(1)} Z`
                : '';

            const activeCats = orderedCategories.filter((c) => c.status === 'active');
            const inactiveCats = orderedCategories.filter((c) => c.status !== 'active');
            const topCat = [...orderedCategories].sort((a, b) => b.redeemed_count - a.redeemed_count)[0];
            const memberGrowth = data?.kpi.member_growth_pct ?? 0;
            const partnerDelta = data?.comparison?.active_partners.delta_pct ?? 0;
            const issuedDelta = data?.comparison?.issued_vouchers.delta_pct ?? 0;
            const benefitDelta = data?.comparison?.benefit_value.delta_pct ?? 0;
            const redemptionRate = data?.kpi.redemption_rate ?? 0;
            const totalMembers = data?.kpi.total_members ?? 0;
            const activePartners = data?.kpi.active_partners ?? 0;
            const totalClaims = data?.kpi.total_claims ?? 0;
            const redeemedCount = data?.kpi.redeemed_count ?? 0;
            const benefitValue = data?.kpi.estimated_benefit_value ?? data?.kpi.voluntary_upsell_total ?? 0;

            const achievements = [
              activeCats.length > 0
                ? `Peluncuran ${activeCats.map((c) => c.name).join(', ')} stabil`
                : 'Persiapan peluncuran kategori awal',
              `${activePartners.toLocaleString('id-ID')} mitra terdaftar`,
              `Tingkat penggunaan ${redemptionRate}%`,
            ];

            const currentFocus = [
              topCat ? `Optimasi kategori ${topCat.name}` : 'Optimasi kategori prioritas',
              inactiveCats.length > 0
                ? `Siapkan aktivasi ${inactiveCats[0].name}`
                : 'Evaluasi performa seluruh kategori',
              'Peningkatan akuisisi mitra',
            ];

            const nextPlans = [
              ...(inactiveCats.slice(0, 2).map((c) => `Aktivasi kategori ${c.name}`)),
              ...((data?.decisions || []).slice(0, 1).map((d) => d.title)),
            ].slice(0, 3);
            if (nextPlans.length === 0) {
              nextPlans.push('Ekspansi wilayah prioritas', 'Evaluasi kuota & retensi mitra');
            }

            return (
              <div key="mgmt-dashboard" className="gratoz-page-enter space-y-3.5">
                {/* Full-Rounded Emerald Ribbon Hero Banner */}
                <section
                  className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[106px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
                  style={{
                    background:
                      'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
                  }}
                >
                  <AdminHeroRibbonBg />
                  <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
                    <MgmtBarsArrowOutlineSvg className="w-[62px] h-[62px] shrink-0" />
                    <span className="h-[54px] w-px bg-white/38 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <h1 className="text-[28px] lg:text-[30px] font-black leading-[1.08] tracking-tight">
                        Dashboard Management (Eksekutif)
                      </h1>
                      <p className="text-[13.5px] text-emerald-50/95 font-medium leading-snug">
                        Ringkasan kinerja GRATOZ, perkembangan bisnis, dan arah pertumbuhan strategis.
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center gap-2 shrink-0">
                    <MgmtBarsSproutSvg className="w-[74px] h-[62px]" />
                    <MgmtTargetArrowSvg className="w-[68px] h-[60px]" />
                  </div>
                </section>

                {/* Period Filter Pills Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(
                    [
                      { id: '30d', label: '30 Hari', icon: Calendar },
                      { id: '3m', label: '3 Bulan', icon: null },
                      { id: '6m', label: '6 Bulan', icon: null },
                      { id: '12m', label: '12 Bulan', icon: null },
                      { id: 'custom', label: 'Periode Custom', icon: ChevronDown },
                    ] as const
                  ).map((p) => {
                    const active = range === p.id;
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRange(p.id)}
                        className={`gratoz-press rounded-full py-2 px-4 text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs ${
                          active
                            ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-xs'
                            : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                        }`}
                      >
                        {p.id === '30d' && Icon && <Icon className="w-4 h-4 shrink-0" />}
                        <span className="truncate">{p.label}</span>
                        {p.id === 'custom' && Icon && <Icon className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {range === 'custom' && (
                  <div className="grid grid-cols-2 gap-2.5 bg-white rounded-2xl border border-slate-200/90 p-2.5 text-xs shadow-2xs">
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                )}

                {/* Compact Navigation Strip to Keep All Sub-Views Directly Accessible */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:grid sm:grid-cols-8">
                  {(
                    [
                      { id: 'dashboard', label: 'Dashboard' },
                      { id: 'strategic', label: 'Strategis' },
                      { id: 'effectiveness', label: 'Efektivitas' },
                      { id: 'categories', label: 'Kategori' },
                      { id: 'growth', label: 'Pertumbuhan' },
                      { id: 'economy', label: 'Ekonomi' },
                      { id: 'regions', label: 'Wilayah' },
                      { id: 'decisions', label: 'Keputusan' },
                    ] as const
                  ).map((navItem) => (
                    <button
                      key={navItem.id}
                      type="button"
                      onClick={() => setView(navItem.id)}
                      className={`py-1.5 px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition shrink-0 ${
                        view === navItem.id
                          ? 'bg-[#EEFBF3] border border-[#0B7A4B]/55 text-[#044B2F]'
                          : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-emerald-50/50'
                      }`}
                    >
                      {navItem.label}
                    </button>
                  ))}
                </div>

                {/* 5 Horizontal Pastel KPI Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="rounded-[18px] bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                    <Users className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
                    <div className="min-w-0">
                      <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                        {totalMembers.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[11.5px] font-semibold text-slate-800 mt-1 truncate">Member</p>
                      <span className={`text-[11px] font-extrabold ${formatDeltaPill(memberGrowth).cls}`}>
                        ({memberGrowth > 0 ? `+${memberGrowth}%` : `${memberGrowth}%`})
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[18px] bg-[#EEF6FF] border border-[#D7E9FF] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                    <Store className="w-10 h-10 text-teal-600 shrink-0 stroke-[1.9]" />
                    <div className="min-w-0">
                      <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                        {activePartners.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[11.5px] font-semibold text-slate-800 mt-1 truncate">Mitra Aktif</p>
                      <span className={`text-[11px] font-extrabold ${formatDeltaPill(partnerDelta).cls}`}>
                        ({partnerDelta > 0 ? `+${partnerDelta}%` : `${partnerDelta}%`})
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[18px] bg-[#FFF9EB] border border-[#FCE9BA] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                    <Ticket className="w-10 h-10 text-amber-500 shrink-0 stroke-[1.9]" />
                    <div className="min-w-0">
                      <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                        {totalClaims.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[11.5px] font-semibold text-slate-800 mt-1 truncate">Voucher Diterbitkan</p>
                      <span className={`text-[11px] font-extrabold ${formatDeltaPill(issuedDelta).cls}`}>
                        ({issuedDelta > 0 ? `+${issuedDelta}%` : `${issuedDelta}%`})
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[18px] bg-[#F5F3FF] border border-[#DDD6FE] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                    <Ticket className="w-10 h-10 text-violet-600 shrink-0 stroke-[1.9]" />
                    <div className="min-w-0">
                      <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                        {redeemedCount.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[11.5px] font-semibold text-slate-800 mt-1 truncate">Voucher Digunakan</p>
                      <span className="text-[11px] font-extrabold text-[#0B7A4B]">
                        ({redemptionRate}%)
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[18px] bg-[#FFF1F3] border border-[#FCD9DF] px-4 py-3.5 flex items-center gap-3 shadow-2xs">
                    <Coins className="w-10 h-10 text-rose-500 shrink-0 stroke-[1.9]" />
                    <div className="min-w-0">
                      <p className="text-[21px] font-black text-slate-950 leading-none tabular-nums truncate">
                        {formatCompactRp(benefitValue)}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-800 mt-1 truncate">Estimasi Nilai Manfaat</p>
                      <span className={`text-[11px] font-extrabold ${formatDeltaPill(benefitDelta).cls}`}>
                        ({benefitDelta > 0 ? `+${benefitDelta}%` : `${benefitDelta}%`})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle 5-Column Analytical Bento Row */}
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.02fr)_minmax(0,0.82fr)_minmax(0,0.82fr)_minmax(0,0.86fr)] gap-3 items-stretch">
                  {/* Area Line: Tren Penggunaan Voucher */}
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 flex flex-col justify-between gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <h2 className="text-[14px] font-black text-slate-950 flex items-center gap-1.5 truncate">
                        <BarChart3 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">Tren Penggunaan Voucher</span>
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[10.5px] font-extrabold shrink-0 tabular-nums">
                        {dashPeakVal.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <svg viewBox={`0 0 ${dashW} ${dashH}`} className="w-full h-auto overflow-visible">
                      <defs>
                        <linearGradient id="mgmtDashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22C55E" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#22C55E" stopOpacity="0.03" />
                        </linearGradient>
                      </defs>
                      {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                        const y = dPadT + dPlotH - frac * dPlotH;
                        return (
                          <g key={frac}>
                            <line
                              x1={dPadL}
                              x2={dashW - dPadR}
                              y1={y}
                              y2={y}
                              stroke="#E2E8F0"
                              strokeWidth="0.7"
                              strokeDasharray={frac === 0 ? '' : '2,2'}
                            />
                            <text x={dPadL - 3} y={y + 2.5} textAnchor="end" fill="#64748B" fontSize="6.5" fontWeight="600">
                              {Math.round(dashMaxVal * frac)}
                            </text>
                          </g>
                        );
                      })}
                      {dashAreaPath && <path d={dashAreaPath} fill="url(#mgmtDashAreaGrad)" />}
                      {dashLinePath && (
                        <path d={dashLinePath} fill="none" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {dashPoints.map((pt, i) => (
                        <g key={pt.label + i}>
                          <circle cx={pt.x} cy={pt.y} r="2.8" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.8" />
                          {(i === 0 || i === dashPoints.length - 1 || i === Math.floor(dashPoints.length / 2)) && (
                            <text x={pt.x} y={dashH - 3} textAnchor="middle" fill="#475569" fontSize="6.2" fontWeight="600">
                              {pt.label}
                            </text>
                          )}
                        </g>
                      ))}
                    </svg>
                  </section>

                  {/* Donut: Penggunaan per Kategori */}
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 flex flex-col justify-between gap-2 min-w-0">
                    <h2 className="text-[14px] font-black text-slate-950 flex items-center gap-1.5 truncate">
                      <Utensils className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Penggunaan per Kategori</span>
                    </h2>
                    <div className="flex items-center gap-3 flex-1">
                      <div className="relative w-[100px] h-[100px] shrink-0">
                        <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                          <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                          {(() => {
                            let offset = 0;
                            const sum = Math.max(1, donutStats.items.reduce((s, it) => s + it.count, 0));
                            return donutStats.items.map((it) => {
                              if (it.count <= 0) return null;
                              const len = (it.count / sum) * donutCirc;
                              const el = (
                                <circle
                                  key={it.key}
                                  cx="44"
                                  cy="44"
                                  r={donutR}
                                  fill="none"
                                  stroke={it.color}
                                  strokeWidth="12"
                                  strokeDasharray={`${len} ${donutCirc}`}
                                  strokeDashoffset={-offset}
                                />
                              );
                              offset += len;
                              return el;
                            });
                          })()}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                          <span className="text-[15px] font-black text-slate-950 tabular-nums">
                            {donutStats.total.toLocaleString('id-ID')}
                          </span>
                          <span className="text-[9.5px] font-semibold text-slate-600 mt-0.5">Klaim</span>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5 text-[11.5px]">
                        {donutStats.items.map((it) => (
                          <div key={it.key} className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: it.color }} />
                              <span className="font-bold text-slate-800 truncate">{it.label}</span>
                            </span>
                            <span className="font-black text-slate-950 shrink-0 tabular-nums">{it.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Capaian Utama */}
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2.5">
                    <h2 className="text-[14px] font-black text-slate-950 flex items-center gap-1.5 truncate">
                      <Target className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Capaian Utama</span>
                    </h2>
                    <ul className="space-y-2 text-[11.5px] font-medium text-slate-800">
                      {achievements.map((txt, i) => (
                        <li key={i} className="flex items-start gap-2 leading-snug">
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                          <span>{txt}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Fokus Saat Ini */}
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2.5">
                    <h2 className="text-[14px] font-black text-slate-950 flex items-center gap-1.5 truncate">
                      <Flag className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Fokus Saat Ini</span>
                    </h2>
                    <ul className="space-y-2 text-[11.5px] font-medium text-slate-800">
                      {currentFocus.map((txt, i) => (
                        <li key={i} className="flex items-start gap-2 leading-snug">
                          {i === 0 ? (
                            <span className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                            </span>
                          ) : (
                            <span className="w-4 h-4 rounded-full border border-slate-300 shrink-0 mt-0.5" />
                          )}
                          <span>{txt}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Rencana Berikutnya */}
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2.5">
                    <h2 className="text-[14px] font-black text-slate-950 flex items-center gap-1.5 truncate">
                      <Rocket className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Rencana Berikutnya</span>
                    </h2>
                    <ul className="space-y-2 text-[11.5px] font-medium text-slate-800">
                      {nextPlans.map((txt, i) => (
                        <li key={i} className="flex items-start gap-2 leading-snug">
                          <span className="w-4 h-4 rounded-full border border-slate-300 shrink-0 mt-0.5" />
                          <span>{txt}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>

                {/* Bottom Grid: Kinerja Program & Kategori Table + Cream Insight Callout */}
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2.75fr)_minmax(0,1fr)] gap-3.5 items-stretch">
                  <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                      <h2 className="text-[16px] font-black text-slate-950 flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-[#0B7A4B]" />
                        Kinerja Program &amp; Kategori
                      </h2>
                      <button
                        type="button"
                        onClick={() => setView('categories')}
                        className="px-3 py-1 rounded-full bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-[12px] font-extrabold text-slate-800 inline-flex items-center gap-1 cursor-pointer transition"
                      >
                        Lihat Detail
                        <ChevronRight className="w-4 h-4 text-[#0B7A4B]" />
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px] min-w-[600px]">
                        <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-100">
                          <tr>
                            <th className="px-4 py-2 font-bold">Kategori</th>
                            <th className="px-2 py-2 font-bold text-center">Status</th>
                            <th className="px-2 py-2 font-bold text-right">Mitra</th>
                            <th className="px-2 py-2 font-bold text-right">Program Aktif</th>
                            <th className="px-2 py-2 font-bold text-right">Voucher Digunakan</th>
                            <th className="px-4 py-2 font-bold w-[200px]">Capaian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedTableRows.map((cat) => {
                            const st = CAT_STYLE[cat.slug] || CAT_STYLE.all;
                            const Icon = st.Icon;
                            const share = cat.share_pct ?? 0;
                            const isActive = cat.status === 'active';
                            return (
                              <tr
                                key={cat.id}
                                onClick={() => { setSelectedCat(cat.slug); setView('categories'); }}
                                className="hover:bg-emerald-50/35 cursor-pointer transition"
                              >
                                <td className="px-4 py-2 font-black text-slate-950">
                                  <span className="inline-flex items-center gap-2">
                                    <Icon className={`w-4.5 h-4.5 ${st.iconCls} shrink-0`} />
                                    {cat.name}
                                  </span>
                                </td>
                                <td className="px-2 py-2 text-center">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                                      isActive
                                        ? 'bg-[#DCFCE7] text-[#065F3B]'
                                        : (cat.offers_count ?? 0) > 0
                                        ? 'bg-slate-100 text-slate-700'
                                        : 'bg-[#FFF9EB] text-amber-800'
                                    }`}
                                  >
                                    {isActive ? 'Aktif' : (cat.offers_count ?? 0) > 0 ? 'Siap' : 'Persiapan'}
                                  </span>
                                </td>
                                <td className="px-2 py-2 text-right font-bold text-slate-800 tabular-nums">
                                  {(cat.partners_count ?? 0).toLocaleString('id-ID')}
                                </td>
                                <td className="px-2 py-2 text-right font-bold text-slate-800 tabular-nums">
                                  {cat.active_offers_count.toLocaleString('id-ID')}
                                </td>
                                <td className="px-2 py-2 text-right font-black text-slate-950 tabular-nums">
                                  {cat.redeemed_count.toLocaleString('id-ID')}
                                </td>
                                <td className="px-4 py-2">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex-1 h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#16A34A]"
                                        style={{ width: `${Math.min(100, Math.max(share > 0 ? 4 : 0, share))}%` }}
                                      />
                                    </div>
                                    <span className="w-10 text-right font-black text-slate-900 text-[12px] tabular-nums">
                                      {share > 0 && share < 1 ? '<1%' : `${share}%`}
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

                  <button
                    type="button"
                    onClick={() => setView('strategic')}
                    className="rounded-[20px] bg-[#FFFBEB] hover:bg-[#FEF3C7]/70 border border-[#FDE68A] p-5 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                  >
                    <div className="space-y-2.5 min-w-0">
                      <h3 className="text-[16px] font-black text-slate-950 flex items-center gap-2">
                        <Megaphone className="w-6 h-6 text-amber-500 shrink-0" />
                        <span>Insight &amp; Rekomendasi</span>
                      </h3>
                      <p className="text-[13px] font-medium text-slate-800 leading-relaxed">
                        {insightsAndRecs.insights[0]} {insightsAndRecs.recs[0]}
                      </p>
                    </div>
                    <ChevronRight className="w-6 h-6 text-[#0B7A4B] shrink-0" />
                  </button>
                </div>

                {/* Bottom 4 Equal Action Pill Buttons */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setView('effectiveness')}
                    className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <BarChart3 className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    <span>Laporan Kinerja</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('economy')}
                    className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Clock className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    <span>Analisis Bisnis</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('decisions')}
                    className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Flag className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    <span>Roadmap &amp; Target</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('strategic')}
                    className="gratoz-press py-3 px-4 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 cursor-pointer transition"
                  >
                    <ClipboardList className="w-5 h-5 shrink-0" />
                    <span>Rekomendasi Strategis</span>
                  </button>
                </div>
              </div>
            );
          })()
        ) : !isMobileView && view === 'categories' ? (
          <div key="mgmt-cats-desktop" className="gratoz-page-enter space-y-3.5">
            {/* Full-Rounded Emerald Ribbon Hero Banner */}
            <section
              className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[106px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
              style={{
                background:
                  'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
              }}
            >
              <AdminHeroRibbonBg />
              <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
                <MgmtBarsMagnifyOutlineSvg className="w-[62px] h-[62px] shrink-0" />
                <span className="h-[54px] w-px bg-white/38 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <h1 className="text-[28px] lg:text-[30px] font-black leading-[1.08] tracking-tight">
                    Analisis Kinerja Kategori GRATOZ
                  </h1>
                  <p className="text-[13.5px] text-emerald-50/95 font-medium leading-snug">
                    Evaluasi performa setiap kategori untuk melihat kontribusi, tren, peluang, dan prioritas pengembangan.
                  </p>
                </div>
              </div>
              <MgmtTargetArrowSvg className="relative z-10 w-[108px] h-[88px] -my-2 shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
            </section>

            {/* Period Filter Pills Row */}
            <div className="grid grid-cols-5 gap-2.5">
              {(
                [
                  { id: '30d', label: '30 Hari', icon: Calendar },
                  { id: '3m', label: '3 Bulan', icon: null },
                  { id: '6m', label: '6 Bulan', icon: null },
                  { id: '12m', label: '12 Bulan', icon: null },
                  { id: 'custom', label: 'Periode Custom', icon: ChevronDown },
                ] as const
              ).map((p) => {
                const active = range === p.id;
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRange(p.id)}
                    className={`gratoz-press rounded-full py-2 px-4 text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs ${
                      active
                        ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-xs'
                        : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                    }`}
                  >
                    {p.id === '30d' && Icon && <Icon className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{p.label}</span>
                    {p.id === 'custom' && Icon && <Icon className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {range === 'custom' && (
              <div className="grid grid-cols-2 gap-2.5 bg-white rounded-2xl border border-slate-200/90 p-2.5 text-xs shadow-2xs">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            )}

            {/* 8 Pastel Category Tiles Row */}
            <div className="grid grid-cols-8 gap-2.5">
              {['all', ...CAT_ORDER].map((slug) => {
                const st = CAT_STYLE[slug] || CAT_STYLE.all;
                const Icon = st.Icon;
                const active = selectedCat === slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => setSelectedCat(slug)}
                    className={`gratoz-press rounded-[18px] border ${st.bg} ${
                      active ? 'border-[#0B7A4B] ring-2 ring-[#0B7A4B]/20' : st.border
                    } py-3 px-2 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition hover:brightness-[0.98]`}
                  >
                    <Icon className={`w-6.5 h-6.5 ${st.iconCls} shrink-0`} />
                    <span className="text-[11px] font-black text-slate-900 leading-tight">
                      {slug === 'all' ? 'Semua Kategori' : st.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Row 3: 3-Column Analytics Bento (KPIs | Donut | Growth Table) */}
            <div className="grid grid-cols-[minmax(0,1.42fr)_minmax(0,0.92fr)_minmax(0,1.12fr)] gap-3 items-stretch">
              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2.5">
                <h2 className="text-[15px] font-black text-slate-950 flex items-center gap-2">
                  <BarChart3 className="w-4.5 h-4.5 text-[#0B7A4B]" />
                  Performa Kategori ({displayKpi.label})
                </h2>
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-2 py-3 text-center flex flex-col items-center">
                    <Users className="w-6 h-6 text-[#0B9E4E] mb-1" />
                    <p className="text-[20px] font-black text-slate-950 leading-none tabular-nums">
                      {displayKpi.partners.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800 mt-1 leading-tight">Total Mitra</p>
                    <span className={`mt-1 text-[10px] font-extrabold ${formatDeltaPill(data?.comparison?.active_partners.delta_pct).cls}`}>
                      {formatDeltaPill(data?.comparison?.active_partners.delta_pct).text}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-2 py-3 text-center flex flex-col items-center">
                    <Ticket className="w-6 h-6 text-amber-500 mb-1" />
                    <p className="text-[20px] font-black text-slate-950 leading-none tabular-nums">
                      {displayKpi.issued.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800 mt-1 leading-tight">Voucher Diterbitkan</p>
                    <span className={`mt-1 text-[10px] font-extrabold ${formatDeltaPill(data?.comparison?.issued_vouchers.delta_pct).cls}`}>
                      {formatDeltaPill(data?.comparison?.issued_vouchers.delta_pct).text}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-2 py-3 text-center flex flex-col items-center">
                    <CheckCircle2 className="w-6 h-6 text-[#0B9E4E] mb-1" />
                    <p className="text-[20px] font-black text-slate-950 leading-none tabular-nums">
                      {displayKpi.used.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800 mt-1 leading-tight">Voucher Digunakan</p>
                    <span className={`mt-1 text-[10px] font-extrabold ${formatDeltaPill(data?.comparison?.used_vouchers.delta_pct).cls}`}>
                      {formatDeltaPill(data?.comparison?.used_vouchers.delta_pct).text}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-2 py-3 text-center flex flex-col items-center">
                    <Database className="w-6 h-6 text-rose-500 mb-1" />
                    <p className="text-[16px] font-black text-slate-950 leading-none truncate max-w-full tabular-nums">
                      {formatCompactRp(displayKpi.benefit)}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800 mt-1 leading-tight">Nilai Manfaat</p>
                    <span className={`mt-1 text-[10px] font-extrabold ${formatDeltaPill(data?.comparison?.benefit_value.delta_pct).cls}`}>
                      {formatDeltaPill(data?.comparison?.benefit_value.delta_pct).text}
                    </span>
                  </div>
                </div>
              </section>

              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2 flex flex-col justify-between">
                <h2 className="text-[15px] font-black text-slate-950 flex items-center gap-2 truncate">
                  <Ticket className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">Distribusi Penggunaan Voucher</span>
                </h2>
                <div className="flex items-center gap-3 flex-1">
                  <div className="relative w-[104px] h-[104px] shrink-0">
                    <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                      <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                      {(() => {
                        let offset = 0;
                        const sum = Math.max(1, donutStats.items.reduce((s, it) => s + it.count, 0));
                        return donutStats.items.map((it) => {
                          if (it.count <= 0) return null;
                          const len = (it.count / sum) * donutCirc;
                          const el = (
                            <circle
                              key={it.key}
                              cx="44"
                              cy="44"
                              r={donutR}
                              fill="none"
                              stroke={it.color}
                              strokeWidth="12"
                              strokeDasharray={`${len} ${donutCirc}`}
                              strokeDashoffset={-offset}
                            />
                          );
                          offset += len;
                          return el;
                        });
                      })()}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                      <span className="text-[15px] font-black text-slate-950 tabular-nums">
                        {donutStats.total.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[9.5px] font-semibold text-slate-600 mt-0.5">Klaim</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5 text-[12px]">
                    {donutStats.items.map((it) => (
                      <div key={it.key} className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: it.color }} />
                          <span className="font-bold text-slate-800 truncate">{it.label}</span>
                        </span>
                        <span className="font-black text-slate-950 shrink-0 tabular-nums">{it.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2">
                <h2 className="text-[15px] font-black text-slate-950 flex items-center gap-2 truncate">
                  <BarChart3 className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">Pertumbuhan vs Periode Sebelumnya</span>
                </h2>
                <table className="w-full text-left text-[11.5px]">
                  <thead className="text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="py-1 font-bold">Indikator</th>
                      <th className="py-1 text-right font-bold">Sebelumnya</th>
                      <th className="py-1 text-right font-bold">Saat Ini</th>
                      <th className="py-1 text-right font-bold">Perubahan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comparisonRows.map((row) => {
                      const pill = formatDeltaPill(row.delta);
                      return (
                        <tr key={row.label}>
                          <td className="py-1.5 font-semibold text-slate-800 pr-1">{row.label}</td>
                          <td className="py-1.5 text-right text-slate-600 whitespace-nowrap tabular-nums">
                            {row.isRp ? formatCompactRp(row.prev) : row.prev.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 text-right font-black text-slate-950 whitespace-nowrap tabular-nums">
                            {row.isRp ? formatCompactRp(row.curr) : row.curr.toLocaleString('id-ID')}
                          </td>
                          <td className="py-1.5 text-right whitespace-nowrap pl-1">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                                row.delta > 0
                                  ? 'bg-[#EEFBF3] text-[#0B7A4B]'
                                  : row.delta < 0
                                  ? 'bg-rose-50 text-rose-600'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {pill.text}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </div>

            {/* Row 4: Trend Chart (Left) + Detail Kinerja Table (Right) */}
            <div className="grid grid-cols-[minmax(0,0.92fr)_minmax(0,2.08fr)] gap-3 items-stretch">
              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-3.5 space-y-2 flex flex-col justify-between">
                <h2 className="text-[15px] font-black text-slate-950 flex items-center gap-2">
                  <TrendingUp className="w-4.5 h-4.5 text-[#0B7A4B]" />
                  Tren Penggunaan per Kategori
                </h2>
                <div className="flex items-center gap-2.5 flex-1">
                  <div className="flex-1 min-w-0">
                    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
                      <defs>
                        <linearGradient id="mgmtAreaGradDeskCat" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22C55E" stopOpacity="0.34" />
                          <stop offset="100%" stopColor="#22C55E" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                        const y = padT + plotH - frac * plotH;
                        return (
                          <g key={frac}>
                            <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="0.7" strokeDasharray={frac === 0 ? '' : '2,2'} />
                            <text x={padL - 4} y={y + 2.5} textAnchor="end" fill="#64748B" fontSize="6.5" fontWeight="600">
                              {Math.round(maxTrendVal * frac)}
                            </text>
                          </g>
                        );
                      })}
                      {primaryAreaPath && <path d={primaryAreaPath} fill="url(#mgmtAreaGradDeskCat)" />}
                      {lineSlugs.map((slug) => {
                        const st = CAT_STYLE[slug];
                        if (!st || trendSeries.length === 0) return null;
                        return (
                          <path
                            key={slug}
                            d={buildPath(slug)}
                            fill="none"
                            stroke={st.lineColor}
                            strokeWidth={slug === primaryAreaSlug ? '2.2' : '1.4'}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        );
                      })}
                      {trendSeries.map((b, i) => {
                        if (i !== 0 && i !== trendSeries.length - 1 && i !== Math.floor(trendSeries.length / 2)) return null;
                        const x = trendSeries.length === 1 ? padL + plotW / 2 : padL + i * stepX;
                        return (
                          <text key={b.label + i} x={x} y={svgH - 3} textAnchor="middle" fill="#475569" fontSize="6.2" fontWeight="600">
                            {b.label}
                          </text>
                        );
                      })}
                    </svg>
                  </div>
                  <div className="w-[82px] shrink-0 space-y-1 text-[10px]">
                    {CAT_ORDER.map((slug) => {
                      const st = CAT_STYLE[slug];
                      return (
                        <div key={slug} className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.lineColor }} />
                          <span className="font-bold text-slate-700 truncate">{st.short}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section
                ref={detailTableRef}
                className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden scroll-mt-20"
              >
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                    <Layers className="w-4.5 h-4.5 text-[#0B7A4B]" />
                    Detail Kinerja per Kategori
                  </h2>
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortKey)}
                      aria-label="Urutkan kategori"
                      className="appearance-none pl-3 pr-7 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11.5px] font-bold text-slate-700 cursor-pointer focus:outline-none focus:border-[#0B7A4B]"
                    >
                      <option value="share">Urutkan: Kontribusi Tertinggi</option>
                      <option value="issued">Urutkan: Voucher Diterbitkan</option>
                      <option value="partners">Urutkan: Mitra Terbanyak</option>
                      <option value="name">Urutkan: Nama A–Z</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#0B7A4B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px] min-w-[650px]">
                    <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-100">
                      <tr>
                        <th className="px-3.5 py-2 font-bold">Kategori</th>
                        <th className="px-2 py-2 font-bold text-center">Status</th>
                        <th className="px-2 py-2 font-bold text-right">Mitra</th>
                        <th className="px-2 py-2 font-bold text-right">Program Aktif</th>
                        <th className="px-2 py-2 font-bold text-right">Voucher Diterbitkan</th>
                        <th className="px-2 py-2 font-bold text-right">Voucher Digunakan</th>
                        <th className="px-2 py-2 font-bold text-right">Nilai Manfaat</th>
                        <th className="px-3.5 py-2 font-bold w-[150px]">% Kontribusi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedTableRows.map((cat) => {
                        const st = CAT_STYLE[cat.slug] || CAT_STYLE.all;
                        const Icon = st.Icon;
                        const share = cat.share_pct ?? 0;
                        const isActive = cat.status === 'active';
                        return (
                          <tr
                            key={cat.id}
                            onClick={() => setSelectedCat(cat.slug)}
                            className={`hover:bg-emerald-50/35 cursor-pointer transition ${
                              selectedCat === cat.slug ? 'bg-emerald-50/45' : ''
                            }`}
                          >
                            <td className="px-3.5 py-2 font-black text-slate-950">
                              <span className="inline-flex items-center gap-2">
                                <Icon className={`w-4 h-4 ${st.iconCls} shrink-0`} />
                                {cat.name}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                                  isActive
                                    ? 'bg-[#DCFCE7] text-[#065F3B]'
                                    : (cat.offers_count ?? 0) > 0
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-[#FFF9EB] text-amber-800'
                                }`}
                              >
                                {isActive ? 'Aktif' : (cat.offers_count ?? 0) > 0 ? 'Siap' : 'Persiapan'}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-800 tabular-nums">
                              {(cat.partners_count ?? 0).toLocaleString('id-ID')}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-800 tabular-nums">
                              {cat.active_offers_count.toLocaleString('id-ID')}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-800 tabular-nums">
                              {cat.claims_count.toLocaleString('id-ID')}
                            </td>
                            <td className="px-2 py-2 text-right font-black text-slate-950 tabular-nums">
                              {cat.redeemed_count.toLocaleString('id-ID')}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                              {formatCompactRp(cat.benefit_value ?? 0)}
                            </td>
                            <td className="px-3.5 py-2">
                              <div className="flex items-center gap-2">
                                <span className="w-10 text-right font-black text-slate-900 text-[11px] tabular-nums">
                                  {share > 0 && share < 1 ? '<1%' : `${share}%`}
                                </span>
                                <div className="flex-1 h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#16A34A]"
                                    style={{ width: `${Math.min(100, Math.max(share > 0 ? 4 : 0, share))}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Row 5: Insight Utama & Rekomendasi Tindak Lanjut (3-column horizontal bullets) */}
            <div className="grid grid-cols-2 gap-3.5">
              <section className="rounded-[20px] bg-white border border-slate-200/85 shadow-2xs p-4 space-y-2.5">
                <h3 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-[#0B7A4B]" />
                  Insight Utama
                </h3>
                <div className="grid grid-cols-3 gap-3 text-[11.5px] text-slate-800">
                  {insightsAndRecs.insights.map((txt, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 leading-snug">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>{txt}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-[20px] bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-2.5">
                <h3 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                  <Target className="w-5 h-5 text-amber-600" />
                  Rekomendasi Tindak Lanjut
                </h3>
                <div className="grid grid-cols-3 gap-3 text-[11.5px] text-slate-800">
                  {insightsAndRecs.recs.map((txt, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 leading-snug">
                      <span className="w-4.5 h-4.5 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{txt}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Row 6: Bottom 4 Equal Action Pill Buttons */}
            <div className="grid grid-cols-4 gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => setView('regions')}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <BarChart3 className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span>Laporan Detail</span>
              </button>

              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Compass className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span>Perbandingan Periode</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Download className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span>Unduh Analisis</span>
              </button>

              <button
                type="button"
                onClick={() => setTargetModalOpen(true)}
                className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 cursor-pointer transition"
              >
                <TrendingUp className="w-5 h-5 shrink-0" />
                <span>Tetapkan Target</span>
              </button>
            </div>
          </div>
        ) : view === 'effectiveness' && !isMobileView ? (
          <div key="mgmt-eff-desktop-shell" className="gratoz-page-enter space-y-4">
            {/* Desktop Emerald Wave Hero Banner */}
            <section
              className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[112px] flex items-center justify-between gap-6 shadow-[0_12px_28px_-14px_rgba(4,75,47,0.52)]"
              style={{
                background:
                  'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
              }}
            >
              <AdminHeroRibbonBg />
              <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
                <MgmtTargetOutlineSvg className="w-16 h-16 shrink-0" />
                <span className="h-[60px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <h1 className="text-[30px] font-black leading-[1.08] tracking-tight">
                    Analisis Efektivitas Program dan Manfaat
                  </h1>
                  <p className="text-[14.5px] text-emerald-50/95 font-medium">
                    Menilai efektivitas program GRATOZ dalam mencapai tujuan bisnis, manfaat bagi member, mitra, dan dampak ekosistem.
                  </p>
                </div>
              </div>
              <MgmtBarsSproutSvg className="relative z-10 w-[112px] h-[84px] shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
            </section>

            {/* 5 Period Filter Pills */}
            <div className="grid grid-cols-5 gap-3">
              {(
                [
                  { id: '30d', label: '30 Hari', icon: Calendar },
                  { id: '3m', label: '3 Bulan', icon: null },
                  { id: '6m', label: '6 Bulan', icon: null },
                  { id: '12m', label: '12 Bulan', icon: null },
                  { id: 'custom', label: 'Periode Custom', icon: ChevronDown },
                ] as const
              ).map((p) => {
                const active = range === p.id;
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRange(p.id)}
                    className={`gratoz-press py-2.5 px-4 rounded-full text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-sm'
                        : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                    }`}
                  >
                    {p.id === '30d' && Icon && <Icon className="w-4 h-4 shrink-0" />}
                    {p.id === 'custom' && <Calendar className="w-4 h-4 text-[#0A6A42] shrink-0" />}
                    <span>{p.label}</span>
                    {p.id === 'custom' && Icon && <Icon className="w-4 h-4 text-[#0A6A42] shrink-0" />}
                  </button>
                );
              })}
            </div>

            {range === 'custom' && (
              <div className="grid grid-cols-2 gap-3 bg-white rounded-2xl border border-slate-200 p-3 text-xs shadow-2xs">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            )}

            {data && (
              <MgmtEffectivenessView
                data={data}
                orderedCategories={orderedCategories}
                onOpenCategories={() => setView('categories')}
                onOpenRegions={() => setView('regions')}
                onExportCsv={handleExportCsv}
                onOpenTargetModal={() => setTargetModalOpen(true)}
              />
            )}
          </div>
        ) : view === 'growth' ? (
          <div key="mgmt-growth" className="gratoz-page-enter">
            <ManagementGrowthView
              onBack={() => setView('categories')}
              onOpenDecisions={() => setView('decisions')}
              onOpenRoadmap={() => setView('regions')}
            />
          </div>
        ) : view === 'economy' ? (
          <div key="mgmt-economy" className="gratoz-page-enter">
            <ManagementEconomyView
              onBack={() => setView('categories')}
              onOpenDecisions={() => setView('decisions')}
            />
          </div>
        ) : (
        /* Main Card Container matching screenshot */
        <div
          className={`${
            isMobileView ? 'rounded-2xl' : 'rounded-3xl'
          } overflow-hidden shadow-md border border-emerald-900/10 bg-white`}
        >
          {/* Emerald Ribbon Hero Banner */}
          <section
            className={`relative overflow-hidden text-white ${
              isMobileView ? 'px-3 pt-3.5 pb-8' : 'px-7 pt-5 pb-11'
            }`}
            style={{
              background:
                'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {view === 'strategic' ? (
                  <MgmtBarsArrowOutlineSvg
                    className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
                  />
                ) : view === 'effectiveness' ? (
                  <MgmtTargetOutlineSvg
                    className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
                  />
                ) : (
                  <MgmtBarsMagnifyOutlineSvg
                    className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <h1
                    className={`${
                      isMobileView ? 'text-[14px]' : 'text-[22px]'
                    } font-extrabold leading-tight tracking-tight`}
                  >
                    {view === 'strategic'
                      ? 'Laporan Strategis dan Pengambilan Keputusan'
                      : view === 'effectiveness'
                      ? 'Analisis Efektivitas Program dan Manfaat'
                      : 'Analisis Kinerja Kategori GRATOZ'}
                  </h1>
                  <p
                    className={`${
                      isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'
                    } text-emerald-50/92 max-w-lg`}
                  >
                    {view === 'strategic'
                      ? 'Analisis komprehensif untuk mendukung keputusan strategis pengembangan GRATOZ.'
                      : view === 'effectiveness'
                      ? 'Menilai efektivitas program GRATOZ dalam mencapai tujuan bisnis, manfaat bagi member, mitra, dan dampak ekosistem.'
                      : 'Evaluasi performa setiap kategori untuk melihat kontribusi, tren, peluang, dan prioritas pengembangan.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {!isMobileView && (
                  <div className="hidden lg:flex gap-1.5">
                    <Link
                      to="/marketing"
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold whitespace-nowrap transition"
                    >
                      Marketing →
                    </Link>
                    <Link
                      to="/admin"
                      className="px-3 py-1.5 rounded-xl bg-[#FFD23F] hover:bg-[#F5B700] text-slate-950 text-[11px] font-extrabold whitespace-nowrap transition"
                    >
                      Admin →
                    </Link>
                  </div>
                )}
                {view === 'strategic' ? (
                  <MgmtChessKnightSproutSvg
                    className={
                      isMobileView ? 'w-[60px] h-[48px] shrink-0 -mr-1' : 'w-[82px] h-[66px] shrink-0'
                    }
                  />
                ) : view === 'effectiveness' ? (
                  <MgmtBarsSproutSvg
                    className={
                      isMobileView ? 'w-[58px] h-[48px] shrink-0 -mr-1' : 'w-[78px] h-[64px] shrink-0'
                    }
                  />
                ) : (
                  <MgmtTargetArrowSvg
                    className={
                      isMobileView ? 'w-[58px] h-[48px] shrink-0 -mr-1' : 'w-[78px] h-[64px] shrink-0'
                    }
                  />
                )}
              </div>
            </div>
          </section>

          {/* Overlapping White Rounded Sheet */}
          <div
            className={`relative z-10 -mt-5 bg-white ${
              isMobileView
                ? 'rounded-t-[20px] px-2.5 pt-3 pb-3 space-y-2.5'
                : 'rounded-t-[26px] px-5 pt-4 pb-5 space-y-3.5'
            } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
          >
            {/* Period Filter Pills (5 pills in 1 row) — hidden on strategic screen to mirror mockup */}
            {view !== 'strategic' && (
            <div className={`grid grid-cols-[1fr_0.82fr_0.82fr_0.88fr_1.28fr] ${isMobileView ? 'gap-1' : 'gap-2'}`}>
              {(
                [
                  { id: '30d', label: '30 Hari', icon: Calendar },
                  { id: '3m', label: '3 Bulan', icon: null },
                  { id: '6m', label: '6 Bulan', icon: null },
                  { id: '12m', label: '12 Bulan', icon: null },
                  { id: 'custom', label: 'Periode Custom', icon: ChevronDown },
                ] as const
              ).map((p) => {
                const active = range === p.id;
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRange(p.id)}
                    className={`gratoz-press rounded-full whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition font-extrabold ${
                      isMobileView ? 'py-1.5 px-1 text-[8px]' : 'py-2 px-3 text-xs'
                    } ${
                      active
                        ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                    }`}
                  >
                    {p.id === '30d' && Icon && (
                      <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
                    )}
                    <span className="truncate">{p.label}</span>
                    {p.id === 'custom' && Icon && (
                      <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
                    )}
                  </button>
                );
              })}
            </div>
            )}

            {range === 'custom' && view !== 'strategic' && (
              <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl border border-slate-200 p-2.5 text-xs">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            )}

            {/* Compact 8-View Switcher Bar */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 sm:grid sm:grid-cols-8 sm:gap-1.5">
              {(
                [
                  { id: 'dashboard', label: 'Dashboard', short: 'Beranda', Icon: Home },
                  { id: 'strategic', label: 'Laporan Strategis', short: 'Strategis', Icon: FileText },
                  { id: 'effectiveness', label: 'Efektivitas Program', short: 'Efektivitas', Icon: Target },
                  { id: 'categories', label: 'Analisis Kategori', short: 'Kategori', Icon: BarChart3 },
                  { id: 'growth', label: 'Pertumbuhan', short: 'Tumbuh', Icon: TrendingUp },
                  { id: 'economy', label: 'Ekonomi', short: 'Ekonomi', Icon: Coins },
                  { id: 'regions', label: 'Wilayah', short: 'Wilayah', Icon: Compass },
                  { id: 'decisions', label: 'Keputusan', short: 'Keputusan', Icon: ShieldCheck },
                ] as const
              ).map((tab) => {
                const active = view === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setView(tab.id)}
                    className={`gratoz-press rounded-full inline-flex items-center justify-center gap-1 cursor-pointer transition font-extrabold shrink-0 ${
                      isMobileView ? 'py-1 px-2 text-[7.5px]' : 'py-1.5 px-2 text-[10.5px]'
                    } ${
                      active
                        ? 'bg-[#EEFBF3] border border-[#0B7A4B]/50 text-[#044B2F]'
                        : 'bg-slate-50 border border-slate-200/80 text-slate-600 hover:bg-emerald-50/50'
                    }`}
                  >
                    <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${active ? 'text-[#0B7A4B]' : 'text-slate-400'} shrink-0`} />
                    <span className="truncate">{isMobileView ? tab.short : tab.label}</span>
                  </button>
                );
              })}
            </div>

            {view === 'strategic' && data && (
              <div key="mgmt-strategic" className="gratoz-page-enter">
                <MgmtStrategicReportView
                  data={data}
                  orderedCategories={orderedCategories}
                  onOpenCategories={() => setView('categories')}
                  onOpenEffectiveness={() => setView('effectiveness')}
                  onOpenEconomy={() => setView('economy')}
                  onOpenGrowth={() => setView('growth')}
                  onOpenDecisions={() => setView('decisions')}
                  onExportCsv={handleExportCsv}
                  onOpenDecisionModal={() => setTargetModalOpen(true)}
                />
              </div>
            )}

            {view === 'effectiveness' && data && (
              <div key="mgmt-eff" className="gratoz-page-enter">
                <MgmtEffectivenessView
                  data={data}
                  orderedCategories={orderedCategories}
                  onOpenCategories={() => setView('categories')}
                  onOpenRegions={() => setView('regions')}
                  onExportCsv={handleExportCsv}
                  onOpenTargetModal={() => setTargetModalOpen(true)}
                />
              </div>
            )}

            {/* Sub-view switcher for Wilayah & Keputusan when navigating via drawer/buttons */}
            {view !== 'categories' && view !== 'effectiveness' && view !== 'strategic' && (
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => setView('categories')}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#044B2F] cursor-pointer hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali ke Analisis Kategori
                </button>
                <span className="text-[11px] font-bold text-slate-500">
                  {view === 'regions' ? 'Pertumbuhan Wilayah (MG-03)' : 'Keputusan Strategis (MG-06)'}
                </span>
              </div>
            )}

            {view === 'categories' && (
              <div key="mgmt-cats" className="gratoz-page-enter space-y-2.5 sm:space-y-3.5">
                {/* 8 Pastel Category Tiles (1 horizontal row!) */}
                <div
                  className={
                    isMobileView
                      ? 'flex gap-1 overflow-x-auto no-scrollbar pb-0.5'
                      : 'grid grid-cols-8 gap-2'
                  }
                >
                  {['all', ...CAT_ORDER].map((slug) => {
                    const st = CAT_STYLE[slug] || CAT_STYLE.all;
                    const Icon = st.Icon;
                    const active = selectedCat === slug;
                    return (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => setSelectedCat(slug)}
                        className={`gratoz-press rounded-2xl border ${st.bg} ${
                          active ? 'border-[#0B7A4B] ring-2 ring-[#0B7A4B]/20' : st.border
                        } flex flex-col items-center justify-center text-center cursor-pointer transition ${
                          isMobileView ? 'min-w-[52px] flex-1 px-1 py-2 gap-1' : 'px-1.5 py-2.5 gap-1'
                        }`}
                      >
                        <Icon className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} ${st.iconCls} shrink-0`} />
                        <span
                          className={`${
                            isMobileView ? 'text-[6.8px] leading-[1.12]' : 'text-[9.5px] leading-tight'
                          } font-extrabold text-slate-800`}
                        >
                          {slug === 'all' ? 'Semua Kategori' : st.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Row 2: Performa Kategori (4 KPI) & Distribusi Penggunaan Voucher (Donut) */}
                <div className={`grid ${isMobileView ? 'grid-cols-1 gap-2.5' : 'grid-cols-12 gap-3'}`}>
                  {/* Left: 4 Pastel KPI Cards */}
                  <section
                    className={`${
                      isMobileView ? '' : 'col-span-7'
                    } bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-2`}
                  >
                    <h2 className={`${isMobileView ? 'text-[11px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
                      <BarChart3 className="w-4 h-4 text-[#0B7A4B]" />
                      Performa Kategori ({displayKpi.label})
                    </h2>
                    <div className={`grid grid-cols-4 ${isMobileView ? 'gap-1.5' : 'gap-2'}`}>
                      <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-1.5 py-2.5 text-center flex flex-col items-center">
                        <Users className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-5 h-5 mb-1'} text-[#0B9E4E]`} />
                        <p className={`${isMobileView ? 'text-[13px]' : 'text-lg'} font-extrabold text-slate-900 leading-none`}>
                          {displayKpi.partners.toLocaleString('id-ID')}
                        </p>
                        <p className={`${isMobileView ? 'text-[7px]' : 'text-[9.5px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
                          Total Mitra
                        </p>
                        <span className={`mt-1 text-[7.5px] sm:text-[9px] font-extrabold ${formatDeltaPill(data?.comparison?.active_partners.delta_pct).cls}`}>
                          {formatDeltaPill(data?.comparison?.active_partners.delta_pct).text}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-1.5 py-2.5 text-center flex flex-col items-center">
                        <Ticket className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-5 h-5 mb-1'} text-amber-500`} />
                        <p className={`${isMobileView ? 'text-[13px]' : 'text-lg'} font-extrabold text-slate-900 leading-none`}>
                          {displayKpi.issued.toLocaleString('id-ID')}
                        </p>
                        <p className={`${isMobileView ? 'text-[7px]' : 'text-[9.5px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
                          Voucher Diterbitkan
                        </p>
                        <span className={`mt-1 text-[7.5px] sm:text-[9px] font-extrabold ${formatDeltaPill(data?.comparison?.issued_vouchers.delta_pct).cls}`}>
                          {formatDeltaPill(data?.comparison?.issued_vouchers.delta_pct).text}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-1.5 py-2.5 text-center flex flex-col items-center">
                        <CheckCircle2 className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-5 h-5 mb-1'} text-[#0B9E4E]`} />
                        <p className={`${isMobileView ? 'text-[13px]' : 'text-lg'} font-extrabold text-slate-900 leading-none`}>
                          {displayKpi.used.toLocaleString('id-ID')}
                        </p>
                        <p className={`${isMobileView ? 'text-[7px]' : 'text-[9.5px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
                          Voucher Digunakan
                        </p>
                        <span className={`mt-1 text-[7.5px] sm:text-[9px] font-extrabold ${formatDeltaPill(data?.comparison?.used_vouchers.delta_pct).cls}`}>
                          {formatDeltaPill(data?.comparison?.used_vouchers.delta_pct).text}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-1.5 py-2.5 text-center flex flex-col items-center">
                        <Database className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-5 h-5 mb-1'} text-rose-500`} />
                        <p className={`${isMobileView ? 'text-[11px]' : 'text-[15px]'} font-extrabold text-slate-900 leading-none truncate max-w-full`}>
                          {formatCompactRp(displayKpi.benefit)}
                        </p>
                        <p className={`${isMobileView ? 'text-[7px]' : 'text-[9.5px]'} font-semibold text-slate-700 mt-1 leading-tight`}>
                          Nilai Manfaat
                        </p>
                        <span className={`mt-1 text-[7.5px] sm:text-[9px] font-extrabold ${formatDeltaPill(data?.comparison?.benefit_value.delta_pct).cls}`}>
                          {formatDeltaPill(data?.comparison?.benefit_value.delta_pct).text}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* Right: Donut Chart */}
                  <section
                    className={`${
                      isMobileView ? '' : 'col-span-5'
                    } bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-2`}
                  >
                    <h2 className={`${isMobileView ? 'text-[11px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
                      <Ticket className="w-4 h-4 text-[#0B7A4B]" />
                      Distribusi Penggunaan Voucher
                    </h2>
                    <div className="flex items-center gap-3 pt-0.5">
                      <div className={`relative shrink-0 ${isMobileView ? 'w-[78px] h-[78px]' : 'w-[92px] h-[92px]'}`}>
                        <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                          <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                          {(() => {
                            let offset = 0;
                            const sum = Math.max(1, donutStats.items.reduce((s, it) => s + it.count, 0));
                            return donutStats.items.map((it) => {
                              if (it.count <= 0) return null;
                              const len = (it.count / sum) * donutCirc;
                              const el = (
                                <circle
                                  key={it.key}
                                  cx="44"
                                  cy="44"
                                  r={donutR}
                                  fill="none"
                                  stroke={it.color}
                                  strokeWidth="12"
                                  strokeDasharray={`${len} ${donutCirc}`}
                                  strokeDashoffset={-offset}
                                />
                              );
                              offset += len;
                              return el;
                            });
                          })()}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                          <span className="text-sm font-extrabold text-slate-900">
                            {donutStats.total.toLocaleString('id-ID')}
                          </span>
                          <span className="text-[8px] font-semibold text-slate-500 mt-0.5">Klaim</span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1 text-[10.5px]">
                        {donutStats.items.map((it) => (
                          <div key={it.key} className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                                style={{ backgroundColor: it.color }}
                              />
                              <span className="font-bold text-slate-700 truncate">{it.label}</span>
                            </span>
                            <span className="font-extrabold text-slate-900 shrink-0">{it.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </div>

                {/* Row 3: Multi-Line Trend Chart & Period Growth Comparison */}
                <div className={`grid ${isMobileView ? 'grid-cols-1 gap-2.5' : 'grid-cols-12 gap-3'}`}>
                  {/* Left: Tren Penggunaan per Kategori */}
                  <section
                    className={`${
                      isMobileView ? '' : 'col-span-7'
                    } bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-2`}
                  >
                    <h2 className={`${isMobileView ? 'text-[11px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
                      <TrendingUp className="w-4 h-4 text-[#0B7A4B]" />
                      Tren Penggunaan per Kategori
                    </h2>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
                          <defs>
                            <linearGradient id="mgmtAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.32" />
                              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.02" />
                            </linearGradient>
                          </defs>
                          {[0, 0.5, 1].map((frac) => {
                            const y = padT + plotH - frac * plotH;
                            return (
                              <g key={frac}>
                                <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="0.8" strokeDasharray={frac === 0 ? '' : '2,2'} />
                                <text x={padL - 4} y={y + 2.5} textAnchor="end" fill="#94A3B8" fontSize="6.8" fontWeight="600">
                                  {Math.round(maxTrendVal * frac)}
                                </text>
                              </g>
                            );
                          })}
                          {primaryAreaPath && <path d={primaryAreaPath} fill="url(#mgmtAreaGrad)" />}
                          {lineSlugs.map((slug) => {
                            const st = CAT_STYLE[slug];
                            if (!st || trendSeries.length === 0) return null;
                            return (
                              <path
                                key={slug}
                                d={buildPath(slug)}
                                fill="none"
                                stroke={st.lineColor}
                                strokeWidth={slug === primaryAreaSlug ? '2.2' : '1.4'}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            );
                          })}
                          {trendSeries.map((b, i) => {
                            if (i !== 0 && i !== trendSeries.length - 1 && i !== Math.floor(trendSeries.length / 2)) return null;
                            const x = trendSeries.length === 1 ? padL + plotW / 2 : padL + i * stepX;
                            return (
                              <text key={b.label + i} x={x} y={svgH - 3} textAnchor="middle" fill="#64748B" fontSize="6.5" fontWeight="600">
                                {b.label}
                              </text>
                            );
                          })}
                        </svg>
                      </div>

                      {/* Right compact legend */}
                      <div className="w-[74px] shrink-0 space-y-0.5 text-[7.5px] sm:text-[9px]">
                        {CAT_ORDER.map((slug) => {
                          const st = CAT_STYLE[slug];
                          return (
                            <div key={slug} className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: st.lineColor }} />
                              <span className="font-bold text-slate-600 truncate">{st.short}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  {/* Right: Pertumbuhan vs Periode Sebelumnya */}
                  <section
                    className={`${
                      isMobileView ? '' : 'col-span-5'
                    } bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-2`}
                  >
                    <h2 className={`${isMobileView ? 'text-[11px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
                      <BarChart3 className="w-4 h-4 text-[#0B7A4B]" />
                      Pertumbuhan vs Periode Sebelumnya
                    </h2>
                    <div className="overflow-x-auto no-scrollbar">
                      <table className="w-full text-left text-[9.5px] sm:text-[11px]">
                        <thead className="text-slate-400 border-b border-slate-100">
                          <tr>
                            <th className="py-1 font-bold">Indikator</th>
                            <th className="py-1 text-right font-bold">Sblm</th>
                            <th className="py-1 text-right font-bold">Kini</th>
                            <th className="py-1 text-right font-bold">Δ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {comparisonRows.map((row) => {
                            const pill = formatDeltaPill(row.delta);
                            return (
                              <tr key={row.label}>
                                <td className="py-1.5 font-semibold text-slate-700 pr-1">{row.label}</td>
                                <td className="py-1.5 text-right text-slate-500 whitespace-nowrap">
                                  {row.isRp ? formatCompactRp(row.prev) : row.prev.toLocaleString('id-ID')}
                                </td>
                                <td className="py-1.5 text-right font-extrabold text-slate-900 whitespace-nowrap">
                                  {row.isRp ? formatCompactRp(row.curr) : row.curr.toLocaleString('id-ID')}
                                </td>
                                <td className="py-1.5 text-right whitespace-nowrap pl-1">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold ${
                                      row.delta > 0
                                        ? 'bg-[#EEFBF3] text-[#0B7A4B]'
                                        : row.delta < 0
                                        ? 'bg-rose-50 text-rose-600'
                                        : 'bg-slate-100 text-slate-500'
                                    }`}
                                  >
                                    {pill.text}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>

                {/* Row 4: Detail Kinerja per Kategori Table */}
                <section
                  ref={detailTableRef}
                  className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden scroll-mt-14"
                >
                  <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#0B7A4B]" />
                      Detail Kinerja per Kategori
                    </h2>
                    <div className="relative">
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortKey)}
                        aria-label="Urutkan kategori"
                        className="appearance-none pl-2.5 pr-6 py-1 rounded-full bg-white border border-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer focus:outline-none focus:border-[#0B7A4B]"
                      >
                        <option value="share">Urutkan: Kontribusi Tertinggi</option>
                        <option value="issued">Urutkan: Voucher Diterbitkan</option>
                        <option value="partners">Urutkan: Mitra Terbanyak</option>
                        <option value="name">Urutkan: Nama A–Z</option>
                      </select>
                      <ChevronDown className="w-3 h-3 text-[#0B7A4B] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[10px] sm:text-xs min-w-[600px]">
                      <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2 font-bold">Kategori</th>
                          <th className="px-2 py-2 font-bold text-center">Status</th>
                          <th className="px-2 py-2 font-bold text-right">Mitra</th>
                          <th className="px-2 py-2 font-bold text-right">Program Aktif</th>
                          <th className="px-2 py-2 font-bold text-right">Diterbitkan</th>
                          <th className="px-2 py-2 font-bold text-right">Digunakan</th>
                          <th className="px-2 py-2 font-bold text-right">Nilai Manfaat</th>
                          <th className="px-3 py-2 font-bold w-[140px]">% Kontribusi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedTableRows.map((cat) => {
                          const st = CAT_STYLE[cat.slug] || CAT_STYLE.all;
                          const Icon = st.Icon;
                          const share = cat.share_pct ?? 0;
                          const isActive = cat.status === 'active';
                          return (
                            <tr
                              key={cat.id}
                              onClick={() => setSelectedCat(cat.slug)}
                              className="hover:bg-emerald-50/35 cursor-pointer transition"
                            >
                              <td className="px-3 py-2.5">
                                <span className="inline-flex items-center gap-2 font-extrabold text-slate-900">
                                  <Icon className={`w-4 h-4 ${st.iconCls} shrink-0`} />
                                  {cat.name}
                                </span>
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                                    isActive
                                      ? 'bg-[#DCFCE7] text-[#0B7A4B]'
                                      : (cat.offers_count ?? 0) > 0
                                      ? 'bg-slate-100 text-slate-700'
                                      : 'bg-[#FFF9EB] text-amber-800'
                                  }`}
                                >
                                  {isActive ? 'Aktif' : (cat.offers_count ?? 0) > 0 ? 'Siap' : 'Persiapan'}
                                </span>
                              </td>
                              <td className="px-2 py-2.5 text-right font-semibold text-slate-700">
                                {(cat.partners_count ?? 0).toLocaleString('id-ID')}
                              </td>
                              <td className="px-2 py-2.5 text-right font-semibold text-slate-700">
                                {cat.active_offers_count.toLocaleString('id-ID')}
                              </td>
                              <td className="px-2 py-2.5 text-right font-semibold text-slate-700">
                                {cat.claims_count.toLocaleString('id-ID')}
                              </td>
                              <td className="px-2 py-2.5 text-right font-bold text-slate-900">
                                {cat.redeemed_count.toLocaleString('id-ID')}
                              </td>
                              <td className="px-2 py-2.5 text-right font-semibold text-slate-700 whitespace-nowrap">
                                {formatCompactRp(cat.benefit_value ?? 0)}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-10 text-right font-extrabold text-slate-900 text-[10px]">
                                    {share > 0 && share < 1 ? '<1%' : `${share}%`}
                                  </span>
                                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#16A34A]"
                                      style={{ width: `${Math.min(100, share)}%` }}
                                    />
                                  </div>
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
                      {insightsAndRecs.insights.map((txt, idx) => (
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
                      {insightsAndRecs.recs.map((txt, idx) => (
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

                {/* Row 6: Bottom 4 Action Pill Buttons */}
                <div className={`grid grid-cols-4 pt-0.5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
                  <button
                    type="button"
                    onClick={() => setView('regions')}
                    className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
                      isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
                    }`}
                  >
                    <BarChart3 className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                    <span className="truncate">Laporan Detail</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCompareModalOpen(true)}
                    className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
                      isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
                    }`}
                  >
                    <Compass className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                    <span className="truncate">Perbandingan</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
                      isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
                    }`}
                  >
                    <Download className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                    <span className="truncate">Unduh Analisis</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetModalOpen(true)}
                    className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
                      isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
                    }`}
                  >
                    <Target className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
                    <span className="truncate">Tetapkan Target</span>
                  </button>
                </div>
              </div>
            )}

            {/* REGIONAL GROWTH SUB-VIEW (Preserves MG-03) */}
            {view === 'regions' && data && (
              <div key="mgmt-regions" className="gratoz-page-enter space-y-3">
                <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#0B7A4B]" />
                  Pertumbuhan Wilayah Per Kota (MG-03)
                </h2>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Kota</th>
                        <th className="px-4 py-2.5 text-right">Mitra / Cabang</th>
                        <th className="px-4 py-2.5 text-right">Klaim</th>
                        <th className="px-4 py-2.5 text-right">Konversi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.regional_growth.map((r) => (
                        <tr key={r.city}>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{r.city}</td>
                          <td className="px-4 py-2.5 text-right text-slate-600">{r.partners_count} / {r.branches_count}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-slate-800">{r.claims_count}</td>
                          <td className="px-4 py-2.5 text-right font-extrabold text-[#0B7A4B]">{r.conversion_rate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* STRATEGIC DECISIONS SUB-VIEW (Preserves MG-06) */}
            {view === 'decisions' && data && (
              <div key="mgmt-decisions" className="gratoz-page-enter space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0B7A4B]" />
                    Log Keputusan Strategis Manajemen (MG-06)
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTargetModalOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                  >
                    + Catat Baru
                  </button>
                </div>
                <div className="space-y-2.5">
                  {data.decisions.map((d) => (
                    <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase">
                          {d.decision_type.replace('_', ' ')} • {d.status}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {d.target_region || 'Nasional'} • {formatDateTimeId(d.decided_at || '')}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        {d.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{d.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Period Comparison Modal */}
      {compareModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setCompareModalOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Perbandingan Periode</h4>
                <button type="button" onClick={() => setCompareModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 text-xs">
                {comparisonRows.map((row) => (
                  <div key={row.label} className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-slate-900">{row.label}</p>
                      <p className="text-[11px] text-slate-500">
                        Sebelumnya: {row.isRp ? formatCompactRp(row.prev) : row.prev.toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-slate-900">
                        {row.isRp ? formatCompactRp(row.curr) : row.curr.toLocaleString('id-ID')}
                      </p>
                      <span className={`text-[10.5px] font-extrabold ${formatDeltaPill(row.delta).cls}`}>
                        {formatDeltaPill(row.delta).text}
                      </span>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setCompareModalOpen(false)}
                  className="w-full mt-2 py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Tetapkan Target / Strategic Decision Modal */}
      {targetModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setTargetModalOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Tetapkan Target &amp; Keputusan Strategis
                </h4>
                <button type="button" onClick={() => setTargetModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleLogDecision} className="p-4 space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={decisionForm.title}
                  onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })}
                  placeholder="Judul target / keputusan strategis"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <CustomSelect
                  value={decisionForm.decision_type}
                  onChange={(v) => setDecisionForm({ ...decisionForm, decision_type: v })}
                  ariaLabel="Tipe Keputusan"
                  size="sm"
                  options={[
                    { value: 'expansion', label: 'Ekspansi Wilayah' },
                    { value: 'category_activation', label: 'Aktivasi Kategori' },
                    { value: 'quota_policy', label: 'Kebijakan Kuota & Gratis' },
                    { value: 'partnership', label: 'Kemitraan Strategis' },
                  ]}
                />
                <input
                  type="text"
                  value={decisionForm.target_region}
                  onChange={(e) => setDecisionForm({ ...decisionForm, target_region: e.target.value })}
                  placeholder="Target wilayah"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <textarea
                  required
                  rows={3}
                  value={decisionForm.summary}
                  onChange={(e) => setDecisionForm({ ...decisionForm, summary: e.target.value })}
                  placeholder="Ringkasan target & arahan strategis..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                />
                <button
                  type="submit"
                  disabled={savingDecision}
                  className="gratoz-press w-full py-2.5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {savingDecision ? 'Menyimpan...' : 'Simpan Target Eksekutif'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Left Slide-in Drawer (Mobile) */}
      {drawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setDrawerOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex`}
          >
            <aside onClick={(e) => e.stopPropagation()} className="gratoz-pop w-[268px] max-w-[82%] h-full bg-white shadow-2xl flex flex-col">
              <div className="p-4 text-white space-y-2.5 shrink-0" style={{ background: 'linear-gradient(135deg, #044B2F 0%, #0B7A4B 100%)' }}>
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                  <GratozLogo dark mini />
                  <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Tutup menu" className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <p className="text-xs font-extrabold">Executive Management</p>
                  <p className="text-[10.5px] text-emerald-100 truncate">{user?.name}</p>
                </div>
              </div>
              <nav className="p-3 space-y-1 flex-1 text-xs font-bold">
                {[
                  { id: 'dashboard' as const, label: 'Dashboard Eksekutif', icon: Home },
                  { id: 'strategic' as const, label: 'Laporan Strategis', icon: FileText },
                  { id: 'effectiveness' as const, label: 'Efektivitas Program', icon: Target },
                  { id: 'categories' as const, label: 'Analisis Kategori', icon: BarChart3 },
                  { id: 'growth' as const, label: 'Pertumbuhan Member & Mitra', icon: TrendingUp },
                  { id: 'economy' as const, label: 'Ekonomi & Keuangan', icon: Coins },
                  { id: 'regions' as const, label: 'Pertumbuhan Wilayah', icon: Compass },
                  { id: 'decisions' as const, label: 'Keputusan Strategis', icon: ShieldCheck },
                ].map((it) => {
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => { setView(it.id); setDrawerOpen(false); }}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 cursor-pointer ${
                        view === it.id ? 'bg-emerald-50 text-[#044B2F] font-extrabold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#0B7A4B]" />
                      {it.label}
                    </button>
                  );
                })}
                <div className="my-2 border-t border-slate-100" />
                <Link to="/marketing" onClick={() => setDrawerOpen(false)} className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50">
                  <TrendingUp className="w-4 h-4 text-slate-400" />
                  Portal Marketing
                </Link>
                <Link to="/admin" onClick={() => setDrawerOpen(false)} className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50">
                  <Layers className="w-4 h-4 text-slate-400" />
                  Admin Operasional
                </Link>
                <Link to="/" onClick={() => setDrawerOpen(false)} className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-slate-600 hover:bg-slate-50">
                  <Home className="w-4 h-4 text-slate-400" />
                  Kembali ke Beranda
                </Link>
              </nav>
            </aside>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
