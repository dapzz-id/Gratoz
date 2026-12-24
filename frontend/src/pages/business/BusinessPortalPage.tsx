import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CategoryIcon, FoodGlyph, FunTicketsGlyph } from '../../components/CategoryIcon';
import { CustomSelect } from '../../components/CustomSelect';
import { GratozLogo } from '../../components/GratozLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  BusinessDashboardResponse,
  Offer,
  PartnerBranch,
  PartnerClaim,
} from '../../types/gratoz';
import { formatDateId, formatRupiah } from '../../utils/format';

type BizTab = 'dashboard' | 'offers' | 'verify' | 'claims' | 'branches' | 'help';

interface StaffRow {
  id: number;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  user?: { id: number; name: string; email: string };
  branch?: { id: number; name: string; branch_code: string } | null;
}

function getVisiblePages(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function PortalSearchBar({
  value,
  onChange,
  onSubmit,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  onSubmit?: () => void;
  placeholder: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="flex items-center gap-1.5"
    >
      <div className="relative flex-1 min-w-0">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-8 pr-7 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B]"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <button
        type="submit"
        className="gratoz-press px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Cari</span>
      </button>
    </form>
  );
}

function PortalPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  compact = false,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  compact?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0 || totalPages <= 1) return null;

  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const pageNums = getVisiblePages(safePage, totalPages);

  return (
    <div className="pt-2 space-y-1.5">
      <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-2 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Halaman sebelumnya"
          className="gratoz-press h-8 px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {!compact && <span>Sebelum</span>}
        </button>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {pageNums.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`el-${idx}`} className="px-1 text-xs font-bold text-slate-400">
                …
              </span>
            ) : (
              <button
                key={`pg-${item}`}
                type="button"
                onClick={() => onPageChange(item)}
                className={`gratoz-press w-7 h-7 sm:w-8 sm:h-8 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition ${
                  item === safePage
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className={`gratoz-press h-8 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 transition ${
            safePage >= totalPages
              ? 'bg-slate-200/70 text-slate-400 cursor-not-allowed'
              : 'bg-[#0B7A4B] hover:bg-[#065F3B] text-white shadow-xs cursor-pointer'
          }`}
        >
          <span>{compact ? 'Next' : 'Selanjutnya'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-center text-[11px] font-medium text-slate-500">
        Menampilkan {start}–{end} dari {totalItems} data • Hal {safePage}/{totalPages}
      </p>
    </div>
  );
}

function CategoryLogoBadge({ slug }: { slug?: string | null }) {
  const isFun = slug === 'fun';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
        isFun ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-[#0B7A4B]'
      }`}
    >
      {isFun ? (
        <FunTicketsGlyph className="w-3.5 h-3.5 shrink-0" cutoutColor="#EDE9FE" />
      ) : (
        <FoodGlyph className="w-3 h-3 shrink-0" />
      )}
      <span>{isFun ? 'FUN' : 'FOOD'}</span>
    </span>
  );
}

export function BusinessPortalPage() {
  const { user, loginWithPassword, registerAccount, refreshUser, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isAuthorized =
    user && (user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin');

  const [tab, setTab] = useState<BizTab>('dashboard');
  const [dashboard, setDashboard] = useState<BusinessDashboardResponse | null>(null);
  const [activePartnerScope, setActivePartnerScope] = useState<number | 'all' | 'default'>('default');
  const [activeBranchId, setActiveBranchId] = useState<number | 'all'>('all');
  const [uploadingPartnerPhoto, setUploadingPartnerPhoto] = useState(false);
  const partnerPhotoInputRef = useRef<HTMLInputElement>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [claims, setClaims] = useState<PartnerClaim[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [claimFilter, setClaimFilter] = useState('all');
  const [offerFilter, setOfferFilter] = useState('all');
  const [loading, setLoading] = useState(false);

  // Portal search & pagination state across every list
  const [dashOfferSearch, setDashOfferSearch] = useState('');
  const [dashOfferPage, setDashOfferPage] = useState(1);
  const [dashClaimSearch, setDashClaimSearch] = useState('');
  const [dashClaimPage, setDashClaimPage] = useState(1);
  const [offerSearch, setOfferSearch] = useState('');
  const [offersPage, setOffersPage] = useState(1);
  const [claimSearch, setClaimSearch] = useState('');
  const [claimsPage, setClaimsPage] = useState(1);
  const [branchSearch, setBranchSearch] = useState('');
  const [branchesPage, setBranchesPage] = useState(1);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffPage, setStaffPage] = useState(1);

  const dashOffersRef = useRef<HTMLDivElement>(null);
  const dashClaimsRef = useRef<HTMLDivElement>(null);
  const offersSectionRef = useRef<HTMLDivElement>(null);
  const claimsSectionRef = useRef<HTMLDivElement>(null);
  const branchesSectionRef = useRef<HTMLDivElement>(null);
  const staffSectionRef = useRef<HTMLDivElement>(null);

  // Cashier Verification & Business Auth State
  const [verifyCode, setVerifyCode] = useState('');
  const [bizAuthView, setBizAuthView] = useState<'landing' | 'login' | 'register'>('landing');
  const [bizLoginId, setBizLoginId] = useState('');
  const [bizLoginPass, setBizLoginPass] = useState('');
  const [bizLoggingIn, setBizLoggingIn] = useState(false);
  const [bizRegName, setBizRegName] = useState('');
  const [bizRegEmail, setBizRegEmail] = useState('');
  const [bizRegPhone, setBizRegPhone] = useState('');
  const [bizRegPass, setBizRegPass] = useState('');
  const [bizRegBusinessName, setBizRegBusinessName] = useState('');
  const [bizRegBusinessType, setBizRegBusinessType] = useState('Restoran');
  const [bizRegCategory, setBizRegCategory] = useState<'food' | 'fun' | 'both'>('food');
  const [bizRegCity, setBizRegCity] = useState('Bekasi');
  const [bizRegAddress, setBizRegAddress] = useState('');
  const [showBizHelpModal, setShowBizHelpModal] = useState(false);
  const [lookupResult, setLookupResult] = useState<{
    voucher: PartnerClaim;
    qr_expired: boolean;
    can_redeem: boolean;
  } | null>(null);
  const [upsellAmount, setUpsellAmount] = useState('0');
  const [verifying, setVerifying] = useState(false);

  // Create Offer Modal State
  const [showCreateOffer, setShowCreateOffer] = useState(false);
  const [newOffer, setNewOffer] = useState({
    partner_id: 0,
    category_slug: 'food' as 'food' | 'fun',
    subcategory: 'Restoran',
    title: '',
    benefit_type: 'free_product' as 'free_product' | 'free_service' | 'bonus' | 'discount',
    benefit_label: 'Gratis 1 porsi',
    requires_purchase: false,
    purchase_requirement_note: '',
    description: '',
    quota_total: 100,
    quota_new_customer: 70,
    quota_returning_customer: 30,
    target_audience: 'all' as 'all' | 'new_customer' | 'returning_customer',
    claim_limit_per_member: 1,
    claim_limit_per_partner_period: 2,
    reservation_mode: 'none' as 'none' | 'auto' | 'approval',
    duration_minutes: 60,
    slot_capacity: 5,
    time_window_label: '10:00 - 21:00',
    submit_mode: 'active' as 'active' | 'review',
  });

  // Add Branch & Add Staff State
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchCity, setBranchCity] = useState('Bekasi');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffBranchId, setStaffBranchId] = useState<string>('');

  const loadAll = async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const scopeQs = new URLSearchParams();
      scopeQs.set('partner_id', String(activePartnerScope));
      if (activeBranchId !== 'all') {
        scopeQs.set('branch_id', String(activeBranchId));
      }
      const claimsQs = new URLSearchParams(scopeQs);
      claimsQs.set('status', claimFilter);

      const [dashRes, offersRes, claimsRes, branchRes, staffRes] = await Promise.all([
        apiRequest<BusinessDashboardResponse>(`/business/dashboard?${scopeQs.toString()}`),
        apiRequest<{ offers: Offer[] }>(`/business/offers?${scopeQs.toString()}`),
        apiRequest<{ claims: PartnerClaim[] }>(`/business/claims?${claimsQs.toString()}`),
        apiRequest<{ branches: PartnerBranch[] }>(`/business/branches?${scopeQs.toString()}`),
        apiRequest<{ staff: StaffRow[] }>(`/business/staff?${scopeQs.toString()}`),
      ]);
      setDashboard(dashRes);
      setOffers(offersRes.offers);
      setClaims(claimsRes.claims);
      setBranches(branchRes.branches);
      setStaffList(staffRes.staff);
      if (activePartnerScope === 'default' && dashRes.scoped_partner_id) {
        setActivePartnerScope(dashRes.scoped_partner_id);
      }
      const targetPartnerId =
        typeof activePartnerScope === 'number'
          ? activePartnerScope
          : dashRes.scoped_partner_id || dashRes.partners[0]?.id || 0;
      if (targetPartnerId) {
        setNewOffer((prev) => ({ ...prev, partner_id: targetPartnerId }));
      }
      if (dashRes.permissions.is_staff) {
        setTab((prev) => (prev === 'dashboard' ? 'verify' : prev));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data GRATOZ Business', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user, claimFilter, activePartnerScope, activeBranchId]);

  useEffect(() => {
    setOffersPage(1);
    setClaimsPage(1);
    setDashOfferPage(1);
    setDashClaimPage(1);
    setBranchesPage(1);
    setStaffPage(1);
  }, [activePartnerScope, activeBranchId]);

  useEffect(() => {
    setOffersPage(1);
  }, [offerFilter, offerSearch, isMobileView]);

  useEffect(() => {
    setClaimsPage(1);
  }, [claimFilter, claimSearch, isMobileView]);

  useEffect(() => {
    setDashOfferPage(1);
  }, [dashOfferSearch, isMobileView]);

  useEffect(() => {
    setDashClaimPage(1);
  }, [dashClaimSearch, isMobileView]);

  useEffect(() => {
    setBranchesPage(1);
  }, [branchSearch, isMobileView]);

  useEffect(() => {
    setStaffPage(1);
  }, [staffSearch, isMobileView]);

  if (!isAuthorized) {
    const handleBizLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setBizLoggingIn(true);
      try {
        const logged = await loginWithPassword(bizLoginId, bizLoginPass);
        showToast(`Selamat datang di GRATOZ Business, ${logged.name}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Login mitra gagal', 'error');
      } finally {
        setBizLoggingIn(false);
      }
    };

    const handleBizRegister = async (e: React.FormEvent) => {
      e.preventDefault();
      setBizLoggingIn(true);
      try {
        await registerAccount({
          name: bizRegName,
          email: bizRegEmail || null,
          phone: bizRegPhone || null,
          password: bizRegPass,
          city: bizRegCity,
          account_type: 'partner',
          business_name: bizRegBusinessName,
          business_type: bizRegBusinessType,
          category_focus: bizRegCategory,
          branch_address: bizRegAddress,
        });
        showToast('Akun GRATOZ Business berhasil didaftarkan!', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Pendaftaran mitra gagal', 'error');
      } finally {
        setBizLoggingIn(false);
      }
    };

    const loginFormEl = (
      <form onSubmit={handleBizLogin} className="space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Email atau Nomor HP Mitra</label>
          <input
            type="text"
            required
            value={bizLoginId}
            onChange={(e) => setBizLoginId(e.target.value)}
            placeholder="Email atau nomor HP terdaftar"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
          <input
            type="password"
            required
            value={bizLoginPass}
            onChange={(e) => setBizLoginPass(e.target.value)}
            placeholder="Masukkan kata sandi"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
        <button
          type="submit"
          disabled={bizLoggingIn}
          className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer transition"
        >
          {bizLoggingIn ? 'Memproses...' : 'Masuk GRATOZ Business'}
        </button>
      </form>
    );

    const registerFormEl = (
      <form onSubmit={handleBizRegister} className="space-y-3">
        <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Pemilik</label>
            <input
              type="text"
              required
              value={bizRegName}
              onChange={(e) => setBizRegName(e.target.value)}
              placeholder="Nama penanggung jawab"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Gerai / Usaha</label>
            <input
              type="text"
              required
              value={bizRegBusinessName}
              onChange={(e) => setBizRegBusinessName(e.target.value)}
              placeholder="Contoh: Warung Kita"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kategori Usaha</label>
            <CustomSelect
              value={bizRegCategory}
              onChange={(val) => setBizRegCategory(val as 'food' | 'fun' | 'both')}
              ariaLabel="Kategori Usaha"
              size="sm"
              options={[
                { value: 'food', label: 'FOOD (Makanan & Minuman)' },
                { value: 'fun', label: 'FUN (Hiburan & Rekreasi)' },
                { value: 'both', label: 'FOOD & FUN' },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Jenis Usaha</label>
            <input
              type="text"
              value={bizRegBusinessType}
              onChange={(e) => setBizRegBusinessType(e.target.value)}
              placeholder="Restoran / Kafe / Karaoke"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={bizRegEmail}
              onChange={(e) => setBizRegEmail(e.target.value)}
              placeholder="email@usaha.com"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nomor HP</label>
            <input
              type="text"
              value={bizRegPhone}
              onChange={(e) => setBizRegPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kota</label>
            <input
              type="text"
              required
              value={bizRegCity}
              onChange={(e) => setBizRegCity(e.target.value)}
              placeholder="Ketik kota cabang (mis. Bekasi, Bandung)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Cabang</label>
            <input
              type="text"
              value={bizRegAddress}
              onChange={(e) => setBizRegAddress(e.target.value)}
              placeholder="Jl. ..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi (min. 6 karakter)</label>
          <input
            type="password"
            required
            minLength={6}
            value={bizRegPass}
            onChange={(e) => setBizRegPass(e.target.value)}
            placeholder="Buat kata sandi"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={bizLoggingIn}
          className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer transition"
        >
          {bizLoggingIn ? 'Mendaftarkan...' : 'Daftar Mitra GRATOZ'}
        </button>
      </form>
    );

    const helpModalEl = showBizHelpModal && (
      <div
        onClick={() => setShowBizHelpModal(false)}
        className="gratoz-backdrop fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="gratoz-pop bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base">Pusat Bantuan Mitra</h3>
            <button
              type="button"
              onClick={() => setShowBizHelpModal(false)}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tim Partnership GRATOZ siap membantu proses pendaftaran mitra baru, penentuan kuota pelanggan baru/lama, serta pengaturan akun kasir cabang.
          </p>
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-xs text-slate-700 space-y-1">
            <p><strong>Email Partnership:</strong> partnership@gratoz.id</p>
            <p><strong>Jam Layanan:</strong> Senin - Minggu, 09:00 - 21:00 WIB</p>
          </div>
          <button
            type="button"
            onClick={() => setShowBizHelpModal(false)}
            className="w-full py-2.5 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    );

    // Mobile View: Consistent clean dark-scrim hero + separated pill buttons
    if (isMobileView) {
      if (bizAuthView === 'landing') {
        return (
          <div className="relative flex-1 min-h-full w-full flex flex-col justify-between text-white overflow-hidden bg-slate-950">
            <img
              src="/images/kopi-susu.jpg"
              alt="Suasana gerai mitra GRATOZ Business"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-x-0 top-0 h-60 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent" />

            <div className="relative z-20 flex flex-col">
              <div className="px-4 pt-4">
                <Link
                  to="/"
                  className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/45 hover:bg-slate-950/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Beranda
                </Link>
              </div>

              <div className="px-6 pt-5 text-center flex flex-col items-center">
                <GratozLogo dark hero />
                <span className="mt-1.5 inline-block px-3 py-0.5 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold uppercase tracking-widest text-emerald-200">
                  Business
                </span>
                <p className="mt-3 text-[15px] font-medium leading-snug text-white/95 max-w-[270px] drop-shadow-xs">
                  Bersama GRATOZ, lebih banyak pelanggan, lebih besar peluang.
                </p>
              </div>
            </div>

            <div className="relative z-10 px-5 pb-7 pt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setBizAuthView('login')}
                className="gratoz-press w-full py-3.5 px-6 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-[15px] shadow-lg shadow-emerald-950/40 cursor-pointer transition"
              >
                Masuk Mitra
              </button>

              <button
                type="button"
                onClick={() => setBizAuthView('register')}
                className="gratoz-press w-full py-3.5 px-6 rounded-full bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-md border border-white/45 text-white text-sm font-medium cursor-pointer transition"
              >
                Belum bergabung?{' '}
                <span className="text-[#34D399] font-bold underline underline-offset-2">
                  Daftar Mitra
                </span>
              </button>

              <p className="text-center text-xs text-white/75 pt-0.5">
                Butuh bantuan?{' '}
                <button
                  type="button"
                  onClick={() => setShowBizHelpModal(true)}
                  className="font-semibold text-white underline underline-offset-2 hover:text-emerald-200 cursor-pointer"
                >
                  Hubungi kami
                </button>
              </p>
            </div>
            {helpModalEl}
          </div>
        );
      }

      return (
        <div className="flex-1 bg-[#F5F7F6] px-4 py-4 space-y-4">
          <button
            type="button"
            onClick={() => setBizAuthView('landing')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke GRATOZ Business
          </button>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <GratozLogo compact subtitle="GRATOZ Business" />
            <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => setBizAuthView('login')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  bizAuthView === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => setBizAuthView('register')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  bizAuthView === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Daftar Mitra
              </button>
            </div>

            {bizAuthView === 'login' ? loginFormEl : registerFormEl}
          </div>
          {helpModalEl}
        </div>
      );
    }

    // Desktop Web Layout: Clean 2-column Partner Portal Gate (Dark cafe brand showcase + Masuk/Daftar tabs)
    const desktopAuthMode = bizAuthView === 'register' ? 'register' : 'login';
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-6">
        <div className="max-w-5xl w-full bg-white rounded-[32px] border border-slate-200 shadow-xl overflow-hidden grid grid-cols-5">
          {/* Left Dark Bistro Brand Showcase */}
          <div className="col-span-2 relative text-white p-8 flex flex-col justify-between bg-slate-950 overflow-hidden min-h-[540px]">
            <img
              src="/images/kopi-susu.jpg"
              alt="Suasana gerai mitra GRATOZ Business"
              className="absolute inset-0 w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-slate-950/95" />

            <div className="relative z-10 space-y-5 pt-4">
              <div>
                <GratozLogo dark />
                <p className="text-sm font-semibold text-emerald-200 mt-1">Business (Mitra Usaha)</p>
              </div>
              <h1 className="text-2xl font-extrabold leading-snug">
                Bersama GRATOZ, lebih banyak pelanggan, lebih besar peluang.
              </h1>
              <p className="text-xs text-slate-200 leading-relaxed">
                Kelola penawaran gratis, atur kuota pelanggan baru vs lama, pantau transaksi tambahan sukarela, dan verifikasi voucher di setiap cabang.
              </p>
            </div>

            <div className="relative z-10 pt-6 border-t border-white/15 space-y-3">
              <ul className="space-y-1.5 text-xs text-emerald-100">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>Mendukung gerai FOOD & tempat hiburan FUN</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>Akun kasir terbatas per cabang usaha</span>
                </li>
              </ul>
              <p className="text-xs text-white/80 pt-1">
                Butuh bantuan?{' '}
                <button
                  type="button"
                  onClick={() => setShowBizHelpModal(true)}
                  className="font-bold underline text-white cursor-pointer"
                >
                  Hubungi kami
                </button>
              </p>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="col-span-3 p-8 lg:p-10 flex flex-col justify-center space-y-6">
            <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => setBizAuthView('login')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  desktopAuthMode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk Mitra / Kasir
              </button>
              <button
                type="button"
                onClick={() => setBizAuthView('register')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  desktopAuthMode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daftar Mitra Baru
              </button>
            </div>

            {desktopAuthMode === 'login' ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Masuk ke Portal Mitra</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Gunakan akun Pemilik Mitra atau Petugas Cabang yang terdaftar.
                  </p>
                </div>
                {loginFormEl}
              </div>
            ) : (
              <div className="space-y-3.5">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Daftarkan Usaha Anda</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Buat akun GRATOZ Business dan cabang pertama dalam satu langkah.
                  </p>
                </div>
                {registerFormEl}
              </div>
            )}
          </div>
        </div>
        {helpModalEl}
      </div>
    );
  }

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setVerifying(true);
    try {
      const res = await apiRequest<{
        voucher: PartnerClaim;
        qr_expired: boolean;
        can_redeem: boolean;
      }>('/business/verify/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setLookupResult(res);
    } catch (err) {
      setLookupResult(null);
      showToast(err instanceof Error ? err.message : 'Voucher tidak valid', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleRedeem = async () => {
    if (!lookupResult) return;
    setVerifying(true);
    try {
      const res = await apiRequest<{ message: string; voucher: PartnerClaim }>(
        '/business/verify/redeem',
        {
          method: 'POST',
          body: JSON.stringify({
            voucher_id: lookupResult.voucher.id,
            voluntary_upsell_amount: Number(upsellAmount || 0),
          }),
        }
      );
      showToast(res.message, 'success');
      setLookupResult({ voucher: res.voucher, qr_expired: false, can_redeem: false });
      setUpsellAmount('0');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verifikasi gagal', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleReservationDecision = async (voucherId: number, decision: 'approve' | 'reject' | 'no_show') => {
    try {
      const res = await apiRequest<{ message: string }>(`/business/reservations/${voucherId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Aksi gagal', 'error');
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/business/offers', {
        method: 'POST',
        body: JSON.stringify(newOffer),
      });
      showToast(res.message, 'success');
      setShowCreateOffer(false);
      setNewOffer((prev) => ({ ...prev, title: '', description: '' }));
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat penawaran', 'error');
    }
  };

  const handleOfferStatus = async (offerId: number, status: string) => {
    try {
      const res = await apiRequest<{ message: string }>(`/business/offers/${offerId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status', 'error');
    }
  };

  const targetCreatePartnerId =
    (typeof activePartnerScope === 'number' ? activePartnerScope : null) ||
    dashboard?.partners[0]?.id;

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCreatePartnerId) return;
    try {
      const res = await apiRequest<{ message: string }>('/business/branches', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: targetCreatePartnerId,
          name: branchName,
          address: branchAddress,
          city: branchCity,
        }),
      });
      showToast(res.message, 'success');
      setBranchName('');
      setBranchAddress('');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah cabang', 'error');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCreatePartnerId) return;
    try {
      const res = await apiRequest<{ message: string }>('/business/staff', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: targetCreatePartnerId,
          branch_id: staffBranchId ? Number(staffBranchId) : null,
          name: staffName,
          email: staffEmail,
          password: staffPassword,
          can_manage_offers: false,
        }),
      });
      showToast(res.message, 'success');
      setStaffName('');
      setStaffEmail('');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah petugas', 'error');
    }
  };

  const offerNeedle = offerSearch.trim().toLowerCase();
  const filteredOffers = offers.filter((o) => {
    if (offerFilter !== 'all' && o.status !== offerFilter) return false;
    if (!offerNeedle) return true;
    return (
      o.title.toLowerCase().includes(offerNeedle) ||
      o.benefit_label.toLowerCase().includes(offerNeedle) ||
      (o.subcategory || '').toLowerCase().includes(offerNeedle) ||
      (o.partner?.name || '').toLowerCase().includes(offerNeedle)
    );
  });

  const claimNeedle = claimSearch.trim().toLowerCase();
  const filteredClaims = claims.filter((c) => {
    if (!claimNeedle) return true;
    return (
      c.voucher_code.toLowerCase().includes(claimNeedle) ||
      c.offer_title.toLowerCase().includes(claimNeedle) ||
      c.member_name.toLowerCase().includes(claimNeedle) ||
      c.branch_name.toLowerCase().includes(claimNeedle) ||
      (c.reservation_slot || '').toLowerCase().includes(claimNeedle)
    );
  });

  const dashOfferNeedle = dashOfferSearch.trim().toLowerCase();
  const filteredDashOffers = (dashboard?.active_offers || []).filter((o) => {
    if (!dashOfferNeedle) return true;
    return (
      o.title.toLowerCase().includes(dashOfferNeedle) ||
      o.benefit_label.toLowerCase().includes(dashOfferNeedle) ||
      o.status.toLowerCase().includes(dashOfferNeedle)
    );
  });

  const dashClaimNeedle = dashClaimSearch.trim().toLowerCase();
  const filteredDashClaims = (dashboard?.recent_claims || []).filter((c) => {
    if (!dashClaimNeedle) return true;
    return (
      c.voucher_code.toLowerCase().includes(dashClaimNeedle) ||
      c.offer_title.toLowerCase().includes(dashClaimNeedle) ||
      c.member_name.toLowerCase().includes(dashClaimNeedle)
    );
  });

  const branchNeedle = branchSearch.trim().toLowerCase();
  const filteredBranches = branches.filter((b) => {
    if (!branchNeedle) return true;
    return (
      b.name.toLowerCase().includes(branchNeedle) ||
      b.branch_code.toLowerCase().includes(branchNeedle) ||
      b.address.toLowerCase().includes(branchNeedle) ||
      b.city.toLowerCase().includes(branchNeedle)
    );
  });

  const staffNeedle = staffSearch.trim().toLowerCase();
  const filteredStaff = staffList.filter((s) => {
    if (!staffNeedle) return true;
    return (
      (s.user?.name || '').toLowerCase().includes(staffNeedle) ||
      (s.user?.email || '').toLowerCase().includes(staffNeedle) ||
      s.role_label.toLowerCase().includes(staffNeedle) ||
      (s.branch?.name || '').toLowerCase().includes(staffNeedle)
    );
  });

  const dashPageSize = isMobileView ? 3 : 4;
  const offersPageSize = isMobileView ? 4 : 6;
  const claimsPageSize = isMobileView ? 4 : 6;
  const branchPageSize = isMobileView ? 4 : 5;
  const staffPageSize = isMobileView ? 4 : 5;

  const pagedDashOffers = filteredDashOffers.slice(
    (dashOfferPage - 1) * dashPageSize,
    dashOfferPage * dashPageSize
  );
  const pagedDashClaims = filteredDashClaims.slice(
    (dashClaimPage - 1) * dashPageSize,
    dashClaimPage * dashPageSize
  );
  const pagedOffers = filteredOffers.slice(
    (offersPage - 1) * offersPageSize,
    offersPage * offersPageSize
  );
  const pagedClaims = filteredClaims.slice(
    (claimsPage - 1) * claimsPageSize,
    claimsPage * claimsPageSize
  );
  const pagedBranches = filteredBranches.slice(
    (branchesPage - 1) * branchPageSize,
    branchesPage * branchPageSize
  );
  const pagedStaff = filteredStaff.slice(
    (staffPage - 1) * staffPageSize,
    staffPage * staffPageSize
  );

  const canManageOffers = dashboard?.permissions.can_manage_offers ?? true;
  const isAllPartnersScope = activePartnerScope === 'all';
  const activePartner = isAllPartnersScope
    ? null
    : (typeof activePartnerScope === 'number'
        ? dashboard?.partners.find((p) => p.id === activePartnerScope)
        : dashboard?.partners[0]) ?? dashboard?.partners[0] ?? null;
  const photoUploadPartner = activePartner || dashboard?.partners[0] || null;
  const activePartnerBranches = activePartner?.branches || [];
  const selectedBranch =
    activeBranchId !== 'all'
      ? activePartnerBranches.find((b) => b.id === activeBranchId) ||
        branches.find((b) => b.id === activeBranchId) ||
        null
      : null;

  const handlePartnerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !photoUploadPartner) return;
    setUploadingPartnerPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('partner_id', String(photoUploadPartner.id));
      formData.append('sync_user_avatar', '1');
      const res = await apiRequest<{ message: string }>('/business/partner/photo', {
        method: 'POST',
        body: formData,
      });
      await Promise.all([loadAll(), refreshUser()]);
      showToast(res.message || 'Foto profil mitra berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil mitra', 'error');
    } finally {
      setUploadingPartnerPhoto(false);
      e.target.value = '';
    }
  };

  const portalNavOptions = [
    { id: 'dashboard' as BizTab, label: 'Dashboard Mitra', icon: LayoutDashboard, badge: 'Ringkasan' },
    { id: 'verify' as BizTab, label: 'Verifikasi QR / Kasir', icon: QrCode, badge: 'Kasir' },
    { id: 'offers' as BizTab, label: 'Kelola Penawaran', icon: ClipboardList, badge: `${offers.length}` },
    { id: 'claims' as BizTab, label: 'Transaksi & Klaim', icon: TrendingUp, badge: `${claims.length}` },
    { id: 'branches' as BizTab, label: 'Cabang & Petugas', icon: Building2, badge: `${branches.length}` },
    { id: 'help' as BizTab, label: 'Pusat Bantuan', icon: HelpCircle },
  ];

  const getClaimStatusBadge = (status: string) => {
    const map: Record<string, { label: string; cls: string }> = {
      pending: { label: 'Menunggu', cls: 'bg-amber-100 text-amber-800' },
      active: { label: 'Aktif', cls: 'bg-blue-100 text-blue-700' },
      used: { label: 'Berhasil', cls: 'bg-emerald-100 text-[#0B7A4B]' },
      cancelled: { label: 'Batal', cls: 'bg-slate-200 text-slate-700' },
      no_show: { label: 'No-Show', cls: 'bg-rose-100 text-rose-700' },
    };
    return map[status] || { label: status, cls: 'bg-slate-100 text-slate-700' };
  };

  return (
    <div className={`max-w-7xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      {/* Top Partner Profile Header matching Clean Mockup + Uploadable Profile Photo */}
      <div
        className={`bg-white border border-slate-200/90 shadow-xs space-y-4 ${
          isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-5'
        }`}
      >
        <div
          className={`flex ${
            isMobileView ? 'flex-col gap-3.5' : 'flex-row items-center justify-between gap-4'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <input
                ref={partnerPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePartnerPhotoUpload}
                className="hidden"
              />
              <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-emerald-50 ring-4 ring-emerald-50/90 border border-slate-200 overflow-hidden shadow-xs">
                <img
                  src={
                    activePartner?.logo_url ||
                    activePartner?.cover_url ||
                    user.avatar_url ||
                    '/images/ayam-geprek.jpg'
                  }
                  alt={activePartner?.name || 'GRATOZ Business'}
                  className="w-full h-full object-cover"
                />
              </div>
              {canManageOffers && (
                <button
                  type="button"
                  onClick={() => partnerPhotoInputRef.current?.click()}
                  disabled={uploadingPartnerPhoto}
                  title="Upload Foto Profil Mitra"
                  aria-label="Upload Foto Profil Mitra"
                  className="gratoz-press absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer"
                >
                  <Camera className={`w-3.5 h-3.5 ${uploadingPartnerPhoto ? 'animate-pulse' : ''}`} />
                </button>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                  {selectedBranch
                    ? selectedBranch.name
                    : isAllPartnersScope
                    ? 'Semua Gerai Mitra'
                    : activePartner?.name || 'GRATOZ Business'}
                </h1>
                <BadgeCheck className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                {dashboard?.permissions.is_staff && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0">
                    Kasir Cabang
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-600">
                  {isAllPartnersScope
                    ? `${dashboard?.partners.length || 0} gerai terhubung`
                    : activePartner?.business_type || 'Mitra GRATOZ'}
                </span>
                <span>•</span>
                <span>
                  {user.staff_assignment?.branch
                    ? `${user.staff_assignment.branch.name} (${user.staff_assignment.branch.branch_code})`
                    : selectedBranch
                    ? `${selectedBranch.city} (${selectedBranch.branch_code})`
                    : `${branches.length} cabang aktif`}
                </span>
              </div>

              {canManageOffers && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => partnerPhotoInputRef.current?.click()}
                    disabled={uploadingPartnerPhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] text-[11px] font-bold cursor-pointer transition"
                  >
                    <Camera className="w-3 h-3" />
                    {uploadingPartnerPhoto ? 'Mengunggah...' : 'Upload Foto Profil'}
                  </button>
                  {dashboard && dashboard.partners.length > 1 && (
                    <CustomSelect
                      value={isAllPartnersScope ? 'all' : String(activePartner?.id || '')}
                      onChange={(val) => {
                        setActivePartnerScope(val === 'all' ? 'all' : Number(val));
                        setActiveBranchId('all');
                      }}
                      ariaLabel="Pilih gerai mitra"
                      size="sm"
                      className="w-44"
                      options={[
                        { value: 'all', label: 'Semua Gerai', badge: `${dashboard.partners.length}` },
                        ...dashboard.partners.map((p) => ({
                          value: String(p.id),
                          label: p.name,
                          badge: p.business_type,
                        })),
                      ]}
                    />
                  )}
                  {!isAllPartnersScope && activePartnerBranches.length > 1 && (
                    <CustomSelect
                      value={activeBranchId === 'all' ? 'all' : String(activeBranchId)}
                      onChange={(val) => setActiveBranchId(val === 'all' ? 'all' : Number(val))}
                      ariaLabel="Pilih cabang mitra"
                      size="sm"
                      className="w-44"
                      options={[
                        { value: 'all', label: 'Semua Cabang', badge: `${activePartnerBranches.length}` },
                        ...activePartnerBranches.map((b) => ({
                          value: String(b.id),
                          label: b.name,
                          badge: b.city,
                        })),
                      ]}
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <div className={isMobileView ? 'grid grid-cols-2 gap-2.5 w-full' : 'flex items-center gap-2.5 shrink-0'}>
            <button
              type="button"
              onClick={() => setTab('verify')}
              className={`${
                !canManageOffers && isMobileView ? 'col-span-2' : ''
              } gratoz-press px-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>Verifikasi QR</span>
            </button>
            {canManageOffers && (
              <button
                type="button"
                onClick={() => setShowCreateOffer(true)}
                className="gratoz-press px-4 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Buat Penawaran</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation: Sleek Dropdown on Mobile, Clean Tabs on Desktop */}
      {isMobileView ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs space-y-1">
          <p className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Menu Portal Mitra
          </p>
          <CustomSelect
            value={tab}
            onChange={(val) => setTab(val as BizTab)}
            ariaLabel="Pilih Menu Portal Mitra"
            icon={<LayoutDashboard className="w-4 h-4" />}
            options={portalNavOptions.map((item) => ({
              value: item.id,
              label: item.label,
              badge: item.badge,
            }))}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {portalNavOptions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition ${
                  tab === item.id
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && dashboard && (
        <div key="biz-tab-dashboard" className="gratoz-page-enter space-y-4">
          <div className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">Ringkasan</h2>
            {isMobileView ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Total Klaim</p>
                    <p className="text-[26px] leading-tight font-extrabold text-[#0B7A4B] mt-1">
                      {dashboard.kpi.total_claims}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      <span className="font-semibold text-[#0B7A4B]">{dashboard.kpi.active_vouchers_count} aktif</span> • {dashboard.kpi.pending_reservations_count} menunggu
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Pelanggan Baru</p>
                    <p className="text-[26px] leading-tight font-extrabold text-[#0B7A4B] mt-1">
                      {dashboard.kpi.new_customer_redeemed}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      <span className="font-semibold text-[#0B7A4B]">{dashboard.kpi.redeemed_count} ditebus</span> ({dashboard.kpi.redemption_rate}%)
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-500">Penjualan Tambahan Sukarela</p>
                    <p className="text-2xl leading-tight font-extrabold text-[#0B7A4B] mt-1 truncate">
                      {formatRupiah(dashboard.kpi.voluntary_upsell_total)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Transaksi opsional di lokasi • Pelanggan lama: {dashboard.kpi.returning_customer_redeemed}
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Total Klaim Voucher</p>
                  <p className="text-3xl font-extrabold text-[#0B7A4B] mt-1">{dashboard.kpi.total_claims}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    <span className="text-[#0B7A4B] font-semibold">{dashboard.kpi.active_vouchers_count} aktif</span> • {dashboard.kpi.pending_reservations_count} menunggu
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Penukaran</p>
                  <p className="text-3xl font-extrabold text-[#0B7A4B] mt-1">
                    {dashboard.kpi.redeemed_count}{' '}
                    <span className="text-sm font-bold text-slate-500">({dashboard.kpi.redemption_rate}%)</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    No-show: {dashboard.kpi.no_show_count}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Pelanggan Baru / Lama</p>
                  <p className="text-3xl font-extrabold text-[#0B7A4B] mt-1">
                    {dashboard.kpi.new_customer_redeemed} <span className="text-base text-slate-400">/</span>{' '}
                    {dashboard.kpi.returning_customer_redeemed}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Akuisisi baru vs kembali
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Penjualan Tambahan</p>
                  <p className="text-2xl font-extrabold text-[#0B7A4B] mt-1 truncate">
                    {formatRupiah(dashboard.kpi.voluntary_upsell_total)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Transaksi opsional di lokasi
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className={`grid ${isMobileView ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
            <div
              ref={dashOffersRef}
              className={`scroll-mt-16 lg:scroll-mt-20 bg-white border border-slate-200 space-y-3.5 ${
                isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-4'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-slate-900 text-base">
                  Penawaran Aktif ({filteredDashOffers.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('offers')}
                  className="text-xs font-bold text-[#0B7A4B] hover:underline cursor-pointer shrink-0"
                >
                  Lihat Semua →
                </button>
              </div>

              <PortalSearchBar
                value={dashOfferSearch}
                onChange={setDashOfferSearch}
                onSubmit={() => setDashOfferPage(1)}
                placeholder="Cari penawaran..."
              />

              {filteredDashOffers.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-400">
                  Tidak ada penawaran yang cocok.
                </p>
              ) : (
                <div key={`dash-of-p${dashOfferPage}`} className="gratoz-page-enter space-y-2.5">
                  {pagedDashOffers.map((offer) => (
                    <div key={offer.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                      <img
                        src={offer.image_url || '/images/ayam-geprek.jpg'}
                        alt={offer.title}
                        className="w-14 h-14 rounded-xl object-cover shrink-0 bg-white border border-slate-200/70"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-extrabold text-slate-900 text-sm leading-snug truncate">
                            {offer.title}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <CategoryLogoBadge slug={offer.category?.slug} />
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                                offer.status === 'active'
                                  ? 'bg-emerald-100 text-[#0B7A4B]'
                                  : offer.status === 'review'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {offer.status}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-[#0B7A4B] mt-0.5">{offer.benefit_label}</p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>
                            {offer.quota_remaining} kuota • {formatDateId(offer.ends_at)}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <PortalPagination
                page={dashOfferPage}
                pageSize={dashPageSize}
                totalItems={filteredDashOffers.length}
                compact={isMobileView}
                onPageChange={(next) => {
                  setDashOfferPage(next);
                  dashOffersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
            </div>

            <div
              ref={dashClaimsRef}
              className={`scroll-mt-16 lg:scroll-mt-20 bg-white border border-slate-200 space-y-3.5 ${
                isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-4'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-slate-900 text-base">
                  Klaim & Reservasi Terbaru ({filteredDashClaims.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="text-xs font-bold text-[#0B7A4B] hover:underline cursor-pointer shrink-0"
                >
                  Kelola Klaim →
                </button>
              </div>

              <PortalSearchBar
                value={dashClaimSearch}
                onChange={setDashClaimSearch}
                onSubmit={() => setDashClaimPage(1)}
                placeholder="Cari kode / member / penawaran..."
              />

              {filteredDashClaims.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-400">
                  Tidak ada data klaim yang cocok.
                </p>
              ) : (
                <div key={`dash-cl-p${dashClaimPage}`} className="gratoz-page-enter space-y-2.5">
                  {pagedDashClaims.map((c) => {
                    const badge = getClaimStatusBadge(c.status);
                    return (
                      <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                        <CategoryIcon slug={c.category_slug || 'food'} variant="circle" size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-slate-900 text-sm truncate">{c.offer_title}</p>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <CategoryLogoBadge slug={c.category_slug} />
                            <span className="font-mono text-[11px] font-bold text-slate-700">{c.voucher_code}</span>
                            <span className="text-[11px] text-slate-500 truncate">• {c.member_name}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <PortalPagination
                page={dashClaimPage}
                pageSize={dashPageSize}
                totalItems={filteredDashClaims.length}
                compact={isMobileView}
                onPageChange={(next) => {
                  setDashClaimPage(next);
                  dashClaimsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VERIFIKASI QR / KODE (KASIR) */}
      {tab === 'verify' && (
        <div key="biz-tab-verify" className={`gratoz-page-enter grid ${isMobileView ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
          <div className={`bg-white border border-slate-200 space-y-4 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-5'}`}>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Verifikasi Voucher / QR Member</h2>
              <p className="text-xs text-slate-500 mt-1">
                Masukkan kode voucher atau hasil pindai QR dinamis milik member. Sistem memvalidasi cabang, masa berlaku, dan status sekali pakai.
              </p>
            </div>

            <form onSubmit={handleLookup} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="Kode voucher / token QR..."
                  className="min-w-0 flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm font-bold focus:outline-none focus:border-[#0B7A4B]"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  {verifying ? 'Cek...' : 'Cek Kode'}
                </button>
              </div>
            </form>

            {lookupResult && (
              <div className="gratoz-pop p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon slug={lookupResult.voucher.category_slug || 'food'} variant="circle" size={44} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <CategoryLogoBadge slug={lookupResult.voucher.category_slug} />
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          lookupResult.voucher.status === 'active'
                            ? 'bg-emerald-100 text-[#0B7A4B]'
                            : 'bg-slate-200 text-slate-700'
                        }`}>
                          Status: {lookupResult.voucher.status}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-slate-900 text-base mt-1 leading-snug">
                        {lookupResult.voucher.offer_title}
                      </h3>
                      <p className="text-xs font-bold text-[#0B7A4B]">{lookupResult.voucher.benefit_label}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                    {lookupResult.voucher.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-slate-200/70">
                  <div>
                    <p className="text-slate-400">Nama Member (Minimal)</p>
                    <p className="font-bold text-slate-900">{lookupResult.voucher.member_name}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Cabang Valid</p>
                    <p className="font-bold text-slate-900">{lookupResult.voucher.branch_name}</p>
                  </div>
                </div>

                {lookupResult.qr_expired && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Token QR dinamis kedaluwarsa. Minta member menekan "Perbarui QR Dinamis".
                  </div>
                )}

                {lookupResult.can_redeem && (
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Transaksi Tambahan Sukarela di Kasir (Rp — Opsional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={upsellAmount}
                        onChange={(e) => setUpsellAmount(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        Biarkan 0 jika pengunjung hanya mengambil manfaat gratis tanpa pembelian tambahan.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={handleRedeem}
                      className="w-full py-3.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Verifikasi & Serahkan Manfaat
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={`bg-white border border-slate-200 space-y-4 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'}`}>
            <h2 className="font-extrabold text-slate-900 text-base">Panduan Verifikasi Kasir</h2>
            <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                <span>Dilarang mewajibkan member membeli menu/item lain untuk menerima penawaran berlabel <strong>GRATIS</strong>.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                <span>QR statis hasil screenshot tidak berlaku jika token dinamis melewati batas 5 menit.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                <span>Petugas cabang hanya melihat nama tampilan dan segmen pelanggan untuk melindungi privasi member.</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 3: KELOLA PENAWARAN */}
      {tab === 'offers' && (
        <div key="biz-tab-offers" ref={offersSectionRef} className="gratoz-page-enter space-y-3.5 scroll-mt-16 lg:scroll-mt-20">
          <div className="flex flex-col gap-3">
            {isMobileView ? (
              <div className="w-full flex items-center justify-between gap-3">
                <p className="text-xs font-extrabold text-slate-700">
                  Daftar Penawaran ({filteredOffers.length})
                </p>
                <CustomSelect
                  value={offerFilter}
                  onChange={setOfferFilter}
                  ariaLabel="Filter status penawaran"
                  align="right"
                  size="sm"
                  className="w-44 shrink-0"
                  icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                  options={[
                    { value: 'all', label: 'Semua Status' },
                    { value: 'active', label: 'Aktif' },
                    { value: 'review', label: 'Menunggu Review' },
                    { value: 'paused', label: 'Dijeda' },
                  ]}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'active', label: 'Aktif' },
                    { id: 'review', label: 'Review' },
                    { id: 'paused', label: 'Dijeda' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOfferFilter(t.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        offerFilter === t.id ? 'bg-[#0B7A4B] text-white' : 'text-slate-600'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="w-80">
                  <PortalSearchBar
                    value={offerSearch}
                    onChange={setOfferSearch}
                    onSubmit={() => setOffersPage(1)}
                    placeholder="Cari nama penawaran, mitra, atau menu..."
                  />
                </div>
              </div>
            )}

            {isMobileView && (
              <PortalSearchBar
                value={offerSearch}
                onChange={setOfferSearch}
                onSubmit={() => setOffersPage(1)}
                placeholder="Cari nama penawaran, mitra, atau manfaat..."
              />
            )}

            {!canManageOffers && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Mode Petugas Cabang: pembuatan penawaran hanya untuk Pemilik Mitra
              </span>
            )}
          </div>

          {filteredOffers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-1.5">
              <p className="font-bold text-sm text-slate-800">Penawaran tidak ditemukan</p>
              <p className="text-xs text-slate-500">Ubah kata kunci pencarian atau filter status.</p>
            </div>
          ) : (
            <div key={`offers-p${offersPage}`} className={`gratoz-page-enter grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {pagedOffers.map((offer) => (
                <div key={offer.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={offer.image_url || '/images/ayam-geprek.jpg'}
                      alt={offer.title}
                      className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200/70"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CategoryLogoBadge slug={offer.category?.slug} />
                          <span className="text-[11px] font-semibold text-slate-500 truncate">{offer.partner?.name}</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase shrink-0">
                          {offer.status}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-slate-900 text-base mt-1 leading-snug">{offer.title}</h3>
                      <p className="text-xs font-semibold text-[#0B7A4B]">{offer.benefit_label}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl">
                    <div>
                      <span className="text-slate-400 block">Sisa Kuota</span>
                      <span className="font-bold text-slate-800">{offer.quota_remaining}/{offer.quota_total}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Baru / Lama</span>
                      <span className="font-bold text-slate-800">{offer.claimed_new_count} / {offer.claimed_returning_count}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Berlaku s.d</span>
                      <span className="font-bold text-slate-800">{formatDateId(offer.ends_at)}</span>
                    </div>
                  </div>

                  {offer.review_note && (
                    <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-xl">
                      Catatan Admin: {offer.review_note}
                    </p>
                  )}

                  {canManageOffers && (
                    <div className="flex gap-2 pt-1">
                      {offer.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleOfferStatus(offer.id, 'paused')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          Jeda
                        </button>
                      )}
                      {offer.status === 'paused' && (
                        <button
                          type="button"
                          onClick={() => handleOfferStatus(offer.id, 'active')}
                          className="px-3 py-1.5 rounded-lg bg-[#0B7A4B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Aktifkan
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <PortalPagination
            page={offersPage}
            pageSize={offersPageSize}
            totalItems={filteredOffers.length}
            compact={isMobileView}
            onPageChange={(next) => {
              setOffersPage(next);
              offersSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </div>
      )}

      {/* TAB 4: TRANSAKSI & KLAIM */}
      {tab === 'claims' && (
        <div key="biz-tab-claims" ref={claimsSectionRef} className="gratoz-page-enter space-y-3.5 scroll-mt-16 lg:scroll-mt-20">
          <div className="flex flex-col gap-3">
            {isMobileView ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-extrabold text-slate-700">
                  Daftar Klaim & Reservasi ({filteredClaims.length})
                </p>
                <CustomSelect
                  value={claimFilter}
                  onChange={setClaimFilter}
                  ariaLabel="Filter status klaim"
                  align="right"
                  size="sm"
                  className="w-40 shrink-0"
                  icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                  options={[
                    { value: 'all', label: 'Semua Status' },
                    { value: 'pending', label: 'Menunggu' },
                    { value: 'active', label: 'Aktif' },
                    { value: 'used', label: 'Berhasil' },
                    { value: 'cancelled', label: 'Batal' },
                    { value: 'no_show', label: 'No-Show' },
                  ]}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'pending', label: 'Menunggu' },
                    { id: 'active', label: 'Aktif' },
                    { id: 'used', label: 'Berhasil' },
                    { id: 'cancelled', label: 'Batal' },
                    { id: 'no_show', label: 'No-Show' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setClaimFilter(s.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                        claimFilter === s.id
                          ? 'bg-[#0B7A4B] text-white'
                          : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="w-80">
                  <PortalSearchBar
                    value={claimSearch}
                    onChange={setClaimSearch}
                    onSubmit={() => setClaimsPage(1)}
                    placeholder="Cari kode, member, atau cabang..."
                  />
                </div>
              </div>
            )}

            {isMobileView && (
              <PortalSearchBar
                value={claimSearch}
                onChange={setClaimSearch}
                onSubmit={() => setClaimsPage(1)}
                placeholder="Cari kode voucher, member, penawaran..."
              />
            )}
          </div>

          {filteredClaims.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-1.5">
              <p className="font-bold text-sm text-slate-800">Data klaim tidak ditemukan</p>
              <p className="text-xs text-slate-500">Coba ubah kata kunci pencarian atau filter status.</p>
            </div>
          ) : isMobileView ? (
            <div key={`m-claims-p${claimsPage}`} className="gratoz-page-enter space-y-3">
              {pagedClaims.map((c) => {
                const badge = getClaimStatusBadge(c.status);
                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono text-xs font-extrabold text-slate-900 tracking-wide shrink-0">
                          {c.voucher_code}
                        </span>
                        <CategoryLogoBadge slug={c.category_slug} />
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <CategoryIcon slug={c.category_slug || 'food'} variant="circle" size={44} />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-extrabold text-slate-900 text-sm leading-snug">
                          {c.offer_title}
                        </h3>
                        <p className="text-xs font-bold text-[#0B7A4B] mt-0.5">{c.benefit_label}</p>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 grid grid-cols-2 gap-3 text-[11px]">
                      <div className="min-w-0">
                        <p className="text-slate-400 font-medium">Member & Segmen</p>
                        <p className="font-bold text-slate-900 truncate mt-0.5">{c.member_name}</p>
                        <p className="text-[10px] font-semibold text-slate-500">
                          {c.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-slate-400 font-medium">Cabang & Jadwal</p>
                        <p className="font-bold text-slate-900 leading-snug mt-0.5">{c.branch_name}</p>
                        {c.reservation_slot && (
                          <p className="text-[10px] font-bold text-violet-700 mt-0.5">
                            {formatDateId(c.reservation_date)} • {c.reservation_slot}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <div className="text-xs">
                        <span className="text-slate-400 text-[11px]">Tambahan: </span>
                        <span className="font-extrabold text-slate-800">
                          {formatRupiah(c.voluntary_upsell_amount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {c.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReservationDecision(c.id, 'approve')}
                              className="px-3 py-1.5 rounded-lg bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReservationDecision(c.id, 'reject')}
                              className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                        {c.status === 'active' && c.reservation_slot && (
                          <button
                            type="button"
                            onClick={() => handleReservationDecision(c.id, 'no_show')}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer"
                          >
                            No-Show
                          </button>
                        )}
                        {c.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyCode(c.voucher_code);
                              setTab('verify');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                          >
                            Verifikasi
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div key={`d-claims-p${claimsPage}`} className="gratoz-page-enter bg-white rounded-3xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase whitespace-nowrap">
                    <tr>
                      <th className="px-4 py-3.5">Kode</th>
                      <th className="px-4 py-3.5">Penawaran</th>
                      <th className="px-4 py-3.5">Member / Segmen</th>
                      <th className="px-4 py-3.5">Cabang / Jadwal</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Tambahan</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedClaims.map((c) => {
                      const badge = getClaimStatusBadge(c.status);
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70 align-middle">
                          <td className="px-4 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {c.voucher_code}
                          </td>
                          <td className="px-4 py-3.5 min-w-[220px]">
                            <div className="flex items-center gap-2.5">
                              <CategoryIcon slug={c.category_slug || 'food'} variant="circle" size={34} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <CategoryLogoBadge slug={c.category_slug} />
                                </div>
                                <p className="font-bold text-slate-900 leading-snug">{c.offer_title}</p>
                                <p className="text-[11px] font-semibold text-[#0B7A4B] mt-0.5">{c.benefit_label}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 min-w-[140px]">
                            <p className="font-semibold text-slate-800">{c.member_name}</p>
                            <span className="text-[10px] font-bold text-slate-500">
                              {c.customer_segment === 'new_customer' ? 'Pelanggan Baru' : 'Pelanggan Lama'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 min-w-[180px] text-slate-600">
                            <p className="font-medium text-slate-800">{c.branch_name}</p>
                            {c.reservation_slot && (
                              <p className="text-[11px] font-semibold text-violet-700 mt-0.5 whitespace-nowrap">
                                {formatDateId(c.reservation_date)} • {c.reservation_slot}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-full font-extrabold uppercase text-[10px] ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-700 whitespace-nowrap">
                            {formatRupiah(c.voluntary_upsell_amount)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {c.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleReservationDecision(c.id, 'approve')}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0B7A4B] text-white font-bold cursor-pointer"
                                  >
                                    Setujui
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReservationDecision(c.id, 'reject')}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold cursor-pointer"
                                  >
                                    Tolak
                                  </button>
                                </>
                              )}
                              {c.status === 'active' && c.reservation_slot && (
                                <button
                                  type="button"
                                  onClick={() => handleReservationDecision(c.id, 'no_show')}
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-bold cursor-pointer"
                                >
                                  No-Show
                                </button>
                              )}
                              {c.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifyCode(c.voucher_code);
                                    setTab('verify');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                                >
                                  Verifikasi
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <PortalPagination
            page={claimsPage}
            pageSize={claimsPageSize}
            totalItems={filteredClaims.length}
            compact={isMobileView}
            onPageChange={(next) => {
              setClaimsPage(next);
              claimsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </div>
      )}

      {/* TAB 5: CABANG & PETUGAS */}
      {tab === 'branches' && (
        <div key="biz-tab-branches" className={`gratoz-page-enter grid ${isMobileView ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
          <div
            ref={branchesSectionRef}
            className={`scroll-mt-16 lg:scroll-mt-20 bg-white border border-slate-200 space-y-4 ${
              isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'
            }`}
          >
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0B7A4B]" />
              Cabang Mitra ({filteredBranches.length})
            </h2>

            <PortalSearchBar
              value={branchSearch}
              onChange={setBranchSearch}
              onSubmit={() => setBranchesPage(1)}
              placeholder="Cari nama cabang, kode, atau kota..."
            />

            {filteredBranches.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                Cabang tidak ditemukan.
              </p>
            ) : (
              <div key={`branches-p${branchesPage}`} className="gratoz-page-enter space-y-2.5">
                {pagedBranches.map((b) => (
                  <div key={b.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex justify-between gap-2 font-bold text-slate-900">
                      <span className="truncate">{b.name}</span>
                      <span className="font-mono text-[#0B7A4B] shrink-0">{b.branch_code}</span>
                    </div>
                    <p className="text-slate-500 mt-0.5">{b.address} • {b.city}</p>
                  </div>
                ))}
              </div>
            )}

            <PortalPagination
              page={branchesPage}
              pageSize={branchPageSize}
              totalItems={filteredBranches.length}
              compact={isMobileView}
              onPageChange={(next) => {
                setBranchesPage(next);
                branchesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />

            {!dashboard?.permissions.is_staff && (
              <form onSubmit={handleCreateBranch} className="pt-3 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold text-slate-800">Tambah Cabang Baru</p>
                <input
                  type="text"
                  required
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Nama Cabang"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  required
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  placeholder="Alamat Lengkap"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  required
                  value={branchCity}
                  onChange={(e) => setBranchCity(e.target.value)}
                  placeholder="Kota Cabang (mis. Bekasi, Bandung)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer">
                  Simpan Cabang
                </button>
              </form>
            )}
          </div>

          <div
            ref={staffSectionRef}
            className={`scroll-mt-16 lg:scroll-mt-20 bg-white border border-slate-200 space-y-4 ${
              isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'
            }`}
          >
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0B7A4B]" />
              Petugas / Kasir Cabang ({filteredStaff.length})
            </h2>

            <PortalSearchBar
              value={staffSearch}
              onChange={setStaffSearch}
              onSubmit={() => setStaffPage(1)}
              placeholder="Cari nama petugas, email, atau cabang..."
            />

            {filteredStaff.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                Petugas cabang tidak ditemukan.
              </p>
            ) : (
              <div key={`staff-p${staffPage}`} className="gratoz-page-enter space-y-2.5">
                {pagedStaff.map((s) => (
                  <div key={s.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex justify-between gap-2 font-bold text-slate-900">
                      <span className="truncate">{s.user?.name}</span>
                      <span className="text-[#0B7A4B] shrink-0">{s.role_label}</span>
                    </div>
                    <p className="text-slate-500 mt-0.5">
                      {s.user?.email} • Cabang: {s.branch?.name || 'Semua Cabang'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <PortalPagination
              page={staffPage}
              pageSize={staffPageSize}
              totalItems={filteredStaff.length}
              compact={isMobileView}
              onPageChange={(next) => {
                setStaffPage(next);
                staffSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />

            {!dashboard?.permissions.is_staff && (
              <form onSubmit={handleCreateStaff} className="pt-3 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold text-slate-800">Tambah Akun Kasir Terbatas</p>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Nama Petugas"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="Email Login Petugas"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <CustomSelect
                  value={staffBranchId}
                  onChange={setStaffBranchId}
                  ariaLabel="Cabang Tugas Petugas"
                  size="sm"
                  options={[
                    { value: '', label: 'Semua Cabang' },
                    ...branches.map((b) => ({
                      value: String(b.id),
                      label: b.name,
                      badge: b.branch_code,
                    })),
                  ]}
                />
                <input
                  type="password"
                  required
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder="Kata Sandi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                  Buat Akun Petugas
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: PUSAT BANTUAN MITRA */}
      {tab === 'help' && (
        <div key="biz-tab-help" className="gratoz-page-enter bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-extrabold text-slate-900">Pusat Bantuan GRATOZ Business</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 space-y-1.5">
              <p className="font-extrabold text-slate-900">Prinsip Manfaat Gratis</p>
              <p className="text-slate-600 leading-relaxed">
                Penawaran berlabel GRATIS tidak boleh mewajibkan member membeli menu lain. Jika berupa syarat beli, gunakan tipe BONUS atau DISKON.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 space-y-1.5">
              <p className="font-extrabold text-slate-900">Kuota Baru vs Lama</p>
              <p className="text-slate-600 leading-relaxed">
                Anda dapat membagi kuota (misal 70% pelanggan baru dan 30% pelanggan lama) agar akuisisi berjalan sekaligus menjaga loyalitas.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#0B7A4B] text-white space-y-2">
              <p className="font-extrabold text-sm">Butuh Bantuan Tim Partnership?</p>
              <p className="text-emerald-100 leading-relaxed">
                Hubungi tim GRATOZ melalui tiket di menu Akun atau ajukan penawaran ke antrean Review Admin.
              </p>
              <Link to="/account" className="inline-block px-3.5 py-2 rounded-xl bg-white text-[#0B7A4B] font-bold">
                Buka Tiket Bantuan
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUAT PENAWARAN */}
      {showCreateOffer && (
        <div
          onClick={() => setShowCreateOffer(false)}
          className="gratoz-backdrop fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateOffer}
            className="gratoz-pop bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Buat Penawaran Baru</h2>
              <button
                type="button"
                onClick={() => setShowCreateOffer(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mitra Usaha</label>
                <CustomSelect
                  value={String(newOffer.partner_id)}
                  onChange={(val) => setNewOffer({ ...newOffer, partner_id: Number(val) })}
                  ariaLabel="Mitra Usaha"
                  size="sm"
                  options={(dashboard?.partners || []).map((p) => ({
                    value: String(p.id),
                    label: p.name,
                  }))}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kategori Aktif</label>
                <CustomSelect
                  value={newOffer.category_slug}
                  onChange={(val) => {
                    const slug = val as 'food' | 'fun';
                    setNewOffer({
                      ...newOffer,
                      category_slug: slug,
                      subcategory: slug === 'fun' ? 'Karaoke' : 'Restoran',
                      benefit_type: slug === 'fun' ? 'free_service' : 'free_product',
                      reservation_mode: slug === 'fun' ? 'auto' : 'none',
                    });
                  }}
                  ariaLabel="Kategori Aktif"
                  size="sm"
                  options={[
                    { value: 'food', label: 'FOOD (Makanan & Minuman)' },
                    { value: 'fun', label: 'FUN (Hiburan & Rekreasi)' },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Judul Penawaran</label>
                <input
                  type="text"
                  required
                  value={newOffer.title}
                  onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })}
                  placeholder="Contoh: Es Kopi Susu Gratis Sore"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subkategori</label>
                <input
                  type="text"
                  required
                  value={newOffer.subcategory}
                  onChange={(e) => setNewOffer({ ...newOffer, subcategory: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jenis Manfaat</label>
                <CustomSelect
                  value={newOffer.benefit_type}
                  onChange={(val) => {
                    const bt = val as 'free_product' | 'free_service' | 'bonus' | 'discount';
                    const isFree = bt === 'free_product' || bt === 'free_service';
                    setNewOffer({
                      ...newOffer,
                      benefit_type: bt,
                      requires_purchase: isFree ? false : newOffer.requires_purchase,
                    });
                  }}
                  ariaLabel="Jenis Manfaat"
                  size="sm"
                  options={[
                    { value: 'free_product', label: 'Produk Gratis (FOOD)' },
                    { value: 'free_service', label: 'Layanan/Fasilitas Gratis (FUN)' },
                    { value: 'bonus', label: 'Bonus (Beli 1 Dapat Bonus)' },
                    { value: 'discount', label: 'Diskon Berbayar' },
                  ]}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Label Manfaat</label>
                <input
                  type="text"
                  required
                  value={newOffer.benefit_label}
                  onChange={(e) => setNewOffer({ ...newOffer, benefit_label: e.target.value })}
                  placeholder="Contoh: Gratis 1 porsi / 1 jam gratis"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Blueprint Compliance Check */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={newOffer.requires_purchase}
                disabled={newOffer.benefit_type === 'free_product' || newOffer.benefit_type === 'free_service'}
                onChange={(e) => setNewOffer({ ...newOffer, requires_purchase: e.target.checked })}
                className="mt-0.5"
              />
              <span>
                <strong>Wajibkan pembelian menu/item lain</strong> (otomatis nonaktif untuk manfaat berlabel GRATIS sesuai Blueprint GRATOZ Pasal 2).
              </span>
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Deskripsi Manfaat</label>
              <textarea
                required
                rows={2}
                value={newOffer.description}
                onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Total Kuota</label>
                <input
                  type="number"
                  min={1}
                  value={newOffer.quota_total}
                  onChange={(e) => setNewOffer({ ...newOffer, quota_total: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kuota Baru</label>
                <input
                  type="number"
                  min={0}
                  value={newOffer.quota_new_customer}
                  onChange={(e) => setNewOffer({ ...newOffer, quota_new_customer: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kuota Lama</label>
                <input
                  type="number"
                  min={0}
                  value={newOffer.quota_returning_customer}
                  onChange={(e) => setNewOffer({ ...newOffer, quota_returning_customer: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div className={`grid ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'} gap-3 text-xs`}>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mode Reservasi</label>
                <CustomSelect
                  value={newOffer.reservation_mode}
                  onChange={(val) => setNewOffer({ ...newOffer, reservation_mode: val as 'none' | 'auto' | 'approval' })}
                  ariaLabel="Mode Reservasi"
                  placement="top"
                  size="sm"
                  options={[
                    { value: 'none', label: 'Tanpa Reservasi (Klaim Langsung)' },
                    { value: 'auto', label: 'Reservasi Slot Otomatis (FUN)' },
                    { value: 'approval', label: 'Reservasi Perlu Persetujuan Mitra' },
                  ]}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Status Publikasi</label>
                <CustomSelect
                  value={newOffer.submit_mode}
                  onChange={(val) => setNewOffer({ ...newOffer, submit_mode: val as 'active' | 'review' })}
                  ariaLabel="Status Publikasi"
                  placement="top"
                  size="sm"
                  options={[
                    { value: 'active', label: 'Publikasikan Langsung (Aktif)' },
                    { value: 'review', label: 'Ajukan ke Review Admin GRATOZ' },
                  ]}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateOffer(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold cursor-pointer"
              >
                Simpan Penawaran
              </button>
            </div>
          </form>
        </div>
      )}

      {loading && <div className="text-xs text-slate-400">Memuat pembaruan data...</div>}
    </div>
  );
}
