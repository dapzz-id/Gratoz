import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Heart,
  Info,
  MapPin,
  ShieldCheck,
  Star,
  Ticket,
  Users,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FunTicketsGlyph } from '../components/CategoryIcon';
import { CustomSelect } from '../components/CustomSelect';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { EligibilityInfo, Offer, SlotAvailability, Voucher } from '../types/gratoz';
import { formatDateId, formatRupiah, getOfferFallbackSvg } from '../utils/format';

export function OfferDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, userCoords, isMobileView } = useAuth();
  const { showToast } = useToast();

  const [offer, setOffer] = useState<Offer | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityInfo | null>(null);
  const [slotAvailability, setSlotAvailability] = useState<SlotAvailability[]>([]);
  const [todayIso] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [partySize, setPartySize] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [claimedVoucher, setClaimedVoucher] = useState<Voucher | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('date', selectedDate);
        if (userCoords) {
          qs.set('lat', String(userCoords.lat));
          qs.set('lng', String(userCoords.lng));
        }

        const res = await apiRequest<{
          offer: Offer;
          eligibility: EligibilityInfo;
          slot_availability: SlotAvailability[];
        }>(`/offers/${slug}?${qs.toString()}`);

        if (!active) return;
        setOffer(res.offer);
        setEligibility(res.eligibility);
        setSlotAvailability(res.slot_availability || []);

        if (res.offer.branches?.length && !selectedBranchId) {
          setSelectedBranchId(res.offer.branches[0].id);
        }
        if (res.slot_availability?.length && !selectedSlot) {
          const firstAvailable = res.slot_availability.find((s) => s.remaining > 0);
          if (firstAvailable) setSelectedSlot(firstAvailable.slot);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Penawaran tidak ditemukan', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, selectedDate, user, userCoords]);

  const handleToggleFavorite = async () => {
    if (!offer) return;
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offer.id}/toggle`,
        { method: 'POST' }
      );
      setOffer((prev) => (prev ? { ...prev, is_favorited: res.is_favorited } : prev));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  const handleClaim = async () => {
    if (!offer) return;
    if (!user) {
      showToast('Silakan masuk atau daftar cepat dengan OTP untuk mengklaim voucher.', 'info');
      navigate('/login');
      return;
    }
    setClaiming(true);
    try {
      const res = await apiRequest<{ message: string; voucher: Voucher }>(
        `/offers/${offer.id}/claim`,
        {
          method: 'POST',
          body: JSON.stringify({
            branch_id: selectedBranchId,
            reservation_date: offer.reservation_mode !== 'none' ? selectedDate : null,
            reservation_slot: offer.reservation_mode !== 'none' ? selectedSlot : null,
            party_size: partySize,
          }),
        }
      );
      setClaimedVoucher(res.voucher);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Klaim voucher gagal.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code).catch(() => {});
    showToast(`Kode ${code} disalin!`, 'success');
  };

  if (loading) {
    if (isMobileView) {
      return (
        <div className="space-y-4 pb-6">
          <div className="h-56 bg-slate-200 animate-pulse" />
          <div className="px-4 space-y-3">
            <div className="h-28 rounded-2xl bg-white border border-slate-100 animate-pulse" />
            <div className="h-44 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          </div>
        </div>
      );
    }
    return (
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="h-96 rounded-3xl bg-white border border-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <Gift className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Penawaran tidak ditemukan</h1>
        <Link to="/" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  // Screen 6: Claim Success View!
  if (claimedVoucher) {
    return (
      <div className={`flex-1 flex flex-col justify-center max-w-lg mx-auto w-full ${isMobileView ? 'px-4 py-4' : 'px-6 py-8'}`}>
        <div className={`gratoz-pop bg-white border border-slate-200 text-center ${
          isMobileView ? 'rounded-2xl shadow-md p-5 space-y-4' : 'rounded-3xl shadow-xl p-8 space-y-5'
        }`}>
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#0B7A4B] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h1 className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900`}>
              {claimedVoucher.status === 'pending'
                ? 'Permintaan Reservasi Terkirim!'
                : 'Voucher Berhasil Diklaim!'}
            </h1>
            <p className={`${isMobileView ? 'text-xs' : 'text-sm'} text-slate-500 leading-relaxed`}>
              {claimedVoucher.status === 'pending'
                ? 'Menunggu konfirmasi kapasitas dari mitra. Cek status di menu Voucher Saya.'
                : 'Tunjukkan kode atau QR di bawah ini ke kasir untuk mendapatkan manfaat gratis.'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between gap-3">
            <span className={`font-mono font-extrabold tracking-wider text-[#0B7A4B] truncate ${isMobileView ? 'text-lg' : 'text-xl'}`}>
              {claimedVoucher.voucher_code}
            </span>
            <button
              type="button"
              onClick={() => copyCode(claimedVoucher.voucher_code)}
              className="p-2 rounded-xl bg-white text-[#0B7A4B] border border-emerald-200 hover:bg-emerald-100 cursor-pointer shrink-0"
              title="Salin kode"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-center py-1">
            <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <QRCodeSVG value={claimedVoucher.qr_token} size={isMobileView ? 148 : 136} />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3 text-left">
            <img
              src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
              alt={offer.title}
              className="w-12 h-12 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900 text-sm truncate">{offer.title}</p>
              <p className="text-xs text-[#0B7A4B] font-semibold truncate">{offer.benefit_label}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {claimedVoucher.branch?.name}
                {claimedVoucher.reservation_slot
                  ? ` • ${formatDateId(claimedVoucher.reservation_date)} (${claimedVoucher.reservation_slot})`
                  : ''}
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 flex items-center justify-between px-1">
            <span>Berlaku hingga</span>
            <span className="font-bold text-slate-800">{formatDateId(claimedVoucher.expires_at)}</span>
          </div>

          <div className="space-y-2.5 pt-1">
            <Link
              to={`/vouchers/${claimedVoucher.id}`}
              className="w-full py-3 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Ticket className="w-4 h-4 text-[#0B7A4B]" />
              Lihat Detail & QR Dinamis
            </Link>
            <Link
              to="/"
              className="w-full py-3 px-4 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm block"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isFun = offer.category?.slug === 'fun';
  const activeBranch =
    offer.branches?.find((b) => b.id === selectedBranchId) || offer.branches?.[0];

  const summaryMetricsEl = (
    <div className={`grid grid-cols-3 ${isMobileView ? 'gap-2' : 'gap-2.5'}`}>
      <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-emerald-50/75 border border-emerald-100 flex flex-col justify-between min-w-0`}>
        <div className={`flex items-center gap-1 font-semibold text-slate-500 whitespace-nowrap ${isMobileView ? 'text-[10px]' : 'text-[11px] gap-1.5'}`}>
          <Gift className="w-3 h-3 text-[#0B7A4B] shrink-0" />
          Manfaat
        </div>
        <p className={`font-extrabold text-slate-900 leading-tight mt-1 ${isMobileView ? 'text-xs' : 'text-sm'}`}>
          {offer.benefit_label}
        </p>
      </div>
      <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-slate-50 border border-slate-200/70 flex flex-col justify-between min-w-0`}>
        <div className={`flex items-center gap-1 font-semibold text-slate-500 whitespace-nowrap ${isMobileView ? 'text-[10px]' : 'text-[11px] gap-1.5'}`}>
          <Ticket className="w-3 h-3 text-slate-600 shrink-0" />
          Sisa Kuota
        </div>
        <p className={`font-extrabold text-slate-900 leading-tight mt-1 ${isMobileView ? 'text-xs' : 'text-sm'}`}>
          {offer.quota_remaining} / {offer.quota_total}
        </p>
      </div>
      <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-slate-50 border border-slate-200/70 flex flex-col justify-between min-w-0`}>
        <div className={`flex items-center gap-1 font-semibold text-slate-500 whitespace-nowrap ${isMobileView ? 'text-[10px]' : 'text-[11px] gap-1.5'}`}>
          <Calendar className="w-3 h-3 text-slate-600 shrink-0" />
          Berlaku s.d
        </div>
        <p className={`font-extrabold text-slate-900 leading-tight mt-1 ${isMobileView ? 'text-xs' : 'text-sm'}`}>
          {formatDateId(offer.ends_at)}
        </p>
      </div>
    </div>
  );

  const transparencyBannerEl = (
    <div className={`${isMobileView ? 'p-3.5 rounded-2xl' : 'p-4 rounded-2xl'} border flex items-start gap-2.5 ${offer.requires_purchase ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50/80 border-emerald-200'}`}>
      <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${offer.requires_purchase ? 'text-amber-600' : 'text-[#0B7A4B]'}`} />
      <div className="text-xs space-y-1 min-w-0">
        <p className="font-extrabold text-slate-900 leading-snug">
          {offer.requires_purchase
            ? 'Transparansi Program BONUS / Pembelian'
            : 'Jaminan Manfaat GRATIS GRATOZ (Tanpa Wajib Beli Menu Lain)'}
        </p>
        <p className="text-slate-700 leading-relaxed">
          {offer.purchase_requirement_note}
          {offer.admin_fee_amount > 0 && ` • Biaya administrasi: ${formatRupiah(offer.admin_fee_amount)}.`}
        </p>
        {offer.optional_upsell_note && (
          <p className="text-slate-500 italic">{offer.optional_upsell_note}</p>
        )}
      </div>
    </div>
  );

  const offerDetailsBodyEl = (
    <>
      <div className="space-y-1.5">
        <h2 className="font-extrabold text-slate-900 text-sm">Deskripsi</h2>
        <p className={`${isMobileView ? 'text-xs' : 'text-sm'} text-slate-600 leading-relaxed`}>{offer.description}</p>
      </div>

      <div className={`grid gap-2.5 text-xs ${isMobileView ? 'grid-cols-1' : 'grid-cols-2 gap-3'}`}>
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-0.5">
          <span className="text-slate-400 font-semibold text-[11px]">Jam & Hari Berlaku</span>
          <p className="font-bold text-slate-800">
            {offer.operating_days || 'Setiap hari'} • {offer.time_window_label || 'Jam operasional'}
          </p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-0.5">
          <span className="text-slate-400 font-semibold text-[11px]">Sasaran & Batas Klaim</span>
          <p className="font-bold text-slate-800">
            {offer.target_audience === 'all'
              ? 'Pelanggan Baru & Lama'
              : offer.target_audience === 'new_customer'
              ? 'Khusus Pelanggan Baru'
              : 'Khusus Pelanggan Lama'}{' '}
            (Maks. {offer.claim_limit_per_member}x/program)
          </p>
        </div>
      </div>

      {offer.terms && offer.terms.length > 0 && (
        <div className="space-y-1.5">
          <h2 className="font-extrabold text-slate-900 text-sm">Syarat & Ketentuan</h2>
          <ol className={`space-y-1 text-slate-600 list-decimal list-inside ${isMobileView ? 'text-xs' : 'text-sm space-y-1.5'}`}>
            {offer.terms.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ol>
        </div>
      )}

      {(offer.no_show_policy || offer.cancellation_policy) && (
        <div className="p-3.5 rounded-2xl bg-violet-50/70 border border-violet-100 space-y-1 text-xs">
          <p className="font-bold text-violet-900 flex items-center gap-1.5">
            <Info className="w-4 h-4 shrink-0" />
            Kebijakan Reservasi & No-Show (GRATOZ FUN)
          </p>
          {offer.no_show_policy && <p className="text-slate-700">• No-Show: {offer.no_show_policy}</p>}
          {offer.cancellation_policy && <p className="text-slate-700">• Pembatalan: {offer.cancellation_policy}</p>}
        </div>
      )}
    </>
  );

  const claimCardEl = (
    <div className={`bg-white border border-slate-200 space-y-4 ${
      isMobileView ? 'rounded-2xl p-4 shadow-xs' : 'rounded-3xl p-6 shadow-sm lg:sticky lg:top-24 space-y-5'
    }`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Pengambilan Manfaat
        </span>
        {eligibility && (
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${eligibility.customer_segment === 'new_customer' ? 'bg-emerald-50 text-[#0B7A4B]' : 'bg-blue-50 text-blue-700'}`}>
            {eligibility.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
          </span>
        )}
      </div>

      <div>
        <p className={`${isMobileView ? 'text-lg' : 'text-xl'} font-extrabold text-[#0B7A4B]`}>{offer.benefit_label}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {offer.reservation_mode === 'none'
            ? 'Voucher langsung aktif setelah diklaim.'
            : offer.reservation_mode === 'approval'
            ? 'Reservasi akan dikonfirmasi kapasitasnya oleh mitra.'
            : 'Reservasi slot waktu dikonfirmasi otomatis.'}
        </p>
      </div>

      {offer.branches && offer.branches.length > 0 && (
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700">Pilih Cabang Mitra</label>
          <CustomSelect
            value={String(selectedBranchId ?? '')}
            onChange={(val) => setSelectedBranchId(Number(val))}
            ariaLabel="Pilih Cabang Mitra"
            icon={<MapPin className="w-3.5 h-3.5" />}
            buttonClassName="bg-slate-50"
            options={offer.branches.map((b) => ({
              value: String(b.id),
              label: b.name,
              description: b.address,
              badge: `${b.distance_km} km`,
            }))}
          />
        </div>
      )}

      {offer.reservation_mode !== 'none' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-violet-600" />
              Tanggal Kunjungan
            </label>
            <input
              type="date"
              value={selectedDate}
              min={todayIso}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-violet-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-violet-600" />
              Pilih Slot Waktu ({offer.duration_minutes || 60} menit)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {slotAvailability.map((s) => {
                const disabled = s.remaining <= 0;
                return (
                  <button
                    key={s.slot}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedSlot(s.slot)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      disabled
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : selectedSlot === s.slot
                        ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-violet-400 text-slate-700'
                    }`}
                  >
                    <p className="text-xs font-bold">{s.slot}</p>
                    <p className={`text-[10px] ${selectedSlot === s.slot ? 'text-violet-100' : 'text-slate-400'}`}>
                      Sisa {s.remaining} slot
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-violet-600" />
              Jumlah Pengunjung
            </label>
            <CustomSelect
              value={String(partySize)}
              onChange={(val) => setPartySize(Number(val))}
              ariaLabel="Jumlah Pengunjung"
              buttonClassName="bg-slate-50"
              options={[1, 2, 3, 4].map((n) => ({
                value: String(n),
                label: `${n} Orang`,
              }))}
            />
          </div>
        </div>
      )}

      {eligibility && !eligibility.eligible && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {eligibility.reason}
        </div>
      )}

      <button
        type="button"
        disabled={claiming || (eligibility !== null && !eligibility.eligible)}
        onClick={handleClaim}
        className={`w-full py-3.5 px-5 rounded-2xl font-extrabold text-sm text-white shadow-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
          isFun
            ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-900/15'
            : 'bg-[#0B7A4B] hover:bg-[#065F3B] shadow-emerald-900/15'
        }`}
      >
        {claiming ? (
          'Memproses Klaim...'
        ) : !user ? (
          'Masuk untuk Klaim Voucher'
        ) : offer.reservation_mode !== 'none' ? (
          <>
            <FunTicketsGlyph className="w-4 h-4" cutoutColor="#7C3AED" />
            Pesan Jadwal & Klaim
          </>
        ) : (
          <>
            <Ticket className="w-4 h-4" />
            Klaim Voucher Gratis
          </>
        )}
      </button>

      <p className="text-[11px] text-center text-slate-400 leading-relaxed">
        Member boleh menggunakan GRATOZ FOOD & FUN di hari yang sama selama jadwal tidak bertabrakan.
      </p>
    </div>
  );

  const reviewsCardEl = offer.reviews && offer.reviews.length > 0 && (
    <div className={`bg-white border border-slate-200/80 space-y-3.5 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-4'}`}>
      <h2 className="font-extrabold text-slate-900 text-sm">Ulasan Member GRATOZ</h2>
      <div className="space-y-2.5">
        {offer.reviews.map((rev) => (
          <div key={rev.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">{rev.user?.name || 'Member GRATOZ'}</span>
              <span className="font-bold text-amber-600">{'★'.repeat(rev.rating)}</span>
            </div>
            {rev.comment && <p className="text-xs text-slate-600">{rev.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );

  // Clean Edge-to-Edge Native Mobile Layout
  if (isMobileView) {
    return (
      <div className="pb-4">
        {/* Full-bleed Hero Media */}
        <div className="relative h-56 w-full bg-slate-200 overflow-hidden">
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/30" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-xs text-slate-800 text-xs font-bold shadow-md cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-label={offer.is_favorited ? 'Hapus dari favorit' : 'Simpan favorit'}
              className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-xs flex items-center justify-center shadow-md text-slate-700 cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${offer.is_favorited ? 'gratoz-heart-pop fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>

          <div className="absolute bottom-7 left-4 right-4 flex flex-wrap items-center gap-1.5">
            <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold shadow ${offer.requires_purchase ? 'bg-amber-500 text-white' : 'bg-[#0B7A4B] text-white'}`}>
              {offer.badge_text}
            </span>
            <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold shadow ${isFun ? 'bg-violet-600 text-white' : 'bg-white/95 text-[#0B7A4B]'}`}>
              GRATOZ {offer.category?.name} • {offer.subcategory}
            </span>
          </div>
        </div>

        {/* Rounded Sheet Body */}
        <div className="-mt-4 relative z-10 bg-white rounded-t-3xl px-4 pt-5 pb-5 border-b border-slate-200/80 shadow-xs space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-slate-900 leading-snug">{offer.title}</h1>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-600">{offer.partner?.name}</p>
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {offer.partner?.rating?.toFixed(1)} ({offer.partner?.review_count})
                </span>
                {activeBranch && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    {activeBranch.distance_km} km
                  </span>
                )}
              </div>
            </div>
          </div>

          {summaryMetricsEl}
          {transparencyBannerEl}
          {offerDetailsBodyEl}
        </div>

        {/* Claim Panel, Map & Reviews */}
        <div className="px-4 pt-4 space-y-4">
          {claimCardEl}

          {activeBranch && (
            <div className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">Lokasi Mitra</h2>
              <PartnerMapCard
                partnerName={offer.partner?.name}
                branch={activeBranch}
                rating={offer.partner?.rating}
                reviewCount={offer.partner?.review_count}
              />
            </div>
          )}

          {reviewsCardEl}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-5 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </button>
        <button
          type="button"
          onClick={handleToggleFavorite}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${offer.is_favorited ? 'gratoz-heart-pop fill-rose-500 text-rose-500' : ''}`} />
          {offer.is_favorited ? 'Tersimpan' : 'Simpan Favorit'}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left Main Content (2 cols on Desktop) */}
        <div className="col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="relative h-80 bg-slate-100">
              <img
                src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
                alt={offer.title}
                onError={(e) => {
                  e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                }}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className={`px-3 py-1 rounded-xl text-xs font-extrabold shadow ${offer.requires_purchase ? 'bg-amber-500 text-white' : 'bg-[#0B7A4B] text-white'}`}>
                  {offer.badge_text}
                </span>
                <span className={`px-3 py-1 rounded-xl text-xs font-bold ${isFun ? 'bg-violet-600 text-white' : 'bg-white/95 text-[#0B7A4B]'}`}>
                  GRATOZ {offer.category?.name} • {offer.subcategory}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900">{offer.title}</h1>
                  <p className="text-sm font-semibold text-slate-600 mt-1">{offer.partner?.name}</p>
                </div>
                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {offer.partner?.rating?.toFixed(1)} ({offer.partner?.review_count})
                  </span>
                  {activeBranch && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-[#0B7A4B]" />
                      {activeBranch.distance_km} km
                    </span>
                  )}
                </div>
              </div>

              {summaryMetricsEl}
              {transparencyBannerEl}
              {offerDetailsBodyEl}
            </div>
          </div>

          {/* Partner Location Map */}
          {activeBranch && (
            <div className="space-y-2.5">
              <h2 className="text-lg font-extrabold text-slate-900">Lokasi Mitra</h2>
              <PartnerMapCard
                partnerName={offer.partner?.name}
                branch={activeBranch}
                rating={offer.partner?.rating}
                reviewCount={offer.partner?.review_count}
              />
            </div>
          )}

          {reviewsCardEl}
        </div>

        {/* Right Sticky Claim / Reservation Panel */}
        <div className="space-y-4">{claimCardEl}</div>
      </div>
    </div>
  );
}
