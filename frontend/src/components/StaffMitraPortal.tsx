import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Home,
  Info,
  LogOut,
  MapPin,
  Menu,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  Star,
  Store,
  Ticket,
  User as UserIcon,
  Users,
  Utensils,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { GratozLogo } from './GratozLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  BusinessDashboardResponse,
  Offer,
  PartnerBranch,
  PartnerClaim,
  User,
} from '../types/gratoz';
import { formatDateId, formatDateTimeId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

type StaffScreen =
  | 'home'
  | 'scan'
  | 'validation_result'
  | 'handover'
  | 'success'
  | 'history'
  | 'offers_info'
  | 'schedule';

interface LookupState {
  voucher: PartnerClaim;
  qr_expired: boolean;
  can_redeem: boolean;
}

interface StaffMitraPortalProps {
  user: User;
  dashboard: BusinessDashboardResponse;
  offers: Offer[];
  claims: PartnerClaim[];
  branches: PartnerBranch[];
  onRefresh: () => void;
  onExitPreview?: () => void;
}

function formatClock(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

function getTodayLabel(): string {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = new Date();
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function getHistoryBadge(status: string) {
  if (status === 'used') return { label: 'Berhasil', cls: 'bg-[#DCFCE7] text-[#044B2F]', icon: CheckCircle2 };
  if (status === 'active') return { label: 'Aktif', cls: 'bg-sky-100 text-sky-700', icon: Clock };
  if (status === 'no_show' || status === 'pending') return { label: status === 'no_show' ? 'Tidak Valid' : 'Menunggu', cls: 'bg-[#FEF08A] text-amber-950', icon: AlertCircle };
  return { label: 'Dibatalkan', cls: 'bg-rose-100 text-rose-700', icon: XCircle };
}

export function StaffMitraPortal({
  user,
  dashboard,
  offers,
  claims,
  branches,
  onRefresh,
  onExitPreview,
}: StaffMitraPortalProps) {
  const { logout, unreadNotifications, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [screen, setScreen] = useState<StaffScreen>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Scan / Validation / Handover state
  const [codeInput, setCodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookup, setLookup] = useState<LookupState | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [handoverConfirmed, setHandoverConfirmed] = useState(true);
  const [attachPhotoOpt, setAttachPhotoOpt] = useState(false);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [staffNote, setStaffNote] = useState('');
  const [upsellAmount, setUpsellAmount] = useState('0');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemedVoucher, setRedeemedVoucher] = useState<PartnerClaim | null>(null);
  const [feedbackNote, setFeedbackNote] = useState('');
  const proofInputRef = useRef<HTMLInputElement>(null);

  // History filters & modal
  const [histPeriod, setHistPeriod] = useState<'all' | 'today' | '7d'>('all');
  const [histStatus, setHistStatus] = useState<string>('all');
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<PartnerClaim | null>(null);

  const assignedBranch =
    user.staff_assignment?.branch ||
    branches.find((b) => b.id === dashboard.scoped_branch_id) ||
    branches[0] ||
    null;

  const partnerName =
    user.staff_assignment?.partner?.name ||
    dashboard.partners[0]?.name ||
    'Mitra GRATOZ';

  const branchDisplay = assignedBranch
    ? `${partnerName} – ${assignedBranch.name.replace(`${partnerName} - `, '').replace(`${partnerName} – `, '')}`
    : partnerName;

  const totalQuotaToday = offers
    .filter((o) => o.status === 'active')
    .reduce((acc, o) => acc + o.quota_total, 0);
  const remainingQuotaToday = offers
    .filter((o) => o.status === 'active')
    .reduce((acc, o) => acc + o.quota_remaining, 0);
  const usedCount = dashboard.kpi.redeemed_count;
  const uniqueMembersCount = useMemo(
    () => new Set(claims.map((c) => c.member_name)).size,
    [claims]
  );

  const filteredHistory = useMemo(() => {
    const now = Date.now();
    return claims.filter((c) => {
      if (histStatus !== 'all' && c.status !== histStatus) return false;
      if (histPeriod === 'today') {
        const d = new Date(c.claimed_at);
        const t = new Date();
        if (d.getFullYear() !== t.getFullYear() || d.getMonth() !== t.getMonth() || d.getDate() !== t.getDate()) {
          return false;
        }
      } else if (histPeriod === '7d' && now - new Date(c.claimed_at).getTime() > 7 * 86400000) {
        return false;
      }
      return true;
    });
  }, [claims, histPeriod, histStatus]);

  const handleLookup = async (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const target = (explicitCode ?? codeInput).trim();
    if (!target) {
      showToast('Masukkan kode voucher atau hasil scan QR.', 'error');
      return;
    }
    setLookingUp(true);
    try {
      const res = await apiRequest<LookupState>('/business/verify/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: target }),
      });
      setLookup(res);
      showToast(
        res.can_redeem ? 'Voucher valid dan siap digunakan!' : 'Status voucher dimuat.',
        res.can_redeem ? 'success' : 'info'
      );
    } catch (err) {
      setLookup(null);
      showToast(err instanceof Error ? err.message : 'Kode voucher tidak ditemukan.', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleProofPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachPhotoOpt(true);
    const reader = new FileReader();
    reader.onload = () => setProofPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleFinalRedeem = async () => {
    if (!lookup) return;
    if (!handoverConfirmed) {
      showToast('Centang konfirmasi bahwa manfaat telah diberikan kepada member.', 'error');
      return;
    }
    setRedeeming(true);
    try {
      const combinedNote = [
        staffNote.trim(),
        proofPreview ? '[Foto bukti dilampirkan]' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const res = await apiRequest<{ message: string; voucher: PartnerClaim }>(
        '/business/verify/redeem',
        {
          method: 'POST',
          body: JSON.stringify({
            voucher_id: lookup.voucher.id,
            voluntary_upsell_amount: Number(upsellAmount) || 0,
            verification_note: combinedNote || undefined,
          }),
        }
      );
      setRedeemedVoucher(res.voucher);
      setScreen('success');
      showToast(res.message, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memvalidasi penggunaan voucher.', 'error');
    } finally {
      setRedeeming(false);
    }
  };

  const resetScanner = () => {
    setCodeInput('');
    setLookup(null);
    setStaffNote('');
    setProofPreview(null);
    setAttachPhotoOpt(false);
    setUpsellAmount('0');
    setFeedbackNote('');
    setRedeemedVoucher(null);
    setScreen('scan');
  };

  const exportHistoryCsv = () => {
    const headers = ['Kode Voucher', 'Member', 'Penawaran', 'Cabang', 'Status', 'Waktu'];
    const rows = filteredHistory.map((c) => [
      c.voucher_code,
      c.member_name,
      c.offer_title,
      c.branch_name,
      c.status,
      c.verified_at || c.claimed_at,
    ]);
    const csv = [headers, ...rows]
      .map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gratoz-riwayat-staff-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Riwayat penggunaan diunduh (CSV).', 'success');
  };

  const matchedOfferForLookup = lookup
    ? offers.find((o) => o.id === lookup.voucher.offer_id) || null
    : null;

  const isHome = screen === 'home';

  const header = (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-1.5 min-w-0">
        {isHome ? (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Menu Staff Mitra"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5 stroke-[2.2]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (screen === 'validation_result') setScreen('scan');
              else if (screen === 'handover') setScreen('validation_result');
              else setScreen('home');
            }}
            aria-label="Kembali"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF8F2] text-[#044B2F] text-[9.5px] font-extrabold shrink-0">
            <Users className="w-3 h-3" />
            Staff Mitra
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {onExitPreview && (
          <button
            type="button"
            onClick={onExitPreview}
            className="px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[9.5px] font-bold cursor-pointer"
          >
            Owner
          </button>
        )}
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
        <div className="w-8 h-8 rounded-full bg-[#0B7A4B] text-white font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0">
          {user.avatar_url ? (
            <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
          ) : (
            user.name.charAt(0).toUpperCase()
          )}
        </div>
      </div>
    </header>
  );

  const memberOfferCard = (voucher: PartnerClaim, remainingOverride?: number) => {
    const off = offers.find((o) => o.id === voucher.offer_id);
    const isFun = voucher.category_slug === 'fun';
    const rem = remainingOverride ?? off?.quota_remaining ?? 0;
    const tot = off?.quota_total ?? 0;

    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-3">
        {/* Member Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold text-sm flex items-center justify-center shrink-0">
              {voucher.member_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-[13.5px] text-slate-900 truncate">{voucher.member_name}</p>
              <p className="font-mono text-[10.5px] font-bold text-slate-500">{voucher.voucher_code}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#EEF8F2] text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0">
            <UserIcon className="w-3 h-3" />
            {voucher.customer_segment === 'new_customer' ? 'Member Baru' : 'Member Aktif'}
          </span>
        </div>

        {/* Highlighted Offer Strip */}
        <div className="rounded-xl bg-[#EEF8F2] p-2.5 flex items-center gap-2.5">
          <div className="w-16 h-12 rounded-lg overflow-hidden bg-white shrink-0 border border-emerald-100">
            <img
              src={voucher.offer_image_url || off?.image_url || getOfferFallbackSvg(voucher.category_slug, voucher.offer_title)}
              alt={voucher.offer_title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 justify-between">
              <p className="font-extrabold text-[12.5px] text-[#044B2F] truncate">{voucher.offer_title}</p>
              <span className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold shrink-0 ${isFun ? 'bg-violet-600 text-white' : 'bg-[#0B7A4B] text-white'}`}>
                {isFun ? 'FUN' : 'FOOD'}
              </span>
            </div>
            <p className="text-[10px] font-semibold text-slate-600 truncate mt-0.5">{voucher.benefit_label}</p>
          </div>
        </div>

        {/* Key Details Table */}
        <dl className="space-y-1.5 text-[11px]">
          <div className="grid grid-cols-12 gap-1">
            <dt className="col-span-4 text-slate-500 flex items-center gap-1"><Store className="w-3.5 h-3.5 text-[#0B7A4B]" /> Cabang</dt>
            <dd className="col-span-8 font-bold text-slate-900 truncate">: {voucher.branch_name}</dd>
          </div>
          <div className="grid grid-cols-12 gap-1">
            <dt className="col-span-4 text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-[#0B7A4B]" /> Berlaku</dt>
            <dd className="col-span-8 font-semibold text-slate-800">: s.d. {formatDateId(voucher.expires_at)}</dd>
          </div>
          <div className="grid grid-cols-12 gap-1">
            <dt className="col-span-4 text-slate-500 flex items-center gap-1"><Ticket className="w-3.5 h-3.5 text-[#0B7A4B]" /> Kuota</dt>
            <dd className="col-span-8 font-bold text-[#044B2F]">: {tot} | Sisa Kuota: {rem}</dd>
          </div>
          <div className="grid grid-cols-12 gap-1">
            <dt className="col-span-4 text-slate-500 flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5 text-[#0B7A4B]" /> Batas Klaim</dt>
            <dd className="col-span-8 font-semibold text-slate-800">: {off?.claim_limit_per_member ?? 1}× per member</dd>
          </div>
        </dl>
      </div>
    );
  };

  const innerContent = (
    <div className="flex-1 flex flex-col bg-[#F7FAF8]">
      {header}

      {/* Left Slide-in Drawer */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden={!drawerOpen}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 transition-opacity duration-300 ${
              drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <aside
              className={`relative z-10 h-full w-[268px] max-w-[82%] bg-white shadow-2xl flex flex-col transition-transform duration-300 ${
                drawerOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              <div
                className="p-4 pt-4 text-white space-y-3 shrink-0"
                style={{ background: 'linear-gradient(135deg, #0D9460 0%, #044B2F 100%)' }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                  <GratozLogo dark mini />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Tutup menu"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-white/20 ring-2 ring-[#FFD23F] flex items-center justify-center font-extrabold text-lg shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-extrabold text-sm truncate">{user.name}</p>
                    <p className="text-[11px] text-emerald-100 truncate">{branchDisplay}</p>
                  </div>
                </div>
              </div>
              <nav className="flex-1 p-3 space-y-1 text-xs font-bold">
                {[
                  { key: 'home' as StaffScreen, label: 'Beranda Staff', icon: Home },
                  { key: 'scan' as StaffScreen, label: 'Scan Voucher', icon: ScanLine },
                  { key: 'history' as StaffScreen, label: 'Riwayat Penggunaan', icon: FileText },
                  { key: 'offers_info' as StaffScreen, label: 'Info Penawaran', icon: Info },
                  { key: 'schedule' as StaffScreen, label: 'Jadwal Layanan', icon: Calendar },
                ].map((it) => {
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => {
                        setScreen(it.key);
                        setDrawerOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 cursor-pointer ${
                        screen === it.key ? 'bg-[#EEF8F2] text-[#044B2F]' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#0B7A4B]" />
                      {it.label}
                    </button>
                  );
                })}
                {onExitPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onExitPreview();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-amber-800 bg-amber-50 cursor-pointer mt-2"
                  >
                    <Store className="w-4 h-4" />
                    Kembali ke Mode Owner
                  </button>
                )}
              </nav>
              <div className="p-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    setDrawerOpen(false);
                    await logout();
                  }}
                  className="w-full py-2.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar Akun
                </button>
              </div>
            </aside>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* ================= SCREEN 1: HOME OPERASIONAL ================= */}
      {screen === 'home' && (
        <div className="gratoz-page-enter space-y-3 pb-6">
          {/* Welcome Emerald Banner */}
          <section
            className="relative overflow-hidden px-3.5 pt-3.5 pb-4 text-white flex items-center gap-2.5"
            style={{ background: 'linear-gradient(122deg, #097A4B 0%, #0E9A5C 52%, #045A38 100%)' }}
          >
            <img
              src="/images/kopi-susu.jpg"
              alt=""
              className="absolute right-0 inset-y-0 w-1/3 h-full object-cover opacity-35 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#045A38] via-[#0A7B4D]/92 to-transparent pointer-events-none" />

            <div className="relative z-10 w-16 h-16 rounded-full ring-2 ring-white/80 overflow-hidden bg-white shrink-0 shadow-md">
              <img
                src={user.avatar_url || '/images/staff-mitra-hero.jpg'}
                alt={user.name}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="relative z-10 min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="text-[11px] text-emerald-100 font-semibold leading-none">Selamat Datang,</p>
                <h1 className="text-[16.5px] font-extrabold text-white truncate leading-snug">{user.name}</h1>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#044B2F] text-[10px] font-extrabold shadow-xs max-w-full">
                <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                <span className="truncate">{branchDisplay}</span>
              </div>
            </div>
            <div className="relative z-10 w-10 h-10 rounded-full bg-white/90 text-[#0B7A4B] flex items-center justify-center shrink-0 shadow">
              <Utensils className="w-5 h-5" />
            </div>
          </section>

          <div className="px-3.5 space-y-3">
            {/* Operasional Hari Ini 4 KPI Cards */}
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#044B2F]" />
                  Operasional Hari Ini
                </span>
                <span className="text-[10.5px] font-semibold text-slate-500">{getTodayLabel()}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <div className="rounded-xl bg-[#EEF8F2] p-2 text-center">
                  <Ticket className="w-4 h-4 text-[#0B7A4B] mx-auto" />
                  <p className="text-[16px] font-extrabold text-slate-950 leading-tight mt-0.5">{totalQuotaToday}</p>
                  <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Kuota Aktif</p>
                </div>
                <div className="rounded-xl bg-[#E8F5EE] p-2 text-center">
                  <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] mx-auto" />
                  <p className="text-[16px] font-extrabold text-slate-950 leading-tight mt-0.5">{usedCount}</p>
                  <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Sudah Dipakai</p>
                </div>
                <div className="rounded-xl bg-[#F0F7FF] p-2 text-center">
                  <RefreshCw className="w-4 h-4 text-[#044B2F] mx-auto" />
                  <p className="text-[16px] font-extrabold text-slate-950 leading-tight mt-0.5">{remainingQuotaToday}</p>
                  <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Sisa Kuota</p>
                </div>
                <div className="rounded-xl bg-[#FFF9E8] p-2 text-center">
                  <Users className="w-4 h-4 text-[#D97706] mx-auto" />
                  <p className="text-[16px] font-extrabold text-slate-950 leading-tight mt-0.5">{uniqueMembersCount}</p>
                  <p className="text-[8.5px] font-semibold text-slate-600 leading-tight">Member Unik</p>
                </div>
              </div>
            </section>

            {/* 2x2 Operational Quick Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={resetScanner}
                className="gratoz-press rounded-2xl p-3 text-left text-white flex items-center justify-between gap-2 shadow-md cursor-pointer"
                style={{ background: 'linear-gradient(125deg, #16A34A 0%, #0B7A4B 62%, #045A38 100%)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ScanLine className="w-6 h-6 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-extrabold leading-tight">Scan Voucher</p>
                    <p className="text-[9px] text-emerald-100 leading-snug mt-0.5">Validasi &amp; gunakan voucher member</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setScreen('history')}
                className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-6 h-6 text-[#0B7A4B] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold text-slate-900 leading-tight">Daftar Penggunaan</p>
                    <p className="text-[9px] text-slate-500 leading-snug mt-0.5">Lihat riwayat voucher hari ini</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setScreen('offers_info')}
                className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Info className="w-6 h-6 text-[#0B7A4B] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold text-slate-900 leading-tight">Info Penawaran</p>
                    <p className="text-[9px] text-slate-500 leading-snug mt-0.5">Lihat detail program yang berlaku</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setScreen('schedule')}
                className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Calendar className="w-6 h-6 text-[#0B7A4B] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold text-slate-900 leading-tight">Jadwal Layanan</p>
                    <p className="text-[9px] text-slate-500 leading-snug mt-0.5">Cek jadwal &amp; ketentuan hari ini</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </button>
            </div>

            {/* Aktivitas Terbaru */}
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#044B2F]" />
                  Aktivitas Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setScreen('history')}
                  className="text-[10.5px] font-extrabold text-[#0B7A4B] cursor-pointer hover:underline"
                >
                  Lihat Semua ›
                </button>
              </div>

              {claims.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">Belum ada aktivitas hari ini.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {claims.slice(0, 4).map((c) => {
                    const badge = getHistoryBadge(c.status);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedHistoryItem(c)}
                        className="w-full py-2 flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold text-xs flex items-center justify-center shrink-0">
                          {c.member_name.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11.5px] font-extrabold text-slate-900 truncate">{c.member_name}</p>
                          <p className="font-mono text-[9.5px] text-slate-500 truncate">{c.voucher_code}</p>
                        </div>
                        <div className="text-right text-[9.5px] text-slate-500 shrink-0 max-w-[110px]">
                          <p>{formatClock(c.verified_at || c.claimed_at)}</p>
                          <p className="truncate font-semibold text-slate-700">{c.offer_title}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Catatan Operasional */}
            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 p-3 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2 text-[10px] text-slate-700">
                <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-slate-900">Catatan Operasional</p>
                  <ul className="list-disc pl-3.5 mt-0.5 space-y-0.5 leading-snug">
                    <li>Pastikan voucher di-scan sebelum member menerima manfaat.</li>
                    <li>Layanan sesuai jadwal dan ketentuan program.</li>
                    <li>Hubungi Owner atau Tim GRATOZ jika ada kendala.</li>
                  </ul>
                </div>
              </div>
              <Store className="w-9 h-9 text-[#D9A406]/25 shrink-0" />
            </div>
          </div>
        </div>
      )}

      {/* ================= SCREEN 2: SCAN VOUCHER ================= */}
      {screen === 'scan' && (
        <div className="gratoz-page-enter flex-1 flex flex-col">
          <div
            className="px-3.5 py-3 text-white flex items-center justify-between gap-2"
            style={{ background: 'linear-gradient(120deg, #045A38 0%, #0B7A4B 100%)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ScanLine className="w-7 h-7 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-[16px] font-extrabold leading-tight">Scan Voucher</h1>
                <p className="text-[9.5px] text-emerald-100 leading-snug">
                  Arahkan kamera ke QR Voucher Member atau masukkan kode manual.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTorchOn((v) => !v);
                  showToast(torchOn ? 'Flash dimatikan.' : 'Mode flash disimulasikan.', 'info');
                }}
                aria-label="Flash"
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  torchOn ? 'bg-[#FFD23F] text-slate-950' : 'bg-white/20 text-white'
                }`}
              >
                <Zap className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => showToast('Untuk pemindaian kamera penuh, gunakan HTTPS di ponsel. Input kode manual tersedia di bawah.', 'info')}
                aria-label="Kamera"
                className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scanner Preview Area */}
          <div className="relative bg-slate-950 px-4 py-6 flex flex-col items-center justify-center gap-4 overflow-hidden">
            <img src="/images/kopi-susu.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-30 blur-[2px]" />
            <div className="relative z-10 w-52 h-52 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/20 flex flex-col items-center justify-center gap-2">
              {/* Green scanner corner brackets */}
              <span className="absolute top-2 left-2 w-7 h-7 border-t-4 border-l-4 border-[#4ADE80] rounded-tl-lg" />
              <span className="absolute top-2 right-2 w-7 h-7 border-t-4 border-r-4 border-[#4ADE80] rounded-tr-lg" />
              <span className="absolute bottom-2 left-2 w-7 h-7 border-b-4 border-l-4 border-[#4ADE80] rounded-bl-lg" />
              <span className="absolute bottom-2 right-2 w-7 h-7 border-b-4 border-r-4 border-[#4ADE80] rounded-br-lg" />
              <span className="w-[84%] h-[3px] bg-[#4ADE80] rounded-full shadow-[0_0_12px_#4ADE80] animate-pulse" />
              <QrCode className="w-16 h-16 text-white/85" />
              <span className="text-[10px] font-bold text-white/90">Siap Memindai QR</span>
            </div>

            {/* Direct Manual Lookup Input */}
            <form onSubmit={handleLookup} className="relative z-10 w-full max-w-sm flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Masukkan kode GRZ-..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-full bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={lookingUp}
                className="gratoz-press px-4 py-2.5 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
              >
                {lookingUp ? '...' : 'Cek'}
              </button>
            </form>
          </div>

          {/* Bottom Sheet Card */}
          <div className="flex-1 bg-white -mt-3 rounded-t-3xl p-4 space-y-3 shadow-xl">
            {lookup ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center ${lookup.can_redeem ? 'bg-[#16A34A] text-white' : 'bg-amber-400 text-slate-950'}`}>
                      <Check className="w-5 h-5 stroke-[3]" />
                    </span>
                    <div>
                      <p className="font-extrabold text-[14px] text-slate-900">
                        {lookup.can_redeem ? 'Voucher Valid' : 'Tidak Dapat Digunakan'}
                      </p>
                      <p className="text-[10.5px] text-slate-500">
                        {lookup.can_redeem ? 'Dapat digunakan sekarang.' : lookup.qr_expired ? 'QR sudah kedaluwarsa.' : `Status: ${lookup.voucher.status}`}
                      </p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[9.5px] font-extrabold ${lookup.can_redeem ? 'bg-[#EEF8F2] text-[#044B2F]' : 'bg-rose-100 text-rose-700'}`}>
                    {lookup.voucher.status === 'active' ? 'Belum Digunakan' : lookup.voucher.status}
                  </span>
                </div>

                {memberOfferCard(lookup.voucher)}

                <button
                  type="button"
                  disabled={!lookup.can_redeem}
                  onClick={() => setScreen('validation_result')}
                  className="gratoz-press w-full py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] disabled:opacity-45 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <CheckCircle2 className="w-4.5 h-4.5" />
                  <span>Validasi Penggunaan</span>
                </button>
              </>
            ) : (
              <div className="py-4 text-center space-y-2">
                <p className="font-extrabold text-sm text-slate-800">Masukkan atau Pindai Kode Voucher</p>
                <p className="text-xs text-slate-500">
                  Ketik kode manual (mis. <strong>GRZ-...</strong>) di kolom di atas untuk memeriksa validitas voucher member.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SCREEN 3: HASIL VALIDASI ================= */}
      {screen === 'validation_result' && lookup && (
        <div className="gratoz-page-enter p-3.5 space-y-3">
          <div
            className="rounded-2xl px-4 py-3.5 text-white flex items-center gap-3 shadow-md"
            style={{ background: 'linear-gradient(122deg, #097A4B 0%, #045A38 100%)' }}
          >
            <div className="w-11 h-11 rounded-full ring-2 ring-white flex items-center justify-center shrink-0">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
            <div>
              <h1 className="text-[16px] font-extrabold">Hasil Validasi Voucher</h1>
              <p className="text-[10px] text-emerald-100 leading-snug">
                Voucher valid dan dapat digunakan untuk mendapatkan manfaat penawaran.
              </p>
            </div>
          </div>

          {memberOfferCard(lookup.voucher)}

          <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] p-3.5 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div>
                <p className="text-[12.5px] font-extrabold text-slate-900">Konfirmasi Penggunaan Voucher</p>
                <p className="text-[10.5px] text-slate-700 leading-snug mt-0.5">
                  Apakah member ini telah menerima manfaat <strong>{lookup.voucher.offer_title}</strong> sesuai penawaran?
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('scan')}
                className="gratoz-press py-2.5 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Batal
              </button>
              <button
                type="button"
                onClick={() => setScreen('handover')}
                className="gratoz-press py-2.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Gunakan Voucher
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 p-3 flex items-center justify-between gap-2 text-[10px] text-slate-700">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-[#044B2F] shrink-0 mt-0.5" />
              <ul className="list-disc pl-3.5 space-y-0.5">
                <li>Pastikan data member dan penawaran sesuai.</li>
                <li>Tekan &ldquo;Gunakan Voucher&rdquo; setelah manfaat diberikan.</li>
                <li>Voucher yang sudah digunakan tidak dapat dipakai ulang.</li>
              </ul>
            </div>
            <Store className="w-8 h-8 text-[#0B7A4B]/20 shrink-0" />
          </div>
        </div>
      )}

      {/* ================= SCREEN 4: KONFIRMASI PENYERAHAN MANFAAT ================= */}
      {screen === 'handover' && lookup && (
        <div className="gratoz-page-enter flex-1 flex flex-col">
          <div
            className="px-4 pt-4 pb-6 text-white text-center space-y-1"
            style={{ background: 'linear-gradient(135deg, #045A38 0%, #16A34A 55%, #0B7A4B 100%)' }}
          >
            <div className="w-11 h-11 rounded-full bg-white/15 mx-auto flex items-center justify-center">
              <Utensils className="w-6 h-6" />
            </div>
            <h1 className="text-[16.5px] font-extrabold">Konfirmasi Penyerahan Manfaat</h1>
            <p className="text-[10px] text-emerald-100">
              Pastikan manfaat telah diberikan kepada member, lalu selesaikan penggunaan voucher.
            </p>
          </div>

          <div className="-mt-3 px-3.5 pb-4 space-y-3 flex-1">
            {memberOfferCard(lookup.voucher)}

            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] p-3 space-y-2 text-[11px]">
              <p className="font-extrabold text-slate-900">Konfirmasi Penggunaan</p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={handoverConfirmed}
                  onChange={(e) => setHandoverConfirmed(e.target.checked)}
                  className="accent-[#0B7A4B] w-4 h-4"
                />
                <span className="font-semibold text-slate-800">Manfaat telah diberikan kepada member.</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachPhotoOpt}
                  onChange={(e) => setAttachPhotoOpt(e.target.checked)}
                  className="accent-[#0B7A4B] w-4 h-4"
                />
                <span className="text-slate-700">Simpan foto bukti penyerahan (opsional).</span>
              </label>
            </div>

            <input ref={proofInputRef} type="file" accept="image/*" onChange={handleProofPick} className="hidden" />
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-slate-900">Foto Bukti (Opsional)</p>
                <p className="text-[9.5px] text-slate-500">Contoh: member saat menerima manfaat.</p>
              </div>
              <button
                type="button"
                onClick={() => proofInputRef.current?.click()}
                className="px-3 py-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0B7A4B] text-[10px] font-bold text-slate-600 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                {proofPreview ? 'Ganti Foto' : 'Tambah Foto'}
              </button>
            </div>

            {proofPreview && (
              <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200">
                <img src={proofPreview} alt="Bukti penyerahan" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setProofPreview(null)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-900 block">
                Catatan Petugas <span className="font-medium text-slate-500">(Opsional)</span>
              </label>
              <textarea
                rows={2}
                maxLength={200}
                value={staffNote}
                onChange={(e) => setStaffNote(e.target.value)}
                placeholder="Mis. menu diberikan sesuai ketentuan."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
              />
              <p className="text-right text-[9.5px] text-slate-400">{staffNote.length}/200</p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setScreen('validation_result')}
                className="gratoz-press py-2.5 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-extrabold cursor-pointer"
              >
                ← Batal
              </button>
              <button
                type="button"
                disabled={redeeming}
                onClick={handleFinalRedeem}
                className="gratoz-press col-span-2 py-2.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-xs font-extrabold flex flex-col items-center justify-center leading-tight shadow-md cursor-pointer"
              >
                <span>{redeeming ? 'Memproses...' : '✓ Gunakan Voucher'}</span>
                <span className="text-[9px] font-normal text-emerald-100">Selesaikan &amp; catat penggunaan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCREEN 5: VOUCHER BERHASIL DIGUNAKAN ================= */}
      {screen === 'success' && redeemedVoucher && (
        <div className="gratoz-page-enter flex-1 flex flex-col">
          <div
            className="px-4 pt-5 pb-7 text-white text-center space-y-1.5"
            style={{ background: 'linear-gradient(135deg, #045A38 0%, #16A34A 55%, #0B7A4B 100%)' }}
          >
            <div className="w-12 h-12 rounded-full ring-2 ring-white bg-white/15 mx-auto flex items-center justify-center">
              <Check className="w-7 h-7 stroke-[3]" />
            </div>
            <h1 className="text-[18px] font-extrabold">Voucher Berhasil Digunakan</h1>
            <p className="text-[10.5px] text-emerald-100">
              Terima kasih, manfaat telah diberikan kepada member.
            </p>
          </div>

          <div className="-mt-4 px-3.5 pb-5 space-y-3">
            {memberOfferCard(redeemedVoucher, Math.max(0, (matchedOfferForLookup?.quota_remaining ?? 1) - 1))}

            <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-200/70 p-3.5 flex items-center justify-between gap-2">
              <dl className="space-y-1 text-[10.5px] flex-1">
                <p className="font-extrabold text-[#044B2F] text-xs mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Detail Penggunaan
                </p>
                <div className="flex gap-1"><dt className="w-24 text-slate-500">Waktu</dt><dd className="font-bold text-slate-900">: {formatDateTimeId(redeemedVoucher.verified_at)}</dd></div>
                <div className="flex gap-1"><dt className="w-24 text-slate-500">Kode</dt><dd className="font-mono font-bold text-slate-900">: {redeemedVoucher.voucher_code}</dd></div>
                <div className="flex gap-1"><dt className="w-24 text-slate-500">Petugas</dt><dd className="font-bold text-slate-900">: {user.name}</dd></div>
              </dl>
              <div className="w-11 h-11 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] p-3 space-y-1.5">
              <p className="text-[11px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <Star className="w-4 h-4 text-[#D97706] fill-[#FFD23F]" />
                Berikan Umpan Balik (Opsional)
              </p>
              <input
                type="text"
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                placeholder="Tulis catatan singkat (opsional)"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={resetScanner}
                className="gratoz-press py-2.5 rounded-full bg-white border border-[#0B7A4B]/55 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                Scan Berikutnya
              </button>
              <button
                type="button"
                onClick={() => setScreen('home')}
                className="gratoz-press py-2.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCREEN 6: RIWAYAT PENGGUNAAN ================= */}
      {screen === 'history' && (
        <div className="gratoz-page-enter space-y-3 pb-6">
          <div
            className="px-3.5 py-3.5 text-white space-y-2"
            style={{ background: 'linear-gradient(122deg, #045A38 0%, #0E9A5C 100%)' }}
          >
            <div className="flex items-center gap-2.5">
              <Calendar className="w-8 h-8 shrink-0" />
              <div>
                <h1 className="text-[16px] font-extrabold">Riwayat Penggunaan Voucher</h1>
                <p className="text-[10px] text-emerald-100">
                  Daftar verifikasi dan penggunaan voucher yang diproses di cabang ini.
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#044B2F] text-[10px] font-extrabold">
              <MapPin className="w-3 h-3 text-[#0B7A4B]" />
              {branchDisplay}
            </div>
          </div>

          <div className="px-3.5 space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              <div className="rounded-xl bg-[#F2FBF6] border border-emerald-100 p-2 text-center">
                <ScanLine className="w-4 h-4 text-[#044B2F] mx-auto" />
                <p className="text-[16px] font-extrabold text-slate-900">{claims.length}</p>
                <p className="text-[8.5px] font-semibold text-slate-600">Total Scan</p>
              </div>
              <div className="rounded-xl bg-[#EEF8F2] border border-emerald-100 p-2 text-center">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] mx-auto" />
                <p className="text-[16px] font-extrabold text-[#044B2F]">{claims.filter((c) => c.status === 'used').length}</p>
                <p className="text-[8.5px] font-semibold text-slate-600">Berhasil</p>
              </div>
              <div className="rounded-xl bg-[#FFF9E8] border border-[#F5E3AC] p-2 text-center">
                <Clock className="w-4 h-4 text-[#D97706] mx-auto" />
                <p className="text-[16px] font-extrabold text-slate-900">{claims.filter((c) => c.status === 'pending' || c.status === 'no_show').length}</p>
                <p className="text-[8.5px] font-semibold text-slate-600">Pending/NV</p>
              </div>
              <div className="rounded-xl bg-[#FFF5F5] border border-rose-200 p-2 text-center">
                <XCircle className="w-4 h-4 text-rose-500 mx-auto" />
                <p className="text-[16px] font-extrabold text-slate-900">{claims.filter((c) => c.status === 'cancelled').length}</p>
                <p className="text-[8.5px] font-semibold text-slate-600">Dibatalkan</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={histPeriod}
                onChange={(e) => setHistPeriod(e.target.value as 'all' | 'today' | '7d')}
                className="px-3 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-800"
              >
                <option value="all">Semua Tanggal</option>
                <option value="today">Hari Ini</option>
                <option value="7d">7 Hari Terakhir</option>
              </select>
              <select
                value={histStatus}
                onChange={(e) => setHistStatus(e.target.value)}
                className="px-3 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-800"
              >
                <option value="all">Semua Status</option>
                <option value="used">Berhasil</option>
                <option value="active">Aktif</option>
                <option value="pending">Menunggu</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>

            <div className="space-y-2">
              {filteredHistory.length === 0 ? (
                <p className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
                  Tidak ada riwayat pada filter ini.
                </p>
              ) : (
                filteredHistory.map((c) => {
                  const badge = getHistoryBadge(c.status);
                  const BadgeIcon = badge.icon;
                  const isFun = c.category_slug === 'fun';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedHistoryItem(c)}
                      className="w-full bg-white rounded-2xl border border-slate-200/80 p-2.5 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold text-xs flex items-center justify-center shrink-0">
                        {c.member_name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold text-[11.5px] text-slate-900 truncate">{c.member_name}</p>
                        <p className="font-mono text-[9.5px] text-slate-500">{c.voucher_code}</p>
                      </div>
                      <div className="min-w-0 text-[9.5px] text-slate-600 max-w-[115px]">
                        <p className="flex items-center gap-1 font-bold text-slate-800 truncate">
                          {isFun ? <FunTicketsGlyph className="w-3 h-3 shrink-0" cutoutColor="#FFFFFF" /> : <FoodGlyph className="w-3 h-3 shrink-0 text-[#0B7A4B]" />}
                          <span className="truncate">{c.offer_title}</span>
                        </p>
                        <p className="flex items-center gap-1 text-slate-500">
                          <Clock className="w-3 h-3" /> {formatClock(c.verified_at || c.claimed_at)}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[8.5px] font-extrabold inline-flex items-center gap-0.5 shrink-0 ${badge.cls}`}>
                        <BadgeIcon className="w-2.5 h-2.5" />
                        {badge.label}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    </button>
                  );
                })
              )}
            </div>

            <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 p-3 flex items-center gap-2.5 text-[10px] text-slate-700">
              <Info className="w-4 h-4 text-[#044B2F] shrink-0" />
              <p>
                <strong>Detail Transaksi:</strong> Ketuk salah satu riwayat untuk melihat detail lengkap, termasuk catatan petugas.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={exportHistoryCsv}
                className="gratoz-press py-2.5 rounded-full bg-white border border-[#0B7A4B]/55 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Unduh Laporan
              </button>
              <button
                type="button"
                onClick={() => setScreen('home')}
                className="gratoz-press py-2.5 rounded-full bg-[#0B6B43] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Store className="w-4 h-4" />
                Lihat Rekap
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= INFO PENAWARAN ================= */}
      {screen === 'offers_info' && (
        <div className="gratoz-page-enter p-3.5 space-y-2.5">
          <h1 className="text-sm font-extrabold text-slate-900">Program Penawaran Aktif ({offers.length})</h1>
          {offers.map((o) => (
            <div key={o.id} className="bg-white rounded-2xl border border-slate-200/80 p-3 flex items-center gap-2.5">
              <img src={o.image_url || getOfferFallbackSvg(o.category?.slug, o.title)} alt={o.title} className="w-14 h-12 rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-xs text-slate-900 truncate">{o.title}</p>
                <p className="text-[10.5px] font-semibold text-[#0B7A4B] truncate">{o.benefit_label}</p>
                <p className="text-[9.5px] text-slate-500">Sisa: {o.quota_remaining}/{o.quota_total} • {o.time_window_label || '10:00 - 21:00'}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================= JADWAL LAYANAN ================= */}
      {screen === 'schedule' && (
        <div className="gratoz-page-enter p-3.5 space-y-2.5">
          <h1 className="text-sm font-extrabold text-slate-900">Jadwal &amp; Jam Layanan Cabang</h1>
          {branches.map((b) => (
            <div key={b.id} className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-1 text-xs">
              <p className="font-extrabold text-slate-900">{b.name}</p>
              <p className="text-slate-600 flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#0B7A4B]" /> {b.address}</p>
              <p className="text-[#044B2F] font-bold flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {b.operating_hours || '10:00 - 21:00'}</p>
            </div>
          ))}
        </div>
      )}

      {/* Detail Transaksi Modal */}
      {selectedHistoryItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 flex items-end sm:items-center justify-center`}>
            <button type="button" onClick={() => setSelectedHistoryItem(null)} className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] cursor-pointer" />
            <div className="gratoz-pop relative z-10 w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900">Detail Transaksi Voucher</h3>
                <button type="button" onClick={() => setSelectedHistoryItem(null)} className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {memberOfferCard(selectedHistoryItem)}
              {selectedHistoryItem.verification_note && (
                <p className="text-xs bg-emerald-50 border border-emerald-100 text-[#044B2F] rounded-xl p-2.5">
                  <strong>Catatan Petugas:</strong> {selectedHistoryItem.verification_note}
                </p>
              )}
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );

  if (isMobileView) return innerContent;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#EEF5F0] py-6 px-4 flex justify-center">
      <div className="max-w-[430px] w-full rounded-[32px] overflow-hidden shadow-2xl border border-slate-200 bg-[#F7FAF8] flex flex-col">
        {innerContent}
      </div>
    </div>
  );
}
