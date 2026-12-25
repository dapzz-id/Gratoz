import { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Lightbulb,
  MapPin,
  Share2,
  Store,
  TrendingUp,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import type { Offer, PartnerBranch, PartnerClaim } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type ReportTab = 'summary' | 'branch' | 'daily';

interface ReportsAnalyticsSectionProps {
  offers: Offer[];
  selectedOfferId: number | null;
  onChangeSelectedOffer: (id: number | null) => void;
  claims: PartnerClaim[];
  branches: PartnerBranch[];
}

export function ReportsAnalyticsSection({
  offers,
  selectedOfferId,
  onChangeSelectedOffer,
  claims,
  branches,
}: ReportsAnalyticsSectionProps) {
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

  const renderTrendChart = () => {
    const pts = dailyTrend.length === 1 ? [{ label: 'Awal', count: 0, ts: 0 }, dailyTrend[0]] : dailyTrend;
    if (pts.length === 0) {
      return (
        <div className="h-[130px] flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          Belum ada data tren penggunaan voucher.
        </div>
      );
    }
    const maxVal = Math.max(4, ...pts.map((p) => p.count));
    const yTop = Math.ceil(maxVal / 2) * 2;
    const W = 340;
    const H = 132;
    const padL = 26;
    const padR = 14;
    const padT = 18;
    const padB = 22;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const coords = pts.map((p, idx) => ({
      ...p,
      x: padL + (idx / Math.max(1, pts.length - 1)) * innerW,
      y: padT + innerH - (p.count / yTop) * innerH,
    }));
    const lineD = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[142px] overflow-visible">
        <defs>
          <linearGradient id="reportAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22C55E" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#22C55E" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((frac) => {
          const y = padT + innerH - frac * innerH;
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="#64748B" fontSize="8.5" fontWeight="600">
                {Math.round(frac * yTop)}
              </text>
            </g>
          );
        })}
        <path d={areaD} fill="url(#reportAreaFill)" />
        <path d={lineD} fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((pt, i) => (
          <g key={`${pt.label}-${i}`}>
            <circle cx={pt.x} cy={pt.y} r="3.6" fill="#FFFFFF" stroke="#16A34A" strokeWidth="2.1" />
            {(i === 0 || i === coords.length - 1 || coords.length <= 5 || i === Math.floor(coords.length / 2)) && (
              <text x={pt.x} y={H - 4} textAnchor={i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle'} fill="#64748B" fontSize="8" fontWeight="600">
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
