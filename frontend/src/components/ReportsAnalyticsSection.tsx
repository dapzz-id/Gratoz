import { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  HelpCircle,
  Home,
  Lightbulb,
  MapPin,
  RefreshCw,
  Settings,
  Share2,
  Store,
  Tag,
  TrendingUp,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer, PartnerBranch, PartnerClaim, PartnerSummary } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type ReportTab = 'summary' | 'branch' | 'daily';

type ReportBizTab =
  | 'dashboard'
  | 'profile'
  | 'offers'
  | 'verify'
  | 'claims'
  | 'reports'
  | 'branches'
  | 'staff'
  | 'help';

interface ReportsAnalyticsSectionProps {
  offers: Offer[];
  selectedOfferId: number | null;
  onChangeSelectedOffer: (id: number | null) => void;
  claims: PartnerClaim[];
  branches: PartnerBranch[];
  partner?: PartnerSummary | null;
  onNavigateTab?: (tab: ReportBizTab) => void;
}

export function ReportsAnalyticsSection({
  offers,
  selectedOfferId,
  onChangeSelectedOffer,
  claims,
  branches,
  partner,
  onNavigateTab,
}: ReportsAnalyticsSectionProps) {
  const { isMobileView } = useAuth();
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<ReportTab>('summary');
  const [periodFilter, setPeriodFilter] = useState<'all' | '7d' | '30d'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');

  const selectedOffer = useMemo(
    () => (selectedOfferId ? offers.find((o) => o.id === selectedOfferId) || null : null),
    [offers, selectedOfferId]
  );

  const scopedClaims = useMemo(() => {
    const now = Date.now();
    return claims.filter((c) => {
      if (selectedOfferId && c.offer_id !== selectedOfferId) return false;
      if (branchFilter !== 'all' && String(c.branch_id) !== branchFilter) return false;
      if (periodFilter === '7d' && now - new Date(c.claimed_at).getTime() > 7 * 86400000) return false;
      if (periodFilter === '30d' && now - new Date(c.claimed_at).getTime() > 30 * 86400000) return false;
      return true;
    });
  }, [claims, selectedOfferId, branchFilter, periodFilter]);

  const totalClaims = scopedClaims.length;
  const redeemedCount = scopedClaims.filter((c) => c.status === 'used').length;
  const uniqueMembers = new Set(scopedClaims.map((c) => c.member_name)).size;
  const usageRate = totalClaims > 0 ? Math.round((redeemedCount / totalClaims) * 1000) / 10 : 0;

  const newCustomerCount = scopedClaims.filter((c) => c.customer_segment === 'new_customer').length;
  const returningCustomerCount = Math.max(0, totalClaims - newCustomerCount);
  const newPct = totalClaims > 0 ? Math.round((newCustomerCount / totalClaims) * 100) : 0;
  const retPct = totalClaims > 0 ? 100 - newPct : 0;

  // Daily trend buckets
  const dailyTrend = useMemo(() => {
    const map = new Map<string, { label: string; count: number; ts: number }>();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    for (const c of scopedClaims) {
      const d = new Date(c.claimed_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { label: `${d.getDate()} ${months[d.getMonth()]}`, count: 1, ts: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() });
    }
    return Array.from(map.values()).sort((a, b) => a.ts - b.ts);
  }, [scopedClaims]);

  const peakDay = useMemo(() => {
    if (dailyTrend.length === 0) return null;
    return dailyTrend.reduce((best, cur) => (cur.count > best.count ? cur : best), dailyTrend[0]);
  }, [dailyTrend]);

  // Usage by branch
  const branchStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; used: number }>();
    for (const c of scopedClaims) {
      const cur = map.get(c.branch_name);
      if (cur) {
        cur.count += 1;
        if (c.status === 'used') cur.used += 1;
      } else {
        map.set(c.branch_name, { name: c.branch_name, count: 1, used: c.status === 'used' ? 1 : 0 });
      }
    }
    return Array.from(map.values())
      .map((row) => ({ ...row, pct: totalClaims > 0 ? Math.round((row.count / totalClaims) * 1000) / 10 : 0 }))
      .sort((a, b) => b.count - a.count);
  }, [scopedClaims, totalClaims]);

  // Peak hour
  const peakHourLabel = useMemo(() => {
    if (scopedClaims.length === 0) return null;
    const hourCounts = new Map<number, number>();
    for (const c of scopedClaims) {
      const h = new Date(c.claimed_at).getHours();
      if (!Number.isNaN(h)) hourCounts.set(h, (hourCounts.get(h) || 0) + 1);
    }
    let bestH = 12;
    let bestC = 0;
    hourCounts.forEach((cnt, hr) => {
      if (cnt > bestC) {
        bestC = cnt;
        bestH = hr;
      }
    });
    return `${String(bestH).padStart(2, '0')}.00–${String((bestH + 1) % 24).padStart(2, '0')}.00`;
  }, [scopedClaims]);

  const handleDownloadCsv = () => {
    const headers = ['Tanggal', 'Kode Voucher', 'Penawaran', 'Member', 'Cabang', 'Status', 'Segmen'];
    const rows = scopedClaims.map((c) => [c.claimed_at, c.voucher_code, c.offer_title, c.member_name, c.branch_name, c.status, c.customer_segment]);
    const csv = [headers, ...rows].map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gratoz-laporan-statistik-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan statistik diunduh (CSV).', 'success');
  };

  const handleShare = () => {
    const summaryText = `Laporan GRATOZ (${selectedOffer ? selectedOffer.title : 'Semua Penawaran'}): ${totalClaims} klaim, ${redeemedCount} digunakan (${usageRate}%), ${uniqueMembers} member unik.`;
    if (navigator.share) {
      navigator.share({ title: 'Laporan GRATOZ Business', text: summaryText }).catch(() => {});
    } else {
      navigator.clipboard.writeText(summaryText).catch(() => {});
      showToast('Ringkasan laporan disalin ke clipboard!', 'success');
    }
  };

  const renderTrendChart = (desktop = false) => {
    const pts = dailyTrend.length === 1 ? [{ label: 'Awal', count: 0, ts: 0 }, dailyTrend[0]] : dailyTrend;
    if (pts.length === 0) {
      return (
        <div
          className={`${
            desktop ? 'h-[192px]' : 'h-[130px]'
          } flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200`}
        >
          Belum ada data tren penggunaan voucher.
        </div>
      );
    }
    const maxVal = Math.max(4, ...pts.map((p) => p.count));
    const yTop = Math.ceil(maxVal / (desktop ? 4 : 2)) * (desktop ? 4 : 2);
    const W = desktop ? 540 : 340;
    const H = desktop ? 186 : 132;
    const padL = desktop ? 34 : 26;
    const padR = desktop ? 18 : 14;
    const padT = desktop ? 24 : 18;
    const padB = desktop ? 26 : 22;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const coords = pts.map((p, idx) => ({
      ...p,
      x: padL + (idx / Math.max(1, pts.length - 1)) * innerW,
      y: padT + innerH - (p.count / yTop) * innerH,
    }));
    const lineD = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
    const gridFracs = desktop ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1];
    const gradId = desktop ? 'reportAreaFillDesk' : 'reportAreaFill';

    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`w-full ${desktop ? 'h-[192px]' : 'h-[142px]'} overflow-visible`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22C55E" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#22C55E" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {gridFracs.map((frac) => {
          const y = padT + innerH - frac * innerH;
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text
                x={padL - 7}
                y={y + 3.5}
                textAnchor="end"
                fill="#64748B"
                fontSize={desktop ? '10.5' : '8.5'}
                fontWeight="600"
              >
                {Math.round(frac * yTop)}
              </text>
            </g>
          );
        })}
        <path d={areaD} fill={`url(#${gradId})`} />
        <path
          d={lineD}
          fill="none"
          stroke="#16A34A"
          strokeWidth={desktop ? '2.8' : '2.4'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((pt, i) => (
          <g key={`${pt.label}-${i}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={desktop ? '4.5' : '3.6'}
              fill="#FFFFFF"
              stroke="#16A34A"
              strokeWidth={desktop ? '2.5' : '2.1'}
            />
            {(i === 0 ||
              i === coords.length - 1 ||
              coords.length <= (desktop ? 7 : 5) ||
              i === Math.floor(coords.length / 2)) && (
              <text
                x={pt.x}
                y={H - 5}
                textAnchor={i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle'}
                fill="#475569"
                fontSize={desktop ? '10' : '8'}
                fontWeight="600"
              >
                {pt.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    );
  };

  // Donut stroke-dasharray for Real Customer Segment (Baru vs Lama)
  const circumference = 2 * Math.PI * 30;
  const newArc = (newPct / 100) * circumference;
  const retArc = (retPct / 100) * circumference;

  const displayOffer = selectedOffer || offers[0] || null;
  const isFun = displayOffer?.category?.slug === 'fun';

  if (!isMobileView) {
    const sidebarItems: Array<{
      id: ReportBizTab;
      label: string;
      icon: typeof Home;
      hasChevron?: boolean;
      active?: boolean;
    }> = [
      { id: 'dashboard', label: 'Dashboard', icon: Home },
      { id: 'profile', label: 'Informasi Bisnis', icon: Store, hasChevron: true },
      { id: 'branches', label: 'Kelola Cabang', icon: Users },
      { id: 'offers', label: 'Kelola Penawaran', icon: Tag },
      { id: 'staff', label: 'Kelola Staf & Akses', icon: Users },
      { id: 'reports', label: 'Laporan & Statistik', icon: BarChart3, active: true },
      { id: 'help', label: 'Bantuan & Komunikasi', icon: HelpCircle },
      { id: 'profile', label: 'Pengaturan', icon: Settings },
    ];

    return (
      <div key="biz-tab-reports-desktop" className="gratoz-page-enter flex items-start gap-6">
        {/* Left Business Sidebar */}
        <aside className="w-[248px] shrink-0 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4 space-y-4 sticky top-20">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="relative shrink-0">
              <div className="w-[54px] h-[54px] rounded-full bg-slate-100 ring-2 ring-slate-200 overflow-hidden">
                <img
                  src={partner?.logo_url || partner?.cover_url || '/images/ayam-geprek.jpg'}
                  alt={partner?.name || 'GRATOZ Business'}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="w-4 h-4 rounded-full bg-[#0B7A4B] border-2 border-white flex items-center justify-center absolute -bottom-0.5 -right-0.5">
                <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
              </span>
            </div>
            <div className="min-w-0 space-y-1">
              <p className="font-extrabold text-[15px] text-slate-900 truncate leading-tight">
                {partner?.name || 'GRATOZ Business'}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#053C26] text-[10px] font-extrabold">
                <CheckCircle2 className="w-3 h-3 fill-[#0A6A42] text-white" />
                Mitra Terverifikasi
              </span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Menu Business">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigateTab?.(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-full text-[13.5px] font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                    item.active
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-emerald-50/70'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[19px] h-[19px] shrink-0 ${
                        item.active ? 'text-white' : 'text-[#0A6A42]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.hasChevron && (
                    <ChevronRight className="w-4 h-4 text-[#0A6A42] shrink-0" />
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Main Column */}
        <div className="flex-1 min-w-0 space-y-3.5 pb-4">
          {/* Top Offer Summary Banner with Soft Emerald Right Swoosh */}
          <section className="relative overflow-hidden bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-3.5 flex items-center justify-between gap-4">
            <svg
              viewBox="0 0 900 130"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M460 130C620 96 740 52 900 0V130H460Z"
                fill="#22C55E"
                fillOpacity="0.16"
              />
              <path
                d="M610 130C735 90 820 42 900 10V130H610Z"
                fill="#16A34A"
                fillOpacity="0.22"
              />
            </svg>

            <div className="relative z-10 flex items-center gap-4 min-w-0 flex-1">
              {displayOffer && (
                <div className="w-[126px] h-[84px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0 shadow-2xs">
                  <img
                    src={displayOffer.image_url || getOfferFallbackSvg(displayOffer.category?.slug, displayOffer.title)}
                    alt={displayOffer.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-[21px] font-black text-slate-900 truncate leading-tight">
                  {selectedOffer ? selectedOffer.title : 'Semua Penawaran'}
                </h2>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 text-[13px] font-extrabold uppercase ${
                      isFun ? 'text-violet-700' : 'text-[#0A6A42]'
                    }`}
                  >
                    {isFun ? (
                      <FunTicketsGlyph className="w-4 h-4" cutoutColor="#FFFFFF" />
                    ) : (
                      <FoodGlyph className="w-4 h-4" />
                    )}
                    {selectedOffer ? displayOffer?.category?.name || 'FOOD' : `${offers.length} Penawaran`}
                  </span>
                  {selectedOffer && (
                    <span className="px-3 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[11.5px] font-extrabold">
                      {selectedOffer.badge_text}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-[12.5px] font-semibold text-slate-700 flex-wrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#0A6A42] shrink-0" />
                    {selectedOffer
                      ? `${formatDateId(selectedOffer.starts_at)} – ${formatDateId(selectedOffer.ends_at)}`
                      : 'Gabungan semua program'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0A6A42] shrink-0" />
                    {branches.length} Cabang
                  </span>
                </div>
              </div>
            </div>

            <div className="relative z-10 shrink-0">
              <div className="relative">
                <select
                  aria-label="Ganti penawaran"
                  value={selectedOfferId ? String(selectedOfferId) : 'all'}
                  onChange={(e) =>
                    onChangeSelectedOffer(e.target.value === 'all' ? null : Number(e.target.value))
                  }
                  className="appearance-none pl-5 pr-9 py-2.5 rounded-full bg-white hover:bg-emerald-50 text-[#054A2E] text-[13px] font-extrabold border border-emerald-200 cursor-pointer shadow-2xs focus:outline-none max-w-[200px] truncate"
                >
                  <option value="all">Ganti Penawaran</option>
                  {offers.map((o) => (
                    <option key={o.id} value={String(o.id)}>
                      {o.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#054A2E] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </section>

          {/* 4-Tab Pill Bar */}
          <div className="bg-white rounded-full border border-slate-200/80 shadow-2xs p-1 grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setSubTab('summary')}
              className={`gratoz-press py-2.5 px-3 rounded-full text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                subTab === 'summary'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-800 hover:bg-emerald-50/70'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Ringkasan</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('branch')}
              className={`gratoz-press py-2.5 px-3 rounded-full text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                subTab === 'branch'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-800 hover:bg-emerald-50/70'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Per Cabang</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('daily')}
              className={`gratoz-press py-2.5 px-3 rounded-full text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                subTab === 'daily'
                  ? 'bg-[#0B6B43] text-white shadow-sm'
                  : 'text-slate-800 hover:bg-emerald-50/70'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Per Hari</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="gratoz-press py-2.5 px-3 rounded-full text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 text-[#054A2E] hover:bg-emerald-50 cursor-pointer transition"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Laporan</span>
            </button>
          </div>

          {/* 2-Column Filter Bar */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as 'all' | '7d' | '30d')}
                className="w-full appearance-none pl-10 pr-9 py-2.5 rounded-full bg-white border border-slate-300/80 text-[13px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
              >
                <option value="all">Periode: Semua Periode</option>
                <option value="7d">Periode: 7 Hari Terakhir</option>
                <option value="30d">Periode: 30 Hari Terakhir</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#0A6A42] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <Store className="w-4 h-4 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-full appearance-none pl-10 pr-9 py-2.5 rounded-full bg-white border border-slate-300/80 text-[13px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
              >
                <option value="all">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#0A6A42] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 4 Colored Horizontal KPI Cards */}
          <div className="grid grid-cols-4 gap-3.5">
            <div className="bg-[#EAF7EF] rounded-2xl border border-emerald-100 px-5 py-4 flex items-center justify-center gap-3.5 shadow-2xs">
              <Users className="w-8 h-8 text-[#0A6A42] stroke-[1.9] shrink-0" />
              <div className="text-left min-w-0">
                <p className="text-[24px] font-black text-[#044129] leading-none tabular-nums">
                  {totalClaims.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                  Total Klaim
                </p>
              </div>
            </div>

            <div className="bg-[#F2FBF5] rounded-2xl border border-emerald-100 px-5 py-4 flex items-center justify-center gap-3.5 shadow-2xs">
              <CheckCircle2 className="w-8 h-8 text-[#0B7A4B] stroke-[2] shrink-0" />
              <div className="text-left min-w-0">
                <p className="text-[24px] font-black text-[#044129] leading-none tabular-nums">
                  {redeemedCount.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                  Berhasil Digunakan
                </p>
              </div>
            </div>

            <div className="bg-[#FFF9E6] rounded-2xl border border-[#F3E2A2] px-5 py-4 flex items-center justify-center gap-3.5 shadow-2xs">
              <UserIcon className="w-8 h-8 text-[#D97706] stroke-[2] shrink-0" />
              <div className="text-left min-w-0">
                <p className="text-[24px] font-black text-slate-900 leading-none tabular-nums">
                  {uniqueMembers.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                  Member Unik
                </p>
              </div>
            </div>

            <div className="bg-[#EFF6FF] rounded-2xl border border-sky-200/75 px-5 py-4 flex items-center justify-center gap-3.5 shadow-2xs">
              <RefreshCw className="w-8 h-8 text-[#0369A1] stroke-[2] shrink-0" />
              <div className="text-left min-w-0">
                <p className="text-[24px] font-black text-slate-900 leading-none tabular-nums">
                  {usageRate.toFixed(1).replace('.', ',')}%
                </p>
                <p className="text-[12px] font-semibold text-slate-700 mt-1 truncate">
                  Tingkat Pemakaian
                </p>
              </div>
            </div>
          </div>

          {subTab === 'summary' && (
            <>
              {/* Row A: Tren Penggunaan (8 cols) + Penggunaan per Cabang (4 cols) */}
              <div className="grid grid-cols-12 gap-4 items-stretch">
                <div className="col-span-8 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15.5px] font-extrabold text-slate-900 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-[#0A6A42]" />
                      <span>Tren Penggunaan Voucher</span>
                    </h3>
                    {peakDay && (
                      <span className="px-3.5 py-1 rounded-full bg-[#16A34A] text-white text-[11.5px] font-extrabold shadow-xs">
                        {peakDay.count} klaim
                      </span>
                    )}
                  </div>
                  {renderTrendChart(true)}
                </div>

                <div className="col-span-4 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4">
                  <h3 className="text-[15.5px] font-extrabold text-slate-900 flex items-center gap-2">
                    <Store className="w-5 h-5 text-[#0A6A42]" />
                    <span>Penggunaan per Cabang</span>
                  </h3>
                  {branchStats.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">Belum ada data cabang.</p>
                  ) : (
                    <div className="space-y-4">
                      {branchStats.slice(0, 4).map((bs) => (
                        <button
                          key={bs.name}
                          type="button"
                          onClick={() => setSubTab('branch')}
                          className="w-full text-left space-y-1.5 group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[13px] font-extrabold text-slate-900 truncate group-hover:text-[#0B7A4B]">
                                {bs.name}
                              </p>
                              <p className="text-[11.5px] font-semibold text-slate-600">
                                {bs.count} klaim ({bs.pct}%)
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#0A6A42] shrink-0" />
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#045A38] to-[#16A34A]"
                              style={{ width: `${Math.max(4, bs.pct)}%` }}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Row B: Segmen Member Donut (4 cols) + Insight & Rekomendasi (8 cols) */}
              <div className="grid grid-cols-12 gap-4 items-stretch">
                <div className="col-span-4 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] p-5 space-y-3">
                  <h3 className="text-[15.5px] font-extrabold text-slate-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#0A6A42]" />
                    <span>Segmen Member</span>
                  </h3>
                  <div className="flex items-center gap-5">
                    <div className="relative w-[108px] h-[108px] shrink-0">
                      <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                        <circle cx="40" cy="40" r="30" fill="none" stroke="#E2E8F0" strokeWidth="11" />
                        <circle
                          cx="40"
                          cy="40"
                          r="30"
                          fill="none"
                          stroke="#0B7A4B"
                          strokeWidth="11"
                          strokeDasharray={`${newArc} ${circumference}`}
                        />
                        <circle
                          cx="40"
                          cy="40"
                          r="30"
                          fill="none"
                          stroke="#84CC16"
                          strokeWidth="11"
                          strokeDasharray={`${retArc} ${circumference}`}
                          strokeDashoffset={-newArc}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
                        <span className="text-[20px] font-black text-slate-900 tabular-nums">
                          {uniqueMembers}
                        </span>
                        <span className="text-[9.5px] font-semibold text-slate-500 text-center leading-tight">
                          Member<br />Unik
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-[13px] flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-700 font-semibold">
                          <span className="w-3 h-3 rounded-full bg-[#0B7A4B]" />
                          <span>Baru</span>
                        </span>
                        <span className="font-extrabold text-slate-900">{newPct}%</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-700 font-semibold">
                          <span className="w-3 h-3 rounded-full bg-[#84CC16]" />
                          <span>Lama</span>
                        </span>
                        <span className="font-extrabold text-slate-900">{retPct}%</span>
                      </div>
                      <p className="text-[11px] text-slate-500 pt-1">
                        {newCustomerCount} baru • {returningCustomerCount} lama
                      </p>
                    </div>
                  </div>
                </div>

                <div className="col-span-8 rounded-[22px] bg-[#EAF7EF] border border-emerald-200/80 p-5 flex items-center justify-between gap-6">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <h3 className="text-[15.5px] font-extrabold text-slate-900 flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-[#0A6A42]" />
                      <span>Insight &amp; Rekomendasi</span>
                    </h3>
                    <ul className="space-y-2 text-[13px] text-slate-800 leading-snug">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 fill-[#16A34A] text-white shrink-0 mt-0.5" />
                        <span>
                          Tingkat penggunaan voucher: <strong>{usageRate.toFixed(1).replace('.', ',')}%</strong> ({redeemedCount} dari {totalClaims} klaim).
                        </span>
                      </li>
                      {branchStats[0] && (
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 fill-[#16A34A] text-white shrink-0 mt-0.5" />
                          <span>
                            Cabang <strong>{branchStats[0].name}</strong> memberikan kontribusi terbesar ({branchStats[0].pct}%).
                          </span>
                        </li>
                      )}
                      {peakHourLabel && (
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 fill-[#16A34A] text-white shrink-0 mt-0.5" />
                          <span>
                            Waktu klaim teramai: pukul <strong>{peakHourLabel}</strong>.
                          </span>
                        </li>
                      )}
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 fill-[#16A34A] text-white shrink-0 mt-0.5" />
                        <span>
                          Rekomendasi: pertahankan kuota harian dan pertimbangkan penambahan kuota pada akhir pekan bila okupansi tinggi.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <svg width="96" height="84" viewBox="0 0 100 88" fill="none" className="shrink-0 mr-2" aria-hidden="true">
                    <rect x="8" y="56" width="19" height="24" rx="4" fill="#86EFAC" />
                    <rect x="38" y="42" width="19" height="38" rx="4" fill="#4ADE80" />
                    <rect x="68" y="26" width="19" height="54" rx="4" fill="#16A34A" />
                    <path
                      d="M12 46L44 26L78 8M78 8H63M78 8V23"
                      stroke="#055A38"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </>
          )}

          {subTab === 'branch' && (
            <div className="bg-white rounded-[22px] border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
              {branchStats.length === 0 ? (
                <p className="p-10 text-center text-xs text-slate-400">
                  Belum ada data penggunaan per cabang.
                </p>
              ) : (
                branchStats.map((bs) => (
                  <div key={bs.name} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex items-center gap-3 flex-1">
                      <MapPin className="w-5 h-5 text-[#0A6A42] shrink-0" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[14px] font-extrabold text-slate-900 truncate">{bs.name}</p>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden max-w-md">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#045A38] to-[#16A34A]"
                            style={{ width: `${Math.max(4, bs.pct)}%` }}
                          />
                        </div>
                        <p className="text-[12px] text-slate-500">
                          {bs.used} berhasil digunakan dari {bs.count} klaim
                        </p>
                      </div>
                    </div>
                    <span className="text-[15px] font-black text-[#044129] shrink-0">
                      {bs.pct}%
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'daily' && (
            <div className="bg-white rounded-[22px] border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
              {dailyTrend.length === 0 ? (
                <p className="p-10 text-center text-xs text-slate-400">
                  Belum ada data klaim harian.
                </p>
              ) : (
                [...dailyTrend].reverse().map((row) => (
                  <div
                    key={row.label}
                    className="px-6 py-3.5 flex items-center justify-between text-[13.5px]"
                  >
                    <span className="font-bold text-slate-900">{row.label}</span>
                    <span className="px-3.5 py-1 rounded-full bg-[#EEF8F2] text-[#054A2E] font-extrabold">
                      {row.count} klaim
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Bottom 3 Pill Action Buttons */}
          <div className="grid grid-cols-3 gap-4 pt-0.5">
            <button
              type="button"
              onClick={handleShare}
              className="gratoz-press py-3 px-5 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <Share2 className="w-4 h-4" />
              <span>Bagikan Laporan</span>
            </button>
            <button
              type="button"
              onClick={() =>
                showToast('Penjadwalan pengiriman laporan otomatis via email segera hadir.', 'info')
              }
              className="gratoz-press py-3 px-5 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-slate-300 text-slate-900 text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
            >
              <Calendar className="w-4 h-4" />
              <span>Jadwalkan Laporan</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="gratoz-press py-3 px-5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14px] font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Laporan (CSV)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div key="biz-tab-reports" className="gratoz-page-enter space-y-3">
      {/* Top Offer Card with Switcher Dropdown */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 flex items-center gap-2.5">
        {displayOffer && (
          <div className="w-[68px] h-[56px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
            <img
              src={displayOffer.image_url || getOfferFallbackSvg(displayOffer.category?.slug, displayOffer.title)}
              alt={displayOffer.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="flex-1 min-w-0 space-y-0.5">
          <h2 className="font-extrabold text-[13px] text-slate-900 truncate">
            {selectedOffer ? selectedOffer.title : 'Semua Penawaran'}
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-0.5 text-[9.5px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
              {isFun ? <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" /> : <FoodGlyph className="w-3 h-3" />}
              {selectedOffer ? (displayOffer?.category?.name || 'FOOD') : `${offers.length} Penawaran`}
            </span>
            {selectedOffer && (
              <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[8.5px] font-extrabold">
                {selectedOffer.badge_text}
              </span>
            )}
          </div>
          <p className="text-[9.5px] text-slate-500 flex items-center gap-1.5 truncate">
            <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
            <span>{selectedOffer ? `${formatDateId(selectedOffer.starts_at)} – ${formatDateId(selectedOffer.ends_at)}` : 'Gabungan semua program'}</span>
          </p>
        </div>
        <select
          aria-label="Ganti penawaran"
          value={selectedOfferId ? String(selectedOfferId) : 'all'}
          onChange={(e) => onChangeSelectedOffer(e.target.value === 'all' ? null : Number(e.target.value))}
          className="px-2.5 py-1.5 rounded-full bg-[#EEF8F2] text-[#044B2F] text-[10px] font-extrabold border border-emerald-200 cursor-pointer shrink-0 max-w-[125px] focus:outline-none"
        >
          <option value="all">Semua Penawaran</option>
          {offers.map((o) => (
            <option key={o.id} value={String(o.id)}>{o.title}</option>
          ))}
        </select>
      </div>

      {/* 4-Tab Pill Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSubTab('summary')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'summary' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Ringkasan
        </button>
        <button
          type="button"
          onClick={() => setSubTab('branch')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'branch' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          Per Cabang
        </button>
        <button
          type="button"
          onClick={() => setSubTab('daily')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'daily' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Per Hari
        </button>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 text-[#044B2F] hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh Laporan
        </button>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <Calendar className="w-3.5 h-3.5 text-[#044B2F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as 'all' | '7d' | '30d')}
            className="w-full pl-8 pr-6 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
          >
            <option value="all">Semua Periode</option>
            <option value="7d">7 Hari Terakhir</option>
            <option value="30d">30 Hari Terakhir</option>
          </select>
        </div>
        <div className="relative">
          <Store className="w-3.5 h-3.5 text-[#044B2F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="w-full pl-8 pr-6 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
          >
            <option value="all">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Colored KPI Cards */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-[#F2FBF6] rounded-2xl border border-emerald-100 p-2.5 text-center space-y-0.5">
          <Users className="w-4 h-4 text-[#044B2F] mx-auto" />
          <p className="text-[16px] sm:text-xl font-extrabold text-[#044B2F] leading-tight">
            {totalClaims.toLocaleString('id-ID')}
          </p>
          <p className="text-[8.5px] font-semibold text-slate-600">Total Klaim</p>
        </div>
        <div className="bg-[#EEF8F2] rounded-2xl border border-emerald-100 p-2.5 text-center space-y-0.5">
          <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] mx-auto" />
          <p className="text-[16px] sm:text-xl font-extrabold text-[#044B2F] leading-tight">
            {redeemedCount.toLocaleString('id-ID')}
          </p>
          <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Berhasil Digunakan</p>
        </div>
        <div className="bg-[#FFF9E8] rounded-2xl border border-[#F5E3AC]/80 p-2.5 text-center space-y-0.5">
          <UserIcon className="w-4 h-4 text-[#D97706] mx-auto" />
          <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-tight">
            {uniqueMembers.toLocaleString('id-ID')}
          </p>
          <p className="text-[8.5px] font-semibold text-slate-600">Member Unik</p>
        </div>
        <div className="bg-[#F0F7FF] rounded-2xl border border-sky-200/70 p-2.5 text-center space-y-0.5">
          <Clock className="w-4 h-4 text-sky-700 mx-auto" />
          <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-tight">
            {usageRate.toFixed(1).replace('.', ',')}%
          </p>
          <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Tingkat Pemakaian</p>
        </div>
      </div>

      {/* Sub-tab Specific Views */}
      {subTab === 'summary' && (
        <>
          {/* Trend Chart Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#0B7A4B]" />
                Tren Penggunaan Voucher
              </h3>
              {peakDay && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#0B7A4B] text-white text-[9.5px] font-extrabold shadow-xs">
                  Puncak: {peakDay.count} klaim
                </span>
              )}
            </div>
            {renderTrendChart()}
          </div>

          {/* Split Row: Penggunaan per Cabang + Segmen Member */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
              <h3 className="text-[12.5px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#044B2F]" />
                Penggunaan per Cabang
              </h3>
              {branchStats.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">Belum ada data cabang.</p>
              ) : (
                <div className="space-y-2.5">
                  {branchStats.map((bs) => (
                    <div key={bs.name} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span className="font-bold text-slate-900 truncate">{bs.name}</span>
                        <span className="text-slate-600 font-semibold shrink-0">{bs.count} ({bs.pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#045A38] to-[#16A34A]"
                          style={{ width: `${Math.max(4, bs.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
              <h3 className="text-[12.5px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#044B2F]" />
                Segmen Member
              </h3>
              <div className="flex items-center gap-3">
                <div className="relative w-[84px] h-[84px] shrink-0">
                  <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                    <circle cx="40" cy="40" r="30" fill="none" stroke="#E2E8F0" strokeWidth="10" />
                    <circle
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke="#0B7A4B"
                      strokeWidth="10"
                      strokeDasharray={`${newArc} ${circumference}`}
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke="#84CC16"
                      strokeWidth="10"
                      strokeDasharray={`${retArc} ${circumference}`}
                      strokeDashoffset={-newArc}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
                    <span className="text-sm font-extrabold text-slate-900">{uniqueMembers}</span>
                    <span className="text-[7.5px] font-semibold text-slate-500">Unik</span>
                  </div>
                </div>
                <div className="space-y-1.5 text-[11px] flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0B7A4B]" />
                      Baru ({newCustomerCount})
                    </span>
                    <span className="font-extrabold text-slate-900">{newPct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#84CC16]" />
                      Lama ({returningCustomerCount})
                    </span>
                    <span className="font-extrabold text-slate-900">{retPct}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Insight & Rekomendasi */}
          <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-200/80 p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <h3 className="text-[12.5px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-[#0B7A4B]" />
                Insight &amp; Rekomendasi
              </h3>
              <ul className="space-y-1 text-[10.5px] text-slate-700 leading-snug">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>
                    Tingkat penggunaan voucher: <strong>{usageRate.toFixed(1)}%</strong> ({redeemedCount} dari {totalClaims} klaim).
                  </span>
                </li>
                {branchStats[0] && (
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <span>
                      Kontribusi terbesar: <strong>{branchStats[0].name}</strong> ({branchStats[0].pct}%).
                    </span>
                  </li>
                )}
                {peakHourLabel && (
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <span>Waktu klaim teramai: pukul <strong>{peakHourLabel}</strong>.</span>
                  </li>
                )}
              </ul>
            </div>

            <svg width="56" height="50" viewBox="0 0 60 52" fill="none" className="shrink-0" aria-hidden="true">
              <rect x="6" y="34" width="11" height="14" rx="2" fill="#86EFAC" />
              <rect x="23" y="26" width="11" height="22" rx="2" fill="#4ADE80" />
              <rect x="40" y="18" width="11" height="30" rx="2" fill="#16A34A" />
              <path d="M8 28L28 16L48 6M48 6H39M48 6V15" stroke="#045A38" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </>
      )}

      {subTab === 'branch' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {branchStats.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Belum ada data penggunaan per cabang.</p>
          ) : (
            branchStats.map((bs) => (
              <div key={bs.name} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{bs.name}</p>
                    <p className="text-[10.5px] text-slate-500">{bs.used} berhasil digunakan dari {bs.count} klaim</p>
                  </div>
                </div>
                <span className="font-extrabold text-[#044B2F] shrink-0 inline-flex items-center gap-1">
                  {bs.pct}%
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'daily' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {dailyTrend.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Belum ada data klaim harian.</p>
          ) : (
            [...dailyTrend].reverse().map((row) => (
              <div key={row.label} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{row.label}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EEF8F2] text-[#044B2F] font-extrabold">
                  {row.count} klaim
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Triple Bottom Action Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleShare}
          className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Bagikan</span>
        </button>
        <button
          type="button"
          onClick={() => showToast('Penjadwalan pengiriman laporan otomatis via email segera hadir.', 'info')}
          className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Jadwalkan</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="gratoz-press flex-1 py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh (CSV)</span>
        </button>
      </div>
    </div>
  );
}
