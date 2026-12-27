import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  LayoutGrid,
  Mail,
  Map as MapIcon,
  MapPin,
  Pencil,
  Phone,
  QrCode,
  ShieldCheck,
  Store,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer, PartnerBranch, PartnerSummary } from '../types/gratoz';
import { GratozLogo } from './GratozLogo';
import { PartnerMapCard } from './PartnerMapCard';
import { PartnerMenuSection } from './PartnerMenuSection';
import { PartnerQrModal } from './PartnerQrModal';

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
    </svg>
  );
}

function MapsColorBadge({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="4" width="26" height="24" rx="5" fill="#E6F4EA" />
      <path d="M3 14L29 21V23C29 25.8 26.8 28 24 28H8C5.2 28 3 25.8 3 23V14Z" fill="#34A853" fillOpacity="0.28" />
      <path d="M3 19L19 4H24C26.8 4 29 6.2 29 9V11L11 28H8C5.2 28 3 25.8 3 23V19Z" fill="#4285F4" fillOpacity="0.28" />
      <path d="M16 7C11.9 7 8.5 10.3 8.5 14.3C8.5 19.6 16 26.5 16 26.5C16 26.5 23.5 19.6 23.5 14.3C23.5 10.3 20.1 7 16 7Z" fill="#EA4335" />
      <path d="M16 7C20.1 7 23.5 10.3 23.5 14.3C23.5 19.6 16 26.5 16 26.5V7Z" fill="#FBBC04" fillOpacity="0.88" />
      <circle cx="16" cy="14.2" r="3.2" fill="#FFFFFF" />
    </svg>
  );
}

type ProfileSubTab = 'menu' | 'info' | 'ops' | 'gallery' | 'team';

export interface PartnerStaffRow {
  id: number;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  user?: { id: number; name: string; email: string };
  branch?: { id: number; name: string; branch_code: string } | null;
}

interface PartnerProfileSectionProps {
  partner: PartnerSummary;
  branch: PartnerBranch | null;
  branches: PartnerBranch[];
  offers: Offer[];
  staffList: PartnerStaffRow[];
  ownerEmail?: string | null;
  canEdit: boolean;
  uploadingPhoto: boolean;
  onTriggerPhotoUpload: () => void;
  onSaved: () => void;
  onNavigateTab: (tab: 'offers' | 'branches') => void;
  onBack?: () => void;
  featuredOfferSlug?: string;
}

function getCategoryFocusLabel(focus?: string): string {
  switch (focus) {
    case 'fun':
      return 'Entertainment & FUN';
    case 'both':
      return 'Food & Beverage / FUN';
    default:
      return 'Food & Beverage';
  }
}

export function PartnerProfileSection({
  partner,
  branch,
  branches,
  offers,
  staffList,
  ownerEmail,
  canEdit,
  uploadingPhoto,
  onTriggerPhotoUpload,
  onSaved,
  onNavigateTab,
  onBack,
  featuredOfferSlug,
}: PartnerProfileSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<ProfileSubTab>(() => (isMobileView ? 'menu' : 'info'));
  const [editMode, setEditMode] = useState<'none' | 'business' | 'contact'>('none');
  const [saving, setSaving] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const [formName, setFormName] = useState(partner.name);
  const [formCategory, setFormCategory] = useState<'food' | 'fun' | 'both'>(
    (partner.category_focus as 'food' | 'fun' | 'both') || 'food'
  );
  const [formType, setFormType] = useState(partner.business_type || 'Restoran');
  const [formDesc, setFormDesc] = useState(partner.description || '');
  const [formPhone, setFormPhone] = useState(partner.phone || '');

  useEffect(() => {
    setFormName(partner.name);
    setFormCategory((partner.category_focus as 'food' | 'fun' | 'both') || 'food');
    setFormType(partner.business_type || 'Restoran');
    setFormDesc(partner.description || '');
    setFormPhone(partner.phone || '');
    setEditMode('none');
  }, [partner.id, partner.name, partner.category_focus, partner.business_type, partner.description, partner.phone]);

  const primaryBranch = branch || branches[0] || null;
  const publicPreviewHref = `/mitra/${partner.slug}`;
  void featuredOfferSlug;
  const categoryLabel = getCategoryFocusLabel(partner.category_focus);
  const isVerified = (partner.status || 'active') === 'active';
  const verificationStatusLabel =
    partner.status === 'pending'
      ? 'Menunggu Verifikasi'
      : partner.status === 'suspended'
      ? 'Ditangguhkan'
      : 'Terverifikasi';

  const cityLabel = primaryBranch
    ? `${primaryBranch.district ? `${primaryBranch.district}, ` : ''}${primaryBranch.city}`
    : 'Indonesia';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/partner', {
        method: 'PATCH',
        body: JSON.stringify({
          partner_id: partner.id,
          name: formName.trim(),
          category_focus: formCategory,
          business_type: formType.trim(),
          description: formDesc.trim() || null,
          phone: formPhone.trim() || null,
        }),
      });
      showToast(res.message, 'success');
      setEditMode('none');
      onSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil mitra', 'error');
    } finally {
      setSaving(false);
    }
  };

  const rawPhoneDigits = (partner.phone || '').replace(/\D/g, '');
  const waHref = rawPhoneDigits
    ? `https://wa.me/${rawPhoneDigits.startsWith('0') ? `62${rawPhoneDigits.slice(1)}` : rawPhoneDigits}`
    : null;

  const galleryImages = Array.from(
    new Set(
      [
        partner.logo_url,
        partner.cover_url,
        ...offers.map((o) => o.image_url),
      ].filter((u): u is string => Boolean(u))
    )
  );

  const subTabs: Array<{ key: ProfileSubTab; label: string }> = isMobileView
    ? [
        { key: 'menu', label: 'Menu' },
        { key: 'info', label: 'Informasi Bisnis' },
        { key: 'ops', label: 'Operasional' },
        { key: 'gallery', label: 'Galeri' },
        { key: 'team', label: 'Tim & Akses' },
      ]
    : [
        { key: 'info', label: 'Informasi Bisnis' },
        { key: 'ops', label: 'Operasional' },
        { key: 'gallery', label: 'Galeri' },
        { key: 'team', label: 'Tim & Akses' },
        { key: 'menu', label: 'Menu' },
      ];

  const qrBannerCard = (
    <div className="bg-white rounded-2xl border border-emerald-200/85 shadow-2xs p-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0B7A4B] flex items-center justify-center shrink-0">
          <QrCode className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13.5px] font-extrabold text-slate-900 truncate">
            QR Code Profil Mitra
          </p>
          <p className="text-[10.5px] sm:text-xs text-slate-500 leading-snug">
            Download QR agar tamu/member belum login bisa scan &amp; lihat menu {partner.name}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setShowQrModal(true)}
        className="gratoz-press px-3.5 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
      >
        <QrCode className="w-3.5 h-3.5" />
        Download QR
      </button>
    </div>
  );

  const dataUsahaCard = (
    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <Store className="w-5 h-5 text-[#0B7A4B]" />
          <h3 className="font-extrabold text-[13.5px] sm:text-[17px] text-slate-900">
            Data Usaha
          </h3>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditMode(editMode === 'business' ? 'none' : 'business')}
            className="gratoz-press px-3.5 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#0B7A4B]" />
            {editMode === 'business' ? 'Tutup' : 'Ubah'}
          </button>
        )}
      </div>

      {editMode === 'business' ? (
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Usaha</label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kategori</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as 'food' | 'fun' | 'both')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
              >
                <option value="food">Food &amp; Beverage</option>
                <option value="fun">Entertainment &amp; FUN</option>
                <option value="both">Food &amp; FUN</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Jenis Usaha</label>
              <input
                type="text"
                required
                value={formType}
                onChange={(e) => setFormType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Deskripsi Usaha</label>
            <textarea
              rows={3}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Ceritakan keunggulan usaha, menu favorit, dan suasana gerai Anda..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="gratoz-press px-4 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Data Usaha'}
          </button>
        </form>
      ) : (
        <dl className="divide-y divide-slate-100 text-[11px] sm:text-[13.5px]">
          <div className="grid grid-cols-12 gap-2 py-2 first:pt-0">
            <dt className="col-span-4 text-slate-600 font-medium">Nama Usaha</dt>
            <dd className="col-span-8 font-bold text-slate-900">{partner.name}</dd>
          </div>
          <div className="grid grid-cols-12 gap-2 py-2">
            <dt className="col-span-4 text-slate-600 font-medium">Kategori</dt>
            <dd className="col-span-8 font-semibold text-slate-800">{categoryLabel}</dd>
          </div>
          <div className="grid grid-cols-12 gap-2 py-2">
            <dt className="col-span-4 text-slate-600 font-medium">Jenis Usaha</dt>
            <dd className="col-span-8 font-semibold text-slate-800">{partner.business_type}</dd>
          </div>
          <div className="grid grid-cols-12 gap-2 py-2 last:pb-0">
            <dt className="col-span-4 text-slate-600 font-medium">Deskripsi Usaha</dt>
            <dd className="col-span-8 text-slate-800 leading-snug">
              {partner.description || 'Belum ada deskripsi usaha. Tekan Ubah untuk menambahkan.'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );

  const kontakLokasiCard = (
    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-5 h-5 text-[#0B7A4B]" />
          <h3 className="font-extrabold text-[13.5px] sm:text-[17px] text-slate-900">
            Kontak &amp; Lokasi
          </h3>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditMode(editMode === 'contact' ? 'none' : 'contact')}
            className="gratoz-press px-3.5 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#0B7A4B]" />
            {editMode === 'contact' ? 'Tutup' : 'Ubah'}
          </button>
        )}
      </div>

      {editMode === 'contact' ? (
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nomor Kontak / WhatsApp</label>
            <input
              type="tel"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Untuk mengubah alamat cabang atau menambah cabang baru, gunakan tab <strong>Operasional</strong>.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="gratoz-press px-4 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Nomor Kontak'}
          </button>
        </form>
      ) : (
        <div className="divide-y divide-slate-100 text-[11px] sm:text-[13.5px]">
          <div className="flex items-center gap-2.5 py-2.5 first:pt-0">
            <Phone className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <span className="w-24 sm:w-32 text-slate-600 font-medium shrink-0">Nomor Kontak</span>
            <span className="flex-1 font-bold text-slate-900 truncate">
              {partner.phone || primaryBranch?.phone || '-'}
            </span>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-[#EEFBF3] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#044B2F] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 shrink-0 transition"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                WhatsApp
              </a>
            )}
          </div>

          <div className="flex items-center gap-2.5 py-2.5">
            <Mail className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <span className="w-24 sm:w-32 text-slate-600 font-medium shrink-0">Email (Opsional)</span>
            <span className="flex-1 font-semibold text-slate-800 truncate">
              {ownerEmail || '-'}
            </span>
          </div>

          <div className="flex items-start gap-2.5 py-2.5">
            <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
            <span className="w-24 sm:w-32 text-slate-600 font-medium shrink-0">Alamat Lengkap</span>
            <span className="flex-1 text-slate-800 leading-snug">
              {primaryBranch ? `${primaryBranch.address}, ${primaryBranch.city}` : 'Belum ada cabang terdaftar'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 py-2.5 last:pb-0">
            <MapIcon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <span className="w-24 sm:w-32 text-slate-600 font-medium shrink-0">Titik Lokasi (Maps)</span>
            {primaryBranch ? (
              <button
                type="button"
                onClick={() => setShowMapModal(true)}
                className="px-4 py-1.5 rounded-full bg-[#F2FBF6] hover:bg-[#E1F5EB] border border-emerald-200/80 text-[#044B2F] text-[12px] font-extrabold inline-flex items-center gap-2 shadow-2xs cursor-pointer transition"
              >
                <MapsColorBadge className="w-6 h-6 shrink-0" />
                <span>Lihat di Peta</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-slate-400">Belum tersedia</span>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const legalVerifikasiCard = (
    <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#0B7A4B]" />
          <h3 className="font-extrabold text-[13.5px] sm:text-[17px] text-slate-900">
            Legal &amp; Verifikasi
          </h3>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 ${
            isVerified
              ? 'bg-[#DCFCE7] text-[#044B2F]'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          <span
            className={`w-4 h-4 rounded-full flex items-center justify-center ${
              isVerified ? 'bg-[#16A34A] text-white' : 'bg-amber-500 text-white'
            }`}
          >
            <Check className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
          {verificationStatusLabel}
        </span>
      </div>

      <div className="divide-y divide-slate-100 text-[11px] sm:text-[13.5px]">
        <div className="flex items-center gap-2.5 py-2.5 first:pt-0">
          <span className="w-24 sm:w-36 text-slate-600 font-medium shrink-0">Status Verifikasi</span>
          <span className="flex-1 font-bold text-[#044B2F]">{verificationStatusLabel}</span>
        </div>

        <div className="flex items-center gap-2.5 py-2.5">
          <span className="w-24 sm:w-36 text-slate-600 font-medium shrink-0">NIB / Legalitas</span>
          <span className="flex-1 text-slate-700 truncate">Belum diunggah (opsional)</span>
          <button
            type="button"
            onClick={() =>
              showToast(
                'Berkas legalitas diverifikasi langsung oleh tim Partnership / Admin GRATOZ saat onboarding.',
                'info'
              )
            }
            className="px-3 py-1.5 rounded-full bg-[#EEFBF3] hover:bg-[#DCFCE7] border border-emerald-200/80 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            <FileText className="w-3.5 h-3.5 text-[#0B7A4B]" />
            <span>Lihat Dokumen</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 py-2.5 last:pb-0">
          <span className="w-24 sm:w-36 text-slate-600 font-medium shrink-0">Dokumen Pendukung</span>
          <span className="flex-1 text-slate-700 truncate">SIUP / Nota Usaha / Lainnya</span>
          <button
            type="button"
            onClick={() =>
              showToast(
                'Pengajuan pembaruan dokumen pendukung dapat dikirim melalui menu Pusat Bantuan.',
                'info'
              )
            }
            className="px-3 py-1.5 rounded-full bg-[#EEFBF3] hover:bg-[#DCFCE7] border border-emerald-200/80 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            <FileText className="w-3.5 h-3.5 text-[#0B7A4B]" />
            <span>Lihat Dokumen</span>
          </button>
        </div>
      </div>
    </div>
  );

  const memberPreviewButton = (
    <Link
      to={publicPreviewHref}
      className={`gratoz-press w-full px-5 rounded-2xl bg-white hover:bg-emerald-50/50 border shadow-2xs flex items-center justify-between gap-2 text-[#044B2F] transition ${
        isMobileView ? 'py-3 border-slate-200/90' : 'py-4 border-slate-300/90'
      }`}
    >
      <span className="flex items-center gap-3 text-xs sm:text-[15px] font-extrabold">
        <Eye className={`${isMobileView ? 'w-4 h-4' : 'w-5.5 h-5.5'} text-[#044B2F] shrink-0`} />
        <span>Lihat Tampilan di Aplikasi Member</span>
      </span>
      <ChevronRight className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} shrink-0`} />
    </Link>
  );

  return (
    <div key="biz-tab-profile" className="gratoz-page-enter space-y-4">
      {/* Desktop Sub-header: ← GRATOZ [Business] | Profil Mitra */}
      {!isMobileView && (
        <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/75">
          <div className="flex items-center gap-3 min-w-0">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Kembali ke Dashboard Mitra"
                className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
            ) : (
              <Link
                to="/business"
                aria-label="Kembali"
                className="w-9 h-9 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </Link>
            )}
            <Link to="/" className="shrink-0">
              <GratozLogo compact />
            </Link>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#044B2F] text-xs font-extrabold shrink-0">
              Business
            </span>
            <span className="h-5 w-px bg-slate-300 shrink-0" aria-hidden="true" />
            <h1 className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
              Profil Mitra
            </h1>
          </div>
        </div>
      )}

      {/* Emerald Wave Partner Profile Hero (with Golden Bottom-Right Wave on Desktop) */}
      <section
        className={`relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5' : 'rounded-[24px] px-8 py-5'
        }`}
        style={{
          background: 'linear-gradient(118deg, #045A38 0%, #077449 52%, #0E9A5C 84%, #0B7A4B 100%)',
        }}
      >
        <svg
          viewBox="0 0 960 140"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="profWaveBright" x1="280" y1="0" x2="960" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
            </linearGradient>
            <linearGradient id="profWaveDeep" x1="0" y1="140" x2="480" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 98C180 124 380 76 610 104C760 122 860 66 960 36V140H0V98Z" fill="url(#profWaveBright)" />
          <path d="M0 0H260C180 30 120 76 0 126V0Z" fill="url(#profWaveDeep)" />
          {!isMobileView && (
            <>
              <path d="M620 140C725 128 820 104 960 66V140H620Z" fill="#22C55E" fillOpacity="0.32" />
              <path d="M740 140C820 128 890 108 960 80V140H740Z" fill="#FFD23F" />
              <path d="M820 140C880 132 925 118 960 98V140H820Z" fill="#F5B700" />
            </>
          )}
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className={`flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-3' : 'gap-6'}`}>
            <div className="relative shrink-0">
              <div
                className={`${
                  isMobileView ? 'w-[68px] h-[68px]' : 'w-[104px] h-[104px]'
                } rounded-full bg-white ring-[3px] ring-white/90 shadow-lg overflow-hidden`}
              >
                <img
                  src={partner.logo_url || partner.cover_url || '/images/ayam-geprek.jpg'}
                  alt={partner.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={onTriggerPhotoUpload}
                  disabled={uploadingPhoto}
                  title="Upload Foto Profil Mitra"
                  aria-label="Upload Foto Profil Mitra"
                  className={`gratoz-press absolute rounded-full bg-[#044B2F] hover:bg-[#033A24] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer ${
                    isMobileView ? '-bottom-0.5 -right-0.5 w-6 h-6' : 'bottom-0 right-0 w-8 h-8'
                  }`}
                >
                  <Camera className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} ${uploadingPhoto ? 'animate-pulse' : ''}`} />
                </button>
              )}
            </div>

            {isMobileView ? (
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-[16.5px] font-extrabold leading-tight tracking-tight text-white truncate">
                  {partner.name}
                </h2>
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold shadow-2xs">
                    <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                    {isVerified ? 'Mitra Terverifikasi' : verificationStatusLabel}
                  </span>
                </div>
                <p className="flex items-center gap-1 text-[10px] text-emerald-50/95 truncate">
                  <Utensils className="w-3 h-3 text-emerald-200 shrink-0" />
                  <span className="truncate">
                    {categoryLabel} ({partner.business_type})
                  </span>
                </p>
                <p className="flex items-center gap-1 text-[10px] text-emerald-50/95 truncate">
                  <MapPin className="w-3 h-3 text-emerald-200 shrink-0" />
                  <span className="truncate">{cityLabel}</span>
                </p>
              </div>
            ) : (
              <>
                <span className="h-[74px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-2 max-w-[340px]">
                  <h2 className="text-[32px] font-extrabold leading-none tracking-tight text-white truncate">
                    {partner.name}
                  </h2>
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFD23F] text-[#044B2F] text-[13px] font-extrabold shadow-xs">
                      <span className="w-4.5 h-4.5 rounded-full bg-[#0B7A4B] text-[#FFD23F] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3.2]" />
                      </span>
                      {isVerified ? 'Mitra Terverifikasi' : verificationStatusLabel}
                    </span>
                  </div>
                </div>
                <span className="h-[58px] w-px bg-white/35 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-1.5 text-[14px] text-emerald-50/95">
                  <p className="flex items-center gap-2 truncate font-medium">
                    <Utensils className="w-4 h-4 text-white shrink-0" />
                    <span className="truncate">
                      {categoryLabel} ({partner.business_type})
                    </span>
                  </p>
                  <p className="flex items-center gap-2 truncate font-medium">
                    <MapPin className="w-4 h-4 text-white shrink-0" />
                    <span className="truncate">{cityLabel}</span>
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center shrink-0">
            {!isMobileView && (
              <svg width="26" height="36" viewBox="0 0 26 36" fill="none" className="mr-3 mb-7 text-[#FFD23F]" aria-hidden="true">
                <path d="M5 6L17 13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M4 20H18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M7 31L18 25" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            )}
            <Link
              to={publicPreviewHref}
              className={`gratoz-press shrink-0 bg-white/95 hover:bg-white text-[#044B2F] shadow-md flex items-center transition ${
                isMobileView
                  ? 'px-2.5 py-2 rounded-2xl gap-1.5'
                  : 'px-5 py-3 rounded-[26px] gap-3'
              }`}
            >
              <LayoutGrid className={`${isMobileView ? 'w-4 h-4' : 'w-7 h-7 stroke-[1.9]'} shrink-0`} />
              <span
                className={`font-extrabold leading-[1.15] text-left ${
                  isMobileView ? 'text-[9.5px]' : 'text-[13px]'
                }`}
              >
                Lihat
                <br />
                Halaman
                <br />
                Publik
              </span>
              <ChevronRight className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5 stroke-[2.5]'} shrink-0`} />
            </Link>
          </div>
        </div>
      </section>

      {/* Mobile keeps QR card right under hero */}
      {isMobileView && qrBannerCard}

      {/* Pill Tab Switcher */}
      <div
        role="tablist"
        aria-label="Tab Profil Mitra"
        className={`bg-white border border-slate-200/80 shadow-2xs p-1 flex items-center overflow-x-auto no-scrollbar ${
          isMobileView ? 'rounded-2xl gap-1' : 'rounded-full gap-0'
        }`}
      >
        {subTabs.map((t, idx) => {
          const active = subTab === t.key;
          const prevActive = idx > 0 && subTab === subTabs[idx - 1].key;
          return (
            <div key={t.key} className="flex items-center flex-1 min-w-0">
              {!isMobileView && idx > 0 && !active && !prevActive && (
                <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />
              )}
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.key)}
                className={`gratoz-press w-full px-3 py-2 rounded-full font-extrabold whitespace-nowrap cursor-pointer transition ${
                  isMobileView ? 'text-[10.5px]' : 'text-[13.5px]'
                } ${
                  active
                    ? 'bg-gradient-to-b from-[#0E8352] to-[#044B2F] text-white shadow-xs'
                    : 'text-slate-800 hover:bg-emerald-50/70'
                }`}
              >
                {t.label}
              </button>
            </div>
          );
        })}
      </div>

      {/* TAB: MENU */}
      {subTab === 'menu' && (
        <PartnerMenuSection partner={partner} canEdit={canEdit} />
      )}

      {/* TAB: INFORMASI BISNIS */}
      {subTab === 'info' && (
        isMobileView ? (
          <div className="space-y-3">
            {dataUsahaCard}
            {kontakLokasiCard}
            {legalVerifikasiCard}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-5 items-start">
              <div className="space-y-4 min-w-0">
                {dataUsahaCard}
                {legalVerifikasiCard}
              </div>
              <div className="space-y-4 min-w-0">
                {kontakLokasiCard}
                {memberPreviewButton}
              </div>
            </div>
            {qrBannerCard}
          </div>
        )
      )}

      {/* TAB: OPERASIONAL */}
      {subTab === 'ops' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900">Cabang &amp; Jam Operasional</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('branches')}
              className="text-xs font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
            >
              Kelola Cabang ›
            </button>
          </div>
          {branches.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">Belum ada cabang terdaftar.</p>
          ) : (
            <div className="space-y-2.5">
              {branches.map((b) => (
                <div key={b.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold text-xs text-slate-900 truncate">{b.name}</p>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-mono text-[9.5px] font-bold text-[#044B2F] shrink-0">
                      {b.branch_code}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 flex items-start gap-1">
                    <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>{b.address}, {b.city}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span>{b.operating_hours || '10:00 - 21:00'}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: GALERI */}
      {subTab === 'gallery' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900">Galeri Foto Gerai &amp; Menu</h3>
            {canEdit && (
              <button
                type="button"
                onClick={onTriggerPhotoUpload}
                disabled={uploadingPhoto}
                className="px-3 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3 h-3" />
                {uploadingPhoto ? 'Mengunggah...' : 'Upload Foto'}
              </button>
            )}
          </div>
          {galleryImages.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada foto gerai atau menu.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {galleryImages.map((src, idx) => (
                <div key={src} className="aspect-square rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70">
                  <img src={src} alt={`Galeri ${partner.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: TIM & AKSES */}
      {subTab === 'team' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#0B7A4B]" />
              Tim &amp; Hak Akses ({staffList.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('branches')}
              className="text-xs font-extrabold text-[#0B7A4B] hover:underline cursor-pointer"
            >
              Kelola Tim ›
            </button>
          </div>
          {staffList.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Belum ada akun kasir / petugas tambahan.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {staffList.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {s.user?.name || s.role_label}
                    </p>
                    <p className="text-[10.5px] text-slate-500 truncate">
                      {s.user?.email} • {s.branch?.name || 'Semua Cabang'}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#044B2F] text-[9.5px] font-extrabold shrink-0">
                    {s.can_manage_offers ? 'Admin Gerai' : 'Kasir'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom Full-Width Preview in Member App Button (mobile & non-info tabs) */}
      {(isMobileView || subTab !== 'info') && memberPreviewButton}

      {/* Map Modal */}
      {showMapModal &&
        primaryBranch &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup peta"
              onClick={() => setShowMapModal(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/50 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-lg max-h-[85%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">
                  Lokasi {primaryBranch.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMapModal(false)}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 overflow-y-auto no-scrollbar">
                <PartnerMapCard
                  partnerName={partner.name}
                  branch={primaryBranch}
                  rating={partner.rating}
                  reviewCount={partner.review_count}
                />
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
      <PartnerQrModal
        open={showQrModal}
        onClose={() => setShowQrModal(false)}
        partner={partner}
        primaryBranch={primaryBranch}
        canCustomize={canEdit}
        onUpdated={onSaved}
      />
    </div>
  );
}
