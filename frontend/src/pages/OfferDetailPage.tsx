import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Clock,
  Coffee,
  FileText,
  Gift,
  Heart,
  Image as ImageIcon,
  Info,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Share2,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  Users,
  Utensils,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiRequest, fetchLiveOfferStocks } from '../api/client';
import { FunTicketsGlyph } from '../components/CategoryIcon';
import { CustomSelect } from '../components/CustomSelect';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { PullToRefresh } from '../components/PullToRefresh';
import { HeroBannerSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { WalletTopupModal } from '../components/WalletTopupModal';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import type { EligibilityInfo, Offer, SlotAvailability, Voucher } from '../types/gratoz';
import { formatDateId, formatRupiah, getOfferFallbackSvg } from '../utils/format';
import { applySeoMeta, getSiteUrl, resolveAbsoluteSeoUrl } from '../utils/seo';

export function OfferDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, userCoords, isMobileView, refreshUser } = useAuth();
  const { confirm } = useConfirm();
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
  const [walletOpen, setWalletOpen] = useState(false);
  const [syncedBalance, setSyncedBalance] = useState<number | null>(null);
  const claimFee = eligibility?.claim_fee ?? 0;
  const balance = syncedBalance ?? Number(user?.wallet_balance ?? 0);

  const syncLiveBalance = async (): Promise<number> => {
    if (!user) return 0;
    try {
      const wRes = await apiRequest<{ wallet_balance: number }>('/wallet');
      if (typeof wRes.wallet_balance === 'number') {
        setSyncedBalance(wRes.wallet_balance);
        if (wRes.wallet_balance !== Number(user.wallet_balance ?? 0)) {
          void refreshUser();
        }
        return wRes.wallet_balance;
      }
    } catch {
      // Fallback to cached user wallet_balance
    }
    return Number(user.wallet_balance ?? 0);
  };

  useEffect(() => {
    if (!user) {
      setSyncedBalance(null);
      return;
    }
    void syncLiveBalance();
  }, [user?.id, user?.wallet_balance]);

  const claimFeeNoteEl = claimFee > 0 && (
    <p className="text-xs text-center text-slate-600 leading-relaxed">
      1 tiket voucher = 1 penawaran. Harga <strong>{formatRupiah(claimFee)}</strong> dipotong dari saldo
      {user && <> (saldo Anda {formatRupiah(balance)})</>}. Berlaku{' '}
      {offer?.reservation_mode && offer.reservation_mode !== 'none' ? 'sampai akhir hari reservasi' : 'maksimal 24 jam'}. Saldo
      kembali otomatis jika ditolak mitra, tidak kembali jika dibatalkan atau kedaluwarsa.
    </p>
  );
  const walletModalEl = (
    <WalletTopupModal
      open={walletOpen}
      onClose={() => {
        setWalletOpen(false);
        void syncLiveBalance();
      }}
    />
  );
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const mapSectionRef = useRef<HTMLDivElement>(null);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  const reloadOffer = async () => {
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
    setOffer(res.offer);
    setEligibility(res.eligibility);
    setSlotAvailability(res.slot_availability || []);
  };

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

  const liveOfferId = offer?.id ?? null;
  useEffect(() => {
    if (!liveOfferId) return;
    let active = true;
    const syncStock = async () => {
      try {
        const stocks = await fetchLiveOfferStocks([liveOfferId]);
        const live = stocks.find((s) => s.id === liveOfferId);
        if (!live || !active) return;
        setOffer((prev) =>
          prev && prev.id === liveOfferId
            ? {
                ...prev,
                quota_total: live.quota_total,
                quota_remaining: live.quota_remaining,
                claimed_new_count: live.claimed_new_count,
                claimed_returning_count: live.claimed_returning_count,
                status: live.status,
              }
            : prev
        );
      } catch {
        // silent background stock sync
      }
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncStock();
      }
    }, 15_000);
    const onFocus = () => void syncStock();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [liveOfferId]);

  useEffect(() => {
    if (!offer) return;
    const partnerName = offer.partner?.name || 'Mitra GRATOZ';
    const cityName = offer.branches?.[0]?.city || 'Indonesia';
    const desc =
      offer.description?.trim() ||
      `Klaim ${offer.title} gratis di ${partnerName} (${cityName}) via QR GRATOZ.`;
    const canonicalPath = `/offers/${offer.slug || slug}`;
    applySeoMeta({
      title: `${offer.title} — ${partnerName} | GRATOZ`,
      description: desc,
      canonicalPath,
      imageUrl: offer.image_url || offer.partner?.cover_url,
      ogType: 'product',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: offer.title,
        description: desc,
        image: resolveAbsoluteSeoUrl(offer.image_url || offer.partner?.cover_url),
        brand: {
          '@type': 'Brand',
          name: partnerName,
        },
        offers: {
          '@type': 'Offer',
          url: `${getSiteUrl()}${canonicalPath}`,
          priceCurrency: 'IDR',
          price: String(claimFee),
          availability:
            offer.quota_remaining > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
      },
    });
  }, [offer, slug, claimFee]);

  const handleToggleFavorite = async () => {
    if (!offer) return;
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Menyimpan Favorit',
      });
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
      if (err instanceof ApiError && err.status === 401) return;
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  const handleClaim = async () => {
    if (!offer) return;
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Membeli Tiket Voucher',
      });
      return;
    }

    const liveBalance = await syncLiveBalance();

    if (liveBalance < claimFee) {
      const goTopup = await confirm({
        title: 'Saldo Gratoz Belum Mencukupi',
        description:
          'Untuk membeli 1 tiket voucher penawaran ini, isi Saldo Gratoz Anda terlebih dahulu (minimal top-up Rp 2.000 via QRIS).',
        details: [
          { label: 'Harga 1 Tiket Voucher', value: formatRupiah(claimFee) },
          { label: 'Saldo Saat Ini', value: formatRupiah(liveBalance) },
          { label: 'Kekurangan Saldo', value: formatRupiah(claimFee - liveBalance), highlight: true },
        ],
        confirmLabel: 'Top-up Saldo Sekarang',
        cancelLabel: 'Nanti Saja',
        tone: 'warning',
        icon: 'warning',
      });
      if (goTopup) {
        setWalletOpen(true);
      }
      return;
    }

    const branchLabel =
      offer.branches?.find((b) => b.id === selectedBranchId)?.name ||
      offer.partner?.name ||
      'Mitra GRATOZ';

    const ok = await confirm({
      title:
        claimFee > 0
          ? 'Konfirmasi Pembelian Tiket Voucher'
          : 'Konfirmasi Klaim Voucher Gratis',
      description: `1 tiket voucher berlaku untuk 1 ${offer.category?.slug === 'fun' ? 'sesi hiburan' : 'porsi makanan/minuman'} pada penawaran "${offer.title}" di ${branchLabel}.`,
      details: [
        { label: 'Jumlah Tiket', value: '1 Tiket Voucher' },
        ...(offer.reservation_mode !== 'none'
          ? [
              {
                label: 'Jadwal & Tamu',
                value: `${formatDateId(selectedDate)} • ${selectedSlot} (${partySize} org)`,
              },
            ]
          : []),
        ...(claimFee > 0
          ? [
              { label: 'Harga Tiket (Potong Saldo)', value: formatRupiah(claimFee) },
              { label: 'Saldo Aktif Saat Ini', value: formatRupiah(liveBalance) },
              {
                label: 'Sisa Saldo Setelah Beli',
                value: formatRupiah(liveBalance - claimFee),
                highlight: true,
              },
            ]
          : [{ label: 'Biaya Klaim', value: 'GRATIS (Rp 0)', highlight: true }]),
      ],
      confirmLabel: claimFee > 0 ? `Beli Tiket • ${formatRupiah(claimFee)}` : 'Konfirmasi Klaim',
      cancelLabel: 'Batal',
      tone: 'emerald',
      icon: 'check',
    });

    if (!ok) return;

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
            confirmed_fee: claimFee,
          }),
        }
      );
      showToast(res.message, 'success');
      void refreshUser();
      navigate(`/vouchers/${res.voucher.uid || res.voucher.id}`, { state: { justClaimed: true }, replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Klaim voucher gagal.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  // Build real gallery images from DB fields (offer image, partner menu photos, partner cover)
  const galleryImages = useMemo(() => {
    if (!offer) return [] as { url: string; label: string }[];
    const seen = new Set<string>();
    const list: { url: string; label: string }[] = [];
    const pushUnique = (url: string | null | undefined, label: string) => {
      const clean = url?.trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({ url: clean, label });
    };
    pushUnique(offer.image_url, offer.title);
    for (const mi of offer.partner?.menu_items || []) {
      pushUnique(mi.image_url, mi.name);
    }
    pushUnique(offer.partner?.cover_url, `Lokasi ${offer.partner?.name || 'Mitra'}`);
    return list.slice(0, 5);
  }, [offer]);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = offer?.title || 'Penawaran GRATOZ';
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast('Tautan penawaran berhasil disalin.', 'success');
    } catch {
      showToast('Gagal menyalin tautan penawaran.', 'error');
    }
  };

  if (loading) {
    if (isMobileView) {
      return (
        <div className="space-y-4 pb-6 px-3.5 pt-3">
          <HeroBannerSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </div>
      );
    }
    return (
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-4">
        <HeroBannerSkeleton />
        <div className="grid grid-cols-2 gap-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
        </div>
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

  // Screen 6 now navigates directly to /vouchers/:id with justClaimed state (Blueprint CU-09)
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
        {!offer.requires_purchase && (offer.original_price ?? 0) > 0 && (
          <div className="flex items-baseline gap-1 flex-wrap mt-1">
            <span className="text-[10px] font-semibold text-slate-400 line-through">
              {formatRupiah(offer.original_price ?? 0)}
            </span>
            <span className="text-[11px] font-extrabold text-[#0B7A4B]">Rp 0</span>
          </div>
        )}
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
      <div className="space-y-1 min-w-0">
        <p className="text-[13px] font-extrabold text-slate-900 leading-snug">
          {offer.requires_purchase
            ? 'Transparansi Program BONUS / Pembelian'
            : 'Jaminan Manfaat GRATIS GRATOZ'}
        </p>
        <p className="text-xs text-slate-700 leading-relaxed">
          {offer.purchase_requirement_note}
          {offer.admin_fee_amount > 0 && ` • Biaya administrasi: ${formatRupiah(offer.admin_fee_amount)}.`}
        </p>
        {offer.optional_upsell_note && (
          <p className="text-[11.5px] text-slate-500 italic leading-relaxed">{offer.optional_upsell_note}</p>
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
        className={`w-full py-3.5 px-5 rounded-2xl font-extrabold text-sm shadow-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
          isFun
            ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-900/15'
            : 'bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 shadow-amber-900/15'
        }`}
      >
        {claiming ? (
          'Memproses Klaim...'
        ) : !user ? (
          'Masuk untuk Klaim Voucher'
        ) : offer.reservation_mode !== 'none' ? (
          <>
            <FunTicketsGlyph className="w-4 h-4" cutoutColor="#7C3AED" />
            Pesan Jadwal & Klaim{claimFee > 0 && ` • ${formatRupiah(claimFee)}`}
          </>
        ) : (
          <>
            <Ticket className="w-4 h-4" />
            {claimFee > 0 ? `Klaim Voucher • ${formatRupiah(claimFee)}` : 'Klaim Voucher Gratis'}
          </>
        )}
      </button>

      {claimFeeNoteEl}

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
      <>
      <PullToRefresh onRefresh={reloadOffer} className="pb-4">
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
              <Link
                to={`/mitra/${offer.partner?.slug}`}
                className="text-xs font-bold text-[#0B7A4B] hover:underline inline-flex items-center gap-0.5"
              >
                {offer.partner?.name} ›
              </Link>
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
      </PullToRefresh>
      {walletModalEl}
      </>
    );
  }

  return (
    <>
    <PullToRefresh onRefresh={reloadOffer} className="max-w-6xl mx-auto w-full px-6 py-4 space-y-6">
      {/* Sub-header Bar matching Desktop Mockup */}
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
          <h2 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
            Detail Penawaran
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleShare}
            title="Bagikan penawaran"
            aria-label="Bagikan penawaran"
            className="w-10 h-10 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-slate-700 hover:text-[#044B2F] flex items-center justify-center transition cursor-pointer"
          >
            <Share2 className="w-5 h-5 stroke-[2]" />
          </button>
          <button
            type="button"
            onClick={handleToggleFavorite}
            title={offer.is_favorited ? 'Hapus dari favorit' : 'Simpan favorit'}
            aria-label={offer.is_favorited ? 'Hapus dari favorit' : 'Simpan favorit'}
            className="w-10 h-10 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-slate-700 hover:text-rose-500 flex items-center justify-center transition cursor-pointer"
          >
            <Heart
              className={`w-5 h-5 stroke-[2] ${
                offer.is_favorited ? 'gratoz-heart-pop fill-rose-500 text-rose-500' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Primary 2-Column Showcase matching Desktop Mockup */}
      {(() => {
        const safeIdx = galleryImages.length > 0 ? activePhotoIdx % galleryImages.length : 0;
        const activePhoto =
          galleryImages[safeIdx]?.url ||
          offer.image_url ||
          getOfferFallbackSvg(offer.category?.slug, offer.title);
        const unitLabel = isFun ? 'voucher' : 'porsi';
        const rawPhone = activeBranch?.phone || offer.partner?.phone || '';
        const waDigits = rawPhone.replace(/\D/g, '');
        const waHref = waDigits
          ? `https://wa.me/${waDigits.startsWith('0') ? '62' + waDigits.slice(1) : waDigits}?text=${encodeURIComponent(
              `Halo ${offer.partner?.name || 'Mitra GRATOZ'}, saya ingin bertanya mengenai penawaran "${offer.title}" di GRATOZ.`
            )}`
          : null;
        const leadSentence =
          offer.description?.split(/(?<=[.!?])\s+/)[0] || offer.benefit_label;

        return (
          <div className="grid grid-cols-[1.03fr_1.1fr] gap-7 items-start">
            {/* LEFT COLUMN: Gallery + Thumbnails + Lokasi & Informasi Mitra */}
            <div className="space-y-3.5 min-w-0">
              {/* Main Photo Card */}
              <div className="relative aspect-[4/3] w-full rounded-[26px] overflow-hidden bg-slate-100 border border-slate-200/80 shadow-sm">
                <img
                  src={activePhoto}
                  alt={galleryImages[safeIdx]?.label || offer.title}
                  onError={(e) => {
                    e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                  }}
                  className="w-full h-full object-cover"
                />

                {/* Top-Left Category Pill */}
                <span
                  className={`absolute top-4 left-4 px-3.5 py-1.5 rounded-full text-xs font-extrabold text-white shadow-md inline-flex items-center gap-1.5 uppercase tracking-wide ${
                    isFun ? 'bg-violet-700/95' : 'bg-[#085A38]/95'
                  }`}
                >
                  {isFun ? (
                    <FunTicketsGlyph className="w-3.5 h-3.5" cutoutColor="#6D28D9" />
                  ) : (
                    <Utensils className="w-3.5 h-3.5" />
                  )}
                  {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
                </span>

                {/* Top-Right Tilted Yellow Badge ("Gratis" / Badge Text) */}
                <span
                  className={`absolute top-4 right-4 px-4 py-1.5 rounded-xl font-black text-[22px] leading-none shadow-lg rotate-[6deg] ${
                    offer.requires_purchase
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#FFD23F] text-[#044B2F]'
                  }`}
                >
                  {offer.requires_purchase ? offer.badge_text : 'Gratis'}
                </span>

                {/* Bottom-Left Partner Logo Card */}
                <Link
                  to={`/mitra/${offer.partner?.slug}`}
                  className="absolute bottom-4 left-4 w-[86px] rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-100 shadow-lg p-2 flex flex-col items-center justify-center text-center hover:scale-[1.03] transition"
                >
                  {offer.partner?.logo_url ? (
                    <img
                      src={offer.partner.logo_url}
                      alt={offer.partner.name}
                      className="w-11 h-11 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center">
                      {isFun ? (
                        <Ticket className="w-5 h-5 text-violet-700" />
                      ) : (
                        <Coffee className="w-5 h-5 text-[#6D3B1F]" />
                      )}
                    </span>
                  )}
                  <span className="text-[11px] font-extrabold text-slate-900 leading-tight mt-1 line-clamp-2">
                    {offer.partner?.name}
                  </span>
                </Link>

                {/* Bottom-Right Photo Counter */}
                <span className="absolute bottom-4 right-4 px-3 py-1 rounded-xl bg-black/65 backdrop-blur-xs text-white text-xs font-bold inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {safeIdx + 1}/{Math.max(1, galleryImages.length)}
                </span>
              </div>

              {/* Clickable Real Thumbnail Strip */}
              {galleryImages.length > 1 && (
                <div className="grid grid-cols-5 gap-2.5">
                  {galleryImages.map((img, i) => {
                    const active = i === safeIdx;
                    return (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => setActivePhotoIdx(i)}
                        aria-label={`Lihat foto ${i + 1}: ${img.label}`}
                        className={`relative aspect-[16/11] rounded-xl overflow-hidden border-2 transition cursor-pointer bg-slate-100 ${
                          active
                            ? 'border-[#F5B700] ring-2 ring-[#F5B700]/35 shadow-sm'
                            : 'border-slate-200/80 hover:border-[#0B7A4B]/60 opacity-90 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.label}
                          onError={(e) => {
                            e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
                          }}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Lokasi & Informasi Mitra Card */}
              {activeBranch && (
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[16px] font-extrabold text-slate-900 flex items-center gap-2">
                      <Store className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                      <span>Lokasi &amp; Informasi Mitra</span>
                    </h3>
                    <Link
                      to={`/mitra/${offer.partner?.slug}`}
                      className="text-xs font-bold text-[#0B7A4B] hover:underline whitespace-nowrap"
                    >
                      Profil Mitra ›
                    </Link>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="w-[118px] h-[78px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
                      <img
                        src={
                          offer.partner?.cover_url ||
                          offer.image_url ||
                          getOfferFallbackSvg(offer.category?.slug, offer.partner?.name || offer.title)
                        }
                        alt={offer.partner?.name || 'Mitra'}
                        onError={(e) => {
                          e.currentTarget.src = getOfferFallbackSvg(
                            offer.category?.slug,
                            offer.partner?.name || offer.title
                          );
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1 text-[12px] text-slate-700">
                      <p className="flex items-start gap-1.5 leading-snug">
                        <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
                        <span className="line-clamp-2 font-medium">
                          {activeBranch.address}
                          {activeBranch.district ? `, ${activeBranch.district}` : ''}, {activeBranch.city}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-600 font-medium">
                        <Navigation className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span>± {activeBranch.distance_km} km dari lokasi Anda</span>
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                        className="inline-flex items-center gap-1.5 font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                      >
                        <MapIcon className="w-3.5 h-3.5" />
                        <span>Lihat di Peta</span>
                      </button>
                    </div>

                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200/90 hover:border-[#0B7A4B]/50 shadow-2xs inline-flex items-center gap-2 text-xs font-extrabold text-slate-800 shrink-0 transition"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-[17px] h-[17px]"
                            aria-hidden="true"
                          >
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
                          </svg>
                        </span>
                        <span className="leading-tight text-left">
                          Hubungi
                          <br />
                          Mitra
                        </span>
                      </a>
                    ) : (
                      <Link
                        to={`/mitra/${offer.partner?.slug}`}
                        className="px-3.5 py-2.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200/90 hover:border-[#0B7A4B]/50 shadow-2xs inline-flex items-center gap-2 text-xs font-extrabold text-slate-800 shrink-0 transition"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#0B7A4B] text-white flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4" />
                        </span>
                        <span className="leading-tight text-left">
                          Info
                          <br />
                          Mitra
                        </span>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Title, Rating, 4-Col Stats, Tentang, S&K, Prominent Yellow CTA */}
            <div className="space-y-3.5 min-w-0">
              {/* Title + Lead + Partner/Rating Bar */}
              <div className="space-y-1.5">
                <h1 className="text-[32px] font-extrabold text-[#044B2F] tracking-tight leading-[1.12]">
                  {offer.title}
                </h1>
                <p className="text-[14.5px] text-slate-700 leading-snug line-clamp-2">
                  {leadSentence}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[13.5px]">
                  <Link
                    to={`/mitra/${offer.partner?.slug}`}
                    className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 hover:text-[#0B7A4B] transition"
                  >
                    <MapPin className="w-4 h-4 text-[#0B7A4B] fill-[#0B7A4B]/20 shrink-0" />
                    <span>
                      {offer.partner?.name}
                      {activeBranch?.district || activeBranch?.city
                        ? ` – ${activeBranch.district || activeBranch.city}`
                        : ''}
                    </span>
                  </Link>
                  <span className="h-4 w-px bg-slate-300" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() =>
                      reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    className="inline-flex items-center gap-1 font-extrabold text-slate-900 hover:text-[#0B7A4B] cursor-pointer transition"
                  >
                    <Star className="w-4 h-4 fill-[#FACC15] text-[#F59E0B] shrink-0" />
                    <span>{(offer.partner?.rating ?? 0).toFixed(1).replace('.', ',')}</span>
                    <span className="font-semibold text-slate-600">
                      ({(offer.partner?.review_count ?? 0).toLocaleString('id-ID')} ulasan)
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                </div>
              </div>

              {/* 4-Column Stats Strip Card */}
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs py-3.5 px-2 grid grid-cols-4 divide-x divide-slate-200 text-center">
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  {isFun ? (
                    <Ticket className="w-5 h-5 text-[#0B7A4B]" />
                  ) : (
                    <Utensils className="w-5 h-5 text-[#0B7A4B]" />
                  )}
                  <span className="text-[11px] font-medium text-slate-500">Kuota Awal</span>
                  <span className="text-[14px] font-extrabold text-slate-900 leading-tight">
                    {offer.quota_total} {unitLabel}
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Layers className="w-5 h-5 text-[#0B7A4B]" />
                  <span className="text-[11px] font-medium text-slate-500">Sisa Kuota</span>
                  <span className="text-[14px] font-extrabold text-[#0B9E4E] leading-tight">
                    {offer.quota_remaining} {unitLabel}
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Calendar className="w-5 h-5 text-[#0B7A4B]" />
                  <span className="text-[11px] font-medium text-slate-500">Berlaku s.d.</span>
                  <span className="text-[14px] font-extrabold text-slate-900 leading-tight">
                    {formatDateId(offer.ends_at)}
                  </span>
                </div>
                <div className="px-2 flex flex-col items-center gap-1 min-w-0">
                  <Clock className="w-5 h-5 text-[#0B7A4B]" />
                  <span className="text-[11px] font-medium text-slate-500">Jam Pengambilan</span>
                  <span className="text-[13px] font-extrabold text-slate-900 leading-tight line-clamp-1">
                    {offer.time_window_label || activeBranch?.operating_hours || 'Operasional'}
                  </span>
                </div>
              </div>

              {/* Tentang Penawaran Card */}
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex items-start gap-3">
                <FileText className="w-5 h-5 text-[#0B7A4B] shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-[15.5px] font-extrabold text-slate-900 leading-tight">
                    Tentang Penawaran
                  </h2>
                  <p className="text-[13.5px] text-slate-700 leading-relaxed">{offer.description}</p>
                  {!offer.requires_purchase && (offer.original_price ?? 0) > 0 && (
                    <div className="flex items-center gap-2 pt-0.5 text-xs">
                      <span className="font-semibold text-slate-500">Nilai manfaat normal:</span>
                      <span className="text-slate-400 line-through font-semibold">
                        {formatRupiah(offer.original_price ?? 0)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#0B7A4B] font-extrabold">
                        Rp 0 (GRATIS)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Syarat & Ketentuan Card */}
              {offer.terms && offer.terms.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#0B7A4B] shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="text-[15.5px] font-extrabold text-slate-900 leading-tight">
                      Syarat &amp; Ketentuan
                    </h2>
                    <ul className="space-y-1.5 text-[13px] text-slate-700">
                      {offer.terms.map((t, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 leading-snug">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A4B] shrink-0 mt-1.5" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Eligibility notice if member cannot claim */}
              {eligibility && !eligibility.eligible && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {eligibility.reason}
                </div>
              )}

              {/* Reservation / Multi-branch controls directly above CTA when required */}
              {offer.reservation_mode !== 'none' && (
                <div className="bg-violet-50/70 rounded-2xl border border-violet-200/80 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-violet-900">
                      Pilih Jadwal Reservasi ({offer.duration_minutes || 60} menit)
                    </p>
                    {eligibility && (
                      <span className="px-2 py-0.5 rounded-full bg-white text-violet-700 text-[10.5px] font-bold border border-violet-200">
                        {eligibility.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Tanggal</label>
                      <input
                        type="date"
                        value={selectedDate}
                        min={todayIso}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:border-violet-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Jumlah Pengunjung</label>
                      <CustomSelect
                        value={String(partySize)}
                        onChange={(val) => setPartySize(Number(val))}
                        ariaLabel="Jumlah Pengunjung"
                        buttonClassName="bg-white"
                        options={[1, 2, 3, 4].map((n) => ({
                          value: String(n),
                          label: `${n} Orang`,
                        }))}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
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
              )}

              {/* Prominent Full-Width Golden-Yellow Claim CTA */}
              <button
                type="button"
                disabled={claiming || (eligibility !== null && !eligibility.eligible)}
                onClick={handleClaim}
                className={`gratoz-press w-full py-4 px-6 rounded-2xl font-extrabold text-[19px] shadow-md transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 ${
                  isFun && offer.reservation_mode !== 'none'
                    ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-900/20'
                    : 'bg-[#FFD23F] hover:bg-[#F5B700] text-[#044B2F] shadow-amber-900/15'
                }`}
              >
                {claiming ? (
                  'Memproses Klaim...'
                ) : !user ? (
                  <>
                    <Ticket className="w-6 h-6 stroke-[2.2]" />
                    Masuk untuk Klaim Voucher
                  </>
                ) : offer.reservation_mode !== 'none' ? (
                  <>
                    <FunTicketsGlyph className="w-6 h-6" cutoutColor="#7C3AED" />
                    Pesan Jadwal &amp; Klaim{claimFee > 0 && ` • ${formatRupiah(claimFee)}`}
                  </>
                ) : (
                  <>
                    <Ticket className="w-6 h-6 stroke-[2.2]" />
                    {claimFee > 0 ? `Klaim Voucher • ${formatRupiah(claimFee)}` : 'Klaim Voucher Gratis'}
                  </>
                )}
              </button>
              {claimFeeNoteEl}
            </div>
          </div>
        );
      })()}

      {/* Secondary Organized Desktop Band (Preserves 100% of Existing Features!) */}
      <div className="grid grid-cols-3 gap-5 items-start pt-1">
        {/* Transparansi & Detail Tambahan */}
        <div className="col-span-2 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
          {transparencyBannerEl}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-0.5">
              <span className="text-slate-400 font-semibold text-[11px]">Jam &amp; Hari Berlaku</span>
              <p className="font-bold text-slate-800">
                {offer.operating_days || 'Setiap hari'} • {offer.time_window_label || 'Jam operasional'}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-0.5">
              <span className="text-slate-400 font-semibold text-[11px]">Sasaran &amp; Batas Klaim</span>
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

          {(offer.no_show_policy || offer.cancellation_policy) && (
            <div className="p-3.5 rounded-2xl bg-violet-50/70 border border-violet-100 space-y-1 text-xs">
              <p className="font-bold text-violet-900 flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                Kebijakan Reservasi &amp; No-Show (GRATOZ FUN)
              </p>
              {offer.no_show_policy && <p className="text-slate-700">• No-Show: {offer.no_show_policy}</p>}
              {offer.cancellation_policy && <p className="text-slate-700">• Pembatalan: {offer.cancellation_policy}</p>}
            </div>
          )}
        </div>

        {/* Pengambilan Manfaat & Pemilih Cabang (All existing controls preserved!) */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Pengambilan Manfaat
            </span>
            {eligibility && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                  eligibility.customer_segment === 'new_customer'
                    ? 'bg-emerald-50 text-[#0B7A4B]'
                    : 'bg-blue-50 text-blue-700'
                }`}
              >
                {eligibility.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
              </span>
            )}
          </div>

          <div>
            <p className="text-base font-extrabold text-[#0B7A4B]">{offer.benefit_label}</p>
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

          <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-slate-100">
            Member boleh menggunakan GRATOZ FOOD &amp; FUN di hari yang sama selama jadwal tidak bertabrakan.
          </p>
        </div>
      </div>

      {/* Interactive Partner Map Section */}
      {activeBranch && (
        <div ref={mapSectionRef} className="space-y-2.5 scroll-mt-24">
          <h2 className="text-lg font-extrabold text-slate-900">Peta Lokasi &amp; Rute Mitra</h2>
          <PartnerMapCard
            partnerName={offer.partner?.name}
            branch={activeBranch}
            rating={offer.partner?.rating}
            reviewCount={offer.partner?.review_count}
          />
        </div>
      )}

      {/* Member Reviews Section */}
      <div ref={reviewsSectionRef} className="scroll-mt-24">
        {reviewsCardEl}
      </div>
    </PullToRefresh>
    {walletModalEl}
    </>
  );
}
