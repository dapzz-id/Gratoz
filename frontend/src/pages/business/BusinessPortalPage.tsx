import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightCircle,
  BarChart3,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Plus,
  QrCode,
  Search,
  Star,
  Store,
  Ticket,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { BusinessHelpSection } from '../../components/BusinessHelpSection';
import { CategoryIcon, FoodGlyph, FunTicketsGlyph } from '../../components/CategoryIcon';
import { CreateOfferWizard } from '../../components/CreateOfferWizard';
import { CustomSelect } from '../../components/CustomSelect';
import { GratozLogo } from '../../components/GratozLogo';
import { ManageBranchesSection } from '../../components/ManageBranchesSection';
import { ManageOffersSection } from '../../components/ManageOffersSection';
import { ManageStaffSection } from '../../components/ManageStaffSection';
import { OfferDetailPartnerView } from '../../components/OfferDetailPartnerView';
import { PartnerProfileSection } from '../../components/PartnerProfileSection';
import { PartnerTrashModal } from '../../components/PartnerTrashModal';
import { ReportsAnalyticsSection } from '../../components/ReportsAnalyticsSection';
import { StaffMitraPortal } from '../../components/StaffMitraPortal';
import { VoucherUsageSection } from '../../components/VoucherUsageSection';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import type {
  BusinessDashboardResponse,
  Offer,
  PartnerBranch,
  PartnerClaim,
} from '../../types/gratoz';
import { formatDateId, formatRupiah } from '../../utils/format';
import { prepareSafeImageUpload } from '../../utils/mediaUpload';

type BizTab =
  | 'dashboard'
  | 'profile'
  | 'offers'
  | 'offer_detail'
  | 'verify'
  | 'claims'
  | 'reports'
  | 'branches'
  | 'staff'
  | 'help';

interface StaffRow {
  id: number;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  is_active?: boolean;
  user?: { id: number; name: string; email: string; phone?: string | null; avatar_url?: string | null };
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

function formatBizActivityTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startToday - startTarget) / 86400000);
  const timeStr = `${date.getHours().toString().padStart(2, '0')}.${date.getMinutes().toString().padStart(2, '0')}`;
  if (diffDays === 0) return `Hari ini, ${timeStr}`;
  if (diffDays === 1) return `Kemarin, ${timeStr}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

function StorefrontOpenGraphic() {
  return (
    <svg
      width="156"
      height="136"
      viewBox="0 0 176 154"
      fill="none"
      className="shrink-0 drop-shadow-[0_14px_20px_rgba(2,56,34,0.38)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sfAwningOrange" x1="0" y1="14" x2="0" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD43B" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA8C00" />
        </linearGradient>
        <linearGradient id="sfAwningCream" x1="0" y1="14" x2="0" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FEF3C7" />
        </linearGradient>
        <linearGradient id="sfWall" x1="88" y1="54" x2="88" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="100%" stopColor="#F5F5DC" />
        </linearGradient>
        <linearGradient id="sfGlass" x1="36" y1="68" x2="140" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0C8250" />
          <stop offset="100%" stopColor="#045233" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="88" cy="143" rx="68" ry="6.5" fill="#034229" fillOpacity="0.32" />

      {/* Main cream shop body */}
      <rect x="24" y="54" width="128" height="82" rx="10" fill="url(#sfWall)" />
      {/* Inner emerald window opening */}
      <rect x="34" y="64" width="108" height="64" rx="7" fill="url(#sfGlass)" />
      {/* Subtle window glass shine */}
      <path d="M42 64H68L48 128H34V71C34 67.1 37.1 64 41 64H42Z" fill="#FFFFFF" fillOpacity="0.09" />
      {/* Cream bottom counter sill */}
      <rect x="18" y="130" width="140" height="11" rx="5.5" fill="#FFFDF5" />
      <rect x="20" y="136.5" width="136" height="4.5" rx="2.2" fill="#E8E4C9" />

      {/* Hanging OPEN sign strings */}
      <path d="M72 78L88 67L104 78" stroke="#D1FAE5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="88" cy="67" r="2.5" fill="#FFD43B" />
      {/* OPEN sign card */}
      <rect x="49" y="77" width="78" height="39" rx="8" fill="#033F27" fillOpacity="0.3" />
      <rect x="49" y="75" width="78" height="39" rx="8" fill="#FFFFFF" />
      <rect x="53" y="79" width="70" height="31" rx="5.5" fill="none" stroke="#E2EFE8" strokeWidth="1.5" />
      <text
        x="88"
        y="101.5"
        textAnchor="middle"
        fill="#055837"
        fontSize="21.5"
        fontWeight="900"
        letterSpacing="0.8"
      >
        OPEN
      </text>

      {/* Awning shadow strip against wall */}
      <path
        d="M16 56H160V64C160 66.2 158.2 68 156 68H20C17.8 68 16 66.2 16 64V56Z"
        fill="#033E26"
        fillOpacity="0.18"
      />

      {/* Striped awning canopy (6 scalloped panels alternating orange & cream) */}
      <path d="M22 14H46L39 48H12L22 14Z" fill="url(#sfAwningOrange)" />
      <path d="M46 14H70L65 48H39L46 14Z" fill="url(#sfAwningCream)" />
      <path d="M70 14H92L92 48H65L70 14Z" fill="url(#sfAwningOrange)" />
      <path d="M92 14H114L117 48H92V14Z" fill="url(#sfAwningCream)" />
      <path d="M114 14H138L142 48H117L114 14Z" fill="url(#sfAwningOrange)" />
      <path d="M138 14H154L164 48H142L138 14Z" fill="url(#sfAwningCream)" />

      {/* Top highlight on awning */}
      <rect x="22" y="14" width="132" height="5.5" rx="2.75" fill="#FFFFFF" fillOpacity="0.28" />

      {/* Scalloped front flaps */}
      <path d="M12 48H39V52C39 58.6 33 63 25.5 63C18 63 12 58.6 12 52V48Z" fill="#E58D00" />
      <path d="M39 48H65V52C65 58.6 59.2 63 52 63C44.8 63 39 58.6 39 52V48Z" fill="#FDE68A" />
      <path d="M65 48H92V52C92 58.6 86 63 78.5 63C71 63 65 58.6 65 52V48Z" fill="#E58D00" />
      <path d="M92 48H117V52C117 58.6 111.4 63 104.5 63C97.6 63 92 58.6 92 52V48Z" fill="#FDE68A" />
      <path d="M117 48H142V52C142 58.6 136.4 63 129.5 63C122.6 63 117 58.6 117 52V48Z" fill="#E58D00" />
      <path d="M142 48H164V52C164 58.6 159.1 63 153 63C146.9 63 142 58.6 142 52V48Z" fill="#FDE68A" />
      <path d="M12 48H164" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
    </svg>
  );
}

function PartnerClaimsTrendChart({
  claims,
  variant = 'compact',
}: {
  claims: PartnerClaim[];
  variant?: 'compact' | 'desktop';
}) {
  const bucketMap = new Map<string, { label: string; count: number; ts: number }>();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  for (const c of claims) {
    const dt = new Date(c.claimed_at);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const existing = bucketMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      bucketMap.set(key, {
        label: `${dt.getDate()} ${months[dt.getMonth()]}`,
        count: 1,
        ts: new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime(),
      });
    }
  }

  const isDesktop = variant === 'desktop';
  let points = Array.from(bucketMap.values())
    .sort((a, b) => a.ts - b.ts)
    .slice(isDesktop ? -6 : -5);

  if (points.length === 0) {
    return (
      <div
        className={`${
          isDesktop ? 'h-[158px] text-xs' : 'h-[108px] text-[10px]'
        } flex items-center justify-center rounded-xl bg-slate-50/80 border border-dashed border-slate-200 text-slate-400 text-center px-3`}
      >
        Belum ada data tren klaim
      </div>
    );
  }

  if (points.length === 1) {
    points = [
      { label: 'Awal', count: 0, ts: points[0].ts - 86400000 },
      points[0],
    ];
  }

  const maxVal = Math.max(4, ...points.map((p) => p.count));
  const yTop = Math.ceil(maxVal / 4) * 4;
  const W = isDesktop ? 360 : 210;
  const H = isDesktop ? 156 : 104;
  const padL = isDesktop ? 28 : 22;
  const padR = isDesktop ? 14 : 10;
  const padT = isDesktop ? 12 : 10;
  const padB = isDesktop ? 24 : 20;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const coords = points.map((p, idx) => {
    const x = padL + (points.length === 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
    const y = padT + innerH - (p.count / yTop) * innerH;
    return { ...p, x, y };
  });

  const lineD = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
  const gridSteps = isDesktop ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1];
  const gradId = isDesktop ? 'bizTrendFillDesk' : 'bizTrendFill';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`w-full ${isDesktop ? 'h-[158px]' : 'h-[108px]'} overflow-visible`}
      aria-label="Grafik tren klaim voucher"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16A34A" stopOpacity={isDesktop ? '0.32' : '0.34'} />
          <stop offset="100%" stopColor="#16A34A" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {gridSteps.map((frac) => {
        const y = padT + innerH - frac * innerH;
        const tickVal = Math.round(frac * yTop);
        return (
          <g key={frac}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="#E2E8F0"
              strokeWidth={isDesktop ? '1.1' : '1'}
            />
            <text
              x={padL - 6}
              y={y + 3.5}
              textAnchor="end"
              fill="#64748B"
              fontSize={isDesktop ? '10.5' : '8'}
              fontWeight="600"
            >
              {tickVal}
            </text>
          </g>
        );
      })}

      <path d={areaD} fill={`url(#${gradId})`} />
      <path
        d={lineD}
        fill="none"
        stroke="#0DA24E"
        strokeWidth={isDesktop ? '3' : '2.2'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {coords.map((pt, i) => (
        <g key={`${pt.label}-${i}`}>
          <circle
            cx={pt.x}
            cy={pt.y}
            r={isDesktop ? '4.8' : '3.4'}
            fill="#FFFFFF"
            stroke="#0DA24E"
            strokeWidth={isDesktop ? '2.8' : '2'}
          />
          {(isDesktop ||
            i === 0 ||
            i === coords.length - 1 ||
            coords.length <= 4 ||
            i === Math.floor(coords.length / 2)) && (
            <text
              x={pt.x}
              y={H - (isDesktop ? 5 : 4)}
              textAnchor={i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle'}
              fill="#475569"
              fontSize={isDesktop ? '10' : '7.5'}
              fontWeight="600"
            >
              {pt.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function BusinessPortalPage() {
  const {
    user,
    loginWithPassword,
    registerAccount,
    refreshUser,
    logout,
    unreadNotifications,
    isMobileView,
    mobilePreviewMode,
  } = useAuth();
  const { confirm } = useConfirm();
  const { showToast } = useToast();

  const isAuthorized =
    user && (user.role === 'partner_owner' || user.role === 'partner_staff' || user.role === 'admin' || user.role === 'superadmin');

  const [tab, setTab] = useState<BizTab>('dashboard');
  const [bizDrawerOpen, setBizDrawerOpen] = useState(false);
  const [staffModePreview, setStaffModePreview] = useState(false);
  const perfCardRef = useRef<HTMLDivElement>(null);
  const [dashboard, setDashboard] = useState<BusinessDashboardResponse | null>(null);
  const [activePartnerScope, setActivePartnerScope] = useState<number | 'all' | 'default'>('default');
  const [activeBranchId, setActiveBranchId] = useState<number | 'all'>('all');
  const [uploadingPartnerPhoto, setUploadingPartnerPhoto] = useState(false);
  const partnerPhotoInputRef = useRef<HTMLInputElement>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [claims, setClaims] = useState<PartnerClaim[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // Portal search & pagination state across every list
  const [dashOfferSearch, setDashOfferSearch] = useState('');
  const [dashOfferPage, setDashOfferPage] = useState(1);
  const [dashClaimSearch, setDashClaimSearch] = useState('');
  const [dashClaimPage, setDashClaimPage] = useState(1);
  const [offersPage, setOffersPage] = useState(1);
  const [branchSearch, setBranchSearch] = useState('');
  const [branchesPage, setBranchesPage] = useState(1);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffPage, setStaffPage] = useState(1);

  const dashOffersRef = useRef<HTMLDivElement>(null);
  const dashClaimsRef = useRef<HTMLDivElement>(null);
  const offersSectionRef = useRef<HTMLDivElement>(null);
  const branchesSectionRef = useRef<HTMLDivElement>(null);
  const staffSectionRef = useRef<HTMLDivElement>(null);

  // Cashier Verification & Business Auth State
  const [searchParams] = useSearchParams();
  const [verifyCode, setVerifyCode] = useState('');
  const [bizAuthView, setBizAuthView] = useState<'landing' | 'login' | 'register'>(() =>
    searchParams.get('mode') === 'register' ? 'register' : 'landing'
  );
  const [bizLoginId, setBizLoginId] = useState('');
  const [bizLoginPass, setBizLoginPass] = useState('');
  const [bizShowLoginPass, setBizShowLoginPass] = useState(false);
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
  const [verificationNote, setVerificationNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Create Offer Multi-Step Wizard Modal State (OW-06..10)
  const [showCreateOffer, setShowCreateOffer] = useState(false);
  const [showTrashModal, setShowTrashModal] = useState(false);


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
      claimsQs.set('status', 'all');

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
  }, [user, activePartnerScope, activeBranchId]);

  useEffect(() => {
    setOffersPage(1);
    setDashOfferPage(1);
    setDashClaimPage(1);
    setBranchesPage(1);
    setStaffPage(1);
  }, [activePartnerScope, activeBranchId]);

  useEffect(() => {
    setOffersPage(1);
  }, [isMobileView]);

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

  useEffect(() => {
    if (!bizDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBizDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bizDrawerOpen]);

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
        const regRes = await registerAccount({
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
          privacy_consent: true,
        });
        showToast(
          regRes.requiresEmailVerification
            ? `Pendaftaran berhasil! Cek kotak masuk ${regRes.email || bizRegEmail} untuk klik tautan verifikasi sebelum login.`
            : 'Akun GRATOZ Business berhasil didaftarkan!',
          'success',
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Pendaftaran mitra gagal', 'error');
      } finally {
        setBizLoggingIn(false);
      }
    };

    const loginFormEl = (
      <form onSubmit={handleBizLogin} className="space-y-3">
        <div className="relative">
          <Mail className="w-4 h-4 text-[#044B2F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            required
            value={bizLoginId}
            onChange={(e) => setBizLoginId(e.target.value)}
            placeholder="Email Mitra"
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-slate-300 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
          />
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-[#044B2F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type={bizShowLoginPass ? 'text' : 'password'}
            required
            value={bizLoginPass}
            onChange={(e) => setBizLoginPass(e.target.value)}
            placeholder="Kata Sandi"
            className="w-full pl-10 pr-10 py-2.5 rounded-full bg-white border border-slate-300 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
          />
          <button
            type="button"
            onClick={() => setBizShowLoginPass((v) => !v)}
            aria-label={bizShowLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            {bizShowLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <button
          type="submit"
          disabled={bizLoggingIn}
          className="gratoz-press w-full py-3 rounded-full text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_18px_-6px_rgba(11,122,75,0.65)] cursor-pointer transition disabled:opacity-65"
          style={{
            background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
          }}
        >
          <ArrowRightCircle className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>{bizLoggingIn ? 'Memproses...' : 'Masuk GRATOZ Business'}</span>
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

              <Link
                to="/business/staff-login"
                className="gratoz-press w-full py-3 px-6 rounded-full bg-white/95 hover:bg-white text-[#044B2F] font-extrabold text-sm text-center shadow-md transition"
              >
                Login Staff / Kasir Cabang
              </Link>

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

      const isLoginTab = bizAuthView === 'login';
      return (
        <div className="relative flex-1 flex flex-col justify-between overflow-x-clip bg-white min-h-full">
          {/* Top Cafe Staff Hero Area (unified with StaffLoginPage & Desktop Business Login) */}
          <div className="relative pt-3.5 pb-0 overflow-hidden shrink-0">
            <img
              src="/images/staff-mitra-hero.jpg"
              alt="Tim Mitra GRATOZ Business"
              className="absolute inset-0 w-full h-full object-cover object-[50%_22%] pointer-events-none select-none"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.88) 42%, rgba(255,255,255,0.16) 72%, rgba(255,255,255,0) 100%)',
              }}
            />

            {/* Back Pill */}
            <div className="relative z-20 px-3.5">
              <button
                type="button"
                onClick={() => setBizAuthView('landing')}
                className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-[11px] font-bold shadow-2xs backdrop-blur-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
            </div>

            {/* Centered Brand Wordmark + Business Badge + Headline */}
            <div className="relative z-10 px-5 pt-1 text-center flex flex-col items-center space-y-1.5">
              <div className="flex items-center gap-2 justify-center">
                <div className="inline-flex flex-col items-center leading-none">
                  <span className="font-black text-[27px] tracking-tight text-[#044B2F]">GRATOZ</span>
                  <svg width="94" height="11" viewBox="0 0 110 14" fill="none" className="-mt-1.5" aria-hidden="true">
                    <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-[#FFD23F] text-slate-950 text-[12.5px] font-extrabold shadow-xs -mt-1">
                  Business
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0B6B43] text-white text-[11px] font-extrabold shadow-sm">
                <Building2 className="w-3.5 h-3.5" />
                <span>Portal Mitra Usaha</span>
              </span>

              <h1 className="text-[18px] font-extrabold text-slate-950 tracking-tight leading-snug pt-0.5">
                {isLoginTab ? 'Kelola Promo & Voucher Mitra' : 'Daftarkan Usaha Anda'}
              </h1>
              <p className="text-[11px] font-medium text-slate-700 leading-snug max-w-[275px]">
                {isLoginTab
                  ? 'Pantau kuota harian, validasi voucher member, dan kelola cabang dalam satu portal.'
                  : 'Buat akun GRATOZ Business dan cabang pertama Anda dalam satu langkah.'}
              </p>
            </div>

            {/* Framed Window Showing Smiling Cafe Staff */}
            <div className={isLoginTab ? 'h-[128px]' : 'h-[44px]'} aria-hidden="true" />
          </div>

          {/* Elevated Floating White Card */}
          <div className="relative z-20 -mt-5 px-3.5 pb-4 flex-1 flex flex-col">
            <div className="gratoz-pop bg-white rounded-[26px] border border-slate-100 shadow-[0_14px_38px_-12px_rgba(4,75,47,0.22)] p-4.5 space-y-3.5">
              {/* Segmented Pill Switcher */}
              <div className="grid grid-cols-2 bg-[#EEF6F1] p-1 rounded-full gap-1 border border-emerald-100">
                <button
                  type="button"
                  onClick={() => setBizAuthView('login')}
                  className={`py-2 rounded-full text-xs font-extrabold cursor-pointer transition ${
                    isLoginTab
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-[#044B2F] hover:bg-white/70'
                  }`}
                >
                  Masuk Mitra
                </button>
                <button
                  type="button"
                  onClick={() => setBizAuthView('register')}
                  className={`py-2 rounded-full text-xs font-extrabold cursor-pointer transition ${
                    !isLoginTab
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-[#044B2F] hover:bg-white/70'
                  }`}
                >
                  Daftar Mitra
                </button>
              </div>

              {isLoginTab ? (
                <div className="space-y-3">
                  <div className="text-center space-y-0.5">
                    <h2 className="text-[18px] font-extrabold text-[#044B2F] tracking-tight">
                      Masuk Portal Mitra
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      Gunakan akun Pemilik Mitra atau Petugas Cabang terdaftar.
                    </p>
                  </div>

                  {loginFormEl}

                  {/* Staff Login Shortcut Box */}
                  <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-700 font-semibold">Kasir / Staff Cabang?</span>
                    <Link
                      to="/business/staff-login"
                      className="font-extrabold text-[#044B2F] hover:text-[#0B7A4B] hover:underline whitespace-nowrap"
                    >
                      Login Staff Mitra →
                    </Link>
                  </div>

                  <p className="text-center text-[11px] text-slate-500">
                    Butuh bantuan pendaftaran atau akses?{' '}
                    <button
                      type="button"
                      onClick={() => setShowBizHelpModal(true)}
                      className="font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                    >
                      Hubungi kami
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {registerFormEl}
                  <p className="text-center text-[11px] text-slate-500 pt-0.5">
                    Butuh bantuan pendaftaran?{' '}
                    <button
                      type="button"
                      onClick={() => setShowBizHelpModal(true)}
                      className="font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                    >
                      Hubungi kami
                    </button>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Green + Golden Yellow Decorative Wave */}
          <div className="relative h-12 shrink-0 overflow-hidden pointer-events-none mt-auto">
            <svg
              viewBox="0 0 412 64"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <path d="M0 32C65 18 115 44 175 64H0V32Z" fill="#FFD23F" />
              <path d="M120 64C215 36 300 18 412 2V64H120Z" fill="#0B7A4B" />
              <path d="M190 64C275 44 345 30 412 20V64H190Z" fill="#044B2F" fillOpacity="0.6" />
            </svg>
            <Store className="w-6 h-6 text-white/30 absolute right-5 bottom-2" />
          </div>

          {helpModalEl}
        </div>
      );
    }

    // Desktop Web Layout: Airy Full-Bleed Cafe Hero + Bottom Wave + Floating White Card (cohesive with StaffLoginPage)
    const desktopAuthMode = bizAuthView === 'register' ? 'register' : 'login';
    return (
      <div className="relative flex-1 min-h-[calc(100vh-73px)] w-full overflow-hidden bg-[#F4F8F5] flex items-center">
        {/* Full-bleed sunlit cafe staff hero backdrop */}
        <img
          src="/images/staff-mitra-hero.jpg"
          alt="Suasana gerai mitra GRATOZ Business"
          className="absolute inset-y-0 left-[-6%] lg:left-[-10%] h-full w-[112%] lg:w-[96%] max-w-none object-cover object-[42%_30%] pointer-events-none select-none"
        />
        {/* Blurred right extension behind the floating login card */}
        <img
          src="/images/staff-mitra-hero.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-[46%] h-full object-cover object-right blur-md scale-110 opacity-70 pointer-events-none select-none"
          style={{
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 38%, black 100%)',
            maskImage: 'linear-gradient(to right, transparent 0%, black 38%, black 100%)',
          }}
        />
        {/* Smooth white upper scrim keeping headline razor sharp */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.88) 32%, rgba(255,255,255,0.2) 56%, rgba(255,255,255,0) 76%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 46% 44% at 24% 24%, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Sweeping Bottom Green + Lime + Golden-Yellow Wave */}
        <div className="absolute inset-x-0 bottom-0 h-[96px] pointer-events-none z-10 overflow-hidden">
          <svg
            viewBox="0 0 1440 120"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <path d="M0 36C125 14 235 46 390 120H0V36Z" fill="#FFD23F" />
            <path d="M0 64C150 38 300 72 520 96C800 126 1120 34 1440 6V120H0V64Z" fill="#0B8A4B" />
            <path d="M620 120C890 88 1170 46 1440 18V120H620Z" fill="#4ADE80" fillOpacity="0.35" />
            <path d="M840 120C1060 94 1260 64 1440 42V120H840Z" fill="#045A38" fillOpacity="0.65" />
          </svg>
          <Store className="w-12 h-12 text-white/30 absolute right-10 bottom-3.5" />
        </div>

        {/* Main 2-Column Content */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-8 pt-6 pb-20 grid grid-cols-12 gap-8 items-start">
          {/* Left Brand Showcase */}
          <div className="col-span-6 lg:col-span-7 flex flex-col items-start">
            <Link
              to="/"
              className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-xs font-extrabold shadow-2xs backdrop-blur-xs mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Katalog Publik</span>
            </Link>

            <div className="text-center max-w-[540px] flex flex-col items-center space-y-2.5 pl-2">
              <div className="flex items-center gap-3 justify-center">
                <div className="inline-flex flex-col items-center leading-none">
                  <span className="font-black text-[46px] xl:text-[52px] tracking-tight text-[#045834]">
                    GRATOZ
                  </span>
                  <svg width="160" height="16" viewBox="0 0 110 14" fill="none" className="-mt-2" aria-hidden="true">
                    <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="px-4 py-1.5 rounded-2xl bg-[#FFD23F] text-[#053C26] text-[22px] font-black shadow-xs -mt-2">
                  Business
                </span>
              </div>

              <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-[#0B6B43] text-white text-[14.5px] font-extrabold shadow-sm">
                <Building2 className="w-4.5 h-4.5" />
                <span>Portal Mitra Usaha</span>
              </span>

              <h1 className="text-[32px] xl:text-[38px] font-black text-[#033A24] tracking-tight leading-[1.1] pt-1">
                Bersama GRATOZ, Lebih Banyak Pelanggan &amp; Peluang
              </h1>
              <p className="text-[15px] font-semibold text-slate-800 leading-snug max-w-[460px]">
                Kelola penawaran gratis, atur kuota harian, pantau transaksi tambahan sukarela, dan verifikasi voucher di setiap cabang.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-emerald-200/80 text-[#044B2F] text-[11.5px] font-extrabold shadow-2xs backdrop-blur-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  <span>Gerai FOOD &amp; Hiburan FUN</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-emerald-200/80 text-[#044B2F] text-[11.5px] font-extrabold shadow-2xs backdrop-blur-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  <span>Kontrol Kuota &amp; Multi-Cabang</span>
                </span>
              </div>
            </div>

            <div className="h-[240px]" aria-hidden="true" />
          </div>

          {/* Right Floating White Card */}
          <div className="col-span-6 lg:col-span-5 flex items-center justify-end lg:pt-4">
            <div className="gratoz-pop w-full max-w-[500px] bg-white rounded-[32px] border border-white/90 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] p-8 lg:p-9 space-y-5">
              {/* Segmented Tab Switcher */}
              <div className="grid grid-cols-2 bg-[#EEF6F1] p-1 rounded-full gap-1 border border-emerald-100">
                <button
                  type="button"
                  onClick={() => setBizAuthView('login')}
                  className={`py-2.5 rounded-full text-[13px] font-extrabold cursor-pointer transition ${
                    desktopAuthMode === 'login'
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-[#044B2F] hover:bg-white/70'
                  }`}
                >
                  Masuk Mitra
                </button>
                <button
                  type="button"
                  onClick={() => setBizAuthView('register')}
                  className={`py-2.5 rounded-full text-[13px] font-extrabold cursor-pointer transition ${
                    desktopAuthMode === 'register'
                      ? 'bg-[#0B6B43] text-white shadow-sm'
                      : 'text-[#044B2F] hover:bg-white/70'
                  }`}
                >
                  Daftar Mitra Baru
                </button>
              </div>

              {desktopAuthMode === 'login' ? (
                <div className="space-y-4">
                  <div className="text-center space-y-1">
                    <h2 className="text-[28px] font-black text-[#044B2F] tracking-tight leading-tight">
                      Masuk Portal Mitra
                    </h2>
                    <p className="text-[13.5px] text-slate-600 font-medium">
                      Gunakan akun Pemilik Mitra atau Petugas Cabang terdaftar.
                    </p>
                  </div>

                  <form onSubmit={handleBizLogin} className="space-y-3.5">
                    <div className="relative">
                      <Mail className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={bizLoginId}
                        onChange={(e) => setBizLoginId(e.target.value)}
                        placeholder="Email Mitra"
                        className="w-full pl-12 pr-5 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                      />
                    </div>
                    <div className="relative">
                      <Lock className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={bizShowLoginPass ? 'text' : 'password'}
                        required
                        value={bizLoginPass}
                        onChange={(e) => setBizLoginPass(e.target.value)}
                        placeholder="Kata Sandi"
                        className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/45 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                      />
                      <button
                        type="button"
                        onClick={() => setBizShowLoginPass((v) => !v)}
                        aria-label={bizShowLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {bizShowLoginPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={bizLoggingIn}
                      className="gratoz-press w-full py-3.5 rounded-full text-white font-black text-[16px] inline-flex items-center justify-center gap-2.5 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)] cursor-pointer transition disabled:opacity-60"
                      style={{
                        background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                      }}
                    >
                      <ArrowRightCircle className="w-5 h-5" />
                      <span>{bizLoggingIn ? 'Memproses...' : 'Masuk GRATOZ Business'}</span>
                    </button>
                  </form>

                  <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 font-semibold">Kasir / Staff Cabang?</span>
                    <Link
                      to="/business/staff-login"
                      className="font-extrabold text-[#044B2F] hover:text-[#0B7A4B] hover:underline"
                    >
                      Buka Login Staff Mitra →
                    </Link>
                  </div>

                  <p className="text-center text-xs text-slate-500">
                    Butuh bantuan pendaftaran atau akses?{' '}
                    <button
                      type="button"
                      onClick={() => setShowBizHelpModal(true)}
                      className="font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                    >
                      Hubungi kami
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="text-center">
                    <h2 className="text-[24px] font-black text-[#044B2F] tracking-tight">
                      Daftarkan Usaha Anda
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 font-medium">
                      Buat akun GRATOZ Business dan cabang pertama dalam satu langkah.
                    </p>
                  </div>
                  {registerFormEl}
                </div>
              )}
            </div>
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
            verification_note: verificationNote.trim() || null,
          }),
        }
      );
      showToast(res.message, 'success');
      setLookupResult({ voucher: res.voucher, qr_expired: false, can_redeem: false });
      setUpsellAmount('0');
      setVerificationNote('');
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

  const handleDeleteOffer = async (offerId: number) => {
    const ok = await confirm({
      title: 'Hapus / Arsipkan Penawaran?',
      description: 'Penawaran ini akan dipindahkan ke arsip/sampah mitra.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      tone: 'danger',
      icon: 'delete',
    });
    if (!ok) return;
    try {
      const res = await apiRequest<{ message: string }>(`/business/offers/${offerId}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Penawaran diarsipkan.', 'info');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengarsipkan penawaran', 'error');
    }
  };

  const handleDeleteBranch = async (branchId: number) => {
    const ok = await confirm({
      title: 'Hapus / Arsipkan Cabang?',
      description: 'Cabang ini akan dipindahkan ke arsip/sampah mitra.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      tone: 'danger',
      icon: 'delete',
    });
    if (!ok) return;
    try {
      const res = await apiRequest<{ message: string }>(`/business/branches/${branchId}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Cabang diarsipkan.', 'info');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengarsipkan cabang', 'error');
    }
  };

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
      const safeFile = await prepareSafeImageUpload(file, {
        maxDimension: 1024,
        maxBytes: 4 * 1024 * 1024,
        quality: 0.88,
      });
      const formData = new FormData();
      formData.append('photo', safeFile);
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
    { id: 'profile' as BizTab, label: 'Profil Mitra', icon: Store, badge: 'Profil' },
    { id: 'verify' as BizTab, label: 'Verifikasi QR / Kasir', icon: QrCode, badge: 'Kasir' },
    { id: 'offers' as BizTab, label: 'Kelola Penawaran', icon: ClipboardList, badge: `${offers.length}` },
    { id: 'claims' as BizTab, label: 'Penggunaan Voucher', icon: Ticket, badge: `${claims.length}` },
    { id: 'reports' as BizTab, label: 'Laporan & Statistik', icon: BarChart3, badge: 'Grafik' },
    { id: 'branches' as BizTab, label: 'Kelola Cabang', icon: Building2, badge: `${branches.length}` },
    { id: 'staff' as BizTab, label: 'Kelola Staf & Akses', icon: Users, badge: `${staffList.length}` },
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

  const featuredOffer = dashboard?.active_offers.find((o) => o.status === 'active') || dashboard?.active_offers[0] || null;
  const partnerCityLabel = selectedBranch
    ? `${selectedBranch.city} (${selectedBranch.branch_code})`
    : activePartnerBranches[0]?.city
    ? `${activePartnerBranches[0].city}${activePartnerBranches.length > 1 ? ` • ${activePartnerBranches.length} cabang` : ''}`
    : `${branches.length} cabang aktif`;

  const partnerRating = activePartner?.rating ?? 0;
  const partnerReviewCount = activePartner?.review_count ?? 0;

  if (dashboard && (user.role === 'partner_staff' || staffModePreview)) {
    return (
      <StaffMitraPortal
        user={user}
        dashboard={dashboard}
        offers={offers}
        claims={claims}
        branches={branches}
        onRefresh={loadAll}
        onExitPreview={user.role !== 'partner_staff' ? () => setStaffModePreview(false) : undefined}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#F7FAF8]">
      {/* Hidden Partner Profile Photo Input */}
      <input
        ref={partnerPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePartnerPhotoUpload}
        className="hidden"
      />

      {/* Mobile Custom White Header */}
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {tab === 'profile' ||
            tab === 'branches' ||
            tab === 'staff' ||
            tab === 'offers' ||
            tab === 'offer_detail' ||
            tab === 'claims' ||
            tab === 'reports' ? (
              <button
                type="button"
                onClick={() => setTab(tab === 'offer_detail' ? 'offers' : 'dashboard')}
                aria-label="Kembali"
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setBizDrawerOpen(true)}
                aria-label="Menu Dashboard Mitra"
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5 stroke-[2.2]" />
              </button>
            )}
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="inline-flex flex-col items-center leading-none shrink-0">
                <span className="font-black text-[18px] tracking-tight text-[#044B2F]">GRATOZ</span>
                <svg width="62" height="7" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                  <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
                </svg>
              </div>
              <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] text-slate-950 text-[8.5px] font-extrabold shrink-0">
                Business
              </span>
              <h1 className="text-[12.5px] font-extrabold text-slate-900 truncate">
                {tab === 'profile'
                  ? 'Profil Mitra'
                  : tab === 'branches'
                  ? 'Kelola Cabang'
                  : tab === 'staff'
                  ? 'Kelola Staf & Akses'
                  : tab === 'offers'
                  ? 'Kelola Penawaran'
                  : tab === 'offer_detail'
                  ? 'Detail Penawaran'
                  : tab === 'claims'
                  ? 'Penggunaan Voucher'
                  : tab === 'reports'
                  ? 'Laporan & Statistik'
                  : 'Dashboard Mitra'}
              </h1>
            </div>
          </div>

          {tab === 'dashboard' && (
            <div className="flex items-center gap-0.5 shrink-0">
              <Link
                to="/notifications"
                aria-label="Notifikasi"
                className="relative w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F]"
              >
                <Bell className="w-[18px] h-[18px] stroke-[2]" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>
              <button
                type="button"
                onClick={() => setTab('help')}
                aria-label="Bantuan Mitra"
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer"
              >
                <HelpCircle className="w-[18px] h-[18px] stroke-[2]" />
              </button>
            </div>
          )}
        </header>
      )}

      {/* Left Slide-in Navigation Drawer (Mobile & Desktop) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            inert={!bizDrawerOpen}
            className={`${isMobileView && mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 transition-opacity duration-300 ${
              bizDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              aria-label="Tutup menu mitra"
              onClick={() => setBizDrawerOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <aside
              className={`relative z-10 h-full w-[276px] max-w-[82%] bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                bizDrawerOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              <div
                className="p-4 pt-4 text-white space-y-3 shrink-0"
                style={{ background: 'linear-gradient(135deg, #0D9460 0%, #066B44 55%, #044B2F 100%)' }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                  <GratozLogo dark mini />
                  <button
                    type="button"
                    onClick={() => setBizDrawerOpen(false)}
                    aria-label="Tutup drawer"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-white ring-2 ring-[#FFD23F] overflow-hidden shrink-0">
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
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-extrabold text-sm truncate">
                      {activePartner?.name || 'GRATOZ Business'}
                    </p>
                    <p className="text-[11px] text-emerald-100 truncate">
                      {dashboard?.permissions.is_staff ? 'Kasir / Petugas Cabang' : 'Pemilik Mitra'}
                    </p>
                  </div>
                </div>
              </div>

              <nav className="flex-1 overflow-y-auto p-3 space-y-1 text-xs font-bold">
                {portalNavOptions.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setBizDrawerOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition ${
                        active
                          ? 'bg-[#E6F5EE] text-[#044B2F]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-[#0B7A4B]" />
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
                <div className="my-2 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setBizDrawerOpen(false);
                    setStaffModePreview(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#EEF8F2] text-[#044B2F] hover:bg-[#D5EEE2] flex items-center gap-2.5 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#0B7A4B]" />
                  Mode Staff Mitra
                </button>
                <Link
                  to="/"
                  onClick={() => setBizDrawerOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                >
                  <ArrowLeft className="w-4 h-4 text-[#0B7A4B]" />
                  Kembali ke Katalog Publik
                </Link>
              </nav>

              <div className="p-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    setBizDrawerOpen(false);
                    const ok = await confirm({
                      title: 'Keluar dari Akun?',
                      description: 'Sesi portal mitra Anda akan diakhiri di perangkat ini.',
                      confirmLabel: 'Ya, Keluar',
                      cancelLabel: 'Batal',
                      tone: 'danger',
                      icon: 'logout',
                    });
                    if (!ok) return;
                    await logout();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar Akun
                </button>
              </div>
            </aside>
          </div>,
          (isMobileView && mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      <div className={`max-w-7xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-3.5 py-3 space-y-3' : 'px-6 pt-3.5 pb-8 space-y-4'}`}>
        {/* Desktop Sub-Header Row matching Reference (hidden on sub-pages that render their own tailored sub-header) */}
        {!isMobileView &&
          tab !== 'profile' &&
          tab !== 'branches' &&
          tab !== 'offer_detail' &&
          tab !== 'claims' &&
          tab !== 'help' && (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setBizDrawerOpen(true)}
                aria-label="Menu Dashboard Mitra"
                title="Menu navigasi GRATOZ Business"
                className="w-10 h-10 -ml-2 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] transition cursor-pointer shrink-0"
              >
                <Menu className="w-6 h-6 stroke-[2.2]" />
              </button>
              {tab !== 'dashboard' && (
                <button
                  type="button"
                  onClick={() => setTab('dashboard')}
                  aria-label="Kembali ke Dashboard Mitra"
                  className="w-9 h-9 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('dashboard')}
                className="inline-flex items-center gap-2 cursor-pointer shrink-0"
              >
                <span className="font-black text-[23px] tracking-tight text-[#044B2F] leading-none">
                  GRATOZ
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#FFD23F] text-[#053C26] text-[12px] font-extrabold leading-none shadow-2xs">
                  Business
                </span>
              </button>
              <span className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />
              <h1 className="text-[19px] font-extrabold text-slate-900 truncate">
                {tab === 'staff'
                  ? 'Kelola Staf & Akses'
                  : tab === 'offers'
                  ? 'Kelola Penawaran'
                  : tab === 'reports'
                  ? 'Laporan & Statistik'
                  : tab === 'verify'
                  ? 'Verifikasi QR / Kasir'
                  : 'Dashboard Mitra'}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setTab('help')}
              aria-label="Bantuan Mitra"
              title="Pusat Bantuan GRATOZ Business"
              className="w-10 h-10 rounded-full hover:bg-emerald-50 flex items-center justify-center text-[#044B2F] transition cursor-pointer shrink-0"
            >
              <HelpCircle className="w-6 h-6 stroke-[2]" />
            </button>
          </div>
        )}

        {/* Emerald Wave Partner Hero Banner (hidden inside sub-pages that render tailored headers/heroes) */}
        {tab === 'dashboard' && (
          isMobileView ? (
            <section
              className="gratoz-pop relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] rounded-[20px] px-3.5 py-3.5"
              style={{
                background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
              }}
            >
              <svg
                viewBox="0 0 420 120"
                fill="none"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bizHeroWave1" x1="160" y1="0" x2="420" y2="120" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
                  </linearGradient>
                  <linearGradient id="bizHeroWave2" x1="0" y1="120" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
                    <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 84C90 104 190 62 292 86C352 100 390 58 420 34V120H0V84Z" fill="url(#bizHeroWave1)" />
                <path d="M0 0H120C82 22 50 62 0 106V0Z" fill="url(#bizHeroWave2)" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <div className="w-[66px] h-[66px] rounded-full bg-white ring-[3px] ring-white/85 shadow-lg overflow-hidden">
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
                        className="gratoz-press absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-slate-950 border-2 border-[#045A38] shadow-md flex items-center justify-center cursor-pointer"
                      >
                        <Camera className={`w-3 h-3 ${uploadingPartnerPhoto ? 'animate-pulse' : ''}`} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab('profile')}
                    className="min-w-0 flex-1 space-y-1 text-left cursor-pointer group"
                  >
                    <h2 className="text-[17px] font-extrabold leading-tight tracking-tight text-white truncate group-hover:underline">
                      {selectedBranch
                        ? selectedBranch.name
                        : isAllPartnersScope
                        ? 'Semua Gerai Mitra'
                        : activePartner?.name || 'GRATOZ Business'}
                    </h2>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold shadow-2xs">
                        <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                        {dashboard?.permissions.is_staff ? 'Kasir Cabang' : 'Mitra Terverifikasi'}
                      </span>
                    </div>
                    <p className="flex items-center gap-1 text-[10.5px] text-emerald-50/95 truncate">
                      <Utensils className="w-3 h-3 text-emerald-200 shrink-0" />
                      <span className="truncate">
                        {isAllPartnersScope
                          ? `${dashboard?.partners.length || 0} gerai terhubung`
                          : activePartner?.business_type || 'Food & Beverage'}
                      </span>
                    </p>
                    <p className="flex items-center gap-1 text-[10.5px] text-emerald-50/95 truncate">
                      <MapPin className="w-3 h-3 text-emerald-200 shrink-0" />
                      <span className="truncate">
                        {user.staff_assignment?.branch
                          ? `${user.staff_assignment.branch.name} (${user.staff_assignment.branch.branch_code})`
                          : partnerCityLabel}
                      </span>
                    </p>
                  </button>
                </div>

                {/* Right: Storefront Awning OPEN Sticker SVG */}
                <svg
                  width="68"
                  height="64"
                  viewBox="0 0 88 80"
                  fill="none"
                  className="relative z-10 shrink-0 drop-shadow-[0_8px_14px_rgba(2,63,39,0.4)]"
                  aria-hidden="true"
                >
                  <rect x="10" y="34" width="68" height="40" rx="6" fill="#FFFFFF" />
                  <rect x="16" y="40" width="56" height="28" rx="4" fill="#0B7A4B" />
                  <path d="M36 40L44 33L52 40" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                  <rect x="24" y="45" width="40" height="17" rx="4" fill="#FFFFFF" />
                  <text x="44" y="57" textAnchor="middle" fill="#044B2F" fontSize="10.5" fontWeight="900" letterSpacing="0.6">OPEN</text>
                  <path d="M12 12H76L82 32C82 36.4 78.4 40 74 40C69.6 40 66 36.4 66 32C66 36.4 62.4 40 58 40C53.6 40 50 36.4 50 32C50 36.4 46.4 40 42 40C37.6 40 34 36.4 34 32C34 36.4 30.4 40 26 40C21.6 40 18 36.4 18 32C18 36.4 14.4 40 10 40C7.8 40 6 38.2 6 36L12 12Z" fill="#FFF7ED" />
                  <path d="M12 12H24L18 36C18 38.2 15.5 40 12 40C8.5 40 6 38.2 6 36L12 12Z" fill="#F59E0B" />
                  <path d="M36 12H50L50 36C50 38.2 46.5 40 42 40C37.5 40 34 38.2 34 36L36 12Z" fill="#F59E0B" />
                  <path d="M62 12H76L82 36C82 38.2 78.5 40 74 40C69.5 40 66 38.2 66 36L62 12Z" fill="#F59E0B" />
                  <rect x="8" y="69" width="72" height="5" rx="2.5" fill="#E6F5EE" />
                </svg>
              </div>
            </section>
          ) : (
            <section
              className="gratoz-pop relative overflow-hidden rounded-[28px] text-white px-9 py-6 min-h-[168px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
              style={{
                background:
                  'linear-gradient(112deg, #035A38 0%, #097A4B 44%, #109B5E 76%, #1CB86E 100%)',
              }}
            >
              {/* Layered Emerald & Bold Golden-Yellow Wave Ribbon Background */}
              <svg
                viewBox="0 0 1200 210"
                fill="none"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bizDeskDeep" x1="0" y1="0" x2="420" y2="210" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#023F27" stopOpacity="0.48" />
                    <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="bizDeskYellow" x1="780" y1="210" x2="1200" y2="60" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F5B700" stopOpacity="0.96" />
                    <stop offset="100%" stopColor="#FFD23F" stopOpacity="0.98" />
                  </linearGradient>
                </defs>
                <path d="M0 0H420C310 56 170 96 0 165V0Z" fill="url(#bizDeskDeep)" />
                <path
                  d="M540 210C690 162 840 168 1020 112C1098 88 1152 62 1200 32V210H540Z"
                  fill="#4ADE80"
                  fillOpacity="0.3"
                />
                <path
                  d="M840 210C960 182 1085 138 1200 84V210H840Z"
                  fill="url(#bizDeskYellow)"
                />
              </svg>

              {/* Left Partner Identity Cluster */}
              <div className="relative z-10 flex items-center gap-7 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <div className="w-[116px] h-[116px] rounded-full bg-white ring-[5px] ring-white shadow-[0_10px_28px_rgba(2,47,30,0.36)] overflow-hidden">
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
                      className="gratoz-press absolute bottom-0.5 right-0.5 w-8 h-8 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-[#053C26] border-[3px] border-[#045A38] shadow-md flex items-center justify-center cursor-pointer"
                    >
                      <Camera className={`w-3.5 h-3.5 ${uploadingPartnerPhoto ? 'animate-pulse' : ''}`} />
                    </button>
                  )}
                </div>

                <span className="h-[96px] w-px bg-white/32 shrink-0" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="min-w-0 flex-1 flex flex-wrap items-center gap-x-9 gap-y-3 text-left cursor-pointer group"
                >
                  <div className="min-w-0 space-y-2.5">
                    <h2 className="text-[32px] xl:text-[35px] font-black leading-[1.08] tracking-tight text-white truncate group-hover:underline">
                      {selectedBranch
                        ? selectedBranch.name
                        : isAllPartnersScope
                        ? 'Semua Gerai Mitra'
                        : activePartner?.name || 'GRATOZ Business'}
                    </h2>
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFD23F] text-[#053C26] text-[13px] font-extrabold shadow-xs">
                        <CheckCircle2 className="w-[18px] h-[18px] fill-[#0A6A42] text-white" />
                        {dashboard?.permissions.is_staff ? 'Kasir Cabang' : 'Mitra Terverifikasi'}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0 space-y-2 pt-2">
                    <p className="flex items-center gap-2.5 text-[15px] font-semibold text-white/95 truncate">
                      <Utensils className="w-4 h-4 text-emerald-100 shrink-0" />
                      <span className="truncate">
                        {isAllPartnersScope
                          ? `${dashboard?.partners.length || 0} gerai terhubung`
                          : activePartner?.business_type || 'Food & Beverage'}
                      </span>
                    </p>
                    <p className="flex items-center gap-2.5 text-[15px] font-semibold text-white/95 truncate">
                      <MapPin className="w-4 h-4 text-emerald-100 shrink-0" />
                      <span className="truncate">
                        {user.staff_assignment?.branch
                          ? `${user.staff_assignment.branch.name} (${user.staff_assignment.branch.branch_code})`
                          : partnerCityLabel}
                      </span>
                    </p>
                  </div>
                </button>
              </div>

              {/* Right: Golden Sparkles + 3D Awning Storefront OPEN Graphic */}
              <div className="relative z-10 shrink-0 flex items-center pr-1 select-none pointer-events-none">
                <svg
                  width="36"
                  height="48"
                  viewBox="0 0 36 48"
                  fill="none"
                  className="-mr-1 -mt-6 text-[#FFD23F]"
                  aria-hidden="true"
                >
                  <path d="M18 6L26 17" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  <path d="M6 21L21 25" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  <path d="M9 38L23 33" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
                <StorefrontOpenGraphic />
              </div>
            </section>
          )
        )}

        {/* Scope Selectors (when multiple partners or branches exist; hidden on desktop full-layout sub-pages) */}
        {canManageOffers &&
          dashboard &&
          (isMobileView ||
            (tab !== 'profile' &&
              tab !== 'branches' &&
              tab !== 'offer_detail' &&
              tab !== 'claims' &&
              tab !== 'help')) &&
          (dashboard.partners.length > 1 || (!isAllPartnersScope && activePartnerBranches.length > 1)) && (
          <div className="flex flex-wrap items-center gap-2">
            {dashboard.partners.length > 1 && (
              <CustomSelect
                value={isAllPartnersScope ? 'all' : String(activePartner?.id || '')}
                onChange={(val) => {
                  setActivePartnerScope(val === 'all' ? 'all' : Number(val));
                  setActiveBranchId('all');
                }}
                ariaLabel="Pilih gerai mitra"
                size="sm"
                className="flex-1 min-w-[140px] max-w-[220px]"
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
                className="flex-1 min-w-[140px] max-w-[220px]"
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

      {/* Navigation: Neat single-row desktop pill bar for utility sub-pages */}
      {!isMobileView &&
        tab !== 'dashboard' &&
        tab !== 'offers' &&
        tab !== 'claims' &&
        tab !== 'reports' &&
        tab !== 'profile' &&
        tab !== 'branches' &&
        tab !== 'offer_detail' &&
        tab !== 'help' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_18px_-14px_rgba(4,75,47,0.18)] p-1.5 flex items-center gap-2">
            <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
              {[
                { id: 'dashboard' as BizTab, label: 'Dashboard', icon: LayoutDashboard },
                { id: 'profile' as BizTab, label: 'Profil', icon: Store },
                { id: 'verify' as BizTab, label: 'Verifikasi QR', icon: QrCode },
                { id: 'offers' as BizTab, label: 'Penawaran', icon: ClipboardList },
                { id: 'claims' as BizTab, label: 'Penggunaan', icon: Ticket },
                { id: 'reports' as BizTab, label: 'Laporan', icon: BarChart3 },
                { id: 'branches' as BizTab, label: 'Cabang', icon: Building2 },
                { id: 'staff' as BizTab, label: 'Staf & Akses', icon: Users },
                { id: 'help' as BizTab, label: 'Bantuan', icon: HelpCircle },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`gratoz-press px-3 py-2 rounded-xl text-[12.5px] font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-emerald-50/75 hover:text-[#044B2F]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0A6A42]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {canManageOffers && (
              <>
                <span className="h-6 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setShowTrashModal(true)}
                  title="Arsip Data Terhapus"
                  className="gratoz-press px-3 py-2 rounded-xl border border-slate-200 hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-[12px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Arsip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateOffer(true)}
                  className="gratoz-press px-4 py-2 rounded-full border border-[#E2A500] text-[#053C26] text-[12.5px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs hover:brightness-[0.98] transition whitespace-nowrap"
                  style={{
                    background: 'linear-gradient(180deg, #FFE04A 0%, #F5B700 100%)',
                  }}
                >
                  <Plus className="w-4 h-4 stroke-[2.6]" />
                  <span>Buat Penawaran</span>
                </button>
              </>
            )}
          </div>
        )}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && dashboard && (
        <div key="biz-tab-dashboard" className="gratoz-page-enter space-y-3">
          {dashboard.permissions.is_staff && (
            <div className="rounded-2xl bg-gradient-to-r from-[#044B2F] to-[#0B7A4B] text-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#F5B700] text-slate-950 text-[10px] font-extrabold uppercase">
                  Mode Kasir / Petugas Cabang (ST-02)
                </span>
                <p className="text-sm font-extrabold">
                  {user?.staff_assignment?.branch?.name || 'Cabang Penugasan Aktif'}
                </p>
                <p className="text-xs text-emerald-100">
                  Hari ini: {dashboard.kpi.today_claims_count ?? 0} klaim masuk •{' '}
                  {dashboard.kpi.today_redeemed_count ?? 0} voucher diverifikasi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('verify')}
                className="px-4 py-2 rounded-xl bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
              >
                Buka Verifikasi Kasir →
              </button>
            </div>
          )}

          {isMobileView ? (
            <>
              {/* Mobile 4-Column KPI Row */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer hover:border-emerald-200 transition"
                >
                  <Ticket className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[17px] font-extrabold text-[#044B2F] leading-tight">
                    {dashboard.kpi.total_claims.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-600 leading-tight">
                    Total Klaim
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer hover:border-emerald-200 transition"
                >
                  <CheckCircle2 className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[17px] font-extrabold text-[#044B2F] leading-tight">
                    {dashboard.kpi.redeemed_count.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-600 leading-tight">
                    Telah Digunakan
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer hover:border-emerald-200 transition"
                >
                  <Users className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[17px] font-extrabold text-[#044B2F] leading-tight">
                    {dashboard.kpi.new_customer_redeemed.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-600 leading-tight">
                    Member Baru
                  </span>
                </button>

                <div className="bg-[#FFFDF2] rounded-2xl border border-[#F5E3AC]/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center text-center gap-0.5">
                  <Star className="w-5 h-5 fill-[#F5B700] text-[#F5B700]" />
                  <span className="text-[17px] font-extrabold text-[#044B2F] leading-tight">
                    {partnerRating > 0 ? partnerRating.toFixed(1).replace('.', ',') : '-'}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-600 leading-tight truncate max-w-full">
                    ({partnerReviewCount} Ulasan)
                  </span>
                </div>
              </div>

              {/* Mobile Program Aktif Cream Highlight Strip */}
              <button
                type="button"
                onClick={() => setTab('offers')}
                className="gratoz-press w-full text-left rounded-2xl bg-[#FFFBF0] border border-[#F5E3AC]/90 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-2xs cursor-pointer hover:bg-[#FFF6DB] transition"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-9 h-9 rounded-xl bg-[#FEF0C7] text-[#D97706] flex items-center justify-center shrink-0">
                    <Megaphone className="w-4 h-4 -rotate-12 stroke-[2.2]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-extrabold text-slate-900 leading-tight">
                      Program Aktif
                    </p>
                    <p className="text-[10.5px] text-slate-600 truncate mt-0.5">
                      {featuredOffer
                        ? `${featuredOffer.title} – s.d. ${formatDateId(featuredOffer.ends_at)}`
                        : 'Belum ada program penawaran aktif'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-extrabold ${
                      featuredOffer ? 'bg-[#DCFCE7] text-[#044B2F]' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {featuredOffer ? 'Sedang Berjalan' : 'Kosong'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#044B2F]" />
                </div>
              </button>

              {/* Mobile 4 Quick Action Cards Row */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (canManageOffers) setShowCreateOffer(true);
                    else showToast('Khusus pemilik mitra untuk membuat penawaran.', 'info');
                  }}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-emerald-300 transition"
                >
                  <span className="relative">
                    <Ticket className="w-5 h-5 text-[#044B2F]" />
                    <Plus className="w-2.5 h-2.5 bg-[#0B7A4B] text-white rounded-full absolute -bottom-0.5 -right-1 p-0.5 stroke-[3]" />
                  </span>
                  <span className="text-[9.5px] font-extrabold text-slate-800 leading-[1.15]">
                    Buat
                    <br />
                    Penawaran
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('offers')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-emerald-300 transition"
                >
                  <ClipboardList className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9.5px] font-extrabold text-slate-800 leading-[1.15]">
                    Kelola
                    <br />
                    Penawaran
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('verify')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-emerald-300 transition"
                >
                  <QrCode className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9.5px] font-extrabold text-slate-800 leading-[1.15]">
                    Scan
                    <br />
                    Voucher
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('reports')}
                  className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-emerald-300 transition"
                >
                  <BarChart3 className="w-5 h-5 text-[#044B2F]" />
                  <span className="text-[9.5px] font-extrabold text-slate-800 leading-[1.15]">
                    Laporan
                    <br />
                    &amp; Statistik
                  </span>
                </button>
              </div>

              {/* Mobile Performa & Tren Klaim Voucher Card */}
              <div
                ref={perfCardRef}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 grid grid-cols-12 gap-3 items-start"
              >
                <div className="col-span-5 space-y-2 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    <h3 className="text-[11.5px] font-extrabold text-slate-900 leading-tight truncate">
                      Performa Mitra
                    </h3>
                  </div>
                  <div className="space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-slate-600 truncate">
                        <Ticket className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">Klaim</span>
                      </span>
                      <span className="font-extrabold text-[#044B2F]">{dashboard.kpi.total_claims}</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-slate-600 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">Digunakan</span>
                      </span>
                      <span className="font-extrabold text-[#044B2F]">{dashboard.kpi.redeemed_count}</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-slate-600 truncate">
                        <Users className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">Pel. Baru</span>
                      </span>
                      <span className="font-extrabold text-[#044B2F]">{dashboard.kpi.new_customer_redeemed}</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-slate-600 truncate">
                        <TrendingUp className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">Konversi</span>
                      </span>
                      <span className="font-extrabold text-[#044B2F]">{dashboard.kpi.redemption_rate}%</span>
                    </div>
                  </div>
                </div>

                <div className="col-span-7 space-y-1 min-w-0 border-l border-slate-100 pl-2.5">
                  <h3 className="text-[11.5px] font-extrabold text-slate-900 leading-tight truncate">
                    Tren Klaim Voucher
                  </h3>
                  <PartnerClaimsTrendChart claims={dashboard.recent_claims} />
                </div>
              </div>

              {/* Mobile Aktivitas Terbaru Feed */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900">
                    <Clock className="w-4 h-4 text-[#044B2F]" />
                    <span>Aktivitas Terbaru</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('claims')}
                    className="text-[11px] font-extrabold text-[#0B7A4B] hover:underline cursor-pointer shrink-0"
                  >
                    Lihat Semua ›
                  </button>
                </div>

                {dashboard.recent_claims.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Belum ada aktivitas klaim atau penukaran voucher terbaru.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {dashboard.recent_claims.slice(0, 4).map((c) => {
                      const isUsed = c.status === 'used';
                      const isCancelled = c.status === 'cancelled' || c.status === 'no_show';
                      const iconBoxCls = isUsed
                        ? 'bg-[#E6F5EE] text-[#0B7A4B]'
                        : isCancelled
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-emerald-50 text-[#044B2F]';
                      const headline = isUsed
                        ? 'Voucher digunakan'
                        : c.status === 'pending'
                        ? 'Reservasi menunggu konfirmasi'
                        : isCancelled
                        ? 'Voucher dibatalkan / No-Show'
                        : 'Klaim voucher baru';
                      const tsLabel = formatBizActivityTime(isUsed ? c.verified_at || c.claimed_at : c.claimed_at);

                      return (
                        <button
                          key={`act-${c.id}`}
                          type="button"
                          onClick={() => setTab('claims')}
                          className="w-full py-2.5 flex items-center gap-2.5 text-left hover:bg-emerald-50/40 rounded-xl px-1 transition cursor-pointer"
                        >
                          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBoxCls}`}>
                            {isUsed ? (
                              <QrCode className="w-4 h-4" />
                            ) : isCancelled ? (
                              <Star className="w-4 h-4" />
                            ) : (
                              <UserPlus className="w-4 h-4" />
                            )}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[11.5px] font-extrabold text-slate-900 truncate">
                              {headline}
                            </span>
                            <span className="block text-[10px] text-slate-500 truncate mt-0.5">
                              {c.voucher_code} • {c.offer_title} ({c.member_name})
                            </span>
                          </span>
                          <span className="flex items-center gap-1 shrink-0 text-[9.5px] font-semibold text-slate-500 whitespace-nowrap">
                            <span>{tsLabel}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B]" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Desktop 4-Column Horizontal KPI Cards */}
              <div className="grid grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.28)] px-6 py-4 flex items-center justify-center gap-4 hover:border-emerald-300 transition cursor-pointer"
                >
                  <Ticket className="w-10 h-10 text-[#0A6A42] stroke-[1.9] shrink-0" />
                  <div className="text-left min-w-0">
                    <p className="text-[30px] font-black text-[#044129] leading-none tabular-nums">
                      {dashboard.kpi.total_claims.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[13.5px] font-semibold text-slate-700 mt-1 truncate">
                      Total Klaim
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.28)] px-6 py-4 flex items-center justify-center gap-4 hover:border-emerald-300 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-10 h-10 text-[#0A6A42] stroke-[1.9] shrink-0" />
                  <div className="text-left min-w-0">
                    <p className="text-[30px] font-black text-[#044129] leading-none tabular-nums">
                      {dashboard.kpi.redeemed_count.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[13.5px] font-semibold text-slate-700 mt-1 truncate">
                      Telah Digunakan
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('claims')}
                  className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.28)] px-6 py-4 flex items-center justify-center gap-4 hover:border-emerald-300 transition cursor-pointer"
                >
                  <Users className="w-10 h-10 text-[#0A6A42] stroke-[1.9] shrink-0" />
                  <div className="text-left min-w-0">
                    <p className="text-[30px] font-black text-[#044129] leading-none tabular-nums">
                      {dashboard.kpi.new_customer_redeemed.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[13.5px] font-semibold text-slate-700 mt-1 truncate">
                      Member Baru
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('reports')}
                  className="gratoz-press rounded-[22px] border border-[#F3E2A2] shadow-[0_8px_24px_-16px_rgba(180,120,0,0.22)] px-6 py-4 flex items-center justify-between gap-3 hover:brightness-[0.99] transition cursor-pointer"
                  style={{
                    background: 'linear-gradient(110deg, #FFFDF2 0%, #FFF7D6 100%)',
                  }}
                >
                  <div className="flex items-center gap-3.5 min-w-0 mx-auto">
                    <Star className="w-10 h-10 fill-[#FFD23F] text-[#F5B700] shrink-0 drop-shadow-2xs" />
                    <div className="text-left min-w-0">
                      <p className="text-[30px] font-black text-[#044129] leading-none tabular-nums">
                        {partnerRating > 0 ? partnerRating.toFixed(1).replace('.', ',') : '-'}
                      </p>
                      <p className="text-[13px] font-semibold text-slate-700 mt-1 truncate">
                        ({partnerReviewCount} Ulasan)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3] shrink-0" />
                </button>
              </div>

              {/* Desktop Program Aktif Full-Width Cream Strip */}
              <button
                type="button"
                onClick={() => setTab('offers')}
                className="gratoz-press w-full text-left rounded-[20px] border border-[#F3E2A2] px-6 py-3.5 flex items-center justify-between gap-4 shadow-[0_6px_18px_-14px_rgba(180,120,0,0.22)] cursor-pointer hover:brightness-[0.99] transition"
                style={{
                  background: 'linear-gradient(90deg, #FFFDF2 0%, #FFF8DE 100%)',
                }}
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <span className="w-11 h-11 rounded-2xl bg-[#FEF0C7] text-[#F59E0B] flex items-center justify-center shrink-0">
                    <Megaphone className="w-6 h-6 -rotate-12 stroke-[2.2]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[16px] font-extrabold text-slate-900 leading-tight">
                      Program Aktif
                    </p>
                    <p className="text-[13.5px] text-slate-700 truncate mt-0.5">
                      {featuredOffer
                        ? `${featuredOffer.title} – s.d. ${formatDateId(featuredOffer.ends_at)}`
                        : 'Belum ada program penawaran aktif'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`px-4 py-1.5 rounded-full text-[13px] font-extrabold ${
                      featuredOffer ? 'bg-[#D8F3DC] text-[#054A2E]' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {featuredOffer ? 'Sedang Berjalan' : 'Kosong'}
                  </span>
                  <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3]" />
                </div>
              </button>

              {/* Desktop 2-Column Workspace: Left (Quick Actions + Performa & Chart) | Right (Aktivitas Terbaru) */}
              <div className="grid grid-cols-12 gap-5 items-stretch">
                <div className="col-span-7 flex flex-col gap-4 min-w-0">
                  {/* 4 Quick Action Cards */}
                  <div className="grid grid-cols-4 gap-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (canManageOffers) setShowCreateOffer(true);
                        else showToast('Khusus pemilik mitra untuk membuat penawaran.', 'info');
                      }}
                      className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.24)] py-5 px-3 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer hover:border-emerald-300 transition"
                    >
                      <span className="relative">
                        <Ticket className="w-9 h-9 text-[#0A6A42] stroke-[1.9]" />
                        <Plus className="w-4 h-4 bg-[#0A6A42] text-white rounded-full absolute -bottom-0.5 -right-1 p-0.5 stroke-[3]" />
                      </span>
                      <span className="text-[13.5px] font-extrabold text-slate-900 leading-[1.2]">
                        Buat
                        <br />
                        Penawaran
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('offers')}
                      className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.24)] py-5 px-3 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer hover:border-emerald-300 transition"
                    >
                      <ClipboardList className="w-9 h-9 text-[#0A6A42] stroke-[1.9]" />
                      <span className="text-[13.5px] font-extrabold text-slate-900 leading-[1.2]">
                        Kelola
                        <br />
                        Penawaran
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('verify')}
                      className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.24)] py-5 px-3 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer hover:border-emerald-300 transition"
                    >
                      <QrCode className="w-9 h-9 text-[#0A6A42] stroke-[1.9]" />
                      <span className="text-[13.5px] font-extrabold text-slate-900 leading-[1.2]">
                        Scan
                        <br />
                        Voucher
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('reports')}
                      className="gratoz-press bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.24)] py-5 px-3 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer hover:border-emerald-300 transition"
                    >
                      <BarChart3 className="w-9 h-9 text-[#0A6A42] stroke-[1.9]" />
                      <span className="text-[13.5px] font-extrabold text-slate-900 leading-[1.2]">
                        Laporan &amp;
                        <br />
                        Statistik
                      </span>
                    </button>
                  </div>

                  {/* Performa 30 Hari Terakhir + Tren Klaim Voucher */}
                  <div
                    ref={perfCardRef}
                    className="flex-1 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_8px_26px_-16px_rgba(4,75,47,0.22)] p-6 grid grid-cols-12 gap-5 items-center"
                  >
                    <div className="col-span-5 space-y-4 min-w-0">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-6 h-6 text-[#0A6A42] stroke-[2.1] shrink-0" />
                        <h3 className="text-[16px] font-extrabold text-slate-900 leading-tight truncate">
                          Performa Mitra
                        </h3>
                      </div>

                      <div className="space-y-3 text-[14px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2.5 text-slate-700 font-medium truncate">
                            <Ticket className="w-5 h-5 text-[#0A6A42] stroke-[1.9] shrink-0" />
                            <span className="truncate">Klaim Voucher</span>
                          </span>
                          <span className="font-black text-[17px] text-[#044129] tabular-nums">
                            {dashboard.kpi.total_claims.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2.5 text-slate-700 font-medium truncate">
                            <CheckCircle2 className="w-5 h-5 text-[#0A6A42] stroke-[1.9] shrink-0" />
                            <span className="truncate">Digunakan</span>
                          </span>
                          <span className="font-black text-[17px] text-[#044129] tabular-nums">
                            {dashboard.kpi.redeemed_count.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2.5 text-slate-700 font-medium truncate">
                            <Users className="w-5 h-5 text-[#0A6A42] stroke-[1.9] shrink-0" />
                            <span className="truncate">Member Baru</span>
                          </span>
                          <span className="font-black text-[17px] text-[#044129] tabular-nums">
                            {dashboard.kpi.new_customer_redeemed.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2.5 text-slate-700 font-medium truncate">
                            <TrendingUp className="w-5 h-5 text-[#0A6A42] stroke-[1.9] shrink-0" />
                            <span className="truncate">Konversi</span>
                          </span>
                          <span className="font-black text-[17px] text-[#044129] tabular-nums">
                            {dashboard.kpi.redemption_rate}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 space-y-2.5 min-w-0 border-l border-slate-100 pl-5">
                      <h3 className="text-[16px] font-extrabold text-slate-900 leading-tight">
                        Tren Klaim Voucher
                      </h3>
                      <PartnerClaimsTrendChart claims={dashboard.recent_claims} variant="desktop" />
                    </div>
                  </div>
                </div>

                {/* Right: Aktivitas Terbaru Card */}
                <div className="col-span-5 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_8px_26px_-16px_rgba(4,75,47,0.22)] p-6 flex flex-col">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <h3 className="flex items-center gap-2 text-[17px] font-extrabold text-slate-900">
                      <Clock className="w-5 h-5 text-[#044B2F] stroke-[2.2]" />
                      <span>Aktivitas Terbaru</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('claims')}
                      className="inline-flex items-center gap-0.5 text-[13.5px] font-extrabold text-[#0A6A42] hover:underline cursor-pointer shrink-0"
                    >
                      <span>Lihat Semua</span>
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  {dashboard.recent_claims.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-400">
                      Belum ada aktivitas klaim atau penukaran voucher terbaru.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-center">
                      {dashboard.recent_claims.slice(0, 4).map((c) => {
                        const isUsed = c.status === 'used';
                        const isCancelled = c.status === 'cancelled' || c.status === 'no_show';
                        const iconBoxCls = isUsed
                          ? 'bg-[#E6F5EE] text-[#0A6A42]'
                          : isCancelled
                          ? 'bg-[#FFF6D1] text-[#D97706]'
                          : 'bg-[#E8F6EE] text-[#0A6A42]';
                        const headline = isUsed
                          ? 'Voucher digunakan'
                          : c.status === 'pending'
                          ? 'Reservasi menunggu konfirmasi'
                          : isCancelled
                          ? 'Voucher dibatalkan / No-Show'
                          : 'Klaim voucher baru';
                        const tsLabel = formatBizActivityTime(isUsed ? c.verified_at || c.claimed_at : c.claimed_at);

                        return (
                          <button
                            key={`act-d-${c.id}`}
                            type="button"
                            onClick={() => setTab('claims')}
                            className="w-full py-3.5 px-2 -mx-2 flex items-center gap-3.5 text-left hover:bg-emerald-50/45 rounded-2xl transition cursor-pointer"
                          >
                            <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBoxCls}`}>
                              {isUsed ? (
                                <QrCode className="w-6 h-6 stroke-[2]" />
                              ) : isCancelled ? (
                                <Star className="w-6 h-6 fill-[#F5B700] text-[#F5B700]" />
                              ) : (
                                <UserPlus className="w-6 h-6 stroke-[2]" />
                              )}
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="flex items-start justify-between gap-2">
                                <span className="text-[14px] font-extrabold text-slate-900 truncate">
                                  {headline}
                                </span>
                                <span className="text-[11.5px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
                                  {tsLabel}
                                </span>
                              </span>
                              <span className="block text-[12.5px] text-slate-600 truncate mt-0.5">
                                {c.voucher_code} • {c.offer_title} ({c.member_name})
                              </span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#0A6A42] stroke-[2.3] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Penjualan Tambahan Sukarela + Pelanggan Kembali (Compact Real Summary Bar) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-slate-500">Penjualan Tambahan Sukarela</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#0B7A4B] truncate">
                {formatRupiah(dashboard.kpi.voluntary_upsell_total)}
              </p>
              <p className="text-[10px] text-slate-500">
                Pelanggan kembali: {dashboard.kpi.returning_customer_redeemed} • No-show: {dashboard.kpi.no_show_count}
              </p>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </span>
          </div>

          {/* OW-13 Analitik Performa Penawaran Teratas */}
          {dashboard.analytics?.top_offers && dashboard.analytics.top_offers.length > 0 && (
            <div className={`bg-white border border-slate-200 space-y-3 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-5'}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  Analitik Penawaran Teratas
                </h3>
                <span className="text-[11px] font-bold text-[#0B7A4B]">Konversi Klaim → Tebus</span>
              </div>
              <div className={`grid gap-2.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
                {dashboard.analytics.top_offers.slice(0, 3).map((item) => (
                  <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <CategoryLogoBadge slug={item.category_slug} />
                      <span className="text-[11px] font-extrabold text-[#0B7A4B]">
                        {item.conversion_rate}% konversi
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 text-xs truncate">{item.title}</p>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0B7A4B] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, item.conversion_rate))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {item.claims_count} diklaim • {item.redeemed_count} ditebus
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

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

      {/* TAB: PROFIL MITRA */}
      {tab === 'profile' && photoUploadPartner && (
        <PartnerProfileSection
          partner={photoUploadPartner}
          branch={selectedBranch || photoUploadPartner.branches?.[0] || branches[0] || null}
          branches={photoUploadPartner.branches || branches}
          offers={offers}
          staffList={staffList}
          ownerEmail={user.email}
          canEdit={canManageOffers}
          uploadingPhoto={uploadingPartnerPhoto}
          onTriggerPhotoUpload={() => partnerPhotoInputRef.current?.click()}
          onSaved={loadAll}
          onNavigateTab={(target) => setTab(target)}
          onBack={() => setTab('dashboard')}
          featuredOfferSlug={featuredOffer?.slug}
        />
      )}

      {/* TAB 2: VERIFIKASI QR / KODE (KASIR) */}
      {tab === 'verify' && (
        <div key="biz-tab-verify" className={`gratoz-page-enter grid ${isMobileView ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
          <div className={`bg-white border border-slate-200 space-y-4 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-5'}`}>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Verifikasi Voucher / QR Member</h2>
              <p className="text-xs text-slate-500 mt-1">
                Masukkan kode voucher atau hasil pindai QR milik member. Sistem memvalidasi cabang, masa berlaku, dan status sekali pakai.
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
                    Voucher ini sudah kedaluwarsa dan tidak dapat ditukar.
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
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Catatan / Bukti Serah Terima Kasir (ST-05 — Opsional)
                      </label>
                      <input
                        type="text"
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        placeholder="Misal: Diserahkan di Kasir 1 sesuai benefit gratis"
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                      />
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
                <span>Setiap QR hanya dapat ditukar satu kali dan tidak berlaku setelah masa voucher habis.</span>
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
        <ManageOffersSection
          offers={offers}
          canManageOffers={canManageOffers}
          onCreateOffer={() => setShowCreateOffer(true)}
          onOpenDetail={(offer) => {
            setSelectedOfferId(offer.id);
            setTab('offer_detail');
          }}
          onChangeStatus={handleOfferStatus}
          onDeleteOffer={handleDeleteOffer}
          onOpenTrash={() => setShowTrashModal(true)}
          page={offersPage}
          pageSize={offersPageSize}
          onPageChange={setOffersPage}
          offersSectionRef={offersSectionRef}
          renderPagination={(totalItems) => (
            <PortalPagination
              page={offersPage}
              pageSize={offersPageSize}
              totalItems={totalItems}
              compact={isMobileView}
              onPageChange={(next) => {
                setOffersPage(next);
                offersSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          )}
        />
      )}

      {/* TAB 3B: DETAIL PENAWARAN */}
      {tab === 'offer_detail' && (() => {
        const activeDetailOffer = offers.find((o) => o.id === selectedOfferId) || offers[0] || null;
        if (!activeDetailOffer) return null;
        return (
          <OfferDetailPartnerView
            offer={activeDetailOffer}
            partner={photoUploadPartner}
            claims={claims}
            branches={branches}
            canManageOffers={canManageOffers}
            onRefresh={loadAll}
            onBack={() => setTab('offers')}
            onNavigateTab={(nextTab) => setTab(nextTab)}
            onOpenUsage={(oid) => {
              setSelectedOfferId(oid);
              setTab('claims');
            }}
            onOpenStats={(oid) => {
              setSelectedOfferId(oid);
              setTab('reports');
            }}
            onChangeStatus={handleOfferStatus}
          />
        );
      })()}

      {/* TAB 4: PENGGUNAAN VOUCHER */}
      {tab === 'claims' && (
        <VoucherUsageSection
          offers={offers}
          selectedOfferId={selectedOfferId}
          claims={claims}
          branches={branches}
          partner={photoUploadPartner}
          onNavigateTab={(nextTab) => setTab(nextTab)}
          onSelectOfferDetail={(offer) => {
            setSelectedOfferId(offer.id);
            setTab('offer_detail');
          }}
          onOpenStats={(oid) => {
            setSelectedOfferId(oid);
            setTab('reports');
          }}
          onOpenVerify={() => setTab('verify')}
          onReservationDecision={(vid, dec) => handleReservationDecision(vid, dec)}
        />
      )}

      {/* TAB 4B: LAPORAN & STATISTIK */}
      {tab === 'reports' && (
        <ReportsAnalyticsSection
          offers={offers}
          selectedOfferId={selectedOfferId}
          onChangeSelectedOffer={setSelectedOfferId}
          claims={claims}
          branches={branches}
          partner={photoUploadPartner}
          onNavigateTab={(nextTab) => setTab(nextTab)}
        />
      )}

      {/* TAB 5: KELOLA CABANG & PETUGAS */}
      {tab === 'branches' && (
        <ManageBranchesSection
          partner={photoUploadPartner}
          branches={branches}
          filteredBranches={filteredBranches}
          pagedBranches={pagedBranches}
          canManage={!dashboard?.permissions.is_staff}
          totalStaffCount={staffList.length}
          totalClaimsCount={dashboard?.kpi?.total_claims ?? claims.length}
          onRefresh={loadAll}
          onBack={() => setTab('dashboard')}
          onNavigateMenu={(target) => setTab(target)}
          onDeleteBranch={handleDeleteBranch}
          onOpenTrash={() => setShowTrashModal(true)}
          onOpenProfile={() => setTab('profile')}
          onOpenPerformance={() => {
            setActiveBranchId('all');
            setTab('dashboard');
          }}
          onSelectBranchPerformance={(branchId) => {
            setActiveBranchId(branchId);
            setTab('dashboard');
          }}
          branchesSectionRef={branchesSectionRef}
          searchBar={
            <PortalSearchBar
              value={branchSearch}
              onChange={setBranchSearch}
              onSubmit={() => setBranchesPage(1)}
              placeholder="Cari nama cabang, kode, atau kota..."
            />
          }
          pagination={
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
          }
          staffSection={
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0B7A4B]" />
                  Tim &amp; Hak Akses ({staffList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('staff')}
                  className="text-xs font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                >
                  Kelola Staf ›
                </button>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Atur anggota tim, peran (Admin, Operator, Viewer), cabang penugasan, dan status aktif staf di menu khusus Kelola Staf &amp; Akses.
              </p>
              <button
                type="button"
                onClick={() => setTab('staff')}
                className="gratoz-press w-full py-2.5 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-xs font-extrabold cursor-pointer"
              >
                Buka Kelola Staf &amp; Akses →
              </button>
            </div>
          }
        />
      )}

      {/* TAB: KELOLA STAF & HAK AKSES */}
      {tab === 'staff' && (
        <ManageStaffSection
          owner={user}
          partner={photoUploadPartner}
          branches={branches}
          allStaff={staffList}
          filteredStaff={filteredStaff}
          pagedStaff={pagedStaff}
          canManage={!dashboard?.permissions.is_staff}
          onRefresh={loadAll}
          onOpenProfile={() => setTab('profile')}
          staffSectionRef={staffSectionRef}
          searchBar={
            <PortalSearchBar
              value={staffSearch}
              onChange={setStaffSearch}
              onSubmit={() => setStaffPage(1)}
              placeholder="Cari nama staf, email, peran, atau cabang..."
            />
          }
          pagination={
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
          }
        />
      )}

      {/* TAB 6: PUSAT BANTUAN MITRA */}
      {tab === 'help' && (
        <BusinessHelpSection
          partner={photoUploadPartner}
          onBack={() => setTab('dashboard')}
          onNavigateTab={(nextTab) => setTab(nextTab)}
        />
      )}

      {/* WIZARD BUAT PENAWARAN BARU — 4 Langkah Sesuai Blueprint & Referensi */}
      <CreateOfferWizard
        open={showCreateOffer}
        partners={dashboard?.partners || []}
        defaultPartnerId={photoUploadPartner?.id || 0}
        branches={branches}
        onClose={() => setShowCreateOffer(false)}
        onSuccess={loadAll}
        onNavigateTab={(nextTab) => {
          setShowCreateOffer(false);
          setTab(nextTab);
        }}
      />

      <PartnerTrashModal
        open={showTrashModal}
        onClose={() => setShowTrashModal(false)}
        onRestored={loadAll}
      />

      {loading && <div className="text-xs text-slate-400">Memuat pembaruan data...</div>}
      </div>
    </div>
  );
}
