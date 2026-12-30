import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Layers,
  MapPin,
  MoreVertical,
  Navigation,
  RefreshCw,
  Star,
  Ticket,
  User as UserIcon,
  Utensils,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FoodGlyph, FunTicketsGlyph } from '../components/CategoryIcon';
import { ClaimSuccessView } from '../components/ClaimSuccessView';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Voucher } from '../types/gratoz';
import { formatDateId, formatDateTimeId, getOfferFallbackSvg } from '../utils/format';

export function VoucherQrPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobileView } = useAuth();
  const { showToast } = useToast();
  const justClaimed = Boolean((location.state as { justClaimed?: boolean } | null)?.justClaimed);

  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [refreshingQr, setRefreshingQr] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const mapSectionRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest<{ voucher: Voucher }>(`/vouchers/${id}`);
        if (active) {
          setVoucher(res.voucher);
          if (res.voucher.uid && id !== res.voucher.uid) {
            navigate(`/vouchers/${res.voucher.uid}`, { replace: true, state: location.state });
          }
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Voucher tidak ditemukan', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  // Countdown timer for dynamic QR (Blueprint Section 8: anti-screenshot dynamic QR)
  useEffect(() => {
    if (!voucher?.qr_expires_at) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(voucher.qr_expires_at).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [voucher?.qr_expires_at]);

  const handleRefreshQr = async () => {
    if (!voucher) return;
    setRefreshingQr(true);
    try {
      const voucherKey = voucher.uid || voucher.id;
      const res = await apiRequest<{ qr_token: string; qr_expires_at: string; message: string }>(
        `/vouchers/${voucherKey}/refresh-qr`,
        { method: 'POST' }
      );
      setVoucher((prev) =>
        prev ? { ...prev, qr_token: res.qr_token, qr_expires_at: res.qr_expires_at } : prev
      );
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui QR', 'error');
    } finally {
      setRefreshingQr(false);
    }
  };

  const handleCancel = async () => {
    if (!voucher) return;
    setMenuOpen(false);
    try {
      const voucherKey = voucher.uid || voucher.id;
      const res = await apiRequest<{ message: string; voucher: Voucher }>(
        `/vouchers/${voucherKey}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: 'Dibatalkan oleh member melalui aplikasi.' }),
        }
      );
      setVoucher(res.voucher);
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan voucher', 'error');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucher) return;
    setSubmittingReview(true);
    try {
      const voucherKey = voucher.uid || voucher.id;
      const res = await apiRequest<{ message: string; review: { id: number; rating: number; comment: string | null } }>(
        `/vouchers/${voucherKey}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ rating, comment }),
        }
      );
      setVoucher((prev) => (prev ? { ...prev, review: res.review } : prev));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulasan', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    showToast(`Kode ${code} disalin!`, 'success');
  };

  const handleToggleMap = () => {
    setShowMap((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
      return next;
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="h-96 rounded-3xl bg-white border border-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!voucher) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <p className="font-extrabold text-lg text-slate-900">Voucher tidak ditemukan</p>
        <Link to="/vouchers" className="gratoz-press inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold shadow-sm">
          ← Kembali ke Voucher Saya
        </Link>
      </div>
    );
  }

  const isActiveOrPending = voucher.status === 'active' || voucher.status === 'pending';

  if (justClaimed) {
    return (
      <ClaimSuccessView
        voucher={voucher}
        secondsLeft={isActiveOrPending ? secondsLeft : undefined}
        refreshingQr={refreshingQr}
        onRefreshQr={isActiveOrPending ? handleRefreshQr : undefined}
        onBack={() => navigate(-1)}
        onCopyCode={handleCopyCode}
        compactHeader={isMobileView}
        desktop={!isMobileView}
      />
    );
  }

  const offer = voucher.offer;
  const isFun = offer?.category?.slug === 'fun';
  const partnerName = voucher.partner?.name || offer?.partner?.name || 'Mitra GRATOZ';
  const partnerLogo = voucher.partner?.logo_url || offer?.partner?.logo_url;
  const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
  const branch = voucher.branch;
  const locationLabel = branch
    ? `${partnerName} – ${branch.district || branch.city}`
    : partnerName;

  const statusPill =
    voucher.status === 'active'
      ? { label: 'Aktif', cls: 'bg-[#FFD23F] text-slate-950', icon: Clock }
      : voucher.status === 'pending'
      ? { label: 'Menunggu', cls: 'bg-amber-200 text-amber-950', icon: Clock }
      : voucher.status === 'used'
      ? { label: 'Digunakan', cls: 'bg-emerald-100 text-[#044B2F]', icon: CheckCircle2 }
      : voucher.status === 'cancelled'
      ? { label: 'Dibatalkan', cls: 'bg-rose-100 text-rose-700', icon: XCircle }
      : voucher.status === 'no_show'
      ? { label: 'No-Show', cls: 'bg-rose-100 text-rose-700', icon: XCircle }
      : { label: 'Kedaluwarsa', cls: 'bg-slate-200 text-slate-700', icon: Clock };
  const StatusIcon = statusPill.icon;

  const termsList =
    offer?.terms && offer.terms.length > 0
      ? offer.terms
      : [
          'Voucher hanya berlaku untuk Anda (tidak dapat dipindahtangankan).',
          'Tunjukkan QR kepada petugas untuk verifikasi.',
          `Berlaku di ${branch?.name || partnerName} sesuai periode dan jam yang ditentukan.`,
          `Maksimal ${offer?.claim_limit_per_member ?? 1} voucher per member per program.`,
        ];

  const qrCardEl = (
    <div className="gratoz-pop bg-white rounded-3xl border border-emerald-100/90 shadow-sm p-3.5 sm:p-5 space-y-4">
      {/* Top Row: Category Badge + Yellow Status Pill */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-extrabold text-white inline-flex items-center gap-1.5 ${
            isFun ? 'bg-violet-600' : 'bg-[#0B7A4B]'
          }`}
        >
          {isFun ? (
            <FunTicketsGlyph className="w-3.5 h-3.5" cutoutColor="#7C3AED" />
          ) : (
            <FoodGlyph className="w-3.5 h-3.5" />
          )}
          <span>Voucher {offer?.category?.name || (isFun ? 'FUN' : 'FOOD')}</span>
        </span>

        <span
          className={`px-3 py-1 rounded-full text-[11.5px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs ${statusPill.cls}`}
        >
          <StatusIcon className="w-3.5 h-3.5 stroke-[2.4]" />
          <span>{statusPill.label}</span>
        </span>
      </div>

      {/* Product Photo + Info */}
      <div className="flex items-center gap-3">
        <div className="relative w-[124px] h-[92px] rounded-xl overflow-hidden bg-slate-100 shrink-0 shadow-2xs">
          <img
            src={offer?.image_url || getOfferFallbackSvg(offer?.category?.slug, offer?.title)}
            alt={offer?.title || 'Penawaran GRATOZ'}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer?.category?.slug, offer?.title);
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-1.5 left-1.5 w-9 h-9 rounded-lg bg-white shadow-md border border-slate-100 flex items-center justify-center p-0.5 overflow-hidden">
            {partnerLogo ? (
              <img src={partnerLogo} alt={partnerName} className="w-full h-full object-contain rounded" />
            ) : (
              <span
                className={`text-[7px] leading-[1.05] font-black text-center line-clamp-2 ${
                  isFun ? 'text-violet-700' : 'text-[#8B4513]'
                }`}
              >
                {shortPartner}
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="font-extrabold text-[15.5px] leading-snug text-[#044B2F] line-clamp-2">
            {offer?.title}
          </h1>
          <p className="flex items-center gap-1 text-[10.5px] text-slate-700 min-w-0">
            <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </p>
          <p className="flex items-center gap-1 text-[10px] text-slate-600">
            <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
            <span>s.d. {formatDateId(voucher.expires_at)}</span>
          </p>
          <p className="flex items-center gap-1 text-[10px] text-slate-600">
            <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
            <span className="truncate">
              {voucher.reservation_slot
                ? `Slot: ${voucher.reservation_slot}`
                : `Jam Pengambilan: ${offer?.time_window_label || '10:00 - 21:00'}`}
            </span>
          </p>
        </div>
      </div>

      {/* QR Code Area */}
      {isActiveOrPending ? (
        <div className="flex flex-col items-center space-y-3 pt-1">
          <div className="relative flex items-center justify-center">
            {/* Left golden burst rays */}
            <svg width="24" height="46" viewBox="0 0 24 46" fill="none" className="text-[#FFD23F] mr-2 shrink-0" aria-hidden="true">
              <path d="M18 10L5 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M16 23H3" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M18 36L5 42" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            </svg>

            <div
              className={`relative p-3 rounded-2xl bg-white border-2 shadow-sm transition ${
                secondsLeft === 0 ? 'border-rose-300 opacity-45' : 'border-[#0B7A4B]'
              }`}
            >
              <QRCodeSVG value={voucher.qr_token} size={isMobileView ? 156 : 172} level="H" />
              {/* Center GRATOZ Green-Gold G emblem */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center ring-2 ring-white">
                  <svg width="26" height="26" viewBox="0 0 40 40" fill="none">
                    <path
                      d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
                      fill="#044B2F"
                    />
                    <path
                      d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2V18.2Z"
                      fill="#F5B700"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Right golden burst rays */}
            <svg width="24" height="46" viewBox="0 0 24 46" fill="none" className="text-[#FFD23F] ml-2 shrink-0" aria-hidden="true">
              <path d="M6 10L19 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M8 23H21" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M6 36L19 42" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
          </div>

          {/* Dynamic QR Countdown & Refresh */}
          <div className="flex items-center gap-2 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
            <span className="text-slate-500">
              {secondsLeft === 0 ? 'QR kedaluwarsa' : 'QR berlaku'}
            </span>
            <span
              className={`font-mono font-extrabold ${
                secondsLeft === 0 ? 'text-rose-600' : secondsLeft < 60 ? 'text-amber-600' : 'text-[#044B2F]'
              }`}
            >
              {formatTimer(secondsLeft)}
            </span>
            <button
              type="button"
              onClick={handleRefreshQr}
              disabled={refreshingQr}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] font-bold cursor-pointer transition"
            >
              <RefreshCw className={`w-3 h-3 ${refreshingQr ? 'animate-spin' : ''}`} />
              <span>Perbarui</span>
            </button>
          </div>

          {/* Centered Mint Kode Voucher Pill */}
          <button
            type="button"
            onClick={() => handleCopyCode(voucher.voucher_code)}
            className="gratoz-press w-full max-w-[300px] py-2 px-5 rounded-full bg-[#E6F5EE] hover:bg-[#D8EFE4] flex items-center justify-center gap-3 cursor-pointer transition"
          >
            <div className="text-center leading-tight">
              <p className="text-[9.5px] font-medium text-slate-600">Kode Voucher</p>
              <p className="font-mono font-extrabold text-[15px] tracking-wider text-[#044B2F]">
                {voucher.voucher_code}
              </p>
            </div>
            <Copy className="w-4 h-4 text-[#044B2F] shrink-0" />
          </button>

          <p className="text-center text-xs font-semibold text-slate-700 leading-snug max-w-[260px]">
            Tunjukkan QR ini kepada petugas di mitra untuk mendapatkan manfaat gratis.
          </p>
        </div>
      ) : (
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 space-y-1.5">
          <CheckCircle2 className="w-8 h-8 text-[#0B7A4B] mx-auto" />
          <p className="font-extrabold text-slate-900 text-sm">
            Status Transaksi: {statusPill.label}
          </p>
          {voucher.verified_at && <p>Diverifikasi pada: {formatDateTimeId(voucher.verified_at)}</p>}
          {voucher.verification_note && (
            <p className="text-[#0B7A4B] font-semibold">Bukti Kasir: {voucher.verification_note}</p>
          )}
          {voucher.cancellation_reason && <p>Catatan: {voucher.cancellation_reason}</p>}
        </div>
      )}
    </div>
  );

  const infoStripEl = (
    <div className="rounded-2xl bg-[#ECF7F1] border border-emerald-100 py-2.5 px-2 grid grid-cols-4 divide-x divide-emerald-200/70 text-center">
      <div className="px-1 flex flex-col items-center gap-0.5 min-w-0">
        <Utensils className="w-4 h-4 text-[#044B2F]" />
        <span className="text-[9px] text-slate-500">Menu</span>
        <span className="text-[10.5px] font-extrabold text-slate-900 truncate max-w-full">
          {offer?.subcategory || 'Voucher'}
        </span>
      </div>
      <div className="px-1 flex flex-col items-center gap-0.5 min-w-0">
        <Layers className="w-4 h-4 text-[#044B2F]" />
        <span className="text-[9px] text-slate-500">Sisa Kuota</span>
        <span className="text-[10.5px] font-extrabold text-[#0B7A4B] truncate max-w-full">
          {offer?.quota_remaining ?? '-'} kuota
        </span>
      </div>
      <div className="px-1 flex flex-col items-center gap-0.5 min-w-0">
        <UserIcon className="w-4 h-4 text-[#044B2F]" />
        <span className="text-[9px] text-slate-500">Maks. Klaim</span>
        <span className="text-[10.5px] font-extrabold text-slate-900 truncate max-w-full">
          {offer?.claim_limit_per_member ?? 1}x/program
        </span>
      </div>
      <div className="px-1 flex flex-col items-center gap-0.5 min-w-0">
        <Clock className="w-4 h-4 text-[#044B2F]" />
        <span className="text-[9px] text-slate-500">Berlaku Hingga</span>
        <span className="text-[10px] font-extrabold text-slate-900 truncate max-w-full">
          {formatDateId(voucher.expires_at)}
        </span>
      </div>
    </div>
  );

  const termsCardEl = (
    <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 p-3.5 space-y-1.5">
      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
        <Info className="w-4 h-4 text-[#C27803] shrink-0" />
        <span>Syarat Penggunaan</span>
      </div>
      <ul className="space-y-1 text-[10.5px] text-slate-700 list-disc pl-6 leading-snug">
        {termsList.map((t, idx) => (
          <li key={idx}>{t}</li>
        ))}
      </ul>
    </div>
  );

  const actionButtonsEl = (
    <div className="grid grid-cols-2 gap-2.5">
      <Link
        to="/vouchers"
        className="gratoz-press py-3 px-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/55 text-[#044B2F] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs transition whitespace-nowrap"
      >
        <Ticket className="w-4 h-4 shrink-0" />
        <span>Kembali ke Voucher</span>
      </Link>
      <button
        type="button"
        onClick={handleToggleMap}
        className="gratoz-press py-3 px-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition whitespace-nowrap"
      >
        <Navigation className="w-4 h-4 shrink-0" />
        <span>{showMap ? 'Tutup Peta' : 'Lihat Lokasi Mitra'}</span>
      </button>
    </div>
  );

  if (!isMobileView) {
    return (
      <div className="max-w-6xl mx-auto w-full px-6 py-5 space-y-5 flex-1">
        {/* Desktop Sub-header: ← GRATOZ | Detail Voucher ... ⋮ */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/vouchers')}
              aria-label="Kembali ke Voucher Saya"
              className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
            </button>
            <div className="inline-flex flex-col items-center leading-none shrink-0">
              <span className="font-black text-[22px] tracking-tight text-[#044B2F]">GRATOZ</span>
              <svg width="78" height="9" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.2" strokeLinecap="round" />
              </svg>
            </div>
            <span className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />
            <span className="text-[16px] font-extrabold text-slate-900 truncate">Detail Voucher</span>
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Opsi voucher"
              className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-center text-slate-800 cursor-pointer transition"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            {menuOpen && (
              <div className="gratoz-dropdown absolute right-0 mt-1.5 w-52 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleCopyCode(voucher.voucher_code);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 text-left font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Salin Kode Voucher
                </button>
                {isActiveOrPending && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleRefreshQr();
                      }}
                      className="w-full px-3.5 py-2 hover:bg-slate-50 text-left font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#0B7A4B]" />
                      Perbarui QR Dinamis
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-full px-3.5 py-2 hover:bg-rose-50 text-left font-bold text-rose-600 flex items-center gap-2 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Batalkan Voucher
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Main Desktop Ticket Card matching Reference */}
        <div className="gratoz-pop rounded-3xl border border-emerald-100/90 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.18)] bg-gradient-to-b from-[#EAF7F0] via-white to-white overflow-hidden">
          <div className="p-6 xl:p-7 grid grid-cols-12 gap-7 items-center">
            {/* Left 8 cols: Badges + Photo/Info + 4-col Mint Strip */}
            <div className="col-span-8 pr-6 border-r border-slate-200/80 space-y-5 min-w-0">
              {/* Top badge row */}
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`px-4 py-1.5 rounded-full text-[13px] font-extrabold text-white inline-flex items-center gap-2 shadow-2xs ${
                    isFun ? 'bg-violet-600' : 'bg-[#0B7A4B]'
                  }`}
                >
                  {isFun ? (
                    <FunTicketsGlyph className="w-4 h-4" cutoutColor="#7C3AED" />
                  ) : (
                    <FoodGlyph className="w-4 h-4" />
                  )}
                  <span>Voucher {offer?.category?.name || (isFun ? 'FUN' : 'FOOD')}</span>
                </span>

                <span
                  className={`px-4 py-1.5 rounded-full text-[14px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs ${statusPill.cls}`}
                >
                  <StatusIcon className="w-4 h-4 stroke-[2.4]" />
                  <span>{statusPill.label}</span>
                </span>
              </div>

              {/* Photo + Info row */}
              <div className="flex items-center gap-6">
                <div className="relative w-[240px] h-[160px] rounded-2xl overflow-hidden bg-slate-100 shrink-0 shadow-sm">
                  <img
                    src={offer?.image_url || getOfferFallbackSvg(offer?.category?.slug, offer?.title)}
                    alt={offer?.title || 'Penawaran GRATOZ'}
                    onError={(e) => {
                      e.currentTarget.src = getOfferFallbackSvg(offer?.category?.slug, offer?.title);
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2.5 left-2.5 w-14 h-14 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                    {partnerLogo ? (
                      <img src={partnerLogo} alt={partnerName} className="w-full h-full object-contain rounded-lg" />
                    ) : (
                      <span
                        className={`text-[9px] leading-[1.05] font-black text-center line-clamp-2 ${
                          isFun ? 'text-violet-700' : 'text-[#8B4513]'
                        }`}
                      >
                        {shortPartner}
                      </span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <h1 className="font-extrabold text-[30px] leading-tight text-[#044B2F] line-clamp-2">
                    {offer?.title}
                  </h1>
                  <p className="flex items-center gap-2 text-[14.5px] text-slate-800 font-medium min-w-0">
                    <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">{locationLabel}</span>
                  </p>
                  <p className="flex items-center gap-2 text-[14.5px] text-slate-700">
                    <Calendar className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    <span>s.d. {formatDateId(voucher.expires_at)}</span>
                  </p>
                  <p className="flex items-center gap-2 text-[14.5px] text-slate-700">
                    <Clock className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">
                      {voucher.reservation_slot
                        ? `Slot: ${voucher.reservation_slot}`
                        : `Jam Pengambilan: ${offer?.time_window_label || '10:00 - 21:00'}`}
                    </span>
                  </p>
                </div>
              </div>

              {/* 4-Column Mint Info Strip */}
              <div className="rounded-2xl bg-[#E8F6EE] border border-emerald-100 py-3.5 px-3 grid grid-cols-4 divide-x divide-emerald-200/80 text-center">
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Utensils className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Menu</span>
                  <span className="text-[13.5px] font-extrabold text-slate-900 truncate max-w-full">
                    {offer?.subcategory || 'Voucher'}
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Layers className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Sisa Kuota</span>
                  <span className="text-[13.5px] font-extrabold text-[#0B7A4B] truncate max-w-full">
                    {offer?.quota_remaining ?? '-'} kuota
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <UserIcon className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Maks. Klaim</span>
                  <span className="text-[13.5px] font-extrabold text-slate-900 truncate max-w-full">
                    {offer?.claim_limit_per_member ?? 1}x/program
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Clock className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Berlaku Hingga</span>
                  <span className="text-[13.5px] font-extrabold text-slate-900 truncate max-w-full">
                    {formatDateId(voucher.expires_at)}
                  </span>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Large QR Code + Mint Code Pill */}
            <div className="col-span-4 flex flex-col items-center justify-center space-y-3.5">
              {isActiveOrPending ? (
                <>
                  <div className="relative flex items-center justify-center">
                    <svg width="26" height="56" viewBox="0 0 24 46" fill="none" className="text-[#FFD23F] mr-2.5 shrink-0" aria-hidden="true">
                      <path d="M18 10L5 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M16 23H3" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M18 36L5 42" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    </svg>

                    <div
                      className={`relative p-3.5 rounded-3xl bg-white border-[2.5px] shadow-md transition ${
                        secondsLeft === 0 ? 'border-rose-300 opacity-45' : 'border-[#0B7A4B]'
                      }`}
                    >
                      <QRCodeSVG value={voucher.qr_token} size={186} level="H" />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center ring-2 ring-white">
                          <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
                            <path
                              d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
                              fill="#044B2F"
                            />
                            <path
                              d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2V18.2Z"
                              fill="#F5B700"
                            />
                          </svg>
                        </div>
                      </div>
                    </div>

                    <svg width="26" height="56" viewBox="0 0 24 46" fill="none" className="text-[#FFD23F] ml-2.5 shrink-0" aria-hidden="true">
                      <path d="M6 10L19 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M8 23H21" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M6 36L19 42" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    </svg>
                  </div>

                  {/* Mint Kode Voucher Pill */}
                  <button
                    type="button"
                    onClick={() => handleCopyCode(voucher.voucher_code)}
                    className="gratoz-press w-full max-w-[290px] py-2.5 px-5 rounded-full bg-[#E6F5EE] hover:bg-[#D8EFE4] flex items-center justify-center gap-3 cursor-pointer transition"
                  >
                    <div className="text-center leading-tight">
                      <p className="text-[11px] font-medium text-slate-600">Kode Voucher</p>
                      <p className="font-mono font-extrabold text-[19px] tracking-wider text-[#044B2F]">
                        {voucher.voucher_code}
                      </p>
                    </div>
                    <Copy className="w-5 h-5 text-[#044B2F] shrink-0" />
                  </button>

                  <p className="text-center text-[12.5px] font-semibold text-slate-700 leading-snug max-w-[270px]">
                    Tunjukkan QR ini kepada petugas di mitra untuk mendapatkan menu gratis.
                  </p>

                  {/* Dynamic QR Countdown & Refresh */}
                  <div className="flex items-center gap-2 text-xs">
                    <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    <span className="text-slate-500">
                      {secondsLeft === 0 ? 'QR kedaluwarsa' : 'QR berlaku'}
                    </span>
                    <span
                      className={`font-mono font-extrabold ${
                        secondsLeft === 0 ? 'text-rose-600' : secondsLeft < 60 ? 'text-amber-600' : 'text-[#044B2F]'
                      }`}
                    >
                      {formatTimer(secondsLeft)}
                    </span>
                    <button
                      type="button"
                      onClick={handleRefreshQr}
                      disabled={refreshingQr}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] font-bold cursor-pointer transition"
                    >
                      <RefreshCw className={`w-3 h-3 ${refreshingQr ? 'animate-spin' : ''}`} />
                      <span>Perbarui</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-[#0B7A4B] mx-auto" />
                  <p className="font-extrabold text-slate-900 text-base">
                    Status Transaksi: {statusPill.label}
                  </p>
                  {voucher.verified_at && <p>Diverifikasi pada: {formatDateTimeId(voucher.verified_at)}</p>}
                  {voucher.verification_note && (
                    <p className="text-[#0B7A4B] font-semibold">Bukti Kasir: {voucher.verification_note}</p>
                  )}
                  {voucher.cancellation_reason && <p>Catatan: {voucher.cancellation_reason}</p>}
                </div>
              )}
            </div>
          </div>

          {/* Perforated Dashed Divider with Notches */}
          <div className="relative flex items-center">
            <span className="w-5 h-5 rounded-full bg-[#F5F7F6] border border-emerald-100 -ml-2.5 shrink-0" />
            <div className="flex-1 border-t-[1.5px] border-dashed border-slate-300 mx-1.5" />
            <span className="w-5 h-5 rounded-full bg-[#F5F7F6] border border-emerald-100 -mr-2.5 shrink-0" />
          </div>

          {/* Full-width Cream Syarat Penggunaan Box */}
          <div className="p-5 xl:px-7">
            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-5 py-4 flex items-center gap-6">
              <div className="flex items-center gap-2.5 shrink-0 pr-5 border-r border-[#EAD592]">
                <Info className="w-5 h-5 text-[#C27803] shrink-0" />
                <span className="text-[14.5px] font-extrabold text-slate-900 whitespace-nowrap">
                  Syarat Penggunaan
                </span>
              </div>
              <ul className="flex-1 space-y-1 text-[13px] text-slate-800 leading-snug">
                {termsList.map((t, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#065F3B] mt-1.5 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Full-width Bottom Dual Pill Buttons */}
        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/vouchers"
            className="gratoz-press py-3.5 px-5 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-2xs transition"
          >
            <Ticket className="w-5 h-5 shrink-0" />
            <span>Kembali ke Voucher</span>
          </Link>
          <button
            type="button"
            onClick={handleToggleMap}
            className="gratoz-press py-3.5 px-5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
          >
            <Navigation className="w-5 h-5 shrink-0" />
            <span>{showMap ? 'Tutup Peta' : 'Lihat Lokasi Mitra'}</span>
          </button>
        </div>

        {showMap && branch && (
          <div ref={mapSectionRef} className="gratoz-dropdown scroll-mt-20">
            <PartnerMapCard
              partnerName={partnerName}
              branch={branch}
              rating={voucher.partner?.rating}
              reviewCount={voucher.partner?.review_count}
            />
          </div>
        )}

        {/* Member Feedback after Redemption */}
        {voucher.status === 'used' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-extrabold text-slate-900 text-sm">Penilaian Pengalaman</h2>
            {voucher.review ? (
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <p className="text-xs font-bold text-amber-600">{'★'.repeat(voucher.review.rating)}</p>
                <p className="text-xs text-slate-700">{voucher.review.comment || 'Terima kasih atas penilaian Anda.'}</p>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 cursor-pointer"
                    >
                      <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  placeholder="Bagaimana pengalaman manfaat gratis di lokasi mitra?"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-6 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold cursor-pointer"
                >
                  {submittingReview ? 'Mengirim...' : 'Kirim Penilaian'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#F7FAF8]">
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/vouchers')}
              aria-label="Kembali ke Voucher Saya"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="inline-flex flex-col items-center leading-none shrink-0">
                <span className="font-black text-[19px] tracking-tight text-[#044B2F]">GRATOZ</span>
                <svg width="68" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                  <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
                </svg>
              </div>
              <span className="text-[13px] font-bold text-slate-700 truncate">Detail Voucher</span>
            </div>
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Opsi voucher"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            {menuOpen && (
              <div className="gratoz-dropdown absolute right-0 mt-1.5 w-48 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleCopyCode(voucher.voucher_code);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 text-left font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Salin Kode Voucher
                </button>
                {isActiveOrPending && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleRefreshQr();
                      }}
                      className="w-full px-3.5 py-2 hover:bg-slate-50 text-left font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#0B7A4B]" />
                      Perbarui QR Dinamis
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-full px-3.5 py-2 hover:bg-rose-50 text-left font-bold text-rose-600 flex items-center gap-2 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Batalkan Voucher
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </header>
      )}

      <div className={`max-w-4xl mx-auto w-full ${isMobileView ? 'px-3.5 py-3.5 space-y-3' : 'px-6 py-6 space-y-5'}`}>
        {!isMobileView && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/vouchers')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Voucher Saya
            </button>
            {isActiveOrPending && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Batalkan Voucher
              </button>
            )}
          </div>
        )}

        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-5 gap-5 items-start'}`}>
          <div className={`${isMobileView ? '' : 'col-span-3'} space-y-3`}>
            {qrCardEl}
            {isMobileView && infoStripEl}
            {isMobileView && termsCardEl}
            {isMobileView && actionButtonsEl}
          </div>

          <div className={`${isMobileView ? '' : 'col-span-2'} space-y-3`}>
            {!isMobileView && infoStripEl}
            {!isMobileView && termsCardEl}
            {!isMobileView && actionButtonsEl}

            {showMap && branch && (
              <div ref={mapSectionRef} className="gratoz-dropdown scroll-mt-16">
                <PartnerMapCard
                  partnerName={partnerName}
                  branch={branch}
                  rating={voucher.partner?.rating}
                  reviewCount={voucher.partner?.review_count}
                />
              </div>
            )}

            {/* Member Feedback after Redemption */}
            {voucher.status === 'used' && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <h2 className="font-extrabold text-slate-900 text-sm">Penilaian Pengalaman</h2>
                {voucher.review ? (
                  <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                    <p className="text-xs font-bold text-amber-600">{'★'.repeat(voucher.review.rating)}</p>
                    <p className="text-xs text-slate-700">{voucher.review.comment || 'Terima kasih atas penilaian Anda.'}</p>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-1 cursor-pointer"
                        >
                          <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={3}
                      placeholder="Bagaimana pengalaman manfaat gratis di lokasi mitra?"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold cursor-pointer"
                    >
                      {submittingReview ? 'Mengirim...' : 'Kirim Penilaian'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
