import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Filter,
  Flag,
  Hourglass,
  RotateCw,
  Search,
  ShieldCheck,
  Store,
  Tag,
  Ticket,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AdminOverviewResponse } from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';
import {
  AdminHeroRibbonBg,
  AdminQrTicketOutlineSvg,
  AdminStorefrontQrSvg,
} from './AdminHeroArtwork';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';
import { AdminPagination, paginateItems } from './AdminPagination';
import { downloadCsv, getCategoryThumb } from '../marketing/MarketingTypes';

export interface AdminMonitorVoucherRow {
  id: number;
  voucher_code: string;
  status: string;
  customer_segment: string;
  is_flagged: boolean;
  flag_reason: string | null;
  voluntary_upsell_amount?: number;
  claimed_at: string;
  verified_at?: string | null;
  offer?: {
    id: number;
    title: string;
    benefit_label: string;
    image_url?: string | null;
    category?: { id: number; slug: string; name: string } | null;
  };
  partner?: { id: number; name: string };
  branch?: { id: number; name: string };
  user?: { id: number; name: string; member_number?: string | null };
}

type RangeKey = 'today' | '7d' | '30d' | 'custom';
type StatusFilterKey = 'all' | 'used' | 'review' | 'flagged' | 'unused';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function shortDateLabel(d: Date): string {
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

function getDesktopVisiblePages(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function AdminVoucherMonitoringView({
  vouchers,
  overview,
  onFlagVoucher,
  onOpenProgramTab,
}: {
  vouchers: AdminMonitorVoucherRow[];
  overview: AdminOverviewResponse | null;
  onFlagVoucher: (voucher: AdminMonitorVoucherRow, isFlagged: boolean, reason: string | null) => Promise<void>;
  onOpenProgramTab: () => void;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const listTopRef = useRef<HTMLDivElement>(null);

  const [range, setRange] = useState<RangeKey>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [selectedVoucher, setSelectedVoucher] = useState<AdminMonitorVoucherRow | null>(null);
  const [flagNote, setFlagNote] = useState('');
  const [submittingFlag, setSubmittingFlag] = useState(false);
  const [modalView, setModalView] = useState<'rules' | 'stats' | null>(null);

  // Filter vouchers by selected period first
  const periodVouchers = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return vouchers.filter((v) => {
      const ts = new Date(v.claimed_at).getTime();
      if (Number.isNaN(ts)) return true;
      if (range === 'today') return ts >= startOfToday;
      if (range === '7d') return ts >= startOfToday - 6 * 86400000;
      if (range === '30d') return ts >= startOfToday - 29 * 86400000;
      if (range === 'custom') {
        if (customFrom && ts < new Date(customFrom).getTime()) return false;
        if (customTo && ts > new Date(customTo).getTime() + 86399999) return false;
      }
      return true;
    });
  }, [vouchers, range, customFrom, customTo]);

  const kpis = useMemo(() => {
    let used = 0;
    let unused = 0;
    let flagged = 0;
    let review = 0;
    periodVouchers.forEach((v) => {
      if (v.is_flagged) flagged++;
      if (v.status === 'used') used++;
      if (v.status === 'active' || v.status === 'pending') unused++;
      if (v.status === 'pending' || v.status === 'no_show') review++;
    });
    return { total: periodVouchers.length, used, unused, flagged, review };
  }, [periodVouchers]);

  // Search + status filter on top of periodVouchers
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodVouchers.filter((v) => {
      if (statusFilter === 'used' && v.status !== 'used') return false;
      if (statusFilter === 'flagged' && !v.is_flagged) return false;
      if (statusFilter === 'unused' && v.status !== 'active' && v.status !== 'pending') return false;
      if (statusFilter === 'review' && v.status !== 'pending' && v.status !== 'no_show') return false;
      if (!q) return true;
      return (
        v.voucher_code.toLowerCase().includes(q) ||
        (v.user?.name || '').toLowerCase().includes(q) ||
        (v.partner?.name || '').toLowerCase().includes(q) ||
        (v.offer?.title || '').toLowerCase().includes(q)
      );
    });
  }, [periodVouchers, statusFilter, search]);

  // Area Line Chart points (last 7 days or from period)
  const lineSeries = useMemo(() => {
    const apiTrend = overview?.daily_voucher_trend || [];
    if (range === '30d' && apiTrend.length > 0) {
      return apiTrend.slice(-7).map((d) => ({ label: d.label, val: d.used }));
    }
    const dayCount = range === 'today' ? 1 : range === '7d' ? 7 : 7;
    const buckets: { key: string; label: string; val: number }[] = [];
    const now = new Date();
    for (let i = dayCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      buckets.push({ key, label: shortDateLabel(d), val: 0 });
    }
    periodVouchers.forEach((v) => {
      const refDate = v.status === 'used' ? (v.verified_at || v.claimed_at) : v.claimed_at;
      const d = new Date(refDate);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const match = buckets.find((b) => b.key === key);
      if (match && v.status === 'used') match.val++;
    });
    return buckets.map((b) => ({ label: b.label, val: b.val }));
  }, [overview, periodVouchers, range]);

  const maxLineVal = Math.max(4, ...lineSeries.map((p) => p.val));
  const peakPoint = lineSeries.reduce(
    (best, cur) => (cur.val >= best.val ? cur : best),
    lineSeries[0] || { label: '-', val: 0 }
  );

  // Donut Chart breakdown by category
  const categoryBreakdown = useMemo(() => {
    const counts = { food: 0, fun: 0, care: 0, other: 0 };
    const source = periodVouchers.filter((v) => v.status === 'used');
    const base = source.length > 0 ? source : periodVouchers;
    base.forEach((v) => {
      const slug = v.offer?.category?.slug || '';
      if (slug === 'food') counts.food++;
      else if (slug === 'fun') counts.fun++;
      else if (slug === 'care') counts.care++;
      else counts.other++;
    });
    const total = Math.max(1, counts.food + counts.fun + counts.care + counts.other);
    const items = [
      { key: 'food', label: 'FOOD', count: counts.food, color: '#0B7A4B' },
      { key: 'fun', label: 'FUN', count: counts.fun, color: '#7C3AED' },
      { key: 'care', label: 'CARE', count: counts.care, color: '#94A3B8' },
      { key: 'other', label: 'Lainnya', count: counts.other, color: '#CBD5E1' },
    ];
    return {
      total: source.length > 0 ? source.length : periodVouchers.length,
      items: items.map((it) => ({ ...it, pct: Math.round((it.count / total) * 100) })),
    };
  }, [periodVouchers]);

  const pageSize = 5;
  const paged = paginateItems(filtered, page, pageSize);

  const openVoucherModal = (v: AdminMonitorVoucherRow) => {
    setSelectedVoucher(v);
    setFlagNote(v.flag_reason || '');
  };

  const handleToggleFlag = async () => {
    if (!selectedVoucher) return;
    setSubmittingFlag(true);
    try {
      const nextFlag = !selectedVoucher.is_flagged;
      await onFlagVoucher(
        selectedVoucher,
        nextFlag,
        nextFlag ? flagNote.trim() || 'Tinjauan kewajaran klaim / potensi penyalahgunaan.' : null
      );
      setSelectedVoucher(null);
    } finally {
      setSubmittingFlag(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'monitoring-voucher-gratoz.csv',
      ['Kode Voucher', 'Status', 'Ditandai Audit', 'Member', 'Mitra', 'Cabang', 'Penawaran', 'Waktu Klaim', 'Upsell'],
      filtered.map((v) => [
        v.voucher_code,
        v.status,
        v.is_flagged ? 'Ya' : 'Tidak',
        v.user?.name || '-',
        v.partner?.name || '-',
        v.branch?.name || '-',
        v.offer?.title || '-',
        v.claimed_at,
        v.voluntary_upsell_amount ?? 0,
      ])
    );
    showToast('Laporan transaksi voucher berhasil diunduh (CSV).', 'success');
  };

  const renderStatusPill = (v: AdminMonitorVoucherRow) => {
    if (v.is_flagged) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1F3] border border-[#FCD9DF] text-rose-700 text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
          Mencurigakan
        </span>
      );
    }
    if (v.status === 'used') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEFBF3] border border-[#C6EDD6] text-[#0B7A4B] text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
          Berhasil
        </span>
      );
    }
    if (v.status === 'pending' || v.status === 'no_show') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FCE9BA] text-[#B45309] text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <Clock className="w-2.5 h-2.5 shrink-0" />
          Perlu Tinjauan
        </span>
      );
    }
    if (v.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF6FF] border border-[#D7E9FF] text-sky-700 text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap">
          <Ticket className="w-2.5 h-2.5 shrink-0" />
          Aktif
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[8.5px] sm:text-[10px] font-extrabold whitespace-nowrap uppercase">
        {v.status}
      </span>
    );
  };

  // Build SVG polyline path for Tren Penggunaan Voucher
  const svgW = 240;
  const svgH = 92;
  const padL = 26;
  const padR = 10;
  const padT = 14;
  const padB = 18;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const stepX = lineSeries.length > 1 ? plotW / (lineSeries.length - 1) : 0;
  const points = lineSeries.map((pt, i) => {
    const x = lineSeries.length === 1 ? padL + plotW / 2 : padL + i * stepX;
    const y = padT + plotH - (pt.val / maxLineVal) * plotH;
    return { ...pt, x, y };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${points[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  // Donut circumference math
  const donutR = 32;
  const donutCirc = 2 * Math.PI * donutR;

  const renderDesktopStatusPill = (v: AdminMonitorVoucherRow) => {
    if (v.is_flagged) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[12px] font-extrabold whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
          Mencurigakan
        </span>
      );
    }
    if (v.status === 'used') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7ED] text-[#065F3B] text-[12px] font-extrabold whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
          Berhasil
        </span>
      );
    }
    if (v.status === 'pending' || v.status === 'no_show') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[12px] font-extrabold whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          Perlu Tinjauan
        </span>
      );
    }
    if (v.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE] text-[#075985] text-[12px] font-extrabold whitespace-nowrap">
          <Ticket className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
          Aktif
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[12px] font-extrabold whitespace-nowrap uppercase">
        {v.status}
      </span>
    );
  };

  return (
    <div
      className={
        isMobileView
          ? 'rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'
          : 'space-y-3.5'
      }
    >
      {!isMobileView ? (
        <>
          {/* Desktop Full-Rounded Emerald Ribbon Hero */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[108px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />
            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminQrTicketOutlineSvg className="w-[62px] h-[62px] shrink-0" />
              <span className="h-[56px] w-px bg-white/38 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[30px] font-black leading-[1.08] tracking-tight">
                  Monitoring Klaim &amp; Penggunaan Voucher
                </h2>
                <p className="text-[14px] text-emerald-50/95 font-medium leading-snug">
                  Pantau aktivitas klaim, penggunaan, validasi QR di mitra, deteksi potensi penyalahgunaan, dan kelola kendalanya.
                </p>
              </div>
            </div>
            <AdminStorefrontQrSvg className="relative z-10 w-[108px] h-[90px] -my-2 shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* Desktop Row 1: 5 Horizontal Pastel KPI Cards */}
          <div className="grid grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() => { setStatusFilter('all'); setPage(1); }}
              className={`gratoz-press rounded-[18px] bg-[#EEFBF3] border px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer transition ${
                statusFilter === 'all'
                  ? 'border-[#0B7A4B]/55 ring-2 ring-[#0B7A4B]/20'
                  : 'border-[#D4F3E0] hover:border-[#0B7A4B]/40'
              }`}
            >
              <Ticket className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {kpis.total.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Voucher Diterbitkan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('used'); setPage(1); }}
              className={`gratoz-press rounded-[18px] bg-[#EEF6FF] border px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer transition ${
                statusFilter === 'used'
                  ? 'border-sky-500/60 ring-2 ring-sky-400/25'
                  : 'border-[#D7E9FF] hover:border-sky-400/50'
              }`}
            >
              <CheckCircle2 className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {kpis.used.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Voucher Digunakan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('unused'); setPage(1); }}
              className={`gratoz-press rounded-[18px] bg-[#FFF9EB] border px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer transition ${
                statusFilter === 'unused'
                  ? 'border-amber-500/60 ring-2 ring-amber-400/25'
                  : 'border-[#FCE9BA] hover:border-amber-400/50'
              }`}
            >
              <Hourglass className="w-10 h-10 text-amber-500 shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {kpis.unused.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Belum Digunakan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('flagged'); setPage(1); }}
              className={`gratoz-press rounded-[18px] bg-[#FFF1F3] border px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer transition ${
                statusFilter === 'flagged'
                  ? 'border-rose-500/60 ring-2 ring-rose-400/25'
                  : 'border-[#FCD9DF] hover:border-rose-400/50'
              }`}
            >
              <AlertTriangle className="w-10 h-10 text-rose-600 shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {kpis.flagged.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Transaksi Mencurigakan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter('review'); setPage(1); }}
              className={`gratoz-press rounded-[18px] bg-[#F5F3FF] border px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer transition ${
                statusFilter === 'review'
                  ? 'border-violet-500/60 ring-2 ring-violet-400/25'
                  : 'border-[#DDD6FE] hover:border-violet-400/50'
              }`}
            >
              <RotateCw className="w-10 h-10 text-violet-600 shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {kpis.review.toLocaleString('id-ID')}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Perlu Tinjauan
                </p>
              </div>
            </button>
          </div>

          {/* Desktop Row 2: Period Pills + 2 Charts (Left) & 3 Stacked Action Cards (Right) */}
          <div className="grid grid-cols-[minmax(0,2.28fr)_minmax(0,1fr)] gap-3.5 items-stretch">
            <div className="space-y-3 min-w-0 flex flex-col">
              {/* 4 Period Pills */}
              <div className="grid grid-cols-[0.95fr_0.85fr_0.85fr_1.35fr] gap-2.5">
                {(
                  [
                    { key: 'today', label: 'Hari Ini', icon: Calendar, showChevron: false },
                    { key: '7d', label: '7 Hari', icon: null, showChevron: false },
                    { key: '30d', label: '30 Hari', icon: null, showChevron: false },
                    { key: 'custom', label: 'Periode Custom', icon: Calendar, showChevron: true },
                  ] as const
                ).map((r) => {
                  const active = range === r.key;
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => { setRange(r.key); setPage(1); }}
                      className={`gratoz-press rounded-full py-2 px-4 text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs ${
                        active
                          ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-xs'
                          : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                      }`}
                    >
                      {Icon && <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />}
                      <span className="truncate">{r.label}</span>
                      {r.showChevron && (
                        <ChevronDown className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                      )}
                    </button>
                  );
                })}
              </div>

              {range === 'custom' && (
                <div className="grid grid-cols-2 gap-2.5 bg-white rounded-2xl border border-slate-200/90 p-2.5 text-xs shadow-2xs">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => { setCustomFrom(e.target.value); setPage(1); }}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => { setCustomTo(e.target.value); setPage(1); }}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
              )}

              {/* 2 Charts Side-by-Side */}
              <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-3 flex-1">
                {/* Area Line Chart */}
                <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2 min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2 min-w-0">
                      <TrendingUp className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">Tren Penggunaan Voucher</span>
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#16A34A] text-white text-[11.5px] font-extrabold shrink-0 tabular-nums">
                      {(hoveredIdx !== null ? lineSeries[hoveredIdx]?.val ?? 0 : peakPoint.val).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
                    <defs>
                      <linearGradient id="admVoucherAreaGradDesk" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22C55E" stopOpacity="0.42" />
                        <stop offset="100%" stopColor="#22C55E" stopOpacity="0.03" />
                      </linearGradient>
                    </defs>
                    {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                      const y = padT + plotH - frac * plotH;
                      const val = Math.round(maxLineVal * frac);
                      return (
                        <g key={frac}>
                          <line
                            x1={padL}
                            x2={svgW - padR}
                            y1={y}
                            y2={y}
                            stroke="#E2E8F0"
                            strokeWidth="0.7"
                            strokeDasharray={frac === 0 ? '' : '2,2'}
                          />
                          <text
                            x={padL - 4}
                            y={y + 2.5}
                            textAnchor="end"
                            fill="#64748B"
                            fontSize="6.5"
                            fontWeight="600"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}
                    {areaPath && <path d={areaPath} fill="url(#admVoucherAreaGradDesk)" />}
                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#16A34A"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {points.map((pt, i) => (
                      <g
                        key={pt.label + i}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="cursor-pointer"
                      >
                        <circle cx={pt.x} cy={pt.y} r="6" fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={hoveredIdx === i ? 4 : 2.8}
                          fill="#FFFFFF"
                          stroke="#16A34A"
                          strokeWidth="1.8"
                        />
                        <text
                          x={pt.x}
                          y={svgH - 3}
                          textAnchor="middle"
                          fill="#475569"
                          fontSize="6.2"
                          fontWeight="600"
                        >
                          {pt.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </section>

                {/* Category Donut Chart */}
                <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-4 space-y-2 min-w-0 flex flex-col justify-between">
                  <h3 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                    <Utensils className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">Penggunaan per Kategori</span>
                  </h3>

                  <div className="flex items-center gap-4 flex-1">
                    <div className="relative shrink-0 w-[124px] h-[124px]">
                      <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                        <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                        {(() => {
                          const segs: React.ReactNode[] = [];
                          let offset = 0;
                          const sum = Math.max(1, categoryBreakdown.items.reduce((s, x) => s + x.count, 0));
                          categoryBreakdown.items.forEach((it) => {
                            if (it.count <= 0) return;
                            const len = (it.count / sum) * donutCirc;
                            segs.push(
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
                          });
                          return segs;
                        })()}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                        <span className="text-[20px] font-black text-slate-950 tabular-nums">
                          {categoryBreakdown.total.toLocaleString('id-ID')}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 mt-0.5">
                          Klaim
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2 text-[13px]">
                      {categoryBreakdown.items.map((it) => (
                        <div key={it.key} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-[4px] shrink-0"
                              style={{ backgroundColor: it.color }}
                            />
                            <span className="font-bold text-slate-800 truncate">{it.label}</span>
                          </span>
                          <span className="font-black text-slate-950 shrink-0 tabular-nums">{it.pct}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* Right Stack: 3 Action Cards */}
            <div className="flex flex-col gap-2.5 justify-between">
              <button
                type="button"
                onClick={onOpenProgramTab}
                className="gratoz-press flex-1 text-left bg-white hover:bg-emerald-50/50 rounded-[18px] border border-slate-200/85 shadow-2xs px-4 py-3 flex items-center gap-3.5 cursor-pointer transition"
              >
                <Ticket className="w-8 h-8 text-[#0B7A4B] shrink-0 stroke-[1.9]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] font-black text-slate-950 leading-tight">
                    Buat Voucher
                  </p>
                  <p className="text-[12px] text-slate-600 leading-snug mt-0.5">
                    Buat dan kelola voucher program mitra.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setModalView('rules')}
                className="gratoz-press flex-1 text-left bg-white hover:bg-emerald-50/50 rounded-[18px] border border-slate-200/85 shadow-2xs px-4 py-3 flex items-center gap-3.5 cursor-pointer transition"
              >
                <FileText className="w-8 h-8 text-[#0B7A4B] shrink-0 stroke-[1.9]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] font-black text-slate-950 leading-tight">
                    Aturan &amp; Kuota
                  </p>
                  <p className="text-[12px] text-slate-600 leading-snug mt-0.5">
                    Atur kuota, batas penggunaan, dan ketentuan voucher.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter('flagged');
                  setPage(1);
                  listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="gratoz-press flex-1 text-left bg-white hover:bg-emerald-50/50 rounded-[18px] border border-slate-200/85 shadow-2xs px-4 py-3 flex items-center gap-3.5 cursor-pointer transition"
              >
                <ShieldCheck className="w-8 h-8 text-[#0B7A4B] shrink-0 stroke-[1.9]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] font-black text-slate-950 leading-tight">
                    Deteksi &amp; Penanganan
                  </p>
                  <p className="text-[12px] text-slate-600 leading-snug mt-0.5">
                    Tinjau transaksi tidak wajar, blokir sementara, atau batalkan klaim.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              </button>
            </div>
          </div>

          {/* Desktop Row 3: Daftar Transaksi Klaim Voucher Header + Search + Total + Filter */}
          <div ref={listTopRef} className="space-y-2.5 scroll-mt-20 pt-0.5">
            <div className="flex items-center gap-4">
              <h3 className="text-[17px] font-black text-slate-950 flex items-center gap-2 shrink-0">
                <FileText className="w-5 h-5 text-[#0B7A4B]" />
                Daftar Transaksi Klaim Voucher
              </h3>

              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4.5 h-4.5 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Cari ID voucher, nama member, atau nama mitra..."
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200/95 text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
                />
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[12.5px] font-semibold text-slate-700 whitespace-nowrap">
                  Total: <strong className="text-slate-950">{filtered.length.toLocaleString('id-ID')}</strong> transaksi
                </span>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`px-4 py-1.5 rounded-full border text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition shadow-2xs ${
                    showFilters || statusFilter !== 'all'
                      ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                      : 'bg-white border-slate-200/95 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Filter className="w-4 h-4 text-[#0B7A4B]" />
                  <span>Filter</span>
                  <ChevronDown className="w-4 h-4 text-[#0B7A4B]" />
                </button>
              </div>
            </div>

            {showFilters && (
              <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-2.5 flex flex-wrap items-center gap-2 shadow-2xs">
                <span className="text-[11.5px] font-bold text-slate-500 mr-1">Status:</span>
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'used', label: 'Berhasil' },
                    { key: 'unused', label: 'Belum Digunakan' },
                    { key: 'review', label: 'Perlu Tinjauan' },
                    { key: 'flagged', label: 'Mencurigakan' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => { setStatusFilter(s.key); setPage(1); }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                      statusFilter === s.key ? 'bg-[#0B6B43] text-white' : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {paged.totalItems === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
                Tidak ada transaksi voucher pada periode/filter ini.
              </div>
            ) : (
              <div className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs divide-y divide-slate-100 overflow-hidden">
                {paged.slice.map((v) => {
                  const thumb = v.offer?.image_url || getCategoryThumb(v.offer?.category?.slug, v.offer?.title);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => openVoucherModal(v)}
                      className={`w-full text-left px-4 py-2.5 hover:bg-emerald-50/40 cursor-pointer transition flex items-center gap-3.5 ${
                        v.is_flagged ? 'bg-rose-50/35' : ''
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={v.offer?.title || v.voucher_code}
                        className="w-[108px] h-[44px] rounded-[11px] object-cover border border-slate-200/80 shrink-0"
                      />

                      <span className="w-[148px] shrink-0 font-mono text-[13.5px] font-black text-slate-950 truncate">
                        {v.voucher_code}
                      </span>

                      <div className="flex-1 min-w-0 space-y-0.5 text-[12.5px]">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5 truncate">
                          <User className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">{v.user?.name || 'Member'}</span>
                        </p>
                        <p className="text-slate-600 flex items-center gap-1.5 truncate">
                          <Store className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">{v.partner?.name || '-'}</span>
                        </p>
                      </div>

                      <span className="h-8 w-px bg-slate-200/85 shrink-0" aria-hidden="true" />

                      <p className="w-[172px] shrink-0 text-[12.5px] text-slate-700 inline-flex items-center gap-1.5 truncate">
                        <Calendar className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{formatDateTimeId(v.verified_at || v.claimed_at)}</span>
                      </p>

                      <span className="h-8 w-px bg-slate-200/85 shrink-0" aria-hidden="true" />

                      <p className="w-[210px] shrink-0 text-[12.5px] font-semibold text-slate-800 inline-flex items-center gap-1.5 truncate">
                        <Tag className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{v.offer?.title || '-'}</span>
                      </p>

                      <div className="w-[142px] shrink-0 flex justify-end">
                        {renderDesktopStatusPill(v)}
                      </div>

                      <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Desktop Clean Inline Pagination */}
            {paged.totalItems > 0 && (
              <div className="flex items-center justify-between gap-4 px-1 pt-0.5">
                <p className="text-[13px] font-medium text-slate-700">
                  Menampilkan {paged.rangeStart} – {paged.rangeEnd} dari{' '}
                  {paged.totalItems.toLocaleString('id-ID')} transaksi
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={paged.safePage <= 1}
                    onClick={() => {
                      setPage(Math.max(1, paged.safePage - 1));
                      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    aria-label="Halaman sebelumnya"
                    className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {getDesktopVisiblePages(paged.safePage, paged.totalPages).map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span key={`el-${idx}`} className="px-1 text-xs font-bold text-slate-400">
                        …
                      </span>
                    ) : (
                      <button
                        key={`pg-${item}`}
                        type="button"
                        onClick={() => {
                          setPage(item);
                          listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={`w-8 h-8 rounded-[10px] text-[13px] font-extrabold cursor-pointer transition ${
                          item === paged.safePage
                            ? 'bg-[#0B6B43] text-white shadow-xs'
                            : 'bg-white border border-slate-200/80 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={paged.safePage >= paged.totalPages}
                    onClick={() => {
                      setPage(Math.min(paged.totalPages, paged.safePage + 1));
                      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    aria-label="Halaman berikutnya"
                    className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Bottom 3 Equal Action Pill Buttons */}
          <div className="grid grid-cols-3 gap-4 pt-1">
            <button
              type="button"
              onClick={handleExport}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition"
            >
              <Download className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Unduh Laporan</span>
            </button>

            <button
              type="button"
              onClick={() => setModalView('stats')}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition"
            >
              <BarChart3 className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Statistik &amp; Analisis</span>
            </button>

            <button
              type="button"
              onClick={() => setModalView('rules')}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-md shadow-emerald-900/20 cursor-pointer transition"
            >
              <FileText className="w-5 h-5 shrink-0" />
              <span>Aturan Voucher</span>
            </button>
          </div>
        </>
      ) : (
      <>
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
            <AdminQrTicketOutlineSvg
              className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <h2
                className={`${
                  isMobileView ? 'text-[14px]' : 'text-xl'
                } font-extrabold leading-tight tracking-tight`}
              >
                Monitoring Klaim &amp; Penggunaan Voucher
              </h2>
              <p
                className={`${
                  isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'
                } text-emerald-50/92 max-w-lg`}
              >
                Pantau aktivitas klaim, penggunaan, validasi QR di mitra, deteksi potensi penyalahgunaan, dan kelola kendalanya.
              </p>
            </div>
          </div>
          <AdminStorefrontQrSvg
            className={
              isMobileView ? 'w-[62px] h-[54px] shrink-0 -mr-1' : 'w-[86px] h-[74px] shrink-0'
            }
          />
        </div>
      </section>

      {/* Overlapping White Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView
            ? 'rounded-t-[20px] px-2.5 pt-3 pb-3 space-y-2.5'
            : 'rounded-t-[26px] px-5 pt-4 pb-5 space-y-3.5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
      >
        {/* 5 Pastel KPI Tiles in One Row */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-3'}`}>
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEFBF3] border ${
              statusFilter === 'all' ? 'border-[#0B7A4B]/50 ring-1 ring-[#0B7A4B]/20' : 'border-[#D4F3E0]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <Ticket className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-[#0B9E4E]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {kpis.total.toLocaleString('id-ID')}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Voucher Diterbitkan
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('used'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEF6FF] border ${
              statusFilter === 'used' ? 'border-sky-500/60 ring-1 ring-sky-400/25' : 'border-[#D7E9FF]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <CheckCircle2 className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-[#0B9E4E]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {kpis.used.toLocaleString('id-ID')}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Voucher Digunakan
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('unused'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF9EB] border ${
              statusFilter === 'unused' ? 'border-amber-500/60 ring-1 ring-amber-400/25' : 'border-[#FCE9BA]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <Hourglass className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {kpis.unused.toLocaleString('id-ID')}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Belum Digunakan
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('flagged'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF1F3] border ${
              statusFilter === 'flagged' ? 'border-rose-500/60 ring-1 ring-rose-400/25' : 'border-[#FCD9DF]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <AlertTriangle className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-rose-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {kpis.flagged.toLocaleString('id-ID')}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Transaksi Mencurigakan
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('review'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#F5F3FF] border ${
              statusFilter === 'review' ? 'border-violet-500/60 ring-1 ring-violet-400/25' : 'border-[#DDD6FE]'
            } text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'
            }`}
          >
            <RotateCw className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {kpis.review.toLocaleString('id-ID')}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Perlu Tinjauan
            </p>
          </button>
        </div>

        {/* 4-Pill Period Filter Row */}
        <div className={`grid grid-cols-[1fr_0.82fr_0.82fr_1.28fr] ${isMobileView ? 'gap-1' : 'gap-2'}`}>
          {(
            [
              { key: 'today', label: 'Hari Ini', icon: Calendar },
              { key: '7d', label: '7 Hari', icon: null },
              { key: '30d', label: '30 Hari', icon: null },
              { key: 'custom', label: 'Periode Custom', icon: Calendar },
            ] as const
          ).map((r) => {
            const active = range === r.key;
            const Icon = r.icon;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  setRange(r.key);
                  setPage(1);
                }}
                className={`gratoz-press rounded-full whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition font-extrabold ${
                  isMobileView ? 'px-1.5 py-1.5 text-[8.5px]' : 'px-3 py-2 text-xs'
                } ${
                  active
                    ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                {Icon && <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />}
                <span className="truncate">{r.label}</span>
              </button>
            );
          })}
        </div>

        {range === 'custom' && (
          <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl border border-slate-200 p-2.5 text-xs">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => { setCustomFrom(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
            />
            <input
              type="date"
              value={customTo}
              onChange={(e) => { setCustomTo(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
        )}

        {/* 2-Column Charts Row (Area Line + Category Donut) */}
        <div className={`grid grid-cols-2 ${isMobileView ? 'gap-2' : 'gap-3'}`}>
          {/* Left: Tren Penggunaan Voucher (Area Line Chart) */}
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <h3 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1 min-w-0`}>
                <TrendingUp className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                <span className="truncate">Tren Penggunaan Voucher</span>
              </h3>
              <span className="px-1.5 py-0.5 rounded-md bg-[#16A34A] text-white text-[8px] sm:text-[9.5px] font-extrabold shrink-0">
                {hoveredIdx !== null ? lineSeries[hoveredIdx]?.val ?? 0 : peakPoint.val}
              </span>
            </div>

            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="admVoucherAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22C55E" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#22C55E" stopOpacity="0.03" />
                </linearGradient>
              </defs>
              {/* Grid lines + Y ticks */}
              {[0, 0.5, 1].map((frac) => {
                const y = padT + plotH - frac * plotH;
                const val = Math.round(maxLineVal * frac);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      x2={svgW - padR}
                      y1={y}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="0.8"
                      strokeDasharray={frac === 0 ? '' : '2,2'}
                    />
                    <text
                      x={padL - 4}
                      y={y + 2.5}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="7"
                      fontWeight="600"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#admVoucherAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((pt, i) => (
                <g
                  key={pt.label + i}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r="6" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === i ? 4 : 2.8}
                    fill="#FFFFFF"
                    stroke="#16A34A"
                    strokeWidth="1.8"
                  />
                  {(i === 0 || i === points.length - 1 || i === Math.floor(points.length / 2)) && (
                    <text
                      x={pt.x}
                      y={svgH - 3}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="6.5"
                      fontWeight="600"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </section>

          {/* Right: Penggunaan per Kategori (Donut Chart) */}
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-2.5 sm:p-3.5 space-y-1.5 min-w-0">
            <h3 className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 flex items-center gap-1`}>
              <Utensils className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              <span className="truncate">Penggunaan per Kategori</span>
            </h3>

            <div className="flex items-center gap-2 pt-0.5">
              <div className={`relative shrink-0 ${isMobileView ? 'w-[68px] h-[68px]' : 'w-[92px] h-[92px]'}`}>
                <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                  <circle cx="44" cy="44" r={donutR} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                  {(() => {
                    const segs: React.ReactNode[] = [];
                    let offset = 0;
                    const sum = Math.max(
                      1,
                      categoryBreakdown.items.reduce((s, x) => s + x.count, 0)
                    );
                    categoryBreakdown.items.forEach((it) => {
                      if (it.count <= 0) return;
                      const len = (it.count / sum) * donutCirc;
                      segs.push(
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
                    });
                    return segs;
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className={`${isMobileView ? 'text-[11px]' : 'text-sm'} font-extrabold text-slate-900`}>
                    {categoryBreakdown.total}
                  </span>
                  <span className={`${isMobileView ? 'text-[7px]' : 'text-[8.5px]'} font-semibold text-slate-500 mt-0.5`}>
                    Klaim
                  </span>
                </div>
              </div>

              <div className={`flex-1 min-w-0 ${isMobileView ? 'space-y-0.5 text-[7.5px]' : 'space-y-1 text-[10.5px]'}`}>
                {categoryBreakdown.items.map((it) => (
                  <div key={it.key} className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <span
                        className="w-2 h-2 rounded-[3px] shrink-0"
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

        {/* 3 Feature Action Cards */}
        <div className={`grid grid-cols-3 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
          <button
            type="button"
            onClick={onOpenProgramTab}
            className={`gratoz-press text-left bg-white hover:bg-emerald-50/50 rounded-2xl border border-slate-200/85 shadow-2xs flex items-start gap-1.5 cursor-pointer transition ${
              isMobileView ? 'p-2' : 'p-3'
            }`}
          >
            <Ticket className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B] shrink-0 mt-0.5`} />
            <div className="min-w-0 flex-1">
              <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-tight`}>
                Buat Voucher
              </p>
              <p className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} text-slate-500 leading-snug mt-0.5 line-clamp-2`}>
                Kelola voucher program mitra.
              </p>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 self-center" />
          </button>

          <button
            type="button"
            onClick={() => setModalView('rules')}
            className={`gratoz-press text-left bg-white hover:bg-emerald-50/50 rounded-2xl border border-slate-200/85 shadow-2xs flex items-start gap-1.5 cursor-pointer transition ${
              isMobileView ? 'p-2' : 'p-3'
            }`}
          >
            <FileText className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B] shrink-0 mt-0.5`} />
            <div className="min-w-0 flex-1">
              <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-tight`}>
                Aturan &amp; Kuota
              </p>
              <p className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} text-slate-500 leading-snug mt-0.5 line-clamp-2`}>
                Atur batas &amp; ketentuan voucher.
              </p>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 self-center" />
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter('flagged');
              setPage(1);
              listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`gratoz-press text-left bg-white hover:bg-emerald-50/50 rounded-2xl border border-slate-200/85 shadow-2xs flex items-start gap-1.5 cursor-pointer transition ${
              isMobileView ? 'p-2' : 'p-3'
            }`}
          >
            <ShieldCheck className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B] shrink-0 mt-0.5`} />
            <div className="min-w-0 flex-1">
              <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-tight`}>
                Deteksi &amp; Audit
              </p>
              <p className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} text-slate-500 leading-snug mt-0.5 line-clamp-2`}>
                Tinjau transaksi tidak wajar.
              </p>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 self-center" />
          </button>
        </div>

        {/* Daftar Transaksi Klaim Voucher */}
        <div ref={listTopRef} className="space-y-2 scroll-mt-14 pt-0.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className={`${isMobileView ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
              <Ticket className="w-4 h-4 text-[#0B7A4B]" />
              Daftar Transaksi Klaim Voucher
            </h3>
            <span className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-semibold text-slate-500`}>
              Total: {filtered.length.toLocaleString('id-ID')} transaksi
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari ID voucher, nama member, atau nama mitra..."
                className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
                showFilters || statusFilter !== 'all'
                  ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                  : 'bg-white border-slate-200/90 text-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-[#0B7A4B]" />
              <span>Filter</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#0B7A4B]" />
            </button>
          </div>

          {showFilters && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'used', label: 'Berhasil' },
                  { key: 'unused', label: 'Belum Digunakan' },
                  { key: 'review', label: 'Perlu Tinjauan' },
                  { key: 'flagged', label: 'Mencurigakan' },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => { setStatusFilter(s.key); setPage(1); }}
                  className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer transition ${
                    statusFilter === s.key ? 'bg-[#0B7A4B] text-white' : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {paged.totalItems === 0 ? (
            <div className="bg-slate-50/70 rounded-2xl border border-dashed border-slate-300 p-7 text-center text-xs text-slate-500">
              Tidak ada transaksi voucher pada periode/filter ini.
            </div>
          ) : (
            <div className="space-y-1.5">
              {paged.slice.map((v) => {
                const thumb = v.offer?.image_url || getCategoryThumb(v.offer?.category?.slug, v.offer?.title);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openVoucherModal(v)}
                    className={`w-full text-left bg-white rounded-2xl border ${
                      v.is_flagged ? 'border-rose-300 bg-rose-50/25' : 'border-slate-200/80'
                    } shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] hover:border-emerald-300 cursor-pointer transition flex items-center ${
                      isMobileView ? 'p-2 gap-2' : 'p-3 gap-3'
                    }`}
                  >
                    <img
                      src={thumb}
                      alt={v.offer?.title || v.voucher_code}
                      className={`${
                        isMobileView ? 'w-[58px] h-[44px]' : 'w-[80px] h-[56px]'
                      } rounded-xl object-cover border border-slate-100 shrink-0`}
                    />

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className={`font-mono ${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900 truncate`}>
                        {v.voucher_code}
                      </p>
                      <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[11px]'} text-slate-700 font-semibold flex items-center gap-1 truncate`}>
                        <User className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{v.user?.name || 'Member'}</span>
                      </p>
                      <p className={`${isMobileView ? 'text-[8px]' : 'text-[10.5px]'} text-slate-500 flex items-center gap-1 truncate`}>
                        <Store className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{v.partner?.name || '-'}</span>
                      </p>
                    </div>

                    {!isMobileView && (
                      <div className="w-[190px] shrink-0 space-y-0.5 text-[10.5px] text-slate-600 border-l border-slate-100 pl-3">
                        <p className="flex items-center gap-1 truncate">
                          <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">{formatDateTimeId(v.verified_at || v.claimed_at)}</span>
                        </p>
                        <p className="flex items-center gap-1 truncate font-semibold text-slate-800">
                          <Tag className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">{v.offer?.title || '-'}</span>
                        </p>
                      </div>
                    )}

                    <div className="shrink-0 flex flex-col items-end gap-0.5">
                      {renderStatusPill(v)}
                      {isMobileView && (
                        <span className="text-[7.5px] text-slate-400 whitespace-nowrap">
                          {formatDateTimeId(v.verified_at || v.claimed_at)}
                        </span>
                      )}
                    </div>

                    <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          <AdminPagination
            page={page}
            totalItems={paged.totalItems}
            pageSize={pageSize}
            itemLabel="transaksi"
            compact={isMobileView}
            scrollTargetRef={listTopRef}
            onPageChange={setPage}
          />
        </div>

        {/* Bottom 3 Action Pill Buttons */}
        <div className={`grid grid-cols-3 pt-1 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
          <button
            type="button"
            onClick={handleExport}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <Download className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Unduh Laporan</span>
          </button>

          <button
            type="button"
            onClick={() => setModalView('stats')}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <BarChart3 className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Statistik &amp; Analisis</span>
          </button>

          <button
            type="button"
            onClick={() => setModalView('rules')}
            className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <FileText className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0`} />
            <span className="truncate">Aturan Voucher</span>
          </button>
        </div>
      </div>
      </>
      )}

      {/* Voucher Detail & Audit Flag Modal */}
      {selectedVoucher &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedVoucher(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Detail &amp; Audit Voucher
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedVoucher(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-extrabold text-slate-900">
                    {selectedVoucher.voucher_code}
                  </span>
                  {renderStatusPill(selectedVoucher)}
                </div>

                <dl className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Program</dt>
                    <dd className="font-bold text-slate-900 text-right">{selectedVoucher.offer?.title || '-'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Mitra &amp; Cabang</dt>
                    <dd className="font-semibold text-slate-800 text-right">
                      {selectedVoucher.partner?.name} ({selectedVoucher.branch?.name || '-'})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Member</dt>
                    <dd className="font-semibold text-slate-800 text-right">
                      {selectedVoucher.user?.name} ({selectedVoucher.user?.member_number || '-'})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Waktu Klaim</dt>
                    <dd className="text-slate-700">{formatDateTimeId(selectedVoucher.claimed_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Upsell Sukarela</dt>
                    <dd className="font-extrabold text-[#0B7A4B]">
                      {formatRupiah(selectedVoucher.voluntary_upsell_amount ?? 0)}
                    </dd>
                  </div>
                </dl>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Audit</label>
                  <textarea
                    rows={2}
                    value={flagNote}
                    onChange={(e) => setFlagNote(e.target.value)}
                    placeholder="Tulis alasan penandaan audit..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white p-2.5 text-xs focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <button
                  type="button"
                  disabled={submittingFlag}
                  onClick={handleToggleFlag}
                  className={`gratoz-press w-full py-2.5 rounded-full font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    selectedVoucher.is_flagged
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {selectedVoucher.is_flagged ? 'Lepas Tanda Audit' : 'Tandai Mencurigakan (Audit)'}
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Rules / Stats Modal */}
      {modalView &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setModalView(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  {modalView === 'rules' ? 'Aturan & Kuota Voucher' : 'Statistik & Analisis Voucher'}
                </h4>
                <button
                  type="button"
                  onClick={() => setModalView(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 text-xs text-slate-700 space-y-2.5 leading-relaxed">
                {modalView === 'rules' ? (
                  <>
                    <p>• Setiap voucher menggunakan <strong>QR dinamis</strong> yang diverifikasi langsung oleh kasir/staf cabang.</p>
                    <p>• Batas klaim per member dan segmen pelanggan baru/lama mengikuti pengaturan program.</p>
                    <p>• Transaksi tidak wajar atau indikasi <em>no-show</em> berulang dapat ditandai untuk audit Admin.</p>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#EEFBF3]">
                      <span className="font-semibold">Rasio Penebusan</span>
                      <strong className="text-[#0B7A4B]">{overview?.kpi.redemption_rate ?? 0}%</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#EEF6FF]">
                      <span className="font-semibold">Klaim FOOD / FUN</span>
                      <strong>{overview?.kpi.food_claims ?? 0} / {overview?.kpi.fun_claims ?? 0}</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#FFF9EB]">
                      <span className="font-semibold">Pelanggan Baru / Lama</span>
                      <strong>{overview?.kpi.new_segment_claims ?? 0} / {overview?.kpi.returning_segment_claims ?? 0}</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#F5F3FF]">
                      <span className="font-semibold">Ekonomi Tambahan Sukarela</span>
                      <strong className="text-[#0B7A4B]">{formatRupiah(overview?.kpi.voluntary_upsell_total ?? 0)}</strong>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setModalView(null)}
                  className="w-full mt-1 py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
