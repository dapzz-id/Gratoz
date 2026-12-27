import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Compass,
  Copy,
  Info,
  Layers,
  MapPin,
  RefreshCw,
  Share2,
  Ticket,
  User as UserIcon,
  Utensils,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';
import type { Offer, Voucher } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';

interface ClaimSuccessViewProps {
  voucher: Voucher;
  offer?: Offer;
  onBack: () => void;
  onCopyCode: (code: string) => void;
  onShare?: () => void;
  secondsLeft?: number;
  refreshingQr?: boolean;
  onRefreshQr?: () => void;
  compactHeader?: boolean;
  desktop?: boolean;
}

function formatTimer(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function ClaimSuccessView({
  voucher,
  offer: offerProp,
  onBack,
  onCopyCode,
  onShare,
  secondsLeft,
  refreshingQr,
  onRefreshQr,
  compactHeader = true,
  desktop = false,
}: ClaimSuccessViewProps) {
  const offer = offerProp || voucher.offer;
  const isFun = offer?.category?.slug === 'fun';
  const partnerName = voucher.partner?.name || offer?.partner?.name || 'Mitra GRATOZ';
  const partnerLogo = voucher.partner?.logo_url || offer?.partner?.logo_url;
  const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
  const branch = voucher.branch;
  const locationLabel = branch
    ? `${partnerName} – ${branch.district || branch.city}`
    : partnerName;
  const isPending = voucher.status === 'pending';

  const statusMeta =
    voucher.status === 'active'
      ? { label: 'Aktif', bg: 'bg-[#E8F7EF]', text: 'text-[#044B2F]', dot: 'bg-[#044B2F]' }
      : voucher.status === 'pending'
      ? { label: 'Menunggu', bg: 'bg-amber-100', text: 'text-amber-900', dot: 'bg-amber-600' }
      : voucher.status === 'used'
      ? { label: 'Digunakan', bg: 'bg-slate-200', text: 'text-slate-700', dot: 'bg-slate-600' }
      : { label: voucher.status, bg: 'bg-rose-100', text: 'text-rose-700', dot: 'bg-rose-600' };

  const shareHandler = () => {
    if (onShare) {
      onShare();
      return;
    }
    const text = `Voucher GRATOZ: ${offer?.title || ''} (${voucher.voucher_code}) di ${locationLabel}`;
    if (navigator.share) {
      navigator.share({ title: 'Voucher GRATOZ', text }).catch(() => {});
    } else {
      onCopyCode(voucher.voucher_code);
    }
  };

  if (desktop) {
    return (
      <div className="max-w-6xl mx-auto w-full px-6 py-5 space-y-5 flex-1">
        {/* Sub-header row: ← GRATOZ | Voucher Saya  ...  Share */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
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
            <span className="text-[16px] font-extrabold text-slate-900 truncate">Voucher Saya</span>
          </div>

          <button
            type="button"
            onClick={shareHandler}
            aria-label="Bagikan voucher"
            className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 flex items-center justify-center text-slate-800 cursor-pointer shrink-0 transition"
          >
            <Share2 className="w-5 h-5" />
          </button>
        </div>

        {/* Wide Emerald & Golden Wave Success Banner */}
        <div
          className="relative overflow-hidden rounded-3xl px-8 py-5 text-white flex items-center justify-between gap-6 shadow-[0_14px_30px_-14px_rgba(4,75,47,0.45)] min-h-[112px]"
          style={{ background: 'linear-gradient(120deg, #045A38 0%, #0A7B4D 56%, #149A61 100%)' }}
        >
          <svg
            viewBox="0 0 1200 120"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path d="M720 120C880 96 1040 58 1200 14V120H720Z" fill="#22C55E" fillOpacity="0.28" />
            <path d="M880 120C1005 98 1105 68 1200 34V120H880Z" fill="#FFD23F" />
          </svg>

          <div className="relative z-10 flex items-center gap-6 min-w-0">
            {/* Glossy Check Circle + Sparkles */}
            <div className="relative shrink-0">
              <svg
                width="26"
                height="20"
                viewBox="0 0 24 18"
                fill="none"
                className="absolute -top-3 left-1 text-[#FFD23F]"
                aria-hidden="true"
              >
                <path d="M6 12L3 6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M12 10V3" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M18 12L21 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
              <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#4ADE80] to-[#16A34A] flex items-center justify-center shadow-lg ring-3 ring-white/30">
                <Check className="w-8 h-8 text-white stroke-[3.5]" />
              </div>
            </div>

            <h1 className="text-[32px] xl:text-[36px] font-extrabold leading-none tracking-tight text-white whitespace-nowrap">
              {isPending ? 'Reservasi Terkirim!' : 'Klaim Berhasil!'}
            </h1>

            <span className="hidden lg:block h-10 w-px bg-white/35 shrink-0" />

            <p className="text-[15px] text-emerald-50/95 leading-snug max-w-[310px] font-medium">
              {isPending
                ? 'Menunggu konfirmasi mitra. Cek status terbaru di Voucher Saya.'
                : 'Voucher gratis Anda sudah dibuat dan siap digunakan.'}
            </p>
          </div>

          {/* Tilted Golden Ticket SVG Illustration */}
          <div className="relative z-10 shrink-0 flex items-center pr-2">
            <svg
              width="126"
              height="80"
              viewBox="0 0 100 66"
              fill="none"
              className="-rotate-12 drop-shadow-xl"
              aria-hidden="true"
            >
              <rect x="6" y="7" width="88" height="52" rx="10" fill="#FFFFFF" />
              <path
                d="M12 13H88V26C83.5 26 80 29.1 80 33C80 36.9 83.5 40 88 40V53H12V40C16.5 40 20 36.9 20 33C20 29.1 16.5 26 12 26V13Z"
                fill="#F5B700"
              />
              <path
                d="M15 16H85V24.5C80 25.5 77 28.9 77 33C77 37.1 80 40.5 85 41.5V50H15V41.5C20 40.5 23 37.1 23 33C23 28.9 20 25.5 15 24.5V16Z"
                fill="#FFD23F"
              />
              <path
                d="M38 33L46 41L62 25"
                stroke="#044B2F"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg width="24" height="44" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] -ml-1" aria-hidden="true">
              <path d="M5 10L17 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M7 22H20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M5 34L17 40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* Main White Desktop Voucher Card */}
        <div className="gratoz-pop bg-white rounded-3xl border border-slate-200/85 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.18)] p-6 xl:p-7 space-y-5">
          <div className="grid grid-cols-12 gap-7 items-center">
            {/* Left 8 cols: Nested Ticket Card + 4-col Mint Info Strip */}
            <div className="col-span-8 space-y-4 min-w-0">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_22px_-12px_rgba(15,23,42,0.14)] p-5 space-y-5">
                <div className="flex items-center gap-5">
                  {/* Offer Photo */}
                  <div className="relative w-[224px] h-[146px] rounded-xl overflow-hidden bg-slate-100 shrink-0 shadow-2xs">
                    <img
                      src={offer?.image_url || getOfferFallbackSvg(offer?.category?.slug, offer?.title)}
                      alt={offer?.title || 'Penawaran GRATOZ'}
                      onError={(e) => {
                        e.currentTarget.src = getOfferFallbackSvg(offer?.category?.slug, offer?.title);
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 w-12 h-12 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                      {partnerLogo ? (
                        <img src={partnerLogo} alt={partnerName} className="w-full h-full object-contain rounded-lg" />
                      ) : (
                        <span
                          className={`text-[8.5px] leading-[1.05] font-black text-center line-clamp-2 ${
                            isFun ? 'text-violet-700' : 'text-[#8B4513]'
                          }`}
                        >
                          {shortPartner}
                        </span>
                      )}
                    </div>
                    <span
                      className={`absolute bottom-2 left-2 px-3 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-sm ${
                        isFun ? 'bg-violet-600 text-white' : 'bg-[#044B2F] text-white'
                      }`}
                    >
                      {isFun ? (
                        <FunTicketsGlyph className="w-3 h-3" cutoutColor="#7C3AED" />
                      ) : (
                        <FoodGlyph className="w-3 h-3" />
                      )}
                      {offer?.category?.name || (isFun ? 'FUN' : 'FOOD')}
                    </span>
                  </div>

                  {/* Title & Details */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="font-extrabold text-[28px] leading-tight text-[#044B2F] line-clamp-2">
                      {offer?.title}
                    </h2>
                    <p className="flex items-center gap-2 text-[14px] text-slate-800 font-medium min-w-0">
                      <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{locationLabel}</span>
                    </p>
                    <p className="flex items-center gap-2 text-[14px] text-slate-700">
                      <Calendar className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span>s.d. {formatDateId(voucher.expires_at)}</span>
                    </p>
                    <p className="flex items-center gap-2 text-[14px] text-slate-700">
                      <Clock className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">
                        {voucher.reservation_slot
                          ? `Slot: ${voucher.reservation_slot}`
                          : `Jam Pengambilan: ${offer?.time_window_label || '10:00 - 21:00'}`}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Code & Status Row */}
                <div className="pt-4 border-t border-slate-100 grid grid-cols-2 divide-x divide-slate-200/80 gap-2">
                  <div className="pr-4 space-y-1.5">
                    <p className="text-[12.5px] font-semibold text-slate-600">Kode Voucher</p>
                    <button
                      type="button"
                      onClick={() => onCopyCode(voucher.voucher_code)}
                      className="gratoz-press w-full py-2.5 px-4 rounded-full bg-[#FFF4CC] hover:bg-[#FFECAA] text-[#044B2F] font-mono text-[17px] font-extrabold inline-flex items-center justify-between gap-2 cursor-pointer transition"
                    >
                      <span className="truncate">{voucher.voucher_code}</span>
                      <Copy className="w-4 h-4 text-[#044B2F] shrink-0" />
                    </button>
                  </div>

                  <div className="pl-5 space-y-1.5">
                    <p className="text-[12.5px] font-semibold text-slate-600">Status Voucher</p>
                    <div
                      className={`w-full py-2.5 px-4 rounded-full text-[16px] font-extrabold inline-flex items-center justify-center gap-2 ${statusMeta.bg} ${statusMeta.text}`}
                    >
                      <span className={`w-5 h-5 rounded-full ${statusMeta.dot} text-white flex items-center justify-center shrink-0`}>
                        <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                      </span>
                      <span>{statusMeta.label}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Column Mint Info Strip */}
              <div className="rounded-2xl bg-[#EBF7F1] border border-emerald-100 py-3.5 px-3 grid grid-cols-4 divide-x divide-emerald-200/80 text-center">
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Utensils className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Menu</span>
                  <span className="text-[13px] font-extrabold text-slate-900 truncate max-w-full">
                    {offer?.subcategory || 'Voucher'}
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Layers className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Sisa Kuota</span>
                  <span className="text-[13px] font-extrabold text-[#0B7A4B] truncate max-w-full">
                    {offer?.quota_remaining ?? '-'} kuota
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <UserIcon className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Maks. Klaim</span>
                  <span className="text-[13px] font-extrabold text-slate-900 truncate max-w-full">
                    {offer?.claim_limit_per_member ?? 1}x/program
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Clock className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[11px] text-slate-600">Berlaku Hingga</span>
                  <span className="text-[13px] font-extrabold text-slate-900 truncate max-w-full">
                    {formatDateId(voucher.expires_at)}
                  </span>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Prominent Green-Bordered QR Code + Sparkles */}
            <div className="col-span-4 flex flex-col items-center justify-center space-y-3.5">
              <div className="relative flex items-center justify-center">
                <svg width="28" height="58" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] mr-2.5 shrink-0" aria-hidden="true">
                  <path d="M18 10L6 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M16 22H3" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M18 34L6 40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                </svg>

                <div className="relative p-4 rounded-3xl bg-white border-[2.5px] border-[#0B7A4B] shadow-md">
                  <QRCodeSVG
                    value={voucher.qr_token}
                    size={196}
                    level="H"
                    fgColor="#0F172A"
                  />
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

                <svg width="28" height="58" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] ml-2.5 shrink-0" aria-hidden="true">
                  <path d="M6 10L18 4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M8 22H21" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M6 34L18 40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
              </div>

              <p className="text-center text-[13.5px] font-bold text-slate-800 leading-snug max-w-[260px]">
                Tunjukkan QR ini kepada petugas saat pengambilan menu.
              </p>

              {typeof secondsLeft === 'number' && onRefreshQr && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  <span>Berlaku</span>
                  <span className={`font-mono font-extrabold ${secondsLeft < 60 ? 'text-rose-600' : 'text-[#044B2F]'}`}>
                    {formatTimer(secondsLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshQr}
                    disabled={refreshingQr}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] font-bold cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${refreshingQr ? 'animate-spin' : ''}`} />
                    Perbarui
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Full-width Cream Terms Notice Bar */}
          <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-4 py-3 flex items-center gap-2.5">
            <Info className="w-5 h-5 text-[#C27803] shrink-0" />
            <p className="text-[13px] text-slate-800 leading-snug">
              Voucher hanya berlaku di cabang <strong>{branch?.name || partnerName}</strong>, sesuai syarat &amp; ketentuan penawaran.
            </p>
          </div>
        </div>

        {/* Full-width Dual Pill Action Buttons */}
        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/vouchers"
            className="gratoz-press py-3.5 px-5 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-2xs transition"
          >
            <Ticket className="w-5 h-5 shrink-0" />
            <span>Lihat Voucher Saya</span>
          </Link>
          <Link
            to="/"
            className="gratoz-press py-3.5 px-5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Compass className="w-5 h-5 shrink-0" />
            <span>Cari Penawaran Lain</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#F7FAF8] flex flex-col">
      {/* Top White Header matching Reference Screenshot */}
      {compactHeader && (
        <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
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
              <span className="text-[13px] font-bold text-slate-700 truncate">Voucher Saya</span>
            </div>
          </div>

          <button
            type="button"
            onClick={shareHandler}
            aria-label="Bagikan voucher"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
          >
            <Share2 className="w-[18px] h-[18px]" />
          </button>
        </header>
      )}

      {/* Green Wave Success Banner */}
      <div
        className="relative overflow-hidden px-4 pt-4 pb-10 text-white flex items-center justify-between gap-2"
        style={{ background: 'linear-gradient(125deg, #045A38 0%, #0A7B4D 58%, #10945D 100%)' }}
      >
        <svg
          viewBox="0 0 412 108"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path d="M170 108C230 88 295 54 412 18V108H170Z" fill="#22C55E" fillOpacity="0.24" />
          <path d="M240 108C300 92 355 72 412 52V108H240Z" fill="#044B2F" fillOpacity="0.32" />
        </svg>

        <div className="relative z-10 flex items-center gap-3 min-w-0">
          {/* Bright Green Glossy Check Circle + Yellow Sparkles */}
          <div className="relative shrink-0">
            <svg
              width="20"
              height="16"
              viewBox="0 0 24 18"
              fill="none"
              className="absolute -top-3 left-1 text-[#FFD23F]"
              aria-hidden="true"
            >
              <path d="M6 12L3 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M12 10V3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M18 12L21 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#4ADE80] to-[#16A34A] flex items-center justify-center shadow-lg ring-2 ring-white/35">
              <Check className="w-6 h-6 text-white stroke-[3.5]" />
            </div>
          </div>

          <div className="min-w-0 space-y-0.5">
            <h1 className="text-[19px] font-extrabold leading-tight tracking-tight text-white">
              {isPending ? 'Reservasi Terkirim!' : 'Klaim Berhasil!'}
            </h1>
            <p className="text-[10.5px] text-emerald-50/95 leading-snug max-w-[185px]">
              {isPending
                ? 'Menunggu konfirmasi mitra. Cek status di Voucher Saya.'
                : 'Voucher gratis Anda sudah dibuat dan siap digunakan.'}
            </p>
          </div>
        </div>

        {/* Tilted Golden Ticket SVG Illustration */}
        <svg
          width="88"
          height="58"
          viewBox="0 0 100 66"
          fill="none"
          className="relative z-10 shrink-0 -rotate-12 drop-shadow-lg"
          aria-hidden="true"
        >
          <rect x="6" y="7" width="88" height="52" rx="10" fill="#FFFFFF" />
          <path
            d="M12 13H88V26C83.5 26 80 29.1 80 33C80 36.9 83.5 40 88 40V53H12V40C16.5 40 20 36.9 20 33C20 29.1 16.5 26 12 26V13Z"
            fill="#F5B700"
          />
          <path
            d="M15 16H85V24.5C80 25.5 77 28.9 77 33C77 37.1 80 40.5 85 41.5V50H15V41.5C20 40.5 23 37.1 23 33C23 28.9 20 25.5 15 24.5V16Z"
            fill="#FFD23F"
          />
          <path
            d="M38 33L46 41L62 25"
            stroke="#044B2F"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Main Content Body */}
      <div className="px-3.5 pb-6 space-y-4">
        {/* Notched White Voucher Ticket Card */}
        <div className="-mt-6 relative z-20 bg-white rounded-2xl border border-slate-200/80 shadow-[0_12px_28px_-10px_rgba(4,75,47,0.16)] overflow-hidden">
          {/* Top part: Food photo + info */}
          <div className="p-3 flex items-center gap-3">
            <div className="relative w-[118px] h-[90px] rounded-xl overflow-hidden bg-slate-100 shrink-0">
              <img
                src={offer?.image_url || getOfferFallbackSvg(offer?.category?.slug, offer?.title)}
                alt={offer?.title || 'Penawaran GRATOZ'}
                onError={(e) => {
                  e.currentTarget.src = getOfferFallbackSvg(offer?.category?.slug, offer?.title);
                }}
                className="w-full h-full object-cover"
              />
              {/* Floating partner emblem */}
              <div className="absolute top-1.5 left-1.5 w-9 h-9 rounded-lg bg-white shadow-md border border-slate-100 flex items-center justify-center p-0.5 overflow-hidden">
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
              {/* Category Pill */}
              <span
                className={`absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[9px] font-extrabold inline-flex items-center gap-1 shadow-xs ${
                  isFun ? 'bg-violet-600 text-white' : 'bg-[#044B2F] text-white'
                }`}
              >
                {isFun ? (
                  <FunTicketsGlyph className="w-2.5 h-2.5" cutoutColor="#7C3AED" />
                ) : (
                  <FoodGlyph className="w-2.5 h-2.5" />
                )}
                {offer?.category?.name || (isFun ? 'FUN' : 'FOOD')}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-extrabold text-[15px] leading-snug text-[#044B2F] line-clamp-2">
                {offer?.title}
              </h2>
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

          {/* Perforated Dashed Divider with Left & Right Ticket Notches */}
          <div className="relative flex items-center">
            <span className="w-4 h-4 rounded-full bg-[#F7FAF8] border border-slate-200/80 -ml-2 shrink-0" />
            <div className="flex-1 border-t border-dashed border-slate-300 mx-1" />
            <span className="w-4 h-4 rounded-full bg-[#F7FAF8] border border-slate-200/80 -mr-2 shrink-0" />
          </div>

          {/* Bottom part: Kode Voucher & Status Voucher */}
          <div className="px-3.5 py-3 grid grid-cols-2 divide-x divide-slate-200/80 text-center">
            <div className="pr-2.5 space-y-1">
              <p className="text-[10px] font-medium text-slate-500">Kode Voucher</p>
              <button
                type="button"
                onClick={() => onCopyCode(voucher.voucher_code)}
                className="gratoz-press w-full py-1.5 px-2.5 rounded-full bg-[#FFF4CC] hover:bg-[#FFECAA] text-[#044B2F] font-mono text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <span className="truncate">{voucher.voucher_code}</span>
                <Copy className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
              </button>
            </div>

            <div className="pl-2.5 space-y-1">
              <p className="text-[10px] font-medium text-slate-500">Status Voucher</p>
              <div
                className={`w-full py-1.5 px-2.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${statusMeta.bg} ${statusMeta.text}`}
              >
                <span className={`w-4 h-4 rounded-full ${statusMeta.dot} text-white flex items-center justify-center shrink-0`}>
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
                <span>{statusMeta.label}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center Green-Bordered QR Code with Center GRATOZ 'G' Emblem & Yellow Rays */}
        <div className="flex flex-col items-center pt-1 space-y-2">
          <div className="relative flex items-center justify-center px-6">
            {/* Left golden burst rays */}
            <svg width="24" height="44" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] mr-2 shrink-0" aria-hidden="true">
              <path d="M18 10L6 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M16 22H3" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M18 34L6 40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>

            <div className="relative p-3 rounded-2xl bg-white border-2 border-[#0B7A4B] shadow-sm">
              <QRCodeSVG
                value={voucher.qr_token}
                size={156}
                level="H"
                fgColor="#0F172A"
              />
              {/* Center white rounded square with Green-Gold G emblem */}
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
            <svg width="24" height="44" viewBox="0 0 24 44" fill="none" className="text-[#FFD23F] ml-2 shrink-0" aria-hidden="true">
              <path d="M6 10L18 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M8 22H21" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M6 34L18 40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>

          <p className="text-center text-xs font-semibold text-slate-700 leading-snug max-w-[235px]">
            Tunjukkan QR ini kepada petugas saat pengambilan menu.
          </p>

          {typeof secondsLeft === 'number' && onRefreshQr && (
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
              <span>Berlaku</span>
              <span className={`font-mono font-extrabold ${secondsLeft < 60 ? 'text-rose-600' : 'text-[#044B2F]'}`}>
                {formatTimer(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={onRefreshQr}
                disabled={refreshingQr}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingQr ? 'animate-spin' : ''}`} />
                Perbarui
              </button>
            </div>
          )}
        </div>

        {/* 4-Column Mint Info Strip */}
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
            <Info className="w-4 h-4 text-[#044B2F]" />
            <span className="text-[9px] text-slate-500">Berlaku Hingga</span>
            <span className="text-[10px] font-extrabold text-slate-900 truncate max-w-full">
              {formatDateId(voucher.expires_at)}
            </span>
          </div>
        </div>

        {/* Cream Terms Notice */}
        <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-2.5 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
          <p className="text-[10.5px] text-slate-700 leading-snug">
            Voucher hanya berlaku di <strong>{branch?.name || partnerName}</strong>, sesuai syarat &amp; ketentuan penawaran.
          </p>
        </div>

        {/* Bottom Dual Pill Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <Link
            to="/vouchers"
            className="gratoz-press py-3 px-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/55 text-[#044B2F] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs transition whitespace-nowrap"
          >
            <Ticket className="w-4 h-4 shrink-0" />
            <span>Lihat Voucher Saya</span>
          </Link>
          <Link
            to="/"
            className="gratoz-press py-3 px-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition whitespace-nowrap"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Cari Penawaran Lain</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
