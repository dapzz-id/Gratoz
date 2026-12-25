import { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Info,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  Store,
  Ticket,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import type { Offer, PartnerBranch, PartnerClaim } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type UsageSubTab = 'list' | 'per_member';

interface VoucherUsageSectionProps {
  offers: Offer[];
  selectedOfferId: number | null;
  claims: PartnerClaim[];
  branches: PartnerBranch[];
  onSelectOfferDetail: (offer: Offer) => void;
  onOpenStats: (offerId: number | null) => void;
  onOpenVerify: () => void;
  onReservationDecision?: (voucherId: number, decision: 'approve' | 'reject') => void;
}

function downloadClaimsCsv(claims: PartnerClaim[], filename: string) {
  const headers = ['Kode Voucher', 'Penawaran', 'Member', 'Cabang', 'Status', 'Segmen', 'Waktu Klaim', 'Waktu Digunakan'];
  const rows = claims.map((c) => [
    c.voucher_code,
    c.offer_title,
    c.member_name,
    c.branch_name,
    c.status,
    c.customer_segment,
    c.claimed_at,
    c.verified_at || '',
  ]);
  const csv = [headers, ...rows]
    .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getClaimBadge(status: string) {
  if (status === 'used') return { label: 'Berhasil', cls: 'bg-[#DCFCE7] text-[#044B2F]' };
  if (status === 'active') return { label: 'Aktif', cls: 'bg-sky-100 text-sky-700' };
  if (status === 'pending') return { label: 'Menunggu', cls: 'bg-amber-100 text-amber-800' };
  return { label: status === 'no_show' ? 'No-Show' : 'Batal', cls: 'bg-rose-100 text-rose-700' };
}

function formatClaimClock(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

export function VoucherUsageSection({
  offers,
  selectedOfferId,
  claims,
  branches,
  onSelectOfferDetail,
  onOpenStats,
  onOpenVerify,
  onReservationDecision,
}: VoucherUsageSectionProps) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<UsageSubTab>('list');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(5);

  const selectedOffer = useMemo(
    () => (selectedOfferId ? offers.find((o) => o.id === selectedOfferId) || null : null),
    [offers, selectedOfferId]
  );

  const filteredClaims = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (selectedOfferId && c.offer_id !== selectedOfferId) return false;
      if (branchFilter !== 'all' && String(c.branch_id) !== branchFilter) return false;
      if (periodFilter !== 'all') {
        const dt = new Date(c.claimed_at).getTime();
        if (periodFilter === 'today') {
          const d = new Date(c.claimed_at);
          const today = new Date();
          if (
            d.getFullYear() !== today.getFullYear() ||
            d.getMonth() !== today.getMonth() ||
            d.getDate() !== today.getDate()
          ) {
            return false;
          }
        } else if (periodFilter === '7d' && now - dt > 7 * 86400000) {
          return false;
        } else if (periodFilter === '30d' && now - dt > 30 * 86400000) {
          return false;
        }
      }
      if (q) {
        return (
          c.voucher_code.toLowerCase().includes(q) ||
          c.member_name.toLowerCase().includes(q) ||
          c.offer_title.toLowerCase().includes(q) ||
          c.branch_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [claims, selectedOfferId, branchFilter, periodFilter, searchQuery]);

  const usedCount = filteredClaims.filter((c) => c.status === 'used').length;
  const uniqueMembersCount = new Set(filteredClaims.map((c) => c.member_name)).size;
  const totalQuota = selectedOffer
    ? selectedOffer.quota_total
    : offers.reduce((acc, o) => acc + o.quota_total, 0);
  const remainingQuota = selectedOffer
    ? selectedOffer.quota_remaining
    : offers.reduce((acc, o) => acc + o.quota_remaining, 0);

  const perMemberRows = useMemo(() => {
    const map = new Map<string, { name: string; total: number; used: number; segment: string; latestAt: string }>();
    for (const c of filteredClaims) {
      const existing = map.get(c.member_name);
      if (existing) {
        existing.total += 1;
        if (c.status === 'used') existing.used += 1;
        if (c.claimed_at > existing.latestAt) existing.latestAt = c.claimed_at;
      } else {
        map.set(c.member_name, {
          name: c.member_name,
          total: 1,
          used: c.status === 'used' ? 1 : 0,
          segment: c.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama',
          latestAt: c.claimed_at,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredClaims]);

  const visibleClaims = filteredClaims.slice(0, visibleLimit);
  const extraCount = Math.max(0, filteredClaims.length - visibleLimit);
  const displayOffer = selectedOffer || offers[0] || null;
  const isFun = displayOffer?.category?.slug === 'fun';

  const handleExport = () => {
    if (filteredClaims.length === 0) {
      showToast('Tidak ada data transaksi untuk diunduh.', 'info');
      return;
    }
    downloadClaimsCsv(filteredClaims, `gratoz-penggunaan-voucher-${Date.now()}.csv`);
    showToast('Laporan penggunaan voucher berhasil diunduh (CSV).', 'success');
  };

  return (
    <div key="biz-tab-usage" className="gratoz-page-enter space-y-3">
      {/* Top Offer Summary Card */}
      {displayOffer && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 flex items-center gap-2.5">
          <div className="w-[70px] h-[58px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
            <img
              src={displayOffer.image_url || getOfferFallbackSvg(displayOffer.category?.slug, displayOffer.title)}
              alt={displayOffer.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0 space-y-0.5">
            <h2 className="font-extrabold text-[13px] text-slate-900 truncate">
              {selectedOffer ? selectedOffer.title : 'Semua Penawaran Mitra'}
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-0.5 text-[9.5px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
                {isFun ? <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" /> : <FoodGlyph className="w-3 h-3" />}
                {selectedOffer ? (displayOffer.category?.name || 'FOOD') : `${offers.length} Program`}
              </span>
              {selectedOffer && (
                <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[8.5px] font-extrabold">
                  {selectedOffer.badge_text}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[9.5px] text-slate-500">
              <span className="inline-flex items-center gap-0.5 truncate">
                <Calendar className="w-3 h-3 text-[#0B7A4B]" />
                {selectedOffer ? `${formatDateId(selectedOffer.starts_at)} – ${formatDateId(selectedOffer.ends_at)}` : 'Semua Periode'}
              </span>
              <span className="inline-flex items-center gap-0.5 shrink-0">
                <MapPin className="w-3 h-3 text-[#0B7A4B]" />
                {branches.length} Cabang
              </span>
            </div>
          </div>
          {selectedOffer && (
            <button
              type="button"
              onClick={() => onSelectOfferDetail(selectedOffer)}
              className="px-2.5 py-1 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#044B2F] text-[9.5px] font-extrabold inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              Lihat Detail
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* 3-Tab Pill Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSubTab('list')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'list' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <Ticket className="w-3.5 h-3.5" />
          Daftar Klaim
        </button>
        <button
          type="button"
          onClick={() => onOpenStats(selectedOfferId)}
          className="gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 text-slate-700 hover:bg-emerald-50/70 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B]" />
          Rekap &amp; Statistik
        </button>
        <button
          type="button"
          onClick={() => setSubTab('per_member')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'per_member' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Per Member
        </button>
      </div>

      {/* 4 KPI Micro Cards */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 text-left space-y-0.5">
          <Ticket className="w-4 h-4 text-[#044B2F]" />
          <p className="text-[16px] font-extrabold text-[#044B2F] leading-tight">{totalQuota}</p>
          <p className="text-[9px] font-semibold text-slate-500 truncate">Total Kuota</p>
        </div>
        <div className="bg-[#EEF8F2] rounded-2xl border border-emerald-100 p-2.5 text-left space-y-0.5">
          <CheckCircle2 className="w-4 h-4 text-[#0B7A4B]" />
          <p className="text-[16px] font-extrabold text-[#044B2F] leading-tight">{usedCount}</p>
          <p className="text-[9px] font-semibold text-slate-600 truncate">Telah Digunakan</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 text-left space-y-0.5">
          <RefreshCw className="w-4 h-4 text-[#044B2F]" />
          <p className="text-[16px] font-extrabold text-[#044B2F] leading-tight">{remainingQuota}</p>
          <p className="text-[9px] font-semibold text-slate-500 truncate">Sisa Kuota</p>
        </div>
        <div className="bg-[#FFF9E8] rounded-2xl border border-[#F5E3AC]/80 p-2.5 text-left space-y-0.5">
          <UserIcon className="w-4 h-4 text-[#D97706]" />
          <p className="text-[16px] font-extrabold text-slate-900 leading-tight">{uniqueMembersCount}</p>
          <p className="text-[9px] font-semibold text-slate-600 truncate">Member Unik</p>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Calendar className="w-3.5 h-3.5 text-[#044B2F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as 'all' | 'today' | '7d' | '30d')}
            className="w-full pl-8 pr-6 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
          >
            <option value="all">Semua Periode</option>
            <option value="today">Hari Ini</option>
            <option value="7d">7 Hari Terakhir</option>
            <option value="30d">30 Hari Terakhir</option>
          </select>
        </div>

        <div className="relative flex-1 min-w-0">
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

        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          aria-label="Cari transaksi"
          className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
            searchOpen || searchQuery
              ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
              : 'bg-white border-slate-200 text-[#044B2F]'
          }`}
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      {searchOpen && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama member, kode voucher, atau cabang..."
            className="w-full pl-8 pr-8 py-2 rounded-full bg-white border border-[#0B7A4B]/50 text-xs focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* List View or Per Member View */}
      {subTab === 'list' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] px-0.5">
            <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#044B2F]" />
              {periodFilter === 'today' ? 'Hari Ini' : 'Riwayat Klaim Voucher'}
            </span>
            <span className="font-bold text-slate-600">
              Total Klaim: <strong className="text-[#044B2F]">{filteredClaims.length} transaksi</strong>
            </span>
          </div>

          {filteredClaims.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-400">
              Tidak ada transaksi voucher sesuai filter.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleClaims.map((c, idx) => {
                const badge = getClaimBadge(c.status);
                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 flex items-center gap-2.5"
                  >
                    <span className="text-[10px] font-bold text-slate-400 w-7 shrink-0">
                      #{String(idx + 1).padStart(3, '0')}
                    </span>
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {c.member_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-[11.5px] text-slate-900 truncate">{c.member_name}</p>
                      <p className="font-mono text-[9.5px] font-bold text-slate-500 truncate">{c.voucher_code}</p>
                    </div>
                    <div className="min-w-0 text-[9.5px] text-slate-600 hidden sm:block">
                      <p className="flex items-center gap-1"><Clock className="w-3 h-3 text-[#0B7A4B]" /> {formatClaimClock(c.verified_at || c.claimed_at)}</p>
                      <p className="flex items-center gap-1 truncate max-w-[140px]"><MapPin className="w-3 h-3 text-[#0B7A4B]" /> {c.branch_name}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold inline-flex items-center gap-1 ${badge.cls}`}>
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {badge.label}
                      </span>
                      <span className="text-[8.5px] text-slate-500 truncate max-w-[96px] sm:hidden">
                        {formatClaimClock(c.verified_at || c.claimed_at)} • {c.branch_name}
                      </span>
                    </div>
                    {c.status === 'pending' && onReservationDecision ? (
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReservationDecision(c.id, 'approve')}
                          className="px-2 py-1 rounded-lg bg-[#0B7A4B] text-white text-[9px] font-bold cursor-pointer"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {extraCount > 0 && (
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 10)}
              className="w-full py-2 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-extrabold text-[#044B2F] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              Lihat Transaksi Lainnya ({extraCount})
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {perMemberRows.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Belum ada data member.</p>
          ) : (
            perMemberRows.map((m) => (
              <div key={m.name} className="p-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold flex items-center justify-center shrink-0">
                    {m.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{m.name}</p>
                    <p className="text-[10px] text-slate-500">{m.segment}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-extrabold text-[#044B2F]">{m.used}/{m.total} digunakan</p>
                  <p className="text-[9.5px] text-slate-400">{formatDateId(m.latestAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Cream Notes */}
      <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-2.5 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
        <div className="text-[10px] text-slate-800 space-y-0.5">
          <p className="font-extrabold">Catatan:</p>
          <ul className="list-disc pl-3.5 leading-snug text-slate-700">
            <li>Data menampilkan penggunaan voucher sesuai filter.</li>
            <li>Status &ldquo;Berhasil&rdquo; berarti voucher sudah divalidasi di lokasi.</li>
          </ul>
        </div>
      </div>

      {/* Triple Bottom Action Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenVerify}
          className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Scan Voucher</span>
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenStats(selectedOfferId)}
          className="gratoz-press flex-1 py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Lihat Statistik</span>
        </button>
      </div>
    </div>
  );
}
