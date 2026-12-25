import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileText,
  Filter,
  KeyRound,
  Layers,
  LogIn,
  Pencil,
  PieChart,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AuditLogEntry } from '../../types/gratoz';
import { formatDateTimeId } from '../../utils/format';
import {
  AdminAuditDocClockSvg,
  AdminShieldLockOutlineSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv } from '../marketing/MarketingTypes.tsx';

type RangeKey = 'all' | 'today' | '7d' | '30d' | 'custom';
type CatKey = 'all' | 'access' | 'ops' | 'data' | 'role';
type SortOrder = 'newest' | 'oldest';

const PAGE_SIZE = 5;

function classifyLog(log: AuditLogEntry): 'ops' | 'access' | 'data' | 'role' | 'other' {
  const hay = `${log.action} ${log.entity_type}`.toLowerCase();
  if (hay.includes('role') || hay.includes('permission') || hay.includes('member_status') || hay.includes('account')) {
    return 'role';
  }
  if (hay.includes('login') || hay.includes('logout') || hay.includes('otp') || hay.includes('auth')) {
    return 'access';
  }
  if (hay.includes('category') || hay.includes('member_created') || hay.includes('update') || hay.includes('edit')) {
    return 'data';
  }
  if (hay.includes('offer') || hay.includes('partner') || hay.includes('voucher') || hay.includes('approve') || hay.includes('flag')) {
    return 'ops';
  }
  return 'other';
}

function formatActionLabel(action: string): string {
  const map: Record<string, string> = {
    admin_approve_publish: 'Menyetujui Penawaran Program',
    admin_request_revision: 'Mengembalikan Penawaran (Revisi)',
    admin_pause: 'Menjeda Penawaran Program',
    admin_close: 'Menutup / Menolak Penawaran',
    admin_partner_created: 'Menambahkan Mitra Baru',
    admin_partner_status_updated: 'Mengubah Status Mitra',
    admin_member_created: 'Menambahkan Member Baru',
    member_status_updated: 'Mengubah Status Akun Member',
    admin_category_updated: 'Mengubah Status Kategori',
    voucher_flagged: 'Menandai Voucher untuk Audit',
    voucher_unflagged: 'Menghapus Tanda Audit Voucher',
  };
  if (map[action]) return map[action];
  return action
    .replace(/^admin_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getModuleLabel(entityType: string): string {
  switch (entityType) {
    case 'offer':
      return 'Review Penawaran';
    case 'partner':
      return 'Manajemen Mitra';
    case 'user':
      return 'Pengaturan Akun';
    case 'voucher':
      return 'Audit Voucher';
    case 'category':
      return 'Aktivasi Kategori';
    default:
      return 'Sistem GRATOZ';
  }
}

function getRoleShort(role?: string): string {
  switch (role) {
    case 'admin':
      return 'AD';
    case 'marketing':
      return 'MP';
    case 'management':
      return 'MG';
    case 'partner_owner':
      return 'PM';
    case 'partner_staff':
      return 'KS';
    default:
      return 'US';
  }
}

export function AdminAuditLogView({
  logs,
  onOpenSummary,
}: {
  logs: AuditLogEntry[];
  onOpenSummary: () => void;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [range, setRange] = useState<RangeKey>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [catFilter, setCatFilter] = useState<CatKey>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<AuditLogEntry | null>(null);
  const [infoModal, setInfoModal] = useState<'retention' | 'settings' | null>(null);

  const timeFiltered = useMemo(() => {
    const now = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);
    return logs.filter((l) => {
      const ts = new Date(l.created_at).getTime();
      if (Number.isNaN(ts)) return range === 'all';
      if (range === 'today') return l.created_at.slice(0, 10) === todayStr;
      if (range === '7d') return now - ts <= 7 * 86400000;
      if (range === '30d') return now - ts <= 30 * 86400000;
      if (range === 'custom') {
        const dStr = l.created_at.slice(0, 10);
        if (customFrom && dStr < customFrom) return false;
        if (customTo && dStr > customTo) return false;
      }
      return true;
    });
  }, [logs, range, customFrom, customTo]);

  const kpi = useMemo(() => {
    const actors = new Set<number>();
    let ops = 0;
    let role = 0;
    let data = 0;
    let access = 0;
    let other = 0;

    timeFiltered.forEach((l) => {
      if (l.actor?.id) actors.add(l.actor.id);
      const cls = classifyLog(l);
      if (cls === 'ops') ops++;
      else if (cls === 'role') role++;
      else if (cls === 'data') data++;
      else if (cls === 'access') access++;
      else other++;
    });

    return {
      total: timeFiltered.length,
      activeUsers: actors.size,
      ops,
      role,
      data,
      access,
      other,
    };
  }, [timeFiltered]);

  const trendSeries = useMemo(() => {
    const buckets = new Map<string, number>();
    timeFiltered.forEach((l) => {
      const key = l.created_at.slice(0, 10);
      buckets.set(key, (buckets.get(key) || 0) + 1);
    });
    const sorted = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7);
    if (sorted.length === 0) return [{ label: '-', count: 0 }];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return sorted.map(([iso, count]) => {
      const d = new Date(`${iso}T00:00:00`);
      return {
        label: Number.isNaN(d.getTime()) ? iso : `${d.getDate()} ${monthNames[d.getMonth()]}`,
        count,
      };
    });
  }, [timeFiltered]);

  const donutData = useMemo(() => {
    const total = Math.max(1, kpi.total);
    return [
      { key: 'ops', label: 'Operasional', count: kpi.ops, pct: Math.round((kpi.ops / total) * 100), color: '#16A34A' },
      { key: 'access', label: 'Akses & Login', count: kpi.access, pct: Math.round((kpi.access / total) * 100), color: '#0284C7' },
      { key: 'data', label: 'Perubahan Data', count: kpi.data, pct: Math.round((kpi.data / total) * 100), color: '#FACC15' },
      { key: 'role', label: 'Hak Akses', count: kpi.role, pct: Math.round((kpi.role / total) * 100), color: '#8B5CF6' },
      { key: 'other', label: 'Lainnya', count: kpi.other, pct: Math.round((kpi.other / total) * 100), color: '#94A3B8' },
    ];
  }, [kpi]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = timeFiltered.filter((l) => {
      if (catFilter !== 'all' && classifyLog(l) !== catFilter) return false;
      if (entityFilter !== 'all' && l.entity_type !== entityFilter) return false;
      if (!q) return true;
      return (
        formatActionLabel(l.action).toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.actor?.name || '').toLowerCase().includes(q) ||
        (l.reason || '').toLowerCase().includes(q) ||
        String(l.entity_id || '').includes(q) ||
        l.entity_type.toLowerCase().includes(q)
      );
    });
    return sortOrder === 'newest' ? list : [...list].reverse();
  }, [timeFiltered, catFilter, entityFilter, search, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExport = () => {
    downloadCsv(
      `audit-log-gratoz-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Waktu', 'Aktor', 'Role', 'Modul', 'Aksi', 'Entitas', 'Ref ID', 'Dari Status', 'Ke Status', 'Alasan'],
      filtered.map((l) => [
        l.id,
        l.created_at,
        l.actor?.name || 'Sistem',
        l.actor?.role || '-',
        getModuleLabel(l.entity_type),
        formatActionLabel(l.action),
        l.entity_type,
        l.entity_id ?? '-',
        l.from_status || '-',
        l.to_status || '-',
        l.reason || '-',
      ])
    );
    showToast('Audit log berhasil diekspor (CSV).', 'success');
  };

  const getRowIcon = (log: AuditLogEntry) => {
    const cls = classifyLog(log);
    if (cls === 'role') return { Icon: KeyRound, bg: 'bg-[#FFF9EB]', color: 'text-amber-500' };
    if (cls === 'access') return { Icon: LogIn, bg: 'bg-[#EEF6FF]', color: 'text-sky-600' };
    if (cls === 'data') return { Icon: Pencil, bg: 'bg-[#F5F3FF]', color: 'text-violet-600' };
    if (log.action.includes('created')) return { Icon: UserPlus, bg: 'bg-[#EEF6FF]', color: 'text-sky-600' };
    return { Icon: Settings, bg: 'bg-[#EEFBF3]', color: 'text-[#0B7A4B]' };
  };

  // Compute inline SVG line chart geometry
  const maxTrend = Math.max(1, ...trendSeries.map((pt) => pt.count));
  const chartW = 240;
  const chartH = 84;
  const padX = 14;
  const padY = 12;
  const points = trendSeries.map((pt, i) => {
    const x =
      trendSeries.length === 1
        ? chartW / 2
        : padX + (i / (trendSeries.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (pt.count / maxTrend) * (chartH - padY * 2);
    return { x, y, ...pt };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${chartH - padY} L${points[0].x.toFixed(1)},${chartH - padY} Z`;
  const lastPt = points[points.length - 1];

  // Compute donut segments
  const radius = 26;
  const circ = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className={isMobileView ? 'rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white' : 'rounded-3xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'}>
      {/* Seamless Diagonal Emerald Hero */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3.5 pt-3.5 pb-9' : 'px-7 pt-5 pb-11'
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
            <linearGradient id="admAudRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="admAudRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#admAudRibL)" />
          <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#admAudRibR)" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminAuditDocClockSvg className={isMobileView ? 'w-10 h-11 shrink-0' : 'w-12 h-13 shrink-0'} />
            <div className="min-w-0 space-y-0.5">
              <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                Audit Log &amp; Riwayat Aktivitas Sistem
              </h2>
              <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-xl`}>
                Lihat dan telusuri seluruh aktivitas penting di sistem GRATOZ secara lengkap, aman, dan dapat diaudit.
              </p>
            </div>
          </div>
          <AdminShieldLockOutlineSvg className={isMobileView ? 'w-[52px] h-[54px] shrink-0' : 'w-[68px] h-[70px] shrink-0'} />
        </div>
      </section>

      {/* Overlapping White Rounded Top Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView ? 'rounded-t-[24px] px-2.5 pt-3 pb-3.5' : 'rounded-t-[28px] px-5 pt-4 pb-5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-2.5`}
      >
        {/* 5 Clickable Pastel KPI Tiles */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <button
            type="button"
            onClick={() => { setCatFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center cursor-pointer transition ${
              catFilter === 'all' ? 'ring-2 ring-[#0B7A4B]/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <FileText className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi.total}
            </p>
            <p className={`${isMobileView ? 'text-[6.6px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Total Aktivitas
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setCatFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEF6FF] text-center flex flex-col items-center cursor-pointer transition ${
              isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'
            }`}
          >
            <UserIcon className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-sky-600`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi.activeUsers}
            </p>
            <p className={`${isMobileView ? 'text-[6.6px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Pengguna Aktif
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setCatFilter('ops'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center cursor-pointer transition ${
              catFilter === 'ops' ? 'ring-2 ring-amber-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <Settings className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi.ops}
            </p>
            <p className={`${isMobileView ? 'text-[6.4px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Aktivitas Operasional
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setCatFilter('role'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#F5F3FF] text-center flex flex-col items-center cursor-pointer transition ${
              catFilter === 'role' ? 'ring-2 ring-violet-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <ShieldCheck className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi.role}
            </p>
            <p className={`${isMobileView ? 'text-[6.4px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Perubahan Hak Akses
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setCatFilter('data'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center cursor-pointer transition ${
              catFilter === 'data' ? 'ring-2 ring-rose-400/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2.5 py-3'}`}
          >
            <KeyRound className={`${isMobileView ? 'w-5 h-5 mb-0.5' : 'w-6 h-6 mb-1'} text-rose-500`} />
            <p className={`${isMobileView ? 'text-[13.5px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {kpi.data}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Perubahan Data
            </p>
          </button>
        </div>

        {/* Time Range Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'today', label: 'Hari Ini' },
              { key: '7d', label: '7 Hari' },
              { key: '30d', label: '30 Hari' },
              { key: 'custom', label: 'Periode Custom' },
            ] as const
          ).map((r) => {
            const active = range === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  setRange(r.key);
                  setPage(1);
                }}
                className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {(r.key === 'today' || r.key === 'custom') && (
                  <Calendar className={`w-3 h-3 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                {r.label}
                {r.key === 'custom' && <ChevronDown className="w-3 h-3" />}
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
                onChange={(e) => { setCustomFrom(e.target.value); setPage(1); }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
              />
            </label>
            <label className="space-y-1 font-bold text-slate-600">
              <span>Sampai Tanggal</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => { setCustomTo(e.target.value); setPage(1); }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
              />
            </label>
          </div>
        )}

        {/* 2-Column Live Charts Row */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {/* Trend Line Chart */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
                <TrendingUp className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                <span className="truncate">Tren Aktivitas Sistem</span>
              </h4>
              <span className="px-1.5 py-0.5 rounded-md bg-[#0B7A4B] text-white text-[8.5px] font-extrabold shrink-0">
                {lastPt.count}
              </span>
            </div>
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[78px] sm:h-[104px]" aria-label="Grafik tren aktivitas sistem">
              <defs>
                <linearGradient id="audTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16A34A" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((g) => (
                <line
                  key={g}
                  x1={padX}
                  x2={chartW - padX}
                  y1={padY + (1 - g) * (chartH - padY * 2)}
                  y2={padY + (1 - g) * (chartH - padY * 2)}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}
              <path d={areaPath} fill="url(#audTrendFill)" />
              <path d={linePath} fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              {points.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={i === points.length - 1 ? 3.8 : 2.6}
                  fill="#FFFFFF"
                  stroke="#16A34A"
                  strokeWidth="2"
                />
              ))}
            </svg>
            <div className="flex justify-between text-[7.5px] sm:text-[9px] text-slate-500 px-1 truncate">
              <span>{trendSeries[0]?.label}</span>
              <span>{trendSeries[trendSeries.length - 1]?.label}</span>
            </div>
          </div>

          {/* Category Donut Chart */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs space-y-1.5 min-w-0">
            <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 inline-flex items-center gap-1 truncate">
              <PieChart className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              <span className="truncate">Aktivitas per Kategori</span>
            </h4>
            <div className="flex items-center gap-2">
              <div className="relative w-[68px] h-[68px] sm:w-[86px] sm:h-[86px] shrink-0">
                <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                  <circle cx="36" cy="36" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="11" />
                  {donutData.map((seg) => {
                    if (seg.count === 0) return null;
                    const dash = (seg.count / Math.max(1, kpi.total)) * circ;
                    const offset = runningOffset;
                    runningOffset += dash;
                    return (
                      <circle
                        key={seg.key}
                        cx="36"
                        cy="36"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="11"
                        strokeDasharray={`${dash} ${circ}`}
                        strokeDashoffset={-offset}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[12px] sm:text-sm font-extrabold text-slate-900 leading-none">
                    {kpi.total}
                  </span>
                  <span className="text-[6.5px] sm:text-[8px] font-bold text-slate-500 mt-0.5">
                    Aktivitas
                  </span>
                </div>
              </div>
              <div className="flex-1 min-w-0 space-y-1 text-[7.8px] sm:text-[9.5px]">
                {donutData.map((seg) => (
                  <div key={seg.key} className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-slate-700 truncate">
                      <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: seg.color }} />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="font-extrabold text-slate-900 shrink-0">{seg.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { key: 'all', label: `Semua Aktivitas (${kpi.total})` },
              { key: 'access', label: 'Login & Akses' },
              { key: 'ops', label: 'Operasional' },
              { key: 'data', label: 'Perubahan Data' },
              { key: 'role', label: 'Hak Akses' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => { setCatFilter(pill.key); setPage(1); }}
              className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition shrink-0 ${
                catFilter === pill.key
                  ? 'bg-[#0B7A4B] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Search + Filter Pill */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari aktivitas, pengguna, atau ID..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
              showFilters || entityFilter !== 'all'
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
          <div className="bg-slate-50/90 rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
            {[
              { key: 'all', label: 'Semua Entitas' },
              { key: 'partner', label: 'Mitra' },
              { key: 'offer', label: 'Penawaran' },
              { key: 'voucher', label: 'Voucher' },
              { key: 'user', label: 'Member' },
              { key: 'category', label: 'Kategori' },
            ].map((ent) => (
              <button
                key={ent.key}
                type="button"
                onClick={() => { setEntityFilter(ent.key); setPage(1); }}
                className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                  entityFilter === ent.key
                    ? 'bg-[#0B7A4B] text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {ent.label}
              </button>
            ))}
          </div>
        )}

        {/* List Header + Sort */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <h3 className="text-[12.5px] sm:text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#0B7A4B]" />
            Daftar Riwayat Aktivitas
          </h3>
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
            className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50"
          >
            Urutkan: <strong>{sortOrder === 'newest' ? 'Terbaru' : 'Terlama'}</strong>
            <ChevronDown className="w-3 h-3 text-[#0B7A4B]" />
          </button>
        </div>

        {/* Stacked Activity Rows */}
        {pageItems.length === 0 ? (
          <div className="bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
            Belum ada catatan aktivitas yang cocok dengan filter ini.
          </div>
        ) : (
          <div className="space-y-1.5">
            {pageItems.map((log) => {
              const { Icon, bg, color } = getRowIcon(log);
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setSelected(log)}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2.5 hover:border-emerald-300 cursor-pointer transition"
                >
                  <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-5 h-5 ${color}`} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <h4 className="font-extrabold text-[11.5px] sm:text-xs text-slate-900 truncate leading-snug">
                      {formatActionLabel(log.action)}
                    </h4>
                    <p className="text-[9.5px] text-slate-500 truncate">
                      {log.entity_type} #{log.entity_id ?? '-'}
                      {log.from_status || log.to_status
                        ? ` • ${log.from_status || '-'} → ${log.to_status || '-'}`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5 max-w-[138px]">
                    <p className="text-[9.5px] font-bold text-slate-800 inline-flex items-center gap-1 justify-end max-w-full truncate">
                      <UserIcon className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">
                        {log.actor?.name || 'Sistem'} ({getRoleShort(log.actor?.role)})
                      </span>
                    </p>
                    <p className="text-[8.5px] text-slate-600 inline-flex items-center gap-1 justify-end max-w-full truncate">
                      <Layers className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{getModuleLabel(log.entity_type)}</span>
                    </p>
                    <p className="text-[8.5px] text-slate-400 inline-flex items-center gap-1 justify-end whitespace-nowrap">
                      <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span>{formatDateTimeId(log.created_at)}</span>
                    </p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5 pt-0.5">
          <span>
            Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
            {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} aktivitas
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .slice(Math.max(0, safePage - 2), Math.max(3, safePage + 1))
                .map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`w-6.5 h-6.5 rounded-lg text-[10.5px] font-extrabold flex items-center justify-center cursor-pointer ${
                      num === safePage
                        ? 'bg-[#0B7A4B] text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom 4-Button Pill Bar */}
        <div className={`grid ${isMobileView ? 'grid-cols-2 gap-1.5' : 'grid-cols-4 gap-2'} pt-1`}>
          <button
            type="button"
            onClick={handleExport}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 hover:bg-emerald-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Ekspor Log
          </button>
          <button
            type="button"
            onClick={onOpenSummary}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Laporan Audit
          </button>
          <button
            type="button"
            onClick={() => setInfoModal('retention')}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            Aturan Retensi
          </button>
          <button
            type="button"
            onClick={() => setInfoModal('settings')}
            className="gratoz-press py-2.5 px-2 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            Pengaturan Audit
          </button>
        </div>
      </div>

      {/* Audit Detail Modal */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelected(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Detail Jejak Audit #{selected.id}
                </h4>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar space-y-3 text-xs">
                <h5 className="font-extrabold text-sm text-slate-900">
                  {formatActionLabel(selected.action)}
                </h5>
                <dl className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Kode Aksi</dt>
                    <dd className="font-mono font-bold text-slate-900">{selected.action}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Aktor</dt>
                    <dd className="font-bold text-slate-900">
                      {selected.actor?.name || 'Sistem'} ({selected.actor?.role || 'system'})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Modul / Entitas</dt>
                    <dd className="font-bold text-slate-900">
                      {getModuleLabel(selected.entity_type)} ({selected.entity_type} #{selected.entity_id ?? '-'})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Transisi Status</dt>
                    <dd className="font-extrabold text-[#0B7A4B]">
                      {selected.from_status || '-'} → {selected.to_status || '-'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Waktu</dt>
                    <dd className="font-semibold text-slate-700">{formatDateTimeId(selected.created_at)}</dd>
                  </div>
                </dl>
                {selected.reason && (
                  <div className="rounded-2xl bg-[#EEFBF3] border border-[#DCF3E5] p-3 text-[11px] text-slate-700">
                    <strong className="text-[#044B2F] block mb-0.5">Alasan / Catatan</strong>
                    {selected.reason}
                  </div>
                )}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Retention / Settings Info Modal */}
      {infoModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setInfoModal(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  {infoModal === 'retention' ? 'Kebijakan Retensi Log Audit' : 'Pengaturan Audit Sistem'}
                </h4>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 text-xs text-slate-700 leading-relaxed">
                {infoModal === 'retention' ? (
                  <>
                    <div className="p-2.5 rounded-xl bg-[#EEFBF3] border border-[#DCF3E5]">
                      <strong className="text-[#044B2F] block">Log Aktif (90 Hari)</strong>
                      Tersimpan langsung untuk penelusuran cepat di dashboard Admin Operasional.
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <strong className="text-slate-900 block">Arsip Tahunan (1–3 Tahun)</strong>
                      Seluruh moderasi penawaran, perubahan status mitra, dan penandaan voucher dicatat permanen.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-2.5 rounded-xl bg-[#EEFBF3] border border-[#DCF3E5]">
                      <strong className="text-[#044B2F] block">Pencatatan Otomatis</strong>
                      Setiap aksi moderasi penawaran, status mitra, akun member, dan flag voucher tercatat melalui <code>AuditLogger</code>.
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FFF9EB] border border-[#FCE9BA]">
                      <strong className="text-amber-900 block">Integritas Read-Only</strong>
                      Riwayat audit tidak dapat diubah atau dihapus dari antarmuka Admin.
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
