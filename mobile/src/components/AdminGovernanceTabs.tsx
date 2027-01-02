import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useFeatureFlags } from '../context/FeatureFlagContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';
import type {
  AdminAnalyticsResponse,
  AdminFeatureFlag,
  AdminManagedUser,
  AdminSystemLogsResponse,
  AdminUsersResponse,
  UserRole,
} from '../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../utils/format';

const ALL_ROLES: Array<{ value: UserRole; label: string; superOnly?: boolean }> = [
  { value: 'member', label: 'Member' },
  { value: 'partner_owner', label: 'Mitra' },
  { value: 'partner_staff', label: 'Kasir' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'management', label: 'Management' },
  { value: 'admin', label: 'Admin', superOnly: true },
  { value: 'superadmin', label: 'Super Admin', superOnly: true },
];

export function MobileAdminAnalyticsPanel() {
  const { showToast } = useToast();
  const [granularity, setGranularity] = useState<'monthly' | 'yearly'>('monthly');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (mode: 'monthly' | 'yearly') => {
      setLoading(true);
      try {
        const res = await apiRequest<AdminAnalyticsResponse>(
          `/admin/analytics?granularity=${mode}`
        );
        setData(res);
      } catch (e: unknown) {
        showToast(e instanceof Error ? e.message : 'Gagal memuat analitik', 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    load(granularity);
  }, [granularity, load]);

  const maxProfit = useMemo(() => {
    if (!data?.series.length) return 1;
    return Math.max(
      1,
      ...data.series.map((s) => Math.max(s.voucher_profit_net, s.topup_net, 1))
    );
  }, [data]);

  if (loading && !data) {
    return (
      <View style={s.centerBox}>
        <ActivityIndicator size="small" color={COLORS.forest} />
        <Text style={s.meta}>Memuat grafik pertumbuhan & profit...</Text>
      </View>
    );
  }

  if (!data) return null;
  const { kpi, developer_telemetry: dev, series } = data;

  return (
    <View style={s.stack}>
      <View style={s.card}>
        <Text style={s.cardTitle}>Analitik Pertumbuhan & Profit Net</Text>
        <View style={s.rowGap}>
          {(['monthly', 'yearly'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setGranularity(m)}
              style={[s.chip, granularity === m && s.chipActive]}
            >
              <Text style={[s.chipText, granularity === m && s.chipTextActive]}>
                {m === 'monthly' ? 'Per Bulan (12 Bln)' : 'Per Tahun (5 Thn)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={s.policyBanner}>
        <Text style={s.policyTitle}>Kebijakan Saldo Non-Payout (Closed-Loop)</Text>
        <Text style={s.policyBody}>{kpi.payout_policy_note}</Text>
      </View>

      <View style={s.kpiGrid}>
        <View style={s.kpiCard}>
          <Text style={s.kpiVal}>{kpi.total_users}</Text>
          <Text style={s.kpiLabel}>Total User</Text>
          <Text style={s.kpiSub}>
            +{kpi.new_users_this_month} bln ini ({kpi.user_growth_mom_pct}% MoM)
          </Text>
        </View>
        <View style={s.kpiCard}>
          <Text style={[s.kpiVal, { color: COLORS.green }]}>
            {formatRupiah(kpi.voucher_profit_net)}
          </Text>
          <Text style={s.kpiLabel}>Profit Voucher (Net)</Text>
          <Text style={s.kpiSub}>
            Refund: {formatRupiah(kpi.voucher_refunds)}
          </Text>
        </View>
        <View style={s.kpiCard}>
          <Text style={[s.kpiVal, { color: '#1D4ED8' }]}>
            {formatRupiah(kpi.topup_net_total)}
          </Text>
          <Text style={s.kpiLabel}>Top-up Saldo (Net)</Text>
          <Text style={s.kpiSub}>
            Fee: {formatRupiah(kpi.topup_gateway_fee_total)} ({kpi.topup_paid_count} lunas)
          </Text>
        </View>
        <View style={s.kpiCard}>
          <Text style={s.kpiVal}>{formatRupiah(kpi.total_user_wallet_balance)}</Text>
          <Text style={s.kpiLabel}>Saldo Member Terkunci</Text>
          <Text style={s.kpiSub}>Payout: Nonaktif</Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>
          Grafik Profit & Pertumbuhan ({granularity === 'monthly' ? 'Bulanan' : 'Tahunan'})
        </Text>
        {[...series].reverse().slice(0, 8).map((row) => {
          const vPct = Math.max(row.voucher_profit_net > 0 ? 6 : 0, Math.round((row.voucher_profit_net / maxProfit) * 100));
          const tPct = Math.max(row.topup_net > 0 ? 6 : 0, Math.round((row.topup_net / maxProfit) * 100));
          return (
            <View key={row.key} style={s.listRow}>
              <View style={s.rowBetween}>
                <Text style={s.rowTitle}>{row.label}</Text>
                <Text style={s.meta}>
                  +{row.new_users} user (total {row.cumulative_users}) • {row.voucher_claims} klaim
                </Text>
              </View>
              <View style={s.barTrack}>
                <View style={[s.barFillGreen, { width: `${vPct}%` }]} />
              </View>
              <Text style={s.barCaption}>Profit Voucher Net: {formatRupiah(row.voucher_profit_net)}</Text>
              <View style={s.barTrack}>
                <View style={[s.barFillBlue, { width: `${tPct}%` }]} />
              </View>
              <Text style={s.barCaption}>
                Top-up Net: {formatRupiah(row.topup_net)} (Fee: {formatRupiah(row.topup_fee)})
              </Text>
            </View>
          );
        })}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Telemetri Keamanan & Developer</Text>
        <Text style={s.meta}>
          Blokir Keamanan (30h): {dev.security_blocks_30d} • Sesi Aktif: {dev.active_sessions_count}
        </Text>
        <Text style={s.meta}>
          Suspend: {kpi.suspended_users} • Banned: {kpi.banned_users} • Error Log: {dev.recent_error_logs_count}
        </Text>
        <Text style={s.meta}>
          Fitur Nonaktif: {dev.disabled_features_count} • Fitur Tester/Beta: {dev.allowlist_features_count}
        </Text>
        <Text style={s.meta}>
          DB: {dev.db_driver.toUpperCase()} • Env: {dev.app_env} • PHP {dev.php_version}
        </Text>
      </View>
    </View>
  );
}

export function MobileAdminUsersPanel() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AdminUsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('member');
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = currentUser?.role === 'superadmin' || Boolean(data?.actor_is_superadmin);
  const assignableRoles = ALL_ROLES.filter((r) => isSuperAdmin || !r.superOnly);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      const res = await apiRequest<AdminUsersResponse>(`/admin/users?${qs.toString()}`);
      setData(res);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat daftar user', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddUser = async () => {
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      showToast('Lengkapi nama, email, dan password minimal 8 karakter.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      showToast(res.message, 'success');
      setShowAdd(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const moderateUser = async (
    u: AdminManagedUser,
    action: 'activate' | 'suspend' | 'ban',
    durationHours?: number
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/users/${u.id}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          duration_hours: durationHours,
          reason:
            action === 'ban'
              ? 'Diblokir permanen melalui Mobile Admin'
              : action === 'suspend'
              ? `Ditangguhkan ${durationHours ? `${durationHours} jam` : 'sementara'} melalui Mobile Admin`
              : 'Diaktifkan kembali oleh Admin',
        }),
      });
      showToast(res.message, 'success');
      await load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memoderasi user', 'error');
    }
  };

  const confirmDelete = (u: AdminManagedUser) => {
    Alert.alert(
      `Hapus Akun ${u.name}?`,
      'Akun akan dihapus & dianonimkan secara aman. Riwayat transaksi ledger tetap terjaga.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest<{ message: string }>(`/admin/users/${u.id}`, {
                method: 'DELETE',
                body: JSON.stringify({ reason: 'Dihapus melalui Mobile Admin' }),
              });
              showToast(res.message, 'success');
              await load();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal menghapus user', 'error');
            }
          },
        },
      ]
    );
  };

  const promptSuspendDuration = (u: AdminManagedUser) => {
    Alert.alert(`Suspend ${u.name}`, 'Pilih durasi penangguhan (otomatis aktif setelah selesai):', [
      { text: '1 Jam', onPress: () => moderateUser(u, 'suspend', 1) },
      { text: '24 Jam', onPress: () => moderateUser(u, 'suspend', 24) },
      { text: '7 Hari', onPress: () => moderateUser(u, 'suspend', 168) },
      { text: '30 Hari', onPress: () => moderateUser(u, 'suspend', 720) },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  return (
    <View style={s.stack}>
      <TouchableOpacity onPress={() => setShowAdd((v) => !v)} style={s.primaryBtn}>
        <Text style={s.primaryBtnText}>{showAdd ? 'Tutup Form User' : '+ Tambah User Baru'}</Text>
      </TouchableOpacity>

      {showAdd && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Tambah Akun Pengguna</Text>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Nama lengkap"
            placeholderTextColor={COLORS.slate400}
            style={s.input}
          />
          <TextInput
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            placeholderTextColor={COLORS.slate400}
            style={s.input}
          />
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Password (min 8 karakter)"
            secureTextEntry
            placeholderTextColor={COLORS.slate400}
            style={s.input}
          />
          <View style={s.rowGap}>
            {assignableRoles.map((r) => (
              <TouchableOpacity
                key={r.value}
                onPress={() => setNewRole(r.value)}
                style={[s.chip, newRole === r.value && s.chipActive]}
              >
                <Text style={[s.chipText, newRole === r.value && s.chipTextActive]}>{r.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity onPress={handleAddUser} disabled={saving} style={s.primaryBtn}>
            <Text style={s.primaryBtnText}>{saving ? 'Menyimpan...' : 'Simpan User'}</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={s.card}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Cari nama / email / kota..."
          placeholderTextColor={COLORS.slate400}
          style={s.input}
        />
        <View style={s.rowGap}>
          {[{ value: 'all', label: 'Semua' }, ...ALL_ROLES].map((r) => (
            <TouchableOpacity
              key={r.value}
              onPress={() => setRoleFilter(r.value)}
              style={[s.chip, roleFilter === r.value && s.chipActive]}
            >
              <Text style={[s.chipText, roleFilter === r.value && s.chipTextActive]}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading && !data ? (
          <ActivityIndicator size="small" color={COLORS.forest} />
        ) : (
          (data?.users || []).slice(0, 40).map((u) => {
            const isSelf = currentUser?.id === u.id;
            const blocked = (u.role === 'superadmin' && !isSuperAdmin) || (u.role === 'admin' && !isSuperAdmin && !isSelf);
            return (
              <View key={u.id} style={s.listRow}>
                <View style={s.rowBetween}>
                  <Text style={s.rowTitle}>
                    {u.name} ({u.role})
                  </Text>
                  <Text style={s.badgeText}>{u.account_status.toUpperCase()}</Text>
                </View>
                <Text style={s.meta}>
                  #{u.id} • {u.email || '-'} • Saldo {formatRupiah(u.wallet_balance)}
                </Text>
                {u.suspended_until && u.account_status === 'suspended' && (
                  <Text style={[s.meta, { color: COLORS.amber700 }]}>
                    Suspend s/d {formatDateTimeId(u.suspended_until)}
                  </Text>
                )}
                {!isSelf && !blocked && (
                  <View style={s.rowGap}>
                    {u.account_status !== 'active' && (
                      <TouchableOpacity
                        onPress={() => moderateUser(u, 'activate')}
                        style={s.greenBtn}
                      >
                        <Text style={s.greenBtnText}>Aktifkan</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => promptSuspendDuration(u)}
                      style={s.amberBtn}
                    >
                      <Text style={s.amberBtnText}>Suspend Waktu</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert(`Ban Permanen ${u.name}?`, 'User tidak akan bisa masuk lagi.', [
                          { text: 'Batal', style: 'cancel' },
                          { text: 'Ban', style: 'destructive', onPress: () => moderateUser(u, 'ban') },
                        ])
                      }
                      style={s.dangerBtn}
                    >
                      <Text style={s.dangerBtnText}>Ban</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => confirmDelete(u)} style={s.dangerBtn}>
                      <Text style={s.dangerBtnText}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

export function MobileAdminFeatureFlagsPanel() {
  const { showToast } = useToast();
  const { refreshFeatures } = useFeatureFlags();
  const [flags, setFlags] = useState<AdminFeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [testerDrafts, setTesterDrafts] = useState<Record<number, string>>({});
  const [msgDrafts, setMsgDrafts] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ feature_flags: AdminFeatureFlag[] }>('/admin/feature-flags');
      setFlags(res.feature_flags || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat feature flags', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateFlag = async (
    flag: AdminFeatureFlag,
    payload: Record<string, unknown>
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(`/admin/feature-flags/${flag.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      showToast(res.message, 'success');
      await Promise.all([load(), refreshFeatures()]);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui izin fitur', 'error');
    }
  };

  if (loading && !flags.length) {
    return (
      <View style={s.centerBox}>
        <ActivityIndicator size="small" color={COLORS.forest} />
      </View>
    );
  }

  return (
    <View style={s.stack}>
      <View style={s.card}>
        <Text style={s.cardTitle}>Kontrol Izin Fitur (Feature Flags)</Text>
        <Text style={s.meta}>
          Atur fitur ke Publik, Tester/Dev Only (allowlist akun tertentu), atau Nonaktif saat bug/maintenance.
        </Text>
        {flags.map((flag) => {
          const emailDraft = testerDrafts[flag.id] ?? flag.allowed_emails.join(', ');
          const msgDraft = msgDrafts[flag.id] ?? flag.maintenance_message ?? '';
          return (
            <View key={flag.id} style={s.listRow}>
              <View style={s.rowBetween}>
                <Text style={s.rowTitle}>{flag.name}</Text>
                <Text style={s.badgeText}>{flag.access_mode.toUpperCase()}</Text>
              </View>
              <Text style={s.meta}>Key: {flag.key}</Text>
              <View style={s.rowGap}>
                {([
                  { id: 'public', label: 'Publik' },
                  { id: 'allowlist', label: 'Tester/Dev' },
                  { id: 'disabled', label: 'Nonaktif' },
                ] as const).map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => updateFlag(flag, { access_mode: m.id })}
                    style={[s.chip, flag.access_mode === m.id && s.chipActive]}
                  >
                    <Text style={[s.chipText, flag.access_mode === m.id && s.chipTextActive]}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={emailDraft}
                onChangeText={(v) => setTesterDrafts((p) => ({ ...p, [flag.id]: v }))}
                placeholder="Email tester/developer (pisahkan koma)"
                autoCapitalize="none"
                placeholderTextColor={COLORS.slate400}
                style={s.input}
              />
              <TextInput
                value={msgDraft}
                onChangeText={(v) => setMsgDrafts((p) => ({ ...p, [flag.id]: v }))}
                placeholder="Pesan maintenance untuk publik"
                placeholderTextColor={COLORS.slate400}
                style={s.input}
              />
              <TouchableOpacity
                onPress={() =>
                  updateFlag(flag, {
                    allowed_emails: emailDraft
                      .split(/[,\n]+/)
                      .map((e) => e.trim().toLowerCase())
                      .filter(Boolean),
                    maintenance_message: msgDraft.trim() || null,
                  })
                }
                style={s.greenBtn}
              >
                <Text style={s.greenBtnText}>Simpan Tester & Pesan</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function MobileAdminSystemLogsPanel() {
  const { showToast } = useToast();
  const [data, setData] = useState<AdminSystemLogsResponse | null>(null);
  const [level, setLevel] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<AdminSystemLogsResponse>(
        `/admin/system-logs?level=${level}&limit=60`
      );
      setData(res);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat system logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [level, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={s.card}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle}>System / Developer Logs</Text>
        <TouchableOpacity onPress={load} style={s.chip}>
          <Text style={s.chipText}>Muat Ulang</Text>
        </TouchableOpacity>
      </View>
      <View style={s.rowGap}>
        {['ALL', 'ERROR', 'WARNING', 'INFO'].map((lv) => (
          <TouchableOpacity
            key={lv}
            onPress={() => setLevel(lv)}
            style={[s.chip, level === lv && s.chipActive]}
          >
            <Text style={[s.chipText, level === lv && s.chipTextActive]}>{lv}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {data && (
        <Text style={s.meta}>
          Error: {data.error_count} • Warning: {data.warning_count} • Info: {data.info_count}
        </Text>
      )}
      {loading && !data ? (
        <ActivityIndicator size="small" color={COLORS.forest} />
      ) : !data?.entries.length ? (
        <Text style={s.meta}>Tidak ada entri log pada filter ini.</Text>
      ) : (
        data.entries.map((entry, idx) => (
          <View key={`${entry.timestamp}-${idx}`} style={s.logRow}>
            <Text style={s.logHeader}>
              [{entry.level}] {entry.timestamp}
            </Text>
            <Text style={s.logMsg}>{entry.message}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 12 },
  centerBox: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  meta: { fontSize: 11.5, color: COLORS.slate500, lineHeight: 16 },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  badgeText: { fontSize: 10.5, fontWeight: '800', color: COLORS.forest },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  chipText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  chipTextActive: { color: '#FFFFFF' },
  policyBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  policyTitle: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  policyBody: { fontSize: 11.5, color: '#78350F', lineHeight: 16 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.2%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  kpiVal: { fontSize: 16, fontWeight: '900', color: COLORS.slate900 },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate600, marginTop: 2 },
  kpiSub: { fontSize: 10, color: COLORS.slate500, marginTop: 2 },
  listRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 6,
  },
  barTrack: {
    height: 7,
    backgroundColor: COLORS.slate100,
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFillGreen: { height: 7, backgroundColor: COLORS.green, borderRadius: 99 },
  barFillBlue: { height: 7, backgroundColor: '#3B82F6', borderRadius: 99 },
  barCaption: { fontSize: 10.5, color: COLORS.slate600 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12.5,
    color: COLORS.slate900,
  },
  primaryBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  greenBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  greenBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  amberBtn: {
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  amberBtnText: { color: COLORS.amber700, fontSize: 11, fontWeight: '800' },
  dangerBtn: {
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose500,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  dangerBtnText: { color: COLORS.rose600, fontSize: 11, fontWeight: '800' },
  logRow: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  logHeader: { color: '#34D399', fontSize: 10.5, fontWeight: '800' },
  logMsg: { color: '#E2E8F0', fontSize: 11, lineHeight: 15 },
});
