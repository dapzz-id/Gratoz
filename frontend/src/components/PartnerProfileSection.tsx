import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  FileText,
  LayoutGrid,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageCircle,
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
import { PartnerMapCard } from './PartnerMapCard';
import { PartnerMenuSection } from './PartnerMenuSection';
import { PartnerQrModal } from './PartnerQrModal';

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
  featuredOfferSlug,
}: PartnerProfileSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<ProfileSubTab>('menu');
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

  const subTabs: Array<{ key: ProfileSubTab; label: string }> = [
    { key: 'menu', label: 'Menu' },
    { key: 'info', label: 'Informasi Bisnis' },
    { key: 'ops', label: 'Operasional' },
    { key: 'gallery', label: 'Galeri' },
    { key: 'team', label: 'Tim & Akses' },
  ];

  return (
    <div key="biz-tab-profile" className="gratoz-page-enter space-y-3">
      {/* Emerald Wave Partner Profile Hero */}
      <section
        className={`relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5' : 'rounded-3xl px-6 py-5'
        }`}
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
            <linearGradient id="profWaveBright" x1="180" y1="0" x2="420" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="profWaveDeep" x1="0" y1="120" x2="260" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 84C90 104 190 62 292 86C352 100 390 58 420 34V120H0V84Z" fill="url(#profWaveBright)" />
          <path d="M0 0H120C82 22 50 62 0 106V0Z" fill="url(#profWaveDeep)" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div
                className={`${
                  isMobileView ? 'w-[68px] h-[68px]' : 'w-[80px] h-[80px]'
                } rounded-full bg-white ring-[3px] ring-white/85 shadow-lg overflow-hidden`}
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
                  className="gratoz-press absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#044B2F] hover:bg-[#033A24] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer"
                >
                  <Camera className={`w-3 h-3 ${uploadingPhoto ? 'animate-pulse' : ''}`} />
                </button>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <h2
                className={`${
                  isMobileView ? 'text-[16.5px]' : 'text-[22px]'
                } font-extrabold leading-tight tracking-tight text-white truncate`}
              >
                {partner.name}
              </h2>
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold shadow-2xs">
                  <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                  {isVerified ? 'Mitra Terverifikasi' : verificationStatusLabel}
                </span>
              </div>
              <p className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-50/95 truncate">
                <Utensils className="w-3 h-3 text-emerald-200 shrink-0" />
                <span className="truncate">
                  {categoryLabel} ({partner.business_type})
                </span>
              </p>
              <p className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-50/95 truncate">
                <MapPin className="w-3 h-3 text-emerald-200 shrink-0" />
                <span className="truncate">{cityLabel}</span>
              </p>
            </div>
          </div>

          <Link
            to={publicPreviewHref}
            className="gratoz-press shrink-0 px-2.5 py-2 rounded-2xl bg-white/95 hover:bg-white text-[#044B2F] shadow-md flex items-center gap-1.5 transition"
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="text-[9.5px] font-extrabold leading-[1.15] text-left">
              Lihat
              <br />
              Halaman
              <br />
              Publik
            </span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 -ml-0.5" />
          </Link>
        </div>
      </section>

      {/* QR Code Profil Mitra Card (Scan & Download PNG untuk Tamu/Member Belum Login) */}
      <div className="bg-white rounded-2xl border border-emerald-200/85 shadow-2xs p-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0B7A4B] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-extrabold text-slate-900 truncate">
              QR Code Profil Mitra
            </p>
            <p className="text-[10.5px] text-slate-500 leading-snug">
              Download QR agar tamu/member belum login bisa scan &amp; lihat menu {partner.name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="gratoz-press px-3 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 shadow-xs cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          Download QR
        </button>
      </div>

      {/* 4-Tab Pill Switcher */}
      <div
        role="tablist"
        aria-label="Tab Profil Mitra"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {subTabs.map((t) => {
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.key)}
              className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                active
                  ? 'bg-[#0B6B43] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: MENU (DEFAULT) */}
      {subTab === 'menu' && (
        <PartnerMenuSection partner={partner} canEdit={canEdit} />
      )}

      {/* TAB: INFORMASI BISNIS */}
      {subTab === 'info' && (
        <div className="space-y-3">
          {/* Card 1: Data Usaha */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#044B2F]" />
                <h3 className="font-extrabold text-[13.5px] sm:text-base text-slate-900">
                  Data Usaha
                </h3>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditMode(editMode === 'business' ? 'none' : 'business')}
                  className="gratoz-press px-3 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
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
              <dl className="space-y-2 text-[11px] sm:text-xs">
                <div className="grid grid-cols-12 gap-2">
                  <dt className="col-span-4 text-slate-500 font-medium">Nama Usaha</dt>
                  <dd className="col-span-8 font-bold text-slate-900">{partner.name}</dd>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <dt className="col-span-4 text-slate-500 font-medium">Kategori</dt>
                  <dd className="col-span-8 font-semibold text-slate-800">{categoryLabel}</dd>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <dt className="col-span-4 text-slate-500 font-medium">Jenis Usaha</dt>
                  <dd className="col-span-8 font-semibold text-slate-800">{partner.business_type}</dd>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <dt className="col-span-4 text-slate-500 font-medium">Deskripsi Usaha</dt>
                  <dd className="col-span-8 text-slate-700 leading-snug">
                    {partner.description || 'Belum ada deskripsi usaha. Tekan Ubah untuk menambahkan.'}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {/* Card 2: Kontak & Lokasi */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#044B2F]" />
                <h3 className="font-extrabold text-[13.5px] sm:text-base text-slate-900">
                  Kontak &amp; Lokasi
                </h3>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditMode(editMode === 'contact' ? 'none' : 'contact')}
                  className="gratoz-press px-3 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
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
              <div className="space-y-2.5 text-[11px] sm:text-xs">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Nomor Kontak</span>
                  <span className="flex-1 font-bold text-slate-900 truncate">
                    {partner.phone || primaryBranch?.phone || '-'}
                  </span>
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-full bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
                    >
                      <MessageCircle className="w-3 h-3" />
                      WhatsApp
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Email (Opsional)</span>
                  <span className="flex-1 font-semibold text-slate-800 truncate">
                    {ownerEmail || '-'}
                  </span>
                </div>

                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
                  <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Alamat Lengkap</span>
                  <span className="flex-1 text-slate-800 leading-snug">
                    {primaryBranch ? `${primaryBranch.address}, ${primaryBranch.city}` : 'Belum ada cabang terdaftar'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <MapIcon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Titik Lokasi (Maps)</span>
                  {primaryBranch ? (
                    <button
                      type="button"
                      onClick={() => setShowMapModal(true)}
                      className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>Lihat di Peta</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-slate-400">Belum tersedia</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Legal & Verifikasi */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#044B2F]" />
                <h3 className="font-extrabold text-[13.5px] sm:text-base text-slate-900">
                  Legal &amp; Verifikasi
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                  isVerified
                    ? 'bg-[#DCFCE7] text-[#044B2F]'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {verificationStatusLabel}
              </span>
            </div>

            <div className="space-y-2.5 text-[11px] sm:text-xs">
              <div className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Status Verifikasi</span>
                <span className="flex-1 font-bold text-[#044B2F]">{verificationStatusLabel}</span>
              </div>

              <div className="flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">NIB / Legalitas</span>
                <span className="flex-1 text-slate-600 truncate">Belum diunggah (opsional)</span>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Berkas legalitas diverifikasi langsung oleh tim Partnership / Admin GRATOZ saat onboarding.',
                      'info'
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  Info
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                <span className="w-24 sm:w-28 text-slate-500 font-medium shrink-0">Dokumen Pendukung</span>
                <span className="flex-1 text-slate-600 truncate">SIUP / Nota Usaha / Lainnya</span>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Pengajuan pembaruan dokumen pendukung dapat dikirim melalui menu Pusat Bantuan.',
                      'info'
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#E6F5EE] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  Info
                </button>
              </div>
            </div>
          </div>
        </div>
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

      {/* Bottom Full-Width Preview in Member App Button */}
      <Link
        to={publicPreviewHref}
        className="gratoz-press w-full py-3 px-4 rounded-2xl bg-white hover:bg-emerald-50/50 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-2 text-[#044B2F] transition"
      >
        <span className="flex items-center gap-2.5 text-xs sm:text-sm font-extrabold">
          <Eye className="w-4 h-4 shrink-0" />
          <span>Lihat Tampilan di Aplikasi Member</span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0" />
      </Link>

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
