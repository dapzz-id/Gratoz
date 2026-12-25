import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Hourglass,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Store,
  Tag,
  Ticket,
  User,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AdminHeroRibbonBg,
  AdminVerifyClipboardMagnifySvg,
} from './AdminHeroArtwork';
import { PartnerStoreCheck3DSvg } from '../marketing/MarketingHeroArtwork';
import { getCategoryThumb, toWaHref } from '../marketing/MarketingTypes';
import type { AuditLogEntry, Offer, PartnerSummary } from '../../types/gratoz';
import { formatDateId, formatDateTimeId } from '../../utils/format';

type DetailTab = 'detail' | 'documents' | 'notes' | 'history';

const NOTE_TEMPLATES = [
  'Data dan profil usaha lengkap, lokasi sesuai. Disetujui untuk aktivasi mitra.',
  'Mohon perbaiki atau lengkapi foto lokasi usaha serta jam operasional cabang.',
  'Pengajuan belum memenuhi ketentuan manfaat gratis GRATOZ.',
];

function formatRegistrationId(partner: PartnerSummary): string {
  const dateObj = partner.created_at ? new Date(partner.created_at) : new Date();
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const num = String(partner.id).padStart(4, '0');
  return `REG-${y}${m}-${num}`;
}

export function AdminPartnerVerificationDetail({
  partner,
  offers,
  auditLogs,
  isMobileView,
  mobilePreviewMode,
  submitting,
  onBack,
  onUpdateStatus,
}: {
  partner: PartnerSummary;
  offers: Offer[];
  auditLogs: AuditLogEntry[];
  isMobileView: boolean;
  mobilePreviewMode: boolean;
  submitting: boolean;
  onBack: () => void;
  onUpdateStatus: (
    partner: PartnerSummary,
    nextStatus: 'active' | 'pending' | 'suspended',
    reason: string
  ) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<DetailTab>('detail');
  const [editingNote, setEditingNote] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const partnerOffers = useMemo(
    () => offers.filter((o) => o.partner_id === partner.id),
    [offers, partner.id]
  );

  const partnerAuditLogs = useMemo(() => {
    const offerIds = new Set(partnerOffers.map((o) => o.id));
    return auditLogs.filter(
      (log) =>
        (log.entity_type === 'partner' && log.entity_id === partner.id) ||
        (log.entity_type === 'offer' && log.entity_id !== null && offerIds.has(log.entity_id))
    );
  }, [auditLogs, partner.id, partnerOffers]);

  const latestPartnerAuditReason = useMemo(() => {
    const row = partnerAuditLogs.find((l) => l.entity_type === 'partner' && l.reason);
    return row?.reason || '';
  }, [partnerAuditLogs]);

  const [adminNote, setAdminNote] = useState<string>(
    latestPartnerAuditReason ||
      (partner.status === 'active'
        ? 'Data dan profil usaha lengkap, mitra aktif dan terverifikasi.'
        : 'Periksa kelengkapan profil, lokasi usaha, dan ketentuan program sebelum menentukan keputusan.')
  );

  const primaryBranch = partner.branches?.[0] || null;
  const primaryOffer =
    partnerOffers.find((o) => o.status === 'review') ||
    partnerOffers.find((o) => o.status === 'active') ||
    partnerOffers[0] ||
    null;

  const contactPhone = partner.phone || primaryBranch?.phone || partner.owner?.phone || '';
  const waHref = toWaHref(contactPhone);
  const heroPhoto =
    partner.cover_url ||
    partner.logo_url ||
    primaryOffer?.image_url ||
    getCategoryThumb(partner.category_focus, partner.name);

  // Deduplicated real photos from partner + offers
  const galleryPhotos = useMemo(() => {
    const list: { url: string; label: string }[] = [];
    const seen = new Set<string>();
    const push = (url: string | null | undefined, label: string) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      list.push({ url, label });
    };
    push(partner.cover_url, 'Tampak Depan');
    push(partner.logo_url, 'Logo Usaha');
    partnerOffers.forEach((o) => push(o.image_url, o.title));
    return list.slice(0, 6);
  }, [partner.cover_url, partner.logo_url, partnerOffers]);

  const hasProfileContact = Boolean(partner.name && contactPhone);
  const hasOwnerIdentity = Boolean(partner.owner?.name && (partner.owner?.email || partner.owner?.phone));
  const hasAddressBranch = Boolean(primaryBranch?.address && primaryBranch?.city);
  const hasPhotos = galleryPhotos.length > 0;
  const hasDescription = Boolean(partner.description?.trim());

  const checklistItems = [
    {
      label: 'Data usaha (profil & kontak)',
      complete: hasProfileContact,
      badge: hasProfileContact ? 'Lengkap' : 'Belum Lengkap',
      detail: hasProfileContact
        ? `Nama usaha "${partner.name}" dan kontak (${contactPhone}) tersedia.`
        : 'Nomor telepon/kontak usaha belum dilengkapi.',
    },
    {
      label: 'Identitas pemilik (akun terdaftar)',
      complete: hasOwnerIdentity,
      badge: hasOwnerIdentity ? 'Lengkap' : 'Belum Lengkap',
      detail: hasOwnerIdentity
        ? `${partner.owner?.name} (${partner.owner?.email || partner.owner?.phone}).`
        : 'Email atau nomor HP akun pemilik belum lengkap.',
    },
    {
      label: 'Alamat & lokasi cabang',
      complete: hasAddressBranch,
      badge: hasAddressBranch ? 'Lengkap' : 'Belum Lengkap',
      detail: hasAddressBranch
        ? `${primaryBranch?.address}, ${primaryBranch?.city} (${partner.branches?.length ?? 0} cabang).`
        : 'Belum ada alamat cabang terdaftar.',
    },
    {
      label: 'Foto lokasi & usaha',
      complete: hasPhotos,
      badge: hasPhotos ? 'Lengkap' : 'Tidak Ada',
      detail: hasPhotos
        ? `${galleryPhotos.length} foto terlampir dari profil usaha & program.`
        : 'Belum ada foto gerai atau foto program yang diunggah.',
    },
    {
      label: 'Dokumen pendukung (opsional)',
      complete: false,
      badge: 'Tidak Ada',
      detail: 'Lampiran opsional belum diunggah pada sistem.',
    },
  ];

  const statusMeta =
    partner.status === 'active'
      ? {
          label: 'Aktif Terverifikasi',
          box: 'bg-[#EEFBF3] border-[#D4F3E0] text-[#0B7A4B]',
          Icon: CheckCircle2,
        }
      : partner.status === 'suspended'
      ? {
          label: 'Ditangguhkan / Ditolak',
          box: 'bg-[#FFF1F3] border-[#FCD9DF] text-rose-700',
          Icon: XCircle,
        }
      : {
          label: 'Menunggu Verifikasi',
          box: 'bg-[#EEF6FF] border-[#D7E9FF] text-sky-700',
          Icon: Hourglass,
        };
  const StatusIcon = statusMeta.Icon;

  const isFun = partner.category_focus === 'fun';
  const categoryLabel =
    partner.category_focus === 'both'
      ? 'FOOD & FUN'
      : (partner.category_focus || 'food').toUpperCase();

  const timelineItems = useMemo(() => {
    const items: {
      id: string;
      title: string;
      sub: string;
      time: string;
      done: boolean;
    }[] = [
      {
        id: 'created',
        title: 'Pengajuan registrasi',
        sub: `Oleh: ${partner.owner?.name || 'Mitra'} (Pemilik)`,
        time: partner.created_at ? formatDateTimeId(partner.created_at) : '-',
        done: true,
      },
      ...partnerAuditLogs.slice(0, 4).map((log) => ({
        id: `log-${log.id}`,
        title: log.action.replace(/_/g, ' '),
        sub: `Oleh: ${log.actor?.name || 'Admin Operasional'}${log.reason ? ` • ${log.reason}` : ''}`,
        time: formatDateTimeId(log.created_at),
        done: true,
      })),
    ];

    if (partner.status === 'pending') {
      items.push({
        id: 'current-wait',
        title: 'Menunggu keputusan',
        sub: 'Status: Menunggu Verifikasi Admin',
        time: '',
        done: false,
      });
    } else if (partner.status === 'active') {
      items.push({
        id: 'current-active',
        title: 'Mitra aktif & terverifikasi',
        sub: 'Status: Aktif di katalog GRATOZ',
        time: '',
        done: true,
      });
    } else {
      items.push({
        id: 'current-suspended',
        title: 'Pengajuan ditolak / ditangguhkan',
        sub: 'Status: Tidak aktif di katalog publik',
        time: '',
        done: true,
      });
    }
    return items;
  }, [partner, partnerAuditLogs]);

  const ownerDisplayName = (partner.owner?.name || 'Pemilik Mitra')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim() || 'Pemilik Mitra';

  const cardHeadCls = isMobileView
    ? 'px-2.5 py-2 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-1.5'
    : 'px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2';

  const triggerDecision = async (nextStatus: 'active' | 'pending' | 'suspended') => {
    const trimmed = adminNote.trim();
    const fallback =
      nextStatus === 'active'
        ? 'Data dan profil usaha lengkap, disetujui dan diaktifkan.'
        : nextStatus === 'pending'
        ? 'Dikembalikan untuk perbaikan data oleh Admin Operasional.'
        : 'Pengajuan mitra ditolak / ditangguhkan oleh Admin Operasional.';
    await onUpdateStatus(partner, nextStatus, (trimmed || fallback).slice(0, 255));
  };

  return (
    <div className="gratoz-page-enter space-y-2.5">
      {/* Compact back breadcrumb */}
      <button
        type="button"
        onClick={onBack}
        className="gratoz-press inline-flex items-center gap-1 text-[11px] font-extrabold text-[#044B2F] hover:text-[#0B7A4B] cursor-pointer px-0.5"
      >
        <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
        Kembali ke Daftar Mitra
      </button>

      {/* Emerald Wave Hero Banner + Overlapping Partner Summary Card (Matches Image 2) */}
      <div className={`${isMobileView ? 'rounded-2xl' : 'rounded-3xl'} overflow-hidden shadow-md border border-emerald-900/10 bg-white`}>
        <section
          className={`relative overflow-hidden text-white ${
            isMobileView ? 'px-2.5 pt-3 pb-6' : 'px-6 pt-5 pb-9'
          }`}
          style={{
            background:
              'linear-gradient(122deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
          }}
        >
          <AdminHeroRibbonBg />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
              <AdminVerifyClipboardMagnifySvg
                className={isMobileView ? 'w-9 h-9 shrink-0' : 'w-12 h-12 shrink-0'}
              />
              <div className="min-w-0 space-y-0.5">
                <h2
                  className={`${
                    isMobileView ? 'text-[12.5px]' : 'text-xl'
                  } font-extrabold leading-[1.18] tracking-tight text-white drop-shadow-2xs`}
                >
                  Detail Verifikasi &amp; Pemeriksaan Dokumen Mitra
                </h2>
                <p
                  className={`${
                    isMobileView ? 'text-[8.5px] leading-[1.28]' : 'text-xs leading-snug'
                  } text-emerald-50/92 max-w-lg`}
                >
                  Periksa data, kelengkapan dokumen, validasi usaha, dan tentukan persetujuan registrasi mitra.
                </p>
              </div>
            </div>
            <PartnerStoreCheck3DSvg
              className={
                isMobileView
                  ? 'w-[54px] h-[48px] -mr-1 shrink-0'
                  : 'w-[86px] h-[78px] shrink-0'
              }
            />
          </div>
        </section>

        {/* Overlapping White 3-Column Partner Summary Card */}
        <div
          className={`relative z-10 -mt-4 bg-white rounded-t-[18px] ${
            isMobileView ? 'p-2' : 'p-4 rounded-t-[24px]'
          } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
        >
          <div
            className={`rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-[#F9FCFA] to-[#F4F8FB] ${
              isMobileView ? 'p-2 gap-2' : 'p-3.5 gap-4'
            } flex items-center`}
          >
            {/* Left: Landscape Partner Photo */}
            <div
              className={`${
                isMobileView ? 'w-[78px] h-[68px] rounded-xl' : 'w-36 h-24 rounded-2xl'
              } overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0 shadow-2xs`}
            >
              <img
                src={heroPhoto}
                alt={partner.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Center: ID + Name + Meta */}
            <div className="min-w-0 flex-1 space-y-0.5">
              <span
                className={`inline-block rounded-md bg-slate-100 border border-slate-200/80 font-extrabold text-slate-700 tracking-wide ${
                  isMobileView ? 'px-1.5 py-0.5 text-[7.5px]' : 'px-2 py-0.5 text-[10px]'
                }`}
              >
                ID Pengajuan: {formatRegistrationId(partner)}
              </span>
              <h3
                className={`${
                  isMobileView ? 'text-[12.5px]' : 'text-xl'
                } font-extrabold text-slate-900 leading-tight truncate`}
              >
                {partner.name}
              </h3>
              <div className={`${isMobileView ? 'text-[8.5px] space-y-0.5' : 'text-[11.5px] space-y-0.5'} text-slate-600`}>
                <p className="flex items-center gap-1 font-semibold truncate">
                  {isFun ? (
                    <Ticket className={`${isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
                  ) : (
                    <Utensils className={`${isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
                  )}
                  <span className="truncate">
                    {categoryLabel} – {partner.business_type}
                  </span>
                </p>
                <p className="flex items-center gap-1 truncate">
                  <MapPin className={`${isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
                  <span className="truncate">
                    {primaryBranch
                      ? `${primaryBranch.district ? `${primaryBranch.district}, ` : ''}${primaryBranch.city}`
                      : 'Lokasi belum diatur'}
                  </span>
                </p>
                <p className="flex items-center gap-1 truncate">
                  <User className={`${isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} text-[#0B7A4B] shrink-0`} />
                  <span className="truncate">{ownerDisplayName} (Pemilik)</span>
                </p>
              </div>
            </div>

            {/* Right: Vertical Status Box + Submitted Date */}
            <div
              className={`shrink-0 flex flex-col items-center text-center ${
                isMobileView ? 'w-[76px] gap-1' : 'w-[144px] gap-1.5'
              }`}
            >
              <div
                className={`w-full rounded-xl border flex flex-col items-center justify-center ${
                  isMobileView ? 'px-1 py-1.5 gap-0.5' : 'px-3 py-2.5 gap-1'
                } ${statusMeta.box}`}
              >
                <StatusIcon className={isMobileView ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
                <span
                  className={`${
                    isMobileView ? 'text-[8px]' : 'text-[11px]'
                  } font-extrabold leading-[1.15]`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <div className="leading-tight">
                <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10px]'} font-semibold text-slate-400`}>
                  Diajukan:
                </p>
                <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-bold text-slate-700`}>
                  {partner.created_at ? formatDateTimeId(partner.created_at) : '-'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal 4-Pill Sub-Tab Bar (Single Row — Fixed!) */}
      <div
        className={
          isMobileView
            ? 'grid grid-cols-[1.52fr_0.96fr_0.86fr_0.86fr] gap-1'
            : 'grid grid-cols-4 gap-2'
        }
      >
        {(
          [
            { id: 'detail', label: 'Detail & Verifikasi', icon: ClipboardCheck },
            { id: 'documents', label: 'Dokumen', icon: FolderOpen },
            { id: 'notes', label: 'Catatan', icon: FileText },
            { id: 'history', label: 'Riwayat', icon: Clock },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`gratoz-press rounded-full whitespace-nowrap inline-flex items-center justify-center cursor-pointer transition min-w-0 ${
                isMobileView ? 'px-1.5 py-2 gap-1 text-[8.5px]' : 'px-4 py-2.5 gap-1.5 text-xs'
              } font-extrabold ${
                active
                  ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-sm shadow-emerald-900/20'
                  : 'bg-white border border-slate-200/85 text-slate-700 hover:bg-emerald-50/70'
              }`}
            >
              <Icon
                className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0 ${
                  active ? 'text-white' : 'text-[#044B2F]'
                }`}
              />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================== SUB-TAB: DETAIL & VERIFIKASI (2 Columns Matching Image 2!) =================== */}
      {subTab === 'detail' && (
        <div
          key="pv-detail"
          className={`gratoz-page-enter grid grid-cols-2 items-start ${
            isMobileView ? 'gap-2' : 'gap-3'
          }`}
        >
          {/* LEFT COLUMN */}
          <div className={isMobileView ? 'space-y-2 min-w-0' : 'space-y-3 min-w-0'}>
            {/* Data Usaha */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <Store className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Data Usaha
                </h3>
              </div>
              <div className={isMobileView ? 'p-2 text-[8px] space-y-1.5' : 'p-3.5 text-xs space-y-2'}>
                {[
                  { label: 'Nama Usaha', value: partner.name },
                  { label: 'Kategori', value: `${categoryLabel} – ${partner.business_type}` },
                  { label: 'Jenis Usaha', value: partner.business_type || '-' },
                  { label: 'Nama Pemilik', value: ownerDisplayName },
                ].map((r) => (
                  <div
                    key={r.label}
                    className={`grid items-start ${
                      isMobileView ? 'grid-cols-[50px_6px_1fr]' : 'grid-cols-[106px_8px_1fr]'
                    }`}
                  >
                    <span className="text-slate-500 font-medium leading-snug">{r.label}</span>
                    <span className="text-slate-400 leading-snug">:</span>
                    <span className="min-w-0 font-bold text-slate-900 leading-snug break-words">
                      {r.value}
                    </span>
                  </div>
                ))}

                <div
                  className={`grid items-center ${
                    isMobileView ? 'grid-cols-[50px_6px_1fr]' : 'grid-cols-[106px_8px_1fr]'
                  }`}
                >
                  <span className="text-slate-500 font-medium leading-snug">Kontak (WA)</span>
                  <span className="text-slate-400 leading-snug">:</span>
                  <div className="min-w-0 flex items-center gap-1">
                    <span className="font-bold text-slate-900 truncate">
                      {contactPhone || '-'}
                    </span>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Hubungi via WhatsApp"
                        className={`${
                          isMobileView ? 'w-4 h-4' : 'w-6 h-6'
                        } rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white inline-flex items-center justify-center shrink-0 transition`}
                      >
                        <MessageCircle className={isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                      </a>
                    )}
                  </div>
                </div>

                {[
                  { label: 'Email', value: partner.owner?.email || '-' },
                  {
                    label: 'Alamat Usaha',
                    value: primaryBranch
                      ? `${primaryBranch.address}, ${primaryBranch.city}`
                      : 'Belum diatur',
                  },
                  {
                    label: 'Jam Buka',
                    value: primaryBranch?.operating_hours || 'Belum diatur',
                  },
                ].map((r) => (
                  <div
                    key={r.label}
                    className={`grid items-start ${
                      isMobileView ? 'grid-cols-[50px_6px_1fr]' : 'grid-cols-[106px_8px_1fr]'
                    }`}
                  >
                    <span className="text-slate-500 font-medium leading-snug">{r.label}</span>
                    <span className="text-slate-400 leading-snug">:</span>
                    <span className="min-w-0 font-bold text-slate-900 leading-snug break-words">
                      {r.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Program yang Diajukan */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <Tag className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Program yang Diajukan
                </h3>
              </div>
              <div className={isMobileView ? 'p-2' : 'p-3.5'}>
                {primaryOffer ? (
                  <div
                    className={`rounded-xl bg-[#FFF9EB] border border-[#FCE9BA] flex items-start ${
                      isMobileView ? 'p-2 gap-1.5' : 'p-3 gap-2.5'
                    }`}
                  >
                    <span
                      className={`${
                        isMobileView ? 'w-6 h-6 rounded-lg' : 'w-8 h-8 rounded-xl'
                      } bg-amber-100 text-amber-700 flex items-center justify-center shrink-0`}
                    >
                      {isFun ? (
                        <Ticket className={isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                      ) : (
                        <Utensils className={isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-snug`}>
                        {primaryOffer.title}
                      </p>
                      <ul className={`${isMobileView ? 'text-[7.5px] pl-3' : 'text-[11px] pl-4'} text-slate-700 space-y-0.5 list-disc`}>
                        <li>Paket: {primaryOffer.benefit_label}</li>
                        <li>
                          Kuota: {primaryOffer.quota_total} (sisa {primaryOffer.quota_remaining})
                        </li>
                        <li>
                          Periode:{' '}
                          {primaryOffer.starts_at ? formatDateId(primaryOffer.starts_at) : '-'}
                        </li>
                      </ul>
                      {partnerOffers.length > 1 && (
                        <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} font-bold text-[#0B7A4B] pt-0.5`}>
                          +{partnerOffers.length - 1} program lainnya
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} text-slate-500 py-1.5`}>
                    Belum ada program diajukan.
                  </p>
                )}
              </div>
            </section>

            {/* Deskripsi Usaha */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <FileText className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Deskripsi Usaha
                </h3>
              </div>
              <div className={isMobileView ? 'p-2' : 'p-3.5'}>
                <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} text-slate-700 leading-relaxed`}>
                  {hasDescription
                    ? partner.description
                    : 'Belum ada deskripsi usaha yang ditambahkan oleh mitra.'}
                </p>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN */}
          <div className={isMobileView ? 'space-y-2 min-w-0' : 'space-y-3 min-w-0'}>
            {/* Pemeriksaan Kelengkapan */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <ShieldCheck className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Pemeriksaan Kelengkapan
                </h3>
              </div>
              <div className={`${isMobileView ? 'p-2' : 'p-3.5'} divide-y divide-slate-100`}>
                {checklistItems.map((item) => (
                  <div
                    key={item.label}
                    className={`${isMobileView ? 'py-1.5 gap-1' : 'py-2 gap-2'} first:pt-0 last:pb-0 flex items-center justify-between`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.complete ? (
                        <span
                          className={`${
                            isMobileView ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5'
                          } rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0`}
                        >
                          <Check className={isMobileView ? 'w-2 h-2 stroke-[3.5]' : 'w-3 h-3 stroke-[3]'} />
                        </span>
                      ) : (
                        <span
                          className={`${
                            isMobileView ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5'
                          } rounded-full border-2 border-slate-300 shrink-0`}
                        />
                      )}
                      <span
                        className={`${
                          isMobileView ? 'text-[7.5px] leading-tight' : 'text-xs'
                        } font-semibold text-slate-700 truncate`}
                      >
                        {item.label}
                      </span>
                    </div>
                    <span
                      className={`rounded-full font-extrabold shrink-0 whitespace-nowrap ${
                        isMobileView ? 'px-1.5 py-0.5 text-[7px]' : 'px-2.5 py-0.5 text-[10px]'
                      } ${
                        item.complete
                          ? 'bg-[#E6F7ED] text-[#0B7A4B] border border-[#C6EDD6]'
                          : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Foto Usaha */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <ImageIcon className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Foto Usaha
                </h3>
              </div>
              <div className={isMobileView ? 'p-2' : 'p-3.5'}>
                {galleryPhotos.length === 0 ? (
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} text-slate-500 text-center py-2.5`}>
                    Belum ada foto usaha.
                  </p>
                ) : (
                  <div className={`grid grid-cols-3 ${isMobileView ? 'gap-1' : 'gap-2'}`}>
                    {galleryPhotos.slice(0, 3).map((ph) => (
                      <button
                        key={ph.url}
                        type="button"
                        onClick={() => setLightboxUrl(ph.url)}
                        className="gratoz-press aspect-[4/3] rounded-lg overflow-hidden border border-slate-200/80 bg-slate-100 cursor-pointer"
                      >
                        <img
                          src={ph.url}
                          alt={ph.label}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Catatan Verifikasi Admin */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <FileText className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 flex-1 truncate`}>
                  Catatan Verifikasi Admin
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingNote((v) => !v)}
                  aria-label="Edit catatan verifikasi"
                  className={`${
                    isMobileView ? 'w-5 h-5' : 'w-7 h-7'
                  } rounded-full hover:bg-emerald-100 text-[#0B7A4B] flex items-center justify-center cursor-pointer shrink-0 transition`}
                >
                  <Pencil className={isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                </button>
              </div>
              <div className={isMobileView ? 'p-2' : 'p-3.5'}>
                {editingNote ? (
                  <div className="space-y-1.5">
                    <textarea
                      rows={3}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Tulis catatan verifikasi..."
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white p-2 ${
                        isMobileView ? 'text-[9px]' : 'text-xs'
                      } text-slate-800 focus:outline-none focus:border-[#0B7A4B]`}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingNote(false)}
                        className={`px-2.5 py-1 rounded-lg bg-[#0B7A4B] text-white ${
                          isMobileView ? 'text-[8.5px]' : 'text-[11px]'
                        } font-bold cursor-pointer`}
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} text-slate-700 leading-relaxed`}>
                    {adminNote || 'Belum ada catatan verifikasi.'}
                  </p>
                )}
              </div>
            </section>

            {/* Riwayat Proses */}
            <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className={cardHeadCls}>
                <Clock className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[10.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Riwayat Proses
                </h3>
              </div>
              <div className={`${isMobileView ? 'p-2 space-y-2' : 'p-3.5 space-y-3'}`}>
                {timelineItems.map((item, idx) => (
                  <div key={item.id} className={`relative flex ${isMobileView ? 'gap-1.5' : 'gap-2.5'} items-start`}>
                    {idx < timelineItems.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`absolute ${
                          isMobileView ? 'left-[4px] top-3 bottom-[-10px] w-[1.5px]' : 'left-[5px] top-4 bottom-[-14px] w-[2px]'
                        } bg-slate-200`}
                      />
                    )}
                    <span
                      className={`mt-1 rounded-full shrink-0 ${
                        isMobileView ? 'w-2.5 h-2.5' : 'w-3 h-3'
                      } ${
                        item.done
                          ? 'bg-[#16A34A] ring-2 ring-emerald-100'
                          : 'bg-slate-300 ring-2 ring-slate-100'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} font-extrabold text-slate-900 leading-snug capitalize`}>
                        {item.title}
                      </p>
                      <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[11px]'} text-slate-500 leading-snug`}>
                        {item.sub}
                      </p>
                      {item.time && (
                        <p className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} text-slate-400 mt-0.5`}>
                          {item.time}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* =================== SUB-TAB: DOKUMEN =================== */}
      {subTab === 'documents' && (
        <div key="pv-docs" className="gratoz-page-enter space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className={cardHeadCls}>
              <FolderOpen className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Rincian Kelengkapan Data &amp; Dokumen
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {checklistItems.map((item) => (
                <div key={item.label} className="p-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {item.complete ? (
                      <span className="mt-0.5 w-5 h-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="mt-0.5 w-5 h-5 rounded-full border-2 border-slate-300 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">{item.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      item.complete
                        ? 'bg-[#E6F7ED] text-[#0B7A4B]'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className={cardHeadCls}>
              <MapPin className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Cabang Terdaftar ({partner.branches?.length ?? 0})
              </h3>
            </div>
            <div className="p-3.5 space-y-2">
              {!partner.branches || partner.branches.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada cabang terdaftar.</p>
              ) : (
                partner.branches.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-extrabold text-slate-900">{b.name}</p>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        {b.branch_code}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      {b.address}, {b.city}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Jam operasional: {b.operating_hours || '-'}
                      {b.phone ? ` • Telp: ${b.phone}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            to={`/mitra/${partner.slug}`}
            className="gratoz-press w-full py-2.5 px-4 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Lihat Halaman Profil Publik
          </Link>
        </div>
      )}

      {/* =================== SUB-TAB: CATATAN =================== */}
      {subTab === 'notes' && (
        <div
          key="pv-notes"
          className="gratoz-page-enter bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden"
        >
          <div className={cardHeadCls}>
            <FileText className="w-4 h-4 text-[#0B7A4B]" />
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Catatan Verifikasi Admin
            </h3>
          </div>
          <div className="p-4 space-y-3">
            <p className="text-xs text-slate-500">
              Catatan ini akan disertakan dalam Jejak Audit saat Anda menekan tombol keputusan di bagian bawah.
            </p>
            <textarea
              rows={4}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Tulis catatan hasil pemeriksaan data dan dokumen mitra..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white p-3 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
            />
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wide">
                Template Catatan Cepat:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {NOTE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setAdminNote(tpl)}
                    className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-[11px] font-semibold cursor-pointer text-left transition"
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================== SUB-TAB: RIWAYAT =================== */}
      {subTab === 'history' && (
        <div
          key="pv-history"
          className="gratoz-page-enter bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden"
        >
          <div className={cardHeadCls}>
            <Clock className="w-4 h-4 text-[#0B7A4B]" />
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Riwayat Proses &amp; Jejak Audit Mitra ({timelineItems.length})
            </h3>
          </div>
          <div className="p-4 space-y-3.5">
            {timelineItems.map((item, idx) => (
              <div key={item.id} className="relative flex gap-3 items-start">
                {idx < timelineItems.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[5px] top-4 bottom-[-16px] w-[2px] bg-slate-200"
                  />
                )}
                <span
                  className={`mt-1 w-3 h-3 rounded-full shrink-0 ${
                    item.done
                      ? 'bg-[#16A34A] ring-3 ring-emerald-100'
                      : 'bg-slate-300 ring-3 ring-slate-100'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-900 capitalize">
                      {item.title}
                    </p>
                    {item.time && (
                      <span className="text-[10.5px] text-slate-400">{item.time}</span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-slate-600 mt-0.5">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom 3 Action Buttons — Always 1 Horizontal Row (Matches Image 2!) */}
      <div className={`pt-1 grid grid-cols-3 ${isMobileView ? 'gap-1.5' : 'gap-3'}`}>
        <button
          type="button"
          disabled={submitting}
          onClick={() => triggerDecision('pending')}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B] text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer disabled:opacity-50 shadow-2xs transition ${
            isMobileView ? 'py-2 px-1.5 gap-1 text-[8px] leading-[1.15]' : 'py-3 px-4 gap-2 text-xs'
          }`}
        >
          <ArrowLeft className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
          <span className="text-center">Kembalikan untuk Perbaikan</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => triggerDecision('suspended')}
          className={`gratoz-press w-full rounded-full bg-white hover:bg-rose-50 border-[1.5px] border-rose-400 text-rose-700 font-extrabold inline-flex items-center justify-center cursor-pointer disabled:opacity-50 shadow-2xs transition ${
            isMobileView ? 'py-2 px-1.5 gap-1 text-[8px] leading-[1.15]' : 'py-3 px-4 gap-2 text-xs'
          }`}
        >
          <X className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
          <span className="text-center">Tolak Pengajuan</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => triggerDecision('active')}
          className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-900/20 transition ${
            isMobileView ? 'py-2 px-1.5 gap-1 text-[8px] leading-[1.15]' : 'py-3 px-4 gap-2 text-xs'
          }`}
        >
          <span
            className={`${
              isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5'
            } rounded-full bg-white text-[#044B2F] inline-flex items-center justify-center shrink-0`}
          >
            <Check className={isMobileView ? 'w-2.5 h-2.5 stroke-[3.5]' : 'w-3.5 h-3.5 stroke-[3]'} />
          </span>
          <span className="text-center">Setujui &amp; Aktivasi Mitra</span>
        </button>
      </div>

      {/* Photo Lightbox */}
      {lightboxUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setLightboxUrl(null)}
            className={`gratoz-backdrop ${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                aria-label="Tutup foto"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/60 hover:bg-slate-950/80 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxUrl}
                alt="Pratinjau foto usaha"
                className="w-full max-h-[75vh] object-contain bg-slate-900"
              />
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
