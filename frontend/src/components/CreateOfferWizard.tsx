import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Layers,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Send,
  Settings,
  Store,
  Tag,
  Ticket,
  Type,
  User as UserIcon,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Category, PartnerBranch, PartnerSummary } from '../types/gratoz';
import { formatDateId } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type OfferTypeOption = 'free' | 'discount' | 'other';
type QuotaMode = 'daily' | 'total';
type ClaimFrequency = 'daily' | 'period' | 'unlimited';
type ScheduleType = 'range' | 'weekly' | 'everyday';
type EligibilityType = 'all' | 'new_customer' | 'returning_customer';

const DAY_LIST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

const DEFAULT_CLAIM_CONDITIONS = [
  'Wajib menunjukkan QR voucher di kasir',
  'Berlaku sesuai jadwal dan jam layanan',
  'Hanya untuk makan di tempat (dine in)',
  'Tidak dapat digabung dengan promo lain',
] as const;

function toInputDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatInputDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return formatDateId(parsed.toISOString());
}

function RadioDot({ checked }: { checked: boolean }) {
  return (
    <span
      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
        checked ? 'border-[#0B7A4B]' : 'border-slate-300'
      }`}
    >
      {checked && <span className="w-2 h-2 rounded-full bg-[#0B7A4B]" />}
    </span>
  );
}

function CheckBoxIcon({ checked }: { checked: boolean }) {
  return (
    <span
      className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition ${
        checked
          ? 'bg-[#0B7A4B] border-[#0B7A4B] text-white'
          : 'bg-white border-slate-300 text-transparent'
      }`}
    >
      <Check className="w-3 h-3 stroke-[3.2]" />
    </span>
  );
}

function WaveBanner({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-[18px] px-3.5 py-3 text-white flex items-center gap-3 shadow-[0_10px_22px_-14px_rgba(4,75,47,0.55)]"
      style={{
        background:
          'linear-gradient(118deg, #035937 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
      }}
    >
      <svg
        viewBox="0 0 420 96"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M0 70C90 92 180 48 290 74C350 88 388 46 420 22V96H0V70Z"
          fill="#4ADE80"
          fillOpacity="0.28"
        />
        <path d="M0 0H120C82 22 48 54 0 88V0Z" fill="#023F27" fillOpacity="0.4" />
      </svg>
      <div className="relative z-10 shrink-0">{icon}</div>
      <div className="relative z-10 min-w-0 space-y-0.5">
        <h2 className="text-[15.5px] sm:text-lg font-extrabold leading-tight tracking-tight text-white">
          {title}
        </h2>
        <p className="text-[10px] sm:text-[11px] text-emerald-50/95 leading-snug">
          {subtitle}
        </p>
      </div>
    </section>
  );
}

interface CreateOfferWizardProps {
  open: boolean;
  partners: PartnerSummary[];
  defaultPartnerId: number;
  branches: PartnerBranch[];
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateOfferWizard({
  open,
  partners,
  defaultPartnerId,
  branches,
  onClose,
  onSuccess,
}: CreateOfferWizardProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [step4View, setStep4View] = useState<'terms' | 'preview'>('terms');
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  // Step 1: Info Dasar
  const [partnerId, setPartnerId] = useState<number>(defaultPartnerId || partners[0]?.id || 0);
  const [title, setTitle] = useState('');
  const [categorySlug, setCategorySlug] = useState<'food' | 'fun'>('food');
  const [offerType, setOfferType] = useState<OfferTypeOption>('free');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  // Step 2: Detail & Kuota
  const [benefitDetail, setBenefitDetail] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [quotaMode, setQuotaMode] = useState<QuotaMode>('daily');
  const [quotaAmount, setQuotaAmount] = useState(50);
  const [claimFrequency, setClaimFrequency] = useState<ClaimFrequency>('daily');
  const [showExtraRules, setShowExtraRules] = useState(false);
  const [subcategory, setSubcategory] = useState('Restoran');
  const [requiresPurchase, setRequiresPurchase] = useState(false);
  const [purchaseNote, setPurchaseNote] = useState('');
  const [reservationMode, setReservationMode] = useState<'none' | 'auto' | 'approval'>('none');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [slotCapacity, setSlotCapacity] = useState(5);
  const [newCustomerPct, setNewCustomerPct] = useState(70);

  // Step 3: Jadwal & Lokasi
  const [scheduleType, setScheduleType] = useState<ScheduleType>('range');
  const [startDate, setStartDate] = useState(() => toInputDate(0));
  const [endDate, setEndDate] = useState(() => toInputDate(30));
  const [startTime, setStartTime] = useState('11:00');
  const [endTime, setEndTime] = useState('14:00');
  const [activeDays, setActiveDays] = useState<string[]>(['Sen', 'Sel', 'Rab', 'Kam', 'Jum']);
  const [selectedBranchIds, setSelectedBranchIds] = useState<number[]>([]);

  // Step 4a & 4b: Syarat, Preview & Ajukan
  const [eligibility, setEligibility] = useState<EligibilityType>('all');
  const [selectedConditions, setSelectedConditions] = useState<string[]>([
    DEFAULT_CLAIM_CONDITIONS[0],
    DEFAULT_CLAIM_CONDITIONS[1],
    DEFAULT_CLAIM_CONDITIONS[2],
  ]);
  const [extraTerms, setExtraTerms] = useState('');
  const [declared, setDeclared] = useState(false);
  const [expandedReview, setExpandedReview] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
  });

  useEffect(() => {
    if (!open) return;
    apiRequest<{ categories: Category[] }>('/categories')
      .then((res) => setCategories(res.categories.filter((c) => c.slug === 'food' || c.slug === 'fun')))
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const pid = defaultPartnerId || partners[0]?.id || 0;
    setPartnerId(pid);
    const partnerBranches = branches.filter((b) => b.partner_id === pid);
    const list = partnerBranches.length > 0 ? partnerBranches : branches;
    setSelectedBranchIds(list.slice(0, Math.min(2, list.length)).map((b) => b.id));
  }, [open, defaultPartnerId, partners, branches]);

  useEffect(() => {
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, step4View]);

  if (!open || typeof document === 'undefined') return null;

  const partnerBranches = branches.filter((b) => !partnerId || b.partner_id === partnerId);
  const branchList = partnerBranches.length > 0 ? partnerBranches : branches;
  const activePartner = partners.find((p) => p.id === partnerId) || partners[0] || null;
  const primaryPhoto =
    photos[0] ||
    (categorySlug === 'fun' ? '/images/karaoke-fun.jpg' : '/images/ayam-geprek.jpg');

  const offerTypeLabel =
    offerType === 'free'
      ? categorySlug === 'fun'
        ? 'Gratis (Free Sesi)'
        : 'Gratis (Free Menu)'
      : offerType === 'discount'
      ? 'Diskon'
      : 'Promo Lainnya';

  const benefitTypePayload =
    offerType === 'free'
      ? categorySlug === 'fun'
        ? 'free_service'
        : 'free_product'
      : offerType === 'discount'
      ? 'discount'
      : 'bonus';

  const claimFreqLabel =
    claimFrequency === 'daily'
      ? '1× per Hari per Member'
      : claimFrequency === 'period'
      ? '1× per Periode per Member'
      : 'Tanpa Batas (maks. 10×)';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photos.length >= 5) {
      showToast('Maksimal 5 foto penawaran.', 'info');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 5 MB.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await apiRequest<{ message: string; url: string }>('/business/offers/photo', {
        method: 'POST',
        body: formData,
      });
      setPhotos((prev) => [...prev, res.url]);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto', 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const toggleDay = (day: string) => {
    setActiveDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleBranch = (id: number) => {
    setSelectedBranchIds((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  };

  const toggleCondition = (cond: string) => {
    setSelectedConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const validateStep = (s: 1 | 2 | 3): boolean => {
    if (s === 1) {
      if (!title.trim()) {
        showToast('Judul Penawaran wajib diisi.', 'error');
        return false;
      }
      if (!description.trim()) {
        showToast('Deskripsi Penawaran wajib diisi.', 'error');
        return false;
      }
      return true;
    }
    if (s === 2) {
      if (!benefitDetail.trim()) {
        showToast('Detail Manfaat wajib diisi.', 'error');
        return false;
      }
      if (quotaAmount < 1) {
        showToast('Jumlah kuota minimal 1.', 'error');
        return false;
      }
      return true;
    }
    if (s === 3) {
      if (activeDays.length === 0) {
        showToast('Pilih minimal 1 hari berlaku.', 'error');
        return false;
      }
      if (branchList.length > 0 && selectedBranchIds.length === 0) {
        showToast('Pilih minimal 1 cabang berlaku.', 'error');
        return false;
      }
      return true;
    }
    return true;
  };

  const goNext = () => {
    if (step === 1 && validateStep(1)) setStep(2);
    else if (step === 2 && validateStep(2)) setStep(3);
    else if (step === 3 && validateStep(3)) {
      setStep4View('terms');
      setStep(4);
    }
  };

  const goBack = () => {
    if (step === 4 && step4View === 'preview') {
      setStep4View('terms');
    } else if (step > 1) {
      setStep((step - 1) as 1 | 2 | 3 | 4);
    } else {
      onClose();
    }
  };

  const buildTermsArray = (): string[] => {
    const extraLines = extraTerms
      .split('\n')
      .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
      .filter(Boolean);
    const merged = [...selectedConditions, ...extraLines];
    return merged.length > 0
      ? merged
      : ['Tunjukkan QR voucher dinamis di kasir.', 'Berlaku sesuai jadwal layanan cabang.'];
  };

  const handleSubmit = async (submitMode: 'draft' | 'review') => {
    if (submitMode === 'review') {
      if (!validateStep(1)) {
        setStep(1);
        return;
      }
      if (!validateStep(2)) {
        setStep(2);
        return;
      }
      if (!validateStep(3)) {
        setStep(3);
        return;
      }
      if (!declared) {
        showToast('Centang pernyataan kebenaran informasi sebelum mengajukan penawaran.', 'error');
        setStep(4);
        setStep4View('terms');
        return;
      }
    } else {
      if (!title.trim()) {
        showToast('Isi minimal Judul Penawaran untuk menyimpan draft.', 'error');
        setStep(1);
        return;
      }
    }

    setSubmitting(true);
    try {
      const effectivePartnerId = partnerId || partners[0]?.id;
      const quotaNew =
        eligibility === 'new_customer'
          ? quotaAmount
          : eligibility === 'returning_customer'
          ? 0
          : Math.round((quotaAmount * newCustomerPct) / 100);
      const quotaReturning =
        eligibility === 'new_customer'
          ? 0
          : eligibility === 'returning_customer'
          ? quotaAmount
          : Math.max(0, quotaAmount - quotaNew);

      const safeDesc = description.trim() || `Penawaran ${title.trim()} di ${activePartner?.name || 'mitra GRATOZ'}.`;
      const benefitLabel = (benefitDetail.trim() || title.trim()).slice(0, 100);
      const safeStart = startDate ? `${startDate}T00:00:00` : undefined;
      const endDateObj = endDate ? new Date(`${endDate}T23:59:59`) : null;
      const isFutureEnd = endDateObj && endDateObj.getTime() > Date.now();
      const safeEnd =
        scheduleType === 'everyday' || !isFutureEnd
          ? undefined
          : `${endDate}T23:59:59`;

      const res = await apiRequest<{ message: string }>('/business/offers', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: effectivePartnerId,
          category_slug: categorySlug,
          subcategory: subcategory || (categorySlug === 'fun' ? 'Hiburan' : 'Restoran'),
          title: title.trim(),
          benefit_type: benefitTypePayload,
          benefit_label: benefitLabel,
          original_price: Math.max(0, Number(originalPrice.replace(/\D/g, '')) || 0),
          requires_purchase: offerType === 'free' ? false : requiresPurchase,
          purchase_requirement_note:
            offerType === 'free' ? undefined : purchaseNote.trim() || undefined,
          description:
            benefitDetail.trim().length > 100
              ? `${safeDesc}\n\nDetail Manfaat: ${benefitDetail.trim()}`
              : safeDesc,
          terms: buildTermsArray(),
          image_url: photos[0] || undefined,
          quota_total: Math.max(1, quotaAmount),
          quota_new_customer: quotaNew,
          quota_returning_customer: quotaReturning,
          target_audience: eligibility,
          claim_limit_per_member: claimFrequency === 'unlimited' ? 10 : 1,
          claim_limit_per_partner_period: claimFrequency === 'daily' ? 3 : claimFrequency === 'period' ? 1 : 10,
          reservation_mode: categorySlug === 'fun' ? reservationMode : 'none',
          duration_minutes: categorySlug === 'fun' ? durationMinutes : null,
          slot_capacity: categorySlug === 'fun' ? slotCapacity : null,
          time_window_label: `${startTime.replace(':', '.')} - ${endTime.replace(':', '.')}`,
          operating_days:
            activeDays.length === 7 ? 'Setiap hari' : activeDays.join(', '),
          starts_at: scheduleType === 'everyday' ? undefined : safeStart,
          ends_at: safeEnd,
          branch_ids: selectedBranchIds,
          submit_mode: submitMode,
        }),
      });

      showToast(
        submitMode === 'draft'
          ? 'Draft penawaran berhasil disimpan!'
          : res.message || 'Penawaran berhasil diajukan untuk ditinjau tim GRATOZ!',
        'success'
      );

      // Reset wizard cleanly
      setStep(1);
      setStep4View('terms');
      setTitle('');
      setDescription('');
      setBenefitDetail('');
      setOriginalPrice('');
      setPhotos([]);
      setExtraTerms('');
      setDeclared(false);
      onSuccess();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan penawaran', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stepperItems = [
    { num: 1 as const, label: 'Info Dasar' },
    { num: 2 as const, label: 'Detail & Kuota' },
    { num: 3 as const, label: 'Jadwal & Lokasi' },
    { num: 4 as const, label: 'Preview & Ajukan' },
  ];

  const compactSummaryCard = (rightAction?: React.ReactNode) => (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 flex items-center gap-2.5">
      <div className="w-[62px] h-[50px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
        <img src={primaryPhoto} alt={title || 'Preview penawaran'} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="font-extrabold text-[12.5px] text-slate-900 truncate">
          {title.trim() || 'Judul Penawaran'}
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold ${
              categorySlug === 'fun' ? 'text-violet-700' : 'text-[#0B7A4B]'
            }`}
          >
            {categorySlug === 'fun' ? (
              <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" />
            ) : (
              <FoodGlyph className="w-3 h-3" />
            )}
            {categorySlug.toUpperCase()}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold">
            {offerTypeLabel}
          </span>
        </div>
      </div>
      {rightAction}
    </div>
  );

  const selectedBranchesText = branchList
    .filter((b) => selectedBranchIds.includes(b.id))
    .map((b, i) => (i === 0 && b.id === branchList[0]?.id ? `${b.name} (Cabang Utama)` : b.name));

  const wizardInner = (
    <div className="flex flex-col h-full bg-[#F7FAF8] overflow-hidden">
      {/* Hidden File Input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Top White Header */}
      <header className="bg-white border-b border-slate-100 px-3 h-13 flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali"
          className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <div className="inline-flex flex-col items-center leading-none shrink-0">
          <span className="font-black text-[18px] tracking-tight text-[#044B2F]">GRATOZ</span>
          <svg width="62" height="7" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
            <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
          </svg>
        </div>
        <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] text-slate-950 text-[8.5px] font-extrabold shrink-0">
          Business
        </span>
        <h1 className="text-[13px] font-extrabold text-slate-900 truncate flex-1">
          Buat Penawaran Baru
        </h1>
        {!isMobileView && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </header>

      {/* 4-Step Connected Stepper */}
      <div className="bg-white border-b border-slate-100 px-3 pt-2.5 pb-2 shrink-0">
        <div className="flex items-start justify-between relative">
          {/* Connecting baseline */}
          <div className="absolute top-[11px] left-[12%] right-[12%] h-[2px] bg-slate-200 pointer-events-none" />
          <div
            className="absolute top-[11px] left-[12%] h-[2px] bg-[#0B7A4B] transition-all duration-300 pointer-events-none"
            style={{ width: `${((step - 1) / 3) * 76}%` }}
          />
          {stepperItems.map((it) => {
            const done = step > it.num;
            const active = step === it.num;
            return (
              <button
                key={it.num}
                type="button"
                onClick={() => {
                  if (it.num < step || (it.num === 2 && validateStep(1))) {
                    setStep(it.num);
                    if (it.num === 4) setStep4View('terms');
                  }
                }}
                className="relative z-10 flex flex-col items-center gap-1 w-1/4 cursor-pointer"
              >
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center transition shadow-2xs ${
                    done
                      ? 'bg-[#16A34A] text-white'
                      : active
                      ? 'bg-[#0B6B43] text-white ring-4 ring-emerald-100'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : it.num}
                </span>
                <span
                  className={`text-[9.5px] leading-tight text-center ${
                    active ? 'font-extrabold text-[#044B2F]' : done ? 'font-bold text-slate-700' : 'font-semibold text-slate-400'
                  }`}
                >
                  {it.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Step Body */}
      <div ref={scrollBodyRef} className="flex-1 overflow-y-auto no-scrollbar px-3.5 py-3 space-y-3">
        {/* ================= STEP 1: INFO DASAR ================= */}
        {step === 1 && (
          <div className="gratoz-page-enter space-y-3">
            <WaveBanner
              title="Informasi Dasar Penawaran"
              subtitle="Lengkapi informasi utama penawaran Anda. Pastikan menarik, jelas, dan sesuai kebijakan GRATOZ."
              icon={
                <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
                  <rect x="6" y="22" width="44" height="28" rx="4" fill="#FFFFFF" />
                  <rect x="11" y="27" width="34" height="18" rx="3" fill="#DCFCE7" />
                  <path d="M8 6H48L53 20C53 23 50.5 25 47.5 25C44.5 25 42 23 42 20C42 23 39.5 25 36.5 25C33.5 25 31 23 31 20C31 23 28.5 25 25.5 25C22.5 25 20 23 20 20C20 23 17.5 25 14.5 25C11.5 25 9 23 9 20C9 23 6.5 25 4 25C2.5 25 1.5 23.5 2 21L8 6Z" fill="#FFF7ED" />
                  <path d="M8 6H18L14 23C13 24.5 11 25 9 25C6 25 3 23.5 2 21L8 6Z" fill="#F59E0B" />
                  <path d="M27 6H37L36.5 23C36 24.5 34 25 31 25C28 25 25.5 23.5 25 21L27 6Z" fill="#F59E0B" />
                  <g transform="rotate(-10 47 41)">
                    <rect x="33" y="30" width="28" height="20" rx="5" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.5" />
                    <text x="47" y="45" textAnchor="middle" fill="#044B2F" fontSize="13" fontWeight="900">%</text>
                  </g>
                </svg>
              }
            />

            {/* Judul Penawaran */}
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Type className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Judul Penawaran <span className="text-rose-500">*</span></span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  maxLength={60}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Nasi Ayam Gratis"
                  className="w-full px-3.5 py-2.5 pr-14 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0B7A4B]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
                  {title.length}/60
                </span>
              </div>
            </div>

            {/* Kategori */}
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Utensils className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Kategori <span className="text-rose-500">*</span></span>
              </label>
              <div className="relative">
                <select
                  value={categorySlug}
                  onChange={(e) => {
                    const next = e.target.value as 'food' | 'fun';
                    setCategorySlug(next);
                    setSubcategory(next === 'fun' ? 'Hiburan' : 'Restoran');
                  }}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-900 focus:outline-none focus:border-[#0B7A4B] cursor-pointer"
                >
                  {(categories.length > 0
                    ? categories
                    : [
                        { slug: 'food', name: 'FOOD', status: 'active' },
                        { slug: 'fun', name: 'FUN', status: 'active' },
                      ]
                  ).map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name} ({c.status === 'active' ? 'Aktif' : 'Segera Hadir'})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Jenis Penawaran */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Tag className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Jenis Penawaran <span className="text-rose-500">*</span></span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'free', label: categorySlug === 'fun' ? 'Gratis (Sesi)' : 'Gratis (Free)' },
                    { key: 'discount', label: 'Diskon' },
                    { key: 'other', label: 'Promo Lainnya' },
                  ] as Array<{ key: OfferTypeOption; label: string }>
                ).map((opt) => {
                  const checked = offerType === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setOfferType(opt.key)}
                      className={`px-2 py-2 rounded-xl border text-[10.5px] font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <RadioDot checked={checked} />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Deskripsi Penawaran */}
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <FileText className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Deskripsi Penawaran <span className="text-rose-500">*</span></span>
              </label>
              <textarea
                rows={3}
                maxLength={250}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Nikmati 1 porsi nasi ayam gratis khusus member GRATOZ, dengan kuota terbatas setiap hari."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none"
              />
              <p className="text-right text-[10px] font-semibold text-slate-400 -mt-0.5">
                {description.length}/250
              </p>
            </div>

            {/* Foto Penawaran */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <ImageIcon className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Foto Penawaran <span className="text-rose-500">*</span></span>
              </label>
              <div className="flex items-stretch gap-2">
                {photos.length > 0 ? (
                  <div className="relative w-[84px] h-[84px] rounded-xl overflow-hidden border border-slate-200 shrink-0">
                    <img src={photos[0]} alt="Foto penawaran" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.slice(1))}
                      aria-label="Hapus foto"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow flex items-center justify-center text-slate-800 cursor-pointer"
                    >
                      <X className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  </div>
                ) : (
                  <div className="relative w-[84px] h-[84px] rounded-xl overflow-hidden border border-slate-200 shrink-0">
                    <img src={primaryPhoto} alt="Default preview" className="w-full h-full object-cover" />
                    <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[8px] font-bold text-center py-0.5">
                      Default
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={uploadingPhoto || photos.length >= 5}
                  onClick={() => photoInputRef.current?.click()}
                  className="w-[82px] h-[84px] rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0B7A4B] bg-white flex flex-col items-center justify-center gap-1 text-center px-1 cursor-pointer shrink-0 transition"
                >
                  <Plus className="w-5 h-5 text-slate-600" />
                  <span className="text-[9px] font-bold text-slate-600 leading-tight">
                    {uploadingPhoto ? 'Mengunggah...' : 'Tambah Foto\n(opsional)'}
                  </span>
                </button>

                <div className="flex-1 rounded-xl bg-[#EEF8F2] border border-emerald-100 p-2 text-[9px] text-slate-700 leading-snug">
                  <p className="font-extrabold text-[#044B2F] flex items-center gap-1 mb-0.5">
                    <Info className="w-3 h-3 shrink-0" />
                    Ketentuan Foto:
                  </p>
                  <ul className="list-disc pl-3.5 space-y-0.5">
                    <li>Gunakan foto asli usaha Anda.</li>
                    <li>Gambar jelas &amp; relevan.</li>
                    <li>Format: JPG/PNG, maks. 5 MB.</li>
                    <li>Maksimal 5 foto ({photos.length}/5).</li>
                  </ul>
                </div>
              </div>
              {photos.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                  {photos.slice(1).map((url, idx) => (
                    <div key={url} className="relative w-11 h-11 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                      <img src={url} alt={`Foto tambahan ${idx + 2}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((p) => p !== url))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-white flex items-center justify-center text-slate-700 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cream Note */}
            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3 py-2.5 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <p className="text-[10px] text-slate-800 leading-snug">
                <strong className="font-extrabold block">Catatan:</strong>
                Setelah melengkapi semua langkah, penawaran akan diajukan untuk ditinjau oleh tim GRATOZ sebelum dipublikasikan.
              </p>
            </div>
          </div>
        )}

        {/* ================= STEP 2: DETAIL & KUOTA ================= */}
        {step === 2 && (
          <div className="gratoz-page-enter space-y-3">
            <WaveBanner
              title="Detail Manfaat, Kuota & Batas Klaim"
              subtitle="Tentukan manfaat, jumlah kuota, dan aturan klaim untuk penawaran Anda."
              icon={
                <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
                  <ellipse cx="28" cy="40" rx="22" ry="5" fill="#FFFFFF" />
                  <path d="M10 38C10 24 18 16 28 16C38 16 46 24 46 38H10Z" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.5" />
                  <circle cx="28" cy="13" r="4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="48" cy="40" r="10" fill="#FFFFFF" />
                  <circle cx="48" cy="40" r="7.5" fill="#16A34A" />
                  <path d="M44.5 40L47 42.5L51.8 37.7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />

            {compactSummaryCard(
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Draft
                <ChevronRight className="w-3 h-3" />
              </button>
            )}

            {/* Detail Manfaat */}
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-900 block">
                Detail Manfaat <span className="text-rose-500">*</span>
              </label>
              <p className="text-[10px] text-slate-500">Tentukan manfaat yang diterima member.</p>
              <textarea
                rows={3}
                maxLength={200}
                value={benefitDetail}
                onChange={(e) => setBenefitDetail(e.target.value)}
                placeholder="Contoh: 1 porsi nasi ayam (nasi, ayam goreng, dan sambal) gratis untuk member GRATOZ."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none"
              />
              <p className="text-right text-[10px] font-semibold text-slate-400 -mt-0.5">
                {benefitDetail.length}/200
              </p>
            </div>

            {/* Harga Asli / Normal (Dicoret -> Rp 0) */}
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-900 block">
                Harga Asli / Normal <span className="text-[10px] font-semibold text-slate-400">(Opsional)</span>
              </label>
              <p className="text-[10px] text-slate-500">
                Ditampilkan dicoret menjadi <strong className="text-[#0B7A4B]">Rp 0</strong> agar member tahu nilai manfaat aslinya.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="Contoh: 18000"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B7A4B]"
                />
                {Number(originalPrice.replace(/\D/g, '')) > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold flex items-baseline gap-1.5 shrink-0">
                    <span className="text-slate-400 line-through">
                      Rp {Number(originalPrice.replace(/\D/g, '')).toLocaleString('id-ID')}
                    </span>
                    <span className="text-[#0B7A4B] font-extrabold">Rp 0</span>
                  </div>
                )}
              </div>
            </div>

            {/* Kuota Penawaran */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Layers className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Kuota Penawaran <span className="text-rose-500">*</span></span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: 'daily', title: 'Kuota Harian', sub: 'Di-reset setiap hari' },
                    { key: 'total', title: 'Kuota Total', sub: 'Untuk seluruh periode' },
                  ] as Array<{ key: QuotaMode; title: string; sub: string }>
                ).map((m) => {
                  const checked = quotaMode === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setQuotaMode(m.key)}
                      className={`p-2.5 rounded-xl border flex items-center gap-2 text-left cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B]'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <RadioDot checked={checked} />
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-slate-900">{m.title}</p>
                        <p className="text-[9px] text-slate-500 truncate">{m.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Stepper Input */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-extrabold text-slate-800">
                  Jumlah Kuota {quotaMode === 'daily' ? 'per Hari' : 'Total'} <span className="text-rose-500">*</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setQuotaAmount((v) => Math.max(1, v - 5))}
                      className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={quotaAmount}
                      onChange={(e) => setQuotaAmount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-12 text-center text-xs font-extrabold text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuotaAmount((v) => Math.min(10000, v + 5))}
                      className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 text-[#0B7A4B] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="px-2.5 py-2 rounded-xl bg-slate-100 text-[10px] font-bold text-slate-600 whitespace-nowrap">
                    {categorySlug === 'fun'
                      ? quotaMode === 'daily'
                        ? 'sesi/hari'
                        : 'sesi'
                      : quotaMode === 'daily'
                      ? 'porsi/hari'
                      : 'porsi'}
                  </span>
                </div>
              </div>
            </div>

            {/* Batas Klaim per Member */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <UserIcon className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Batas Klaim per Member <span className="text-rose-500">*</span></span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'daily', label: '1× per Hari' },
                    { key: 'period', label: '1× per Periode' },
                    { key: 'unlimited', label: 'Tanpa Batas' },
                  ] as Array<{ key: ClaimFrequency; label: string }>
                ).map((f) => {
                  const checked = claimFrequency === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setClaimFrequency(f.key)}
                      className={`px-2 py-2 rounded-xl border text-[10px] font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <RadioDot checked={checked} />
                      <span className="truncate">{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Aturan Tambahan */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowExtraRules((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Settings className="w-4 h-4 text-[#044B2F] shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-extrabold text-slate-900">
                      Aturan Tambahan <span className="font-medium text-slate-500">(Opsional)</span>
                    </span>
                    <span className="block text-[9.5px] text-slate-500 truncate">
                      Subkategori, porsi pelanggan baru/lama, reservasi &amp; syarat khusus.
                    </span>
                  </span>
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showExtraRules ? 'rotate-180' : ''}`} />
              </button>

              {showExtraRules && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Subkategori Menu / Tempat</label>
                    <input
                      type="text"
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      placeholder="Restoran / Kafe / Karaoke / Biliar"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Pembagian Kuota Pelanggan Baru: {newCustomerPct}% Baru / {100 - newCustomerPct}% Lama
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={newCustomerPct}
                      onChange={(e) => setNewCustomerPct(Number(e.target.value))}
                      className="w-full accent-[#0B7A4B]"
                    />
                  </div>
                  {categorySlug === 'fun' && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1 text-[10px]">Reservasi</label>
                        <select
                          value={reservationMode}
                          onChange={(e) => setReservationMode(e.target.value as 'none' | 'auto' | 'approval')}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                        >
                          <option value="none">Langsung</option>
                          <option value="auto">Otomatis</option>
                          <option value="approval">Persetujuan</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1 text-[10px]">Durasi (mnt)</label>
                        <input
                          type="number"
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1 text-[10px]">Kapasitas</label>
                        <input
                          type="number"
                          value={slotCapacity}
                          onChange={(e) => setSlotCapacity(Number(e.target.value) || 1)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                        />
                      </div>
                    </div>
                  )}
                  {offerType !== 'free' && (
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requiresPurchase}
                          onChange={(e) => setRequiresPurchase(e.target.checked)}
                          className="accent-[#0B7A4B]"
                        />
                        <span className="font-semibold text-slate-700">Ada syarat pembelian minimal</span>
                      </label>
                      {requiresPurchase && (
                        <input
                          type="text"
                          value={purchaseNote}
                          onChange={(e) => setPurchaseNote(e.target.value)}
                          placeholder="Mis. Min. transaksi Rp 50.000"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cream Notes */}
            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3 py-2.5 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <div className="text-[10px] text-slate-800 space-y-0.5">
                <p className="font-extrabold">Catatan:</p>
                <ul className="list-disc pl-3.5 leading-snug text-slate-700">
                  <li>Pastikan kuota sesuai dengan kapasitas operasional usaha Anda.</li>
                  <li>Aturan klaim harus jelas, adil, dan mudah dipahami member.</li>
                  <li>Penawaran dapat diminta revisi oleh tim GRATOZ jika tidak sesuai kebijakan.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 3: JADWAL & LOKASI ================= */}
        {step === 3 && (
          <div className="gratoz-page-enter space-y-3">
            <WaveBanner
              title="Pengaturan Jadwal & Lokasi"
              subtitle="Tentukan periode, jam layanan, dan cabang/lokasi yang berlaku untuk penawaran ini."
              icon={
                <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
                  <rect x="6" y="10" width="40" height="36" rx="6" fill="#FFFFFF" />
                  <rect x="6" y="10" width="40" height="12" rx="5" fill="#F5B700" />
                  <rect x="14" y="6" width="5" height="9" rx="2.5" fill="#044B2F" />
                  <rect x="33" y="6" width="5" height="9" rx="2.5" fill="#044B2F" />
                  <rect x="12" y="28" width="7" height="5" rx="1.5" fill="#DCFCE7" />
                  <rect x="22" y="28" width="7" height="5" rx="1.5" fill="#DCFCE7" />
                  <rect x="32" y="28" width="7" height="5" rx="1.5" fill="#DCFCE7" />
                  <rect x="12" y="36" width="7" height="5" rx="1.5" fill="#DCFCE7" />
                  <rect x="22" y="36" width="7" height="5" rx="1.5" fill="#DCFCE7" />
                  <circle cx="46" cy="40" r="11" fill="#FFFFFF" />
                  <circle cx="46" cy="40" r="8.5" fill="#FFD23F" />
                  <path d="M46 35V40L49.5 42" stroke="#044B2F" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              }
            />

            {compactSummaryCard()}

            {/* Jenis Jadwal */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Calendar className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Jenis Jadwal <span className="text-rose-500">*</span></span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'range', label: 'Periode Tertentu' },
                    { key: 'weekly', label: 'Berulang Mingguan' },
                    { key: 'everyday', label: 'Setiap Hari' },
                  ] as Array<{ key: ScheduleType; label: string }>
                ).map((jt) => {
                  const checked = scheduleType === jt.key;
                  return (
                    <button
                      key={jt.key}
                      type="button"
                      onClick={() => setScheduleType(jt.key)}
                      className={`px-2 py-2 rounded-xl border text-[10px] font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <RadioDot checked={checked} />
                      <span className="truncate">{jt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Periode Penawaran */}
            {scheduleType !== 'everyday' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <Calendar className="w-3.5 h-3.5 text-[#044B2F]" />
                  <span>Periode Penawaran <span className="text-rose-500">*</span></span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="bg-white rounded-xl border border-slate-200 px-3 py-2 block cursor-pointer">
                    <span className="block text-[9.5px] font-semibold text-slate-500">Mulai</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full text-[11px] font-extrabold text-slate-900 focus:outline-none bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="bg-white rounded-xl border border-slate-200 px-3 py-2 block cursor-pointer">
                    <span className="block text-[9.5px] font-semibold text-slate-500">Selesai</span>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full text-[11px] font-extrabold text-slate-900 focus:outline-none bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Waktu Layanan */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Clock className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Waktu Layanan <span className="text-rose-500">*</span></span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-900 focus:outline-none focus:border-[#0B7A4B]"
                />
                <span className="text-xs font-bold text-slate-500">sampai</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-900 focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            </div>

            {/* Hari Berlaku */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Calendar className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Hari Berlaku <span className="text-rose-500">*</span></span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LIST.map((d) => {
                  const checked = activeDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={`py-2 px-1 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <CheckBoxIcon checked={checked} />
                      <span className="text-[9.5px] font-extrabold">{d}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lokasi / Cabang Berlaku */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Store className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Lokasi / Cabang Berlaku <span className="text-rose-500">*</span></span>
              </div>
              <div className="space-y-2">
                {branchList.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-white p-3 rounded-xl border border-slate-200">
                    Belum ada cabang terdaftar.
                  </p>
                ) : (
                  branchList.map((b, idx) => {
                    const checked = selectedBranchIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleBranch(b.id)}
                        className={`w-full p-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer transition ${
                          checked
                            ? 'bg-[#F3FBF6] border-[#0B7A4B]'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <CheckBoxIcon checked={checked} />
                        <div className="w-12 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                          <img
                            src={activePartner?.logo_url || activePartner?.cover_url || '/images/ayam-geprek.jpg'}
                            alt={b.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11.5px] font-extrabold text-slate-900 truncate">
                              {b.name}
                            </span>
                            {idx === 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[8.5px] font-extrabold">
                                Cabang Utama
                              </span>
                            )}
                          </div>
                          <p className="flex items-center gap-1 text-[9.5px] text-slate-500 truncate mt-0.5">
                            <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                            <span className="truncate">{b.address}</span>
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3 py-2.5 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <div className="text-[10px] text-slate-800 space-y-0.5">
                <p className="font-extrabold">Catatan:</p>
                <ul className="list-disc pl-3.5 leading-snug text-slate-700">
                  <li>Pastikan jadwal sesuai dengan jam operasional cabang.</li>
                  <li>Penawaran hanya berlaku di cabang yang dipilih.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 4A: SYARAT & KETENTUAN ================= */}
        {step === 4 && step4View === 'terms' && (
          <div className="gratoz-page-enter space-y-3">
            <WaveBanner
              title="Syarat & Ketentuan Penawaran"
              subtitle="Atur aturan penggunaan, kelayakan member, dan ketentuan lainnya sebelum diajukan."
              icon={
                <svg width="50" height="46" viewBox="0 0 60 56" fill="none" aria-hidden="true">
                  <rect x="8" y="8" width="36" height="42" rx="6" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.5" />
                  <rect x="18" y="4" width="16" height="9" rx="4" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2" />
                  <rect x="14" y="18" width="24" height="26" rx="3" fill="#FFFDF5" />
                  <path d="M18 25L20 27L23 23.5" stroke="#0B7A4B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="26" y1="25" x2="34" y2="25" stroke="#044B2F" strokeWidth="2" strokeLinecap="round" />
                  <path d="M18 33L20 35L23 31.5" stroke="#0B7A4B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="26" y1="33" x2="34" y2="33" stroke="#044B2F" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="44" cy="40" r="10" fill="#FFFFFF" />
                  <circle cx="44" cy="40" r="7.5" fill="#16A34A" />
                  <path d="M40.5 40L43 42.5L47.8 37.7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />

            {compactSummaryCard(
              <button
                type="button"
                onClick={() => setStep4View('preview')}
                className="px-2.5 py-1.5 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Lihat Preview
              </button>
            )}

            {/* Kelayakan Member */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Users className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Kelayakan Member</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'all', label: 'Semua Member' },
                    { key: 'new_customer', label: 'Member Baru' },
                    { key: 'returning_customer', label: 'Member Lama' },
                  ] as Array<{ key: EligibilityType; label: string }>
                ).map((el) => {
                  const checked = eligibility === el.key;
                  return (
                    <button
                      key={el.key}
                      type="button"
                      onClick={() => setEligibility(el.key)}
                      className={`px-2 py-2 rounded-xl border text-[10px] font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                        checked
                          ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <RadioDot checked={checked} />
                      <span className="truncate">{el.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Syarat Klaim */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Ticket className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Syarat Klaim <span className="text-rose-500">*</span></span>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {DEFAULT_CLAIM_CONDITIONS.map((cond) => {
                  const checked = selectedConditions.includes(cond);
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => toggleCondition(cond)}
                      className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left text-[11px] font-semibold text-slate-800 hover:bg-emerald-50/40 cursor-pointer"
                    >
                      <CheckBoxIcon checked={checked} />
                      <span>{cond}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ketentuan Tambahan */}
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <FileText className="w-3.5 h-3.5 text-[#044B2F]" />
                <span>Ketentuan Tambahan <span className="font-medium text-slate-500">(Opsional)</span></span>
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={extraTerms}
                onChange={(e) => setExtraTerms(e.target.value)}
                placeholder={'• Berlaku selama persediaan masih ada.\n• 1 voucher berlaku untuk 1 porsi.'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none"
              />
              <p className="text-right text-[10px] font-semibold text-slate-400 -mt-0.5">
                {extraTerms.length}/500
              </p>
            </div>

            {/* Declaration */}
            <button
              type="button"
              onClick={() => setDeclared((v) => !v)}
              className="w-full p-3 rounded-2xl bg-white border border-slate-200/90 flex items-start gap-2.5 text-left cursor-pointer hover:bg-emerald-50/30"
            >
              <CheckBoxIcon checked={declared} />
              <span className="text-[10.5px] font-semibold text-slate-800 leading-snug">
                Saya menyatakan bahwa informasi penawaran ini benar, sesuai kebijakan GRATOZ, dan siap untuk ditinjau oleh tim GRATOZ.
              </span>
            </button>

            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3 py-2.5 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <div className="text-[10px] text-slate-800 space-y-0.5">
                <p className="font-extrabold">Catatan:</p>
                <ul className="list-disc pl-3.5 leading-snug text-slate-700">
                  <li>Penawaran akan ditinjau oleh tim GRATOZ maksimal 1 × 24 jam.</li>
                  <li>Anda akan menerima notifikasi setelah penawaran disetujui atau perlu revisi.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 4B: PREVIEW & PENGAJUAN ================= */}
        {step === 4 && step4View === 'preview' && (
          <div className="gratoz-page-enter space-y-3">
            <WaveBanner
              title="Preview & Pengajuan Penawaran"
              subtitle="Periksa kembali seluruh informasi penawaran Anda. Jika sudah sesuai, ajukan untuk ditinjau oleh tim GRATOZ."
              icon={
                <svg width="50" height="46" viewBox="0 0 60 56" fill="none" aria-hidden="true">
                  <rect x="8" y="8" width="36" height="42" rx="6" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.5" />
                  <rect x="18" y="4" width="16" height="9" rx="4" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2" />
                  <rect x="14" y="18" width="24" height="26" rx="3" fill="#FFFDF5" />
                  <path d="M18 25L20 27L23 23.5" stroke="#0B7A4B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="26" y1="25" x2="34" y2="25" stroke="#044B2F" strokeWidth="2" strokeLinecap="round" />
                  <path d="M18 33L20 35L23 31.5" stroke="#0B7A4B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="26" y1="33" x2="34" y2="33" stroke="#044B2F" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="44" cy="40" r="10" fill="#FFFFFF" />
                  <circle cx="44" cy="40" r="7.5" fill="#16A34A" />
                  <path d="M40.5 40L43 42.5L47.8 37.7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />

            {/* Top Draft Preview Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 flex items-start gap-3">
              <div className="w-[82px] h-[68px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
                <img src={primaryPhoto} alt={title} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-extrabold text-[13.5px] text-slate-900 leading-tight truncate">
                    {title || 'Judul Penawaran'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#044B2F] text-[9px] font-extrabold shrink-0">
                    Draft
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#0B7A4B]">
                    {categorySlug === 'fun' ? (
                      <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" />
                    ) : (
                      <FoodGlyph className="w-3 h-3" />
                    )}
                    {categorySlug.toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold">
                    {offerTypeLabel}
                  </span>
                </div>
                <p className="text-[10px] text-slate-600 leading-snug line-clamp-2">
                  {description || benefitDetail}
                </p>
              </div>
            </div>

            {/* 4 Collapsible Review Summary Cards */}
            {[
              {
                id: 1,
                icon: Info,
                heading: 'Informasi Dasar',
                onEdit: () => setStep(1),
                content: (
                  <dl className="space-y-1 text-[10.5px]">
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Kategori</dt>
                      <dd className="col-span-8 font-bold text-slate-900">: {categorySlug.toUpperCase()}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Jenis</dt>
                      <dd className="col-span-8 font-bold text-slate-900">: {offerTypeLabel}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Deskripsi</dt>
                      <dd className="col-span-8 text-slate-700 leading-snug">: {description || '-'}</dd>
                    </div>
                  </dl>
                ),
              },
              {
                id: 2,
                icon: Layers,
                heading: 'Manfaat, Kuota & Batas Klaim',
                onEdit: () => setStep(2),
                content: (
                  <dl className="space-y-1 text-[10.5px]">
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Manfaat</dt>
                      <dd className="col-span-8 text-slate-800 font-semibold">: {benefitDetail || '-'}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Kuota</dt>
                      <dd className="col-span-8 font-bold text-[#044B2F]">
                        : {quotaMode === 'daily' ? `Kuota Harian – ${quotaAmount}` : `Kuota Total – ${quotaAmount}`}{' '}
                        {categorySlug === 'fun' ? 'sesi' : 'porsi'}
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Batas Klaim</dt>
                      <dd className="col-span-8 font-semibold text-slate-800">: {claimFreqLabel}</dd>
                    </div>
                  </dl>
                ),
              },
              {
                id: 3,
                icon: Calendar,
                heading: 'Jadwal & Lokasi',
                onEdit: () => setStep(3),
                content: (
                  <dl className="space-y-1 text-[10.5px]">
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Periode</dt>
                      <dd className="col-span-8 font-semibold text-slate-800">
                        : {scheduleType === 'everyday' ? 'Setiap Hari' : `${formatInputDateId(startDate)} – ${formatInputDateId(endDate)}`}
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Jam</dt>
                      <dd className="col-span-8 font-semibold text-slate-800">
                        : {startTime.replace(':', '.')} – {endTime.replace(':', '.')}
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Hari</dt>
                      <dd className="col-span-8 font-semibold text-slate-800">: {activeDays.join(', ')}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-4 text-slate-500">Lokasi</dt>
                      <dd className="col-span-8 font-semibold text-slate-800 space-y-0.5">
                        {selectedBranchesText.length > 0
                          ? selectedBranchesText.map((txt) => <div key={txt}>: {txt}</div>)
                          : ': Semua Cabang'}
                      </dd>
                    </div>
                  </dl>
                ),
              },
              {
                id: 4,
                icon: Ticket,
                heading: 'Syarat & Ketentuan',
                onEdit: () => {
                  setStep(4);
                  setStep4View('terms');
                },
                content: (
                  <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] text-slate-700 leading-snug">
                    {buildTermsArray().map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                ),
              },
            ].map((card) => {
              const Icon = card.icon;
              const expanded = expandedReview[card.id];
              return (
                <div key={card.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReview((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                      }
                      className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-[#044B2F] shrink-0" />
                      <span className="text-[12px] font-extrabold text-slate-900">
                        {card.heading}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={card.onEdit}
                      className="px-2.5 py-0.5 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReview((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                      }
                      aria-label="Toggle detail"
                      className="text-slate-500 cursor-pointer"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  {expanded && (
                    <div className="px-3 pb-3 pt-1 border-t border-slate-100">
                      {card.content}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3 py-2.5 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <div className="text-[10px] text-slate-800 leading-snug">
                <p className="font-extrabold">Proses Selanjutnya</p>
                <p className="text-slate-700 mt-0.5">
                  Penawaran akan ditinjau oleh tim GRATOZ maksimal 1 × 24 jam. Anda akan menerima notifikasi setelah disetujui, ditolak, atau perlu revisi.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <footer className="bg-white border-t border-slate-100 px-3 py-2.5 shrink-0">
        {step === 1 ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[11.5px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              Simpan sebagai Draft
            </button>
            <button
              type="button"
              onClick={goNext}
              className="gratoz-press py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span>Lanjutkan</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goBack}
              className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-0.5 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[11px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
            >
              Simpan Draft
            </button>
            {step < 4 ? (
              <button
                type="button"
                onClick={goNext}
                className="gratoz-press flex-1 py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
              >
                <span>Lanjutkan</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (step4View === 'terms' && !declared) {
                    showToast('Centang pernyataan atau buka Lihat Preview terlebih dahulu.', 'info');
                    return;
                  }
                  if (step4View === 'terms') {
                    setStep4View('preview');
                  } else {
                    handleSubmit('review');
                  }
                }}
                className="gratoz-press flex-1 py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Mengirim...' : 'Ajukan Penawaran'}</span>
              </button>
            )}
          </div>
        )}
      </footer>
    </div>
  );

  const portalTarget =
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body;

  return createPortal(
    isMobileView ? (
      <div
        className={`${
          mobilePreviewMode ? 'absolute' : 'fixed'
        } inset-0 z-50 flex flex-col bg-[#F7FAF8]`}
      >
        {wizardInner}
      </div>
    ) : (
      <div
        onClick={onClose}
        className="gratoz-backdrop fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="gratoz-pop w-full max-w-[460px] h-[min(780px,92vh)] rounded-[28px] shadow-2xl border border-slate-200 overflow-hidden bg-[#F7FAF8]"
        >
          {wizardInner}
        </div>
      </div>
    ),
    portalTarget
  );
}
