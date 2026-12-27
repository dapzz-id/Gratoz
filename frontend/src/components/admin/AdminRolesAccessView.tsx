import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  Crown,
  Download,
  FileClock,
  Headphones,
  KeyRound,
  Layers,
  Megaphone,
  Minus,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  AdminHeroRibbonBg,
  AdminShieldKeySvg,
  AdminUsersGearOutlineSvg,
} from './AdminHeroArtwork';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';
import { AdminPagination, paginateItems } from './AdminPagination';
import { downloadCsv } from '../marketing/MarketingTypes';

export interface AdminRoleMatrixItem {
  role: string;
  label: string;
  scope: string;
  users_count?: number;
  capabilities: string[];
}

export interface AdminInternalUserItem {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'admin' | 'marketing' | 'management' | string;
  city: string;
  avatar_url?: string | null;
  account_status?: string;
  is_verified?: boolean;
  created_at?: string;
}

export interface AdminRolesSummary {
  internal_users_count: number;
  roles_count: number;
  permissions_count: number;
  pending_activation_count: number;
  disabled_count: number;
}

type SubTabKey = 'roles' | 'users' | 'matrix';

const ROLE_META: Record<
  string,
  { Icon: typeof Crown; iconCls: string; pillBg: string; pillText: string; short: string }
> = {
  admin: {
    Icon: Crown,
    iconCls: 'text-amber-500',
    pillBg: 'bg-[#FFF9EB] border-[#FCE9BA]',
    pillText: 'text-amber-800',
    short: 'Admin',
  },
  management: {
    Icon: Settings,
    iconCls: 'text-[#0B9E4E]',
    pillBg: 'bg-[#EEFBF3] border-[#D4F3E0]',
    pillText: 'text-[#044B2F]',
    short: 'Management',
  },
  marketing: {
    Icon: Megaphone,
    iconCls: 'text-[#0284C7]',
    pillBg: 'bg-[#EEF6FF] border-[#D7E9FF]',
    pillText: 'text-sky-800',
    short: 'Marketing',
  },
  partner_owner: {
    Icon: Store,
    iconCls: 'text-violet-600',
    pillBg: 'bg-[#F5F3FF] border-[#DDD6FE]',
    pillText: 'text-violet-800',
    short: 'Mitra',
  },
  partner_staff: {
    Icon: Headphones,
    iconCls: 'text-teal-600',
    pillBg: 'bg-[#ECFEFF] border-[#CFFAFE]',
    pillText: 'text-teal-800',
    short: 'Staff',
  },
  member: {
    Icon: BarChart3,
    iconCls: 'text-slate-600',
    pillBg: 'bg-slate-100 border-slate-200',
    pillText: 'text-slate-700',
    short: 'Member',
  },
};

const MATRIX_ROWS: { label: string; allowed: Record<string, boolean> }[] = [
  {
    label: 'Manajemen Member',
    allowed: { admin: true, management: false, marketing: false, partner_owner: false, partner_staff: false, member: false },
  },
  {
    label: 'Registrasi & Verifikasi Mitra',
    allowed: { admin: true, management: false, marketing: true, partner_owner: false, partner_staff: false, member: false },
  },
  {
    label: 'Review & Publikasi Penawaran',
    allowed: { admin: true, management: false, marketing: false, partner_owner: true, partner_staff: false, member: false },
  },
  {
    label: 'Monitoring Voucher & Transaksi',
    allowed: { admin: true, management: true, marketing: true, partner_owner: true, partner_staff: true, member: false },
  },
  {
    label: 'Keluhan & Pengaduan',
    allowed: { admin: true, management: false, marketing: false, partner_owner: false, partner_staff: false, member: true },
  },
  {
    label: 'Laporan & Analitik',
    allowed: { admin: true, management: true, marketing: true, partner_owner: true, partner_staff: false, member: false },
  },
  {
    label: 'Pengaturan Sistem',
    allowed: { admin: true, management: false, marketing: false, partner_owner: false, partner_staff: false, member: false },
  },
  {
    label: 'Audit Log / Riwayat',
    allowed: { admin: true, management: true, marketing: false, partner_owner: false, partner_staff: false, member: false },
  },
];

const MATRIX_COLS = ['admin', 'management', 'marketing', 'partner_owner', 'partner_staff', 'member'];

export function AdminRolesAccessView({
  rolesMatrix,
  internalUsers,
  summary,
  onReload,
  onOpenAuditLog,
}: {
  rolesMatrix: AdminRoleMatrixItem[];
  internalUsers: AdminInternalUserItem[];
  summary: AdminRolesSummary | null;
  onReload: () => void;
  onOpenAuditLog: () => void;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const usersTopRef = useRef<HTMLDivElement>(null);

  const [subTab, setSubTab] = useState<SubTabKey>('roles');
  const [userSearch, setUserSearch] = useState('');
  const [usersPage, setUsersPage] = useState(1);

  const [selectedRole, setSelectedRole] = useState<AdminRoleMatrixItem | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminInternalUserItem | null>(null);
  const [roleInfoOpen, setRoleInfoOpen] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'marketing' as 'admin' | 'marketing' | 'management',
    city: 'Bekasi',
    password: '',
  });

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return internalUsers;
    return internalUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [internalUsers, userSearch]);

  const userPageSize = 5;
  const userPaged = paginateItems(filteredUsers, usersPage, userPageSize);

  const totalPermissions =
    summary?.permissions_count ?? rolesMatrix.reduce((s, r) => s + r.capabilities.length, 0);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/internal-users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast(res.message, 'success');
      setAddOpen(false);
      setForm({
        name: '',
        email: '',
        phone: '',
        role: 'marketing',
        city: 'Bekasi',
        password: '',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan pengguna internal', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'role-hak-akses-gratoz.csv',
      ['Jenis', 'Nama / Peran', 'Email / Cakupan', 'Status / Jumlah'],
      [
        ...rolesMatrix.map((r) => ['Role', r.label, r.scope, `${r.users_count ?? 0} pengguna`]),
        ...internalUsers.map((u) => ['Pengguna Internal', u.name, u.email || '-', `${u.role} (${u.account_status || 'active'})`]),
      ]
    );
    showToast('Laporan role & pengguna internal berhasil diunduh (CSV).', 'success');
  };

  const renderUserCard = (u: AdminInternalUserItem) => {
    const meta = ROLE_META[u.role] || ROLE_META.member;
    const RIcon = meta.Icon;
    const isActive = (u.account_status || 'active') === 'active';
    const isRestricted = u.account_status === 'restricted';

    return (
      <button
        key={u.id}
        type="button"
        onClick={() => setSelectedUser(u)}
        className={`w-full text-left flex items-center gap-2 hover:bg-emerald-50/40 rounded-xl cursor-pointer transition ${
          isMobileView ? 'py-2 px-1' : 'py-2.5 px-2'
        }`}
      >
        <div
          className={`${
            isMobileView ? 'w-8 h-8' : 'w-10 h-10'
          } rounded-full overflow-hidden border border-slate-200 bg-[#0B7A4B] text-white font-extrabold text-xs flex items-center justify-center shrink-0`}
        >
          {u.avatar_url ? (
            <img src={u.avatar_url} alt={u.name} className="w-full h-full object-cover" />
          ) : (
            u.name.charAt(0).toUpperCase()
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center gap-1 flex-wrap">
            <p className={`${isMobileView ? 'text-[9px]' : 'text-xs'} font-extrabold text-slate-900 truncate`}>
              {u.name}
            </p>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full border font-extrabold whitespace-nowrap shrink-0 ${meta.pillBg} ${meta.pillText} ${
                isMobileView ? 'px-1 py-0 text-[6.5px]' : 'px-2 py-0.5 text-[9.5px]'
              }`}
            >
              <RIcon className={isMobileView ? 'w-2 h-2' : 'w-2.5 h-2.5'} />
              {meta.short}
            </span>
          </div>
          <p className={`${isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'} text-slate-500 truncate`}>
            {u.email || u.phone || '-'}
          </p>
          <p
            className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} font-bold inline-flex items-center gap-1 ${
              isActive ? 'text-[#0B7A4B]' : isRestricted ? 'text-amber-700' : 'text-rose-600'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isActive ? 'bg-[#16A34A]' : isRestricted ? 'bg-amber-500' : 'bg-rose-500'
              }`}
            />
            {isActive ? 'Aktif' : isRestricted ? 'Terbatas' : 'Nonaktif'}
          </p>
        </div>

        <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
      </button>
    );
  };

  const renderMatrixCard = () => (
    <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden min-w-0">
      <div className={`${isMobileView ? 'px-2.5 py-2' : 'px-3.5 py-2.5'} border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-1.5`}>
        <ShieldCheck className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
        <h3 className={`${isMobileView ? 'text-[9.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
          Matriks Hak Akses
        </h3>
      </div>

      <div className={isMobileView ? 'p-1.5 overflow-x-auto no-scrollbar' : 'p-3 overflow-x-auto'}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100">
              <th className={`${isMobileView ? 'text-[7px] py-1 pr-1' : 'text-[10.5px] py-2 pr-2'} font-bold text-slate-500`}>
                Modul / Fitur
              </th>
              {MATRIX_COLS.map((roleKey) => {
                const meta = ROLE_META[roleKey] || ROLE_META.member;
                const Icon = meta.Icon;
                return (
                  <th key={roleKey} title={meta.short} className="text-center py-1 px-0.5">
                    <span className="inline-flex items-center justify-center">
                      <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} ${meta.iconCls}`} />
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {MATRIX_ROWS.map((row) => (
              <tr key={row.label}>
                <td className={`${isMobileView ? 'text-[7px] py-1 pr-1 leading-tight' : 'text-[11px] py-2 pr-2'} font-semibold text-slate-700`}>
                  {row.label}
                </td>
                {MATRIX_COLS.map((roleKey) => {
                  const ok = row.allowed[roleKey];
                  return (
                    <td key={roleKey} className="text-center py-1 px-0.5">
                      {ok ? (
                        <span
                          className={`${
                            isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5'
                          } rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center`}
                        >
                          <Check className={isMobileView ? 'w-2 h-2 stroke-[3.5]' : 'w-3 h-3 stroke-[3]'} />
                        </span>
                      ) : (
                        <span className="text-slate-300 inline-flex items-center justify-center">
                          <Minus className={isMobileView ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`border-t border-slate-100 bg-slate-50/70 flex items-center justify-center gap-3 ${isMobileView ? 'py-1.5 text-[7px]' : 'py-2 text-[10.5px]'} font-semibold text-slate-600`}>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center">
            <Check className="w-2 h-2 stroke-[3.5]" />
          </span>
          Akses Diizinkan
        </span>
        <span className="inline-flex items-center gap-1">
          <Minus className="w-3 h-3 text-slate-400" />
          Tidak Ada Akses
        </span>
      </div>
    </section>
  );

  const renderDesktopUserRow = (u: AdminInternalUserItem) => {
    const meta = ROLE_META[u.role] || ROLE_META.member;
    const RIcon = meta.Icon;
    const isActive = (u.account_status || 'active') === 'active';
    const isRestricted = u.account_status === 'restricted';

    return (
      <button
        key={u.id}
        type="button"
        onClick={() => setSelectedUser(u)}
        className="w-full text-left flex items-center gap-2.5 py-2.5 px-2 hover:bg-emerald-50/45 rounded-xl cursor-pointer transition"
      >
        <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 bg-[#0B7A4B] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
          {u.avatar_url ? (
            <img src={u.avatar_url} alt={u.name} className="w-full h-full object-cover" />
          ) : (
            u.name.charAt(0).toUpperCase()
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[12.5px] font-black text-slate-950 truncate">{u.name}</p>
            <span
              className={`inline-flex items-center gap-1 rounded-full border font-extrabold whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] ${meta.pillBg} ${meta.pillText}`}
            >
              <RIcon className="w-3 h-3" />
              {meta.short}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] text-slate-500 truncate">{u.email || u.phone || '-'}</p>
            <span
              className={`text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 ${
                isActive ? 'text-[#0B7A4B]' : isRestricted ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isActive ? 'bg-[#16A34A]' : isRestricted ? 'bg-amber-500' : 'bg-slate-400'
                }`}
              />
              {isActive ? 'Aktif' : isRestricted ? 'Terbatas' : 'Nonaktif'}
            </span>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
      </button>
    );
  };

  return (
    <div
      className={
        isMobileView
          ? 'rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'
          : 'space-y-3.5'
      }
    >
      {!isMobileView ? (
        <>
          {/* Desktop Full-Rounded Emerald Ribbon Hero */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[108px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />
            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminUsersGearOutlineSvg className="w-[62px] h-[62px] shrink-0" />
              <span className="h-[56px] w-px bg-white/38 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[28px] xl:text-[30px] font-black leading-[1.08] tracking-tight">
                  Manajemen Role, Hak Akses &amp; Pengguna Internal
                </h2>
                <p className="text-[14px] text-emerald-50/95 font-medium leading-snug">
                  Atur peran (role), hak akses, dan pengguna internal GRATOZ sesuai tugas, tanggung jawab, dan tingkat kewenangan.
                </p>
              </div>
            </div>
            <AdminShieldKeySvg className="relative z-10 w-[76px] h-[84px] shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* Desktop Row 1: 5 Horizontal Pastel KPI Cards */}
          <div className="grid grid-cols-5 gap-3">
            <div className="rounded-[18px] bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
              <Users className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {summary?.internal_users_count ?? internalUsers.length}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Pengguna Internal
                </p>
              </div>
            </div>

            <div className="rounded-[18px] bg-[#EEF6FF] border border-[#D7E9FF] px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
              <Layers className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {summary?.roles_count ?? rolesMatrix.length}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Role / Peran
                </p>
              </div>
            </div>

            <div className="rounded-[18px] bg-[#FFF9EB] border border-[#FCE9BA] px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
              <KeyRound className="w-10 h-10 text-amber-500 shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {totalPermissions}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Hak Akses (Permission)
                </p>
              </div>
            </div>

            <div className="rounded-[18px] bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
              <UserPlus className="w-10 h-10 text-[#0B9E4E] shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {summary?.pending_activation_count ?? 0}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Akun Menunggu Aktivasi
                </p>
              </div>
            </div>

            <div className="rounded-[18px] bg-[#FFF1F3] border border-[#FCD9DF] px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
              <Ban className="w-10 h-10 text-rose-600 shrink-0 stroke-[1.9]" />
              <div className="min-w-0">
                <p className="text-[26px] font-black text-slate-950 leading-none tabular-nums">
                  {summary?.disabled_count ?? 0}
                </p>
                <p className="text-[12px] font-semibold text-slate-800 mt-1 leading-tight">
                  Akun Dinonaktifkan
                </p>
              </div>
            </div>
          </div>

          {/* Desktop Row 2: 3 Sub-Tab Pills */}
          <div className="grid grid-cols-3 max-w-3xl gap-3">
            {(
              [
                { id: 'roles', label: 'Kelola Role', icon: Layers },
                { id: 'users', label: 'Kelola Pengguna', icon: Users },
                { id: 'matrix', label: 'Pengaturan Akses', icon: ShieldCheck },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`gratoz-press rounded-full py-2.5 px-4 text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-2xs whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-xs'
                      : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop Row 3: 3-Column Bento Grid on Kelola Role */}
          {subTab === 'roles' && (
            <div className="grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.94fr)_minmax(0,1.06fr)] gap-3.5 items-stretch">
              {/* Left: Daftar Role (Peran) */}
              <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h3 className="text-[15.5px] font-black text-slate-950 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#0B7A4B]" />
                    Daftar Role (Peran)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRoleInfoOpen(true)}
                    className="gratoz-press rounded-full bg-white hover:bg-emerald-50 border border-[#0B6B43]/70 text-[#044B2F] px-3 py-1 text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    Tambah Role
                  </button>
                </div>

                <div className="divide-y divide-slate-100 flex-1">
                  {rolesMatrix.map((row) => {
                    const meta = ROLE_META[row.role] || ROLE_META.member;
                    const Icon = meta.Icon;
                    return (
                      <button
                        key={row.role}
                        type="button"
                        onClick={() => setSelectedRole(row)}
                        className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-emerald-50/40 cursor-pointer transition"
                      >
                        <span className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                          <Icon className={`w-5 h-5 ${meta.iconCls}`} />
                        </span>
                        <div className="flex-1 min-w-0 grid grid-cols-[124px_1fr] items-center gap-2">
                          <span className="text-[13px] font-black text-slate-950 leading-tight">
                            {row.label}
                          </span>
                          <span className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                            {row.scope}
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EEFBF3] border border-[#D4F3E0] text-[#0B7A4B] text-[11px] font-extrabold whitespace-nowrap shrink-0">
                          {row.users_count ?? 0} pengguna
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Middle: Daftar Pengguna Internal */}
              <section
                ref={usersTopRef}
                className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden flex flex-col scroll-mt-20"
              >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#0B7A4B]" />
                  <h3 className="text-[15.5px] font-black text-slate-950 truncate">
                    Daftar Pengguna Internal
                  </h3>
                </div>
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => { setUserSearch(e.target.value); setUsersPage(1); }}
                      placeholder="Cari nama, email, atau role..."
                      className="w-full pl-9 pr-3 py-2 rounded-full bg-slate-50 border border-slate-200 focus:bg-white text-xs focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div className="divide-y divide-slate-100 flex-1">
                    {userPaged.slice.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">
                        Tidak ada pengguna ditemukan.
                      </p>
                    ) : (
                      userPaged.slice.map(renderDesktopUserRow)
                    )}
                  </div>
                  <AdminPagination
                    page={usersPage}
                    totalItems={userPaged.totalItems}
                    pageSize={userPageSize}
                    itemLabel="pengguna"
                    compact
                    scrollTargetRef={usersTopRef}
                    onPageChange={setUsersPage}
                  />
                </div>
              </section>

              {/* Right: Matriks Hak Akses */}
              <div className="flex flex-col [&>section]:flex-1 [&>section]:rounded-[20px]">
                {renderMatrixCard()}
              </div>
            </div>
          )}

          {subTab === 'users' && (
            <section
              ref={usersTopRef}
              className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden scroll-mt-20"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-black text-slate-950 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#0B7A4B]" />
                  Daftar Pengguna Internal ({filteredUsers.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="px-3.5 py-1.5 rounded-full bg-[#0B6B43] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Tambah Pengguna
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div className="relative max-w-md">
                  <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => { setUserSearch(e.target.value); setUsersPage(1); }}
                    placeholder="Cari nama, email, atau role..."
                    className="w-full pl-10 pr-4 py-2 rounded-full bg-slate-50 border border-slate-200 focus:bg-white text-xs focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="divide-y divide-slate-100">
                  {userPaged.slice.map(renderDesktopUserRow)}
                </div>
                <AdminPagination
                  page={usersPage}
                  totalItems={userPaged.totalItems}
                  pageSize={userPageSize}
                  itemLabel="pengguna"
                  scrollTargetRef={usersTopRef}
                  onPageChange={setUsersPage}
                />
              </div>
            </section>
          )}

          {subTab === 'matrix' && (
            <div className="[&>section]:rounded-[20px]">{renderMatrixCard()}</div>
          )}

          {/* Desktop Row 4: 4 Equal Action Pill Buttons */}
          <div className="grid grid-cols-4 gap-3.5 pt-1">
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <UserPlus className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Tambah Pengguna</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('matrix')}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <KeyRound className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Atur Hak Akses</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuditLog}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <FileClock className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              <span>Audit Log Aktivitas</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="gratoz-press w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[14.5px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 cursor-pointer transition"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>Unduh Laporan</span>
            </button>
          </div>
        </>
      ) : (
      <>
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
            <AdminUsersGearOutlineSvg
              className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <h2
                className={`${
                  isMobileView ? 'text-[13.5px]' : 'text-xl'
                } font-extrabold leading-tight tracking-tight`}
              >
                Manajemen Role, Hak Akses &amp; Pengguna Internal
              </h2>
              <p
                className={`${
                  isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'
                } text-emerald-50/92 max-w-lg`}
              >
                Atur peran (role), hak akses, dan pengguna internal GRATOZ sesuai tugas, tanggung jawab, dan tingkat kewenangan.
              </p>
            </div>
          </div>
          <AdminShieldKeySvg
            className={
              isMobileView ? 'w-[48px] h-[52px] shrink-0' : 'w-[64px] h-[70px] shrink-0'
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
        {/* 5 Pastel KPI Tiles in One Row */}
        <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-3'}`}>
          <div className={`rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'}`}>
            <Users className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-[#0B9E4E]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {summary?.internal_users_count ?? internalUsers.length}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Pengguna Internal
            </p>
          </div>

          <div className={`rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'}`}>
            <Layers className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-[#0B9E4E]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {summary?.roles_count ?? rolesMatrix.length}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Role / Peran
            </p>
          </div>

          <div className={`rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'}`}>
            <KeyRound className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {totalPermissions}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Hak Akses
            </p>
          </div>

          <div className={`rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'}`}>
            <UserPlus className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-[#0B9E4E]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {summary?.pending_activation_count ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Menunggu Aktivasi
            </p>
          </div>

          <div className={`rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] text-center flex flex-col items-center ${isMobileView ? 'px-0.5 py-2' : 'px-3 py-3'}`}>
            <Ban className={`${isMobileView ? 'w-4.5 h-4.5 mb-1' : 'w-6 h-6 mb-1.5'} text-rose-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-2xl'} font-extrabold text-slate-900 leading-none`}>
              {summary?.disabled_count ?? 0}
            </p>
            <p className={`${isMobileView ? 'text-[7px]' : 'text-[10.5px]'} font-semibold text-slate-700 mt-1 leading-[1.15]`}>
              Dinonaktifkan
            </p>
          </div>
        </div>

        {/* 3-Pill Sub-Tab Bar */}
        <div className={`grid grid-cols-3 ${isMobileView ? 'gap-1.5' : 'gap-2'}`}>
          {(
            [
              { id: 'roles', label: 'Kelola Role', icon: Layers },
              { id: 'users', label: 'Kelola Pengguna', icon: Users },
              { id: 'matrix', label: 'Pengaturan Akses', icon: ShieldCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`gratoz-press rounded-full inline-flex items-center justify-center gap-1 cursor-pointer transition font-extrabold whitespace-nowrap ${
                  isMobileView ? 'py-2 px-1.5 text-[8.5px]' : 'py-2.5 px-3 text-xs'
                } ${
                  active
                    ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                <Icon className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Daftar Role (Peran) */}
        {(subTab === 'roles') && (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className={`${isMobileView ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900 flex items-center gap-1.5`}>
                <Layers className="w-4 h-4 text-[#0B7A4B]" />
                Daftar Role (Peran)
              </h3>
              <button
                type="button"
                onClick={() => setRoleInfoOpen(true)}
                className={`gratoz-press rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/60 text-[#044B2F] font-extrabold inline-flex items-center gap-1 cursor-pointer transition ${
                  isMobileView ? 'px-2.5 py-1 text-[9.5px]' : 'px-3 py-1.5 text-xs'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-[#0B7A4B]" />
                Tambah Role
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs divide-y divide-slate-100 overflow-hidden">
              {rolesMatrix.map((row) => {
                const meta = ROLE_META[row.role] || ROLE_META.member;
                const Icon = meta.Icon;
                return (
                  <button
                    key={row.role}
                    type="button"
                    onClick={() => setSelectedRole(row)}
                    className={`w-full text-left flex items-center gap-2.5 hover:bg-emerald-50/35 cursor-pointer transition ${
                      isMobileView ? 'px-2.5 py-2.5' : 'px-4 py-3'
                    }`}
                  >
                    <span className={`${isMobileView ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0`}>
                      <Icon className={`${isMobileView ? 'w-4 h-4' : 'w-4.5 h-4.5'} ${meta.iconCls}`} />
                    </span>

                    <div className={`flex-1 min-w-0 grid items-center gap-2 ${isMobileView ? 'grid-cols-[88px_1fr]' : 'grid-cols-[190px_1fr]'}`}>
                      <span className={`${isMobileView ? 'text-[10px]' : 'text-xs'} font-extrabold text-slate-900 leading-tight`}>
                        {row.label}
                      </span>
                      <span className={`${isMobileView ? 'text-[8.5px]' : 'text-xs'} text-slate-600 leading-snug line-clamp-2`}>
                        {row.scope} — {row.capabilities.join(', ')}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full bg-[#EEFBF3] border border-[#D4F3E0] text-[#0B7A4B] font-extrabold whitespace-nowrap shrink-0 ${
                        isMobileView ? 'text-[8px]' : 'text-[10.5px]'
                      }`}
                    >
                      {row.users_count ?? 0} pengguna
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Split Bottom Grid (Kelola Role shows 2 columns side-by-side matching reference image!) */}
        {subTab === 'roles' && (
          <div className={`grid grid-cols-2 items-start ${isMobileView ? 'gap-2' : 'gap-3'}`}>
            <section ref={usersTopRef} className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden min-w-0 scroll-mt-14">
              <div className={`${isMobileView ? 'px-2.5 py-2' : 'px-3.5 py-2.5'} border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-1.5`}>
                <Users className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
                <h3 className={`${isMobileView ? 'text-[9.5px]' : 'text-sm'} font-extrabold text-slate-900 truncate`}>
                  Daftar Pengguna Internal
                </h3>
              </div>
              <div className={isMobileView ? 'p-2 space-y-1.5' : 'p-3 space-y-2'}>
                <div className="relative">
                  <Search className={`${isMobileView ? 'w-3 h-3 left-2.5' : 'w-3.5 h-3.5 left-3'} text-[#0B7A4B] absolute top-1/2 -translate-y-1/2 pointer-events-none`} />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => { setUserSearch(e.target.value); setUsersPage(1); }}
                    placeholder="Cari nama, email..."
                    className={`w-full rounded-full bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#0B7A4B] ${
                      isMobileView ? 'pl-7 pr-2 py-1 text-[8.5px]' : 'pl-8 pr-3 py-1.5 text-xs'
                    }`}
                  />
                </div>
                <div className="divide-y divide-slate-100">
                  {userPaged.slice.length === 0 ? (
                    <p className="text-[10px] text-slate-500 text-center py-4">Tidak ada pengguna ditemukan.</p>
                  ) : (
                    userPaged.slice.map(renderUserCard)
                  )}
                </div>
                <AdminPagination
                  page={usersPage}
                  totalItems={userPaged.totalItems}
                  pageSize={userPageSize}
                  itemLabel="pengguna"
                  compact={isMobileView}
                  scrollTargetRef={usersTopRef}
                  onPageChange={setUsersPage}
                />
              </div>
            </section>

            {renderMatrixCard()}
          </div>
        )}

        {/* Expanded Kelola Pengguna Tab */}
        {subTab === 'users' && (
          <section ref={usersTopRef} className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden scroll-mt-14">
            <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0B7A4B]" />
                Daftar Pengguna Internal ({filteredUsers.length})
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="px-3 py-1 rounded-full bg-[#0B7A4B] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Tambah
              </button>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => { setUserSearch(e.target.value); setUsersPage(1); }}
                  placeholder="Cari nama, email, atau role..."
                  className="w-full pl-9 pr-3 py-2 rounded-full bg-slate-50 border border-slate-200 focus:bg-white text-xs focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div className="divide-y divide-slate-100">
                {userPaged.slice.map(renderUserCard)}
              </div>
              <AdminPagination
                page={usersPage}
                totalItems={userPaged.totalItems}
                pageSize={userPageSize}
                itemLabel="pengguna"
                compact={isMobileView}
                scrollTargetRef={usersTopRef}
                onPageChange={setUsersPage}
              />
            </div>
          </section>
        )}

        {/* Expanded Pengaturan Akses Matrix Tab */}
        {subTab === 'matrix' && renderMatrixCard()}

        {/* Bottom 4 Action Pill Buttons */}
        <div className={`grid grid-cols-4 pt-1 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <UserPlus className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Tambah Pengguna</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('matrix')}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <KeyRound className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Atur Hak Akses</span>
          </button>

          <button
            type="button"
            onClick={onOpenAuditLog}
            className={`gratoz-press w-full rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center cursor-pointer transition ${
              isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <FileClock className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} text-[#0B7A4B] shrink-0`} />
            <span className="truncate">Audit Log</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            className={`gratoz-press w-full rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white font-extrabold inline-flex items-center justify-center shadow-md shadow-emerald-900/20 cursor-pointer transition ${
              isMobileView ? 'py-2 px-1 gap-0.5 text-[7.5px]' : 'py-2.5 px-3 gap-1.5 text-xs'
            }`}
          >
            <Download className={`${isMobileView ? 'w-3 h-3' : 'w-4 h-4'} shrink-0`} />
            <span className="truncate">Unduh Laporan</span>
          </button>
        </div>
      </div>
      </>
      )}

      {/* Role Detail Modal */}
      {selectedRole &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedRole(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">{selectedRole.label}</h4>
                <button type="button" onClick={() => setSelectedRole(null)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">{selectedRole.role}</span>
                  <span className="font-extrabold text-[#0B7A4B]">{selectedRole.users_count ?? 0} pengguna</span>
                </div>
                <p className="text-slate-600 font-semibold">Cakupan: {selectedRole.scope}</p>
                <ul className="space-y-1.5 text-slate-700">
                  {selectedRole.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* User Detail Modal */}
      {selectedUser &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedUser(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Detail Pengguna Internal</h4>
                <button type="button" onClick={() => setSelectedUser(null)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <p className="text-base font-extrabold text-slate-900">{selectedUser.name}</p>
                <dl className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between"><dt className="text-slate-500">Email</dt><dd className="font-bold text-slate-900">{selectedUser.email || '-'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">No. HP</dt><dd className="font-semibold text-slate-800">{selectedUser.phone || '-'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Peran</dt><dd className="font-extrabold uppercase text-[#0B7A4B]">{selectedUser.role}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Kota</dt><dd className="font-semibold text-slate-800">{selectedUser.city}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd className="font-bold uppercase text-slate-900">{selectedUser.account_status || 'active'}</dd></div>
                </dl>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Role Policy Info Modal */}
      {roleInfoOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setRoleInfoOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div onClick={(e) => e.stopPropagation()} className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Kebijakan Role Sistem</h4>
                <button type="button" onClick={() => setRoleInfoOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 text-xs text-slate-700 space-y-2.5 leading-relaxed">
                <p>Ke-6 role aktif (<strong>admin</strong>, <strong>management</strong>, <strong>marketing</strong>, <strong>partner_owner</strong>, <strong>partner_staff</strong>, <strong>member</strong>) dijaga langsung oleh kebijakan otorisasi backend Laravel.</p>
                <p>Untuk menambah anggota tim baru pada peran internal yang tersedia, gunakan tombol <strong>Tambah Pengguna</strong>.</p>
                <button type="button" onClick={() => setRoleInfoOpen(false)} className="w-full py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer">
                  Mengerti
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Tambah Pengguna Internal Modal */}
      {addOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setAddOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">Tambah Pengguna Internal</h4>
                <button type="button" onClick={() => setAddOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAddUser} className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                  <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Nama staf internal" className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email</label>
                    <input required type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} placeholder="nama@gratoz.id" className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">No. HP (Opsional)</label>
                    <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} placeholder="0812..." className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Role / Peran</label>
                    <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as 'admin' | 'marketing' | 'management' }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]">
                      <option value="admin">Admin Operasional</option>
                      <option value="marketing">Marketing &amp; Partnership</option>
                      <option value="management">Executive Management</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kata Sandi (min. 6 karakter)</label>
                  <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} placeholder="Buat kata sandi" className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                </div>
                <button type="submit" disabled={saving} className="gratoz-press w-full py-2.5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] text-white font-extrabold cursor-pointer disabled:opacity-50">
                  {saving ? 'Menyimpan...' : 'Simpan Pengguna Internal'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
