import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Globe,
  Plus,
  PowerOff,
  RefreshCw,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useFeatureFlags } from '../../context/FeatureFlagContext';
import { useToast } from '../../context/ToastContext';
import type { AdminFeatureFlag, UserRole } from '../../types/gratoz';

const ROLE_CHIPS: Array<{ value: UserRole; label: string }> = [
  { value: 'superadmin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'management', label: 'Management' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'partner_owner', label: 'Pemilik Mitra' },
  { value: 'partner_staff', label: 'Kasir Mitra' },
  { value: 'member', label: 'Member' },
];

const CATEGORY_LABELS: Record<string, string> = {
  core: 'Inti Aplikasi',
  finance: 'Keuangan & Saldo',
  auth: 'Autentikasi',
  community: 'Komunitas & Bantuan',
  beta: 'Beta / Fitur Baru',
  maintenance: 'Pemeliharaan',
};

export function AdminFeatureFlagsView() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { refreshFeatures } = useFeatureFlags();

  const [flags, setFlags] = useState<AdminFeatureFlag[]>([]);
  const [summary, setSummary] = useState({ total: 0, public: 0, allowlist: 0, disabled: 0 });
  const [loading, setLoading] = useState(true);

  // Edit drawer/modal state
  const [editing, setEditing] = useState<AdminFeatureFlag | null>(null);
  const [editMode, setEditMode] = useState<'public' | 'allowlist' | 'disabled'>('public');
  const [editRoles, setEditRoles] = useState<UserRole[]>([]);
  const [editUserIdsText, setEditUserIdsText] = useState('');
  const [editEmailsText, setEditEmailsText] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Create new flag modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('beta');
  const [newMode, setNewMode] = useState<'public' | 'allowlist' | 'disabled'>('allowlist');
  const [newEmails, setNewEmails] = useState('');
  const [newMsg, setNewMsg] = useState('Fitur baru sedang dalam tahap uji coba oleh tim tester & developer.');

  const isSuperAdmin = user?.role === 'superadmin';

  const loadFlags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        feature_flags: AdminFeatureFlag[];
        summary: { total: number; public: number; allowlist: number; disabled: number };
      }>('/admin/feature-flags');
      setFlags(res.feature_flags || []);
      setSummary(res.summary || { total: 0, public: 0, allowlist: 0, disabled: 0 });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat feature flags', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFlags();
  }, [loadFlags]);

  const openEditor = (flag: AdminFeatureFlag) => {
    setEditing(flag);
    setEditMode(flag.access_mode);
    setEditRoles(flag.allowed_roles || []);
    setEditUserIdsText((flag.allowed_user_ids || []).join(', '));
    setEditEmailsText((flag.allowed_emails || []).join(', '));
    setEditMessage(flag.maintenance_message || '');
  };

  const quickToggleMode = async (
    flag: AdminFeatureFlag,
    mode: 'public' | 'allowlist' | 'disabled'
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/feature-flags/${flag.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ access_mode: mode }),
      });
      showToast(res.message, 'success');
      await Promise.all([loadFlags(), refreshFeatures()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui mode fitur', 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const parsedIds = editUserIdsText
        .split(/[,\s]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      const parsedEmails = editEmailsText
        .split(/[,\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const res = await apiRequest<{ message: string }>(`/admin/feature-flags/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          access_mode: editMode,
          allowed_roles: editRoles,
          allowed_user_ids: parsedIds,
          allowed_emails: parsedEmails,
          maintenance_message: editMessage.trim() || null,
        }),
      });
      showToast(res.message, 'success');
      setEditing(null);
      await Promise.all([loadFlags(), refreshFeatures()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan fitur', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedEmails = newEmails
        .split(/[,\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const res = await apiRequest<{ message: string }>('/admin/feature-flags', {
        method: 'POST',
        body: JSON.stringify({
          key: newKey.trim().toLowerCase(),
          name: newName.trim(),
          description: newDesc.trim() || null,
          category: newCategory,
          access_mode: newMode,
          allowed_roles: ['superadmin', 'admin'],
          allowed_emails: parsedEmails,
          maintenance_message: newMsg.trim() || null,
        }),
      });
      showToast(res.message, 'success');
      setCreateOpen(false);
      setNewKey('');
      setNewName('');
      setNewDesc('');
      setNewEmails('');
      await Promise.all([loadFlags(), refreshFeatures()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan fitur baru', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFlag = async (flag: AdminFeatureFlag) => {
    const ok = await confirm({
      title: `Hapus Feature Flag "${flag.name}"?`,
      description: 'Konfigurasi izin fitur ini akan dihapus dari database.',
      confirmLabel: 'Hapus Flag',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const res = await apiRequest<{ message: string }>(`/admin/feature-flags/${flag.id}`, {
        method: 'DELETE',
      });
      showToast(res.message, 'success');
      await Promise.all([loadFlags(), refreshFeatures()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus feature flag', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
            <FlaskConical className="w-3.5 h-3.5" />
            Manage Permission Feature &amp; Release Control
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
            Kontrol Akses Fitur (Publik / Tester &amp; Developer / Nonaktif)
          </h2>
          <p className="text-xs text-slate-500">
            Nonaktifkan fitur bermasalah/bug untuk publik secara instan, atau buka fitur baru khusus akun tester &amp; developer tertentu sebelum rilis massal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadFlags}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Fitur Baru
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-3">
          <p className="text-[11px] font-semibold text-slate-500">Total Kontrol Fitur</p>
          <p className="text-xl font-extrabold text-slate-900 mt-0.5">{summary.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-3">
          <p className="text-[11px] font-semibold text-emerald-700">Terbuka untuk Publik</p>
          <p className="text-xl font-extrabold text-[#0B7A4B] mt-0.5">{summary.public}</p>
        </div>
        <div className="bg-white rounded-2xl border border-indigo-200 p-3">
          <p className="text-[11px] font-semibold text-indigo-700">Tester / Developer Only</p>
          <p className="text-xl font-extrabold text-indigo-700 mt-0.5">{summary.allowlist}</p>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 p-3">
          <p className="text-[11px] font-semibold text-rose-700">Nonaktif / Maintenance</p>
          <p className="text-xl font-extrabold text-rose-700 mt-0.5">{summary.disabled}</p>
        </div>
      </div>

      {/* Feature Flags Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {flags.map((flag) => (
          <div
            key={flag.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {CATEGORY_LABELS[flag.category] || flag.category}
                    </span>
                    <code className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600">
                      {flag.key}
                    </code>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">{flag.name}</h3>
                  {flag.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{flag.description}</p>
                  )}
                </div>

                {flag.effective_for_me ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Aktif u/ Anda
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                    <PowerOff className="w-3 h-3" /> Diblokir
                  </span>
                )}
              </div>

              {/* 3-Way Instant Mode Switcher */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => quickToggleMode(flag, 'public')}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                    flag.access_mode === 'public'
                      ? 'bg-[#0B7A4B] text-white border-[#0B7A4B]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Publik
                </button>
                <button
                  type="button"
                  onClick={() => quickToggleMode(flag, 'allowlist')}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                    flag.access_mode === 'allowlist'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  Tester/Dev
                </button>
                <button
                  type="button"
                  onClick={() => quickToggleMode(flag, 'disabled')}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                    flag.access_mode === 'disabled'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <PowerOff className="w-3.5 h-3.5" />
                  Nonaktif
                </button>
              </div>

              {flag.access_mode === 'allowlist' && (
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-2.5 text-[11px] text-indigo-900 space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    Akses Terbatas (Tester / Developer Allowlist):
                  </p>
                  <p>
                    Role diizinkan:{' '}
                    <span className="font-bold">
                      {flag.allowed_roles.length ? flag.allowed_roles.join(', ') : '(tidak ada)'}
                    </span>
                  </p>
                  {(flag.allowed_emails.length > 0 || flag.allowed_user_ids.length > 0) && (
                    <p>
                      Akun khusus:{' '}
                      <span className="font-bold">
                        {[
                          ...flag.allowed_emails,
                          ...flag.allowed_users.map((u) => `${u.name} (#${u.id})`),
                        ].join(', ')}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {flag.access_mode === 'disabled' && flag.maintenance_message && (
                <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5">
                  Pesan publik: &ldquo;{flag.maintenance_message}&rdquo;
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
              <span className="text-slate-400">
                {flag.updated_by ? `Diubah oleh ${flag.updated_by.name}` : 'Konfigurasi bawaan'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditor(flag)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
                >
                  Atur Tester &amp; Pesan
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteFlag(flag)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-400 cursor-pointer"
                    title="Hapus Feature Flag (Super Admin)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Allowlist & Maintenance Message Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{editing.name}</h3>
                <code className="text-[11px] text-slate-500">{editing.key}</code>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Mode Akses Fitur</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'public' as const, label: 'Publik' },
                    { id: 'allowlist' as const, label: 'Tester / Dev Only' },
                    { id: 'disabled' as const, label: 'Nonaktif / Off' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setEditMode(m.id)}
                      className={`py-2 rounded-xl font-bold border cursor-pointer ${
                        editMode === m.id
                          ? 'bg-[#044B2F] text-white border-[#044B2F]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Role Diizinkan Saat Mode Tester/Dev
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_CHIPS.map((r) => {
                    const checked = editRoles.includes(r.value);
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() =>
                          setEditRoles((prev) =>
                            prev.includes(r.value)
                              ? prev.filter((x) => x !== r.value)
                              : [...prev, r.value]
                          )
                        }
                        className={`px-2.5 py-1 rounded-full font-bold border cursor-pointer ${
                          checked
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Email Akun Tester / Developer (pisahkan dengan koma)
                </label>
                <input
                  value={editEmailsText}
                  onChange={(e) => setEditEmailsText(e.target.value)}
                  placeholder="qa@gratoz.com, dev@gratoz.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  User ID Khusus Tester / Developer (opsional, pisahkan koma)
                </label>
                <input
                  value={editUserIdsText}
                  onChange={(e) => setEditUserIdsText(e.target.value)}
                  placeholder="1, 5, 12"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pesan Maintenance untuk Publik Saat Diblokir
                </label>
                <textarea
                  rows={2}
                  value={editMessage}
                  onChange={(e) => setEditMessage(e.target.value)}
                  placeholder="Fitur sedang dalam perbaikan sementara..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Feature Flag Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Tambah Feature Flag Baru (Uji Coba Fitur)
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFlag} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Key Fitur (snake_case) *</label>
                  <input
                    required
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder="contoh: promo_flash_sale"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Fitur *</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Flash Sale Voucher Malam"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi</label>
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Jelaskan kegunaan fitur ini untuk admin & developer..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mode Awal</label>
                  <select
                    value={newMode}
                    onChange={(e) => setNewMode(e.target.value as 'public' | 'allowlist' | 'disabled')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="allowlist">Tester &amp; Developer Only (Direkomendasikan)</option>
                    <option value="disabled">Nonaktif / Maintenance</option>
                    <option value="public">Terbuka untuk Publik</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Tester Khusus</label>
                  <input
                    value={newEmails}
                    onChange={(e) => setNewEmails(e.target.value)}
                    placeholder="qa@gratoz.com, dev@gratoz.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pesan Maintenance</label>
                <input
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menambahkan...' : 'Simpan Fitur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
