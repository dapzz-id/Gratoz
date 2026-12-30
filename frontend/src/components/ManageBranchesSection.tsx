import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BadgePercent,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Phone,
  Plus,
  Settings,
  Star,
  Store,
  Ticket,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerBranch, PartnerSummary } from '../types/gratoz';
import { GratozLogo } from './GratozLogo';

type BranchSidebarMenuTarget = 'branches' | 'offers' | 'staff' | 'reports' | 'profile';

interface ManageBranchesSectionProps {
  partner: PartnerSummary | null;
  branches: PartnerBranch[];
  filteredBranches: PartnerBranch[];
  pagedBranches: PartnerBranch[];
  canManage: boolean;
  totalStaffCount?: number;
  totalClaimsCount?: number;
  onRefresh: () => void;
  onOpenProfile: () => void;
  onOpenPerformance: () => void;
  onSelectBranchPerformance: (branchId: number) => void;
  onBack?: () => void;
  onNavigateMenu?: (target: BranchSidebarMenuTarget) => void;
  onDeleteBranch?: (branchId: number) => void;
  onOpenTrash?: () => void;
  searchBar: React.ReactNode;
  pagination: React.ReactNode;
  staffSection: React.ReactNode;
  branchesSectionRef: React.RefObject<HTMLDivElement | null>;
}

export function ManageBranchesSection({
  partner,
  branches,
  filteredBranches,
  pagedBranches,
  canManage,
  totalStaffCount = 0,
  totalClaimsCount = 0,
  onRefresh,
  onOpenProfile,
  onOpenPerformance,
  onSelectBranchPerformance,
  onBack,
  onNavigateMenu,
  onDeleteBranch,
  onOpenTrash,
  searchBar,
  pagination,
  staffSection,
  branchesSectionRef,
}: ManageBranchesSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingBranch, setEditingBranch] = useState<PartnerBranch | null>(null);
  const [saving, setSaving] = useState(false);

  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('Bekasi');
  const [formHours, setFormHours] = useState('08:00 - 22:00');
  const [formPhone, setFormPhone] = useState('');

  const activeCount = branches.filter((b) => b.is_active).length;
  const primaryBranchId = branches[0]?.id;
  const partnerImage = partner?.logo_url || partner?.cover_url || '/images/ayam-geprek.jpg';
  const partnerVerified = (partner?.status || 'active') === 'active';
  const partnerStatusBadge =
    partner?.status === 'pending'
      ? { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-900' }
      : partner?.status === 'suspended'
      ? { label: 'Ditangguhkan', cls: 'bg-rose-100 text-rose-800' }
      : { label: 'Mitra Terverifikasi', cls: 'bg-[#FFD23F] text-slate-950' };
  const partnerRatingValue = Number(partner?.rating ?? 0);
  const partnerRatingLabel =
    partnerRatingValue > 0 ? partnerRatingValue.toFixed(1).replace('.', ',') : '—';
  const partnerReviewCount = Number(partner?.review_count ?? 0);

  const sidebarItems: Array<{
    key: BranchSidebarMenuTarget;
    label: string;
    icon: typeof Store;
  }> = [
    { key: 'branches', label: 'Kelola Cabang', icon: Store },
    { key: 'offers', label: 'Kelola Penawaran', icon: BadgePercent },
    { key: 'staff', label: 'Kelola Staf & Akses', icon: Users },
    { key: 'reports', label: 'Laporan & Statistik', icon: BarChart3 },
    { key: 'profile', label: 'Pengaturan Mitra', icon: Settings },
  ];

  const openCreateModal = () => {
    setEditingBranch(null);
    setFormName('');
    setFormAddress('');
    setFormCity(branches[0]?.city || 'Bekasi');
    setFormHours('08:00 - 22:00');
    setFormPhone(partner?.phone || '');
    setModalMode('create');
  };

  const openEditModal = (branch: PartnerBranch) => {
    setEditingBranch(branch);
    setFormName(branch.name);
    setFormAddress(branch.address);
    setFormCity(branch.city);
    setFormHours(branch.operating_hours || '08:00 - 22:00');
    setFormPhone(branch.phone || '');
    setModalMode('edit');
  };

  const handleToggleBranch = async (branch: PartnerBranch) => {
    if (!canManage) {
      showToast('Hanya pemilik mitra yang dapat mengubah status cabang.', 'info');
      return;
    }
    setTogglingId(branch.id);
    try {
      const res = await apiRequest<{ message: string }>(`/business/branches/${branch.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !branch.is_active }),
      });
      showToast(res.message, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status cabang', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partner && modalMode === 'create') return;
    setSaving(true);
    try {
      if (modalMode === 'create' && partner) {
        const res = await apiRequest<{ message: string }>('/business/branches', {
          method: 'POST',
          body: JSON.stringify({
            partner_id: partner.id,
            name: formName.trim(),
            address: formAddress.trim(),
            city: formCity.trim(),
            operating_hours: formHours.trim() || '10:00 - 22:00',
            phone: formPhone.trim() || null,
          }),
        });
        showToast(res.message, 'success');
      } else if (modalMode === 'edit' && editingBranch) {
        const res = await apiRequest<{ message: string }>(`/business/branches/${editingBranch.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formName.trim(),
            address: formAddress.trim(),
            city: formCity.trim(),
            operating_hours: formHours.trim() || '10:00 - 22:00',
            phone: formPhone.trim() || null,
          }),
        });
        showToast(res.message, 'success');
      }
      setModalMode('closed');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data cabang', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div key="biz-tab-branches" className={`gratoz-page-enter ${isMobileView ? 'space-y-3' : 'space-y-4'}`}>
      {/* Desktop Sub-Header: ← GRATOZ [Business] | Kelola Cabang */}
      {!isMobileView && (
        <div className="flex items-center justify-between gap-4 -mt-1">
          <div className="flex items-center gap-3 min-w-0">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Kembali"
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
              Kelola Cabang
            </h1>
          </div>
        </div>
      )}

      {/* Emerald Wave Hero Banner: Kelola Cabang */}
      <section
        className={`relative overflow-hidden text-white flex items-center justify-between gap-4 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5 min-h-[100px]' : 'rounded-[24px] px-8 py-5 min-h-[132px]'
        }`}
        style={{
          background: isMobileView
            ? 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)'
            : 'linear-gradient(116deg, #035A37 0%, #067848 48%, #0FA25E 82%, #19B266 100%)',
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
            <linearGradient id="branchWave1" x1="280" y1="0" x2="960" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="branchWave2" x1="0" y1="140" x2="480" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 98C180 124 380 76 610 104C760 122 860 66 960 36V140H0V98Z" fill="url(#branchWave1)" />
          <path d="M0 0H260C180 30 120 76 0 126V0Z" fill="url(#branchWave2)" />
          {!isMobileView && (
            <>
              <path d="M620 140C725 128 820 102 960 62V140H620Z" fill="#22C55E" fillOpacity="0.32" />
              <path d="M745 140C825 128 892 106 960 78V140H745Z" fill="#FFD23F" />
              <path d="M830 140C885 132 928 118 960 98V140H830Z" fill="#F5B700" />
            </>
          )}
        </svg>

        <div className={`relative z-10 flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-3' : 'gap-6'}`}>
          {isMobileView ? (
            <div className="w-12 h-12 rounded-full bg-white shadow-md ring-2 ring-emerald-200/70 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6 text-[#044B2F] stroke-[2.1]" />
            </div>
          ) : (
            <div className="flex items-center gap-6 shrink-0">
              <div className="w-[82px] h-[82px] rounded-full bg-white/[0.06] border-[3.5px] border-white flex items-center justify-center shadow-[0_6px_18px_rgba(2,63,39,0.22)]">
                <div className="w-[64px] h-[64px] rounded-full bg-white flex items-center justify-center shadow-sm">
                  <Store className="w-8 h-8 text-[#044B2F] stroke-[2.2]" />
                </div>
              </div>
              <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
            </div>
          )}

          <div className={`min-w-0 ${isMobileView ? 'space-y-0.5' : 'space-y-1'}`}>
            <h2
              className={`${
                isMobileView ? 'text-[17.5px]' : 'text-[30px]'
              } font-extrabold leading-tight tracking-tight text-white`}
            >
              Kelola Cabang
            </h2>
            <p
              className={`${
                isMobileView ? 'text-[10px] max-w-[200px]' : 'text-[14.5px] max-w-[540px]'
              } text-emerald-50/95 leading-snug font-medium`}
            >
              Atur dan kelola semua cabang usaha Anda, lengkap dengan lokasi, kontak, jam operasional, dan status aktif.
            </p>
          </div>
        </div>

        {/* Storefront + OPEN Sign + Spark Rays + Red Pin SVG Sticker */}
        {isMobileView ? (
          <svg
            width="74"
            height="60"
            viewBox="0 0 98 76"
            fill="none"
            className="relative z-10 shrink-0 drop-shadow-[0_8px_14px_rgba(2,63,39,0.42)]"
            aria-hidden="true"
          >
            <rect x="8" y="30" width="60" height="36" rx="5" fill="#FFFFFF" />
            <rect x="14" y="36" width="48" height="24" rx="3" fill="#DCFCE7" />
            <rect x="20" y="42" width="16" height="18" rx="2" fill="#0B7A4B" />
            <rect x="42" y="42" width="14" height="11" rx="2" fill="#86EFAC" />
            <path d="M10 10H66L72 28C72 32 68.8 35 65 35C61 35 58 32 58 28C58 32 55 35 51 35C47 35 44 32 44 28C44 32 41 35 37 35C33 35 30 32 30 28C30 32 27 35 23 35C19 35 16 32 16 28C16 32 13 35 9 35C6.5 35 4 33 4 30L10 10Z" fill="#FFF7ED" />
            <path d="M10 10H22L16 32C15 34 12.5 35 9 35C6.5 35 4 33 4 30L10 10Z" fill="#F59E0B" />
            <path d="M32 10H45L44 32C44 34 41 35 37 35C33 35 30 33 30 30L32 10Z" fill="#F59E0B" />
            <path d="M55 10H66L72 28C72 32 68.8 35 65 35C61 35 58 32 58 28L55 10Z" fill="#F59E0B" />
            <path d="M77 24C69.3 24 63 30.2 63 37.8C63 47.4 77 62 77 62C77 62 91 47.4 91 37.8C91 30.2 84.7 24 77 24Z" fill="#FFFFFF" />
            <path d="M77 27C70.9 27 66 31.8 66 37.8C66 45.2 77 57.5 77 57.5C77 57.5 88 45.2 88 37.8C88 31.8 83.1 27 77 27Z" fill="#EF4444" />
            <circle cx="77" cy="37.8" r="4.5" fill="#FFFFFF" />
          </svg>
        ) : (
          <svg
            width="162"
            height="108"
            viewBox="0 0 176 116"
            fill="none"
            className="relative z-10 shrink-0 mr-4 drop-shadow-[0_10px_20px_rgba(2,63,39,0.34)]"
            aria-hidden="true"
          >
            {/* 3 Yellow Spark Rays */}
            <rect x="14" y="18" width="16" height="5.5" rx="2.75" transform="rotate(30 14 18)" fill="#FFD23F" />
            <rect x="8" y="34" width="18" height="5.5" rx="2.75" transform="rotate(-12 8 34)" fill="#FFD23F" />
            <rect x="20" y="48" width="12" height="5" rx="2.5" transform="rotate(-36 20 48)" fill="#FFD23F" />
            {/* White sticker halo */}
            <rect x="34" y="14" width="96" height="82" rx="14" fill="#FFFFFF" fillOpacity="0.16" />
            {/* Building Body */}
            <rect x="44" y="44" width="76" height="50" rx="8" fill="#FFFFFF" />
            <rect x="40" y="90" width="84" height="6" rx="3" fill="#E2F5EB" />
            {/* Windows & Door */}
            <rect x="52" y="54" width="24" height="36" rx="4" fill="#DCFCE7" />
            <rect x="58" y="60" width="12" height="24" rx="2" fill="#0B7A4B" />
            <rect x="82" y="54" width="30" height="24" rx="4" fill="#DCFCE7" />
            <rect x="86" y="58" width="22" height="16" rx="2.5" fill="#86EFAC" />
            {/* Striped Yellow & White Awning */}
            <path d="M46 16H118L127 38C127 44 122 48 116.5 48C111 48 106.5 44 106.5 38C106.5 44 102 48 96.5 48C91 48 86.5 44 86.5 38C86.5 44 82 48 76.5 48C71 48 66.5 44 66.5 38C66.5 44 62 48 56.5 48C51 48 46.5 44 46.5 38C46.5 44 42 48 39 48C36 48 35 44 37 38L46 16Z" fill="#FFFBEB" />
            <path d="M46 16H60L54 46C52 47.5 49.5 48 46.5 48C42 48 36 45 37 38L46 16Z" fill="#F59E0B" />
            <path d="M74 16H89L86.5 46C84.5 47.5 81 48 76.5 48C72.5 48 69 45.5 68 41L74 16Z" fill="#F59E0B" />
            <path d="M103 16H118L127 38C127 44 122 48 116.5 48C111 48 106.5 44 106.5 38L103 16Z" fill="#F59E0B" />
            {/* OPEN Hanging Sign */}
            <line x1="69" y1="48" x2="62" y2="57" stroke="#044B2F" strokeWidth="2" />
            <line x1="69" y1="48" x2="76" y2="57" stroke="#044B2F" strokeWidth="2" />
            <rect x="49" y="56" width="40" height="17" rx="4" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2.2" />
            <text x="69" y="68" textAnchor="middle" fill="#044B2F" fontSize="9.5" fontWeight="900" fontFamily="system-ui, sans-serif">
              OPEN
            </text>
            {/* Red Location Pin */}
            <path
              d="M134 38C122.4 38 113 47.3 113 58.8C113 73.5 134 96 134 96C134 96 155 73.5 155 58.8C155 47.3 145.6 38 134 38Z"
              fill="#FFFFFF"
            />
            <path
              d="M134 42.5C124.9 42.5 117.5 49.8 117.5 58.8C117.5 70.6 134 89.5 134 89.5C134 89.5 150.5 70.6 150.5 58.8C150.5 49.8 143.1 42.5 134 42.5Z"
              fill="#EF4444"
            />
            <circle cx="134" cy="58.5" r="6.8" fill="#FFFFFF" />
          </svg>
        )}
      </section>

      {isMobileView ? (
        <>
          {/* Mobile Partner Summary Card */}
          {partner && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="gratoz-press w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 flex items-center gap-3 hover:border-emerald-200 transition cursor-pointer"
            >
              <div className="w-[62px] h-[62px] rounded-full bg-slate-100 ring-2 ring-emerald-50 overflow-hidden shrink-0 border border-slate-200/80">
                <img src={partnerImage} alt={partner.name} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-extrabold text-[15px] text-slate-900 truncate">{partner.name}</p>
                <div>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${partnerStatusBadge.cls}`}>
                    {partnerVerified && <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />}
                    {partnerStatusBadge.label}
                  </span>
                </div>
                <p className="flex items-center gap-1 text-[10.5px] text-slate-600 pt-0.5 truncate">
                  <Utensils className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span>{partner.business_type || 'Food & Beverage'}</span>
                </p>
                <p className="flex items-center gap-1 text-[10.5px] text-slate-600 truncate">
                  <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="font-semibold text-[#044B2F]">{activeCount} Cabang Aktif</span>
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
            </button>
          )}

          {/* Mobile Branches List + Staff Management */}
          <div className="grid gap-4 grid-cols-1">
            <div ref={branchesSectionRef} className="scroll-mt-16 lg:scroll-mt-20 space-y-3">
              {/* Daftar Cabang Header */}
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[14px] font-extrabold text-slate-900">
                  <Store className="w-4 h-4 text-[#044B2F]" />
                  <span>Daftar Cabang ({filteredBranches.length})</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {canManage && onOpenTrash && (
                    <button
                      type="button"
                      onClick={onOpenTrash}
                      className="gratoz-press px-2.5 py-1.5 rounded-full bg-white hover:bg-amber-50 border border-slate-200 text-slate-700 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Arsip</span>
                    </button>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="gratoz-press px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Tambah Cabang</span>
                    </button>
                  )}
                </div>
              </div>

              {searchBar}

              {filteredBranches.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-400">
                  Cabang tidak ditemukan.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pagedBranches.map((b) => {
                    const isMain = b.id === primaryBranchId;
                    const isBusy = togglingId === b.id;
                    return (
                      <article
                        key={b.id}
                        className={`bg-white rounded-2xl border shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)] p-2.5 flex items-center gap-2.5 transition ${
                          b.is_active ? 'border-slate-200/80' : 'border-slate-200/70 opacity-80'
                        }`}
                      >
                        <div className="w-[74px] h-[64px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
                          <img
                            src={partnerImage}
                            alt={b.name}
                            className={`w-full h-full object-cover ${!b.is_active ? 'grayscale-[45%]' : ''}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                          className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <p className="font-extrabold text-[12px] text-slate-900 truncate max-w-[165px]">
                              {b.name}
                            </p>
                            {isMain && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[8.5px] font-extrabold shrink-0">
                                Cabang Utama
                              </span>
                            )}
                          </div>
                          <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                            <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                            <span className="truncate">{b.address}</span>
                          </p>
                          <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                            <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                            <span>Buka {b.operating_hours || '10:00 - 22:00'}</span>
                          </p>
                          <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                            <Phone className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                            <span>{b.phone || partner?.phone || b.branch_code}</span>
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <div className="flex flex-col items-center gap-0.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={b.is_active}
                              aria-label={`Status ${b.name}`}
                              disabled={isBusy || !canManage}
                              onClick={() => handleToggleBranch(b)}
                              className={`w-10 h-5.5 rounded-full p-0.5 transition cursor-pointer disabled:opacity-60 ${
                                b.is_active ? 'bg-[#0B9A5B]' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                                  b.is_active ? 'translate-x-[18px]' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            <span
                              className={`text-[9px] font-extrabold ${
                                b.is_active ? 'text-[#0B7A4B]' : 'text-slate-500'
                              }`}
                            >
                              {b.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                            aria-label={`Ubah ${b.name}`}
                            className="p-0.5 text-[#044B2F] hover:bg-emerald-50 rounded-full cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          {canManage && onDeleteBranch && !isMain && (
                            <button
                              type="button"
                              onClick={() => onDeleteBranch(b.id)}
                              aria-label={`Arsipkan ${b.name}`}
                              title="Arsipkan cabang"
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {pagination}

              <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-3 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
                <div className="text-[10.5px] text-slate-800 space-y-1">
                  <p className="font-extrabold text-slate-900">Catatan:</p>
                  <ul className="list-disc pl-4 space-y-0.5 leading-snug text-slate-700">
                    <li>Anda dapat menambahkan beberapa cabang sesuai kebutuhan.</li>
                    <li>Setiap cabang bisa memiliki penawaran (voucher) dan kuota sendiri.</li>
                    <li>Cabang nonaktif tidak akan ditampilkan kepada member.</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPerformance}
                className="gratoz-press w-full py-3 px-4 rounded-2xl bg-white hover:bg-emerald-50/50 border border-[#0B7A4B]/35 shadow-2xs flex items-center justify-between gap-2 text-[#044B2F] cursor-pointer transition"
              >
                <span className="flex items-center gap-2.5 text-xs font-extrabold">
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>Lihat Performa per Cabang</span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            <div>{staffSection}</div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Desktop 2-Column Workspace */}
          <div className="grid grid-cols-[276px_minmax(0,1fr)] gap-5 items-start">
            {/* Left Sidebar: Partner Card + Vertical Portal Nav */}
            <aside className="space-y-4 min-w-0">
              {partner && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="gratoz-press w-full text-left bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex items-center gap-3.5 hover:border-emerald-300 transition cursor-pointer"
                >
                  <div className="w-[74px] h-[74px] rounded-full bg-slate-100 ring-2 ring-emerald-50 overflow-hidden shrink-0 border border-slate-200/80 shadow-xs">
                    <img src={partnerImage} alt={partner.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-extrabold text-[17px] leading-tight text-slate-900 truncate">
                      {partner.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${partnerStatusBadge.cls}`}>
                        {partnerVerified && <CheckCircle2 className="w-3.5 h-3.5 fill-[#0B7A4B] text-[#FFD23F]" />}
                        {partnerStatusBadge.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                    </div>
                    <p className="flex items-center gap-1.5 text-[11.5px] text-slate-700 truncate pt-0.5">
                      <Utensils className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{partner.business_type || 'Food & Beverage'}</span>
                    </p>
                    <p className="flex items-center gap-1.5 text-[11.5px] text-slate-700 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                      <span className="font-semibold text-[#044B2F]">{activeCount} Cabang Aktif</span>
                    </p>
                  </div>
                </button>
              )}

              {/* Vertical Navigation Card */}
              <nav
                aria-label="Navigasi Kelola Bisnis"
                className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden divide-y divide-slate-100"
              >
                {sidebarItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.key === 'branches';
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          branchesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        } else if (onNavigateMenu) {
                          onNavigateMenu(item.key);
                        } else if (item.key === 'profile') {
                          onOpenProfile();
                        } else if (item.key === 'reports') {
                          onOpenPerformance();
                        }
                      }}
                      className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                        isActive
                          ? 'bg-[#E6F5EE] text-[#044B2F]'
                          : 'bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-[22px] h-[22px] shrink-0 ${
                            isActive ? 'text-[#0B7A4B] stroke-[2.2]' : 'text-[#0B7A4B] stroke-[1.9]'
                          }`}
                        />
                        <span className={`text-[14px] truncate ${isActive ? 'font-extrabold' : 'font-bold'}`}>
                          {item.label}
                        </span>
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#044B2F]' : 'text-slate-500'}`}
                      />
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Right Main Column: 4 KPIs + Daftar Cabang + Combined Notes Bar */}
            <div className="space-y-4 min-w-0">
              {/* 4 KPI Summary Cards (Real Data Only) */}
              <div className="grid grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs px-4 py-3.5 flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <Store className="w-6 h-6 text-[#0B7A4B] stroke-[1.9]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[26px] font-extrabold leading-none text-[#044B2F] tabular-nums">
                      {activeCount.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-600 mt-1 truncate">
                      Cabang Aktif
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateMenu?.('staff')}
                  className="bg-white rounded-2xl border border-slate-200/85 hover:border-emerald-300 shadow-2xs px-4 py-3.5 flex items-center gap-3 min-w-0 text-left transition cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6 text-[#0B7A4B] stroke-[1.9]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[26px] font-extrabold leading-none text-[#044B2F] tabular-nums">
                      {totalStaffCount.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-600 mt-1 truncate">
                      Total Staf
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onNavigateMenu ? onNavigateMenu('reports') : onOpenPerformance())}
                  className="bg-white rounded-2xl border border-slate-200/85 hover:border-emerald-300 shadow-2xs px-4 py-3.5 flex items-center gap-3 min-w-0 text-left transition cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <Ticket className="w-6 h-6 text-[#0B7A4B] stroke-[1.9]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[26px] font-extrabold leading-none text-[#044B2F] tabular-nums">
                      {totalClaimsCount.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[12px] font-semibold text-slate-600 mt-1 truncate">
                      Total Klaim
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenPerformance}
                  className="bg-white rounded-2xl border border-slate-200/85 hover:border-amber-300 shadow-2xs px-4 py-3.5 flex items-center justify-between gap-2 min-w-0 text-left transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Star className="w-8 h-8 text-[#F59E0B] fill-[#FFF3C4] stroke-[2] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[24px] font-extrabold leading-none text-[#044B2F] tabular-nums">
                        {partnerRatingLabel}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-700 mt-1 truncate">
                        Rating Mitra
                      </p>
                      <p className="text-[10px] text-slate-500 leading-tight truncate">
                        ({partnerReviewCount.toLocaleString('id-ID')} Ulasan)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
                </button>
              </div>

              {/* Daftar Cabang Unified Card */}
              <div
                ref={branchesSectionRef}
                className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-5 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-[20px] font-extrabold text-slate-900">
                    <Store className="w-6 h-6 text-[#0B7A4B]" />
                    <span>Daftar Cabang ({filteredBranches.length})</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    {canManage && onOpenTrash && (
                      <button
                        type="button"
                        onClick={onOpenTrash}
                        className="gratoz-press px-3.5 py-2 rounded-full bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Arsip Terhapus</span>
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="gratoz-press px-4 py-2 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/60 text-[#044B2F] text-[13px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition"
                      >
                        <Plus className="w-4 h-4 stroke-[2.6]" />
                        <span>Tambah Cabang</span>
                      </button>
                    )}
                  </div>
                </div>

                {searchBar}

                {filteredBranches.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                    Cabang tidak ditemukan.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pagedBranches.map((b) => {
                      const isMain = b.id === primaryBranchId;
                      const isBusy = togglingId === b.id;
                      return (
                        <article
                          key={b.id}
                          className={`rounded-2xl border p-3 flex items-center gap-4 transition ${
                            b.is_active
                              ? 'bg-white border-slate-200/85 hover:border-emerald-200 shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)]'
                              : 'bg-slate-50/70 border-slate-200/75 opacity-85'
                          }`}
                        >
                          <div className="w-[126px] h-[82px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                            <img
                              src={partnerImage}
                              alt={b.name}
                              className={`w-full h-full object-cover ${!b.is_active ? 'grayscale-[50%]' : ''}`}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                            className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <p className="font-extrabold text-[15.5px] text-slate-900 truncate">
                                {b.name}
                              </p>
                              {isMain && (
                                <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[10.5px] font-extrabold shrink-0">
                                  Cabang Utama
                                </span>
                              )}
                            </div>
                            <p className="flex items-center gap-1.5 text-[12px] text-slate-700 truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                              <span className="truncate">{b.address}</span>
                            </p>
                            <p className="flex items-center gap-1.5 text-[12px] text-slate-700 truncate">
                              <Clock className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                              <span>Buka {b.operating_hours || '10:00 - 22:00'}</span>
                            </p>
                            <p className="flex items-center gap-1.5 text-[12px] text-slate-700 truncate">
                              <Phone className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                              <span>{b.phone || partner?.phone || b.branch_code}</span>
                            </p>
                          </button>

                          {/* Wide Switch + Inline Label + Chevron */}
                          <div className="flex items-center gap-3 shrink-0 pr-1">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={b.is_active}
                              aria-label={`Status ${b.name}`}
                              disabled={isBusy || !canManage}
                              onClick={() => handleToggleBranch(b)}
                              className={`w-[58px] h-[30px] rounded-full p-[3px] transition cursor-pointer disabled:opacity-60 flex items-center ${
                                b.is_active ? 'bg-[#0B9A5B] justify-end' : 'bg-slate-400/80 justify-start'
                              }`}
                            >
                              <span className="block w-[24px] h-[24px] rounded-full bg-white shadow-sm" />
                            </button>
                            <span
                              className={`w-[62px] text-[13px] font-extrabold ${
                                b.is_active ? 'text-[#044B2F]' : 'text-slate-600'
                              }`}
                            >
                              {b.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                            <button
                              type="button"
                              onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                              aria-label={`Ubah ${b.name}`}
                              className="p-1 text-[#044B2F] hover:bg-emerald-50 rounded-full cursor-pointer transition"
                            >
                              <ChevronRight className="w-5 h-5" />
                            </button>
                            {canManage && onDeleteBranch && !isMain && (
                              <button
                                type="button"
                                onClick={() => onDeleteBranch(b.id)}
                                aria-label={`Arsipkan ${b.name}`}
                                title="Arsipkan cabang (Soft Delete)"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full cursor-pointer transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {pagination}

                {/* Combined Bottom Cream Notes + Performance CTA Bar */}
                <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-full border-2 border-[#EAB308] bg-white flex items-center justify-center shrink-0 mt-0.5">
                      <Info className="w-4 h-4 text-[#C27803]" />
                    </div>
                    <div className="flex items-start gap-3 min-w-0 flex-wrap xl:flex-nowrap">
                      <p className="font-extrabold text-[13.5px] text-slate-900 shrink-0 pt-0.5">Catatan:</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[12px] leading-snug text-slate-700">
                        <li>Anda dapat menambahkan beberapa cabang sesuai kebutuhan.</li>
                        <li>Setiap cabang bisa memiliki penawaran (voucher) dan kuota sendiri.</li>
                        <li>Cabang nonaktif tidak akan ditampilkan kepada member.</li>
                      </ul>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPerformance}
                    className="gratoz-press px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#0B7A4B]/45 text-[#044B2F] text-[13px] font-extrabold inline-flex items-center gap-2 shrink-0 shadow-2xs cursor-pointer transition whitespace-nowrap"
                  >
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>Lihat Performa per Cabang</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Preserved Staff / Access Section Below */}
          <div>{staffSection}</div>
        </div>
      )}

      {/* Add / Edit Branch Modal / Bottom Sheet */}
      {modalMode !== 'closed' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup form cabang"
              onClick={() => setModalMode('closed')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[85%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">
                  {modalMode === 'create' ? 'Tambah Cabang Baru' : 'Ubah Data Cabang'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalMode('closed')}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitModal} className="p-4 space-y-3 text-xs overflow-y-auto no-scrollbar">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Cabang</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Warung Kita – Grand Galaxy"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alamat Lengkap</label>
                  <input
                    type="text"
                    required
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Jl. Raya ..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input
                      type="text"
                      required
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      placeholder="Bekasi"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jam Operasional</label>
                    <input
                      type="text"
                      value={formHours}
                      onChange={(e) => setFormHours(e.target.value)}
                      placeholder="08:00 - 22:00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor Kontak Cabang</label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                {modalMode === 'edit' && editingBranch && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode('closed');
                      onSelectBranchPerformance(editingBranch.id);
                    }}
                    className="w-full py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] font-extrabold cursor-pointer"
                  >
                    Lihat Ringkasan Cabang Ini
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer shadow-sm"
                >
                  {saving ? 'Menyimpan...' : modalMode === 'create' ? 'Simpan Cabang' : 'Simpan Perubahan'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
