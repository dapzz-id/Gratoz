import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ConciergeBell,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Info,
  Layers,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Save,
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
import { prepareSafeImageUpload } from '../utils/mediaUpload';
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
  desktop = false,
  yellowWave = false,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  desktop?: boolean;
  yellowWave?: boolean;
}) {
  if (desktop) {
    return (
      <section
        className="relative overflow-hidden rounded-[22px] px-7 py-4.5 min-h-[118px] text-white flex items-center justify-between gap-6 shadow-[0_12px_28px_-16px_rgba(4,75,47,0.52)]"
        style={{
          background:
            'linear-gradient(112deg, #035A38 0%, #097A4B 46%, #119D5F 78%, #22C55E 100%)',
        }}
      >
        <svg
          viewBox="0 0 960 130"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path d="M0 0H280C210 38 115 70 0 112V0Z" fill="#023F27" fillOpacity="0.42" />
          <path
            d="M480 130C620 82 760 100 960 28V130H480Z"
            fill="#4ADE80"
            fillOpacity="0.32"
          />
          {yellowWave ? (
            <>
              <path
                d="M620 130C735 102 855 68 960 32V130H620Z"
                fill="#22C55E"
                fillOpacity="0.42"
              />
              <path
                d="M720 130C810 106 892 78 960 50V130H720Z"
                fill="#FFD23F"
              />
              <path
                d="M808 130C872 114 922 96 960 76V130H808Z"
                fill="#F5B700"
              />
            </>
          ) : (
            <path
              d="M660 130C770 102 870 72 960 40V130H660Z"
              fill="#A3E635"
              fillOpacity="0.38"
            />
          )}
        </svg>

        <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
          <div className="shrink-0 scale-125 origin-center mx-2">{icon}</div>
          <span className="h-[68px] w-px bg-white/32 shrink-0" aria-hidden="true" />
          <div className="min-w-0 space-y-1 max-w-[560px]">
            <h2 className="text-[28px] font-black leading-[1.1] tracking-tight text-white">
              {title}
            </h2>
            <p className="text-[13.5px] text-emerald-50/95 leading-snug font-medium">
              {subtitle}
            </p>
          </div>
        </div>

        <svg
          width="44"
          height="46"
          viewBox="0 0 44 46"
          fill="none"
          className={`relative z-10 text-[#FFD23F] shrink-0 ${yellowWave ? 'mr-14' : 'mr-8'}`}
          aria-hidden="true"
        >
          {yellowWave ? (
            <>
              <path d="M12 10L6 20" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M26 14L13 24" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M32 28L18 32" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M18 6L12 18" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M29 14L17 22" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}
        </svg>
      </section>
    );
  }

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

type BusinessPortalNavTab =
  | 'dashboard'
  | 'profile'
  | 'offers'
  | 'verify'
  | 'claims'
  | 'reports'
  | 'branches'
  | 'staff'
  | 'help';

interface CreateOfferWizardProps {
  open: boolean;
  partners: PartnerSummary[];
  defaultPartnerId: number;
  branches: PartnerBranch[];
  onClose: () => void;
  onSuccess: () => void;
  onNavigateTab?: (tab: BusinessPortalNavTab) => void;
}

export function CreateOfferWizard({
  open,
  partners,
  defaultPartnerId,
  branches,
  onClose,
  onSuccess,
  onNavigateTab,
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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
    setUploadingPhoto(true);
    try {
      const safeFile = await prepareSafeImageUpload(file, {
        maxDimension: 1600,
        maxBytes: 5 * 1024 * 1024,
        quality: 0.88,
      });
      const formData = new FormData();
      formData.append('photo', safeFile);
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

  const wizardInnerHeader = isMobileView ? (
    <>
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
    </>
  ) : null;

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

      {wizardInnerHeader}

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

  const step1IconSvg = (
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
  );

  const sidebarItems: Array<{
    id: BusinessPortalNavTab;
    label: string;
    icon: typeof Home;
    hasChevron?: boolean;
    active?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'profile', label: 'Informasi Bisnis', icon: Store, hasChevron: true },
    { id: 'branches', label: 'Kelola Cabang', icon: Users },
    { id: 'offers', label: 'Kelola Penawaran', icon: Tag, active: true },
    { id: 'staff', label: 'Kelola Staf & Akses', icon: Users },
    { id: 'reports', label: 'Laporan & Statistik', icon: BarChart3 },
    { id: 'help', label: 'Bantuan & Komunikasi', icon: HelpCircle },
    { id: 'profile', label: 'Pengaturan', icon: Settings },
  ];

  const desktopWizard = (
    <div className="fixed inset-x-0 top-[73px] bottom-0 z-30 bg-[#F7FAF8] flex flex-col overflow-hidden">
      {/* Hidden File Input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Sub-header row matching reference */}
      <div className="bg-white/95 border-b border-slate-100 shrink-0">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="Kembali"
              className="w-9 h-9 -ml-2 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0 transition"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
            </button>
            <div className="inline-flex items-center gap-2 shrink-0">
              <div className="inline-flex flex-col items-center leading-none">
                <span className="font-black text-[22px] tracking-tight text-[#044B2F]">GRATOZ</span>
                <svg width="78" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                  <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
                </svg>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#FFD23F] text-[#053C26] text-[12px] font-extrabold leading-none shadow-2xs">
                Business
              </span>
            </div>
            <span className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />
            <h1 className="text-[19px] font-extrabold text-slate-900 truncate">
              Buat Penawaran Baru
            </h1>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main 2-Column Desktop Workspace */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-start gap-6">
          {/* Left Business Sidebar */}
          <aside className="w-[248px] shrink-0 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4 space-y-4 sticky top-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="relative shrink-0">
                <div className="w-[54px] h-[54px] rounded-full bg-slate-100 ring-2 ring-slate-200 overflow-hidden">
                  <img
                    src={activePartner?.logo_url || activePartner?.cover_url || '/images/ayam-geprek.jpg'}
                    alt={activePartner?.name || 'GRATOZ Business'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="w-4 h-4 rounded-full bg-[#0B7A4B] border-2 border-white flex items-center justify-center absolute -bottom-0.5 -right-0.5">
                  <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-extrabold text-[15px] text-slate-900 truncate leading-tight">
                  {activePartner?.name || 'GRATOZ Business'}
                </p>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#053C26] text-[10px] font-extrabold">
                  <CheckCircle2 className="w-3 h-3 fill-[#0A6A42] text-white" />
                  Mitra Terverifikasi
                </span>
              </div>
            </div>

            <nav className="space-y-1" aria-label="Menu Business">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (item.active) return;
                      if (onNavigateTab) onNavigateTab(item.id);
                      else onClose();
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-full text-[13.5px] font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                      item.active
                        ? 'bg-[#0B6B43] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-emerald-50/70'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-[19px] h-[19px] shrink-0 ${
                          item.active ? 'text-white' : 'text-[#0A6A42]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.hasChevron && (
                      <ChevronRight className="w-4 h-4 text-[#0A6A42] shrink-0" />
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Form Column */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Desktop 4-Step Connected Stepper */}
            <div className="relative px-4 pt-1 pb-1">
              <div className="absolute top-[19px] left-[12.5%] right-[12.5%] h-[3px] bg-slate-200 pointer-events-none" />
              <div
                className="absolute top-[19px] left-[12.5%] h-[3px] bg-[#0B7A4B] transition-all duration-300 pointer-events-none"
                style={{ width: `${((step - 1) / 3) * 75}%` }}
              />
              <div className="flex items-start justify-between">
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
                      className="relative z-10 flex flex-col items-center gap-1.5 w-1/4 cursor-pointer"
                    >
                      <span
                        className={`w-9 h-9 rounded-full text-[15px] font-extrabold flex items-center justify-center transition shadow-2xs ${
                          done
                            ? 'bg-[#16A34A] text-white'
                            : active
                            ? 'bg-[#0B6B43] text-white ring-4 ring-emerald-100'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {done ? <Check className="w-4 h-4 stroke-[3]" /> : it.num}
                      </span>
                      <span
                        className={`text-[13px] leading-tight text-center ${
                          active
                            ? 'font-extrabold text-[#044B2F]'
                            : done
                            ? 'font-bold text-slate-700'
                            : 'font-semibold text-slate-500'
                        }`}
                      >
                        {it.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {step === 1 ? (
              <div className="gratoz-page-enter space-y-5">
                <WaveBanner
                  desktop
                  title="Informasi Dasar Penawaran"
                  subtitle="Lengkapi informasi utama penawaran Anda. Pastikan menarik, jelas, dan sesuai kebijakan GRATOZ."
                  icon={step1IconSvg}
                />

                {/* 2-Column Desktop Step 1 Form */}
                <div className="grid grid-cols-12 gap-7 items-start pt-1">
                  {/* Left Fields (col-span-8) */}
                  <div className="col-span-8 space-y-5">
                    {/* Judul Penawaran */}
                    <div className="grid grid-cols-[190px_1fr] items-center gap-4">
                      <label className="flex items-center gap-2.5 text-[14.5px] font-extrabold text-slate-900">
                        <Type className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Judul Penawaran <span className="text-rose-500">*</span></span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          maxLength={60}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Contoh: Nasi Ayam Gratis"
                          className="w-full px-4 py-3 pr-16 rounded-2xl bg-white border border-slate-300/90 text-[14px] font-semibold text-slate-900 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-slate-500">
                          {title.length}/60
                        </span>
                      </div>
                    </div>

                    {/* Kategori */}
                    <div className="grid grid-cols-[190px_1fr] items-center gap-4">
                      <label className="flex items-center gap-2.5 text-[14.5px] font-extrabold text-slate-900">
                        <Utensils className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Kategori <span className="text-rose-500">*</span></span>
                      </label>
                      <div className="relative">
                        <div className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-300/90 shadow-2xs flex items-center gap-2.5 pointer-events-none">
                          {categorySlug === 'fun' ? (
                            <FunTicketsGlyph className="w-5 h-5 shrink-0" cutoutColor="#FFFFFF" />
                          ) : (
                            <FoodGlyph className="w-5 h-5 shrink-0 text-[#0A6A42]" />
                          )}
                          <span className="text-[14.5px] font-extrabold text-slate-900 uppercase">
                            {categorySlug === 'fun' ? 'FUN' : 'FOOD'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[11.5px] font-bold">
                            (Aktif)
                          </span>
                          <ChevronDown className="w-5 h-5 text-[#0A6A42] ml-auto" />
                        </div>
                        <select
                          value={categorySlug}
                          onChange={(e) => {
                            const next = e.target.value as 'food' | 'fun';
                            setCategorySlug(next);
                            setSubcategory(next === 'fun' ? 'Hiburan' : 'Restoran');
                          }}
                          aria-label="Pilih kategori penawaran"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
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
                      </div>
                    </div>

                    {/* Jenis Penawaran */}
                    <div className="grid grid-cols-[190px_1fr] items-center gap-4">
                      <label className="flex items-center gap-2.5 text-[14.5px] font-extrabold text-slate-900">
                        <Tag className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Jenis Penawaran <span className="text-rose-500">*</span></span>
                      </label>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {(
                          [
                            { key: 'free', label: categorySlug === 'fun' ? 'Gratis (Free Sesi)' : 'Gratis (Free Menu)' },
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
                              className={`px-4 py-2.5 rounded-2xl border text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F] shadow-2xs'
                                  : 'bg-white border-slate-300/80 text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <RadioDot checked={checked} />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Deskripsi Penawaran */}
                    <div className="grid grid-cols-[190px_1fr] items-start gap-4">
                      <label className="flex items-center gap-2.5 text-[14.5px] font-extrabold text-slate-900 pt-2.5">
                        <FileText className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Deskripsi Penawaran <span className="text-rose-500">*</span></span>
                      </label>
                      <div>
                        <textarea
                          rows={3}
                          maxLength={250}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Nikmati 1 porsi nasi ayam gratis di Warung Kita. Khusus member GRATOZ, dengan kuota terbatas setiap hari."
                          className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-300/90 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none shadow-2xs leading-relaxed"
                        />
                        <p className="text-right text-[12px] font-semibold text-slate-500 mt-1">
                          {description.length}/250
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Photo Column (col-span-4) */}
                  <div className="col-span-4 space-y-3">
                    <label className="flex items-center gap-2 text-[14.5px] font-extrabold text-slate-900">
                      <ImageIcon className="w-5 h-5 text-[#0A6A42]" />
                      <span>Foto Penawaran <span className="text-rose-500">*</span></span>
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      {photos.length > 0 ? (
                        <div className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-2xs">
                          <img src={photos[0]} alt="Foto penawaran" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setPhotos((prev) => prev.slice(1))}
                            aria-label="Hapus foto"
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white shadow-md flex items-center justify-center text-slate-900 cursor-pointer hover:bg-rose-50"
                          >
                            <X className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                      ) : (
                        <div className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-2xs">
                          <img src={primaryPhoto} alt="Default preview" className="w-full h-full object-cover" />
                          <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[10px] font-bold text-center py-1">
                            Foto Default
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={uploadingPhoto || photos.length >= 5}
                        onClick={() => photoInputRef.current?.click()}
                        className="aspect-square rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0B7A4B] bg-white flex flex-col items-center justify-center gap-1.5 text-center px-2 cursor-pointer transition"
                      >
                        <Plus className="w-7 h-7 text-slate-600" />
                        <span className="text-[12px] font-bold text-slate-600 leading-tight whitespace-pre-line">
                          {uploadingPhoto ? 'Mengunggah...' : 'Tambah Foto\n(opsional)'}
                        </span>
                      </button>
                    </div>

                    {photos.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
                        {photos.slice(1).map((url, idx) => (
                          <div key={url} className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 shrink-0">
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

                    <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 p-4 text-[12px] text-slate-700 leading-relaxed">
                      <p className="font-extrabold text-[#044B2F] flex items-center gap-1.5 mb-1.5">
                        <Info className="w-4 h-4 shrink-0" />
                        Ketentuan Foto:
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        <li>Gunakan foto asli usaha Anda.</li>
                        <li>Gambar jelas, menarik, dan relevan.</li>
                        <li>Format: JPG/PNG, maks. 5 MB.</li>
                        <li>Maksimal 5 foto ({photos.length}/5).</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Cream Note Bar */}
                <div className="rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-5 py-3 flex items-center gap-3">
                  <Info className="w-5 h-5 text-[#C27803] shrink-0" />
                  <p className="text-[13.5px] text-slate-800 leading-snug">
                    <strong className="font-extrabold mr-1.5">Catatan:</strong>
                    Setelah melengkapi semua langkah, penawaran akan diajukan untuk ditinjau oleh tim GRATOZ sebelum dipublikasikan.
                  </p>
                </div>

                {/* Desktop Step 1 Footer Buttons */}
                <div className="flex items-center justify-end gap-4 pt-1 pb-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmit('draft')}
                    className="gratoz-press px-9 py-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition shadow-2xs"
                  >
                    <Save className="w-5 h-5 stroke-[2]" />
                    <span>Simpan sebagai Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="gratoz-press px-12 py-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[15px] font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition"
                  >
                    <span>Lanjutkan</span>
                    <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            ) : step === 2 ? (
              <div className="gratoz-page-enter space-y-4">
                <WaveBanner
                  desktop
                  title="Detail Manfaat, Kuota & Batas Klaim"
                  subtitle="Tentukan manfaat, jumlah kuota, dan aturan klaim untuk penawaran Anda."
                  icon={
                    <svg width="56" height="48" viewBox="0 0 68 58" fill="none" aria-hidden="true">
                      <ellipse cx="29" cy="42" rx="24" ry="5.5" fill="#FFFFFF" />
                      <path
                        d="M9 40C9 25 18 16 29 16C40 16 49 25 49 40H9Z"
                        fill="#FFD23F"
                        stroke="#FFFFFF"
                        strokeWidth="2.8"
                      />
                      <circle cx="29" cy="12" r="4.2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2.2" />
                      <circle cx="51" cy="42" r="11.5" fill="#FFFFFF" />
                      <circle cx="51" cy="42" r="8.5" fill="#0B7A4B" />
                      <path
                        d="M47 42L49.8 44.8L55.2 39.2"
                        stroke="#FFFFFF"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  }
                />

                {/* Offer Summary Bar */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.18)] p-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-[96px] h-[64px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 shrink-0">
                      <img
                        src={primaryPhoto}
                        alt={title || 'Preview penawaran'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-[19px] font-black text-slate-900 truncate leading-tight">
                        {title.trim() || 'Judul Penawaran'}
                      </p>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[13px] font-extrabold uppercase ${
                            categorySlug === 'fun' ? 'text-violet-700' : 'text-[#0A6A42]'
                          }`}
                        >
                          {categorySlug === 'fun' ? (
                            <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                          ) : (
                            <FoodGlyph className="w-4 h-4 shrink-0" />
                          )}
                          {categorySlug.toUpperCase()}
                        </span>
                        <span className="px-3 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[12px] font-extrabold">
                          {offerTypeLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="gratoz-press px-4 py-2 rounded-xl bg-[#EEF8F2] hover:bg-[#D8F3DC] border border-emerald-200/80 text-[#054A2E] text-[13px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Draft</span>
                  </button>
                </div>

                {/* 2-Column Desktop Step 2 Form */}
                <div className="grid grid-cols-12 gap-7 items-start pt-0.5">
                  {/* Left Column: Detail Manfaat + Kuota Penawaran + Harga Asli */}
                  <div className="col-span-6 space-y-5">
                    {/* Detail Manfaat */}
                    <div className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <ConciergeBell className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <label className="block text-[15px] font-extrabold text-slate-900 leading-tight">
                            Detail Manfaat <span className="text-rose-500">*</span>
                          </label>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Tentukan manfaat yang diterima member.
                          </p>
                        </div>
                      </div>
                      <div className="relative">
                        <textarea
                          rows={3}
                          maxLength={200}
                          value={benefitDetail}
                          onChange={(e) => setBenefitDetail(e.target.value)}
                          placeholder="Contoh: 1 porsi nasi ayam (nasi, ayam goreng, dan sambal) gratis untuk member GRATOZ."
                          className="w-full px-4 py-3 pb-7 rounded-2xl bg-white border border-slate-300/90 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none shadow-2xs leading-relaxed"
                        />
                        <span className="absolute right-4 bottom-2.5 text-[11.5px] font-semibold text-slate-500">
                          {benefitDetail.length}/200
                        </span>
                      </div>
                    </div>

                    {/* Kuota Penawaran */}
                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5">
                        <Layers className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <p className="text-[15px] font-extrabold text-slate-900 leading-tight">
                            Kuota Penawaran <span className="text-rose-500">*</span>
                          </p>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Atur jumlah kuota yang disediakan.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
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
                              className={`p-3.5 rounded-2xl border-[1.5px] flex items-center gap-3 text-left cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] shadow-2xs'
                                  : 'bg-white border-slate-300/80 hover:bg-slate-50'
                              }`}
                            >
                              <RadioDot checked={checked} />
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-extrabold text-slate-900 leading-tight">
                                  {m.title}
                                </p>
                                <p className="text-[11.5px] text-slate-600 truncate mt-0.5">
                                  {m.sub}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Stepper Row */}
                      <div className="flex items-center gap-3 pt-1 flex-wrap">
                        <span className="text-[14px] font-extrabold text-slate-900">
                          Jumlah Kuota {quotaMode === 'daily' ? 'per Hari' : 'Total'}{' '}
                          <span className="text-rose-500">*</span>
                        </span>
                        <div className="flex items-center bg-white border border-slate-300/90 rounded-2xl overflow-hidden shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setQuotaAmount((v) => Math.max(1, v - 5))}
                            aria-label="Kurangi kuota"
                            className="w-10 h-10 flex items-center justify-center hover:bg-slate-100 text-[#0A6A42] cursor-pointer"
                          >
                            <Minus className="w-4 h-4 stroke-[2.5]" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={quotaAmount}
                            onChange={(e) => setQuotaAmount(Math.max(1, Number(e.target.value) || 1))}
                            className="w-16 text-center text-[16px] font-black text-slate-900 focus:outline-none tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => setQuotaAmount((v) => Math.min(10000, v + 5))}
                            aria-label="Tambah kuota"
                            className="w-10 h-10 flex items-center justify-center hover:bg-slate-100 text-[#0A6A42] cursor-pointer"
                          >
                            <Plus className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                        <span className="px-3.5 py-2.5 rounded-2xl bg-slate-100/90 text-[13px] font-bold text-slate-700 whitespace-nowrap">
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

                    {/* Harga Asli / Normal (Opsional, dicoret -> Rp 0) */}
                    <div className="flex items-center gap-3 pt-1">
                      <label className="text-[12.5px] font-extrabold text-slate-800 whitespace-nowrap shrink-0">
                        Harga Asli <span className="font-medium text-slate-400">(Opsional)</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={originalPrice}
                        onChange={(e) => setOriginalPrice(e.target.value)}
                        placeholder="Mis. 18000 → tampil dicoret ke Rp 0"
                        className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white border border-slate-300/80 text-[12.5px] text-slate-900 focus:outline-none focus:border-[#0B7A4B]"
                      />
                      {Number(originalPrice.replace(/\D/g, '')) > 0 && (
                        <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11.5px] font-bold flex items-baseline gap-1.5 shrink-0">
                          <span className="text-slate-400 line-through">
                            Rp {Number(originalPrice.replace(/\D/g, '')).toLocaleString('id-ID')}
                          </span>
                          <span className="text-[#0B7A4B] font-extrabold">Rp 0</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Batas Klaim per Member + Aturan Tambahan */}
                  <div className="col-span-6 space-y-5">
                    {/* Batas Klaim per Member */}
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <UserIcon className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <p className="text-[15px] font-extrabold text-slate-900 leading-tight">
                            Batas Klaim per Member <span className="text-rose-500">*</span>
                          </p>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Atur frekuensi klaim untuk setiap member.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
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
                              className={`px-3 py-2.5 rounded-2xl border-[1.5px] text-[13px] font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F] shadow-2xs'
                                  : 'bg-white border-slate-300/80 text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <RadioDot checked={checked} />
                              <span className="truncate">{f.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Aturan Tambahan (Opsional) */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Settings className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                          <div>
                            <p className="text-[15px] font-extrabold text-slate-900 leading-tight">
                              Aturan Tambahan{' '}
                              <span className="font-semibold text-slate-500">(Opsional)</span>
                            </p>
                            <p className="text-[12.5px] text-slate-600 mt-0.5">
                              Tambahkan syarat atau ketentuan khusus (jika ada).
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowExtraRules((v) => !v)}
                          aria-label="Pengaturan lanjutan"
                          title="Tampilkan / sembunyikan pengaturan lanjutan"
                          className="w-8 h-8 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#0A6A42] cursor-pointer shrink-0"
                        >
                          <ChevronDown
                            className={`w-5 h-5 transition-transform ${
                              showExtraRules ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <textarea
                        rows={4}
                        value={extraTerms}
                        onChange={(e) => setExtraTerms(e.target.value)}
                        placeholder={'• Berlaku selama persediaan masih ada.\n• 1 voucher berlaku untuk 1 porsi.\n• Menu: nasi, ayam goreng, dan sambal.\n• Pihak mitra berhak menghentikan program dengan pemberitahuan di GRATOZ.'}
                        className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-300/90 text-[13px] text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none shadow-2xs leading-relaxed"
                      />

                      {showExtraRules && (
                        <div className="gratoz-dropdown bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Subkategori Menu / Tempat
                            </label>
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
                              Pembagian Kuota Pelanggan Baru: {newCustomerPct}% Baru /{' '}
                              {100 - newCustomerPct}% Lama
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
                            <div className="grid grid-cols-3 gap-2.5">
                              <div>
                                <label className="block font-bold text-slate-700 mb-1 text-[11px]">
                                  Reservasi
                                </label>
                                <select
                                  value={reservationMode}
                                  onChange={(e) =>
                                    setReservationMode(e.target.value as 'none' | 'auto' | 'approval')
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                >
                                  <option value="none">Langsung</option>
                                  <option value="auto">Otomatis</option>
                                  <option value="approval">Persetujuan</option>
                                </select>
                              </div>
                              <div>
                                <label className="block font-bold text-slate-700 mb-1 text-[11px]">
                                  Durasi (mnt)
                                </label>
                                <input
                                  type="number"
                                  value={durationMinutes}
                                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block font-bold text-slate-700 mb-1 text-[11px]">
                                  Kapasitas
                                </label>
                                <input
                                  type="number"
                                  value={slotCapacity}
                                  onChange={(e) => setSlotCapacity(Number(e.target.value) || 1)}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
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
                                <span className="font-semibold text-slate-700">
                                  Ada syarat pembelian minimal
                                </span>
                              </label>
                              {requiresPurchase && (
                                <input
                                  type="text"
                                  value={purchaseNote}
                                  onChange={(e) => setPurchaseNote(e.target.value)}
                                  placeholder="Contoh: Minimal pembelian Rp 50.000"
                                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Cream Catatan Bullet Box + 3 Footer Buttons */}
                <div className="flex items-center gap-5 pt-1 pb-4">
                  <div className="flex-1 rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-4 py-3 flex items-start gap-2.5">
                    <Info className="w-5 h-5 text-[#C27803] shrink-0 mt-0.5" />
                    <div className="text-[11.5px] text-slate-800 leading-snug">
                      <p className="font-extrabold">Catatan:</p>
                      <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                        <li>Pastikan kuota sesuai dengan kapasitas operasional usaha Anda.</li>
                        <li>Aturan klaim harus jelas, adil, dan mudah dipahami member.</li>
                        <li>Penawaran dapat ditolak atau diminta revisi oleh tim GRATOZ jika tidak sesuai kebijakan.</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={goBack}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-slate-300 text-slate-900 text-[14.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                      <span>Kembali</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('draft')}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition shadow-2xs"
                    >
                      <Save className="w-4 h-4 stroke-[2]" />
                      <span>Simpan Draft</span>
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="gratoz-press px-9 py-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14.5px] font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                    >
                      <span>Lanjutkan</span>
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              </div>
            ) : step === 3 ? (
              <div className="gratoz-page-enter space-y-4">
                <WaveBanner
                  desktop
                  title="Pengaturan Jadwal & Lokasi"
                  subtitle="Tentukan periode, jam layanan, dan cabang/lokasi yang berlaku untuk penawaran ini."
                  icon={
                    <svg width="56" height="48" viewBox="0 0 68 58" fill="none" aria-hidden="true">
                      <rect x="6" y="10" width="42" height="38" rx="7" fill="#FFFFFF" />
                      <rect x="6" y="10" width="42" height="13" rx="6" fill="#F5B700" />
                      <rect x="14" y="6" width="5.5" height="9.5" rx="2.75" fill="#044B2F" />
                      <rect x="34.5" y="6" width="5.5" height="9.5" rx="2.75" fill="#044B2F" />
                      <rect x="12" y="29" width="7.5" height="5.5" rx="1.5" fill="#DCFCE7" />
                      <rect x="23" y="29" width="7.5" height="5.5" rx="1.5" fill="#DCFCE7" />
                      <rect x="34" y="29" width="7.5" height="5.5" rx="1.5" fill="#DCFCE7" />
                      <rect x="12" y="38" width="7.5" height="5.5" rx="1.5" fill="#DCFCE7" />
                      <rect x="23" y="38" width="7.5" height="5.5" rx="1.5" fill="#DCFCE7" />
                      <circle cx="49" cy="41" r="12" fill="#FFFFFF" />
                      <circle cx="49" cy="41" r="9.2" fill="#FFD23F" />
                      <path
                        d="M49 35.5V41L53 43.2"
                        stroke="#044B2F"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  }
                />

                {/* Offer Summary Bar */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.18)] p-3 flex items-center gap-4">
                  <div className="w-[96px] h-[64px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 shrink-0">
                    <img
                      src={primaryPhoto}
                      alt={title || 'Preview penawaran'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[19px] font-black text-slate-900 truncate leading-tight">
                      {title.trim() || 'Judul Penawaran'}
                    </p>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[13px] font-extrabold uppercase ${
                          categorySlug === 'fun' ? 'text-violet-700' : 'text-[#0A6A42]'
                        }`}
                      >
                        {categorySlug === 'fun' ? (
                          <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                        ) : (
                          <FoodGlyph className="w-4 h-4 shrink-0" />
                        )}
                        {categorySlug.toUpperCase()}
                      </span>
                      <span className="px-3 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[12px] font-extrabold">
                        {offerTypeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2-Column White Cards Grid */}
                <div className="grid grid-cols-12 gap-5 items-stretch">
                  {/* Left Card: Jenis Jadwal + Periode + Waktu Layanan */}
                  <div className="col-span-6 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.2)] p-5 space-y-5 flex flex-col justify-between">
                    {/* Jenis Jadwal */}
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
                        <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Jenis Jadwal <span className="text-rose-500">*</span></span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { key: 'range', label: 'Periode Tertentu' },
                            { key: 'weekly', label: 'Berulang Mingguan' },
                            { key: 'everyday', label: 'Setiap Hari (Tanpa Batas)' },
                          ] as Array<{ key: ScheduleType; label: string }>
                        ).map((jt) => {
                          const checked = scheduleType === jt.key;
                          return (
                            <button
                              key={jt.key}
                              type="button"
                              onClick={() => setScheduleType(jt.key)}
                              className={`px-2.5 py-2.5 rounded-2xl border-[1.5px] text-[12px] font-extrabold flex items-center gap-2 text-left leading-tight cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F] shadow-2xs'
                                  : 'bg-white border-slate-300/80 text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <RadioDot checked={checked} />
                              <span>{jt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Periode Penawaran */}
                    {scheduleType !== 'everyday' && (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
                          <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Periode Penawaran <span className="text-rose-500">*</span></span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="relative bg-white rounded-2xl border border-slate-300/90 hover:border-[#0B7A4B] px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer shadow-2xs transition">
                            <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                            <span className="flex-1 min-w-0 leading-tight">
                              <span className="block text-[11px] font-semibold text-slate-500">Mulai</span>
                              <span className="block text-[14px] font-extrabold text-slate-900 truncate">
                                {formatInputDateId(startDate)}
                              </span>
                            </span>
                            <ChevronDown className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <input
                              type="date"
                              value={startDate}
                              onChange={(e) => setStartDate(e.target.value)}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                          </label>

                          <label className="relative bg-white rounded-2xl border border-slate-300/90 hover:border-[#0B7A4B] px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer shadow-2xs transition">
                            <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                            <span className="flex-1 min-w-0 leading-tight">
                              <span className="block text-[11px] font-semibold text-slate-500">Selesai</span>
                              <span className="block text-[14px] font-extrabold text-slate-900 truncate">
                                {formatInputDateId(endDate)}
                              </span>
                            </span>
                            <ChevronDown className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <input
                              type="date"
                              value={endDate}
                              min={startDate}
                              onChange={(e) => setEndDate(e.target.value)}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Waktu Layanan */}
                    <div className="space-y-2.5">
                      <div>
                        <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
                          <Clock className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Waktu Layanan <span className="text-rose-500">*</span></span>
                        </div>
                        <p className="text-[12px] text-slate-600 mt-0.5 pl-7">
                          Atur jam pelayanan penawaran setiap hari.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="relative flex-1 bg-white rounded-2xl border border-slate-300/90 hover:border-[#0B7A4B] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer shadow-2xs transition">
                          <span className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#0A6A42] shrink-0" />
                            <span className="text-[15px] font-black text-slate-900 tabular-nums">
                              {startTime.replace(':', '.')}
                            </span>
                          </span>
                          <ChevronDown className="w-4 h-4 text-[#0A6A42] shrink-0" />
                          <input
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </label>

                        <span className="text-[13.5px] font-bold text-slate-700 shrink-0">sampai</span>

                        <label className="relative flex-1 bg-white rounded-2xl border border-slate-300/90 hover:border-[#0B7A4B] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer shadow-2xs transition">
                          <span className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#0A6A42] shrink-0" />
                            <span className="text-[15px] font-black text-slate-900 tabular-nums">
                              {endTime.replace(':', '.')}
                            </span>
                          </span>
                          <ChevronDown className="w-4 h-4 text-[#0A6A42] shrink-0" />
                          <input
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Right Card: Hari Berlaku + Lokasi / Cabang Berlaku */}
                  <div className="col-span-6 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.2)] p-5 space-y-5">
                    {/* Hari Berlaku */}
                    <div className="space-y-2.5">
                      <div>
                        <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
                          <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Hari Berlaku <span className="text-rose-500">*</span></span>
                        </div>
                        <p className="text-[12px] text-slate-600 mt-0.5 pl-7">
                          Pilih hari ketika penawaran ini aktif.
                        </p>
                      </div>
                      <div className="grid grid-cols-7 gap-1.5">
                        {DAY_LIST.map((d) => {
                          const checked = activeDays.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() => toggleDay(d)}
                              className={`py-2 px-1 rounded-xl border inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F]'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <CheckBoxIcon checked={checked} />
                              <span className="text-[11px] font-extrabold">{d}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Lokasi / Cabang Berlaku */}
                    <div className="space-y-2.5">
                      <div>
                        <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900">
                          <Store className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Lokasi / Cabang Berlaku <span className="text-rose-500">*</span></span>
                        </div>
                        <p className="text-[12px] text-slate-600 mt-0.5 pl-7">
                          Pilih cabang yang menyediakan penawaran ini.
                        </p>
                      </div>

                      <div className="divide-y divide-slate-100 max-h-[240px] overflow-y-auto pr-1">
                        {branchList.length === 0 ? (
                          <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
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
                                className={`w-full py-2.5 px-2 flex items-center gap-3 text-left rounded-xl transition cursor-pointer ${
                                  checked ? 'bg-[#F3FBF6]/70' : 'hover:bg-slate-50'
                                }`}
                              >
                                <CheckBoxIcon checked={checked} />
                                <div className="w-[72px] h-[48px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                                  <img
                                    src={
                                      activePartner?.logo_url ||
                                      activePartner?.cover_url ||
                                      '/images/ayam-geprek.jpg'
                                    }
                                    alt={b.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[13.5px] font-extrabold text-slate-900 truncate">
                                    {b.name}
                                  </p>
                                  <p className="flex items-center gap-1 text-[11.5px] text-slate-600 truncate mt-0.5">
                                    <MapPin className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                                    <span className="truncate">{b.address}</span>
                                  </p>
                                </div>
                                {idx === 0 && (
                                  <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[10.5px] font-extrabold shrink-0">
                                    Cabang Utama
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Cream Catatan Bullet Box + 3 Footer Buttons */}
                <div className="flex items-center gap-5 pt-1 pb-4">
                  <div className="flex-1 rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-4 py-3 flex items-start gap-2.5">
                    <Info className="w-5 h-5 text-[#C27803] shrink-0 mt-0.5" />
                    <div className="text-[11.5px] text-slate-800 leading-snug">
                      <p className="font-extrabold">Catatan:</p>
                      <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                        <li>Pastikan jadwal sesuai dengan jam operasional cabang.</li>
                        <li>Penawaran hanya berlaku di cabang yang dipilih.</li>
                        <li>Perubahan jadwal yang sedang berjalan memerlukan persetujuan GRATOZ.</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={goBack}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-slate-300 text-slate-900 text-[14.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                      <span>Kembali</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('draft')}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition shadow-2xs"
                    >
                      <Save className="w-4 h-4 stroke-[2]" />
                      <span>Simpan Draft</span>
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="gratoz-press px-9 py-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14.5px] font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                    >
                      <span>Lanjutkan</span>
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              </div>
            ) : step === 4 && step4View === 'terms' ? (
              <div className="gratoz-page-enter space-y-4">
                <WaveBanner
                  desktop
                  yellowWave
                  title="Syarat & Ketentuan Penawaran"
                  subtitle="Atur aturan penggunaan, kelayakan member, dan ketentuan lainnya sebelum diajukan."
                  icon={
                    <svg width="56" height="52" viewBox="0 0 64 58" fill="none" aria-hidden="true">
                      <rect x="8" y="8" width="38" height="44" rx="7" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.8" />
                      <rect x="19" y="4" width="16" height="9" rx="4.5" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2" />
                      <rect x="14" y="18" width="26" height="28" rx="4" fill="#FFFDF5" />
                      <path d="M18.5 26L20.8 28.2L24.5 24" stroke="#0B7A4B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="27.5" y1="26" x2="36" y2="26" stroke="#044B2F" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M18.5 34.5L20.8 36.7L24.5 32.5" stroke="#0B7A4B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="27.5" y1="34.5" x2="36" y2="34.5" stroke="#044B2F" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx="46" cy="42" r="11.5" fill="#FFFFFF" />
                      <circle cx="46" cy="42" r="8.5" fill="#0B7A4B" />
                      <path d="M42 42L44.8 44.8L50.2 39.2" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                />

                {/* 2-Column Desktop Step 4 Workspace */}
                <div className="grid grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] gap-5 items-start">
                  {/* Left Column: Kelayakan Member + Syarat Klaim + Ketentuan Tambahan */}
                  <div className="space-y-4 min-w-0">
                    {/* Kelayakan Member */}
                    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <Users className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <p className="text-[15.5px] font-extrabold text-slate-900 leading-tight">
                            Kelayakan Member
                          </p>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Tentukan siapa yang dapat menggunakan penawaran ini.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        {(
                          [
                            { key: 'all', title: 'Semua Member', sub: '' },
                            { key: 'new_customer', title: 'Member Baru', sub: '(Klaim Pertama)' },
                            { key: 'returning_customer', title: 'Member Lama', sub: '(Pernah Klaim)' },
                          ] as Array<{ key: EligibilityType; title: string; sub: string }>
                        ).map((el) => {
                          const checked = eligibility === el.key;
                          return (
                            <button
                              key={el.key}
                              type="button"
                              onClick={() => setEligibility(el.key)}
                              className={`px-3 py-2.5 rounded-xl border-[1.5px] flex items-center gap-2 text-left cursor-pointer transition ${
                                checked
                                  ? 'bg-[#EEF8F2] border-[#0B7A4B] text-[#044B2F] shadow-2xs'
                                  : 'bg-white border-slate-300/80 text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <RadioDot checked={checked} />
                              <span className="min-w-0 leading-tight">
                                <span className="block text-[12.5px] font-extrabold truncate">
                                  {el.title}
                                </span>
                                {el.sub && (
                                  <span className="block text-[10.5px] font-semibold text-slate-600 truncate">
                                    {el.sub}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Syarat Klaim */}
                    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <Ticket className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <p className="text-[15.5px] font-extrabold text-slate-900 leading-tight">
                            Syarat Klaim <span className="text-rose-500">*</span>
                          </p>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Atur ketentuan saat member mengklaim penawaran.
                          </p>
                        </div>
                      </div>
                      <div className="pl-2 space-y-2">
                        {DEFAULT_CLAIM_CONDITIONS.map((cond) => {
                          const checked = selectedConditions.includes(cond);
                          return (
                            <button
                              key={cond}
                              type="button"
                              onClick={() => toggleCondition(cond)}
                              className="w-full py-0.5 flex items-center gap-3 text-left text-[13px] font-semibold text-slate-800 hover:text-[#044B2F] cursor-pointer transition"
                            >
                              <CheckBoxIcon checked={checked} />
                              <span>{cond}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Ketentuan Tambahan */}
                    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div>
                          <p className="text-[15.5px] font-extrabold text-slate-900 leading-tight">
                            Ketentuan Tambahan{' '}
                            <span className="font-semibold text-slate-500 text-[13px]">(Opsional)</span>
                          </p>
                          <p className="text-[12.5px] text-slate-600 mt-0.5">
                            Tambahkan informasi penting lainnya (maks. 500 karakter).
                          </p>
                        </div>
                      </div>
                      <div>
                        <textarea
                          rows={4}
                          maxLength={500}
                          value={extraTerms}
                          onChange={(e) => setExtraTerms(e.target.value)}
                          placeholder={'• Berlaku selama persediaan masih ada.\n• 1 voucher berlaku untuk 1 porsi.\n• Pihak mitra berhak menghentikan program sewaktu-waktu dengan pemberitahuan di aplikasi GRATOZ.'}
                          className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-300/90 text-[13px] text-slate-900 focus:outline-none focus:border-[#0B7A4B] resize-none leading-relaxed"
                        />
                        <p className="text-right text-[11.5px] font-semibold text-slate-500 mt-1">
                          {extraTerms.length}/500
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Live Preview Penawaran + Catatan */}
                  <div className="space-y-4 min-w-0">
                    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div className="flex items-center gap-2 min-w-0">
                          <Eye className="w-6 h-6 text-[#0A6A42] shrink-0" />
                          <h3 className="text-[17px] font-extrabold text-slate-900 truncate">
                            Preview Penawaran
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep4View('preview')}
                          className="gratoz-press px-3.5 py-1.5 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] border border-[#0B7A4B]/55 text-[#044B2F] text-[12px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                        >
                          <span>Lihat Preview</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-start gap-3.5">
                        <div className="w-[132px] h-[94px] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0 shadow-2xs">
                          <img
                            src={primaryPhoto}
                            alt={title || 'Preview penawaran'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p className="text-[19px] font-black text-slate-900 leading-tight line-clamp-2">
                            {title.trim() || 'Judul Penawaran'}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 text-[12.5px] font-extrabold uppercase ${
                                categorySlug === 'fun' ? 'text-violet-700' : 'text-[#0A6A42]'
                              }`}
                            >
                              {categorySlug === 'fun' ? (
                                <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                              ) : (
                                <FoodGlyph className="w-4 h-4 shrink-0" />
                              )}
                              {categorySlug.toUpperCase()}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[11px] font-extrabold">
                              {offerTypeLabel}
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 leading-snug line-clamp-2">
                            {benefitDetail.trim() || description.trim() || 'Deskripsi singkat penawaran akan tampil di sini.'}
                          </p>
                        </div>
                      </div>

                      <dl className="divide-y divide-slate-100 text-[12.5px]">
                        <div className="grid grid-cols-[140px_14px_1fr] items-start gap-1 py-2.5">
                          <dt className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Users className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span>Kelayakan Member</span>
                          </dt>
                          <span className="text-slate-400 font-bold">:</span>
                          <dd className="font-bold text-slate-900">
                            {eligibility === 'new_customer'
                              ? 'Member Baru (Klaim Pertama)'
                              : eligibility === 'returning_customer'
                              ? 'Member Lama (Pernah Klaim)'
                              : 'Semua Member'}
                          </dd>
                        </div>
                        <div className="grid grid-cols-[140px_14px_1fr] items-start gap-1 py-2.5">
                          <dt className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Calendar className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span>Periode</span>
                          </dt>
                          <span className="text-slate-400 font-bold">:</span>
                          <dd className="font-bold text-slate-900">
                            {scheduleType === 'everyday'
                              ? 'Setiap Hari'
                              : `${formatInputDateId(startDate)} – ${formatInputDateId(endDate)}`}
                          </dd>
                        </div>
                        <div className="grid grid-cols-[140px_14px_1fr] items-start gap-1 py-2.5">
                          <dt className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Clock className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span>Waktu Layanan</span>
                          </dt>
                          <span className="text-slate-400 font-bold">:</span>
                          <dd className="font-bold text-slate-900">
                            {startTime.replace(':', '.')} – {endTime.replace(':', '.')}
                          </dd>
                        </div>
                        <div className="grid grid-cols-[140px_14px_1fr] items-start gap-1 py-2.5">
                          <dt className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Calendar className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span>Hari Berlaku</span>
                          </dt>
                          <span className="text-slate-400 font-bold">:</span>
                          <dd className="font-bold text-slate-900">
                            {activeDays.length > 0 ? activeDays.join(', ') : '-'}
                          </dd>
                        </div>
                        <div className="grid grid-cols-[140px_14px_1fr] items-start gap-1 py-2.5 pb-1">
                          <dt className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Store className="w-4 h-4 text-[#0A6A42] shrink-0" />
                            <span>Lokasi Berlaku</span>
                          </dt>
                          <span className="text-slate-400 font-bold">:</span>
                          <dd className="font-bold text-slate-900 space-y-0.5">
                            {selectedBranchesText.length > 0 ? (
                              selectedBranchesText.map((txt) => <div key={txt}>{txt}</div>)
                            ) : (
                              <div>Semua Cabang</div>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Warm Cream Catatan Card */}
                    <div className="rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] p-4 flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full border-2 border-[#EAB308] bg-white flex items-center justify-center shrink-0 mt-0.5">
                        <Info className="w-4 h-4 text-[#C27803]" />
                      </div>
                      <div className="text-[12.5px] text-slate-800 space-y-1">
                        <p className="font-extrabold text-[14px] text-slate-900">Catatan:</p>
                        <ul className="list-disc pl-4 space-y-0.5 leading-snug text-slate-700">
                          <li>Penawaran akan ditinjau oleh tim GRATOZ maksimal 1 × 24 jam.</li>
                          <li>Anda akan menerima notifikasi setelah penawaran disetujui, ditolak, atau perlu revisi.</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Declaration + Action Buttons Row */}
                <div className="flex items-center justify-between gap-4 pt-1 pb-4">
                  <button
                    type="button"
                    onClick={() => setDeclared((v) => !v)}
                    className="flex-1 min-w-0 bg-white hover:bg-emerald-50/40 rounded-2xl border border-slate-200/90 shadow-2xs px-4 py-3 flex items-center gap-3 text-left cursor-pointer transition"
                  >
                    <CheckBoxIcon checked={declared} />
                    <span className="text-[12.5px] font-semibold text-slate-800 leading-snug">
                      Saya menyatakan bahwa informasi penawaran ini benar, sesuai kebijakan GRATOZ, dan siap untuk ditinjau oleh tim GRATOZ.
                    </span>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={goBack}
                      className="gratoz-press px-5 py-3 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-slate-300 text-slate-900 text-[14px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                      <span>Kembali</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('draft')}
                      className="gratoz-press px-5 py-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition shadow-2xs whitespace-nowrap"
                    >
                      <Save className="w-4 h-4 stroke-[2]" />
                      <span>Simpan Draft</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('review')}
                      className="gratoz-press px-7 py-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14px] font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition whitespace-nowrap"
                    >
                      <Send className="w-4 h-4 stroke-[2.2]" />
                      <span>{submitting ? 'Mengirim...' : 'Ajukan Penawaran'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Step 4B Preview & Pengajuan on Desktop matching reference */
              <div className="gratoz-page-enter space-y-4">
                <WaveBanner
                  desktop
                  yellowWave
                  title="Preview & Pengajuan Penawaran"
                  subtitle="Periksa kembali seluruh informasi penawaran Anda. Jika sudah sesuai, ajukan untuk ditinjau oleh tim GRATOZ."
                  icon={
                    <svg width="56" height="52" viewBox="0 0 64 58" fill="none" aria-hidden="true">
                      <rect x="8" y="8" width="38" height="44" rx="7" fill="#FFD23F" stroke="#FFFFFF" strokeWidth="2.8" />
                      <rect x="19" y="4" width="16" height="9" rx="4.5" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2" />
                      <rect x="14" y="18" width="26" height="28" rx="4" fill="#FFFDF5" />
                      <path d="M18.5 26L20.8 28.2L24.5 24" stroke="#0B7A4B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="27.5" y1="26" x2="36" y2="26" stroke="#044B2F" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M18.5 34.5L20.8 36.7L24.5 32.5" stroke="#0B7A4B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="27.5" y1="34.5" x2="36" y2="34.5" stroke="#044B2F" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx="46" cy="42" r="11.5" fill="#FFFFFF" />
                      <circle cx="46" cy="42" r="8.5" fill="#0B7A4B" />
                      <path d="M42 42L44.8 44.8L50.2 39.2" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                />

                {/* Top Preview Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] p-4 flex items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="w-[138px] h-[92px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 shrink-0">
                      <img
                        src={primaryPhoto}
                        alt={title || 'Preview penawaran'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <h3 className="text-[21px] font-black text-slate-900 truncate leading-tight">
                        {title.trim() || 'Judul Penawaran'}
                      </h3>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[13.5px] font-extrabold uppercase ${
                            categorySlug === 'fun' ? 'text-violet-700' : 'text-[#0A6A42]'
                          }`}
                        >
                          {categorySlug === 'fun' ? (
                            <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                          ) : (
                            <FoodGlyph className="w-4 h-4 shrink-0" />
                          )}
                          {categorySlug.toUpperCase()}
                        </span>
                        <span className="px-3 py-0.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[12px] font-extrabold">
                          {offerTypeLabel}
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-600 leading-snug line-clamp-2 max-w-[600px]">
                        {description || benefitDetail || '-'}
                      </p>
                    </div>
                  </div>
                  <span className="px-5 py-1.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[13px] font-extrabold shrink-0">
                    Draft
                  </span>
                </div>

                {/* 2×2 Summary Cards Grid */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Card 1: Informasi Dasar */}
                  <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.16)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Info className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <h4 className="text-[15.5px] font-extrabold text-slate-900 truncate">
                          Informasi Dasar
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="gratoz-press px-3 py-1 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#054A2E] text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Ubah</span>
                      </button>
                    </div>
                    <dl className="space-y-1.5 text-[13px]">
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Kategori</dt>
                        <dd className="col-span-8 font-bold text-slate-900">: {categorySlug.toUpperCase()}</dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Jenis Penawaran</dt>
                        <dd className="col-span-8 font-bold text-slate-900">: {offerTypeLabel}</dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Deskripsi</dt>
                        <dd className="col-span-8 text-slate-800 leading-snug line-clamp-3">
                          : {description || '-'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Card 2: Manfaat, Kuota & Batas Klaim */}
                  <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.16)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Layers className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <h4 className="text-[15.5px] font-extrabold text-slate-900 truncate">
                          Manfaat, Kuota &amp; Batas Klaim
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="gratoz-press px-3 py-1 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#054A2E] text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Ubah</span>
                      </button>
                    </div>
                    <dl className="space-y-1.5 text-[13px]">
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Detail Manfaat</dt>
                        <dd className="col-span-8 font-semibold text-slate-900 leading-snug line-clamp-2">
                          : {benefitDetail || '-'}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Kuota</dt>
                        <dd className="col-span-8 font-bold text-[#044B2F]">
                          : {quotaMode === 'daily' ? `Kuota Harian – ${quotaAmount}` : `Kuota Total – ${quotaAmount}`}{' '}
                          {categorySlug === 'fun'
                            ? quotaMode === 'daily'
                              ? 'sesi/hari'
                              : 'sesi'
                            : quotaMode === 'daily'
                            ? 'porsi/hari'
                            : 'porsi'}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Batas Klaim</dt>
                        <dd className="col-span-8 font-semibold text-slate-900">: {claimFreqLabel}</dd>
                      </div>
                      {Number(originalPrice.replace(/\D/g, '')) > 0 && (
                        <div className="grid grid-cols-12 gap-2">
                          <dt className="col-span-4 text-slate-600">Harga Asli</dt>
                          <dd className="col-span-8 font-bold flex items-center gap-1.5">
                            <span>:</span>
                            <span className="line-through text-slate-400">
                              Rp {Number(originalPrice.replace(/\D/g, '')).toLocaleString('id-ID')}
                            </span>
                            <span className="text-[#0B7A4B]">→ Rp 0</span>
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  {/* Card 3: Jadwal & Lokasi */}
                  <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.16)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <h4 className="text-[15.5px] font-extrabold text-slate-900 truncate">
                          Jadwal &amp; Lokasi
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="gratoz-press px-3 py-1 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#054A2E] text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Ubah</span>
                      </button>
                    </div>
                    <dl className="space-y-1.5 text-[13px]">
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Periode</dt>
                        <dd className="col-span-8 font-semibold text-slate-900">
                          : {scheduleType === 'everyday'
                            ? 'Setiap Hari'
                            : `${formatInputDateId(startDate)} – ${formatInputDateId(endDate)}`}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Waktu Layanan</dt>
                        <dd className="col-span-8 font-semibold text-slate-900">
                          : {startTime.replace(':', '.')} – {endTime.replace(':', '.')}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Hari Berlaku</dt>
                        <dd className="col-span-8 font-semibold text-slate-900">
                          : {activeDays.join(', ')}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <dt className="col-span-4 text-slate-600">Lokasi Berlaku</dt>
                        <dd className="col-span-8 font-semibold text-slate-900 space-y-0.5">
                          {selectedBranchesText.length > 0
                            ? selectedBranchesText.map((txt, i) => (
                                <div key={txt}>
                                  {i === 0 ? `: ${txt}` : `\u00A0\u00A0${txt}`}
                                </div>
                              ))
                            : ': Semua Cabang'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Card 4: Syarat & Ketentuan */}
                  <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.16)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Ticket className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <h4 className="text-[15.5px] font-extrabold text-slate-900 truncate">
                          Syarat &amp; Ketentuan
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep4View('terms')}
                        className="gratoz-press px-3 py-1 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#054A2E] text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Ubah</span>
                      </button>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-[13px] text-slate-800 leading-snug">
                      {buildTermsArray().map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Cream Proses Selanjutnya Banner */}
                <div className="rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-5 py-3 flex items-center gap-3">
                  <Info className="w-5 h-5 text-[#C27803] shrink-0" />
                  <p className="text-[13px] text-slate-800 leading-snug">
                    <strong className="font-extrabold mr-1.5">Proses Selanjutnya:</strong>
                    Penawaran akan ditinjau oleh tim GRATOZ maksimal 1 × 24 jam. Anda akan menerima notifikasi setelah disetujui, ditolak, atau perlu revisi.
                  </p>
                </div>

                {/* Footer: Confirmation Checkbox (if not yet declared) + 3 Pill Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1 pb-4">
                  <button
                    type="button"
                    onClick={() => setDeclared((v) => !v)}
                    className="inline-flex items-center gap-2.5 text-left text-[12.5px] font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                  >
                    <CheckBoxIcon checked={declared} />
                    <span>Saya menyatakan data penawaran di atas sudah benar &amp; sesuai kebijakan GRATOZ.</span>
                  </button>

                  <div className="flex items-center gap-3 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() => setStep4View('terms')}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-slate-300 text-slate-900 text-[14.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                      <span>Kembali</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('draft')}
                      className="gratoz-press px-6 py-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition shadow-2xs"
                    >
                      <Save className="w-4 h-4 stroke-[2]" />
                      <span>Simpan Draft</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit('review')}
                      className="gratoz-press px-9 py-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14.5px] font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition"
                    >
                      <Send className="w-4 h-4" />
                      <span>{submitting ? 'Mengirim...' : 'Ajukan Penawaran'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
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
      desktopWizard
    ),
    portalTarget
  );
}
