import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  FileQuestion,
  Headphones,
  Home,
  Info,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Settings,
  Store,
  Tag,
  Ticket,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerSummary, SupportTicket } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';
import { GratozLogo } from './GratozLogo';

type HelpSidebarTab = 'dashboard' | 'profile' | 'branches' | 'offers' | 'staff' | 'reports' | 'help';

interface BusinessHelpSectionProps {
  partner?: PartnerSummary | null;
  onBack?: () => void;
  onNavigateTab?: (tab: HelpSidebarTab) => void;
}

const REQUEST_CATEGORIES = [
  { key: 'penawaran', label: 'Kendala\nPenawaran', icon: Utensils, defaultSubject: 'Kendala Penawaran' },
  { key: 'voucher_qr', label: 'Masalah\nVoucher / QR', icon: QrCode, defaultSubject: 'Masalah Voucher / QR' },
  { key: 'jadwal_kuota', label: 'Jadwal &\nKuota', icon: Calendar, defaultSubject: 'Perubahan Jadwal / Kuota' },
  { key: 'data_cabang', label: 'Data\nCabang', icon: Store, defaultSubject: 'Pembaruan Data Cabang' },
  { key: 'lainnya', label: 'Lainnya', icon: MoreHorizontal, defaultSubject: 'Permintaan Bantuan Mitra' },
] as const;

const PARTNER_FAQS = [
  {
    q: 'Apakah penawaran GRATIS boleh mensyaratkan pembelian minimum?',
    a: 'Tidak boleh. Sesuai Prinsip Manfaat Gratis GRATOZ, penawaran bertipe GRATIS tidak boleh mewajibkan member membeli menu lain. Jika ingin syarat transaksi, gunakan tipe Diskon atau Bonus.',
  },
  {
    q: 'Bagaimana pembagian kuota pelanggan baru vs lama bekerja?',
    a: 'Saat membuat penawaran, Anda dapat mengatur persentase kuota pelanggan baru dan pelanggan lama (mis. 70% / 30%). Sistem otomatis mendeteksi status member saat klaim.',
  },
  {
    q: 'Bagaimana jika QR voucher member gagal dipindai di kasir?',
    a: 'Minta member menekan tombol "Perbarui" jika timer QR habis, atau masukkan Kode Voucher manual di menu Verifikasi QR / Kasir.',
  },
  {
    q: 'Berapa lama proses peninjauan penawaran baru oleh tim GRATOZ?',
    a: 'Peninjauan dilakukan maksimal 1 × 24 jam pada hari operasional. Status penawaran dapat dipantau di menu Kelola Penawaran dan notifikasi akun.',
  },
];

function WhatsAppGreenIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
    </svg>
  );
}

function CsRepresentativeSvg() {
  return (
    <svg
      width="172"
      height="118"
      viewBox="0 0 176 122"
      fill="none"
      className="relative z-10 shrink-0 self-end -mb-1 select-none pointer-events-none drop-shadow-[0_6px_14px_rgba(2,63,39,0.28)]"
      aria-hidden="true"
    >
      {/* Spark rays */}
      <rect x="8" y="34" width="14" height="5" rx="2.5" transform="rotate(28 8 34)" fill="#FFD23F" />
      <rect x="2" y="50" width="16" height="5" rx="2.5" transform="rotate(-10 2 50)" fill="#FFD23F" />
      <rect x="14" y="64" width="11" height="4.5" rx="2.25" transform="rotate(-36 14 64)" fill="#FFD23F" />
      {/* Back hair */}
      <path d="M58 58C58 29 74 14 96 14C118 14 134 29 134 58V94C134 98 128 100 124 96L116 84H76L68 96C64 100 58 98 58 94V58Z" fill="#1E293B" />
      {/* Green polo shoulders */}
      <path d="M40 122C42 94 64 80 96 80C128 80 150 94 152 122H40Z" fill="#0B7A4B" />
      <path d="M80 80L96 97L112 80" fill="#065F3B" />
      <path d="M77 80L96 99L86 105L72 86Z" fill="#0E9A5C" />
      <path d="M115 80L96 99L106 105L120 86Z" fill="#0E9A5C" />
      {/* Collar button */}
      <text x="96" y="114" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900" letterSpacing="0.8" opacity="0.9">
        GRATOZ
      </text>
      {/* Neck */}
      <rect x="86" y="68" width="20" height="20" rx="8" fill="#FBD0B0" />
      <path d="M86 73C91 77 101 77 106 73V70H86V73Z" fill="#EBB692" />
      {/* Head */}
      <ellipse cx="96" cy="50" rx="23" ry="26" fill="#FBD0B0" />
      {/* Rosy cheeks */}
      <ellipse cx="81" cy="56" rx="4" ry="2.2" fill="#F4A59B" fillOpacity="0.45" />
      <ellipse cx="111" cy="56" rx="4" ry="2.2" fill="#F4A59B" fillOpacity="0.45" />
      {/* Eyes & smile */}
      <circle cx="87" cy="49" r="2.7" fill="#1E293B" />
      <circle cx="88" cy="48" r="0.9" fill="#FFFFFF" />
      <circle cx="105" cy="49" r="2.7" fill="#1E293B" />
      <circle cx="106" cy="48" r="0.9" fill="#FFFFFF" />
      <path d="M82 42.5C85 40.5 89.5 40.5 92 42.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M100 42.5C102.5 40.5 107 40.5 110 42.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M88 59.5C91 64.5 101 64.5 104 59.5" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M88 59.5C91 64.5 101 64.5 104 59.5" stroke="#9F3F3F" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      {/* Bangs */}
      <path d="M70 48C70 28 84 18 100 18C115 18 124 28 124 44C116 33 107 28 96 29C85 30 76 37 70 48Z" fill="#0F172A" />
      {/* Headset band & ear cups */}
      <path d="M70 50C70 30 82 17 96 17C110 17 122 30 122 50" stroke="#0F172A" strokeWidth="4.5" fill="none" />
      <rect x="65" y="44" width="9" height="16" rx="4.5" fill="#1E293B" />
      <rect x="118" y="44" width="9" height="16" rx="4.5" fill="#1E293B" />
      <path d="M122 57C120 64 111 66 102 64" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="101" cy="64" r="3.2" fill="#0F172A" />
    </svg>
  );
}

function getTicketStatusMeta(status: SupportTicket['status']) {
  if (status === 'resolved') {
    return {
      label: 'Selesai',
      cls: 'bg-[#DCFCE7] text-[#054A2E]',
      icon: CheckCircle2,
    };
  }
  if (status === 'in_progress') {
    return {
      label: 'Dalam Proses',
      cls: 'bg-sky-100 text-sky-800',
      icon: Clock,
    };
  }
  return {
    label: 'Menunggu',
    cls: 'bg-amber-100 text-amber-800',
    icon: RefreshCw,
  };
}

export function BusinessHelpSection({
  partner,
  onBack,
  onNavigateTab,
}: BusinessHelpSectionProps) {
  const { isMobileView, mobilePreviewMode, unreadNotifications } = useAuth();
  const { showToast } = useToast();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [showAllTickets, setShowAllTickets] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('penawaran');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  const [modalOpen, setModalOpen] = useState<'none' | 'create' | 'guide' | 'faq'>('none');
  const [openFaq, setOpenFaq] = useState<string | null>(PARTNER_FAQS[0].q);

  const [formCategory, setFormCategory] = useState('penawaran');
  const [formSubject, setFormSubject] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = () => {
    setLoadingTickets(true);
    apiRequest<{ tickets: SupportTicket[] }>('/support-tickets')
      .then((res) => setTickets(res.tickets || []))
      .catch(() => {})
      .finally(() => setLoadingTickets(false));
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const openCreateModal = (catKey?: string, presetSubject?: string) => {
    const key = catKey || selectedCategory || 'penawaran';
    const found = REQUEST_CATEGORIES.find((c) => c.key === key);
    setSelectedCategory(key);
    setFormCategory(key);
    setFormSubject(presetSubject ?? found?.defaultSubject ?? '');
    setFormMessage('');
    setModalOpen('create');
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubject.trim() || !formMessage.trim()) {
      showToast('Subjek dan pesan laporan wajib diisi.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; ticket: SupportTicket }>('/support-tickets', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: partner?.id || undefined,
          category: formCategory,
          subject: formSubject.trim(),
          message: formMessage.trim(),
        }),
      });
      showToast(res.message || 'Tiket bantuan berhasil dikirim!', 'success');
      setTickets((prev) => [res.ticket, ...prev]);
      setModalOpen('none');
      setFormMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim tiket bantuan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const partnerName = partner?.name || 'GRATOZ Business';
  const partnerImage = partner?.logo_url || partner?.cover_url || '/images/ayam-geprek.jpg';
  const partnerStatusBadge =
    partner?.status === 'pending'
      ? { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-900', verified: false }
      : partner?.status === 'suspended'
      ? { label: 'Ditangguhkan', cls: 'bg-rose-100 text-rose-800', verified: false }
      : { label: 'Mitra Terverifikasi', cls: 'bg-[#FFD23F] text-[#053C26]', verified: true };

  const sidebarItems: Array<{
    id: HelpSidebarTab;
    label: string;
    icon: typeof Home;
    hasChevron?: boolean;
    active?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'profile', label: 'Informasi Bisnis', icon: Store, hasChevron: true },
    { id: 'branches', label: 'Kelola Cabang', icon: Store },
    { id: 'offers', label: 'Kelola Penawaran', icon: Tag },
    { id: 'staff', label: 'Kelola Staf & Akses', icon: Users },
    { id: 'reports', label: 'Laporan & Statistik', icon: BarChart3 },
    { id: 'help', label: 'Bantuan & Komunikasi', icon: Headphones, active: true },
    { id: 'profile', label: 'Pengaturan', icon: Settings },
  ];

  const visibleTickets = showAllTickets ? tickets : tickets.slice(0, 3);
  const portalTarget =
    (isMobileView && mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) ||
    document.body;

  return (
    <div key="biz-tab-help" className="gratoz-page-enter space-y-4">
      {isMobileView ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Pusat Bantuan GRATOZ Business</h2>
          <div className="grid grid-cols-1 gap-3 text-xs">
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
            <div className="p-4 rounded-2xl bg-[#0B7A4B] text-white space-y-2.5">
              <p className="font-extrabold text-sm">Butuh Bantuan Tim Partnership?</p>
              <p className="text-emerald-100 leading-relaxed">
                Sampaikan pertanyaan atau kendala langsung melalui tiket bantuan resmi GRATOZ.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal('penawaran')}
                className="px-4 py-2 rounded-full bg-white text-[#0B7A4B] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Buat Tiket Baru
              </button>
            </div>
          </div>
          {tickets.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-extrabold text-slate-900">Tiket Saya ({tickets.length})</p>
              {tickets.slice(0, 3).map((tk) => {
                const st = getTicketStatusMeta(tk.status);
                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setSelectedTicket(tk)}
                    className="w-full p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-900 truncate">{tk.subject}</p>
                      <p className="text-[10.5px] text-slate-500">#TK-{tk.id}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Sub-Header: ← GRATOZ [Business] | Bantuan & Komunikasi */}
          <div className="flex items-center justify-between gap-4 pb-1">
            <div className="flex items-center gap-3 min-w-0">
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Kembali ke Dashboard Mitra"
                  className="w-9 h-9 -ml-1 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
                </button>
              ) : (
                <Link
                  to="/business"
                  aria-label="Kembali"
                  className="w-9 h-9 -ml-1 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
                </Link>
              )}
              <Link to="/" className="shrink-0">
                <GratozLogo compact />
              </Link>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#053C26] text-xs font-extrabold shrink-0">
                Business
              </span>
              <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
              <h1 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
                Bantuan &amp; Komunikasi
              </h1>
            </div>
          </div>

          {/* Desktop 2-Column Workspace */}
          <div className="grid grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
            {/* Left Business Sidebar */}
            <aside className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4 space-y-4 sticky top-20">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="relative shrink-0">
                  <div className="w-[54px] h-[54px] rounded-full bg-slate-100 ring-2 ring-slate-200 overflow-hidden">
                    <img
                      src={partnerImage}
                      alt={partnerName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {partnerStatusBadge.verified && (
                    <span className="w-4 h-4 rounded-full bg-[#0B7A4B] border-2 border-white flex items-center justify-center absolute -bottom-0.5 -right-0.5">
                      <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="font-extrabold text-[15px] text-slate-900 truncate leading-tight">
                    {partnerName}
                  </p>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${partnerStatusBadge.cls}`}>
                    {partnerStatusBadge.verified && (
                      <CheckCircle2 className="w-3 h-3 fill-[#0A6A42] text-white" />
                    )}
                    {partnerStatusBadge.label}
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
                        onNavigateTab?.(item.id);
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

            {/* Right Main Column */}
            <div className="space-y-4 min-w-0">
              {/* Emerald-Yellow Hero Banner */}
              <section
                className="relative overflow-hidden rounded-[22px] pl-7 pr-4 py-1 min-h-[124px] text-white flex items-center justify-between gap-4 shadow-[0_12px_28px_-16px_rgba(4,75,47,0.52)]"
                style={{
                  background:
                    'linear-gradient(114deg, #03603B 0%, #098551 46%, #14AD64 78%, #22C55E 100%)',
                }}
              >
                <svg
                  viewBox="0 0 960 132"
                  fill="none"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <path d="M0 0H280C205 40 112 72 0 116V0Z" fill="#02452B" fillOpacity="0.45" />
                  <path d="M520 132C645 96 765 62 960 14V132H520Z" fill="#4ADE80" fillOpacity="0.34" />
                  <path d="M675 132C780 100 875 68 960 32V132H675Z" fill="#A3E635" fillOpacity="0.6" />
                  <path d="M775 132C850 112 910 92 960 66V132H775Z" fill="#FFD23F" />
                </svg>

                <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1 py-3">
                  {/* White Headset + Chat Dots Icon */}
                  <div className="w-[74px] h-[74px] rounded-full bg-white/10 border border-white/25 flex items-center justify-center shrink-0">
                    <svg width="52" height="52" viewBox="0 0 56 56" fill="none" aria-hidden="true">
                      <path
                        d="M11 31V27C11 17.6 18.6 10 28 10C37.4 10 45 17.6 45 27V31"
                        stroke="#FFFFFF"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                      <rect x="7" y="27" width="8.5" height="14" rx="4.2" fill="#FFFFFF" />
                      <rect x="40.5" y="27" width="8.5" height="14" rx="4.2" fill="#FFFFFF" />
                      <path
                        d="M44 40C44 44.5 39 47.5 32.5 47.5H27"
                        stroke="#FFFFFF"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                      />
                      <circle cx="27" cy="47.5" r="3" fill="#FFFFFF" />
                      <path
                        d="M19 23.5C19 21 21.2 19 24 19H32C34.8 19 37 21 37 23.5V29C37 31.5 34.8 33.5 32 33.5H26L21.5 37V33.5H24C21.2 33.5 19 31.5 19 29V23.5Z"
                        fill="#FFFFFF"
                      />
                      <circle cx="24.5" cy="26.2" r="1.6" fill="#0B7A4B" />
                      <circle cx="28" cy="26.2" r="1.6" fill="#0B7A4B" />
                      <circle cx="31.5" cy="26.2" r="1.6" fill="#0B7A4B" />
                    </svg>
                  </div>
                  <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-[28px] font-black leading-tight tracking-tight text-white">
                      Pusat Bantuan Mitra
                    </h2>
                    <p className="text-[13.5px] text-emerald-50/95 leading-snug font-medium">
                      Dapatkan panduan, ajukan pertanyaan, laporkan kendala, atau hubungi tim GRATOZ.
                    </p>
                  </div>
                </div>

                <CsRepresentativeSvg />
              </section>

              {/* 4 Soft Mint Quick Action Cards */}
              <div className="grid grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => setModalOpen('guide')}
                  className="gratoz-press rounded-2xl bg-[#EBF7F0] hover:bg-[#DCF2E6] border border-emerald-100/90 px-4 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer shadow-2xs"
                >
                  <BookOpen className="w-8 h-8 text-[#0B7A4B] stroke-[2]" />
                  <span className="text-[13px] font-extrabold text-slate-900 leading-tight">
                    Panduan<br />Penggunaan
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Video tutorial mitra segera hadir. Silakan baca Panduan Penggunaan terlebih dahulu.',
                      'info'
                    )
                  }
                  className="gratoz-press rounded-2xl bg-[#EBF7F0] hover:bg-[#DCF2E6] border border-emerald-100/90 px-4 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer shadow-2xs"
                >
                  <PlayCircle className="w-8 h-8 text-[#0B7A4B] stroke-[2]" />
                  <span className="text-[13px] font-extrabold text-slate-900 leading-tight">
                    Video<br />Tutorial
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setModalOpen('faq')}
                  className="gratoz-press rounded-2xl bg-[#EBF7F0] hover:bg-[#DCF2E6] border border-emerald-100/90 px-4 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer shadow-2xs"
                >
                  <FileQuestion className="w-8 h-8 text-[#0B7A4B] stroke-[2]" />
                  <span className="text-[13px] font-extrabold text-slate-900 leading-tight">
                    FAQ<br />
                    <span className="text-[11.5px] font-bold text-slate-700">(Pertanyaan Umum)</span>
                  </span>
                </button>

                <Link
                  to="/notifications"
                  className="gratoz-press relative rounded-2xl bg-[#EBF7F0] hover:bg-[#DCF2E6] border border-emerald-100/90 px-4 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition shadow-2xs"
                >
                  <div className="relative">
                    <Megaphone className="w-8 h-8 text-[#0B7A4B] stroke-[2]" />
                    {unreadNotifications > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#EBF7F0] absolute -top-0.5 -right-1" />
                    )}
                  </div>
                  <span className="text-[13px] font-extrabold text-slate-900 leading-tight">
                    Info &amp;<br />Pengumuman
                  </span>
                </Link>
              </div>

              {/* 2-Column Middle Body */}
              <div className="grid grid-cols-[minmax(0,0.88fr)_minmax(0,1.25fr)] gap-4 items-start">
                {/* Left: Hubungi Tim GRATOZ + Jam Layanan */}
                <div className="space-y-4 min-w-0">
                  <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <MessageCircle className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                      <div>
                        <h3 className="text-[16px] font-extrabold text-slate-900 leading-tight">
                          Hubungi Tim GRATOZ
                        </h3>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                          Pilih kanal komunikasi sesuai kebutuhan Anda.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          showToast(
                            'Layanan WhatsApp resmi GRATOZ segera hadir. Silakan gunakan tombol Buat Tiket Baru.',
                            'info'
                          )
                        }
                        className="w-full px-3.5 py-3 rounded-2xl bg-[#F1FAF5] hover:bg-[#E2F5EB] border border-[#0B7A4B]/65 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <WhatsAppGreenIcon className="w-7 h-7 text-[#16A34A] shrink-0" />
                          <span className="min-w-0">
                            <span className="block text-[14px] font-extrabold text-slate-900">
                              Chat WhatsApp
                            </span>
                            <span className="block text-[11.5px] text-slate-600 truncate">
                              Respon cepat pada jam operasional
                            </span>
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openCreateModal('lainnya', 'Konsultasi Mitra')}
                        className="w-full px-3.5 py-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <MessageSquare className="w-7 h-7 text-[#0B7A4B] stroke-[2] shrink-0" />
                          <span className="min-w-0">
                            <span className="block text-[14px] font-extrabold text-slate-900">
                              Chat di Aplikasi
                            </span>
                            <span className="block text-[11.5px] text-slate-600 truncate">
                              Konsultasi, bantuan, dan tindak lanjut
                            </span>
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openCreateModal('lainnya', 'Pertanyaan / Usulan Resmi')}
                        className="w-full px-3.5 py-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Mail className="w-7 h-7 text-[#0B7A4B] stroke-[2] shrink-0" />
                          <span className="min-w-0">
                            <span className="block text-[14px] font-extrabold text-slate-900">
                              Kirim Email
                            </span>
                            <span className="block text-[11.5px] text-slate-600 truncate">
                              Kirim pertanyaan atau usulan resmi
                            </span>
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* Cream Jam Layanan Tim GRATOZ */}
                  <div className="rounded-2xl bg-[#FFF9E8] border border-[#F3E2A2] px-4 py-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full border-2 border-[#EAB308] bg-white flex items-center justify-center shrink-0 mt-0.5">
                      <Info className="w-4.5 h-4.5 text-[#C27803]" />
                    </div>
                    <div className="space-y-1 text-[12.5px] text-slate-800">
                      <p className="font-extrabold text-[14.5px] text-slate-900">
                        Jam Layanan Tim GRATOZ
                      </p>
                      <p className="flex items-center gap-2 font-semibold text-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span>Senin – Jumat : 08.00 – 17.00 WIB</span>
                      </p>
                      <p className="flex items-center gap-2 font-semibold text-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                        <span>Sabtu : 08.00 – 12.00 WIB</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Ajukan Permintaan + Daftar Tiket Saya */}
                <div className="space-y-4 min-w-0">
                  <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <ClipboardList className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                      <div>
                        <h3 className="text-[16px] font-extrabold text-slate-900 leading-tight">
                          Ajukan Permintaan atau Laporan
                        </h3>
                        <p className="text-[12px] text-slate-600 mt-0.5">
                          Sampaikan kebutuhan, kendala, atau masukan Anda kepada tim GRATOZ.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {REQUEST_CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const active = selectedCategory === cat.key;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => openCreateModal(cat.key, cat.defaultSubject)}
                            className={`gratoz-press rounded-2xl border p-2.5 min-h-[82px] flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer ${
                              active
                                ? 'bg-[#E6F5EE] border-[#0B7A4B] shadow-2xs'
                                : 'bg-white border-slate-200 hover:border-emerald-300'
                            }`}
                          >
                            <Icon className="w-6 h-6 text-[#0B7A4B] stroke-[2]" />
                            <span className="text-[10.5px] font-extrabold text-slate-900 leading-tight whitespace-pre-line">
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daftar Tiket Saya (Real API Data) */}
                  <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Ticket className="w-6 h-6 text-[#0A6A42] shrink-0 mt-0.5 stroke-[2]" />
                        <div className="min-w-0">
                          <h3 className="text-[16px] font-extrabold text-slate-900 leading-tight">
                            Daftar Tiket Saya
                          </h3>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Pantau status permintaan dan laporan yang Anda ajukan.
                          </p>
                        </div>
                      </div>
                      {tickets.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllTickets((v) => !v)}
                          className="px-3 py-1 rounded-full bg-[#EBF7F0] hover:bg-[#D5EEE2] text-[#044B2F] text-[12px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
                        >
                          <span>{showAllTickets ? 'Ringkas' : 'Lihat Semua'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {loadingTickets ? (
                      <p className="py-6 text-center text-xs text-slate-400">Memuat daftar tiket...</p>
                    ) : tickets.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-6 px-4 text-center space-y-1">
                        <p className="text-[13px] font-bold text-slate-700">Belum ada tiket bantuan</p>
                        <p className="text-[11.5px] text-slate-500">
                          Pilih kategori di atas atau tekan tombol &ldquo;Buat Tiket Baru&rdquo; untuk mengirim laporan ke tim GRATOZ.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {visibleTickets.map((tk) => {
                          const st = getTicketStatusMeta(tk.status);
                          const StIcon = st.icon;
                          return (
                            <button
                              key={tk.id}
                              type="button"
                              onClick={() => setSelectedTicket(tk)}
                              className="w-full py-2.5 px-1 flex items-center justify-between gap-3 text-left hover:bg-emerald-50/40 rounded-xl transition cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="px-2.5 py-1 rounded-full bg-[#EBF7F0] text-[#044B2F] font-mono text-[11px] font-extrabold shrink-0">
                                  #TK-{tk.id}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-extrabold text-slate-900 truncate">
                                    {tk.subject}
                                  </p>
                                  <p className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                                    <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                                    <span>{formatDateTimeId(tk.created_at)}</span>
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 ${st.cls}`}>
                                  <StIcon className="w-3.5 h-3.5" />
                                  <span>{st.label}</span>
                                </span>
                                <ChevronRight className="w-4 h-4 text-[#044B2F]" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Full-Width Bottom Solid Emerald CTA */}
              <button
                type="button"
                onClick={() => openCreateModal('penawaran')}
                className="gratoz-press w-full py-3.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[16px] font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
              >
                <span className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center">
                  <Plus className="w-4 h-4 stroke-[2.8]" />
                </span>
                <span>Buat Tiket Baru</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Modal: Buat Tiket Baru */}
      {modalOpen === 'create' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={`${isMobileView && mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 flex items-center justify-center p-4`}>
            <button
              type="button"
              aria-label="Tutup form tiket"
              onClick={() => setModalOpen('none')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900">Buat Tiket Bantuan Baru</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen('none')}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitTicket} className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori Laporan</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                  >
                    <option value="penawaran">Kendala Penawaran</option>
                    <option value="voucher_qr">Masalah Voucher / QR</option>
                    <option value="jadwal_kuota">Jadwal &amp; Kuota</option>
                    <option value="data_cabang">Data Cabang</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subjek</label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="Contoh: Revisi Jadwal Penawaran"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Deskripsi Kendala / Permintaan</label>
                  <textarea
                    rows={4}
                    required
                    maxLength={1000}
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder="Jelaskan kebutuhan atau kendala usaha Anda secara jelas..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B] resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Mengirim...' : 'Kirim Tiket Bantuan'}</span>
                </button>
              </form>
            </div>
          </div>,
          portalTarget
        )}

      {/* Modal: Detail Tiket */}
      {selectedTicket &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={`${isMobileView && mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 flex items-center justify-center p-4`}>
            <button
              type="button"
              aria-label="Tutup detail tiket"
              onClick={() => setSelectedTicket(null)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EBF7F0] text-[#044B2F] font-mono text-[11px] font-extrabold shrink-0">
                    #TK-{selectedTicket.id}
                  </span>
                  <h3 className="font-extrabold text-sm text-slate-900 truncate">{selectedTicket.subject}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <p className="text-slate-500">{formatDateTimeId(selectedTicket.created_at)}</p>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.message}
                </div>
                {selectedTicket.response_note ? (
                  <div className="p-3 rounded-2xl bg-[#EEF8F2] border border-emerald-200 space-y-1">
                    <p className="font-extrabold text-[#044B2F]">Tanggapan Tim GRATOZ</p>
                    <p className="text-slate-700 leading-relaxed">{selectedTicket.response_note}</p>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-800 bg-[#FFF9E8] border border-[#F3E2A2] rounded-xl px-3 py-2">
                    Tiket Anda sedang menunggu tindak lanjut dari tim operasional GRATOZ.
                  </p>
                )}
              </div>
            </div>
          </div>,
          portalTarget
        )}

      {/* Modal: Panduan Penggunaan */}
      {modalOpen === 'guide' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              type="button"
              aria-label="Tutup panduan"
              onClick={() => setModalOpen('none')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900">Panduan Penggunaan GRATOZ Business</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen('none')}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="p-3.5 rounded-2xl bg-[#EEF8F2] border border-emerald-100 space-y-1">
                  <p className="font-extrabold text-[#044B2F]">1. Prinsip Manfaat Gratis</p>
                  <p>Penawaran berlabel GRATIS wajib dapat diklaim tanpa mewajibkan pembelian menu lain. Pembelian tambahan di kasir murni sukarela.</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <p className="font-extrabold text-slate-900">2. Kuota Pelanggan Baru vs Lama</p>
                  <p>Bagi kuota (misal 70% pelanggan baru dan 30% pelanggan lama) pada langkah Detail &amp; Kuota untuk menjaga keseimbangan akuisisi dan loyalitas.</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <p className="font-extrabold text-slate-900">3. Verifikasi QR Dinamis di Kasir</p>
                  <p>Pindai QR voucher member atau ketik Kode Voucher manual melalui tab Verifikasi QR / Kasir. Setiap voucher hanya berlaku sekali pakai.</p>
                </div>
              </div>
            </div>
          </div>,
          portalTarget
        )}

      {/* Modal: FAQ Mitra */}
      {modalOpen === 'faq' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              type="button"
              aria-label="Tutup FAQ"
              onClick={() => setModalOpen('none')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div className="gratoz-pop relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900">FAQ Mitra GRATOZ</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen('none')}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-2.5 max-h-[70vh] overflow-y-auto">
                {PARTNER_FAQS.map((item) => {
                  const open = openFaq === item.q;
                  return (
                    <div key={item.q} className="rounded-2xl border border-emerald-100 bg-[#F3FAF6] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(open ? null : item.q)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-slate-900 cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <ChevronDown className={`w-4 h-4 text-[#0B7A4B] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div className="px-4 pb-3 text-xs text-slate-700 leading-relaxed">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          portalTarget
        )}
    </div>
  );
}
