import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Info,
  Mail,
  MapPin,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerBranch, PartnerSummary, User } from '../types/gratoz';

export interface BusinessStaffRow {
  id: number;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  is_active?: boolean;
  user?: { id: number; name: string; email: string; phone?: string | null; avatar_url?: string | null };
  branch?: { id: number; name: string; branch_code: string } | null;
}

type StaffSubTab = 'list' | 'roles' | 'invites';

interface ManageStaffSectionProps {
  owner: User;
  partner: PartnerSummary | null;
  branches: PartnerBranch[];
  allStaff: BusinessStaffRow[];
  filteredStaff: BusinessStaffRow[];
  pagedStaff: BusinessStaffRow[];
  canManage: boolean;
  onRefresh: () => void;
  onOpenProfile: () => void;
  searchBar: React.ReactNode;
  pagination: React.ReactNode;
  staffSectionRef: React.RefObject<HTMLDivElement | null>;
}

function getRoleBadgeStyle(roleLabel: string): string {
  const lower = roleLabel.toLowerCase();
  if (lower.includes('owner') || lower.includes('pemilik')) return 'bg-[#DCFCE7] text-[#044B2F]';
  if (lower.includes('admin')) return 'bg-sky-100 text-sky-700';
  if (lower.includes('viewer') || lower.includes('lihat')) return 'bg-violet-100 text-violet-700';
  return 'bg-amber-100 text-amber-800';
}

function getAvatarTint(name: string): string {
  const colors = [
    'bg-emerald-100 text-[#044B2F]',
    'bg-sky-100 text-sky-800',
    'bg-amber-100 text-amber-800',
    'bg-violet-100 text-violet-800',
    'bg-rose-100 text-rose-800',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return colors[hash % colors.length];
}

const ROLE_PRESETS: Array<{ label: string; manageOffers: boolean; verifyVouchers: boolean; desc: string }> = [
  { label: 'Admin', manageOffers: true, verifyVouchers: true, desc: 'Kelola penawaran, cabang & verifikasi QR.' },
  { label: 'Operator', manageOffers: false, verifyVouchers: true, desc: 'Fokus scan/verifikasi voucher di kasir cabang.' },
  { label: 'Kasir Cabang', manageOffers: false, verifyVouchers: true, desc: 'Verifikasi QR & pantau klaim cabang tugas.' },
  { label: 'Viewer', manageOffers: false, verifyVouchers: false, desc: 'Hanya memantau data & laporan cabang.' },
];

export function ManageStaffSection({
  owner,
  partner,
  branches,
  allStaff,
  filteredStaff,
  pagedStaff,
  canManage,
  onRefresh,
  onOpenProfile,
  searchBar,
  pagination,
  staffSectionRef,
}: ManageStaffSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<StaffSubTab>('list');
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingStaff, setEditingStaff] = useState<BusinessStaffRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRoleLabel, setFormRoleLabel] = useState('Operator');
  const [formBranchId, setFormBranchId] = useState('');
  const [formManageOffers, setFormManageOffers] = useState(false);
  const [formVerifyVouchers, setFormVerifyVouchers] = useState(true);

  const partnerImage = partner?.logo_url || partner?.cover_url || '/images/ayam-geprek.jpg';
  const totalMembersCount = allStaff.length + (owner.role === 'partner_owner' || owner.role === 'admin' || owner.role === 'superadmin' ? 1 : 0);

  const openCreateModal = () => {
    setEditingStaff(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRoleLabel('Operator');
    setFormBranchId('');
    setFormManageOffers(false);
    setFormVerifyVouchers(true);
    setModalMode('create');
  };

  const openEditModal = (s: BusinessStaffRow) => {
    setEditingStaff(s);
    setFormName(s.user?.name || '');
    setFormEmail(s.user?.email || '');
    setFormPassword('');
    setFormRoleLabel(s.role_label || 'Operator');
    setFormBranchId(s.branch?.id ? String(s.branch.id) : '');
    setFormManageOffers(s.can_manage_offers);
    setFormVerifyVouchers(s.can_verify_vouchers);
    setModalMode('edit');
  };

  const applyPreset = (label: string) => {
    setFormRoleLabel(label);
    const preset = ROLE_PRESETS.find((r) => r.label === label);
    if (preset) {
      setFormManageOffers(preset.manageOffers);
      setFormVerifyVouchers(preset.verifyVouchers);
    }
  };

  const handleToggleActive = async (s: BusinessStaffRow) => {
    if (!canManage) {
      showToast('Hanya pemilik mitra yang dapat mengatur status staf.', 'info');
      return;
    }
    const current = s.is_active ?? true;
    setTogglingId(s.id);
    try {
      const res = await apiRequest<{ message: string }>(`/business/staff/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !current }),
      });
      showToast(res.message, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status staf', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'create' && partner) {
        const res = await apiRequest<{ message: string }>('/business/staff', {
          method: 'POST',
          body: JSON.stringify({
            partner_id: partner.id,
            branch_id: formBranchId ? Number(formBranchId) : null,
            name: formName.trim(),
            email: formEmail.trim(),
            password: formPassword,
            role_label: formRoleLabel,
            can_manage_offers: formManageOffers,
            can_verify_vouchers: formVerifyVouchers,
          }),
        });
        showToast(res.message, 'success');
      } else if (modalMode === 'edit' && editingStaff) {
        const res = await apiRequest<{ message: string }>(`/business/staff/${editingStaff.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            branch_id: formBranchId ? Number(formBranchId) : null,
            role_label: formRoleLabel,
            can_manage_offers: formManageOffers,
            can_verify_vouchers: formVerifyVouchers,
          }),
        });
        showToast(res.message, 'success');
      }
      setModalMode('closed');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data staf', 'error');
    } finally {
      setSaving(false);
    }
  };

  const permissionMatrix = [
    { feature: 'Kelola Profil & Cabang', owner: true, admin: false, operator: false, viewer: false },
    { feature: 'Buat & Ubah Penawaran', owner: true, admin: true, operator: false, viewer: false },
    { feature: 'Scan & Verifikasi QR', owner: true, admin: true, operator: true, viewer: false },
    { feature: 'Lihat Klaim & Laporan', owner: true, admin: true, operator: true, viewer: true },
    { feature: 'Kelola Staf & Akses', owner: true, admin: false, operator: false, viewer: false },
  ];

  return (
    <div key="biz-tab-staff" className="gratoz-page-enter space-y-3">
      {/* Emerald Wave Hero Banner: Kelola Staf & Hak Akses */}
      <section
        className={`relative overflow-hidden text-white flex items-center justify-between gap-2.5 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5 min-h-[100px]' : 'rounded-3xl px-6 py-5 min-h-[120px]'
        }`}
        style={{
          background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
        }}
      >
        <svg
          viewBox="0 0 420 112"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="staffWave1" x1="140" y1="0" x2="420" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="staffWave2" x1="0" y1="112" x2="260" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 80C80 100 175 62 280 86C344 100 388 54 420 28V112H0V80Z" fill="url(#staffWave1)" />
          <path d="M0 0H120C82 22 50 62 0 104V0Z" fill="url(#staffWave2)" />
        </svg>

        <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
          <div className="relative shrink-0">
            <div
              className={`${
                isMobileView ? 'w-12 h-12' : 'w-14 h-14'
              } rounded-full bg-white/15 ring-2 ring-white/80 flex items-center justify-center shadow-md`}
            >
              <Users className={`${isMobileView ? 'w-6 h-6' : 'w-7 h-7'} text-white`} />
            </div>
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FFD23F] text-[#044B2F] ring-2 ring-[#045A38] flex items-center justify-center shadow-sm">
              <Settings className="w-3 h-3 stroke-[2.5]" />
            </span>
          </div>

          <div className="min-w-0 space-y-0.5">
            <h2
              className={`${
                isMobileView ? 'text-[17px]' : 'text-[22px]'
              } font-extrabold leading-tight tracking-tight text-white`}
            >
              Kelola Staf &amp; Hak Akses
            </h2>
            <p
              className={`${
                isMobileView ? 'text-[10px] max-w-[205px]' : 'text-xs max-w-md'
              } text-emerald-50/95 leading-snug`}
            >
              Tambahkan anggota tim, atur peran dan hak akses, serta kelola status aktifnya.
            </p>
          </div>
        </div>

        {/* Golden ID Badge Sticker SVG */}
        <svg
          width={isMobileView ? '70' : '88'}
          height={isMobileView ? '64' : '80'}
          viewBox="0 0 88 80"
          fill="none"
          className="relative z-10 shrink-0 -rotate-6 drop-shadow-[0_8px_14px_rgba(2,63,39,0.45)]"
          aria-hidden="true"
        >
          <rect x="34" y="4" width="20" height="16" rx="6" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="44" cy="11" r="3" fill="#FFFFFF" />
          <rect x="10" y="16" width="68" height="52" rx="10" fill="#FFFFFF" />
          <rect x="15" y="21" width="58" height="42" rx="7" fill="#F5B700" />
          <rect x="20" y="26" width="48" height="32" rx="5" fill="#FFFDF5" />
          <circle cx="44" cy="36" r="6" fill="#044B2F" />
          <path d="M33 52C34.5 45.8 39 43 44 43C49 43 53.5 45.8 55 52H33Z" fill="#044B2F" />
          {/* Verified Green Check Badge */}
          <circle cx="70" cy="60" r="11" fill="#FFFFFF" />
          <circle cx="70" cy="60" r="8.5" fill="#16A34A" />
          <path d="M66 60L68.8 62.8L74.2 57.4" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </section>

      {/* Partner Summary Card */}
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
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold">
                <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                Mitra Terverifikasi
              </span>
            </div>
            <p className="flex items-center gap-1 text-[10.5px] text-slate-600 pt-0.5 truncate">
              <Utensils className="w-3 h-3 text-[#0B7A4B] shrink-0" />
              <span>{partner.business_type || 'Food & Beverage'}</span>
            </p>
            <p className="flex items-center gap-1 text-[10.5px] text-slate-600 truncate">
              <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
              <span>{branches.length} Cabang</span>
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
        </button>
      )}

      {/* 3-Tab Pill Switcher */}
      <div
        role="tablist"
        aria-label="Tab Kelola Staf"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { key: 'list', label: `Daftar Staf (${totalMembersCount})` },
            { key: 'roles', label: 'Peran & Hak Akses' },
            { key: 'invites', label: 'Undangan Tim' },
          ] as Array<{ key: StaffSubTab; label: string }>
        ).map((t) => {
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.key)}
              className={`gratoz-press flex-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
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

      {/* TAB 1: DAFTAR STAF */}
      {subTab === 'list' && (
        <div ref={staffSectionRef} className="scroll-mt-16 lg:scroll-mt-20 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-[14px] sm:text-base font-extrabold text-slate-900">
              <Users className="w-4 h-4 text-[#044B2F]" />
              <span>Daftar Anggota Tim</span>
            </h3>
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="gratoz-press px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Tambah Staf</span>
              </button>
            )}
          </div>

          {searchBar}

          <div className="space-y-2.5">
            {/* Owner Card (always active) */}
            {(owner.role === 'partner_owner' || owner.role === 'admin' || owner.role === 'superadmin') && (
              <article className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)] p-3 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-emerald-100 text-[#044B2F] font-extrabold text-sm flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-emerald-50">
                  {owner.avatar_url ? (
                    <img src={owner.avatar_url} alt={owner.name} className="w-full h-full object-cover" />
                  ) : (
                    owner.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <p className="font-extrabold text-[12.5px] sm:text-[13px] text-slate-900 truncate">
                      {owner.name}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold shrink-0">
                      Owner
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                    <Mail className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">{owner.email || owner.phone || '-'}</span>
                  </p>
                  <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                    <Store className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span>Semua Cabang</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <div className="flex flex-col items-center gap-0.5">
                    <span
                      aria-label="Owner selalu aktif"
                      className="w-10 h-5.5 rounded-full p-0.5 bg-[#0B9A5B] inline-flex justify-end opacity-90"
                    >
                      <span className="block w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                    </span>
                    <span className="text-[9px] font-extrabold text-[#0B7A4B]">Aktif</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    aria-label="Lihat profil owner"
                    className="p-0.5 text-[#044B2F] hover:bg-emerald-50 rounded-full cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            )}

            {/* Staff Cards */}
            {filteredStaff.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center text-xs text-slate-400">
                Belum ada anggota staf tambahan yang cocok.
              </div>
            ) : (
              pagedStaff.map((s) => {
                const isActive = s.is_active ?? true;
                const staffName = s.user?.name || s.role_label;
                return (
                  <article
                    key={s.id}
                    className={`bg-white rounded-2xl border shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)] p-3 flex items-center gap-3 transition ${
                      isActive ? 'border-slate-200/80' : 'border-slate-200/70 opacity-80'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-full font-extrabold text-sm flex items-center justify-center overflow-hidden shrink-0 ${getAvatarTint(
                        staffName
                      )}`}
                    >
                      {s.user?.avatar_url ? (
                        <img
                          src={s.user.avatar_url}
                          alt={staffName}
                          className={`w-full h-full object-cover ${!isActive ? 'grayscale' : ''}`}
                        />
                      ) : (
                        staffName.charAt(0).toUpperCase()
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => canManage && openEditModal(s)}
                      className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <p className="font-extrabold text-[12.5px] sm:text-[13px] text-slate-900 truncate">
                          {staffName}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${getRoleBadgeStyle(
                            s.role_label
                          )}`}
                        >
                          {s.role_label}
                        </span>
                      </div>
                      <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                        <Mail className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{s.user?.email || '-'}</span>
                      </p>
                      <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                        <Store className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{s.branch?.name || 'Semua Cabang'}</span>
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          aria-label={`Status ${staffName}`}
                          disabled={togglingId === s.id || !canManage}
                          onClick={() => handleToggleActive(s)}
                          className={`w-10 h-5.5 rounded-full p-0.5 transition cursor-pointer disabled:opacity-60 ${
                            isActive ? 'bg-[#0B9A5B]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                              isActive ? 'translate-x-[18px]' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[9px] font-extrabold ${
                            isActive ? 'text-[#0B7A4B]' : 'text-slate-500'
                          }`}
                        >
                          {isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          aria-label={`Ubah akses ${staffName}`}
                          className="p-0.5 text-[#044B2F] hover:bg-emerald-50 rounded-full cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {pagination}
        </div>
      )}

      {/* TAB 2: PERAN & HAK AKSES */}
      {subTab === 'roles' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3 overflow-x-auto">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0B7A4B]" />
            <h3 className="font-extrabold text-sm text-slate-900">Matriks Peran &amp; Hak Akses</h3>
          </div>
          <table className="w-full text-[11px] min-w-[340px]">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 font-bold">
                <th className="text-left py-2 pr-2">Akses</th>
                <th className="text-center py-2 px-1">Owner</th>
                <th className="text-center py-2 px-1">Admin</th>
                <th className="text-center py-2 px-1">Operator</th>
                <th className="text-center py-2 px-1">Viewer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissionMatrix.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2.5 pr-2 font-semibold text-slate-800">{row.feature}</td>
                  {[row.owner, row.admin, row.operator, row.viewer].map((ok, idx) => (
                    <td key={idx} className="text-center py-2.5 px-1">
                      {ok ? (
                        <span className="inline-flex w-5 h-5 rounded-full bg-[#DCFCE7] text-[#044B2F] items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="text-slate-300 font-bold">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: UNDANGAN TIM */}
      {subTab === 'invites' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
            <UserPlus className="w-6 h-6" />
          </div>
          <p className="font-extrabold text-sm text-slate-900">Pembuatan Akun Tim Langsung</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            Saat ini undangan email otomatis belum aktif. Anda dapat menambahkan anggota tim langsung dengan email dan kata sandi sementara agar bisa langsung masuk ke portal kasir.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="gratoz-press px-5 py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Staf Sekarang
            </button>
          )}
        </div>
      )}

      {/* Cream Notes Card */}
      <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-3 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
        <div className="text-[10.5px] sm:text-xs text-slate-800 space-y-1">
          <p className="font-extrabold text-slate-900">Catatan:</p>
          <ul className="list-disc pl-4 space-y-0.5 leading-snug text-slate-700">
            <li>Atur peran sesuai tugas: Owner, Admin, Operator, atau Viewer.</li>
            <li>Batasi akses staf sesuai kebutuhan (penawaran, scan voucher, laporan, dll).</li>
            <li>Staf hanya dapat mengakses data cabang yang ditugaskan.</li>
          </ul>
        </div>
      </div>

      {/* Add / Edit Staff Modal / Bottom Sheet */}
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
              aria-label="Tutup form staf"
              onClick={() => setModalMode('closed')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[86%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">
                  {modalMode === 'create' ? 'Tambah Anggota Tim' : `Atur Akses ${formName}`}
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
                {modalMode === 'create' && (
                  <>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="Contoh: Deni Pratama"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Email Login</label>
                      <input
                        type="email"
                        required
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                        placeholder="staf@geraianda.id"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Kata Sandi Awal</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={formPassword}
                        onChange={(e) => setFormPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Peran</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ROLE_PRESETS.map((r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => applyPreset(r.label)}
                        className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                          formRoleLabel === r.label
                            ? 'bg-[#E6F5EE] border-[#0B7A4B] text-[#044B2F]'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <p className="font-extrabold text-[11px]">{r.label}</p>
                        <p className="text-[9.5px] text-slate-500 leading-tight mt-0.5">{r.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cabang Penugasan</label>
                  <select
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                  >
                    <option value="">Semua Cabang</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name} ({b.branch_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <p className="font-bold text-slate-700 text-[11px]">Hak Akses Khusus</p>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>Kelola Penawaran &amp; Kuota</span>
                    <input
                      type="checkbox"
                      checked={formManageOffers}
                      onChange={(e) => setFormManageOffers(e.target.checked)}
                      className="accent-[#0B7A4B] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>Scan &amp; Verifikasi QR Voucher</span>
                    <input
                      type="checkbox"
                      checked={formVerifyVouchers}
                      onChange={(e) => setFormVerifyVouchers(e.target.checked)}
                      className="accent-[#0B7A4B] w-4 h-4"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer shadow-sm"
                >
                  {saving ? 'Menyimpan...' : modalMode === 'create' ? 'Tambah Staf' : 'Simpan Perubahan'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
