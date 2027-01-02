import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import type { AdminManagedUser, AdminUsersResponse, UserRole } from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; superOnly?: boolean }> = [
  { value: 'member', label: 'Member' },
  { value: 'partner_owner', label: 'Pemilik Mitra' },
  { value: 'partner_staff', label: 'Petugas / Kasir' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'management', label: 'Management' },
  { value: 'admin', label: 'Admin', superOnly: true },
  { value: 'superadmin', label: 'Super Admin', superOnly: true },
];

const ROLE_BADGE: Record<string, string> = {
  superadmin: 'bg-purple-100 text-purple-800 border-purple-200',
  admin: 'bg-emerald-100 text-[#044B2F] border-emerald-200',
  management: 'bg-blue-100 text-blue-800 border-blue-200',
  marketing: 'bg-amber-100 text-amber-800 border-amber-200',
  partner_owner: 'bg-teal-100 text-teal-800 border-teal-200',
  partner_staff: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  member: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: 'Aktif', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  restricted: { label: 'Terbatas', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  suspended: { label: 'Ditangguhkan', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  banned: { label: 'Banned Permanen', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  deleted: { label: 'Dihapus', cls: 'bg-slate-200 text-slate-600 border-slate-300' },
};

const SUSPEND_PRESETS = [
  { label: '1 Jam', hours: 1 },
  { label: '24 Jam', hours: 24 },
  { label: '3 Hari', hours: 72 },
  { label: '7 Hari', hours: 168 },
  { label: '30 Hari', hours: 720 },
  { label: 'Tanpa Batas', hours: 0 },
];

export function AdminUserManagementView() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const [data, setData] = useState<AdminUsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);

  // Add / Edit Modal
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AdminManagedUser | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formCity, setFormCity] = useState('Jakarta');
  const [formRole, setFormRole] = useState<UserRole>('member');
  const [formPassword, setFormPassword] = useState('');
  const [formVerified, setFormVerified] = useState(true);
  const [formRiskNote, setFormRiskNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Moderation Modal (Timed Suspend / Permanent Ban)
  const [modTarget, setModTarget] = useState<AdminManagedUser | null>(null);
  const [modAction, setModAction] = useState<'suspend' | 'ban' | 'restrict' | 'activate'>('suspend');
  const [modDurationHours, setModDurationHours] = useState<number>(24);
  const [modCustomUntil, setModCustomUntil] = useState('');
  const [modReason, setModReason] = useState('');
  const [modSaving, setModSaving] = useState(false);

  const isSuperAdmin = currentUser?.role === 'superadmin' || Boolean(data?.actor_is_superadmin);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('q', search.trim());
      if (includeDeleted) qs.set('include_deleted', '1');
      const res = await apiRequest<AdminUsersResponse>(`/admin/users?${qs.toString()}`);
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat daftar user', 'error');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, search, includeDeleted, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadUsers();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditorMode('create');
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormCity('Jakarta');
    setFormRole('member');
    setFormPassword('');
    setFormVerified(true);
    setFormRiskNote('');
  };

  const openEditModal = (u: AdminManagedUser) => {
    setEditorMode('edit');
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email || '');
    setFormPhone(u.phone || '');
    setFormCity(u.city || 'Jakarta');
    setFormRole(u.role);
    setFormPassword('');
    setFormVerified(u.is_verified);
    setFormRiskNote(u.risk_note || '');
  };

  const openModerationModal = (
    u: AdminManagedUser,
    initialAction: 'suspend' | 'ban' | 'restrict' | 'activate'
  ) => {
    setModTarget(u);
    setModAction(initialAction);
    setModDurationHours(24);
    setModCustomUntil('');
    setModReason(u.ban_reason || u.risk_note || '');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editorMode === 'create') {
        const res = await apiRequest<{ message: string }>('/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            phone: formPhone || null,
            city: formCity,
            role: formRole,
            password: formPassword,
            risk_note: formRiskNote || null,
          }),
        });
        showToast(res.message, 'success');
      } else if (editorMode === 'edit' && editingUser) {
        const payload: Record<string, unknown> = {
          name: formName,
          email: formEmail,
          phone: formPhone || null,
          city: formCity,
          role: formRole,
          is_verified: formVerified,
          risk_note: formRiskNote || null,
        };
        if (formPassword.trim()) {
          payload.password = formPassword.trim();
        }
        const res = await apiRequest<{ message: string }>(`/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast(res.message, 'success');
      }
      setEditorMode(null);
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTarget) return;
    setModSaving(true);
    try {
      const body: Record<string, unknown> = {
        action: modAction,
        reason: modReason.trim() || null,
      };
      if (modAction === 'suspend') {
        if (modCustomUntil) {
          body.suspended_until = new Date(modCustomUntil).toISOString();
        } else if (modDurationHours > 0) {
          body.duration_hours = modDurationHours;
        }
      }
      const res = await apiRequest<{ message: string }>(
        `/admin/users/${modTarget.id}/moderate`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
      showToast(res.message, 'success');
      setModTarget(null);
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memoderasi user', 'error');
    } finally {
      setModSaving(false);
    }
  };

  const handleDeleteUser = async (u: AdminManagedUser) => {
    const ok = await confirm({
      title: `Hapus Akun ${u.name}?`,
      description:
        'Akun akan dihapus permanen dan data PII (email, password, sesi login) akan dianonimkan sesuai standar UU PDP. Riwayat transaksi ledger & audit log tetap dipertahankan.',
      confirmLabel: 'Ya, Hapus Akun',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const res = await apiRequest<{ message: string }>(`/admin/users/${u.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason: 'Dihapus melalui Konsol Manajemen User Admin' }),
      });
      showToast(res.message, 'success');
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus akun', 'error');
    }
  };

  const assignableRoles = ROLE_OPTIONS.filter((r) => isSuperAdmin || !r.superOnly);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0B7A4B] text-[11px] font-bold">
            <Shield className="w-3.5 h-3.5" />
            {isSuperAdmin ? 'Super Admin User Governance' : 'Admin User Governance'}
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
            Manajemen Seluruh Pengguna (Add, Edit, Suspend Waktu, Ban, Hapus)
          </h2>
          <p className="text-xs text-slate-500">
            Kelola akun member, mitra, kasir, marketing, management{isSuperAdmin ? ', admin, & super admin' : ''}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadUsers}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Muat ulang"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah User
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      {data?.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Total Aktif/Terdaftar', val: data.summary.total, cls: 'text-slate-900' },
            { label: 'Status Aktif', val: data.summary.active, cls: 'text-[#0B7A4B]' },
            { label: 'Suspend Sementara', val: data.summary.suspended, cls: 'text-orange-600' },
            { label: 'Banned Permanen', val: data.summary.banned, cls: 'text-rose-700' },
            { label: 'Akun Dihapus', val: data.summary.deleted, cls: 'text-slate-500' },
          ].map((item) => (
            <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-3">
              <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
              <p className={`text-xl font-extrabold mt-0.5 ${item.cls}`}>{item.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, kota, nomor member..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
        >
          <option value="all">Semua Role</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="restricted">Terbatas</option>
          <option value="suspended">Ditangguhkan (Suspend)</option>
          <option value="banned">Banned Permanen</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
            className="rounded border-slate-300 text-[#0B7A4B]"
          />
          Tampilkan dihapus
        </label>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-bold">Pengguna</th>
                <th className="py-2.5 px-3 font-bold">Role</th>
                <th className="py-2.5 px-3 font-bold">Status &amp; Durasi</th>
                <th className="py-2.5 px-3 font-bold text-right">Saldo / Voucher</th>
                <th className="py-2.5 px-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !data?.users?.length ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : !data?.users?.length ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Tidak ada pengguna yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                data.users.map((u) => {
                  const st = STATUS_BADGE[u.account_status] || STATUS_BADGE.active;
                  const isSelf = currentUser?.id === u.id;
                  const blockedByHierarchy =
                    (u.role === 'superadmin' && !isSuperAdmin) ||
                    (u.role === 'admin' && !isSuperAdmin && !isSelf);
                  const isDeleted = u.account_status === 'deleted' || Boolean(u.deleted_at);

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div>
                            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#044B2F] text-[9px] font-extrabold">
                                  ANDA
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              ID #{u.id} · {u.email || '(tanpa email)'}
                            </p>
                            <p className="text-[10.5px] text-slate-400">
                              {u.city || '-'} · Daftar:{' '}
                              {u.created_at ? formatDateTimeId(u.created_at) : '-'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold ${
                            ROLE_BADGE[u.role] || ROLE_BADGE.member
                          }`}
                        >
                          {ROLE_OPTIONS.find((r) => r.value === u.role)?.label || u.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${st.cls}`}
                        >
                          {st.label}
                        </span>
                        {u.account_status === 'suspended' && u.suspended_until && (
                          <p className="text-[10.5px] text-orange-700 font-semibold mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            s/d {formatDateTimeId(u.suspended_until)}
                          </p>
                        )}
                        {u.account_status === 'banned' && u.ban_reason && (
                          <p className="text-[10.5px] text-rose-700 mt-1 line-clamp-1">
                            {u.ban_reason}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <p className="font-bold text-slate-800">{formatRupiah(u.wallet_balance)}</p>
                        <p className="text-[10.5px] text-slate-500">{u.vouchers_count} voucher</p>
                      </td>
                      <td className="py-2.5 px-3">
                        {isDeleted ? (
                          <span className="text-[11px] text-slate-400 float-right">Diarsipkan</span>
                        ) : (
                          <div className="flex items-center justify-end gap-1 flex-wrap">
                            <button
                              type="button"
                              disabled={blockedByHierarchy}
                              onClick={() => openEditModal(u)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                              title="Edit User"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {!isSelf && u.account_status !== 'active' && (
                              <button
                                type="button"
                                disabled={blockedByHierarchy}
                                onClick={() => openModerationModal(u, 'activate')}
                                className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 disabled:opacity-40 cursor-pointer"
                                title="Aktifkan Kembali"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  disabled={blockedByHierarchy}
                                  onClick={() => openModerationModal(u, 'suspend')}
                                  className="p-1.5 rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700 disabled:opacity-40 cursor-pointer"
                                  title="Suspend Berjangka Waktu"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={blockedByHierarchy}
                                  onClick={() => openModerationModal(u, 'ban')}
                                  className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-40 cursor-pointer"
                                  title="Ban Permanen"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={blockedByHierarchy}
                                  onClick={() => handleDeleteUser(u)}
                                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-500 disabled:opacity-40 cursor-pointer"
                                  title="Hapus & Anonimkan Akun"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {editorMode && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editorMode === 'create' ? 'Tambah Pengguna Baru' : `Edit Pengguna: ${editingUser?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    required
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role *</label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    disabled={editorMode === 'edit' && editingUser?.id === currentUser?.id}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kota</label>
                  <input
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Password {editorMode === 'create' ? '*' : '(opsional reset)'}
                  </label>
                  <input
                    type="password"
                    required={editorMode === 'create'}
                    minLength={8}
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editorMode === 'edit' ? 'Biarkan kosong jika tetap' : 'Min. 8 karakter'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Risiko / Internal</label>
                  <input
                    value={formRiskNote}
                    onChange={(e) => setFormRiskNote(e.target.value)}
                    placeholder="Opsional catatan admin"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {editorMode === 'edit' && (
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formVerified}
                    onChange={(e) => setFormVerified(e.target.checked)}
                    className="rounded border-slate-300 text-[#0B7A4B]"
                  />
                  Email &amp; Akun Terverifikasi
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditorMode(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Moderation Modal (Suspend Time / Ban / Activate) */}
      {modTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                {modAction === 'ban' ? (
                  <UserX className="w-4 h-4 text-rose-600" />
                ) : modAction === 'suspend' ? (
                  <Clock className="w-4 h-4 text-orange-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                )}
                Moderasi: {modTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setModTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitModeration} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: 'activate' as const, label: 'Aktifkan' },
                  { id: 'restrict' as const, label: 'Terbatas' },
                  { id: 'suspend' as const, label: 'Suspend' },
                  { id: 'ban' as const, label: 'Ban Permanen' },
                ].map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setModAction(act.id)}
                    className={`py-2 rounded-xl font-bold border cursor-pointer transition ${
                      modAction === act.id
                        ? act.id === 'ban'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : act.id === 'suspend'
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-[#0B7A4B] text-white border-[#0B7A4B]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>

              {modAction === 'suspend' && (
                <div className="space-y-2 rounded-xl bg-orange-50/70 border border-orange-200 p-3">
                  <p className="font-bold text-orange-900">Pilih Durasi Penangguhan (Otomatis Aktif Setelah Berakhir)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUSPEND_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setModDurationHours(p.hours);
                          setModCustomUntil('');
                        }}
                        className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                          !modCustomUntil && modDurationHours === p.hours
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-white text-orange-800 border-orange-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-orange-800 mb-1">
                      Atau pilih tanggal &amp; jam berakhir kustom:
                    </label>
                    <input
                      type="datetime-local"
                      value={modCustomUntil}
                      onChange={(e) => setModCustomUntil(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-orange-200 bg-white text-xs"
                    />
                  </div>
                </div>
              )}

              {modAction === 'ban' && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-800">
                  Akun akan langsung dikeluarkan dari semua perangkat (web &amp; mobile) dan tidak bisa login lagi sampai dibuka manual oleh Admin/Super Admin.
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Alasan / Catatan Moderasi</label>
                <textarea
                  rows={2}
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  placeholder="Contoh: Indikasi penyalahgunaan voucher multi-akun / pelanggaran ketentuan..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modSaving}
                  className={`px-4 py-2 rounded-xl text-white font-bold cursor-pointer disabled:opacity-50 ${
                    modAction === 'ban'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : modAction === 'suspend'
                      ? 'bg-orange-500 hover:bg-orange-600'
                      : 'bg-[#0B7A4B] hover:bg-[#065F3B]'
                  }`}
                >
                  {modSaving ? 'Memproses...' : 'Terapkan Moderasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
