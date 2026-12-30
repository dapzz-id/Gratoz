import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Gamepad2,
  Info,
  Plus,
  QrCode,
  Search,
  Store,
  Ticket,
  Utensils,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { PullToRefresh } from '../components/PullToRefresh';
import { ListRowSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Voucher } from '../types/gratoz';
import { formatDateId, formatDateTimeId, getOfferFallbackSvg } from '../utils/format';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  active: { label: 'Aktif', cls: 'bg-[#DCFCE7] text-[#065F3B]' },
  pending: { label: 'Menunggu Konfirmasi', cls: 'bg-amber-100 text-amber-800' },
  used: { label: 'Digunakan', cls: 'bg-slate-200 text-slate-700' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-rose-100 text-rose-700' },
  expired: { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-slate-500' },
  no_show: { label: 'No-Show', cls: 'bg-rose-100 text-rose-700' },
};

type CatFilter = 'all' | 'food' | 'fun';

function isExpiringSoon(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return diffMs > 0 && diffMs <= 6 * 3600000;
}

export function VouchersPage() {
  const navigate = useNavigate();
  const { user, isMobileView } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [catFilter, setCatFilter] = useState<CatFilter>('all');
  const [search, setSearch] = useState('');
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [counts, setCounts] = useState({ active: 0, history: 0 });
  const [loading, setLoading] = useState(true);

  const reloadVouchers = async () => {
    if (!user) return;
    const res = await apiRequest<{
      vouchers: Voucher[];
      counts: { active: number; history: number };
    }>(`/vouchers?tab=${tab}`);
    setVouchers(res.vouchers);
    setCounts(res.counts);
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest<{
          vouchers: Voucher[];
          counts: { active: number; history: number };
        }>(`/vouchers?tab=${tab}`);
        if (active) {
          setVouchers(res.vouchers);
          setCounts(res.counts);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user, tab]);

  const catCounts = useMemo(() => {
    let food = 0;
    let fun = 0;
    vouchers.forEach((v) => {
      const slug = v.offer?.category?.slug;
      if (slug === 'food') food++;
      else if (slug === 'fun') fun++;
    });
    return { all: vouchers.length, food, fun };
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter((v) => {
      const slug = v.offer?.category?.slug || '';
      if (catFilter === 'food' && slug !== 'food') return false;
      if (catFilter === 'fun' && slug !== 'fun') return false;
      if (!q) return true;
      return (
        (v.offer?.title || '').toLowerCase().includes(q) ||
        (v.partner?.name || '').toLowerCase().includes(q) ||
        (v.voucher_code || '').toLowerCase().includes(q) ||
        (v.offer?.benefit_label || '').toLowerCase().includes(q)
      );
    });
  }, [vouchers, catFilter, search]);

  const copyCode = async (e: React.MouseEvent, code: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Kode ${code} disalin.`, 'success');
    } catch {
      showToast('Gagal menyalin kode voucher.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
          <Ticket className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Voucher Saya</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Masuk dengan akun member GRATOZ untuk melihat voucher FOOD &amp; FUN aktif serta QR verifikasi Anda.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full">
          <Link to="/" className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold">
            Lanjut Jelajah
          </Link>
          <Link to="/login" className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
            Masuk / Daftar OTP
          </Link>
        </div>
      </div>
    );
  }

  // DESKTOP VIEW (Unified GRATOZ design matching Pusat Notifikasi with perforated voucher tickets)
  if (!isMobileView) {
    return (
      <PullToRefresh onRefresh={reloadVouchers} className="flex-1 bg-[#F7FAF8]">
        <div className="max-w-6xl mx-auto w-full px-6 py-4 space-y-4">
          {/* Desktop Sub-Header */}
          <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/75">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Kembali"
                className="w-9 h-9 -ml-1 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
              <span className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
                Voucher Saya
              </span>
            </div>

            <Link
              to="/categories"
              className="gratoz-press px-4 py-2 rounded-full bg-white hover:bg-emerald-50/80 border border-[#0B7A4B]/55 text-[13px] font-extrabold text-[#045936] inline-flex items-center gap-1.5 shadow-2xs transition"
            >
              <Plus className="w-4 h-4 text-[#0B7A4B] stroke-[2.5]" />
              <span>Cari Promo Gratis</span>
            </Link>
          </div>

          {/* Signature Emerald Wave Hero Banner */}
          <section
            className="gratoz-pop relative overflow-hidden rounded-[22px] text-white px-9 py-6 min-h-[126px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.52)]"
            style={{
              background:
                'linear-gradient(118deg, #035937 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
            }}
          >
            <svg
              viewBox="0 0 840 128"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="vchWaveBright" x1="240" y1="0" x2="840" y2="128" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
                </linearGradient>
                <linearGradient id="vchWaveDeep" x1="0" y1="128" x2="480" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#023F27" stopOpacity="0.58" />
                  <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="vchGlowLeft" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(92 64) scale(130 92)">
                  <stop stopColor="#FFD23F" stopOpacity="0.24" />
                  <stop offset="1" stopColor="#FFD23F" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="840" height="128" fill="url(#vchGlowLeft)" />
              <path d="M0 90C128 112 248 76 382 98C522 120 662 62 840 28V128H0V90Z" fill="url(#vchWaveBright)" />
              <path d="M0 108C160 128 272 70 422 104C582 138 708 82 840 54V128H0V108Z" fill="#22C55E" fillOpacity="0.22" />
              <path d="M0 0H235C160 28 112 72 0 116V0Z" fill="url(#vchWaveDeep)" />
            </svg>

            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <div className="relative shrink-0">
                <div className="w-[70px] h-[70px] rounded-2xl bg-[#FFD23F] text-[#044B2F] flex items-center justify-center -rotate-6 shadow-[0_10px_20px_rgba(2,63,39,0.45)] border-2 border-white/80">
                  <Ticket className="w-9 h-9 stroke-[2.2]" />
                </div>
                <span className="absolute -top-1.5 -right-1.5 min-w-[26px] h-[26px] px-1.5 rounded-full bg-white text-[#044B2F] text-[12px] font-black flex items-center justify-center ring-2 ring-[#0A7B4D] shadow-xs">
                  {counts.active}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-[32px] font-extrabold leading-none tracking-tight text-white">
                  Voucher Saya
                </h1>
                <p className="text-[14.5px] text-emerald-50/95 leading-snug max-w-xl">
                  Tunjukkan QR ke petugas mitra saat menukarkan manfaat di lokasi.
                </p>
              </div>
            </div>

            <div className="relative z-10 shrink-0 mr-2 flex items-center gap-3">
              <div className="hidden lg:flex items-center gap-2">
                <div className="px-4 py-2 rounded-2xl bg-white/14 backdrop-blur-xs border border-white/20 text-center">
                  <p className="text-[22px] font-black text-white leading-none tabular-nums">
                    {counts.active}
                  </p>
                  <p className="text-[10.5px] font-bold text-emerald-50/90 mt-1">Aktif</p>
                </div>
                <div className="px-4 py-2 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 text-center">
                  <p className="text-[22px] font-black text-[#FFD23F] leading-none tabular-nums">
                    {counts.history}
                  </p>
                  <p className="text-[10.5px] font-bold text-emerald-50/90 mt-1">Riwayat</p>
                </div>
              </div>
            </div>
          </section>

          {/* Toolbar: Primary Tabs + Category Filters + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="bg-white p-1 rounded-full border border-slate-200/90 shadow-2xs inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => { setTab('active'); setCatFilter('all'); }}
                  className={`gratoz-press px-4 py-1.5 rounded-full text-[13px] font-extrabold cursor-pointer transition whitespace-nowrap ${
                    tab === 'active'
                      ? 'bg-[#045936] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-emerald-50/70'
                  }`}
                >
                  Aktif ({counts.active})
                </button>
                <button
                  type="button"
                  onClick={() => { setTab('history'); setCatFilter('all'); }}
                  className={`gratoz-press px-4 py-1.5 rounded-full text-[13px] font-extrabold cursor-pointer transition whitespace-nowrap ${
                    tab === 'history'
                      ? 'bg-[#045936] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-emerald-50/70'
                  }`}
                >
                  Riwayat ({counts.history})
                </button>
              </div>

              <span className="h-5 w-px bg-slate-300/80 hidden sm:inline-block" aria-hidden="true" />

              {(
                [
                  { id: 'all' as const, label: `Semua (${catCounts.all})`, Icon: null },
                  { id: 'food' as const, label: `FOOD (${catCounts.food})`, Icon: Utensils },
                  { id: 'fun' as const, label: `FUN (${catCounts.fun})`, Icon: Gamepad2 },
                ]
              ).map((pill) => {
                const active = catFilter === pill.id;
                const Icon = pill.Icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setCatFilter(pill.id)}
                    className={`gratoz-press px-3.5 py-1.5 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                      active
                        ? 'bg-[#EEFBF3] border border-[#0B7A4B]/60 text-[#045936] font-extrabold'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {Icon && <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#0B7A4B]' : 'text-slate-500'}`} />}
                    <span>{pill.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-[270px]">
              <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari promo, mitra, atau kode..."
                className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white border border-slate-200/90 text-[12.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>
          </div>

          {/* Main 2-Column Content */}
          <div className="grid grid-cols-[1fr_292px] gap-5 items-start">
            {/* Left: Perforated Voucher Ticket Cards */}
            <div className="min-w-0">
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <ListRowSkeleton key={i} />
                  ))}
                </div>
              ) : filteredVouchers.length === 0 ? (
                <div className="gratoz-pop bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3 shadow-2xs">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                    <Ticket className="w-7 h-7" />
                  </div>
                  <p className="font-extrabold text-slate-900">
                    {search.trim() || catFilter !== 'all'
                      ? 'Tidak ada voucher yang cocok dengan filter'
                      : tab === 'active'
                      ? 'Belum ada voucher aktif'
                      : 'Belum ada riwayat penukaran'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {search.trim() || catFilter !== 'all'
                      ? 'Coba ubah kata kunci pencarian atau pilih kategori Semua.'
                      : 'Jelajahi penawaran gratis dari kategori FOOD dan FUN sekarang.'}
                  </p>
                  {search.trim() || catFilter !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => { setSearch(''); setCatFilter('all'); }}
                      className="gratoz-press px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-extrabold cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  ) : (
                    <Link
                      to="/categories"
                      className="gratoz-press inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold"
                    >
                      Cari Penawaran Gratis
                    </Link>
                  )}
                </div>
              ) : (
                <div key={`${tab}-${catFilter}`} className="gratoz-page-enter space-y-3">
                  {filteredVouchers.map((v) => {
                    const st = STATUS_BADGES[v.status] || { label: v.status, cls: 'bg-slate-100 text-slate-700' };
                    const isActiveVoucher = v.status === 'active';
                    const isBonus = Boolean(v.offer?.requires_purchase);
                    const expiring = isActiveVoucher && isExpiringSoon(v.expires_at);
                    const catSlug = v.offer?.category?.slug || 'food';
                    const isFun = catSlug === 'fun';

                    return (
                      <Link
                        key={v.id}
                        to={`/vouchers/${v.uid || v.id}`}
                        className={`group relative bg-white rounded-[20px] border transition flex items-stretch overflow-hidden ${
                          isActiveVoucher
                            ? 'border-emerald-200/90 hover:border-[#0B7A4B] shadow-[0_4px_16px_-10px_rgba(4,75,47,0.22)] hover:shadow-[0_10px_24px_-12px_rgba(4,75,47,0.3)]'
                            : 'border-slate-200/85 opacity-92 hover:opacity-100 hover:border-slate-300'
                        }`}
                      >
                        {/* Left Colored Accent Stripe */}
                        <span
                          aria-hidden="true"
                          className={`w-1.5 shrink-0 ${
                            !isActiveVoucher
                              ? 'bg-slate-300'
                              : isBonus
                              ? 'bg-amber-400'
                              : 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43]'
                          }`}
                        />

                        {/* Main Ticket Body */}
                        <div className="flex-1 min-w-0 p-3.5 flex items-center gap-4">
                          {/* Photo Thumbnail with Category Tag */}
                          <div className="relative w-[108px] h-[92px] rounded-2xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200/70">
                            <img
                              src={v.offer?.image_url || getOfferFallbackSvg(catSlug, v.offer?.title)}
                              alt={v.offer?.title}
                              onError={(e) => {
                                e.currentTarget.src = getOfferFallbackSvg(catSlug, v.offer?.title);
                              }}
                              className={`w-full h-full object-cover ${!isActiveVoucher ? 'grayscale-[30%]' : 'group-hover:scale-[1.03] transition-transform duration-300'}`}
                            />
                            <span
                              className={`absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wide shadow-xs ${
                                isBonus ? 'bg-[#F59E0B] text-white' : 'bg-[#0B7A4B] text-white'
                              }`}
                            >
                              {v.offer?.badge_text || 'GRATIS'}
                            </span>
                          </div>

                          {/* Voucher Details */}
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  isFun
                                    ? 'bg-emerald-50 text-[#0B7A4B] border border-emerald-200/70'
                                    : 'bg-[#EEFBF3] text-[#045936] border border-emerald-200/70'
                                }`}
                              >
                                {isFun ? <Gamepad2 className="w-3 h-3" /> : <Utensils className="w-3 h-3" />}
                                {(v.offer?.category?.name || catSlug).toUpperCase()}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${st.cls}`}>
                                {st.label}
                              </span>
                              {expiring && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-extrabold">
                                  <Clock className="w-3 h-3" />
                                  Segera Berakhir
                                </span>
                              )}
                            </div>

                            <h3 className="font-black text-[16px] text-slate-950 truncate leading-snug">
                              {v.offer?.title}
                            </h3>

                            <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                              <Store className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                              <span className="truncate">
                                {v.partner?.name} • {v.offer?.benefit_label}
                              </span>
                            </p>

                            <div className="flex items-center gap-3 flex-wrap pt-0.5">
                              {v.reservation_slot ? (
                                <span className="text-[11.5px] font-bold text-[#045936] inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-[#0B7A4B]" />
                                  {formatDateId(v.reservation_date)} • {v.reservation_slot}
                                </span>
                              ) : (
                                <span className="text-[11.5px] text-slate-500 inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  Berlaku hingga {formatDateTimeId(v.expires_at)}
                                </span>
                              )}

                              {v.voucher_code && (
                                <button
                                  type="button"
                                  onClick={(e) => copyCode(e, v.voucher_code)}
                                  title="Salin kode voucher"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-emerald-50 border border-slate-200/80 text-[11px] font-mono font-bold text-slate-700 hover:text-[#044B2F] cursor-pointer transition"
                                >
                                  <span>{v.voucher_code}</span>
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Perforated Tear Divider with Semi-Circle Notches */}
                        <div className="relative w-0 flex items-center justify-center shrink-0" aria-hidden="true">
                          <span className="absolute -top-2.5 w-5 h-5 rounded-full bg-[#F7FAF8] border border-slate-200/80" />
                          <span className="h-[calc(100%-26px)] border-l-[1.5px] border-dashed border-slate-300/90" />
                          <span className="absolute -bottom-2.5 w-5 h-5 rounded-full bg-[#F7FAF8] border border-slate-200/80" />
                        </div>

                        {/* Right QR Action Stub */}
                        <div
                          className={`w-[122px] shrink-0 px-3 py-3 flex flex-col items-center justify-center text-center gap-1.5 transition ${
                            isActiveVoucher
                              ? 'bg-[#F4FCF7] group-hover:bg-[#E7F7EE]'
                              : 'bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                              isActiveVoucher
                                ? 'bg-white border border-emerald-200 text-[#0B7A4B] shadow-2xs'
                                : 'bg-white border border-slate-200 text-slate-400'
                            }`}
                          >
                            {isActiveVoucher ? (
                              <QrCode className="w-6 h-6" />
                            ) : (
                              <CheckCircle2 className="w-6 h-6" />
                            )}
                          </div>
                          <span
                            className={`text-[11px] font-extrabold leading-tight inline-flex items-center gap-0.5 ${
                              isActiveVoucher ? 'text-[#045936]' : 'text-slate-500'
                            }`}
                          >
                            {isActiveVoucher ? 'Buka QR' : 'Lihat Detail'}
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Sticky Sidebar */}
            <aside className="space-y-4 lg:sticky lg:top-24">
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                <h2 className="text-[14.5px] font-extrabold text-slate-900">
                  Ringkasan Voucher
                </h2>
                <div className="space-y-2.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => { setTab('active'); setCatFilter('all'); }}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <Ticket className="w-4.5 h-4.5 text-[#0B7A4B]" />
                      Voucher Aktif
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#0B7A4B] font-extrabold text-xs text-center">
                      {counts.active}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setTab('history'); setCatFilter('all'); }}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <Clock className="w-4.5 h-4.5 text-slate-500" />
                      Riwayat Penukaran
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs text-center">
                      {counts.history}
                    </span>
                  </button>

                  <div className="pt-2 border-t border-slate-100 space-y-2 text-[12px]">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Utensils className="w-3.5 h-3.5 text-[#0B7A4B]" />
                        FOOD ({tab === 'active' ? 'Aktif' : 'Riwayat'})
                      </span>
                      <span className="font-extrabold text-slate-900">{catCounts.food}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Gamepad2 className="w-3.5 h-3.5 text-[#0B7A4B]" />
                        FUN ({tab === 'active' ? 'Aktif' : 'Riwayat'})
                      </span>
                      <span className="font-extrabold text-slate-900">{catCounts.fun}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[13px] font-extrabold text-[#045936]">
                    Total Voucher
                  </span>
                  <span className="min-w-[34px] px-3 py-0.5 rounded-full bg-[#045936] text-white font-extrabold text-xs text-center">
                    {counts.active + counts.history}
                  </span>
                </div>
              </div>

              {/* Quick Redemption Guide */}
              <div className="rounded-2xl bg-[#FFF9E6] border border-[#F5E3AC]/90 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <h3 className="text-[13.5px] font-extrabold text-slate-900">Cara Pakai Voucher:</h3>
                    <ol className="text-[12px] text-slate-700 leading-snug space-y-1 list-decimal pl-4">
                      <li>Pilih voucher lalu klik <strong>Buka QR</strong>.</li>
                      <li>Tunjukkan kode QR ke kasir/petugas mitra.</li>
                      <li>Nikmati manfaat gratis sesuai jadwal berlaku.</li>
                    </ol>
                  </div>
                </div>
                <Link
                  to="/categories"
                  className="gratoz-press w-full py-2.5 px-4 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/70 text-[#045936] text-[13px] font-extrabold flex items-center justify-center transition"
                >
                  Jelajahi Promo Gratis
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </PullToRefresh>
    );
  }

  // MOBILE VIEW (Aligned with Desktop perforated-ticket GRATOZ design)
  return (
    <PullToRefresh onRefresh={reloadVouchers} className="flex-1 bg-[#F7FAF8] w-full flex flex-col">
      <div className="w-full max-w-lg mx-auto flex-1 flex flex-col px-3.5 py-3 space-y-3 pb-6">
        {/* Signature Emerald Wave Hero Banner (Mobile) */}
        <section
          className="gratoz-pop relative overflow-hidden rounded-[20px] text-white px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_10px_22px_-12px_rgba(4,75,47,0.5)]"
          style={{
            background:
              'linear-gradient(118deg, #035937 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
          }}
        >
          <svg
            viewBox="0 0 420 110"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="vchMobWaveBright" x1="120" y1="0" x2="420" y2="110" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
              </linearGradient>
              <linearGradient id="vchMobWaveDeep" x1="0" y1="110" x2="240" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#023F27" stopOpacity="0.58" />
                <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="vchMobGlowLeft" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 55) scale(80 60)">
                <stop stopColor="#FFD23F" stopOpacity="0.24" />
                <stop offset="1" stopColor="#FFD23F" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="420" height="110" fill="url(#vchMobGlowLeft)" />
            <path d="M0 78C68 96 132 64 198 84C268 104 334 54 420 26V110H0V78Z" fill="url(#vchMobWaveBright)" />
            <path d="M0 94C84 110 142 60 218 90C298 120 356 72 420 48V110H0V94Z" fill="#22C55E" fillOpacity="0.22" />
            <path d="M0 0H125C86 24 60 62 0 100V0Z" fill="url(#vchMobWaveDeep)" />
          </svg>

          <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="w-12 h-12 rounded-xl bg-[#FFD23F] text-[#044B2F] flex items-center justify-center -rotate-6 shadow-[0_8px_16px_rgba(2,63,39,0.42)] border-2 border-white/80">
                <Ticket className="w-6 h-6 stroke-[2.2]" />
              </div>
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-white text-[#044B2F] text-[10px] font-black flex items-center justify-center ring-2 ring-[#0A7B4D] shadow-xs tabular-nums">
                {counts.active}
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="text-[18px] font-extrabold leading-tight tracking-tight text-white">
                Voucher Saya
              </h1>
              <p className="text-[10.5px] text-emerald-50/95 leading-snug mt-0.5 line-clamp-2">
                Tunjukkan QR ke kasir mitra saat penukaran.
              </p>
            </div>
          </div>

          <div className="relative z-10 shrink-0 flex flex-col gap-1">
            <div className="px-2.5 py-1 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 text-center min-w-[54px]">
              <p className="text-[13px] font-black text-white leading-none tabular-nums">
                {counts.active}
              </p>
              <p className="text-[8.5px] font-bold text-emerald-50/90 mt-0.5">Aktif</p>
            </div>
            <div className="px-2.5 py-1 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 text-center min-w-[54px]">
              <p className="text-[13px] font-black text-[#FFD23F] leading-none tabular-nums">
                {counts.history}
              </p>
              <p className="text-[8.5px] font-bold text-emerald-50/90 mt-0.5">Riwayat</p>
            </div>
          </div>
        </section>

        {/* Primary Tabs (Aktif / Riwayat) */}
        <div className="bg-white p-1 rounded-full border border-slate-200/90 shadow-2xs grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => { setTab('active'); setCatFilter('all'); }}
            className={`gratoz-press py-2 px-3 rounded-full text-xs font-extrabold cursor-pointer transition whitespace-nowrap ${
              tab === 'active'
                ? 'bg-[#045936] text-white shadow-xs'
                : 'text-slate-700 hover:bg-emerald-50/70'
            }`}
          >
            Aktif ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => { setTab('history'); setCatFilter('all'); }}
            className={`gratoz-press py-2 px-3 rounded-full text-xs font-extrabold cursor-pointer transition whitespace-nowrap ${
              tab === 'history'
                ? 'bg-[#045936] text-white shadow-xs'
                : 'text-slate-700 hover:bg-emerald-50/70'
            }`}
          >
            Riwayat ({counts.history})
          </button>
        </div>

        {/* Category Filter Pills (All 3 fit evenly on mobile) */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'all' as const, label: `Semua (${catCounts.all})`, Icon: null },
              { id: 'food' as const, label: `FOOD (${catCounts.food})`, Icon: Utensils },
              { id: 'fun' as const, label: `FUN (${catCounts.fun})`, Icon: Gamepad2 },
            ]
          ).map((pill) => {
            const active = catFilter === pill.id;
            const Icon = pill.Icon;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCatFilter(pill.id)}
                className={`gratoz-press py-1.5 px-2 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  active
                    ? 'bg-[#EEFBF3] border border-[#0B7A4B]/60 text-[#045936] font-extrabold shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {Icon && <Icon className={`w-3 h-3 shrink-0 ${active ? 'text-[#0B7A4B]' : 'text-slate-500'}`} />}
                <span className="truncate">{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari promo, mitra, atau kode..."
            className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
          />
        </div>

        {/* Perforated Voucher Ticket List */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <ListRowSkeleton key={i} />
            ))}
          </div>
        ) : filteredVouchers.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-4">
            <div className="gratoz-pop w-full bg-white border border-slate-200 text-center space-y-2.5 shadow-2xs rounded-2xl p-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                <Ticket className="w-6 h-6" />
              </div>
              <p className="font-extrabold text-sm text-slate-900">
                {search.trim() || catFilter !== 'all'
                  ? 'Tidak ada voucher yang cocok'
                  : tab === 'active'
                  ? 'Belum ada voucher aktif'
                  : 'Belum ada riwayat penukaran'}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {search.trim() || catFilter !== 'all'
                  ? 'Coba ubah kata kunci pencarian atau pilih kategori Semua.'
                  : 'Jelajahi penawaran gratis dari kategori FOOD dan FUN sekarang.'}
              </p>
              {search.trim() || catFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setCatFilter('all'); }}
                  className="gratoz-press px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-extrabold cursor-pointer"
                >
                  Reset Filter
                </button>
              ) : (
                <Link
                  to="/categories"
                  className="gratoz-press inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold"
                >
                  Cari Penawaran Gratis
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div key={`${tab}-${catFilter}`} className="gratoz-page-enter space-y-2.5">
            {filteredVouchers.map((v) => {
              const st = STATUS_BADGES[v.status] || { label: v.status, cls: 'bg-slate-100 text-slate-700' };
              const isActiveVoucher = v.status === 'active';
              const isBonus = Boolean(v.offer?.requires_purchase);
              const expiring = isActiveVoucher && isExpiringSoon(v.expires_at);
              const catSlug = v.offer?.category?.slug || 'food';
              const isFun = catSlug === 'fun';

              return (
                <Link
                  key={v.id}
                  to={`/vouchers/${v.uid || v.id}`}
                  className={`group relative bg-white rounded-[18px] border transition flex items-stretch overflow-hidden ${
                    isActiveVoucher
                      ? 'border-emerald-200/90 hover:border-[#0B7A4B] shadow-[0_4px_14px_-10px_rgba(4,75,47,0.24)]'
                      : 'border-slate-200/85 opacity-92 hover:opacity-100'
                  }`}
                >
                  {/* Left Colored Accent Stripe */}
                  <span
                    aria-hidden="true"
                    className={`w-1 shrink-0 ${
                      !isActiveVoucher
                        ? 'bg-slate-300'
                        : isBonus
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43]'
                    }`}
                  />

                  {/* Main Ticket Body */}
                  <div className="flex-1 min-w-0 p-2.5 flex items-center gap-2.5">
                    <div className="relative w-[70px] h-[78px] rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200/70">
                      <img
                        src={v.offer?.image_url || getOfferFallbackSvg(catSlug, v.offer?.title)}
                        alt={v.offer?.title}
                        onError={(e) => {
                          e.currentTarget.src = getOfferFallbackSvg(catSlug, v.offer?.title);
                        }}
                        className={`w-full h-full object-cover ${!isActiveVoucher ? 'grayscale-[30%]' : ''}`}
                      />
                      <span
                        className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wide shadow-xs ${
                          isBonus ? 'bg-[#F59E0B] text-white' : 'bg-[#0B7A4B] text-white'
                        }`}
                      >
                        {v.offer?.badge_text || 'GRATIS'}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[#EEFBF3] text-[#045936] border border-emerald-200/70">
                          {isFun ? <Gamepad2 className="w-2.5 h-2.5" /> : <Utensils className="w-2.5 h-2.5" />}
                          {(v.offer?.category?.name || catSlug).toUpperCase()}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${st.cls}`}>
                          {st.label}
                        </span>
                        {expiring && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[9px] font-extrabold">
                            <Clock className="w-2.5 h-2.5" />
                            Segera
                          </span>
                        )}
                      </div>

                      <h3 className="font-black text-[13px] text-slate-950 truncate leading-snug pt-0.5">
                        {v.offer?.title}
                      </h3>

                      <p className="text-[10.5px] text-slate-700 font-semibold flex items-center gap-1 truncate">
                        <Store className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">
                          {v.partner?.name} • {v.offer?.benefit_label}
                        </span>
                      </p>

                      {v.reservation_slot ? (
                        <p className="text-[10px] font-bold text-[#045936] flex items-center gap-1 truncate">
                          <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                          <span className="truncate">
                            {formatDateId(v.reservation_date)} • {v.reservation_slot}
                          </span>
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                          <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">Berlaku hingga {formatDateTimeId(v.expires_at)}</span>
                        </p>
                      )}

                      {v.voucher_code && (
                        <button
                          type="button"
                          onClick={(e) => copyCode(e, v.voucher_code)}
                          title="Salin kode voucher"
                          className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-emerald-50 border border-slate-200/80 text-[9.5px] font-mono font-bold text-slate-700 hover:text-[#044B2F] cursor-pointer transition max-w-full"
                        >
                          <span className="truncate">{v.voucher_code}</span>
                          <Copy className="w-2.5 h-2.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Perforated Tear Divider with Semi-Circle Notches */}
                  <div className="relative w-0 flex items-center justify-center shrink-0" aria-hidden="true">
                    <span className="absolute -top-2 w-4 h-4 rounded-full bg-[#F7FAF8] border border-slate-200/80" />
                    <span className="h-[calc(100%-20px)] border-l-[1.5px] border-dashed border-slate-300/90" />
                    <span className="absolute -bottom-2 w-4 h-4 rounded-full bg-[#F7FAF8] border border-slate-200/80" />
                  </div>

                  {/* Right QR Action Stub */}
                  <div
                    className={`w-[62px] shrink-0 px-1.5 py-2 flex flex-col items-center justify-center text-center gap-1 transition ${
                      isActiveVoucher ? 'bg-[#F4FCF7] group-hover:bg-[#E7F7EE]' : 'bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isActiveVoucher
                          ? 'bg-white border border-emerald-200 text-[#0B7A4B] shadow-2xs'
                          : 'bg-white border border-slate-200 text-slate-400'
                      }`}
                    >
                      {isActiveVoucher ? (
                        <QrCode className="w-4.5 h-4.5" />
                      ) : (
                        <CheckCircle2 className="w-4.5 h-4.5" />
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-extrabold leading-tight inline-flex items-center gap-0.5 ${
                        isActiveVoucher ? 'text-[#045936]' : 'text-slate-500'
                      }`}
                    >
                      {isActiveVoucher ? 'Buka QR' : 'Detail'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Compact Summary & Cara Pakai Guide Card */}
        <div className="rounded-2xl bg-[#FFF9E6] border border-[#F5E3AC]/90 p-3.5 space-y-2.5 mt-1">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <h2 className="text-xs font-extrabold text-slate-900">Cara Pakai Voucher:</h2>
              <ol className="text-[11px] text-slate-700 leading-snug space-y-0.5 list-decimal pl-4">
                <li>Ketuk kartu voucher lalu pilih <strong>Buka QR</strong>.</li>
                <li>Tunjukkan kode QR ke kasir/petugas mitra.</li>
                <li>Nikmati manfaat gratis sesuai jadwal berlaku.</li>
              </ol>
            </div>
          </div>
          <Link
            to="/categories"
            className="gratoz-press w-full py-2 px-4 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/70 text-[#045936] text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-[#0B7A4B] stroke-[2.5]" />
            <span>Jelajahi Promo Gratis</span>
          </Link>
        </div>
      </div>
    </PullToRefresh>
  );
}
