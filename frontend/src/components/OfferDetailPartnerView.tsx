import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Info,
  Layers,
  List,
  PauseCircle,
  Pencil,
  PlayCircle,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer, PartnerBranch, PartnerClaim } from '../types/gratoz';
import { formatDateId, formatDateTimeId, getOfferFallbackSvg } from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

interface OfferDetailPartnerViewProps {
  offer: Offer;
  claims: PartnerClaim[];
  branches: PartnerBranch[];
  canManageOffers: boolean;
  onRefresh: () => void;
  onOpenUsage: (offerId: number) => void;
  onOpenStats: (offerId: number) => void;
  onChangeStatus: (offerId: number, status: string) => void;
}

function getApprovalStepIndex(status: string): number {
  if (status === 'draft') return 0;
  if (status === 'review') return 2;
  if (status === 'revision' || status === 'paused') return 2;
  return 3; // active / approved / ended
}

function getStatusPillMeta(status: string) {
  if (status === 'active') return { label: 'Disetujui', cls: 'bg-[#16A34A] text-white' };
  if (status === 'review') return { label: 'Dalam Review', cls: 'bg-[#FEF08A] text-amber-950' };
  if (status === 'draft') return { label: 'Draft', cls: 'bg-slate-200 text-slate-700' };
  if (status === 'paused') return { label: 'Nonaktif', cls: 'bg-rose-100 text-rose-700' };
  if (status === 'revision') return { label: 'Perlu Revisi', cls: 'bg-amber-100 text-amber-800' };
  return { label: status, cls: 'bg-slate-200 text-slate-700' };
}

export function OfferDetailPartnerView({
  offer,
  claims,
  branches,
  canManageOffers,
  onRefresh,
  onOpenUsage,
  onOpenStats,
  onChangeStatus,
}: OfferDetailPartnerViewProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const [innerTab, setInnerTab] = useState<'summary' | 'history'>('summary');
  const [duplicating, setDuplicating] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editTitle, setEditTitle] = useState(offer.title);
  const [editDesc, setEditDesc] = useState(offer.description);
  const [editQuota, setEditQuota] = useState(offer.quota_total);
  const [editWindow, setEditWindow] = useState(offer.time_window_label || '10:00 - 21:00');
  const [editDays, setEditDays] = useState(offer.operating_days || 'Setiap hari');
  const [editEndDate, setEditEndDate] = useState(
    offer.ends_at ? offer.ends_at.slice(0, 10) : ''
  );
  const [editTermsText, setEditTermsText] = useState((offer.terms || []).join('\n'));
  const [editBranchIds, setEditBranchIds] = useState<number[]>(
    (offer.branches || []).map((b) => b.id)
  );

  const isFun = offer.category?.slug === 'fun';
  const statusMeta = getStatusPillMeta(offer.status);
  const stageIdx = getApprovalStepIndex(offer.status);
  const offerClaims = claims.filter((c) => c.offer_id === offer.id);
  const benefitTypeText =
    offer.benefit_type === 'free_product' || offer.benefit_type === 'free_service'
      ? isFun
        ? 'Gratis (Free Sesi)'
        : 'Gratis (Free Menu)'
      : offer.badge_text;

  const openEditModal = () => {
    setEditTitle(offer.title);
    setEditDesc(offer.description);
    setEditQuota(offer.quota_total);
    setEditWindow(offer.time_window_label || '10:00 - 21:00');
    setEditDays(offer.operating_days || 'Setiap hari');
    setEditEndDate(offer.ends_at ? offer.ends_at.slice(0, 10) : '');
    setEditTermsText((offer.terms || []).join('\n'));
    setEditBranchIds((offer.branches || []).map((b) => b.id));
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const termsArr = editTermsText
        .split('\n')
        .map((t) => t.replace(/^[•\-*]\s*/, '').trim())
        .filter(Boolean);
      const res = await apiRequest<{ message: string }>(`/business/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim(),
          quota_total: Math.max(1, editQuota),
          time_window_label: editWindow.trim(),
          operating_days: editDays.trim(),
          ends_at: editEndDate ? `${editEndDate}T23:59:59` : undefined,
          terms: termsArr.length > 0 ? termsArr : undefined,
          branch_ids: editBranchIds,
        }),
      });
      showToast(res.message, 'success');
      setEditModalOpen(false);
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui penawaran', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    setDuplicating(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/offers', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: offer.partner_id,
          category_slug: offer.category?.slug || 'food',
          subcategory: offer.subcategory || 'Restoran',
          title: `${offer.title} (Salinan)`,
          benefit_type: offer.benefit_type,
          benefit_label: offer.benefit_label,
          requires_purchase: offer.requires_purchase,
          description: offer.description,
          terms: offer.terms,
          image_url: offer.image_url,
          quota_total: offer.quota_total,
          quota_new_customer: offer.quota_new_customer,
          quota_returning_customer: offer.quota_returning_customer,
          target_audience: offer.target_audience,
          claim_limit_per_member: offer.claim_limit_per_member,
          claim_limit_per_partner_period: offer.claim_limit_per_partner_period,
          reservation_mode: offer.reservation_mode,
          time_window_label: offer.time_window_label,
          operating_days: offer.operating_days,
          branch_ids: (offer.branches || []).map((b) => b.id),
          submit_mode: 'draft',
        }),
      });
      showToast(`Penawaran diduplikasi sebagai Draft! (${res.message})`, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menduplikasi penawaran', 'error');
    } finally {
      setDuplicating(false);
    }
  };

  const timelineSteps = [
    { label: 'Draft', done: stageIdx >= 0, active: stageIdx === 0, icon: Check, sub: formatDateId(offer.created_at) },
    { label: 'Submitted', done: stageIdx >= 1, active: stageIdx === 1, icon: Check, sub: stageIdx >= 1 ? formatDateId(offer.created_at) : '-' },
    { label: 'Dalam Review', done: stageIdx >= 3, active: stageIdx === 2, icon: Search, sub: stageIdx >= 2 ? formatDateId(offer.updated_at || offer.created_at) : '-' },
    { label: 'Disetujui', done: offer.status === 'active', active: false, icon: Check, sub: offer.status === 'active' ? formatDateId(offer.updated_at || offer.starts_at) : '-' },
  ];

  const branchDisplay =
    offer.branches && offer.branches.length > 0
      ? offer.branches.map((b, i) => (i === 0 ? `${b.name} (Cabang Utama)` : b.name))
      : [offer.partner?.name || 'Semua Cabang'];

  return (
    <div key={`offer-detail-${offer.id}`} className="gratoz-page-enter space-y-3">
      {/* Top Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 flex items-start gap-3">
        <div className="w-[82px] h-[68px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-extrabold text-[14px] sm:text-base text-slate-900 leading-tight truncate">
              {offer.title}
            </h2>
            <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold inline-flex items-center gap-1 shrink-0 ${statusMeta.cls}`}>
              <CheckCircle2 className="w-3 h-3" />
              {statusMeta.label}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
              {isFun ? <FunTicketsGlyph className="w-3 h-3" cutoutColor="#FFFFFF" /> : <FoodGlyph className="w-3 h-3" />}
              {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold">
              {benefitTypeText}
            </span>
          </div>
          <p className="text-[10.5px] text-slate-600 leading-snug line-clamp-2">
            {offer.description}
          </p>
        </div>
      </div>

      {/* 4-Step Approval Timeline */}
      <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 px-3 py-3">
        <div className="flex items-start justify-between relative">
          <div className="absolute top-[11px] left-[12%] right-[12%] h-[2px] bg-[#0B7A4B]/35 pointer-events-none" />
          {timelineSteps.map((st) => {
            const Icon = st.icon;
            return (
              <div key={st.label} className="relative z-10 flex flex-col items-center gap-1 w-1/4 text-center">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-white shadow-2xs ${
                    st.done
                      ? 'bg-[#16A34A]'
                      : st.active
                      ? 'bg-[#0B6B43] ring-4 ring-emerald-200/70'
                      : 'bg-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 stroke-[2.8]" />
                </span>
                <span className="text-[10px] font-extrabold text-slate-900 leading-tight">{st.label}</span>
                <span className="text-[8.5px] text-slate-600 leading-tight">{st.sub}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4-Tab Pill Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setInnerTab('summary')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            innerTab === 'summary' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <List className="w-3.5 h-3.5" />
          Ringkasan
        </button>
        <button
          type="button"
          onClick={() => onOpenStats(offer.id)}
          className="gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 text-slate-700 hover:bg-emerald-50/70 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B]" />
          Statistik
        </button>
        <button
          type="button"
          onClick={() => onOpenUsage(offer.id)}
          className="gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 text-slate-700 hover:bg-emerald-50/70 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Ticket className="w-3.5 h-3.5 text-[#0B7A4B]" />
          Penggunaan
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('history')}
          className={`gratoz-press flex-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            innerTab === 'history' ? 'bg-[#0B6B43] text-white' : 'text-slate-700 hover:bg-emerald-50/70'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Riwayat
        </button>
      </div>

      {innerTab === 'summary' ? (
        <div className="space-y-2.5">
          {[
            {
              icon: Info,
              title: 'Informasi Dasar',
              body: (
                <dl className="space-y-1 text-[11px]">
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Kategori</dt>
                    <dd className="col-span-8 font-bold text-slate-900">: {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}</dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Jenis Penawaran</dt>
                    <dd className="col-span-8 font-bold text-slate-900">: {benefitTypeText}</dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Deskripsi</dt>
                    <dd className="col-span-8 text-slate-700 leading-snug">: {offer.description}</dd>
                  </div>
                </dl>
              ),
            },
            {
              icon: Layers,
              title: 'Manfaat, Kuota & Batas Klaim',
              body: (
                <dl className="space-y-1 text-[11px]">
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Detail Manfaat</dt>
                    <dd className="col-span-8 font-semibold text-slate-900">: {offer.benefit_label}</dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Kuota</dt>
                    <dd className="col-span-8 font-bold text-[#044B2F]">
                      : {offer.quota_remaining} tersisa dari {offer.quota_total} kuota
                    </dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Batas Klaim</dt>
                    <dd className="col-span-8 font-semibold text-slate-800">
                      : {offer.claim_limit_per_member}× per Member
                    </dd>
                  </div>
                </dl>
              ),
            },
            {
              icon: Calendar,
              title: 'Jadwal & Lokasi',
              body: (
                <dl className="space-y-1 text-[11px]">
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Periode</dt>
                    <dd className="col-span-8 font-semibold text-slate-800">
                      : {formatDateId(offer.starts_at)} – {formatDateId(offer.ends_at)}
                    </dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Waktu Layanan</dt>
                    <dd className="col-span-8 font-semibold text-slate-800">
                      : {offer.time_window_label || '10:00 - 21:00'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Hari Berlaku</dt>
                    <dd className="col-span-8 font-semibold text-slate-800">
                      : {offer.operating_days || 'Setiap hari'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <dt className="col-span-4 text-slate-500">Lokasi Berlaku</dt>
                    <dd className="col-span-8 font-semibold text-slate-800 space-y-0.5">
                      {branchDisplay.map((lbl) => (
                        <div key={lbl}>: {lbl}</div>
                      ))}
                    </dd>
                  </div>
                </dl>
              ),
            },
            {
              icon: Ticket,
              title: 'Syarat & Ketentuan',
              body: (
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700 leading-snug">
                  {(offer.terms && offer.terms.length > 0
                    ? offer.terms
                    : ['Wajib menunjukkan QR voucher di kasir.', 'Berlaku sesuai jadwal layanan cabang.']
                  ).map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              ),
            },
          ].map((sec) => {
            const Icon = sec.icon;
            return (
              <div key={sec.title} className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                  <span className="flex items-center gap-2 text-[12.5px] font-extrabold text-slate-900">
                    <Icon className="w-4 h-4 text-[#044B2F]" />
                    {sec.title}
                  </span>
                  {canManageOffers && (
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="px-2.5 py-0.5 rounded-full bg-[#EEF8F2] hover:bg-[#D5EEE2] text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Ubah
                    </button>
                  )}
                </div>
                {sec.body}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0B7A4B]" />
            Riwayat Penawaran &amp; Klaim Terbaru
          </h3>
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-[11px] space-y-1">
            <p className="font-bold text-slate-900">Penawaran dibuat</p>
            <p className="text-slate-600">{formatDateTimeId(offer.created_at)}</p>
            {offer.review_note && (
              <p className="text-amber-800 font-semibold pt-1">Catatan Admin: {offer.review_note}</p>
            )}
          </div>
          {offerClaims.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center">Belum ada riwayat klaim pada penawaran ini.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {offerClaims.slice(0, 8).map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{c.member_name} • {c.voucher_code}</p>
                    <p className="text-[10.5px] text-slate-500">{formatDateTimeId(c.claimed_at)}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase shrink-0">
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Bar */}
      {canManageOffers && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={duplicating}
            onClick={handleDuplicate}
            className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-slate-50 border border-[#0B7A4B]/50 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{duplicating ? 'Menyalin...' : 'Duplikasi'}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeStatus(offer.id, offer.status === 'active' ? 'paused' : 'active')}
            className="gratoz-press py-2.5 px-3 rounded-full bg-white hover:bg-amber-50 border border-slate-300 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
          >
            {offer.status === 'active' ? (
              <>
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Nonaktifkan</span>
              </>
            ) : (
              <>
                <PlayCircle className="w-3.5 h-3.5 text-[#0B7A4B]" />
                <span>Aktifkan</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={openEditModal}
            className="gratoz-press flex-1 py-2.5 px-3 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Ubah Jadwal/Kuota</span>
          </button>
        </div>
      )}

      {/* Edit Schedule / Quota / Details Modal */}
      {editModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup edit"
              onClick={() => setEditModalOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[85%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">Ubah Detail, Jadwal &amp; Kuota</h3>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEdit} className="p-4 space-y-3 text-xs overflow-y-auto no-scrollbar">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Judul Penawaran</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Deskripsi</label>
                  <textarea
                    rows={2}
                    required
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Total Kuota</label>
                    <input
                      type="number"
                      min={1}
                      value={editQuota}
                      onChange={(e) => setEditQuota(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Berlaku Hingga</label>
                    <input
                      type="date"
                      value={editEndDate}
                      onChange={(e) => setEditEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Waktu Layanan</label>
                    <input
                      type="text"
                      value={editWindow}
                      onChange={(e) => setEditWindow(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hari Berlaku</label>
                    <input
                      type="text"
                      value={editDays}
                      onChange={(e) => setEditDays(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>
                {branches.length > 0 && (
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Cabang Berlaku</label>
                    <div className="flex flex-wrap gap-1.5">
                      {branches.map((b) => {
                        const checked = editBranchIds.includes(b.id);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() =>
                              setEditBranchIds((prev) =>
                                prev.includes(b.id) ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                              )
                            }
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                              checked
                                ? 'bg-[#DCFCE7] border-[#0B7A4B] text-[#044B2F]'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            {b.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Syarat &amp; Ketentuan (1 per baris)</label>
                  <textarea
                    rows={3}
                    value={editTermsText}
                    onChange={(e) => setEditTermsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
