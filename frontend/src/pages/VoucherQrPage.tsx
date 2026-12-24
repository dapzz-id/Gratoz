import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Voucher } from '../types/gratoz';
import { formatDateId, formatDateTimeId } from '../utils/format';

export function VoucherQrPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isMobileView } = useAuth();
  const { showToast } = useToast();

  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [refreshingQr, setRefreshingQr] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest<{ voucher: Voucher }>(`/vouchers/${id}`);
        if (active) setVoucher(res.voucher);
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
      const res = await apiRequest<{ qr_token: string; qr_expires_at: string; message: string }>(
        `/vouchers/${voucher.id}/refresh-qr`,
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
    try {
      const res = await apiRequest<{ message: string; voucher: Voucher }>(
        `/vouchers/${voucher.id}/cancel`,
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
      const res = await apiRequest<{ message: string; review: { id: number; rating: number; comment: string | null } }>(
        `/vouchers/${voucher.id}/review`,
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

  return (
    <div className={`max-w-3xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/vouchers')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voucher Saya
        </button>
        <span className="text-xs font-mono font-bold text-slate-500">{voucher.voucher_code}</span>
      </div>

      <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-5 gap-5'}`}>
        {/* Main QR Verification Card (Screenshot 7 in Image 2) */}
        <div className={`gratoz-pop ${isMobileView ? 'rounded-2xl p-4 space-y-4' : 'col-span-3 rounded-3xl p-6 space-y-5'} bg-white border border-slate-200 shadow-sm text-center`}>
          <div>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
              voucher.status === 'active'
                ? 'bg-emerald-100 text-[#0B7A4B]'
                : voucher.status === 'pending'
                ? 'bg-amber-100 text-amber-800'
                : voucher.status === 'used'
                ? 'bg-slate-200 text-slate-800'
                : 'bg-rose-100 text-rose-700'
            }`}>
              {voucher.status === 'active' && 'Voucher Aktif — Siap Diverifikasi'}
              {voucher.status === 'pending' && 'Menunggu Persetujuan Mitra'}
              {voucher.status === 'used' && 'Manfaat Sudah Digunakan'}
              {voucher.status === 'cancelled' && 'Dibatalkan'}
              {voucher.status === 'no_show' && 'No-Show'}
              {voucher.status === 'expired' && 'Kedaluwarsa'}
            </span>
            <h1 className={`${isMobileView ? 'text-lg' : 'text-xl'} font-extrabold text-slate-900 mt-3`}>{voucher.offer?.title}</h1>
            <p className="text-sm font-semibold text-[#0B7A4B]">{voucher.offer?.benefit_label}</p>
          </div>

          {isActiveOrPending ? (
            <>
              <div className="flex flex-col items-center">
                <div className={`p-3.5 rounded-3xl border-2 bg-white shadow-sm ${secondsLeft === 0 ? 'opacity-40 border-rose-300' : 'border-emerald-100'}`}>
                  <QRCodeSVG value={voucher.qr_token} size={isMobileView ? 160 : 180} />
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs">
                  <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  <span className="text-slate-500">QR Dinamis berlaku selama</span>
                  <span className={`font-mono font-extrabold ${secondsLeft < 60 ? 'text-rose-600' : 'text-slate-900'}`}>
                    {formatTimer(secondsLeft)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshQr}
                  disabled={refreshingQr}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingQr ? 'animate-spin' : ''}`} />
                  Perbarui QR Dinamis
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                <div className="text-left min-w-0">
                  <p className="text-[11px] text-slate-400 font-semibold">Kode Voucher Manual</p>
                  <p className="font-mono font-extrabold text-base text-slate-900 truncate">{voucher.voucher_code}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(voucher.voucher_code).catch(() => {});
                    showToast('Kode voucher disalin!', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Salin
                </button>
              </div>
            </>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <CheckCircle2 className="w-8 h-8 text-[#0B7A4B] mx-auto mb-2" />
              <p className="font-bold text-slate-900">Status Transaksi: {voucher.status.toUpperCase()}</p>
              {voucher.verified_at && <p>Diverifikasi pada: {formatDateTimeId(voucher.verified_at)}</p>}
              {voucher.cancellation_reason && <p>Catatan: {voucher.cancellation_reason}</p>}
            </div>
          )}

          {/* Branch & Reservation Info */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-left space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                {voucher.branch?.name}
              </span>
              <span className="font-mono font-bold text-[#0B7A4B]">
                Kode: {voucher.branch?.branch_code}
              </span>
            </div>
            <p className="text-slate-600">{voucher.branch?.address}</p>
            {voucher.reservation_slot && (
              <p className="font-bold text-violet-700 flex items-center gap-1.5 pt-1">
                <Calendar className="w-3.5 h-3.5" />
                Jadwal: {formatDateId(voucher.reservation_date)} • {voucher.reservation_slot} ({voucher.party_size} orang)
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] text-xs font-bold cursor-pointer"
            >
              {showMap ? 'Tutup Peta' : 'Lihat Lokasi & Rute'}
            </button>
            {isActiveOrPending && (
              <button
                type="button"
                onClick={handleCancel}
                className="py-2.5 px-4 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Batalkan
              </button>
            )}
          </div>
        </div>

        {/* Side Details / Review / Map */}
        <div className={`${isMobileView ? '' : 'col-span-2'} space-y-4`}>
          {showMap && voucher.branch && (
            <div className="gratoz-dropdown">
              <PartnerMapCard
                partnerName={voucher.partner?.name}
                branch={voucher.branch}
                rating={voucher.partner?.rating}
                reviewCount={voucher.partner?.review_count}
              />
            </div>
          )}

          <div className={`bg-white border border-slate-200 space-y-3 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-5'}`}>
            <h2 className="font-extrabold text-slate-900 text-sm">Detail & Ketentuan</h2>
            <div className="text-xs text-slate-600 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Segmen Member</span>
                <span className="font-bold text-slate-800">
                  {voucher.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Diklaim Pada</span>
                <span className="font-semibold text-slate-800">{formatDateTimeId(voucher.claimed_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Berlaku Hingga</span>
                <span className="font-semibold text-slate-800">{formatDateId(voucher.expires_at)}</span>
              </div>
            </div>
            {voucher.offer?.terms && (
              <ul className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-500 list-disc list-inside">
                {voucher.offer.terms.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Member Feedback after Redemption (Blueprint Section 5 Step 8) */}
          {voucher.status === 'used' && (
            <div className={`bg-white border border-slate-200 space-y-3 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-5'}`}>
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
  );
}
