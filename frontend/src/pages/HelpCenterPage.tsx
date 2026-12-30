import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Coins,
  Download,
  Gift,
  HelpCircle,
  Info,
  Loader2,
  MapPin,
  PenSquare,
  Search,
  Settings,
  ShieldCheck,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useUserGuide } from '../components/UserGuideModal';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import { ROLE_GUIDES } from '../data/roleGuides';
import type { SupportTicket } from '../types/gratoz';
import { downloadRoleGuidePdf } from '../utils/generateGuidePdf';

function WhatsAppOutlineIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
    </svg>
  );
}

type HelpTopicKey =
  | 'voucher'
  | 'account'
  | 'location'
  | 'promo'
  | 'points'
  | 'settings'
  | 'security'
  | 'about';

interface HelpTopic {
  key: HelpTopicKey;
  label: string;
  icon: typeof Ticket;
}

interface FaqItem {
  topic: HelpTopicKey;
  q: string;
  a: string;
}

const HELP_TOPICS: HelpTopic[] = [
  { key: 'voucher', label: 'Voucher & Klaim', icon: Ticket },
  { key: 'account', label: 'Akun & Login', icon: UserIcon },
  { key: 'location', label: 'Lokasi & Mitra', icon: MapPin },
  { key: 'promo', label: 'Promo & Penawaran', icon: Gift },
  { key: 'points', label: 'Poin GRATOZ', icon: Coins },
  { key: 'settings', label: 'Pengaturan Aplikasi', icon: Settings },
  { key: 'security', label: 'Keamanan & Privasi', icon: ShieldCheck },
  { key: 'about', label: 'Tentang GRATOZ', icon: Info },
];

const FAQ_LIST: FaqItem[] = [
  {
    topic: 'voucher',
    q: 'Bagaimana cara klaim voucher?',
    a: 'Pilih penawaran FOOD atau FUN yang masih memiliki kuota, buka detail penawaran, lalu tekan tombol Klaim Voucher. Setiap klaim memotong saldo Rp1.000, jadi pastikan saldo Anda cukup (top-up minimal Rp2.000 di menu Akun). Setelah klaim berhasil, QR langsung tersedia di menu Voucher Saya.',
  },
  {
    topic: 'voucher',
    q: 'Apakah bisa klaim lebih dari satu voucher?',
    a: 'Ya, Anda dapat mengklaim voucher berbeda sesuai batas klaim masing-masing program (umumnya 1 voucher per member per program atau per periode). Cek label Maks. Klaim di detail voucher.',
  },
  {
    topic: 'voucher',
    q: 'Bagaimana jika QR voucher tidak bisa dipindai?',
    a: 'Pastikan kecerahan layar ponsel cukup tinggi dan masa berlaku voucher belum habis. Petugas mitra juga dapat memverifikasi secara manual menggunakan Kode Voucher di bawah QR.',
  },
  {
    topic: 'voucher',
    q: 'Kapan voucher saya kedaluwarsa?',
    a: 'Voucher berlaku 24 jam sejak diklaim, atau sampai penawaran berakhir jika lebih cepat. Voucher reservasi berlaku sampai akhir hari reservasi. Voucher yang lewat masa berlakunya hangus dan biaya klaim tidak dikembalikan.',
  },
  {
    topic: 'promo',
    q: 'Apakah klaim voucher GRATIS wajib membeli menu lain?',
    a: 'Tidak. Menu atau layanan berlabel GRATIS tidak mewajibkan pembelian apa pun di mitra, dan pembelian tambahan di kasir bersifat sukarela. Anda hanya membayar biaya klaim GRATOZ Rp1.000 per voucher dari saldo.',
  },
  {
    topic: 'voucher',
    q: 'Apakah biaya klaim Rp1.000 bisa dikembalikan?',
    a: 'Biaya klaim otomatis kembali ke saldo jika mitra menolak reservasi atau voucher Anda. Biaya tidak dikembalikan jika Anda membatalkan sendiri, tidak hadir, atau voucher kedaluwarsa.',
  },
  {
    topic: 'account',
    q: 'Bagaimana cara masuk dengan kode OTP?',
    a: 'Buka halaman Masuk, pilih tab Daftar Baru atau opsi login OTP, masukkan nomor HP aktif Anda, lalu masukkan 6 digit kode OTP yang berlaku selama 10 menit.',
  },
  {
    topic: 'location',
    q: 'Bagaimana cara menemukan penawaran terdekat?',
    a: 'Pilih kota atau izinkan akses lokasi GPS di dropdown lokasi / filter pencarian agar GRATOZ menampilkan penawaran terdekat lengkap dengan estimasi jarak dan rute peta.',
  },
  {
    topic: 'points',
    q: 'Bagaimana cara mendapatkan Poin GRATOZ?',
    a: 'Setiap voucher yang berhasil digunakan dan diverifikasi oleh petugas mitra otomatis menambahkan +50 Poin Gratoz ke akun member Anda.',
  },
  {
    topic: 'security',
    q: 'Apakah harus mengunggah KTP saat mendaftar?',
    a: 'Tidak perlu. GRATOZ menerapkan Privacy by Design dan hanya meminta nama tampilan, kota utama, serta nomor HP/email untuk verifikasi akun.',
  },
  {
    topic: 'settings',
    q: 'Bagaimana cara mengatur jenis notifikasi?',
    a: 'Buka menu Notifikasi lalu tekan ikon Pengaturan (⚙) di kanan atas untuk mengaktifkan atau menonaktifkan kategori Voucher, Promo, Info, atau Akun sesuai kebutuhan.',
  },
  {
    topic: 'about',
    q: 'Apa itu GRATOZ?',
    a: 'GRATOZ adalah platform manfaat member dan peluang mitra yang menghadirkan penawaran gratis makanan & minuman (GRATOZ FOOD) serta hiburan (GRATOZ FUN) tanpa syarat pembelian tersembunyi.',
  },
  {
    topic: 'about',
    q: 'Bagaimana jika gerai mitra menolak voucher aktif saya?',
    a: 'Silakan tekan tombol Kirim Pengaduan di bawah dan sertakan kode voucher terkait agar tim Operasional GRATOZ dapat segera menindaklanjuti laporan Anda.',
  },
];

export function HelpCenterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isMobileView, mobilePreviewMode } = useAuth();
  const { openGuide } = useUserGuide();
  const { showToast } = useToast();
  const [downloadingGuidePdf, setDownloadingGuidePdf] = useState(false);

  const handleQuickDownloadGuidePdf = async () => {
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Mengunduh Panduan PDF',
      });
      return;
    }
    setDownloadingGuidePdf(true);
    try {
      const filename = await downloadRoleGuidePdf(user.role, user.name);
      showToast(`Panduan PDF berhasil diunduh: ${filename}`, 'success');
    } catch {
      showToast('Gagal membuat file PDF. Silakan coba lagi.', 'error');
    } finally {
      setDownloadingGuidePdf(false);
    }
  };

  const initialTopic = useMemo<HelpTopicKey | null>(() => {
    const param = searchParams.get('topic');
    return HELP_TOPICS.some((t) => t.key === param) ? (param as HelpTopicKey) : null;
  }, [searchParams]);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<HelpTopicKey | null>(initialTopic);

  useEffect(() => {
    setActiveTopic(initialTopic);
  }, [initialTopic]);
  const [showAllFaq, setShowAllFaq] = useState(false);
  const [openFaqQuestion, setOpenFaqQuestion] = useState<string | null>(null);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);

  useEffect(() => {
    if (!user) {
      setTickets([]);
      return;
    }
    apiRequest<{ tickets: SupportTicket[] }>('/support-tickets')
      .then((res) => setTickets(res.tickets || []))
      .catch(() => {});
  }, [user]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter((t) => t.label.toLowerCase().includes(q));
  }, [searchQuery]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = FAQ_LIST;
    if (activeTopic) {
      list = list.filter((f) => f.topic === activeTopic);
    }
    if (q) {
      list = list.filter(
        (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
      );
    }
    return list;
  }, [searchQuery, activeTopic]);

  const visibleFaqs =
    showAllFaq || activeTopic || searchQuery.trim()
      ? filteredFaqs
      : filteredFaqs.slice(0, 4);

  const handleWhatsAppClick = () => {
    showToast(
      'Layanan WhatsApp resmi GRATOZ segera hadir. Silakan gunakan tombol Kirim Pengaduan untuk menghubungi tim kami.',
      'info'
    );
  };

  const handleOpenComplaint = () => {
    if (!user) {
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Mengirim Pengaduan',
      });
      return;
    }
    setTicketModalOpen(true);
  };

  const handleSendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTicket(true);
    try {
      const res = await apiRequest<{ message: string; ticket: SupportTicket }>(
        '/support-tickets',
        {
          method: 'POST',
          body: JSON.stringify({ subject: ticketSubject, message: ticketMessage }),
        }
      );
      setTickets((prev) => [res.ticket, ...prev]);
      setTicketSubject('');
      setTicketMessage('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim pengaduan', 'error');
    } finally {
      setSendingTicket(false);
    }
  };

  const complaintFormContent = (
    <div className="space-y-4">
      <p className="text-xs text-slate-600 leading-relaxed">
        Laporkan kendala penukaran voucher, penolakan manfaat gratis di lokasi mitra, atau pertanyaan seputar akun Anda.
      </p>

      <form onSubmit={handleSendTicket} className="space-y-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Subjek Pengaduan
          </label>
          <input
            type="text"
            required
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            placeholder="Mis. Voucher aktif tidak bisa dipindai di kasir"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Detail Kendala
          </label>
          <textarea
            required
            rows={4}
            value={ticketMessage}
            onChange={(e) => setTicketMessage(e.target.value)}
            placeholder="Jelaskan kronologi singkat serta kode voucher atau nama mitra terkait..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
        <button
          type="submit"
          disabled={sendingTicket}
          className="gratoz-press w-full py-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold shadow-sm cursor-pointer"
        >
          {sendingTicket ? 'Mengirim...' : 'Kirim Pengaduan ke Tim GRATOZ'}
        </button>
      </form>

      {tickets.length > 0 && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <p className="text-xs font-extrabold text-slate-800">Riwayat Tiket Anda</p>
          {tickets.map((t) => (
            <div
              key={t.id}
              className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 truncate">{t.subject}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-bold shrink-0">
                  {t.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">{t.message}</p>
              {t.response_note && (
                <p className="text-[11px] text-[#0B7A4B] font-semibold pt-0.5">
                  Balasan Admin: {t.response_note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 flex flex-col bg-[#F7FAF8]">
      {/* Mobile Custom White Header */}
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Kembali"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <Link to="/" className="inline-flex flex-col items-center leading-none shrink-0">
            <span className="font-black text-[19px] tracking-tight text-[#044B2F]">GRATOZ</span>
            <svg width="68" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
              <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
            </svg>
          </Link>
          <h1 className="text-[14px] font-extrabold text-slate-900 truncate">Pusat Bantuan</h1>
        </header>
      )}

      <div
        className={`${isMobileView ? 'max-w-4xl px-3.5 py-3 space-y-3.5' : 'max-w-6xl px-6 py-4 space-y-5'} mx-auto w-full flex-1 flex flex-col`}
      >
        {/* Desktop Sub-header: Back + Pusat Bantuan | Gear Icon */}
        {!isMobileView && (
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
              <h1 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
                Pusat Bantuan
              </h1>
            </div>

            <Link
              to="/account"
              aria-label="Pengaturan Akun"
              title="Pengaturan Akun"
              className="w-10 h-10 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition shrink-0"
            >
              <Settings className="w-5.5 h-5.5 stroke-[2]" />
            </Link>
          </div>
        )}

        {/* Emerald Wave Hero Banner with Golden Bottom-Right Wave */}
        <section
          className={`gratoz-pop relative overflow-hidden rounded-[22px] text-white flex items-center justify-between shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
            isMobileView ? 'gap-2.5 px-3 pt-3 pb-3 min-h-[104px]' : 'gap-6 px-9 pt-4 pb-0 min-h-[158px]'
          }`}
          style={{
            background:
              'linear-gradient(116deg, #035937 0%, #077449 52%, #0B965A 88%, #077A4A 100%)',
          }}
        >
          {/* Layered Emerald Wave + Golden Right Wave */}
          <svg
            viewBox="0 0 960 160"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="helpWaveBright" x1="200" y1="0" x2="960" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.34" />
              </linearGradient>
              <linearGradient id="helpWaveDeep" x1="0" y1="160" x2="480" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 105C140 130 280 86 430 116C590 148 760 76 960 36V160H0V105Z" fill="url(#helpWaveBright)" />
            <path d="M0 0H260C180 34 125 88 0 142V0Z" fill="url(#helpWaveDeep)" />
            {!isMobileView && (
              <>
                <path d="M520 160C645 152 755 128 845 102C895 88 932 68 960 44V160H520Z" fill="#22C55E" fillOpacity="0.28" />
                <path d="M620 160C725 152 815 130 890 102C922 90 944 76 960 60V160H620Z" fill="#FFD23F" />
                <path d="M700 160C785 152 868 128 960 88V160H700Z" fill="#F5B700" />
              </>
            )}
          </svg>

          {/* Left: Friendly Illustrated Customer Support Emblem */}
          <div className={`relative z-10 shrink-0 flex items-end self-end ${isMobileView ? '-mb-3' : ''}`}>
            <svg
              width={isMobileView ? '74' : '136'}
              height={isMobileView ? '84' : '142'}
              viewBox="0 0 88 96"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="44" cy="40" r="28" fill="#86EFAC" fillOpacity="0.28" />
              <path d="M10 96C12 74 26 66 44 66C62 66 76 74 78 96H10Z" fill="#045A38" />
              <path d="M36 66L44 76L52 66" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="57" cy="83" r="5" fill="#10B981" />
              <text x="57" y="86.5" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900">G</text>
              <rect x="38" y="56" width="12" height="12" rx="5" fill="#F2C6A0" />
              <path d="M20 42C20 22 30 14 44 14C58 14 68 22 68 42C68 58 64 66 56 69H32C24 66 20 58 20 42Z" fill="#291D1A" />
              <ellipse cx="44" cy="40" rx="16.5" ry="18.5" fill="#F8D2B4" />
              <path d="M27 36C31 25 41 21 53 23C59 24 61 30 61 36C55 29 48 28 40 31C35 33 30 34 27 36Z" fill="#291D1A" />
              <circle cx="38" cy="40" r="2" fill="#291D1A" />
              <circle cx="50" cy="40" r="2" fill="#291D1A" />
              <ellipse cx="34" cy="44" rx="2.4" ry="1.2" fill="#F4A096" fillOpacity="0.55" />
              <ellipse cx="54" cy="44" rx="2.4" ry="1.2" fill="#F4A096" fillOpacity="0.55" />
              <path d="M38.5 47.5C40.5 51 47.5 51 49.5 47.5" stroke="#B45309" strokeWidth="2.1" strokeLinecap="round" />
              <path d="M25 40C25 23 33 14 44 14C55 14 63 23 63 40" stroke="#1F2937" strokeWidth="4" strokeLinecap="round" />
              <rect x="21" y="36" width="7" height="14" rx="3.5" fill="#374151" />
              <rect x="60" y="36" width="7" height="14" rx="3.5" fill="#374151" />
              <path d="M24.5 47C26 53 31 54.5 39 53.5" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="40.5" cy="53.2" r="2.2" fill="#1F2937" />
            </svg>
            {!isMobileView && (
              <>
                <svg width="24" height="36" viewBox="0 0 24 36" fill="none" className="mb-20 -ml-2 text-[#FFD23F]" aria-hidden="true">
                  <path d="M4 6L16 12" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
                  <path d="M6 19H20" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
                  <path d="M4 31L16 25" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
                </svg>
                <span className="h-[92px] w-px bg-white/40 mb-7 ml-3 shrink-0" aria-hidden="true" />
              </>
            )}
          </div>

          {/* Middle Text */}
          <div className={`relative z-10 min-w-0 flex-1 ${isMobileView ? 'space-y-1' : 'pb-4 space-y-2'}`}>
            <h2
              className={`${
                isMobileView ? 'text-[16px] leading-[1.15]' : 'text-[34px] leading-tight'
              } font-extrabold tracking-tight text-white drop-shadow-2xs`}
            >
              {isMobileView ? (
                <>
                  Halo, ada yang
                  <br />
                  bisa kami bantu?
                </>
              ) : (
                'Halo, ada yang bisa kami bantu?'
              )}
            </h2>
            <p
              className={`${
                isMobileView ? 'text-[9.5px]' : 'text-[15.5px] max-w-xl'
              } text-emerald-50/95 leading-snug`}
            >
              Temukan jawaban cepat, panduan penggunaan, atau sampaikan kendala Anda kepada tim GRATOZ.
            </p>
          </div>

          {/* Right: Dual Chat Bubble Stickers (White + Golden Yellow) */}
          <div className={`relative z-10 shrink-0 ${isMobileView ? '' : 'pb-3 pr-2'}`}>
            <svg
              width={isMobileView ? '70' : '142'}
              height={isMobileView ? '60' : '116'}
              viewBox="0 0 96 80"
              fill="none"
              className="drop-shadow-[0_10px_18px_rgba(2,63,39,0.4)]"
              aria-hidden="true"
            >
              <path
                d="M14 14C14 8.5 18.5 4 24 4H66C71.5 4 76 8.5 76 14V36C76 41.5 71.5 46 66 46H32L20 55V46H24C18.5 46 14 41.5 14 36V14Z"
                fill="#FFFFFF"
                transform="rotate(-8 45 28)"
              />
              <g transform="rotate(-8 45 28)">
                <rect x="26" y="16" width="38" height="4.5" rx="2.2" fill="#0B7A4B" />
                <rect x="26" y="25" width="30" height="4.5" rx="2.2" fill="#0B7A4B" />
                <rect x="26" y="34" width="18" height="4.5" rx="2.2" fill="#10B981" />
              </g>
              <path
                d="M44 46C44 41.6 47.6 38 52 38H84C88.4 38 92 41.6 92 46V60C92 64.4 88.4 68 84 68H80V75L71 68H52C47.6 68 44 64.4 44 60V46Z"
                fill="#FFD23F"
              />
              <circle cx="58" cy="53" r="3" fill="#044B2F" />
              <circle cx="68" cy="53" r="3" fill="#044B2F" />
              <circle cx="78" cy="53" r="3" fill="#044B2F" />
            </svg>
          </div>
        </section>

        {/* Pill Search Bar */}
        <div className="relative">
          <Search
            className={`${
              isMobileView ? 'w-4 h-4 left-4' : 'w-5 h-5 left-5'
            } text-[#044B2F] absolute top-1/2 -translate-y-1/2 pointer-events-none`}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari bantuan... (contoh: cara klaim voucher)"
            className={`w-full rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 text-slate-900 placeholder:text-slate-500 shadow-2xs focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100 ${
              isMobileView ? 'pl-11 pr-4 py-2.5 text-xs' : 'pl-13 pr-5 py-3 text-sm'
            }`}
          />
        </div>

        {/* Role-based User Guide Card (interactive pop-up + downloadable PDF after login) */}
        {user ? (
          <div className={`rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-[#ECFDF5] via-white to-[#FFFBEB] ${isMobileView ? 'p-3.5 space-y-2.5' : 'px-5 py-4 flex items-center justify-between gap-4'} shadow-2xs`}>
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#0B7A4B] text-[#FFD23F] flex items-center justify-center shrink-0 shadow-xs">
                <BookOpen className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <span className="px-2 py-0.5 rounded-full bg-[#0B7A4B]/10 text-[#0B7A4B] text-[9.5px] font-black tracking-wide">
                    {ROLE_GUIDES[user.role].badgeLabel}
                  </span>
                  <span className="text-[10.5px] font-bold text-slate-500">Pop-up &amp; PDF Resmi</span>
                </div>
                <h3 className={`${isMobileView ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900 leading-snug`}>
                  {ROLE_GUIDES[user.role].title}
                </h3>
                <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                  Pelajari langkah penggunaan sesuai peran Anda atau simpan sebagai dokumen PDF offline.
                </p>
              </div>
            </div>
            <div className={`flex items-center gap-2 shrink-0 ${isMobileView ? 'grid grid-cols-2' : ''}`}>
              <button
                type="button"
                onClick={() => openGuide(user.role)}
                className="gratoz-press px-3.5 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Buka Panduan</span>
              </button>
              <button
                type="button"
                disabled={downloadingGuidePdf}
                onClick={handleQuickDownloadGuidePdf}
                className="gratoz-press px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-[#0B7A4B]/40 text-[#0B7A4B] text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {downloadingGuidePdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={`rounded-2xl border border-slate-200/80 bg-white ${isMobileView ? 'p-3 flex items-start gap-2.5' : 'px-5 py-3.5 flex items-center justify-between gap-4'} shadow-2xs`}>
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  Panduan Lengkap per Jenis Pengguna (Pop-up &amp; PDF)
                </p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Tersedia setelah login untuk Member, Owner Mitra, Staff Mitra, Marketing, Management &amp; Admin.
                </p>
              </div>
            </div>
            {!isMobileView && (
              <Link
                to="/login"
                className="px-4 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold whitespace-nowrap shrink-0"
              >
                Masuk Sekarang
              </Link>
            )}
          </div>
        )}

        {/* Desktop 2-Column Body (Topik Bantuan 4×2 Left + FAQ Accordion Right) */}
        {isMobileView ? (
          <>
            {/* Topik Bantuan 4×2 Grid */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-extrabold text-slate-900">Topik Bantuan</h3>
                {activeTopic && (
                  <button
                    type="button"
                    onClick={() => setActiveTopic(null)}
                    className="text-[11px] font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                  >
                    Reset Topik
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {filteredTopics.map((topic) => {
                  const Icon = topic.icon;
                  const selected = activeTopic === topic.key;
                  return (
                    <button
                      key={topic.key}
                      type="button"
                      onClick={() => setActiveTopic(selected ? null : topic.key)}
                      className={`gratoz-press rounded-2xl border p-2.5 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer min-h-[78px] ${
                        selected
                          ? 'bg-[#E6F5EE] border-[#0B7A4B] shadow-xs'
                          : 'bg-white border-slate-200/80 hover:border-emerald-300 shadow-[0_2px_10px_-8px_rgba(15,23,42,0.2)]'
                      }`}
                    >
                      <Icon
                        className={`w-6 h-6 stroke-[1.9] ${
                          selected ? 'text-[#044B2F]' : 'text-[#0B7A4B]'
                        }`}
                      />
                      <span className="text-[9.5px] font-extrabold text-slate-800 leading-[1.18]">
                        {topic.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* FAQ Accordion Section */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-extrabold text-slate-900">
                  Pertanyaan yang Sering Ditanyakan (FAQ)
                </h3>
                {!activeTopic && !searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowAllFaq((prev) => !prev)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#0B7A4B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{showAllFaq ? 'Ringkas' : 'Lihat Semua'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {visibleFaqs.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center text-xs text-slate-500">
                  Tidak ditemukan FAQ yang cocok dengan pencarian Anda. Coba kata kunci lain atau kirim pengaduan ke tim kami.
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleFaqs.map((faq) => {
                    const isOpen = openFaqQuestion === faq.q;
                    return (
                      <div
                        key={faq.q}
                        className={`rounded-2xl border overflow-hidden transition ${
                          isOpen
                            ? 'bg-[#F2FBF6] border-emerald-200'
                            : 'bg-white border-slate-200/80 hover:border-emerald-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqQuestion(isOpen ? null : faq.q)}
                          className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <HelpCircle className="w-[18px] h-[18px] text-[#0B7A4B] shrink-0" />
                          <span className="flex-1 text-[11.5px] font-extrabold text-slate-900 leading-snug">
                            {faq.q}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#0B7A4B] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-3.5 pb-3 pl-[42px] text-[11px] text-slate-600 leading-relaxed">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Cream Hint Card */}
            <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-3 flex items-start gap-2.5 mt-auto">
              <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
              <div className="text-[11px] leading-snug">
                <p className="font-extrabold text-slate-900">Belum menemukan jawaban?</p>
                <p className="text-slate-700 mt-0.5">
                  Silakan hubungi tim kami melalui formulir pengaduan di bawah ini.
                </p>
              </div>
            </div>

            {/* Dual Pill Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleWhatsAppClick}
                className="gratoz-press py-3 px-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/55 text-[#044B2F] text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <WhatsAppOutlineIcon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                <span>Hubungi via WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleOpenComplaint}
                className="gratoz-press py-3 px-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
              >
                <PenSquare className="w-4 h-4 shrink-0" />
                <span>Kirim Pengaduan</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[0.95fr_1.15fr] gap-7 items-start">
              {/* Left: Topik Bantuan 4×2 Grid */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[19px] font-extrabold text-slate-900 tracking-tight">
                    Topik Bantuan
                  </h3>
                  {activeTopic && (
                    <button
                      type="button"
                      onClick={() => setActiveTopic(null)}
                      className="text-xs font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
                    >
                      Reset Topik
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-3">
                  {filteredTopics.map((topic) => {
                    const Icon = topic.icon;
                    const selected = activeTopic === topic.key;
                    return (
                      <button
                        key={topic.key}
                        type="button"
                        onClick={() => setActiveTopic(selected ? null : topic.key)}
                        className={`gratoz-press rounded-2xl border p-3.5 flex flex-col items-center justify-center gap-2 text-center transition cursor-pointer min-h-[104px] ${
                          selected
                            ? 'bg-[#E6F5EE] border-[#0B7A4B] shadow-xs'
                            : 'bg-white border-slate-200/80 hover:border-emerald-300 shadow-[0_3px_12px_-6px_rgba(15,23,42,0.14)]'
                        }`}
                      >
                        <Icon
                          className={`w-8 h-8 stroke-[1.9] ${
                            selected ? 'text-[#044B2F]' : 'text-[#0B7A4B]'
                          }`}
                        />
                        <span className="text-[12px] font-extrabold text-slate-900 leading-[1.18]">
                          {topic.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Right: FAQ Accordion */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[19px] font-extrabold text-slate-900 tracking-tight">
                    Pertanyaan yang Sering Ditanyakan (FAQ)
                  </h3>
                  {!activeTopic && !searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setShowAllFaq((prev) => !prev)}
                      className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#0B7A4B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{showAllFaq ? 'Ringkas' : 'Lihat Semua'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {visibleFaqs.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-500">
                    Tidak ditemukan FAQ yang cocok dengan pencarian Anda. Coba kata kunci lain atau kirim pengaduan ke tim kami.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleFaqs.map((faq) => {
                      const isOpen = openFaqQuestion === faq.q;
                      return (
                        <div
                          key={faq.q}
                          className={`rounded-2xl border overflow-hidden transition ${
                            isOpen
                              ? 'bg-[#EAF7F0] border-emerald-200'
                              : 'bg-[#F3FAF6] border-emerald-100/90 hover:border-emerald-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setOpenFaqQuestion(isOpen ? null : faq.q)}
                            className="w-full px-4 py-3 flex items-center gap-3 text-left cursor-pointer"
                          >
                            <HelpCircle className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                            <span className="flex-1 text-[13.5px] font-extrabold text-slate-900 leading-snug">
                              {faq.q}
                            </span>
                            <ChevronDown
                              className={`w-4.5 h-4.5 text-[#0B7A4B] shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-3.5 pl-[48px] text-[13px] text-slate-700 leading-relaxed">
                              {faq.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Bottom 1-Row Callout + WhatsApp + Kirim Pengaduan Buttons */}
            <div className="grid grid-cols-[1.15fr_auto_auto] gap-4 items-center pt-1">
              <div className="rounded-2xl bg-[#FFF8E4] border border-[#F5E3AC]/90 px-5 py-3.5 flex items-center gap-3.5">
                <Info className="w-6 h-6 text-[#D97706] shrink-0" />
                <div className="leading-snug min-w-0">
                  <p className="text-[15.5px] font-extrabold text-[#044B2F]">
                    Belum menemukan jawaban?
                  </p>
                  <p className="text-[12.5px] text-slate-700 mt-0.5">
                    Silakan hubungi tim kami melalui formulir pengaduan di bawah ini.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleWhatsAppClick}
                className="gratoz-press px-7 py-3.5 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/70 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer whitespace-nowrap transition"
              >
                <WhatsAppOutlineIcon className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span>Hubungi via WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleOpenComplaint}
                className="gratoz-press px-8 py-3.5 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-sm cursor-pointer whitespace-nowrap transition"
              >
                <PenSquare className="w-5 h-5 shrink-0" />
                <span>Kirim Pengaduan</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Complaint Form Modal / Bottom Sheet */}
      {ticketModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup formulir pengaduan"
              onClick={() => setTicketModalOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[84%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Kirim Pengaduan &amp; Riwayat Tiket
                </h3>
                <button
                  type="button"
                  onClick={() => setTicketModalOpen(false)}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar">
                {complaintFormContent}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
