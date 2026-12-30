import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileSearch,
  FileText,
  Headphones,
  Home,
  ImagePlus,
  Info,
  LogOut,
  MapPin,
  Menu,
  MoreVertical,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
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
import { QRCodeSVG } from 'qrcode.react';
import { apiRequest } from '../api/client';
import { GratozLogo } from './GratozLogo';
import { QrCameraScanner, decodeQrFromImageFile } from './QrCameraScanner';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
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
  const { confirm } = useConfirm();
  const { showToast } = useToast();

  const [screen, setScreen] = useState<StaffScreen>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [successMenuOpen, setSuccessMenuOpen] = useState(false);

  // Scan / Validation / Handover state
  const [codeInput, setCodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookup, setLookup] = useState<LookupState | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [decodingImage, setDecodingImage] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement>(null);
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

  useEffect(() => {
    if (screen === 'scan' && isMobileView && !lookup) {
      setCameraActive(true);
    } else if (screen !== 'scan') {
      setCameraActive(false);
      setTorchOn(false);
    }
  }, [screen, isMobileView, lookup]);

  const handleQrScanned = async (decodedCode: string) => {
    setCodeInput(decodedCode);
    setCameraActive(false);
    setTorchOn(false);
    await handleLookup(undefined, decodedCode);
  };

  const handleQrImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDecodingImage(true);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        showToast('Kode QR tidak terdeteksi di foto. Pastikan QR jelas dan tidak terpotong.', 'error');
        return;
      }
      setCodeInput(decoded);
      setCameraActive(false);
      await handleLookup(undefined, decoded);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membaca gambar QR.', 'error');
    } finally {
      setDecodingImage(false);
    }
  };

  const handleTorchToggle = () => {
    if (!cameraActive) {
      showToast('Aktifkan kamera live terlebih dahulu untuk menyalakan flash.', 'info');
      return;
    }
    if (!torchSupported) {
      showToast('Perangkat atau browser ini tidak mendukung kontrol flash kamera.', 'info');
      return;
    }
    setTorchOn((v) => !v);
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
            <dd className="col-span-8 font-semibold text-slate-800">: s.d. {formatDateTimeId(voucher.expires_at)}</dd>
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
            inert={!drawerOpen}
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
                    const ok = await confirm({
                      title: 'Keluar dari Akun?',
                      description: 'Sesi kasir/staff mitra Anda akan diakhiri di perangkat ini.',
                      confirmLabel: 'Ya, Keluar',
                      cancelLabel: 'Batal',
                      tone: 'danger',
                      icon: 'logout',
                    });
                    if (!ok) return;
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
                onClick={handleTorchToggle}
                aria-label="Flash"
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition ${
                  torchOn ? 'bg-[#FFD23F] text-slate-950' : 'bg-white/20 text-white'
                }`}
              >
                <Zap className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLookup(null);
                  setCameraActive((v) => !v);
                }}
                aria-label={cameraActive ? 'Matikan kamera' : 'Aktifkan kamera'}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition ${
                  cameraActive ? 'bg-[#4ADE80] text-[#053C26]' : 'bg-white/20 text-white'
                }`}
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scanner Preview Area */}
          <div className="relative bg-slate-950 px-4 py-5 flex flex-col items-center justify-center gap-3 overflow-hidden">
            <img src="/images/kopi-susu.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-25 blur-[2px]" />

            <div className="relative z-10 w-[238px] h-[238px] rounded-2xl bg-slate-900 overflow-hidden border border-white/25 shadow-xl flex flex-col items-center justify-center">
              {cameraActive ? (
                <QrCameraScanner
                  active={cameraActive}
                  torchOn={torchOn}
                  onScan={handleQrScanned}
                  onTorchSupported={setTorchSupported}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-white/10 backdrop-blur-xs text-white px-4 text-center">
                  <QrCode className="w-16 h-16 text-white/85" />
                  <span className="text-[11px] font-bold text-white/95">
                    {lookup ? 'QR Terbaca — Siap Validasi' : 'Kamera Dijeda'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLookup(null);
                      setCameraActive(true);
                    }}
                    className="gratoz-press mt-1 px-3.5 py-1.5 rounded-full bg-[#4ADE80] text-[#053C26] text-[11px] font-extrabold cursor-pointer"
                  >
                    {lookup ? 'Pindai QR Lain' : 'Buka Kamera'}
                  </button>
                </div>
              )}

              {/* Green scanner corner brackets & animated sweeping laser overlay */}
              <span className="gratoz-scan-bracket pointer-events-none absolute top-2.5 left-2.5 w-7 h-7 border-t-4 border-l-4 border-[#65E619] rounded-tl-lg" />
              <span className="gratoz-scan-bracket pointer-events-none absolute top-2.5 right-2.5 w-7 h-7 border-t-4 border-r-4 border-[#65E619] rounded-tr-lg" />
              <span className="gratoz-scan-bracket pointer-events-none absolute bottom-2.5 left-2.5 w-7 h-7 border-b-4 border-l-4 border-[#65E619] rounded-bl-lg" />
              <span className="gratoz-scan-bracket pointer-events-none absolute bottom-2.5 right-2.5 w-7 h-7 border-b-4 border-r-4 border-[#65E619] rounded-br-lg" />
              {cameraActive && (
                <span aria-hidden="true" className="gratoz-scan-laser inset-x-5" />
              )}
            </div>

            {/* Hidden Native Camera / Gallery QR Decoder (works even on HTTP LAN) */}
            <input
              ref={qrFileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleQrImagePick}
              className="hidden"
            />
            <button
              type="button"
              disabled={decodingImage}
              onClick={() => qrFileInputRef.current?.click()}
              className="relative z-10 gratoz-press inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/35 text-white text-[11px] font-bold backdrop-blur-xs cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{decodingImage ? 'Membaca QR...' : 'Foto / Upload QR dari Galeri'}</span>
            </button>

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
                <p className="font-extrabold text-sm text-slate-800">Pindai QR atau Masukkan Kode Voucher</p>
                <p className="text-xs text-slate-500">
                  Arahkan kamera ke QR voucher member, pilih <strong>Foto / Upload QR</strong>, atau ketik kode <strong>GRZ-...</strong> di kolom atas.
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

  const renderDesktopMemberOfferCards = (voucher: PartnerClaim, remainingVal: number, totalVal: number) => {
    const isFunOffer = voucher.category_slug === 'fun';
    return (
      <div className="space-y-4 min-w-0">
        {/* Member Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.18)] px-5 py-4 flex items-center gap-4">
          <div className="w-[68px] h-[68px] rounded-2xl bg-emerald-100 text-[#044B2F] font-black text-2xl flex items-center justify-center shrink-0 border border-emerald-200/70">
            {voucher.member_name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[20px] font-black text-slate-900 truncate leading-tight">
              {voucher.member_name}
            </p>
            <p className="font-mono text-[13.5px] font-bold text-slate-600 mt-0.5 truncate">
              {voucher.voucher_code}
            </p>
          </div>
          <span className="h-12 w-px bg-slate-200 shrink-0" aria-hidden="true" />
          <div className="space-y-1.5 text-[12.5px] font-semibold text-slate-700 shrink-0">
            <p className="flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              <span>
                {voucher.customer_segment === 'new_customer'
                  ? 'Member Baru'
                  : 'Member Aktif'}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Star className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              <span>Diklaim {formatDateId(voucher.claimed_at)}</span>
            </p>
          </div>
        </div>

        {/* Offer Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.18)] overflow-hidden">
          <div className="bg-[#EEF8F2] border-b border-emerald-100 px-5 py-3 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2.5 min-w-0">
              {isFunOffer ? (
                <FunTicketsGlyph className="w-5 h-5 shrink-0" cutoutColor="#EEF8F2" />
              ) : (
                <FoodGlyph className="w-5 h-5 shrink-0 text-[#0B7A4B]" />
              )}
              <span className="text-[17px] font-black text-slate-900 truncate">
                {voucher.offer_title}
              </span>
            </span>
            <span
              className={`px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase shrink-0 ${
                isFunOffer
                  ? 'bg-violet-100 text-violet-800'
                  : 'bg-[#DCFCE7] text-[#054A2E]'
              }`}
            >
              {isFunOffer ? 'FUN' : 'FOOD'}
            </span>
          </div>

          <dl className="p-5 space-y-2.5 text-[13.5px]">
            <div className="grid grid-cols-[132px_14px_1fr] gap-1 items-start">
              <dt className="flex items-center gap-2 text-slate-600 font-medium">
                <Store className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                <span>Cabang</span>
              </dt>
              <span className="text-slate-400">:</span>
              <dd className="font-bold text-slate-900">{voucher.branch_name}</dd>
            </div>
            <div className="grid grid-cols-[132px_14px_1fr] gap-1 items-start">
              <dt className="flex items-center gap-2 text-slate-600 font-medium">
                <Calendar className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                <span>Berlaku</span>
              </dt>
              <span className="text-slate-400">:</span>
              <dd className="font-semibold text-slate-800">
                s.d. {formatDateTimeId(voucher.expires_at)}
              </dd>
            </div>
            <div className="grid grid-cols-[132px_14px_1fr] gap-1 items-start">
              <dt className="flex items-center gap-2 text-slate-600 font-medium">
                <Ticket className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                <span>Jenis Manfaat</span>
              </dt>
              <span className="text-slate-400">:</span>
              <dd className="font-semibold text-slate-800">{voucher.benefit_label}</dd>
            </div>
            <div className="grid grid-cols-[132px_14px_1fr] gap-1 items-start">
              <dt className="flex items-center gap-2 text-slate-600 font-medium">
                <Ticket className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                <span>Total Kuota</span>
              </dt>
              <span className="text-slate-400">:</span>
              <dd className="font-bold text-slate-900">
                <span className="text-[#044B2F]">{totalVal}</span>
                <span className="mx-2.5 text-slate-300">|</span>
                <span className="font-medium text-slate-600">Sisa Kuota :</span>{' '}
                <span className="text-[#0B7A4B]">{remainingVal}</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  };

  const renderDesktopFocusedSubHeader = () => (
    <div className="bg-white border-b border-slate-100">
      <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="shrink-0">
            <GratozLogo compact />
          </Link>
          <span className="px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#053C26] text-xs font-extrabold shrink-0">
            Business
          </span>
          <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Users className="w-4.5 h-4.5" />
            </span>
            <span className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
              Staff Mitra
            </span>
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSuccessMenuOpen((v) => !v)}
            aria-label="Menu opsi"
            className="w-9 h-9 rounded-full hover:bg-slate-100 text-[#044B2F] flex items-center justify-center cursor-pointer transition"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          {successMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Tutup menu opsi"
                onClick={() => setSuccessMenuOpen(false)}
                className="fixed inset-0 z-20 cursor-default"
              />
              <div className="gratoz-dropdown absolute right-0 top-10 z-30 w-52 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 text-xs font-bold text-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setSuccessMenuOpen(false);
                    resetScanner();
                  }}
                  className="w-full px-3.5 py-2 hover:bg-emerald-50 flex items-center gap-2 text-left cursor-pointer"
                >
                  <ScanLine className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Scan Voucher Berikutnya
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessMenuOpen(false);
                    setScreen('history');
                  }}
                  className="w-full px-3.5 py-2 hover:bg-emerald-50 flex items-center gap-2 text-left cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Riwayat Penggunaan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessMenuOpen(false);
                    setScreen('home');
                  }}
                  className="w-full px-3.5 py-2 hover:bg-emerald-50 flex items-center gap-2 text-left cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Kembali ke Beranda
                </button>
                {onExitPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMenuOpen(false);
                      onExitPreview();
                    }}
                    className="w-full px-3.5 py-2 hover:bg-amber-50 text-amber-800 flex items-center gap-2 text-left cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    Kembali ke Mode Owner
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (screen === 'handover' && lookup) {
    const remQuota = matchedOfferForLookup?.quota_remaining ?? 0;
    const totQuota = matchedOfferForLookup?.quota_total ?? 0;

    return (
      <div className="gratoz-page-enter flex-1 bg-[#F7FAF8] min-h-[calc(100vh-4rem)] flex flex-col">
        {renderDesktopFocusedSubHeader()}

        {/* Full-Width Emerald Wave Handover Banner */}
        <section
          className="relative overflow-hidden text-white py-6 px-6"
          style={{
            background:
              'linear-gradient(112deg, #067343 0%, #098F4F 46%, #0EA859 78%, #16B95E 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 160"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 0H280C180 62 104 102 0 144V0Z" fill="#4ADE80" fillOpacity="0.28" />
            <path d="M0 54C110 80 185 118 270 160H0V54Z" fill="#045A38" fillOpacity="0.34" />
            <path d="M890 160C985 104 1085 60 1200 22V160H890Z" fill="#22C55E" fillOpacity="0.36" />
            <path d="M1010 160C1085 120 1142 94 1200 72V160H1010Z" fill="#A3E635" fillOpacity="0.48" />
          </svg>

          <div className="relative z-10 max-w-4xl mx-auto flex items-center justify-center gap-6">
            {/* Spark rays + Serving Cloche on Hand SVG + Spark rays */}
            <div className="flex items-center gap-2 shrink-0">
              <svg width="26" height="44" viewBox="0 0 26 44" fill="none" className="text-[#D9F99D]" aria-hidden="true">
                <path d="M22 10L8 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M20 22H4" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M22 34L8 39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
              <svg width="78" height="68" viewBox="0 0 84 72" fill="none" aria-hidden="true" className="drop-shadow-[0_6px_14px_rgba(2,63,39,0.28)]">
                {/* Cloche lid knob + dome + rim */}
                <circle cx="42" cy="12" r="4.5" stroke="#FFFFFF" strokeWidth="3.5" fill="none" />
                <path d="M17 40C17 25.5 28 16 42 16C56 16 67 25.5 67 40" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
                <line x1="12" y1="41" x2="72" y2="41" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
                {/* Serving hand */}
                <path
                  d="M14 55C18 49 24 47 32 49L44 52C48 53 50 57 47 59L38 59C35 59 33 57 30 57L20 57L62 49C65.5 48.2 69 50.8 68.2 54.4C67.5 57.4 64.5 59.5 61 60.4L34 66C29 67 23.5 66.2 19 63.6L14 60.5"
                  stroke="#FFFFFF"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
              <svg width="26" height="44" viewBox="0 0 26 44" fill="none" className="text-[#D9F99D]" aria-hidden="true">
                <path d="M4 10L18 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M6 22H22" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M4 34L18 39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>

            <span className="h-[62px] w-px bg-[#D9F99D]/70 shrink-0" aria-hidden="true" />

            <div className="space-y-1 min-w-0">
              <h1 className="text-[31px] font-black leading-tight tracking-tight text-white">
                Konfirmasi Penyerahan Manfaat
              </h1>
              <p className="text-[14.5px] font-medium text-emerald-50/95">
                Pastikan manfaat telah diberikan kepada member, lalu selesaikan penggunaan voucher.
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Handover Body */}
        <div className="max-w-5xl w-full mx-auto px-6 py-6 space-y-5">
          <div className="grid grid-cols-2 gap-5 items-start">
            {renderDesktopMemberOfferCards(lookup.voucher, remQuota, totQuota)}

            {/* Right: Combined Confirmation + Proof Photo + Staff Note Card */}
            <div className="bg-white rounded-2xl border border-[#F3E2A2] shadow-[0_6px_18px_-12px_rgba(15,23,42,0.16)] overflow-hidden">
              {/* Top Cream Checkbox Section */}
              <div className="bg-[#FFF9E8] px-5 py-4 space-y-3 border-b border-[#F3E2A2]/75">
                <div className="flex items-center gap-2.5 text-[18px] font-black text-slate-900">
                  <Calendar className="w-6 h-6 text-[#EAB308] shrink-0" />
                  <span>Konfirmasi Penggunaan</span>
                </div>

                <label className="flex items-center gap-3 cursor-pointer text-[14px] font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={handoverConfirmed}
                    onChange={(e) => setHandoverConfirmed(e.target.checked)}
                    className="accent-[#0B7A4B] w-5 h-5 rounded shrink-0"
                  />
                  <span>Manfaat telah diberikan kepada member.</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer text-[14px] font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={attachPhotoOpt}
                    onChange={(e) => setAttachPhotoOpt(e.target.checked)}
                    className="accent-[#0B7A4B] w-5 h-5 rounded shrink-0"
                  />
                  <span>Simpan foto bukti penyerahan (opsional).</span>
                </label>
              </div>

              {/* Bottom Proof Photo + Notes Section */}
              <div className="bg-[#FFFCF0]/50 px-5 py-4 space-y-4">
                <input ref={proofInputRef} type="file" accept="image/*" onChange={handleProofPick} className="hidden" />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Camera className="w-6 h-6 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-extrabold text-slate-900 leading-tight">
                        Foto Bukti <span className="font-semibold text-slate-700 text-[13px]">(Opsional)</span>
                      </p>
                      <p className="text-[12px] text-slate-600 mt-0.5">
                        Contoh: member saat menerima manfaat.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => proofInputRef.current?.click()}
                    className="gratoz-press px-5 py-3 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0B7A4B] bg-white flex flex-col items-center justify-center gap-1 text-slate-700 cursor-pointer shrink-0 transition min-w-[116px]"
                  >
                    <ImagePlus className="w-5 h-5 text-slate-600" />
                    <span className="text-[12px] font-extrabold">{proofPreview ? 'Ganti Foto' : 'Tambah Foto'}</span>
                  </button>
                </div>

                {proofPreview && (
                  <div className="relative h-28 rounded-2xl overflow-hidden border border-slate-200">
                    <img src={proofPreview} alt="Bukti penyerahan" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setProofPreview(null)}
                      aria-label="Hapus foto bukti"
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white shadow flex items-center justify-center text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[14.5px] font-extrabold text-slate-900 block">
                    Catatan Petugas <span className="font-semibold text-slate-700 text-[13px]">(Opsional)</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={staffNote}
                    onChange={(e) => setStaffNote(e.target.value)}
                    placeholder="Tulis catatan, misalnya: menu diberikan sesuai ketentuan."
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-300/90 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] resize-none"
                  />
                  <p className="text-right text-[11.5px] font-semibold text-slate-500">
                    {staffNote.length} / 200
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 2-Button Full-Width Action Bar */}
          <div className="grid grid-cols-2 gap-5 pt-1">
            <button
              type="button"
              onClick={() => setScreen('validation_result')}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[2px] border-[#0B7A4B]/70 text-[#044B2F] text-[17px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer transition"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.8]" />
              <span>Batal</span>
            </button>

            <button
              type="button"
              disabled={redeeming}
              onClick={handleFinalRedeem}
              className="gratoz-press py-2.5 px-6 rounded-full bg-[#0B6B43] hover:bg-[#065233] disabled:opacity-60 text-white inline-flex items-center justify-center gap-3 shadow-md cursor-pointer transition"
            >
              <span className="w-9 h-9 rounded-full border-2 border-white flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 stroke-[3]" />
              </span>
              <span className="text-left leading-tight">
                <span className="block text-[17px] font-extrabold">
                  {redeeming ? 'Memproses...' : 'Gunakan Voucher'}
                </span>
                <span className="block text-[12px] font-medium text-emerald-100">
                  Selesaikan &amp; catat penggunaan
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'success' && redeemedVoucher) {
    const remQuota = Math.max(0, (matchedOfferForLookup?.quota_remaining ?? 1) - 1);
    const totQuota = matchedOfferForLookup?.quota_total ?? 0;

    return (
      <div className="gratoz-page-enter flex-1 bg-[#F7FAF8] min-h-[calc(100vh-4rem)] flex flex-col">
        {renderDesktopFocusedSubHeader()}

        {/* Full-Width Emerald Wave Success Banner */}
        <section
          className="relative overflow-hidden text-white pt-7 pb-10 px-6"
          style={{
            background:
              'linear-gradient(112deg, #067343 0%, #098F4F 44%, #0B9A51 74%, #067A44 100%)',
          }}
        >
          {/* Decorative Left & Right Wave Arcs */}
          <svg
            viewBox="0 0 1200 180"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0 0H320C210 68 125 112 0 154V0Z"
              fill="#4ADE80"
              fillOpacity="0.28"
            />
            <path
              d="M0 36C125 60 220 112 310 180H0V36Z"
              fill="#045A38"
              fillOpacity="0.35"
            />
            <path
              d="M840 180C940 112 1060 66 1200 32V180H840Z"
              fill="#22C55E"
              fillOpacity="0.38"
            />
            <path
              d="M950 180C1045 128 1125 94 1200 72V180H950Z"
              fill="#A3E635"
              fillOpacity="0.45"
            />
            {/* Gentle arched bottom curve */}
            <path
              d="M0 158Q600 118 1200 158V180H0V158Z"
              fill="#F7FAF8"
            />
          </svg>

          <div className="relative z-10 max-w-4xl mx-auto flex items-center justify-center gap-6">
            {/* Spark rays + Check circle + Spark rays */}
            <div className="flex items-center gap-2.5 shrink-0">
              <svg width="26" height="44" viewBox="0 0 26 44" fill="none" className="text-[#D9F99D]" aria-hidden="true">
                <path d="M22 10L8 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M20 22H4" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M22 34L8 39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
              <div className="w-[74px] h-[74px] rounded-full border-[5px] border-white bg-white/10 flex items-center justify-center shadow-[0_8px_22px_rgba(2,63,39,0.28)]">
                <Check className="w-10 h-10 text-white stroke-[3.4]" />
              </div>
              <svg width="26" height="44" viewBox="0 0 26 44" fill="none" className="text-[#D9F99D]" aria-hidden="true">
                <path d="M4 10L18 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M6 22H22" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M4 34L18 39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>

            <span className="h-[66px] w-px bg-white/40 shrink-0" aria-hidden="true" />

            <div className="space-y-1 min-w-0">
              <h1 className="text-[32px] font-black leading-tight tracking-tight text-white">
                Voucher Berhasil Digunakan
              </h1>
              <p className="text-[15px] font-medium text-emerald-50/95">
                Terima kasih, manfaat telah diberikan kepada member.
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Receipt Content */}
        <div className="max-w-5xl w-full mx-auto px-6 -mt-3 pb-10 space-y-5 relative z-10">
          <div className="grid grid-cols-2 gap-5 items-start">
            {renderDesktopMemberOfferCards(redeemedVoucher, remQuota, totQuota)}

            {/* Right Column: Detail Penggunaan + Umpan Balik */}
            <div className="space-y-4 min-w-0">
              {/* Mint Detail Penggunaan Card */}
              <div className="bg-[#EEF8F2] rounded-2xl border border-[#CEEBD9] shadow-[0_6px_18px_-12px_rgba(4,75,47,0.16)] p-5 flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-center gap-2 text-[17px] font-black text-slate-900">
                    <Calendar className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    <span>Detail Penggunaan</span>
                  </div>
                  <dl className="space-y-2 text-[13px]">
                    <div className="grid grid-cols-[126px_12px_1fr] gap-1 items-start">
                      <dt className="text-slate-700 font-medium">Waktu Penggunaan</dt>
                      <span className="text-slate-400">:</span>
                      <dd className="font-bold text-slate-900">
                        {formatDateTimeId(redeemedVoucher.verified_at || redeemedVoucher.claimed_at)}
                      </dd>
                    </div>
                    <div className="grid grid-cols-[126px_12px_1fr] gap-1 items-start">
                      <dt className="text-slate-700 font-medium">Kode Voucher</dt>
                      <span className="text-slate-400">:</span>
                      <dd className="font-mono font-bold text-slate-900">
                        {redeemedVoucher.voucher_code}
                      </dd>
                    </div>
                    <div className="grid grid-cols-[126px_12px_1fr] gap-1 items-start">
                      <dt className="text-slate-700 font-medium">Petugas</dt>
                      <span className="text-slate-400">:</span>
                      <dd className="font-bold text-slate-900">
                        {user.name}
                        {assignedBranch?.branch_code ? ` (${assignedBranch.branch_code})` : ''}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Perforated Green Voucher Check Stamp SVG */}
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 64 64"
                  fill="none"
                  className="shrink-0 drop-shadow-[0_6px_12px_rgba(22,163,74,0.28)]"
                  aria-hidden="true"
                >
                  <path
                    d="M8 12C8 9.8 9.8 8 12 8H18C18.8 10.6 21.2 12 24 12C26.8 12 29.2 10.6 30 8H34C34.8 10.6 37.2 12 40 12C42.8 12 45.2 10.6 46 8H52C54.2 8 56 9.8 56 12V52C56 54.2 54.2 56 52 56H46C45.2 53.4 42.8 52 40 52C37.2 52 34.8 53.4 34 56H30C29.2 53.4 26.8 52 24 52C21.2 52 18.8 53.4 18 56H12C9.8 56 8 54.2 8 52V12Z"
                    fill="#16A34A"
                  />
                  <path
                    d="M21 32.5L28.5 40L43.5 24.5"
                    stroke="#FFFFFF"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Warm Cream Feedback Card */}
              <div className="bg-[#FFF9E8] rounded-2xl border border-[#F3E2A2] p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-white border-2 border-[#F5B700] flex items-center justify-center shrink-0 mt-0.5">
                    <Star className="w-4.5 h-4.5 text-[#EAB308] fill-[#FFD23F]" />
                  </div>
                  <div>
                    <p className="text-[16px] font-black text-slate-900 leading-tight">
                      Berikan Umpan Balik <span className="font-semibold text-slate-600 text-[13.5px]">(Opsional)</span>
                    </p>
                    <p className="text-[12px] text-slate-600 mt-0.5 leading-snug">
                      Catat informasi singkat, misalnya: layanan, catatan, atau masukan member.
                    </p>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Tulis catatan (opsional)"
                  className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200/90 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] resize-none"
                />
              </div>
            </div>
          </div>

          {/* Bottom 2-Button Full-Width Action Bar */}
          <div className="grid grid-cols-2 gap-5 pt-2">
            <button
              type="button"
              onClick={resetScanner}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[2px] border-[#0B7A4B]/70 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer transition"
            >
              <ScanLine className="w-5 h-5" />
              <span>Scan Voucher Berikutnya</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="gratoz-press py-3.5 px-6 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-md cursor-pointer transition"
            >
              <Home className="w-5 h-5" />
              <span>Kembali ke Beranda</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const partnerLogo =
    dashboard.partners[0]?.logo_url ||
    dashboard.partners[0]?.cover_url ||
    '/images/ayam-geprek.jpg';
  const partnerStatus = dashboard.partners[0]?.status || 'active';
  const partnerVerified = partnerStatus === 'active';
  const partnerBadge =
    partnerStatus === 'pending'
      ? { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-900' }
      : partnerStatus === 'suspended'
      ? { label: 'Ditangguhkan', cls: 'bg-rose-100 text-rose-800' }
      : { label: 'Mitra Terverifikasi', cls: 'bg-[#FFD23F] text-[#053C26]' };

  const desktopSidebarItems: Array<{
    key: string;
    label: string;
    icon: typeof Home;
    active?: boolean;
    onClick?: () => void;
    to?: string;
  }> = [
    { key: 'home', label: 'Beranda', icon: Home, active: screen === 'home', onClick: () => setScreen('home') },
    {
      key: 'scan',
      label: 'Scan Voucher',
      icon: ScanLine,
      active: screen === 'scan' || screen === 'validation_result' || screen === 'handover' || screen === 'success',
      onClick: resetScanner,
    },
    { key: 'history', label: 'Riwayat Penggunaan', icon: FileText, active: screen === 'history', onClick: () => setScreen('history') },
    { key: 'offers', label: 'Penawaran', icon: Ticket, active: screen === 'offers_info', onClick: () => setScreen('offers_info') },
    { key: 'schedule', label: 'Jadwal Layanan', icon: Calendar, active: screen === 'schedule', onClick: () => setScreen('schedule') },
    { key: 'offers_info', label: 'Info Penawaran', icon: Info, onClick: () => setScreen('offers_info') },
    { key: 'help', label: 'Bantuan & Komunikasi', icon: Headphones, to: '/help' },
    { key: 'settings', label: 'Pengaturan', icon: Settings, to: '/account' },
  ];

  const avatarPalette = [
    'bg-emerald-100 text-[#054A2E]',
    'bg-amber-100 text-amber-800',
    'bg-sky-100 text-sky-800',
    'bg-violet-100 text-violet-800',
  ];

  return (
    <div className="flex-1 bg-[#F7FAF8] min-h-[calc(100vh-4rem)]">
      {/* Slide-in Drawer (shared with mobile/desktop hamburger) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            inert={!drawerOpen}
            className={`fixed inset-0 z-50 transition-opacity duration-300 ${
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
              className={`relative z-10 h-full w-[276px] max-w-[82%] bg-white shadow-2xl flex flex-col transition-transform duration-300 ${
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
                {desktopSidebarItems.map((it) => {
                  const Icon = it.icon;
                  if (it.to) {
                    return (
                      <Link
                        key={it.key}
                        to={it.to}
                        onClick={() => setDrawerOpen(false)}
                        className="w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-slate-700 hover:bg-slate-50"
                      >
                        <Icon className="w-4 h-4 text-[#0B7A4B]" />
                        {it.label}
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => {
                        it.onClick?.();
                        setDrawerOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 cursor-pointer ${
                        it.active ? 'bg-[#EEF8F2] text-[#044B2F]' : 'text-slate-700 hover:bg-slate-50'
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
                    const ok = await confirm({
                      title: 'Keluar dari Akun?',
                      description: 'Sesi kasir/staff mitra Anda akan diakhiri di perangkat ini.',
                      confirmLabel: 'Ya, Keluar',
                      cancelLabel: 'Batal',
                      tone: 'danger',
                      icon: 'logout',
                    });
                    if (!ok) return;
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
          document.body
        )}

      <div className="max-w-7xl mx-auto px-6 pt-3.5 pb-8 space-y-4">
        {/* Desktop Sub-Header: ≡ GRATOZ [Business] | (icon) Staff Mitra */}
        <div className="flex items-center justify-between gap-4 pb-1">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Menu Staff Mitra"
              className="w-9 h-9 -ml-1 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 stroke-[2.3]" />
            </button>
            <Link to="/" className="shrink-0">
              <GratozLogo compact />
            </Link>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#053C26] text-xs font-extrabold shrink-0">
              Business
            </span>
            <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Users className="w-4.5 h-4.5" />
              </span>
              <h1 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
                Staff Mitra
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="gratoz-press px-4 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 text-[#044B2F] text-xs font-extrabold cursor-pointer transition"
              >
                Kembali ke Mode Owner
              </button>
            )}
          </div>
        </div>

        {/* Desktop 2-Column Workspace */}
        <div className="grid grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
          {/* Left Business Staff Sidebar */}
          <aside className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4 space-y-4 sticky top-20">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="relative shrink-0">
                <div className="w-[54px] h-[54px] rounded-full bg-slate-100 ring-2 ring-slate-200 overflow-hidden">
                  <img
                    src={partnerLogo}
                    alt={partnerName}
                    className="w-full h-full object-cover"
                  />
                </div>
                {partnerVerified && (
                  <span className="w-4 h-4 rounded-full bg-[#0B7A4B] border-2 border-white flex items-center justify-center absolute -bottom-0.5 -right-0.5">
                    <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                  </span>
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-extrabold text-[15px] text-slate-900 truncate leading-tight">
                  {partnerName}
                </p>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${partnerBadge.cls}`}>
                  {partnerVerified && (
                    <CheckCircle2 className="w-3 h-3 fill-[#0A6A42] text-white" />
                  )}
                  {partnerBadge.label}
                </span>
              </div>
            </div>

            <nav className="space-y-1" aria-label="Menu Staff Mitra">
              {desktopSidebarItems.map((it) => {
                const Icon = it.icon;
                const cls = `w-full px-3.5 py-2.5 rounded-full text-[13.5px] font-bold flex items-center gap-3 transition cursor-pointer ${
                  it.active
                    ? 'bg-[#0B6B43] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-emerald-50/70'
                }`;
                if (it.to) {
                  return (
                    <Link key={it.key} to={it.to} className={cls}>
                      <Icon className="w-[19px] h-[19px] text-[#0A6A42] shrink-0" />
                      <span className="truncate">{it.label}</span>
                    </Link>
                  );
                }
                return (
                  <button key={it.key} type="button" onClick={it.onClick} className={cls}>
                    <Icon
                      className={`w-[19px] h-[19px] shrink-0 ${
                        it.active ? 'text-white' : 'text-[#0A6A42]'
                      }`}
                    />
                    <span className="truncate">{it.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Main Content */}
          <div className="space-y-4 min-w-0">
            {screen === 'home' ? (
              <div className="gratoz-page-enter space-y-4">
                {/* Wide Greeting Hero Banner using staff-mitra-hero.jpg with Smooth Alpha Feather */}
                <section
                  className="relative overflow-hidden rounded-[24px] min-h-[154px] text-white flex items-center shadow-[0_14px_30px_-16px_rgba(4,75,47,0.48)]"
                  style={{
                    background:
                      'linear-gradient(108deg, #067346 0%, #0A8B53 45%, #16A34A 76%, #0D6E43 100%)',
                  }}
                >
                  {/* Right-side ambient cafe photo softly feathered via CSS mask */}
                  <img
                    src="/images/staff-mitra-hero.jpg"
                    alt=""
                    aria-hidden="true"
                    className="absolute right-0 inset-y-0 w-[56%] h-full object-cover object-center pointer-events-none opacity-90"
                    style={{
                      WebkitMaskImage:
                        'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 36%, rgba(0,0,0,1) 72%)',
                      maskImage:
                        'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 36%, rgba(0,0,0,1) 72%)',
                    }}
                  />

                  {/* Left Portrait Cutout Circle */}
                  <div className="relative z-10 h-[154px] w-[178px] shrink-0 overflow-hidden">
                    <div
                      className="w-full h-full bg-white/95 rounded-r-[88px] overflow-hidden shadow-lg"
                      style={{
                        borderRight: '4px solid rgba(255,255,255,0.65)',
                      }}
                    >
                      <img
                        src={user.avatar_url || '/images/staff-mitra-hero.jpg'}
                        alt={user.name}
                        className="w-full h-full object-cover"
                        style={{
                          objectPosition: user.avatar_url ? 'center 20%' : '66% 24%',
                        }}
                      />
                    </div>
                  </div>

                  {/* Center Greeting Copy */}
                  <div className="relative z-10 px-6 py-4 flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0">
                        <p className="text-[24px] font-black leading-[1.12] tracking-tight text-white">
                          Selamat Datang,
                        </p>
                        <h2 className="text-[28px] font-black leading-[1.14] tracking-tight text-white truncate">
                          {user.name}
                        </h2>
                      </div>
                      <svg
                        width="34"
                        height="38"
                        viewBox="0 0 36 42"
                        fill="none"
                        className="text-[#FFD23F] shrink-0 mt-1"
                        aria-hidden="true"
                      >
                        <path d="M12 6L6 18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                        <path d="M24 12L12 22" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                        <path d="M28 26L15 30" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                      </svg>
                    </div>

                    <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#044B2F] text-[13px] font-extrabold shadow-md max-w-full">
                      <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{branchDisplay}</span>
                    </div>
                  </div>

                  {/* Right Utensils Badge */}
                  <div className="relative z-10 mr-7 w-[64px] h-[64px] rounded-full bg-white text-[#0B7A4B] shadow-lg flex items-center justify-center shrink-0">
                    <Utensils className="w-8 h-8 stroke-[2.2]" />
                  </div>
                </section>

                {/* Middle Row: Operasional + 2x2 Actions | Aktivitas Terbaru */}
                <div className="grid grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-4 items-start">
                  {/* Left Sub-Column */}
                  <div className="space-y-3.5 min-w-0">
                    {/* Operasional Hari Ini */}
                    <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[16px] text-slate-900 flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-[#0B7A4B]" />
                          Operasional Hari Ini
                        </span>
                        <span className="text-[12.5px] font-semibold text-slate-700 shrink-0">
                          {getTodayLabel()}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2.5">
                        <div className="rounded-2xl bg-[#EBF7F0] px-2.5 py-3 text-center">
                          <Ticket className="w-6 h-6 text-[#0B7A4B] mx-auto stroke-[1.9]" />
                          <p className="text-[22px] font-black text-slate-950 leading-none mt-1.5 tabular-nums">
                            {totalQuotaToday}
                          </p>
                          <p className="text-[10.5px] font-semibold text-slate-700 leading-tight mt-1">
                            Kuota Hari Ini
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#F0FAF4] px-2.5 py-3 text-center">
                          <CheckCircle2 className="w-6 h-6 text-[#0B7A4B] mx-auto stroke-[1.9]" />
                          <p className="text-[22px] font-black text-slate-950 leading-none mt-1.5 tabular-nums">
                            {usedCount}
                          </p>
                          <p className="text-[10.5px] font-semibold text-slate-700 leading-tight mt-1">
                            Sudah Digunakan
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#F2F7FA] px-2.5 py-3 text-center">
                          <RefreshCw className="w-6 h-6 text-[#044B2F] mx-auto stroke-[1.9]" />
                          <p className="text-[22px] font-black text-slate-950 leading-none mt-1.5 tabular-nums">
                            {remainingQuotaToday}
                          </p>
                          <p className="text-[10.5px] font-semibold text-slate-700 leading-tight mt-1">
                            Sisa Kuota
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#FFF8E4] px-2.5 py-3 text-center">
                          <Users className="w-6 h-6 text-[#D97706] mx-auto stroke-[1.9]" />
                          <p className="text-[22px] font-black text-slate-950 leading-none mt-1.5 tabular-nums">
                            {uniqueMembersCount}
                          </p>
                          <p className="text-[10.5px] font-semibold text-slate-700 leading-tight mt-1">
                            Member Unik
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* 2x2 Quick Operational Cards */}
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={resetScanner}
                        className="gratoz-press rounded-2xl p-3.5 text-left text-white flex items-center justify-between gap-2.5 shadow-md cursor-pointer transition"
                        style={{ background: 'linear-gradient(125deg, #16A34A 0%, #0B7A4B 62%, #045A38 100%)' }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ScanLine className="w-8 h-8 shrink-0 stroke-[2.1]" />
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-extrabold leading-tight">Scan Voucher</p>
                            <p className="text-[11px] text-emerald-50/95 leading-snug mt-0.5">
                              Validasi &amp; gunakan voucher member
                            </p>
                          </div>
                        </div>
                        <span className="w-6 h-6 rounded-full bg-white text-[#044B2F] flex items-center justify-center shrink-0">
                          <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setScreen('history')}
                        className="gratoz-press bg-[#F3FBF6] hover:bg-[#E7F6ED] rounded-2xl border border-emerald-100 shadow-2xs p-3.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-7 h-7 text-[#0B7A4B] shrink-0 stroke-[2]" />
                          <div className="min-w-0">
                            <p className="text-[14px] font-extrabold text-slate-900 leading-tight">Daftar Penggunaan</p>
                            <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                              Lihat riwayat voucher hari ini
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setScreen('offers_info')}
                        className="gratoz-press bg-[#F3FBF6] hover:bg-[#E7F6ED] rounded-2xl border border-emerald-100 shadow-2xs p-3.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Info className="w-7 h-7 text-[#0B7A4B] shrink-0 stroke-[2]" />
                          <div className="min-w-0">
                            <p className="text-[14px] font-extrabold text-slate-900 leading-tight">Info Penawaran</p>
                            <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                              Lihat detail program yang berlaku
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setScreen('schedule')}
                        className="gratoz-press bg-[#F3FBF6] hover:bg-[#E7F6ED] rounded-2xl border border-emerald-100 shadow-2xs p-3.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Calendar className="w-7 h-7 text-[#0B7A4B] shrink-0 stroke-[2]" />
                          <div className="min-w-0">
                            <p className="text-[14px] font-extrabold text-slate-900 leading-tight">Jadwal Layanan</p>
                            <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                              Cek jadwal &amp; ketentuan hari ini
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* Right Sub-Column: Aktivitas Terbaru */}
                  <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-2.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                      <h2 className="text-[16px] font-extrabold text-slate-900 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-[#0B7A4B]" />
                        Aktivitas Terbaru
                      </h2>
                      <button
                        type="button"
                        onClick={() => setScreen('history')}
                        className="inline-flex items-center gap-0.5 text-[12.5px] font-extrabold text-[#044B2F] hover:text-[#0B7A4B] cursor-pointer"
                      >
                        <span>Lihat Semua</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {claims.length === 0 ? (
                      <p className="py-10 text-center text-xs text-slate-400">
                        Belum ada aktivitas hari ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {claims.slice(0, 4).map((c, idx) => {
                          const badge = getHistoryBadge(c.status);
                          const BadgeIcon = badge.icon;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setSelectedHistoryItem(c)}
                              className="w-full py-2.5 px-1.5 flex items-center gap-3 text-left hover:bg-emerald-50/35 rounded-xl transition cursor-pointer"
                            >
                              <span
                                className={`w-10 h-10 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0 ${
                                  avatarPalette[idx % avatarPalette.length]
                                }`}
                              >
                                {c.member_name.charAt(0).toUpperCase()}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-extrabold text-slate-900 truncate">
                                  {c.member_name}
                                </p>
                                <p className="font-mono text-[11px] font-semibold text-slate-500 truncate">
                                  {c.voucher_code}
                                </p>
                              </div>
                              <div className="min-w-0 text-[11px] text-slate-600 max-w-[138px]">
                                <p className="flex items-center gap-1 font-semibold text-slate-700">
                                  <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                                  <span>{formatClock(c.verified_at || c.claimed_at)}</span>
                                </p>
                                <p className="flex items-center gap-1 text-slate-600 truncate">
                                  <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                                  <span className="truncate">{c.offer_title}</span>
                                </p>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 ${badge.cls}`}>
                                <BadgeIcon className="w-3.5 h-3.5" />
                                <span>{badge.label}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* Bottom Full-Width Cream Catatan Operasional */}
                <div className="rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full border-2 border-[#EAB308] bg-white flex items-center justify-center shrink-0 mt-0.5">
                      <Info className="w-4.5 h-4.5 text-[#C27803]" />
                    </div>
                    <div className="text-[12.5px] text-slate-800">
                      <p className="font-extrabold text-[14px] text-slate-900">Catatan Operasional:</p>
                      <ul className="list-disc pl-4 mt-0.5 space-y-0.5 leading-snug text-slate-700">
                        <li>Pastikan voucher di-scan sebelum member menerima manfaat.</li>
                        <li>Layanan sesuai jadwal dan ketentuan program.</li>
                        <li>Hubungi Owner atau Tim GRATOZ jika ada kendala.</li>
                      </ul>
                    </div>
                  </div>
                  <Store className="w-16 h-16 text-[#D9A406]/25 shrink-0 mr-2" />
                </div>
              </div>
            ) : screen === 'scan' ? (
              <div className="gratoz-page-enter space-y-4">
                {/* Desktop Emerald Wave Banner: Scan Voucher */}
                <section
                  className="relative overflow-hidden rounded-[24px] px-7 py-4.5 min-h-[104px] text-white flex items-center justify-between gap-4 shadow-[0_12px_28px_-16px_rgba(4,75,47,0.52)]"
                  style={{
                    background:
                      'linear-gradient(112deg, #035A38 0%, #097A4B 48%, #119D5F 78%, #1CB86E 100%)',
                  }}
                >
                  <svg
                    viewBox="0 0 960 120"
                    fill="none"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M520 120C670 84 810 88 960 22V120H520Z"
                      fill="#4ADE80"
                      fillOpacity="0.28"
                    />
                    <path
                      d="M720 120C820 96 900 72 960 44V120H720Z"
                      fill="#FFD23F"
                      fillOpacity="0.95"
                    />
                  </svg>

                  <div className="relative z-10 flex items-center gap-4 min-w-0">
                    <ScanLine className="w-12 h-12 text-white shrink-0 stroke-[2]" />
                    <div className="min-w-0">
                      <h2 className="text-[30px] font-black leading-[1.08] tracking-tight text-white">
                        Scan Voucher
                      </h2>
                      <p className="text-[14px] text-emerald-50/95 font-medium mt-0.5 truncate">
                        Arahkan kamera ke QR Voucher Member untuk validasi penggunaan.
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleTorchToggle}
                      aria-label="Flash"
                      className={`gratoz-press w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer transition shadow-sm ${
                        torchOn
                          ? 'bg-[#FFD23F] border-white text-[#053C26]'
                          : 'bg-emerald-900/45 border-white/80 text-white hover:bg-white/20'
                      }`}
                    >
                      <Zap className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookup(null);
                        setCameraActive((v) => !v);
                      }}
                      aria-label={cameraActive ? 'Matikan kamera' : 'Aktifkan kamera'}
                      className={`gratoz-press w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer transition shadow-sm ${
                        cameraActive
                          ? 'bg-[#4ADE80] border-white text-[#053C26]'
                          : 'bg-emerald-900/45 hover:bg-white/20 border-white/80 text-white'
                      }`}
                    >
                      <Camera className="w-5 h-5" />
                    </button>
                  </div>
                </section>

                {/* 2-Column Main Scanner Workspace */}
                <div className="grid grid-cols-12 gap-5 items-stretch">
                  {/* Left: Phone QR Scanner Preview / Live Webcam + Manual Lookup Input */}
                  <div className="col-span-5 relative overflow-hidden rounded-[28px] bg-slate-900 min-h-[456px] p-5 flex flex-col items-center justify-between gap-3.5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.4)]">
                    <img
                      src="/images/staff-mitra-hero.jpg"
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-[3px] opacity-55 pointer-events-none select-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-b from-amber-950/25 via-transparent to-slate-950/65 pointer-events-none"
                    />

                    {/* Live Webcam OR Mockup Smartphone Display */}
                    <div className="relative z-10 flex-1 flex items-center justify-center w-full py-1">
                      {cameraActive ? (
                        <div className="relative w-full max-w-[340px] aspect-square rounded-[26px] overflow-hidden border-[3px] border-[#65E619]/80 shadow-[0_24px_50px_rgba(0,0,0,0.45)] bg-slate-950">
                          <QrCameraScanner
                            active={cameraActive}
                            torchOn={torchOn}
                            onScan={handleQrScanned}
                            onTorchSupported={setTorchSupported}
                          />
                          <span className="gratoz-scan-bracket pointer-events-none absolute top-3 left-3 w-9 h-9 border-t-4 border-l-4 border-[#65E619] rounded-tl-xl" />
                          <span className="gratoz-scan-bracket pointer-events-none absolute top-3 right-3 w-9 h-9 border-t-4 border-r-4 border-[#65E619] rounded-tr-xl" />
                          <span className="gratoz-scan-bracket pointer-events-none absolute bottom-3 left-3 w-9 h-9 border-b-4 border-l-4 border-[#65E619] rounded-bl-xl" />
                          <span className="gratoz-scan-bracket pointer-events-none absolute bottom-3 right-3 w-9 h-9 border-b-4 border-r-4 border-[#65E619] rounded-br-xl" />
                          <span aria-hidden="true" className="gratoz-scan-laser inset-x-6" />
                        </div>
                      ) : (
                        <div className="relative w-[224px] bg-white rounded-[30px] border-[6px] border-slate-950 shadow-[0_24px_50px_rgba(0,0,0,0.45)] px-4 pt-3 pb-4 flex flex-col items-center text-center gap-2">
                          <span className="gratoz-scan-bracket absolute -top-3 -left-4 w-10 h-10 border-t-[5px] border-l-[5px] border-[#65E619] rounded-tl-2xl pointer-events-none" />
                          <span className="gratoz-scan-bracket absolute -top-3 -right-4 w-10 h-10 border-t-[5px] border-r-[5px] border-[#65E619] rounded-tr-2xl pointer-events-none" />
                          <span className="gratoz-scan-bracket absolute -bottom-3 -left-4 w-10 h-10 border-b-[5px] border-l-[5px] border-[#65E619] rounded-bl-2xl pointer-events-none" />
                          <span className="gratoz-scan-bracket absolute -bottom-3 -right-4 w-10 h-10 border-b-[5px] border-r-[5px] border-[#65E619] rounded-br-2xl pointer-events-none" />

                          <div className="w-12 h-1.5 rounded-full bg-slate-900/80 mb-0.5" />
                          <div className="inline-flex flex-col items-center leading-none">
                            <span className="font-black text-[18px] tracking-tight text-[#044B2F]">
                              GRATOZ
                            </span>
                            <svg width="62" height="7" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
                              <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
                            </svg>
                          </div>
                          <p className="text-[11px] font-extrabold text-slate-900">Voucher Member</p>

                          <div className="relative p-2 bg-white rounded-xl border border-slate-100">
                            <QRCodeSVG
                              value={lookup?.voucher.voucher_code || codeInput.trim() || 'GRATOZ-SCAN-READY'}
                              size={128}
                              level="M"
                            />
                            <span
                              aria-hidden="true"
                              className="gratoz-scan-laser -inset-x-4"
                            />
                          </div>

                          <p className="font-mono text-[10.5px] font-extrabold text-slate-800 tracking-wide truncate max-w-full">
                            {lookup?.voucher.voucher_code || codeInput.trim() || 'GRZ-VCH-READY'}
                          </p>

                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[10.5px] font-extrabold max-w-full truncate">
                            <FoodGlyph className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {lookup?.voucher.offer_title || 'Siap Memindai QR'}
                            </span>
                          </span>

                          <p className="text-[9.5px] font-semibold text-slate-500 leading-tight">
                            {lookup
                              ? `Berlaku s.d. ${formatDateTimeId(lookup.voucher.expires_at)}`
                              : 'Arahkan kode QR ke dalam bingkai'}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Live Camera & Upload QR Action Row */}
                    <div className="relative z-10 flex items-center gap-2 flex-wrap justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setLookup(null);
                          setCameraActive((v) => !v);
                        }}
                        className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#4ADE80] hover:bg-[#22C55E] text-[#053C26] text-[11px] font-extrabold cursor-pointer shadow-sm"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{cameraActive ? 'Tutup Kamera' : 'Aktifkan Kamera'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={decodingImage}
                        onClick={() => qrFileInputRef.current?.click()}
                        className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/35 text-white text-[11px] font-bold backdrop-blur-xs cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{decodingImage ? 'Membaca QR...' : 'Upload Foto QR'}</span>
                      </button>
                    </div>
                    <input
                      ref={qrFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQrImagePick}
                      className="hidden"
                    />

                    {/* Manual Code Lookup Input */}
                    <form onSubmit={handleLookup} className="relative z-10 w-full flex items-center gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={codeInput}
                          onChange={(e) => setCodeInput(e.target.value)}
                          placeholder="Masukkan kode GRZ-..."
                          className="w-full pl-10 pr-3 py-2.5 rounded-full bg-white text-xs font-mono font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none shadow-md"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={lookingUp}
                        className="gratoz-press px-5 py-2.5 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-[#053C26] text-xs font-extrabold cursor-pointer shrink-0 shadow-md transition"
                      >
                        {lookingUp ? '...' : 'Cek'}
                      </button>
                    </form>
                  </div>

                  {/* Right: Validation Status + Member + Offer Info + CTA */}
                  <div className="col-span-7 flex flex-col gap-3.5 justify-between">
                    {lookup ? (
                      <>
                        {/* Status Banner Card */}
                        <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] px-6 py-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-4 min-w-0">
                            <span
                              className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                                lookup.can_redeem
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-amber-400 text-slate-950'
                              }`}
                            >
                              <Check className="w-7 h-7 stroke-[3]" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="text-[22px] font-black text-[#044129] leading-tight">
                                {lookup.can_redeem ? 'Voucher Valid' : 'Tidak Dapat Digunakan'}
                              </h3>
                              <p className="text-[14px] font-medium text-slate-600">
                                {lookup.can_redeem
                                  ? 'Dapat digunakan sekarang.'
                                  : lookup.qr_expired
                                  ? 'QR sudah kedaluwarsa.'
                                  : `Status voucher: ${lookup.voucher.status}`}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-4 py-1.5 rounded-full text-[13px] font-extrabold shrink-0 ${
                              lookup.can_redeem
                                ? 'bg-[#DCFCE7] text-[#054A2E]'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {lookup.voucher.status === 'active'
                              ? 'Belum Digunakan'
                              : lookup.voucher.status}
                          </span>
                        </div>

                        {/* Member Card */}
                        <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] px-6 py-4 flex items-center gap-5">
                          <div className="flex items-center gap-4 flex-1 min-w-0">
                            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#044B2F] font-black text-xl flex items-center justify-center shrink-0 ring-2 ring-emerald-200/70">
                              {lookup.voucher.member_name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[18px] font-black text-slate-900 truncate">
                                {lookup.voucher.member_name}
                              </p>
                              <p className="font-mono text-[13px] font-bold text-slate-600 truncate">
                                {lookup.voucher.voucher_code}
                              </p>
                            </div>
                          </div>

                          <span className="h-12 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                          <div className="space-y-1.5 text-[13.5px] font-semibold text-slate-800 shrink-0 min-w-[180px]">
                            <p className="flex items-center gap-2">
                              <UserIcon className="w-4 h-4 text-[#0A6A42] shrink-0" />
                              <span>
                                {lookup.voucher.customer_segment === 'new_customer'
                                  ? 'Member Baru'
                                  : 'Member Aktif'}
                              </span>
                            </p>
                            <p className="flex items-center gap-2 text-slate-600">
                              <Star className="w-4 h-4 text-[#0A6A42] shrink-0" />
                              <span>Klaim {formatDateId(lookup.voucher.claimed_at)}</span>
                            </p>
                          </div>
                        </div>

                        {/* Offer & Quota Details Card */}
                        <div className="flex-1 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] px-6 py-5 flex flex-col justify-center">
                          <dl className="space-y-3.5 text-[15px]">
                            <div className="grid grid-cols-12 items-center gap-2">
                              <dt className="col-span-4 text-slate-700 font-semibold flex items-center gap-2.5">
                                {lookup.voucher.category_slug === 'fun' ? (
                                  <FunTicketsGlyph className="w-5 h-5 shrink-0" cutoutColor="#FFFFFF" />
                                ) : (
                                  <Utensils className="w-5 h-5 text-[#0A6A42] shrink-0" />
                                )}
                                <span>Penawaran</span>
                              </dt>
                              <dd className="col-span-8 font-black text-slate-900 truncate">
                                : {lookup.voucher.offer_title}
                              </dd>
                            </div>
                            <div className="grid grid-cols-12 items-center gap-2">
                              <dt className="col-span-4 text-slate-700 font-semibold flex items-center gap-2.5">
                                <Store className="w-5 h-5 text-[#0A6A42] shrink-0" />
                                <span>Cabang</span>
                              </dt>
                              <dd className="col-span-8 font-bold text-slate-800 truncate">
                                : {lookup.voucher.branch_name}
                              </dd>
                            </div>
                            <div className="grid grid-cols-12 items-center gap-2">
                              <dt className="col-span-4 text-slate-700 font-semibold flex items-center gap-2.5">
                                <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                                <span>Berlaku</span>
                              </dt>
                              <dd className="col-span-8 font-bold text-slate-800 truncate">
                                : s.d. {formatDateTimeId(lookup.voucher.expires_at)}
                              </dd>
                            </div>
                            <div className="grid grid-cols-12 items-center gap-2">
                              <dt className="col-span-4 text-slate-700 font-semibold flex items-center gap-2.5">
                                <Ticket className="w-5 h-5 text-[#0A6A42] shrink-0" />
                                <span>Kuota</span>
                              </dt>
                              <dd className="col-span-8 font-semibold text-slate-800 flex items-center gap-4">
                                <span>
                                  : <strong className="font-black text-slate-950">{matchedOfferForLookup?.quota_total ?? 0}</strong>
                                </span>
                                <span className="h-4 w-px bg-slate-300" aria-hidden="true" />
                                <span>
                                  Sisa Kuota:{' '}
                                  <strong className="font-black text-[#044129]">
                                    {matchedOfferForLookup?.quota_remaining ?? 0}
                                  </strong>
                                </span>
                              </dd>
                            </div>
                          </dl>
                        </div>

                        {/* Large Glossy Validate CTA */}
                        <button
                          type="button"
                          disabled={!lookup.can_redeem}
                          onClick={() => setScreen('validation_result')}
                          className="gratoz-press w-full py-4 rounded-full text-white text-[20px] font-black flex items-center justify-center gap-3 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.65)] disabled:opacity-45 cursor-pointer transition"
                          style={{
                            background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                          }}
                        >
                          <CheckCircle2 className="w-7 h-7 stroke-[2.4]" />
                          <span>Validasi Penggunaan</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Ready State Card */}
                        <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] px-6 py-5 flex items-center gap-4">
                          <span className="w-12 h-12 rounded-full bg-[#EBF7F0] text-[#0A6A42] flex items-center justify-center shrink-0">
                            <QrCode className="w-6 h-6" />
                          </span>
                          <div>
                            <h3 className="text-[20px] font-black text-[#044129] leading-tight">
                              Siap Memvalidasi Voucher
                            </h3>
                            <p className="text-[13.5px] text-slate-600 mt-0.5">
                              Masukkan kode <strong>GRZ-...</strong> di kolom kiri atau klik klaim aktif di bawah untuk pengecekan cepat.
                            </p>
                          </div>
                        </div>

                        {/* Quick-pick Active Claims */}
                        <div className="flex-1 bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.18)] p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-[14.5px] font-extrabold text-slate-900">
                              Klaim Aktif Siap Diverifikasi
                            </h4>
                            <span className="text-[12px] font-bold text-[#0A6A42]">
                              {claims.filter((c) => c.status === 'active').length} aktif
                            </span>
                          </div>
                          {claims.filter((c) => c.status === 'active').length === 0 ? (
                            <p className="py-10 text-center text-xs text-slate-400">
                              Belum ada klaim voucher berstatus aktif saat ini.
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-100">
                              {claims
                                .filter((c) => c.status === 'active')
                                .slice(0, 4)
                                .map((c, idx) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                      setCodeInput(c.voucher_code);
                                      handleLookup(undefined, c.voucher_code);
                                    }}
                                    className="w-full py-2.5 px-2 -mx-2 flex items-center gap-3 text-left hover:bg-emerald-50/45 rounded-xl transition cursor-pointer"
                                  >
                                    <span
                                      className={`w-9 h-9 rounded-full font-extrabold text-xs flex items-center justify-center shrink-0 ${
                                        avatarPalette[idx % avatarPalette.length]
                                      }`}
                                    >
                                      {c.member_name.charAt(0).toUpperCase()}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[13.5px] font-extrabold text-slate-900 truncate">
                                        {c.member_name}
                                      </p>
                                      <p className="text-[11.5px] text-slate-500 truncate">
                                        {c.offer_title} • <span className="font-mono font-bold text-slate-700">{c.voucher_code}</span>
                                      </p>
                                    </div>
                                    <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[11px] font-extrabold shrink-0">
                                      Cek ›
                                    </span>
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled
                          className="w-full py-4 rounded-full text-white text-[19px] font-black flex items-center justify-center gap-3 opacity-45 cursor-not-allowed"
                          style={{
                            background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                          }}
                        >
                          <CheckCircle2 className="w-6 h-6 stroke-[2.4]" />
                          <span>Validasi Penggunaan</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : screen === 'validation_result' && lookup ? (
              <div className="gratoz-page-enter space-y-4">
                {/* Emerald Wave Hero Banner: Hasil Validasi Voucher */}
                <section
                  className="relative overflow-hidden rounded-[24px] px-7 py-5 min-h-[112px] text-white flex items-center gap-6 shadow-[0_12px_28px_-16px_rgba(4,75,47,0.52)]"
                  style={{
                    background:
                      'linear-gradient(112deg, #03693E 0%, #098A4E 50%, #16A34A 82%, #22C55E 100%)',
                  }}
                >
                  <svg
                    viewBox="0 0 960 120"
                    fill="none"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path d="M0 0H260C190 42 100 72 0 112V0Z" fill="#023F27" fillOpacity="0.28" />
                    <path
                      d="M520 120C680 76 815 92 960 18V120H520Z"
                      fill="#4ADE80"
                      fillOpacity="0.34"
                    />
                  </svg>

                  <div className="relative z-10 w-[70px] h-[70px] rounded-full border-[4px] border-white flex items-center justify-center shrink-0 shadow-md">
                    <Check className="w-10 h-10 text-white stroke-[3.2]" />
                  </div>
                  <span className="relative z-10 h-[62px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                  <div className="relative z-10 min-w-0 space-y-0.5">
                    <h2 className="text-[31px] font-black leading-[1.08] tracking-tight text-white">
                      Hasil Validasi Voucher
                    </h2>
                    <p className="text-[14.5px] text-emerald-50/95 font-medium">
                      Voucher valid dan dapat digunakan untuk mendapatkan manfaat penawaran.
                    </p>
                  </div>
                </section>

                {/* 2-Column Main Content Grid */}
                <div className="grid grid-cols-12 gap-5 items-start">
                  {/* Left: Member + Offer + Details Card */}
                  <div className="col-span-7 bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-6 space-y-5">
                    {/* Member Header */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-[74px] h-[74px] rounded-2xl bg-emerald-100 text-[#044B2F] font-black text-3xl flex items-center justify-center shrink-0 ring-2 ring-emerald-200/60">
                          {lookup.voucher.member_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-[22px] font-black text-slate-900 truncate leading-tight">
                            {lookup.voucher.member_name}
                          </h3>
                          <p className="font-mono text-[14px] font-bold text-slate-700 truncate">
                            {lookup.voucher.voucher_code}
                          </p>
                          <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-600 pt-0.5">
                            <Star className="w-4 h-4 fill-[#16A34A] text-[#16A34A] shrink-0" />
                            <span>Klaim {formatDateId(lookup.voucher.claimed_at)}</span>
                          </p>
                        </div>
                      </div>
                      <span className="px-4 py-1.5 rounded-full bg-[#EEF8F2] border border-emerald-200/80 text-[#054A2E] text-[13px] font-extrabold inline-flex items-center gap-1.5 shrink-0">
                        <UserIcon className="w-4 h-4" />
                        <span>
                          {lookup.voucher.customer_segment === 'new_customer'
                            ? 'Member Baru'
                            : 'Member Aktif'}
                        </span>
                      </span>
                    </div>

                    {/* Highlighted Mint Offer Strip */}
                    <div className="rounded-2xl bg-[#EBF7F0] border border-emerald-100 p-3 flex items-center gap-4">
                      <div className="w-[116px] h-[74px] rounded-xl overflow-hidden bg-white border border-emerald-100 shrink-0 shadow-2xs">
                        <img
                          src={
                            lookup.voucher.offer_image_url ||
                            matchedOfferForLookup?.image_url ||
                            getOfferFallbackSvg(
                              lookup.voucher.category_slug,
                              lookup.voucher.offer_title
                            )
                          }
                          alt={lookup.voucher.offer_title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-2 text-[18px] font-black text-slate-900 truncate">
                          {lookup.voucher.category_slug === 'fun' ? (
                            <FunTicketsGlyph className="w-5 h-5 shrink-0" cutoutColor="#EBF7F0" />
                          ) : (
                            <FoodGlyph className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          )}
                          <span className="truncate">{lookup.voucher.offer_title}</span>
                        </p>
                        <p className="text-[13px] font-semibold text-slate-700 truncate">
                          {lookup.voucher.benefit_label}
                        </p>
                      </div>
                    </div>

                    {/* Details List */}
                    <dl className="space-y-3 text-[14px]">
                      <div className="grid grid-cols-12 items-center gap-2">
                        <dt className="col-span-5 text-slate-700 font-semibold flex items-center gap-2.5">
                          <Store className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Mitra / Cabang</span>
                        </dt>
                        <dd className="col-span-7 font-bold text-slate-900 truncate">
                          : {lookup.voucher.branch_name}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 items-center gap-2">
                        <dt className="col-span-5 text-slate-700 font-semibold flex items-center gap-2.5">
                          <Calendar className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Periode Berlaku</span>
                        </dt>
                        <dd className="col-span-7 font-bold text-slate-900 truncate">
                          : s.d. {formatDateTimeId(lookup.voucher.expires_at)}
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 items-center gap-2">
                        <dt className="col-span-5 text-slate-700 font-semibold flex items-center gap-2.5">
                          <Ticket className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Kuota</span>
                        </dt>
                        <dd className="col-span-7 font-semibold text-slate-900 flex items-center gap-3">
                          <span>
                            :{' '}
                            <strong className="font-black">
                              {matchedOfferForLookup?.quota_total ?? 0}
                            </strong>
                          </span>
                          <span className="h-4 w-px bg-slate-300" aria-hidden="true" />
                          <span>
                            Sisa Kuota:{' '}
                            <strong className="font-black text-[#044129]">
                              {matchedOfferForLookup?.quota_remaining ?? 0}
                            </strong>
                          </span>
                        </dd>
                      </div>
                      <div className="grid grid-cols-12 items-center gap-2">
                        <dt className="col-span-5 text-slate-700 font-semibold flex items-center gap-2.5">
                          <RefreshCw className="w-5 h-5 text-[#0A6A42] shrink-0" />
                          <span>Batas Penggunaan</span>
                        </dt>
                        <dd className="col-span-7 font-bold text-slate-900 truncate">
                          : {matchedOfferForLookup?.claim_limit_per_member ?? 1} kali per member
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Right Column: Confirmation Box + Staff Notes */}
                  <div className="col-span-5 space-y-4">
                    {/* Cream Confirmation Card */}
                    <div className="rounded-[24px] bg-[#FFFBEB] border border-[#F3E2A2] shadow-2xs p-6 space-y-5">
                      <div className="flex items-start gap-3.5">
                        <span className="w-11 h-11 rounded-full border-[3px] border-[#F59E0B] bg-white text-[#F59E0B] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-6 h-6 stroke-[3]" />
                        </span>
                        <div className="space-y-1">
                          <h3 className="text-[19px] font-black text-slate-900 leading-tight">
                            Konfirmasi Penggunaan Voucher
                          </h3>
                          <p className="text-[13.5px] text-slate-700 leading-snug">
                            Apakah member ini telah menerima manfaat{' '}
                            <strong className="text-slate-950">
                              {lookup.voucher.offer_title}
                            </strong>{' '}
                            sesuai penawaran?
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setScreen('scan')}
                          className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-slate-50 border-[1.5px] border-[#0A6A42]/65 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                        >
                          <XCircle className="w-5 h-5" />
                          <span>Batal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreen('handover')}
                          className="gratoz-press py-3 px-4 rounded-full text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_18px_-6px_rgba(11,122,75,0.6)] cursor-pointer transition"
                          style={{
                            background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 65%, #045A38 100%)',
                          }}
                        >
                          <CheckCircle2 className="w-5 h-5" />
                          <span>Gunakan Voucher</span>
                        </button>
                      </div>
                    </div>

                    {/* Soft Mint Catatan untuk Staf */}
                    <div className="relative overflow-hidden rounded-[24px] bg-[#EAF7EF] border border-emerald-200/80 p-5 space-y-2.5">
                      <h4 className="text-[17px] font-black text-slate-900 flex items-center gap-2">
                        <Info className="w-5 h-5 text-[#0A6A42] shrink-0" />
                        <span>Catatan untuk Staf</span>
                      </h4>
                      <ul className="relative z-10 space-y-1.5 text-[13px] font-medium text-slate-800 leading-snug pr-12">
                        <li className="flex items-start gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0 mt-1.5" />
                          <span>Pastikan data member dan penawaran sesuai.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0 mt-1.5" />
                          <span>Tekan &ldquo;Gunakan Voucher&rdquo; setelah manfaat diberikan.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0 mt-1.5" />
                          <span>Voucher yang sudah digunakan tidak dapat dipakai ulang.</span>
                        </li>
                      </ul>
                      <Store className="w-16 h-16 text-[#16A34A]/20 absolute right-4 bottom-4 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            ) : screen === 'history' ? (
              (() => {
                const usedHistCount = filteredHistory.filter((c) => c.status === 'used').length;
                const invalidHistCount = filteredHistory.filter(
                  (c) => c.status === 'no_show' || c.status === 'pending'
                ).length;
                const cancelledHistCount = filteredHistory.filter(
                  (c) => c.status === 'cancelled' || c.status === 'expired'
                ).length;

                return (
                  <div className="gratoz-page-enter space-y-4">
                    {/* Emerald Wave Banner: Riwayat Penggunaan Voucher */}
                    <section
                      className="relative overflow-hidden rounded-[24px] px-7 py-5 min-h-[112px] text-white flex items-center gap-6 shadow-[0_12px_28px_-16px_rgba(4,75,47,0.52)]"
                      style={{
                        background:
                          'linear-gradient(112deg, #03693E 0%, #098A4E 50%, #16A34A 82%, #22C55E 100%)',
                      }}
                    >
                      <svg
                        viewBox="0 0 960 120"
                        fill="none"
                        preserveAspectRatio="none"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        aria-hidden="true"
                      >
                        <path d="M0 0H260C190 42 100 72 0 112V0Z" fill="#023F27" fillOpacity="0.28" />
                        <path
                          d="M540 120C690 78 820 92 960 18V120H540Z"
                          fill="#4ADE80"
                          fillOpacity="0.34"
                        />
                      </svg>

                      <svg
                        width="62"
                        height="58"
                        viewBox="0 0 64 60"
                        fill="none"
                        className="relative z-10 shrink-0"
                        aria-hidden="true"
                      >
                        <rect x="6" y="10" width="42" height="38" rx="8" stroke="#FFFFFF" strokeWidth="4.2" />
                        <path d="M6 21H48" stroke="#FFFFFF" strokeWidth="4" />
                        <path d="M18 5V14M36 5V14" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
                        <circle cx="46" cy="42" r="12" fill="#098A4E" stroke="#FFFFFF" strokeWidth="4" />
                        <path d="M46 36.5V42L50 44.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="relative z-10 h-[62px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                      <div className="relative z-10 min-w-0 space-y-0.5">
                        <h2 className="text-[30px] font-black leading-[1.08] tracking-tight text-white">
                          Riwayat Penggunaan Voucher
                        </h2>
                        <p className="text-[14px] text-emerald-50/95 font-medium">
                          Daftar verifikasi dan penggunaan voucher yang Anda proses di cabang ini.
                        </p>
                      </div>
                    </section>

                    {/* 3-Column Filter Pills Row */}
                    <div className="grid grid-cols-3 gap-3.5">
                      <div className="bg-white rounded-full border border-slate-300/85 px-4 py-2.5 flex items-center gap-2.5 shadow-2xs min-w-0">
                        <MapPin className="w-4 h-4 text-[#0A6A42] shrink-0" />
                        <span className="text-[13.5px] font-extrabold text-slate-900 truncate">
                          {branchDisplay}
                        </span>
                      </div>

                      <div className="relative">
                        <Calendar className="w-4 h-4 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={histPeriod}
                          onChange={(e) => setHistPeriod(e.target.value as 'all' | 'today' | '7d')}
                          className="w-full appearance-none pl-10 pr-9 py-2.5 rounded-full bg-white border border-slate-300/85 text-[13.5px] font-extrabold text-slate-900 focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
                        >
                          <option value="all">Semua Periode</option>
                          <option value="today">Hari Ini, {getTodayLabel()}</option>
                          <option value="7d">7 Hari Terakhir</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#0A6A42] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <div className="relative">
                        <select
                          value={histStatus}
                          onChange={(e) => setHistStatus(e.target.value)}
                          className="w-full appearance-none pl-5 pr-9 py-2.5 rounded-full bg-white border border-slate-300/85 text-[13.5px] font-extrabold text-slate-900 focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
                        >
                          <option value="all">Semua Status</option>
                          <option value="used">Berhasil Digunakan</option>
                          <option value="active">Aktif</option>
                          <option value="no_show">Tidak Valid</option>
                          <option value="pending">Menunggu</option>
                          <option value="cancelled">Dibatalkan</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#0A6A42] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    {/* 2-Column Main Workspace */}
                    <div className="grid grid-cols-12 gap-5 items-start">
                      {/* Left: 2x2 KPI Cards + Detail Transaksi Hint */}
                      <div className="col-span-4 space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-2xl bg-[#ECF9F1] border border-emerald-100 px-3.5 py-4 flex items-center gap-3 shadow-2xs">
                            <ScanLine className="w-7 h-7 text-[#0A6A42] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                                {filteredHistory.length}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight">
                                Total Scan
                              </p>
                            </div>
                          </div>

                          <div className="rounded-2xl bg-[#EAF8EE] border border-emerald-100 px-3.5 py-4 flex items-center gap-3 shadow-2xs">
                            <CheckCircle2 className="w-7 h-7 text-[#0A6A42] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                                {usedHistCount}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight">
                                Berhasil Digunakan
                              </p>
                            </div>
                          </div>

                          <div className="rounded-2xl bg-[#FFFBEB] border border-[#F3E2A2] px-3.5 py-4 flex items-center gap-3 shadow-2xs">
                            <Clock className="w-7 h-7 text-[#D97706] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                                {invalidHistCount}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight">
                                Tidak Valid
                              </p>
                            </div>
                          </div>

                          <div className="rounded-2xl bg-[#FFF1F2] border border-rose-200/75 px-3.5 py-4 flex items-center gap-3 shadow-2xs">
                            <XCircle className="w-7 h-7 text-rose-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[22px] font-black text-slate-950 leading-none tabular-nums">
                                {cancelledHistCount}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight">
                                Dibatalkan
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-[22px] bg-[#EAF7EF] border border-emerald-200/80 p-5 flex items-center justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <h3 className="text-[15.5px] font-black text-slate-900 flex items-center gap-2">
                              <Info className="w-5 h-5 text-[#0A6A42] shrink-0" />
                              <span>Detail Transaksi</span>
                            </h3>
                            <p className="text-[12.5px] text-slate-700 leading-snug">
                              Klik salah satu riwayat untuk melihat detail lengkap, termasuk foto bukti dan catatan petugas.
                            </p>
                          </div>
                          <FileSearch className="w-12 h-12 text-[#16A34A]/45 shrink-0" />
                        </div>
                      </div>

                      {/* Right: History Rows Card */}
                      <div className="col-span-8 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] overflow-hidden">
                        {filteredHistory.length === 0 ? (
                          <p className="p-12 text-center text-xs text-slate-400">
                            Belum ada riwayat penggunaan sesuai filter.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {filteredHistory.map((c, idx) => {
                              const badge = getHistoryBadge(c.status);
                              const BadgeIcon = badge.icon;
                              const isFun = c.category_slug === 'fun';
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setSelectedHistoryItem(c)}
                                  className="w-full px-5 py-3.5 flex items-center gap-4 text-left hover:bg-emerald-50/40 transition cursor-pointer"
                                >
                                  <span
                                    className={`w-11 h-11 rounded-full font-black text-sm flex items-center justify-center shrink-0 ${
                                      avatarPalette[idx % avatarPalette.length]
                                    }`}
                                  >
                                    {c.member_name.charAt(0).toUpperCase()}
                                  </span>

                                  <div className="w-[150px] min-w-0 shrink-0">
                                    <p className="text-[14.5px] font-black text-slate-900 truncate">
                                      {c.member_name}
                                    </p>
                                    <p className="font-mono text-[12px] font-bold text-slate-600 truncate">
                                      {c.voucher_code}
                                    </p>
                                  </div>

                                  <span className="h-9 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                                  <div className="flex-1 min-w-0 space-y-0.5">
                                    <p className="flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900 truncate">
                                      {isFun ? (
                                        <FunTicketsGlyph className="w-4 h-4 shrink-0" cutoutColor="#FFFFFF" />
                                      ) : (
                                        <FoodGlyph className="w-4 h-4 text-[#0A6A42] shrink-0" />
                                      )}
                                      <span className="truncate">{c.offer_title}</span>
                                    </p>
                                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">
                                      <Clock className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                                      <span>{formatClock(c.verified_at || c.claimed_at)} WIB</span>
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <span
                                      className={`min-w-[116px] justify-center px-3.5 py-1.5 rounded-full text-[12.5px] font-extrabold inline-flex items-center gap-1.5 ${badge.cls}`}
                                    >
                                      <BadgeIcon className="w-4 h-4 shrink-0" />
                                      <span>{badge.label}</span>
                                    </span>
                                    <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3]" />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom 2 Full-Width Pill Action Buttons */}
                    <div className="grid grid-cols-2 gap-5 pt-0.5">
                      <button
                        type="button"
                        onClick={exportHistoryCsv}
                        className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0A6A42]/65 text-[#044B2F] text-[16px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-2xs transition"
                      >
                        <Download className="w-5 h-5" />
                        <span>Unduh Laporan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setScreen('home')}
                        className="gratoz-press py-3.5 px-6 rounded-full text-white text-[16px] font-black inline-flex items-center justify-center gap-2.5 shadow-[0_10px_20px_-6px_rgba(11,122,75,0.6)] cursor-pointer transition"
                        style={{
                          background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                        }}
                      >
                        <BarChart3 className="w-5 h-5" />
                        <span>Lihat Rekap</span>
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              /* Other sub-screens (Handover, Success, Offers, Schedule) cleanly framed on Desktop */
              <div className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] overflow-hidden">
                <div className="max-w-3xl mx-auto">{innerContent}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Detail Transaksi Modal */}
      {selectedHistoryItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              type="button"
              aria-label="Tutup detail transaksi"
              onClick={() => setSelectedHistoryItem(null)}
              className="gratoz-backdrop absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-black text-base text-slate-900">Detail Transaksi Voucher</h3>
                <button
                  type="button"
                  onClick={() => setSelectedHistoryItem(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <dl className="space-y-2 text-xs bg-slate-50 rounded-2xl p-4 border border-slate-100">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Kode Voucher</dt>
                  <dd className="font-mono font-bold text-slate-900">{selectedHistoryItem.voucher_code}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Member</dt>
                  <dd className="font-bold text-slate-900">{selectedHistoryItem.member_name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Penawaran</dt>
                  <dd className="font-bold text-slate-900 text-right">{selectedHistoryItem.offer_title}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Cabang</dt>
                  <dd className="font-semibold text-slate-800 text-right">{selectedHistoryItem.branch_name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Waktu</dt>
                  <dd className="font-semibold text-slate-800">
                    {formatDateTimeId(selectedHistoryItem.verified_at || selectedHistoryItem.claimed_at)}
                  </dd>
                </div>
                {selectedHistoryItem.verification_note && (
                  <div className="pt-2 border-t border-slate-200">
                    <dt className="text-slate-500 mb-0.5">Catatan Petugas</dt>
                    <dd className="font-medium text-slate-800">{selectedHistoryItem.verification_note}</dd>
                  </div>
                )}
              </dl>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                className="w-full py-2.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-xs font-extrabold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
