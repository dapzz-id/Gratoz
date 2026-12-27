import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudUpload,
  Database,
  Download,
  Gift,
  GitBranch,
  Globe,
  Info,
  KeyRound,
  Languages,
  Layers,
  Lock,
  Plug,
  RotateCcw,
  RotateCw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Store,
  Ticket,
  Upload,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  AdminDualGearsOutlineSvg,
  AdminHeroRibbonBg,
  AdminSlidersBoxSvg,
} from './AdminHeroArtwork';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';

const STORAGE_KEY = 'gratoz_admin_system_settings';

interface SystemConfig {
  appName: string;
  publicDomain: string;
  timezone: string;
  language: string;
  defaultClaimLimit: string;
  defaultNewSegmentPct: string;
  voucherCodePrefix: string;
  qrExpiryMinutes: string;
  defaultOperatingHours: string;
  reviewSlaHours: string;
  requirePartnerApproval: boolean;
  enablePublicReviews: boolean;
  otpEnabled: boolean;
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  backupSchedule: string;
  retentionDays: string;
  programTermsSummary: string;
}

const DEFAULT_CONFIG: SystemConfig = {
  appName: 'GRATOZ',
  publicDomain: 'gratoz.id',
  timezone: 'WIB (Asia/Jakarta)',
  language: 'Bahasa Indonesia',
  defaultClaimLimit: '1',
  defaultNewSegmentPct: '70',
  voucherCodePrefix: 'GRZ',
  qrExpiryMinutes: '5',
  defaultOperatingHours: '09:00 - 21:00',
  reviewSlaHours: '24',
  requirePartnerApproval: true,
  enablePublicReviews: true,
  otpEnabled: true,
  whatsappEnabled: true,
  emailEnabled: true,
  backupSchedule: 'Harian (02:00 WIB)',
  retentionDays: '365',
  programTermsSummary: 'Manfaat utama program gratis tanpa syarat pembelian tersembunyi.',
};

interface SettingTile {
  key: string;
  label: string;
  desc: string;
  icon: typeof Settings;
  editorKey: EditorModalKey;
}

type EditorModalKey =
  | 'profile'
  | 'domain'
  | 'region'
  | 'program_rules'
  | 'schedule'
  | 'terms'
  | 'voucher_format'
  | 'quota'
  | 'validation'
  | 'partner_reg'
  | 'approval'
  | 'reviews'
  | 'security'
  | 'integration'
  | 'backup'
  | 'about';

export function AdminSystemSettingsView() {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const secMainRef = useRef<HTMLElement>(null);
  const secProgramRef = useRef<HTMLElement>(null);
  const secVoucherRef = useRef<HTMLElement>(null);
  const secPartnerRef = useRef<HTMLElement>(null);
  const secSecurityRef = useRef<HTMLElement>(null);
  const secAboutRef = useRef<HTMLElement>(null);

  const [config, setConfig] = useState<SystemConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<SystemConfig>) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const [health, setHealth] = useState<{ status: string; version: string }>({
    status: 'Normal',
    version: 'v1.1',
  });
  const [editor, setEditor] = useState<EditorModalKey | null>(null);
  const [ioModalOpen, setIoModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ status: string; version: string }>('/health')
      .then((res) => {
        if (active) {
          setHealth({
            status: res.status === 'ok' ? 'Normal' : 'Pantau',
            version: res.version ? `v${res.version}` : 'v1.1',
          });
        }
      })
      .catch(() => {
        if (active) setHealth({ status: 'Offline', version: 'v1.1' });
      });
    return () => {
      active = false;
    };
  }, []);

  const persistConfig = (next: SystemConfig, message = 'Perubahan konfigurasi sistem disimpan.') => {
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      showToast(message, 'success');
    } catch {
      showToast('Gagal menyimpan konfigurasi ke browser.', 'error');
    }
  };

  const handleReset = () => {
    persistConfig(DEFAULT_CONFIG, 'Pengaturan dikembalikan ke nilai bawaan.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `konfigurasi-gratoz-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Berkas konfigurasi JSON berhasil diunduh.', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<SystemConfig>;
        persistConfig({ ...DEFAULT_CONFIG, ...parsed }, 'Konfigurasi berhasil diimpor.');
        setIoModalOpen(false);
      } catch {
        showToast('Format berkas JSON tidak valid.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const shortcutTiles = [
    { label: 'Umum & Aplikasi', icon: Settings, bg: 'bg-[#EEFBF3]', border: 'border-[#D4F3E0]', iconCls: 'text-[#0B9E4E]', onClick: () => secMainRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: 'Program & Layanan', icon: Layers, bg: 'bg-[#EEF6FF]', border: 'border-[#D7E9FF]', iconCls: 'text-[#0B7A4B]', onClick: () => secProgramRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: 'Voucher & Kuota', icon: Ticket, bg: 'bg-[#FFF9EB]', border: 'border-[#FCE9BA]', iconCls: 'text-amber-500', onClick: () => secVoucherRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: 'Member & Keanggotaan', icon: Users, bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]', iconCls: 'text-[#0B9E4E]', onClick: () => setEditor('quota') },
    { label: 'Mitra & Verifikasi', icon: Store, bg: 'bg-[#FEFCE8]', border: 'border-[#FEF08A]', iconCls: 'text-[#0B7A4B]', onClick: () => secPartnerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: 'Notifikasi & Komunikasi', icon: Bell, bg: 'bg-[#FFF1F3]', border: 'border-[#FCD9DF]', iconCls: 'text-rose-500', onClick: () => setEditor('integration') },
    { label: 'Keamanan & Privasi', icon: ShieldCheck, bg: 'bg-[#F5F3FF]', border: 'border-[#DDD6FE]', iconCls: 'text-violet-600', onClick: () => secSecurityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: 'Data & Integrasi', icon: Database, bg: 'bg-[#EEFBF3]', border: 'border-[#D4F3E0]', iconCls: 'text-[#0B9E4E]', onClick: () => setEditor('integration') },
    { label: 'Alur Operasional', icon: GitBranch, bg: 'bg-[#EEF6FF]', border: 'border-[#D7E9FF]', iconCls: 'text-violet-600', onClick: () => setEditor('approval') },
    { label: 'Parameter Sistem', icon: SlidersHorizontal, bg: 'bg-[#FFF9EB]', border: 'border-[#FCE9BA]', iconCls: 'text-[#0B7A4B]', onClick: () => setEditor('voucher_format') },
    { label: 'Backup & Pemulihan', icon: CloudUpload, bg: 'bg-[#F5F3FF]', border: 'border-[#DDD6FE]', iconCls: 'text-violet-600', onClick: () => setEditor('backup') },
    { label: 'Tentang Sistem & Versi', icon: Info, bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]', iconCls: 'text-[#0B9E4E]', onClick: () => setEditor('about') },
  ];

  const groups: {
    id: string;
    ref: React.RefObject<HTMLElement | null>;
    title: string;
    icon: typeof Settings;
    items: SettingTile[];
  }[] = [
    {
      id: 'main',
      ref: secMainRef,
      title: 'Pengaturan Utama',
      icon: Settings,
      items: [
        { key: 'profile', label: 'Profil Aplikasi', desc: 'Nama, logo, warna, ikon, dan tampilan utama.', icon: Smartphone, editorKey: 'profile' },
        { key: 'domain', label: 'Domain & URL', desc: 'Atur domain, subdomain, dan tautan publik.', icon: Globe, editorKey: 'domain' },
        { key: 'region', label: 'Bahasa & Wilayah', desc: 'Bahasa aplikasi, format tanggal, dan zona waktu.', icon: Languages, editorKey: 'region' },
      ],
    },
    {
      id: 'program',
      ref: secProgramRef,
      title: 'Pengaturan Program & Layanan',
      icon: Gift,
      items: [
        { key: 'rules', label: 'Aturan Program', desc: 'Atur ketentuan program per kategori (FOOD, dll).', icon: Utensils, editorKey: 'program_rules' },
        { key: 'schedule', label: 'Periode & Jadwal', desc: 'Jam operasional, periode promo, dan masa berlaku.', icon: Calendar, editorKey: 'schedule' },
        { key: 'terms', label: 'Syarat & Ketentuan', desc: 'Aturan umum, kebijakan promo, dan penggunaan.', icon: ShieldCheck, editorKey: 'terms' },
      ],
    },
    {
      id: 'voucher',
      ref: secVoucherRef,
      title: 'Pengaturan Voucher & Kuota',
      icon: Ticket,
      items: [
        { key: 'format', label: 'Format Voucher', desc: 'Kode, QR, jenis, dan format penukaran.', icon: SlidersHorizontal, editorKey: 'voucher_format' },
        { key: 'quota', label: 'Kuota & Pembatasan', desc: 'Kuota harian, per member, dan aturan kunjungan ulang.', icon: Database, editorKey: 'quota' },
        { key: 'validation', label: 'Validasi & Klaim', desc: 'Metode verifikasi, batas klaim, dan anti penyalahgunaan.', icon: RotateCw, editorKey: 'validation' },
      ],
    },
    {
      id: 'partner',
      ref: secPartnerRef,
      title: 'Pengaturan Mitra & Verifikasi',
      icon: Store,
      items: [
        { key: 'reg', label: 'Registrasi Mitra', desc: 'Formulir, dokumen, dan syarat pendaftaran.', icon: UserPlus, editorKey: 'partner_reg' },
        { key: 'approval', label: 'Verifikasi & Persetujuan', desc: 'Atur verifikasi, standar dokumen, dan SLA.', icon: ShieldCheck, editorKey: 'approval' },
        { key: 'reviews', label: 'Rating & Ulasan', desc: 'Aturan ulasan, moderasi, dan publikasi rating.', icon: Star, editorKey: 'reviews' },
      ],
    },
    {
      id: 'security',
      ref: secSecurityRef,
      title: 'Pengaturan Keamanan & Integrasi',
      icon: Lock,
      items: [
        { key: 'sec', label: 'Keamanan Akun', desc: 'Kebijakan password, OTP, dan sesi login.', icon: KeyRound, editorKey: 'security' },
        { key: 'int', label: 'Integrasi Sistem', desc: 'Pengaturan API, WhatsApp, email, dan sistem eksternal.', icon: Plug, editorKey: 'integration' },
        { key: 'bak', label: 'Backup & Retensi Data', desc: 'Jadwal backup, penyimpanan, dan masa retensi data.', icon: Database, editorKey: 'backup' },
      ],
    },
  ];

  const renderEditorFields = () => {
    if (editor === 'profile') {
      return (
        <div className="space-y-2.5">
          <label className="block font-bold text-slate-700">Nama Aplikasi</label>
          <input value={config.appName} onChange={(e) => setConfig((c) => ({ ...c, appName: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
        </div>
      );
    }
    if (editor === 'domain') {
      return (
        <div className="space-y-2.5">
          <label className="block font-bold text-slate-700">Domain Utama Publik</label>
          <input value={config.publicDomain} onChange={(e) => setConfig((c) => ({ ...c, publicDomain: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
        </div>
      );
    }
    if (editor === 'region') {
      return (
        <div className="space-y-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Bahasa</label>
            <input value={config.language} onChange={(e) => setConfig((c) => ({ ...c, language: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Zona Waktu</label>
            <input value={config.timezone} onChange={(e) => setConfig((c) => ({ ...c, timezone: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
        </div>
      );
    }
    if (editor === 'program_rules' || editor === 'terms') {
      return (
        <div className="space-y-2.5">
          <label className="block font-bold text-slate-700">Ringkasan Ketentuan Program</label>
          <textarea rows={3} value={config.programTermsSummary} onChange={(e) => setConfig((c) => ({ ...c, programTermsSummary: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
        </div>
      );
    }
    if (editor === 'schedule') {
      return (
        <div className="space-y-2.5">
          <label className="block font-bold text-slate-700">Jam Operasional Default Cabang</label>
          <input value={config.defaultOperatingHours} onChange={(e) => setConfig((c) => ({ ...c, defaultOperatingHours: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
        </div>
      );
    }
    if (editor === 'voucher_format' || editor === 'validation') {
      return (
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Prefix Kode</label>
            <input value={config.voucherCodePrefix} onChange={(e) => setConfig((c) => ({ ...c, voucherCodePrefix: e.target.value.toUpperCase() }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Masa QR (menit)</label>
            <input type="number" min={1} value={config.qrExpiryMinutes} onChange={(e) => setConfig((c) => ({ ...c, qrExpiryMinutes: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
        </div>
      );
    }
    if (editor === 'quota') {
      return (
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Batas Klaim / Member</label>
            <input type="number" min={1} value={config.defaultClaimLimit} onChange={(e) => setConfig((c) => ({ ...c, defaultClaimLimit: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Porsi Member Baru (%)</label>
            <input type="number" min={0} max={100} value={config.defaultNewSegmentPct} onChange={(e) => setConfig((c) => ({ ...c, defaultNewSegmentPct: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
        </div>
      );
    }
    if (editor === 'partner_reg' || editor === 'approval') {
      return (
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 cursor-pointer">
            <span>Wajib persetujuan Admin sebelum mitra aktif</span>
            <input type="checkbox" checked={config.requirePartnerApproval} onChange={(e) => setConfig((c) => ({ ...c, requirePartnerApproval: e.target.checked }))} className="accent-[#0B7A4B] w-4 h-4" />
          </label>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target SLA Verifikasi (jam)</label>
            <input type="number" min={1} value={config.reviewSlaHours} onChange={(e) => setConfig((c) => ({ ...c, reviewSlaHours: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
        </div>
      );
    }
    if (editor === 'reviews') {
      return (
        <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 cursor-pointer">
          <span>Tampilkan rating &amp; ulasan di katalog publik</span>
          <input type="checkbox" checked={config.enablePublicReviews} onChange={(e) => setConfig((c) => ({ ...c, enablePublicReviews: e.target.checked }))} className="accent-[#0B7A4B] w-4 h-4" />
        </label>
      );
    }
    if (editor === 'security') {
      return (
        <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 cursor-pointer">
          <span>Aktifkan login OTP tanpa KTP untuk member</span>
          <input type="checkbox" checked={config.otpEnabled} onChange={(e) => setConfig((c) => ({ ...c, otpEnabled: e.target.checked }))} className="accent-[#0B7A4B] w-4 h-4" />
        </label>
      );
    }
    if (editor === 'integration') {
      return (
        <div className="space-y-2.5">
          <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 cursor-pointer">
            <span>Integrasi WhatsApp</span>
            <input type="checkbox" checked={config.whatsappEnabled} onChange={(e) => setConfig((c) => ({ ...c, whatsappEnabled: e.target.checked }))} className="accent-[#0B7A4B] w-4 h-4" />
          </label>
          <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 cursor-pointer">
            <span>Notifikasi Email Sistem</span>
            <input type="checkbox" checked={config.emailEnabled} onChange={(e) => setConfig((c) => ({ ...c, emailEnabled: e.target.checked }))} className="accent-[#0B7A4B] w-4 h-4" />
          </label>
        </div>
      );
    }
    if (editor === 'backup') {
      return (
        <div className="space-y-2.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Jadwal Backup</label>
            <input value={config.backupSchedule} onChange={(e) => setConfig((c) => ({ ...c, backupSchedule: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Retensi Data (hari)</label>
            <input type="number" min={30} value={config.retentionDays} onChange={(e) => setConfig((c) => ({ ...c, retentionDays: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-2 text-xs text-slate-600">
        <p><strong className="text-slate-900">Aplikasi:</strong> {config.appName}</p>
        <p><strong className="text-slate-900">Versi API:</strong> {health.version}</p>
        <p><strong className="text-slate-900">Status Layanan:</strong> {health.status}</p>
        <p><strong className="text-slate-900">Domain:</strong> {config.publicDomain}</p>
        <p className="text-[11px] text-slate-500 pt-1">
          Preferensi konfigurasi ini tersimpan di browser Admin (ekspor JSON untuk cadangan).
        </p>
      </div>
    );
  };

  return (
    <>
      {!isMobileView ? (
        <div className="space-y-4">
          {/* Desktop Emerald Wave Hero Banner */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[26px] text-white px-7 py-5 min-h-[124px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />
            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminDualGearsOutlineSvg className="w-16 h-16 shrink-0" />
              <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
                  Pengaturan Operasional &amp; Konfigurasi Sistem
                </h2>
                <p className="text-[14.5px] text-emerald-50/95 font-medium">
                  Atur parameter operasional, aturan program, alur layanan, notifikasi, dan konfigurasi umum GRATOZ.
                </p>
              </div>
            </div>
            <AdminSlidersBoxSvg className="relative z-10 w-[92px] h-[82px] shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.25)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* 12 Pastel Shortcut Tiles in 1 Horizontal Row */}
          <div className="grid grid-cols-12 gap-2.5">
            {shortcutTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={tile.onClick}
                  className={`gratoz-press rounded-[20px] border ${tile.bg} ${tile.border} px-1.5 py-3.5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition hover:brightness-[0.97] min-h-[106px]`}
                >
                  <Icon className={`w-8 h-8 ${tile.iconCls} shrink-0 stroke-[2]`} />
                  <span className="text-[11px] font-extrabold text-slate-800 leading-[1.18]">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2-Column Grouped Settings Grid + Status/Version Card */}
          <div className="grid grid-cols-2 gap-4">
            {groups.map((grp) => {
              const HeadIcon = grp.icon;
              return (
                <section
                  key={grp.id}
                  ref={grp.ref}
                  className="bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden scroll-mt-14"
                >
                  <div className="px-4 py-2.5 bg-gradient-to-r from-[#EBF9F1] via-[#F4FCF7] to-white border-b border-emerald-100/80 flex items-center gap-2.5">
                    <HeadIcon className="w-5.5 h-5.5 text-[#0A6A42] shrink-0" />
                    <h3 className="text-[17px] font-black text-slate-900">{grp.title}</h3>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-slate-100">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setEditor(item.editorKey)}
                          className="text-left p-4 flex items-center gap-2.5 hover:bg-emerald-50/45 cursor-pointer transition min-w-0"
                        >
                          <Icon className="w-7 h-7 text-[#0A6A42] shrink-0 stroke-[1.9]" />
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-black text-slate-900 leading-tight">
                              {item.label}
                            </p>
                            <p className="text-[10.5px] text-slate-600 leading-snug line-clamp-2 mt-1">
                              {item.desc}
                            </p>
                          </div>
                          <ChevronRight className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Right Card of Row 3: Status Sistem & Versi Aplikasi */}
            <section
              ref={secAboutRef}
              onClick={() => setEditor('about')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setEditor('about');
              }}
              className="bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] px-6 py-5 flex items-center justify-between gap-4 cursor-pointer hover:border-emerald-300 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Activity className="w-7 h-7 text-[#0A6A42] shrink-0 stroke-[2.2]" />
                <span className="text-[17px] font-black text-slate-900 whitespace-nowrap">
                  Status Sistem
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[13px] font-extrabold whitespace-nowrap ${
                    health.status === 'Normal'
                      ? 'bg-[#DCFCE7] text-[#0B7A4B]'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {health.status}
                </span>
              </div>

              <span className="h-10 w-px bg-slate-200 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-3 shrink-0">
                <Clock className="w-6.5 h-6.5 text-[#0A6A42] shrink-0" />
                <span className="text-[17px] font-black text-slate-900 whitespace-nowrap">
                  Versi Aplikasi
                </span>
                <span className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[13px] font-extrabold text-slate-700 whitespace-nowrap">
                  {health.version}
                </span>
                <ChevronRight className="w-5 h-5 text-[#0A6A42]" />
              </div>
            </section>
          </div>

          {/* Bottom 3 Full-Width Pill Buttons */}
          <div className="grid grid-cols-3 gap-5 pt-0.5">
            <button
              type="button"
              onClick={handleReset}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <RotateCcw className="w-5 h-5 text-[#0A6A42]" />
              <span>Reset Pengaturan</span>
            </button>

            <button
              type="button"
              onClick={() => setIoModalOpen(true)}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0A6A42]/75 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <Upload className="w-5 h-5 text-[#0A6A42]" />
              <span>Impor / Ekspor Konfigurasi</span>
            </button>

            <button
              type="button"
              onClick={() => persistConfig(config)}
              className="gratoz-press py-3.5 px-6 rounded-full text-white text-[15.5px] font-black inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)]"
              style={{
                background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
              }}
            >
              <Save className="w-5 h-5" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </div>
      ) : (
    <div
      className="rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white"
    >
      {/* Emerald Ribbon Hero Banner */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3 pt-3.5 pb-8' : 'px-7 pt-5 pb-11'
        }`}
        style={{
          background:
            'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
        }}
      >
        <AdminHeroRibbonBg />
        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminDualGearsOutlineSvg
              className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <h2
                className={`${
                  isMobileView ? 'text-[13.5px]' : 'text-xl'
                } font-extrabold leading-tight tracking-tight`}
              >
                Pengaturan Operasional &amp; Konfigurasi Sistem
              </h2>
              <p
                className={`${
                  isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'
                } text-emerald-50/92 max-w-lg`}
              >
                Atur parameter operasional, aturan program, alur layanan, notifikasi, dan konfigurasi umum GRATOZ.
              </p>
            </div>
          </div>
          <AdminSlidersBoxSvg
            className={
              isMobileView ? 'w-[50px] h-[44px] shrink-0' : 'w-[68px] h-[60px] shrink-0'
            }
          />
        </div>
      </section>

      {/* Overlapping White Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView
            ? 'rounded-t-[20px] px-2.5 pt-3 pb-3 space-y-2.5'
            : 'rounded-t-[26px] px-5 pt-4 pb-5 space-y-3.5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
      >
        {/* 12 Pastel Shortcut Tiles Grid (6x2 matching reference image!) */}
        <div className={`grid grid-cols-6 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          {shortcutTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={tile.onClick}
                className={`gratoz-press rounded-2xl border ${tile.bg} ${tile.border} flex flex-col items-center justify-center text-center cursor-pointer transition hover:brightness-[0.98] ${
                  isMobileView ? 'px-0.5 py-2 gap-1' : 'px-2 py-3 gap-1.5'
                }`}
              >
                <Icon className={`${isMobileView ? 'w-4 h-4' : 'w-5.5 h-5.5'} ${tile.iconCls} shrink-0`} />
                <span
                  className={`${
                    isMobileView ? 'text-[6.8px] leading-[1.15]' : 'text-[10.5px] leading-tight'
                  } font-bold text-slate-800`}
                >
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 5 Grouped Setting Cards (3 columns per card matching reference image!) */}
        <div className={isMobileView ? 'space-y-2' : 'space-y-3'}>
          {groups.map((grp) => {
            const HeadIcon = grp.icon;
            return (
              <section
                key={grp.id}
                ref={grp.ref}
                className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden scroll-mt-14"
              >
                <div
                  className={`${
                    isMobileView ? 'px-2.5 py-1.5' : 'px-4 py-2.5'
                  } border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-1.5`}
                >
                  <HeadIcon className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                  <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900`}>
                    {grp.title}
                  </h3>
                </div>

                <div className="grid grid-cols-3 divide-x divide-slate-100">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setEditor(item.editorKey)}
                        className={`text-left flex items-center gap-1.5 hover:bg-emerald-50/40 cursor-pointer transition min-w-0 ${
                          isMobileView ? 'p-2' : 'p-3.5 gap-2.5'
                        }`}
                      >
                        <Icon className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5'} text-[#0B7A4B] shrink-0`} />
                        <div className="flex-1 min-w-0">
                          <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-tight truncate`}>
                            {item.label}
                          </p>
                          <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} text-slate-500 leading-snug line-clamp-2 mt-0.5`}>
                            {item.desc}
                          </p>
                        </div>
                        <ChevronRight className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Status Sistem & Versi Aplikasi Strip */}
        <section
          ref={secAboutRef}
          onClick={() => setEditor('about')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setEditor('about');
          }}
          className={`rounded-2xl bg-white border border-slate-200/85 shadow-2xs flex items-center justify-between gap-2 cursor-pointer hover:border-emerald-300 transition ${
            isMobileView ? 'px-2.5 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Activity className={`${isMobileView ? 'w-4 h-4' : 'w-4.5 h-4.5'} text-[#0B7A4B] shrink-0`} />
            <span className={`${isMobileView ? 'text-[10px]' : 'text-xs'} font-extrabold text-slate-900`}>
              Status Sistem
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full font-extrabold ${
                health.status === 'Normal'
                  ? 'bg-[#DCFCE7] text-[#0B7A4B]'
                  : 'bg-amber-100 text-amber-800'
              } ${isMobileView ? 'px-2 py-0.5 text-[8.5px]' : 'px-2.5 py-0.5 text-[11px]'}`}
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              {health.status}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 border-l border-slate-200 pl-2.5">
            <Clock className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} font-extrabold text-slate-900`}>
              Versi Aplikasi
            </span>
            <span className={`${isMobileView ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'} rounded-md bg-slate-100 font-bold text-slate-700`}>
              {health.version}
            </span>
            <ChevronRight className="w-4 h-4 text-[#0B7A4B]" />
          </div>
        </section>

        {/* Bottom 3 Action Pill Buttons */}
        <div className={`grid grid-cols-[0.95fr_1.35fr_1fr] pt-1 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
          <button
            type="button"
            onClick={handleReset}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <RotateCcw className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Reset Pengaturan</span>
          </button>

          <button
            type="button"
            onClick={() => setIoModalOpen(true)}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <Upload className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Impor / Ekspor</span>
          </button>

          <button
            type="button"
            onClick={() => persistConfig(config)}
            className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
              isMobileView ? 'py-2 px-1.5 gap-1 text-[8px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <Save className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
            <span className="truncate">Simpan Perubahan</span>
          </button>
        </div>
      </div>
    </div>
      )}

      {/* Setting Editor Modal */}
      {editor &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setEditor(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  {editor === 'about' ? 'Tentang Sistem & Versi' : 'Ubah Konfigurasi'}
                </h4>
                <button type="button" onClick={() => setEditor(null)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 text-xs space-y-3">
                {renderEditorFields()}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setEditor(null)} className="px-3.5 py-2 rounded-full border border-slate-200 text-slate-700 font-bold cursor-pointer">
                    Tutup
                  </button>
                  {editor !== 'about' && (
                    <button
                      type="button"
                      onClick={() => {
                        persistConfig(config);
                        setEditor(null);
                      }}
                      className="px-4 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                    >
                      Simpan
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Import / Export Config Modal */}
      {ioModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setIoModalOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Impor / Ekspor Konfigurasi</h4>
                <button type="button" onClick={() => setIoModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Unduh konfigurasi saat ini sebagai berkas <code>.json</code> atau muat ulang dari berkas cadangan.
                </p>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Ekspor Konfigurasi (JSON)
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="gratoz-press w-full py-2.5 rounded-full border-[1.5px] border-[#0B7A4B] text-[#044B2F] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-50"
                >
                  <Upload className="w-4 h-4" />
                  Impor dari Berkas JSON
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </>
  );
}
