import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck,
  FileText,
  Gift,
  Hourglass,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Pencil,
  ShieldCheck,
  Store,
  Tag,
  Ticket,
  User,
  Users,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminHeroRibbonBg,
  AdminVerifyClipboardMagnifySvg,
} from './AdminHeroArtwork';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';
import { PartnerStoreCheck3DSvg } from '../marketing/MarketingHeroArtwork';
import { getCategoryThumb } from '../marketing/MarketingTypes';
import type { AuditLogEntry, Offer } from '../../types/gratoz';
import { formatDateId, formatDateTimeId, formatRupiah } from '../../utils/format';

type ReviewTab = 'detail' | 'terms' | 'completeness' | 'history';

export type OfferModerationAction = 'approve_publish' | 'request_revision' | 'pause' | 'close';

const BENEFIT_TYPE_LABELS: Record<Offer['benefit_type'], string> = {
  free_product: 'Menu Gratis',
  free_service: 'Layanan Gratis',
  bonus: 'Bonus Spesial',
  discount: 'Diskon Eksklusif',
  paid_voucher: 'Voucher Hemat',
  upgrade: 'Upgrade Gratis',
};

function formatProgramId(offer: Offer): string {
  const cat = (offer.category?.slug || 'FOOD').toUpperCase().slice(0, 4);
  return `PROG-${cat}-${String(offer.id).padStart(4, '0')}`;
}

function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function AdminOfferReviewDetail({
  offer,
  auditLogs,
  isMobileView,
  mobilePreviewMode,
  submitting,
  onBack,
  onModerate,
}: {
  offer: Offer;
  auditLogs: AuditLogEntry[];
  isMobileView: boolean;
  mobilePreviewMode: boolean;
  submitting: boolean;
  onBack: () => void;
  onModerate: (offerId: number, action: OfferModerationAction, reason: string) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<ReviewTab>('detail');
  const [adminNote, setAdminNote] = useState<string>(
    offer.review_note ||
      'Program sesuai ketentuan. Menu, kuota, dan periode jelas. Disetujui untuk dipublikasikan sesuai jadwal.'
  );
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const catSlug = (offer.category?.slug || 'food').toLowerCase();
  const catUpper = catSlug.toUpperCase();
  const primaryBranch = offer.branches?.[0];
  const branchLocation = primaryBranch
    ? primaryBranch.district || primaryBranch.city || primaryBranch.name
    : 'Seluruh cabang aktif';
  const ownerDisplay = offer.partner?.owner?.name
    ? `${offer.partner.owner.name} (Mitra)`
    : `${offer.partner?.name || 'Mitra'} (Mitra)`;

  const galleryImages = useMemo(() => {
    const extras =
      catSlug === 'fun'
        ? ['/images/karaoke-fun.jpg', '/images/biliar-fun.jpg', '/images/wahana-fun.jpg']
        : ['/images/ayam-geprek.jpg', '/images/mie-ayam.jpg', '/images/es-teh-manis.jpg'];
    const pool = [offer.image_url, offer.partner?.cover_url, ...extras].filter(
      (u): u is string => Boolean(u)
    );
    return Array.from(new Set(pool)).slice(0, 3);
  }, [offer.image_url, offer.partner?.cover_url, catSlug]);

  const complianceChecks = useMemo(
    () => [
      {
        label: 'Sesuai kategori dan tujuan GRATOZ',
        ok: Boolean(offer.category?.name && offer.title),
      },
      {
        label: 'Program benar-benar gratis (tanpa kewajiban belanja lain)',
        ok: !offer.requires_purchase && (offer.admin_fee_amount ?? 0) === 0,
      },
      {
        label: 'Kuota dan periode wajar',
        ok: offer.quota_total > 0 && Boolean(offer.starts_at && offer.ends_at),
      },
      {
        label: 'Tidak melanggar aturan dan regulasi',
        ok: offer.status !== 'revision' && offer.status !== 'closed',
      },
    ],
    [offer]
  );

  const documentChecks = useMemo(
    () => [
      {
        label: 'Foto/ilustrasi menu',
        ok: Boolean(offer.image_url || offer.partner?.cover_url),
      },
      {
        label: 'Detail program & ketentuan',
        ok: Boolean(offer.description?.trim() && (offer.terms?.length ?? 0) > 0),
      },
      {
        label: 'Periode & kuota',
        ok: offer.quota_total > 0 && Boolean(offer.starts_at && offer.ends_at),
      },
      {
        label: 'Persetujuan mitra (T&C)',
        ok: Boolean(offer.partner_id && (offer.terms?.length ?? 0) > 0),
      },
    ],
    [offer]
  );

  const offerHistory = useMemo(
    () =>
      auditLogs.filter(
        (log) => log.entity_type === 'offer' && Number(log.entity_id) === Number(offer.id)
      ),
    [auditLogs, offer.id]
  );

  const statusMeta = (() => {
    switch (offer.status) {
      case 'active':
        return {
          label: 'Aktif / Tayang',
          boxCls: 'bg-[#EEFBF3] border-emerald-200 text-[#044B2F]',
          Icon: CheckCircle2,
          iconCls: 'text-[#0B7A4B]',
        };
      case 'revision':
        return {
          label: 'Perlu Revisi',
          boxCls: 'bg-[#FFF7ED] border-amber-300 text-amber-900',
          Icon: AlertCircle,
          iconCls: 'text-amber-600',
        };
      case 'paused':
        return {
          label: 'Dijeda / Ditolak',
          boxCls: 'bg-[#FFF1F2] border-rose-200 text-rose-800',
          Icon: XCircle,
          iconCls: 'text-rose-600',
        };
      case 'closed':
        return {
          label: 'Ditutup',
          boxCls: 'bg-slate-100 border-slate-200 text-slate-700',
          Icon: XCircle,
          iconCls: 'text-slate-500',
        };
      default:
        return {
          label: 'Menunggu Review',
          boxCls: 'bg-[#FFF9EB] border-[#FCD34D] text-[#92400E]',
          Icon: Hourglass,
          iconCls: 'text-amber-500',
        };
    }
  })();

  const StatusIcon = statusMeta.Icon;

  const partnerNoteText =
    offer.optional_upsell_note ||
    offer.purchase_requirement_note ||
    offer.terms?.[0] ||
    'Tidak ada catatan tambahan dari mitra.';

  const tabs: Array<{ key: ReviewTab; label: string; icon: typeof Tag }> = [
    { key: 'detail', label: 'Detail Program', icon: Tag },
    { key: 'terms', label: 'Ketentuan', icon: FileText },
    { key: 'completeness', label: 'Kelengkapan', icon: FileCheck },
    { key: 'history', label: 'Riwayat', icon: Clock },
  ];

  const handleAction = async (action: OfferModerationAction, fallbackReason: string) => {
    const trimmed = adminNote.trim();
    await onModerate(offer.id, action, trimmed || fallbackReason);
  };

  if (!isMobileView) {
    const deskCardHead =
      'px-4 py-2.5 bg-gradient-to-r from-[#EBF9F1] via-[#F4FCF7] to-white border-b border-emerald-100/80 flex items-center gap-2';

    return (
      <div className="gratoz-page-enter space-y-4">
        {/* Compact back breadcrumb */}
        <button
          type="button"
          onClick={onBack}
          className="gratoz-press inline-flex items-center gap-1.5 text-xs font-extrabold text-[#044B2F] hover:text-[#0B7A4B] cursor-pointer px-0.5"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          Kembali ke Daftar Penawaran
        </button>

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
            <AdminVerifyClipboardMagnifySvg className="w-16 h-16 shrink-0" />
            <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <h2 className="text-[30px] font-black leading-[1.08] tracking-tight">
                Detail Review &amp; Persetujuan Penawaran
              </h2>
              <p className="text-[14.5px] text-emerald-50/95 font-medium">
                Periksa detail program, ketentuan, kuota, periode, dan kesesuaian dengan aturan GRATOZ sebelum dipublikasikan.
              </p>
            </div>
          </div>
          <PartnerStoreCheck3DSvg className="relative z-10 w-[112px] h-[100px] shrink-0 -my-2 drop-shadow-[0_8px_16px_rgba(2,44,27,0.28)]" />
        </section>
        </AdminDesktopHeroPortal>

        {/* Upper Row: Offer Identity Card (left) + 4 Vertical-Icon Tabs (right) */}
        <div className="grid grid-cols-12 gap-4 items-stretch">
          <div className="col-span-7 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-4 flex items-center gap-4 min-w-0">
            <div className="relative w-[186px] h-[122px] rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/75">
              <img
                src={
                  offer.image_url ||
                  offer.partner?.cover_url ||
                  getCategoryThumb(catSlug, offer.title)
                }
                alt={offer.title}
                className="w-full h-full object-cover"
              />
              <span
                className={`absolute bottom-2 left-2 px-3 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-sm ${
                  catSlug === 'fun' ? 'bg-violet-600' : 'bg-[#F59E0B]'
                }`}
              >
                {catUpper}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/75 text-sky-900 text-[11px] font-extrabold font-mono">
                ID Program: {formatProgramId(offer)}
              </span>
              <h3 className="text-[23px] font-black text-slate-950 leading-tight truncate">
                {offer.title}
              </h3>
              <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                <Store className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                <span className="truncate">{offer.partner?.name || 'Mitra GRATOZ'}</span>
              </p>
              <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                <span className="truncate">{branchLocation}</span>
              </p>
              <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                <User className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                <span className="truncate">{ownerDisplay}</span>
              </p>
            </div>

            <span className="h-24 w-px bg-slate-200 shrink-0" aria-hidden="true" />

            <div className="w-[184px] shrink-0 space-y-2">
              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-[12.5px] font-extrabold whitespace-nowrap ${statusMeta.boxCls}`}
              >
                <StatusIcon className={`w-4.5 h-4.5 shrink-0 ${statusMeta.iconCls}`} />
                <span>{statusMeta.label}</span>
              </div>
              <div className="space-y-1 text-[12px] text-slate-700 font-semibold">
                <p className="flex items-center gap-1.5 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                  <span>Diajukan: {formatDateId(offer.created_at)}</span>
                </p>
                <p className="flex items-center gap-1.5 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                  <span>Pukul {formatTimeOnly(offer.created_at)}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Right Vertical-Icon Tab Strip */}
          <div className="col-span-5 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-3 flex items-stretch gap-1">
            {tabs.map((t, idx) => {
              const Icon = t.icon;
              const active = subTab === t.key;
              return (
                <div key={t.key} className="contents">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSubTab(t.key)}
                    className={`gratoz-press flex-1 min-w-0 rounded-2xl px-2 py-3 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition ${
                      active
                        ? 'text-white shadow-[0_10px_20px_-10px_rgba(11,122,75,0.65)]'
                        : 'text-slate-800 hover:bg-emerald-50/70'
                    }`}
                    style={
                      active
                        ? {
                            background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 62%, #045A38 100%)',
                          }
                        : undefined
                    }
                  >
                    <Icon className={`w-6 h-6 shrink-0 ${active ? 'text-white' : 'text-[#0A6A42]'}`} />
                    <span className="text-[12px] font-extrabold leading-tight whitespace-nowrap">
                      {t.label}
                    </span>
                  </button>
                  {idx < tabs.length - 1 && (
                    <span className="self-center h-12 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Desktop Sub-Tab: Detail Program (3-Column Grid) */}
        {subTab === 'detail' && (
          <div className="gratoz-page-enter grid grid-cols-[1.02fr_1.08fr_1fr] gap-4 items-start">
            {/* Col 1: Informasi Program + Menu & Ilustrasi */}
            <div className="space-y-4 min-w-0">
              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <ClipboardCheck className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Informasi Program
                  </h4>
                </div>
                <div className="p-4 space-y-3 text-[12.5px]">
                  <div className="grid grid-cols-[96px_10px_1fr] items-start">
                    <span className="text-slate-600 font-semibold">Kategori</span>
                    <span className="text-slate-400">:</span>
                    <span className="font-bold text-slate-900">
                      {catUpper} – {offer.subcategory || offer.category?.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-start">
                    <span className="text-slate-600 font-semibold">Jenis Program</span>
                    <span className="text-slate-400">:</span>
                    <span className="font-bold text-slate-900">
                      {BENEFIT_TYPE_LABELS[offer.benefit_type] || 'Menu Gratis'}
                    </span>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-start">
                    <span className="text-slate-600 font-semibold">Judul</span>
                    <span className="text-slate-400">:</span>
                    <span className="font-bold text-slate-900">{offer.title}</span>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-start">
                    <span className="text-slate-600 font-semibold">Deskripsi</span>
                    <span className="text-slate-400">:</span>
                    <span className="text-slate-700 leading-relaxed">{offer.description || '-'}</span>
                  </div>
                  {(offer.original_price ?? 0) > 0 && (
                    <div className="grid grid-cols-[96px_10px_1fr] items-start">
                      <span className="text-slate-600 font-semibold">Nilai Normal</span>
                      <span className="text-slate-400">:</span>
                      <span className="font-extrabold text-[#0B7A4B]">
                        <span className="line-through text-slate-400 font-normal">
                          {formatRupiah(offer.original_price ?? 0)}
                        </span>{' '}
                        → Rp 0
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <ImageIcon className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Menu &amp; Ilustrasi
                  </h4>
                </div>
                <div className="p-4 grid grid-cols-3 gap-2.5">
                  {galleryImages.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setLightboxUrl(src)}
                      className="gratoz-press aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/70 cursor-pointer"
                    >
                      <img
                        src={src}
                        alt={`${offer.title} ${i + 1}`}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Col 2: Detail Penawaran + Kelengkapan Dokumen Program */}
            <div className="space-y-4 min-w-0">
              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <Tag className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Detail Penawaran
                  </h4>
                </div>
                <div className="p-4 space-y-2.5 text-[12.5px]">
                  {[
                    { icon: Utensils, label: 'Manfaat', value: offer.benefit_label },
                    { icon: Users, label: 'Kuota', value: `${offer.quota_total} (sisa ${offer.quota_remaining})` },
                    {
                      icon: Calendar,
                      label: 'Periode',
                      value: `${formatDateId(offer.starts_at)} – ${formatDateId(offer.ends_at)}`,
                    },
                    {
                      icon: Clock,
                      label: 'Jam Berlaku',
                      value: offer.time_window_label || primaryBranch?.operating_hours || 'Jam operasional',
                    },
                    {
                      icon: MapPin,
                      label: 'Berlaku di',
                      value:
                        (offer.branches?.length ?? 0) > 1
                          ? `${offer.branches.length} cabang (${branchLocation})`
                          : primaryBranch?.name || branchLocation,
                    },
                    {
                      icon: Ticket,
                      label: 'Jenis Voucher',
                      value:
                        offer.reservation_mode === 'none'
                          ? 'QR Voucher (di lokasi)'
                          : `Reservasi Slot (${offer.reservation_mode}) + QR`,
                    },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <div key={row.label} className="grid grid-cols-[20px_92px_10px_1fr] items-start gap-x-1">
                        <Icon className="w-4 h-4 text-[#0A6A42] shrink-0 mt-0.5" />
                        <span className="text-slate-600 font-semibold">{row.label}</span>
                        <span className="text-slate-400">:</span>
                        <span className="font-bold text-slate-900 leading-snug">{row.value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <FileCheck className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Kelengkapan Dokumen Program
                  </h4>
                </div>
                <div className="p-4 divide-y divide-slate-100">
                  {documentChecks.map((item) => (
                    <div
                      key={item.label}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-700 font-semibold min-w-0">
                        {item.ok ? (
                          <span className="w-4.5 h-4.5 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        ) : (
                          <AlertCircle className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                          item.ok
                            ? 'bg-[#E6F7ED] text-[#0B7A4B] border border-[#C6EDD6]'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {item.ok ? 'Lengkap' : 'Belum'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Col 3: Pemeriksaan Kesesuaian + Catatan dari Mitra + Catatan Review Admin */}
            <div className="space-y-4 min-w-0">
              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <ShieldCheck className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Pemeriksaan Kesesuaian
                  </h4>
                </div>
                <div className="p-4 space-y-2.5">
                  {complianceChecks.map((check) => (
                    <div key={check.label} className="flex items-start gap-2 text-[12px]">
                      {check.ok ? (
                        <span className="mt-0.5 w-4.5 h-4.5 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : (
                        <AlertCircle className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5" />
                      )}
                      <span className="text-slate-700 font-semibold leading-snug">{check.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <MessageSquare className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Catatan dari Mitra
                  </h4>
                </div>
                <div className="p-3.5">
                  <div className="rounded-xl bg-[#FFFDF2] border border-[#F5E7B8] p-3">
                    <p className="text-[12px] italic text-slate-700 leading-relaxed">
                      {partnerNoteText}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.16)] overflow-hidden">
                <div className={deskCardHead}>
                  <Pencil className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
                  <h4 className="text-[16px] font-black text-slate-900 truncate">
                    Catatan Review Admin
                  </h4>
                </div>
                <div className="p-3.5 space-y-1.5">
                  <textarea
                    rows={3}
                    maxLength={250}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Tulis catatan persetujuan, revisi, atau alasan penolakan..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white p-2.5 text-[12px] text-slate-800 leading-relaxed focus:outline-none focus:border-[#0B7A4B] resize-none"
                  />
                  <p className="text-right text-[10.5px] text-slate-500 font-semibold">
                    {adminNote.length}/250
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Sub-Tab: Ketentuan */}
        {subTab === 'terms' && (
          <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-2xs p-5 space-y-4 text-sm">
            <h4 className="font-black text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0A6A42]" />
              Syarat &amp; Ketentuan Penawaran
            </h4>
            <ul className="space-y-1.5 list-disc pl-5 text-slate-700 leading-relaxed">
              {(offer.terms?.length ? offer.terms : ['Berlaku sesuai jam operasional cabang.']).map(
                (term, idx) => (
                  <li key={idx}>{term}</li>
                )
              )}
            </ul>
            <div className="pt-3 border-t border-slate-100 grid grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-bold text-slate-800">Hari Operasional</p>
                <p className="text-slate-600 mt-0.5">{offer.operating_days || 'Setiap hari'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-bold text-slate-800">Kebijakan No-Show</p>
                <p className="text-slate-600 mt-0.5">{offer.no_show_policy || 'Standar GRATOZ'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-bold text-slate-800">Kebijakan Pembatalan</p>
                <p className="text-slate-600 mt-0.5">
                  {offer.cancellation_policy || 'Gratis batal sebelum jam berlaku'}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="font-bold text-[#044B2F]">Prinsip Nol Wajib Belanja</p>
                <p className="text-slate-700 mt-0.5">
                  {offer.requires_purchase
                    ? offer.purchase_requirement_note || 'Ada syarat pembelian'
                    : 'Tanpa syarat pembelian minimum (murni gratis)'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Sub-Tab: Kelengkapan */}
        {subTab === 'completeness' && (
          <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-2xs p-5 space-y-3">
            <h4 className="font-black text-slate-900 flex items-center gap-2 text-base">
              <FileCheck className="w-5 h-5 text-[#0A6A42]" />
              Audit Kelengkapan &amp; Kesesuaian
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[...documentChecks, ...complianceChecks].map((c) => (
                <div
                  key={c.label}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                    {c.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    {c.label}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0 ${
                      c.ok ? 'bg-[#DCFCE7] text-[#044B2F]' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.ok ? 'Terpenuhi' : 'Perlu Cek'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Desktop Sub-Tab: Riwayat */}
        {subTab === 'history' && (
          <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-2xs p-5 space-y-3">
            <h4 className="font-black text-slate-900 flex items-center gap-2 text-base">
              <Clock className="w-5 h-5 text-[#0A6A42]" />
              Riwayat Moderasi ({offerHistory.length})
            </h4>
            {offerHistory.length === 0 ? (
              <p className="text-slate-500 py-6 text-center text-sm">
                Belum ada log moderasi admin untuk penawaran ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {offerHistory.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">{log.action}</span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeId(log.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      {log.from_status || '-'} → <strong>{log.to_status || '-'}</strong>
                    </p>
                    {log.reason && <p className="text-slate-700 italic">“{log.reason}”</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bottom 4 Full-Width Pill Buttons */}
        <div className="grid grid-cols-4 gap-4 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              handleAction(
                'request_revision',
                'Mohon perjelas ketentuan jam berlaku dan pastikan tidak ada syarat pembelian terselubung.'
              )
            }
            className="gratoz-press py-3.5 px-5 rounded-full bg-white border-[1.8px] border-[#0A6A42] hover:bg-emerald-50 disabled:opacity-50 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <ArrowLeft className="w-4.5 h-4.5 shrink-0" />
            <span>Kembalikan untuk Revisi</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              handleAction(
                'pause',
                'Penawaran ditolak / dijeda karena belum memenuhi ketentuan GRATOZ.'
              )
            }
            className="gratoz-press py-3.5 px-5 rounded-full bg-[#FFF8F8] border-[1.8px] border-rose-400 hover:bg-rose-50 disabled:opacity-50 text-rose-700 text-[15px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <X className="w-4.5 h-4.5 shrink-0" />
            <span>Tolak Penawaran</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              handleAction(
                'approve_publish',
                'Program dijadwalkan & dipublikasikan sesuai periode aktif.'
              )
            }
            className="gratoz-press py-3.5 px-5 rounded-full bg-white border-[1.8px] border-[#0A6A42] hover:bg-emerald-50 disabled:opacity-50 text-[#044B2F] text-[15px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs"
          >
            <Calendar className="w-4.5 h-4.5 text-[#0A6A42] shrink-0" />
            <span>Jadwalkan Publikasi</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              handleAction(
                'approve_publish',
                'Program sesuai ketentuan. Disetujui untuk dipublikasikan.'
              )
            }
            className="gratoz-press py-3.5 px-5 rounded-full text-white text-[15px] font-black inline-flex items-center justify-center gap-2.5 disabled:opacity-50 shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)] cursor-pointer transition"
            style={{
              background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
            }}
          >
            <span className="w-6 h-6 rounded-full bg-white text-[#044B2F] inline-flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 stroke-[3.2]" />
            </span>
            <span>Setujui &amp; Publikasikan</span>
          </button>
        </div>

        {/* Lightbox */}
        {lightboxUrl &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setLightboxUrl(null)}
              className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-4"
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                aria-label="Tutup pratinjau foto"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={lightboxUrl}
                alt="Pratinjau menu"
                onClick={(e) => e.stopPropagation()}
                className="max-w-full max-h-[82%] rounded-2xl shadow-2xl object-contain"
              />
            </div>,
            document.body
          )}
      </div>
    );
  }

  return (
    <div className={isMobileView ? 'bg-white min-h-full' : ''}>
      <div
        className={
          isMobileView
            ? 'rounded-none'
            : 'rounded-3xl overflow-hidden shadow-md border border-emerald-900/10'
        }
      >
        {/* Seamless Diagonal Emerald Hero */}
        <section
          className={`relative overflow-hidden text-white ${
            isMobileView ? 'px-3.5 pt-2.5 pb-8' : 'px-7 pt-4 pb-10'
          }`}
          style={{
            background:
              'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
          }}
        >
          <AdminHeroRibbonBg />

          <div className="relative z-10 space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold backdrop-blur-2xs cursor-pointer transition"
            >
              <ArrowLeft className="w-3 h-3" />
              Kembali ke Daftar Penawaran
            </button>

            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <AdminVerifyClipboardMagnifySvg
                  className={isMobileView ? 'w-11 h-11 shrink-0' : 'w-14 h-14 shrink-0'}
                />
                <div className="min-w-0 space-y-0.5">
                  <h2
                    className={`${
                      isMobileView ? 'text-[14.5px]' : 'text-xl'
                    } font-extrabold leading-tight tracking-tight`}
                  >
                    Detail Review &amp; Persetujuan Penawaran
                  </h2>
                  <p
                    className={`${
                      isMobileView ? 'text-[9.5px]' : 'text-xs'
                    } text-emerald-50/92 leading-snug max-w-xl`}
                  >
                    Periksa detail program, ketentuan, kuota, periode, dan kesesuaian dengan aturan GRATOZ sebelum dipublikasikan.
                  </p>
                </div>
              </div>
              <PartnerStoreCheck3DSvg
                className={
                  isMobileView ? 'w-[62px] h-[58px] shrink-0 -mr-1' : 'w-[84px] h-[78px] shrink-0'
                }
              />
            </div>
          </div>
        </section>

        {/* Overlapping White Rounded Top Sheet */}
        <div
          className={`relative z-10 -mt-5 bg-white ${
            isMobileView ? 'rounded-t-[24px] px-3 pt-3.5 pb-4' : 'rounded-t-[28px] px-5 pt-5 pb-6'
          } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-3`}
        >
          {/* Offer Identity Card */}
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_3px_12px_-8px_rgba(15,23,42,0.18)] p-2.5 flex items-center gap-2.5">
            <div
              className={`relative ${
                isMobileView ? 'w-[88px] h-[78px]' : 'w-[120px] h-[96px]'
              } rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70`}
            >
              <img
                src={
                  offer.image_url ||
                  offer.partner?.cover_url ||
                  getCategoryThumb(catSlug, offer.title)
                }
                alt={offer.title}
                className="w-full h-full object-cover"
              />
              <span
                className={`absolute bottom-1 left-1 px-2 py-0.5 rounded-md text-[8.5px] font-extrabold text-white shadow-2xs ${
                  catSlug === 'fun' ? 'bg-violet-600' : 'bg-[#F59E0B]'
                }`}
              >
                {catUpper}
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-0.5">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/70 text-sky-900 text-[8.5px] font-bold font-mono">
                ID Program: {formatProgramId(offer)}
              </span>
              <h3 className="font-extrabold text-[13.5px] sm:text-base text-slate-900 leading-tight truncate">
                {offer.title}
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-700 flex items-center gap-1 truncate font-semibold">
                <Store className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                <span className="truncate">{offer.partner?.name || 'Mitra GRATOZ'}</span>
              </p>
              <p className="text-[9.5px] sm:text-[11px] text-slate-600 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                <span className="truncate">{branchLocation}</span>
              </p>
              <p className="text-[9.5px] sm:text-[11px] text-slate-500 flex items-center gap-1 truncate">
                <User className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                <span className="truncate">{ownerDisplay}</span>
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-1 text-center w-[86px] sm:w-[116px]">
              <div
                className={`w-full rounded-xl border px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 ${statusMeta.boxCls}`}
              >
                <StatusIcon className={`w-4.5 h-4.5 ${statusMeta.iconCls}`} />
                <span className="text-[9px] sm:text-[10px] font-extrabold leading-tight">
                  {statusMeta.label}
                </span>
              </div>
              <div className="text-[8.5px] sm:text-[9.5px] text-slate-600 leading-[1.25]">
                <p className="font-semibold text-slate-500">Diajukan:</p>
                <p className="font-extrabold text-slate-800">{formatDateId(offer.created_at)}</p>
                <p>Pukul {formatTimeOnly(offer.created_at)}</p>
              </div>
            </div>
          </div>

          {/* 4 Sub-Tabs */}
          <div
            role="tablist"
            aria-label="Tab Review Penawaran"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = subTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(t.key)}
                  className={`gratoz-press flex-1 min-w-fit px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition ${
                    active
                      ? 'bg-[#0B6B43] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* =================== TAB: DETAIL PROGRAM =================== */}
          {subTab === 'detail' && (
            <div className="grid grid-cols-2 gap-2 sm:gap-3 items-start">
              {/* Left Column */}
              <div className="space-y-2 sm:space-y-3 min-w-0">
                {/* Informasi Program */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <ClipboardCheck className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[11px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Informasi Program
                    </h4>
                  </div>
                  <div className="p-2.5 space-y-1.5 text-[9.5px] sm:text-[11px]">
                    <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[90px_1fr] gap-1">
                      <span className="text-slate-500">Kategori</span>
                      <span className="font-bold text-slate-900">: {catUpper} – {offer.subcategory || offer.category?.name}</span>
                    </div>
                    <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[90px_1fr] gap-1">
                      <span className="text-slate-500">Jenis</span>
                      <span className="font-bold text-slate-900">: {BENEFIT_TYPE_LABELS[offer.benefit_type] || 'Menu Gratis'}</span>
                    </div>
                    <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[90px_1fr] gap-1">
                      <span className="text-slate-500">Judul</span>
                      <span className="font-bold text-slate-900">: {offer.title}</span>
                    </div>
                    <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[90px_1fr] gap-1">
                      <span className="text-slate-500">Deskripsi</span>
                      <span className="text-slate-700 leading-snug">: {offer.description || '-'}</span>
                    </div>
                    {(offer.original_price ?? 0) > 0 && (
                      <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[90px_1fr] gap-1">
                        <span className="text-slate-500">Nilai Normal</span>
                        <span className="font-bold text-[#0B7A4B]">
                          : <span className="line-through text-slate-400 font-normal">{formatRupiah(offer.original_price ?? 0)}</span> → Rp 0
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Menu & Ilustrasi */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[11px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Menu &amp; Ilustrasi
                    </h4>
                  </div>
                  <div className="p-2 grid grid-cols-3 gap-1.5">
                    {galleryImages.map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setLightboxUrl(src)}
                        className="aspect-square rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 cursor-pointer hover:opacity-90 transition"
                      >
                        <img
                          src={src}
                          alt={`${offer.title} ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Kelengkapan Dokumen Program */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <FileCheck className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Kelengkapan Dokumen Program
                    </h4>
                  </div>
                  <div className="p-2.5 space-y-1.5">
                    {documentChecks.map((item) => (
                      <div key={item.label} className="flex items-center justify-between gap-1 text-[9px] sm:text-[10.5px]">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold min-w-0">
                          {item.ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9.5px] font-extrabold shrink-0 ${
                            item.ok
                              ? 'bg-[#DCFCE7] text-[#044B2F]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.ok ? 'Lengkap' : 'Belum'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Catatan dari Mitra */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Catatan dari Mitra
                    </h4>
                  </div>
                  <div className="p-2.5 bg-[#FFFDF4]">
                    <p className="text-[9.5px] sm:text-[11px] italic text-slate-700 leading-relaxed">
                      {partnerNoteText}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-2 sm:space-y-3 min-w-0">
                {/* Detail Penawaran */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[11px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Detail Penawaran
                    </h4>
                  </div>
                  <div className="p-2.5 space-y-1.5 text-[9.5px] sm:text-[11px]">
                    <div className="flex items-start gap-1.5">
                      <Utensils className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Manfaat: </span>
                        <span className="font-bold text-slate-900">{offer.benefit_label}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Users className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Kuota: </span>
                        <span className="font-bold text-slate-900">
                          {offer.quota_total} (sisa {offer.quota_remaining})
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Periode: </span>
                        <span className="font-bold text-slate-900">
                          {formatDateId(offer.starts_at)} – {formatDateId(offer.ends_at)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Jam Berlaku: </span>
                        <span className="font-bold text-slate-900">
                          {offer.time_window_label || primaryBranch?.operating_hours || 'Jam operasional'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Berlaku di: </span>
                        <span className="font-bold text-slate-900">
                          {(offer.branches?.length ?? 0) > 1
                            ? `${offer.branches.length} cabang (${branchLocation})`
                            : primaryBranch?.name || branchLocation}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Ticket className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-500">Jenis Voucher: </span>
                        <span className="font-bold text-slate-900">
                          {offer.reservation_mode === 'none'
                            ? 'QR Voucher (di lokasi)'
                            : `Reservasi Slot (${offer.reservation_mode}) + QR`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pemeriksaan Kesesuaian */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Pemeriksaan Kesesuaian
                    </h4>
                  </div>
                  <div className="p-2.5 space-y-2">
                    {complianceChecks.map((check) => (
                      <div key={check.label} className="flex items-start gap-1.5 text-[9.5px] sm:text-[10.5px]">
                        {check.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        <span className="text-slate-700 font-semibold leading-snug">
                          {check.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Catatan Review Admin */}
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                  <div className="px-2.5 py-2 bg-[#EEFBF3] border-b border-[#DCF3E5] flex items-center gap-1.5">
                    <Pencil className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <h4 className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 truncate">
                      Catatan Review Admin
                    </h4>
                  </div>
                  <div className="p-2 space-y-1">
                    <textarea
                      rows={4}
                      maxLength={250}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Tulis catatan persetujuan, revisi, atau alasan penolakan..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white p-2 text-[9.5px] sm:text-[11px] text-slate-800 leading-relaxed focus:outline-none focus:border-[#0B7A4B] resize-none"
                    />
                    <p className="text-right text-[8.5px] text-slate-400 font-semibold">
                      {adminNote.length}/250
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================== TAB: KETENTUAN =================== */}
          {subTab === 'terms' && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-3 text-xs">
              <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#0B7A4B]" />
                Syarat &amp; Ketentuan Penawaran
              </h4>
              <ul className="space-y-1.5 list-disc pl-4 text-slate-700 leading-relaxed">
                {(offer.terms?.length ? offer.terms : ['Berlaku sesuai jam operasional cabang.']).map(
                  (term, idx) => (
                    <li key={idx}>{term}</li>
                  )
                )}
              </ul>
              <div className="pt-2 border-t border-slate-100 grid sm:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-bold text-slate-800">Hari Operasional</p>
                  <p className="text-slate-600">{offer.operating_days || 'Setiap hari'}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-bold text-slate-800">Kebijakan No-Show</p>
                  <p className="text-slate-600">{offer.no_show_policy || 'Standar GRATOZ'}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-bold text-slate-800">Kebijakan Pembatalan</p>
                  <p className="text-slate-600">{offer.cancellation_policy || 'Gratis batal sebelum jam berlaku'}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <p className="font-bold text-[#044B2F]">Prinsip Nol Wajib Belanja</p>
                  <p className="text-slate-700">
                    {offer.requires_purchase
                      ? offer.purchase_requirement_note || 'Ada syarat pembelian'
                      : 'Tanpa syarat pembelian minimum (murni gratis)'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* =================== TAB: KELENGKAPAN =================== */}
          {subTab === 'completeness' && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-2.5 text-xs">
              <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-[#0B7A4B]" />
                Audit Kelengkapan &amp; Kesesuaian
              </h4>
              {[...documentChecks, ...complianceChecks].map((c) => (
                <div
                  key={c.label}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                    {c.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    {c.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      c.ok ? 'bg-[#DCFCE7] text-[#044B2F]' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.ok ? 'Terpenuhi' : 'Perlu Cek'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* =================== TAB: RIWAYAT =================== */}
          {subTab === 'history' && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-2.5 text-xs">
              <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#0B7A4B]" />
                Riwayat Moderasi ({offerHistory.length})
              </h4>
              {offerHistory.length === 0 ? (
                <p className="text-slate-500 py-4 text-center">
                  Belum ada log moderasi admin untuk penawaran ini.
                </p>
              ) : (
                offerHistory.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">{log.action}</span>
                      <span className="text-[10px] text-slate-400">
                        {formatDateTimeId(log.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {log.from_status || '-'} → <strong>{log.to_status || '-'}</strong>
                    </p>
                    {log.reason && (
                      <p className="text-[11px] text-slate-700 italic">“{log.reason}”</p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Bottom 4-Button Pill Action Bar */}
          <div className={`grid ${isMobileView ? 'grid-cols-2 gap-1.5' : 'grid-cols-4 gap-2'} pt-1`}>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                handleAction(
                  'request_revision',
                  'Mohon perjelas ketentuan jam berlaku dan pastikan tidak ada syarat pembelian terselubung.'
                )
              }
              className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-slate-400 hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer leading-tight"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Kembalikan Revisi</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                handleAction(
                  'pause',
                  'Penawaran ditolak / dijeda karena belum memenuhi ketentuan GRATOZ.'
                )
              }
              className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-rose-400 hover:bg-rose-50 disabled:opacity-50 text-rose-700 text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer leading-tight"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>Tolak Penawaran</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                handleAction(
                  'approve_publish',
                  'Program dijadwalkan & dipublikasikan sesuai periode aktif.'
                )
              }
              className="gratoz-press py-2.5 px-2 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 hover:bg-emerald-50 disabled:opacity-50 text-[#044B2F] text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer leading-tight"
            >
              <Calendar className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              <span>Jadwalkan Publikasi</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                handleAction(
                  'approve_publish',
                  'Program sesuai ketentuan. Disetujui untuk dipublikasikan.'
                )
              }
              className="gratoz-press py-2.5 px-2 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] disabled:opacity-50 text-white text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer leading-tight"
            >
              <Gift className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 sm:hidden" />
              <span>Setujui &amp; Publikasikan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Simple Lightbox for Menu & Illustration Photos */}
      {lightboxUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setLightboxUrl(null)}
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Tutup pratinjau foto"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Pratinjau menu"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[82%] rounded-2xl shadow-2xl object-contain"
            />
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
