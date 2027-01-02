import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Flag,
  Image as ImageIcon,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import {
  MobileAdminAnalyticsPanel,
  MobileAdminFeatureFlagsPanel,
  MobileAdminSystemLogsPanel,
  MobileAdminUsersPanel,
} from '../components/AdminGovernanceTabs';
import { GratozLogo } from '../components/GratozLogo';
import { NotFoundView } from '../components/NotFoundView';
import {
  TurnstileWidget,
  useMobileTurnstileConfig,
} from '../components/TurnstileWidget';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type {
  AdminOverviewResponse,
  AppFeedback,
  AuditLogEntry,
  Category,
  HomeBanner,
  Offer,
  PartnerSummary,
  SupportTicket,
} from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

interface AdminMemberRow {
  id: number;
  member_number?: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  city: string;
  account_status: 'active' | 'restricted' | 'suspended';
  vouchers_count: number;
  redeemed_vouchers_count: number;
}

type AdminPartnerRow = PartnerSummary;

interface AdminVoucherRow {
  id: number;
  voucher_code: string;
  status: string;
  is_flagged?: boolean;
  offer?: { id: number; title: string } | null;
  partner?: { id: number; name: string } | null;
  user?: { id: number; name: string } | null;
}

interface RoleMatrixRow {
  role: string;
  label: string;
  scope: string;
  users_count: number;
}

type Nav = NativeStackNavigationProp<RootStackParamList>;
type AdminTab =
  | 'overview'
  | 'analytics'
  | 'users'
  | 'features'
  | 'syslogs'
  | 'banners'
  | 'offers'
  | 'categories'
  | 'partners'
  | 'members'
  | 'vouchers'
  | 'support'
  | 'audit';

const ADMIN_TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Grafik & Profit' },
  { id: 'users', label: 'Semua User' },
  { id: 'features', label: 'Izin Fitur' },
  { id: 'syslogs', label: 'Log Sistem' },
  { id: 'banners', label: 'Banner' },
  { id: 'offers', label: 'Program' },
  { id: 'categories', label: 'Kategori' },
  { id: 'partners', label: 'Mitra' },
  { id: 'members', label: 'Member' },
  { id: 'vouchers', label: 'Voucher' },
  { id: 'support', label: 'Tiket & Saran' },
  { id: 'audit', label: 'Role & Audit' },
];

export function AdminPortalScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading, loginWithPassword } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [vouchers, setVouchers] = useState<AdminVoucherRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [feedbacks, setFeedbacks] = useState<AppFeedback[]>([]);
  const [rolesMatrix, setRolesMatrix] = useState<RoleMatrixRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Inline admin login
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileConfig = useMobileTurnstileConfig();

  // Banner create form
  const [showAddBanner, setShowAddBanner] = useState(false);
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [banLink, setBanLink] = useState('/categories');
  const [banImgUrl, setBanImgUrl] = useState('/images/ayam-geprek.jpg');
  const [banTheme, setBanTheme] = useState<HomeBanner['theme_color']>('emerald');
  const [savingBanner, setSavingBanner] = useState(false);

  // Ticket & feedback reply drafts
  const [ticketReplies, setTicketReplies] = useState<Record<number, string>>({});
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, string>>({});
  const [memberSearch, setMemberSearch] = useState('');

  const authorized = user?.role === 'admin' || user?.role === 'superadmin';

  const loadData = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ov, bn, cat, off, pt, mb, vc, rm, tk, fb, au] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview'),
        apiRequest<{ banners: HomeBanner[] }>('/admin/banners'),
        apiRequest<{ categories: Category[] }>('/admin/categories'),
        apiRequest<{ offers: Offer[] }>('/admin/offers'),
        apiRequest<{ partners: AdminPartnerRow[] }>('/admin/partners'),
        apiRequest<{ members: AdminMemberRow[] }>('/admin/members'),
        apiRequest<{ vouchers: AdminVoucherRow[] }>('/admin/vouchers'),
        apiRequest<{ matrix: RoleMatrixRow[] }>('/admin/roles-matrix'),
        apiRequest<{ tickets: SupportTicket[] }>('/admin/support-tickets'),
        apiRequest<{ feedbacks: AppFeedback[] }>('/admin/feedbacks'),
        apiRequest<{ audit_logs: AuditLogEntry[] }>('/admin/audit-logs'),
      ]);
      setOverview(ov);
      setBanners(bn.banners || []);
      setCategories(cat.categories || []);
      setOffers(off.offers || []);
      setPartners(pt.partners || []);
      setMembers(mb.members || []);
      setVouchers(vc.vouchers || []);
      setRolesMatrix(rm.matrix || []);
      setTickets(tk.tickets || []);
      setFeedbacks(fb.feedbacks || []);
      setAuditLogs(au.audit_logs || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat konsol admin.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogin = async () => {
    if (!email.trim() || !pass) return;
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile terlebih dahulu.', 'error');
      return;
    }
    setLoggingIn(true);
    try {
      const logged = await loginWithPassword(email.trim(), pass, turnstileToken);
      showToast(`Masuk sebagai ${logged.name}`, 'success');
    } catch (e: unknown) {
      setTurnstileResetKey((k) => k + 1);
      showToast(e instanceof Error ? e.message : 'Login admin gagal.', 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  // Offer moderation using exact Laravel validation enum: approve_publish, request_revision, pause, close
  const moderateOffer = async (
    offerId: number,
    action: 'approve_publish' | 'request_revision' | 'pause' | 'close'
  ) => {
    try {
      const res = await apiRequest<{ message?: string }>(
        `/admin/offers/${offerId}/moderate`,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            reason:
              action === 'approve_publish'
                ? 'Disetujui Admin Operasional'
                : action === 'request_revision'
                ? 'Mohon lengkapi deskripsi & syarat program'
                : 'Pembaruan status dari Admin Mobile',
          }),
        }
      );
      showToast(res.message || 'Status program diperbarui.', 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal moderasi penawaran.', 'error');
    }
  };

  // Banner CRUD
  const createBanner = async () => {
    if (!banTitle.trim()) {
      showToast('Masukkan judul banner.', 'error');
      return;
    }
    setSavingBanner(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/banners', {
        method: 'POST',
        body: JSON.stringify({
          title: banTitle.trim(),
          subtitle: banSub.trim() || null,
          link_url: banLink.trim() || '/categories',
          image_url: banImgUrl.trim() || '/images/ayam-geprek.jpg',
          display_mode: 'template',
          theme_color: banTheme,
          is_active: true,
          show_on_mobile: true,
          show_on_member_mobile: true,
          show_on_desktop: true,
        }),
      });
      showToast(res.message, 'success');
      setBanTitle('');
      setBanSub('');
      setShowAddBanner(false);
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah banner.', 'error');
    } finally {
      setSavingBanner(false);
    }
  };

  const toggleBannerField = async (
    b: HomeBanner,
    field: 'is_active' | 'show_on_mobile' | 'show_on_member_mobile' | 'show_on_desktop'
  ) => {
    try {
      await apiRequest(`/admin/banners/${b.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: !b[field] }),
      });
      showToast('Pengaturan banner diperbarui.', 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui banner.', 'error');
    }
  };

  const removeBanner = (id: number) => {
    Alert.alert(
      'Hapus Banner?',
      'Banner ini akan dihapus dari daftar banner aktif beranda.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest<{ message: string }>(`/admin/banners/${id}`, {
                method: 'DELETE',
              });
              showToast(res.message || 'Banner dihapus.', 'info');
              loadData();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal menghapus banner.', 'error');
            }
          },
        },
      ],
    );
  };

  // Category activation
  const toggleCategory = async (c: Category) => {
    const next = c.status === 'active' ? 'coming_soon' : 'active';
    try {
      const res = await apiRequest<{ message: string }>(`/admin/categories/${c.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah kategori.', 'error');
    }
  };

  // Partner status
  const setPartnerStatus = async (
    partnerId: number,
    status: 'active' | 'pending' | 'suspended'
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/partners/${partnerId}/status`,
        {
          method: 'POST',
          body: JSON.stringify({ status }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah status mitra.', 'error');
    }
  };

  // Member status
  const setMemberStatus = async (
    memberId: number,
    account_status: 'active' | 'restricted' | 'suspended'
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/members/${memberId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ account_status }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah status member.', 'error');
    }
  };

  // Voucher flag
  const toggleVoucherFlag = async (v: AdminVoucherRow) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/vouchers/${v.id}/flag`,
        {
          method: 'POST',
          body: JSON.stringify({
            is_flagged: !v.is_flagged,
            flag_reason: !v.is_flagged ? 'Ditandai dari Konsol Admin Mobile' : null,
          }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menandai voucher.', 'error');
    }
  };

  // Resolve support ticket
  const updateTicket = async (
    t: SupportTicket,
    status: 'in_progress' | 'resolved'
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/support-tickets/${t.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            response_note:
              ticketReplies[t.id]?.trim() ||
              t.response_note ||
              'Telah ditindaklanjuti oleh Tim Operasional GRATOZ.',
          }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui tiket.', 'error');
    }
  };

  // Update feedback
  const updateFeedback = async (
    f: AppFeedback,
    status: AppFeedback['status']
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/feedbacks/${f.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            admin_note: feedbackNotes[f.id]?.trim() ?? f.admin_note ?? null,
          }),
        }
      );
      showToast(res.message, 'success');
      loadData();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui masukan.', 'error');
    }
  };

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.email || '').toLowerCase().includes(q) ||
      (m.phone || '').toLowerCase().includes(q) ||
      (m.member_number || '').toLowerCase().includes(q)
    );
  });

  if (authLoading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.forest} />
      </View>
    );
  }

  if (!authorized) {
    return <NotFoundView />;
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.slate950, COLORS.forest]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            {user?.role === 'superadmin' ? 'Super Admin GRATOZ' : 'Admin Operasional'}
          </Text>
          <Text style={styles.headerSub}>Tata kelola ekosistem GRATOZ</Text>
        </View>
        <GratozLogo dark mini />
      </LinearGradient>

      {!authorized ? (
        <ScrollView contentContainerStyle={styles.gateWrap}>
          <View style={styles.gateCard}>
            <ShieldCheck size={42} color={COLORS.green} />
            {user ? (
              <>
                <Text style={styles.gateTitle}>Akses Ditolak (Khusus Admin)</Text>
                <Text style={styles.gateSub}>
                  Peran akun Anda saat ini ({user.role}) tidak memiliki izin untuk membuka Portal Admin / Super Admin GRATOZ.
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
                  style={styles.gateBtn}
                >
                  <Text style={styles.gateBtnText}>Kembali ke Beranda</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.gateTitle}>Login Admin / Super Admin GRATOZ</Text>
                <Text style={styles.gateSub}>
                  Masuk dengan akun Admin atau Super Admin untuk mengelola sistem, user, feature flags, dan grafik analitik.
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email Admin / Super Admin"
                  placeholderTextColor={COLORS.slate400}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
                <TextInput
                  value={pass}
                  onChangeText={setPass}
                  placeholder="Kata Sandi"
                  placeholderTextColor={COLORS.slate400}
                  secureTextEntry
                  style={styles.input}
                />
                {turnstileConfig.enabled && turnstileConfig.site_key ? (
                  <View style={{ width: '100%' }}>
                    <TurnstileWidget
                      resetKey={turnstileResetKey}
                      onToken={setTurnstileToken}
                    />
                  </View>
                ) : null}
                <TouchableOpacity
                  onPress={handleLogin}
                  disabled={loggingIn}
                  style={styles.gateBtn}
                >
                  {loggingIn ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.gateBtnText}>Masuk Konsol Admin</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
                  style={{ paddingVertical: 6 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.green }}>
                    Atau masuk lewat Halaman Login Utama →
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.tabsStrip}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 10, gap: 6 }}
            >
              {ADMIN_TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setTab(t.id)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text
                      style={[styles.tabPillText, active && styles.tabPillTextActive]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.green} />
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.body}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadData();
                  }}
                  colors={[COLORS.green]}
                />
              }
            >
              {/* 1. OVERVIEW */}
              {tab === 'overview' && overview?.kpi && (
                <>
                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{overview.kpi.total_members}</Text>
                      <Text style={styles.kpiLabel}>Total Member</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{overview.kpi.active_partners}</Text>
                      <Text style={styles.kpiLabel}>Mitra Aktif</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                        {overview.kpi.active_offers}
                      </Text>
                      <Text style={styles.kpiLabel}>Program Aktif</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.amber700 }]}>
                        {overview.kpi.pending_review_offers}
                      </Text>
                      <Text style={styles.kpiLabel}>Antrean Review</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{overview.kpi.redeemed_count}</Text>
                      <Text style={styles.kpiLabel}>Voucher Terpakai</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.rose600 }]}>
                        {overview.kpi.open_tickets_count}
                      </Text>
                      <Text style={styles.kpiLabel}>Tiket Terbuka</Text>
                    </View>
                  </View>

                  {(overview.operational_status || []).length > 0 && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Status Layanan Operasional</Text>
                      {overview.operational_status!.map((s) => (
                        <View key={s.key} style={styles.rowBetween}>
                          <Text style={styles.rowTitle}>{s.label}</Text>
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color:
                                  s.status === 'normal'
                                    ? COLORS.green
                                    : COLORS.amber700,
                              },
                            ]}
                          >
                            {s.status.toUpperCase()}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* 2. BANNERS */}
              {tab === 'banners' && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowAddBanner((v) => !v)}
                    style={styles.addBtn}
                  >
                    <Plus size={15} color="#FFFFFF" />
                    <Text style={styles.gateBtnText}>Tambah Banner Beranda</Text>
                  </TouchableOpacity>

                  {showAddBanner && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Banner Baru</Text>
                      <TextInput
                        value={banTitle}
                        onChangeText={setBanTitle}
                        placeholder="Judul Banner"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={banSub}
                        onChangeText={setBanSub}
                        placeholder="Subjudul (opsional)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={banLink}
                        onChangeText={setBanLink}
                        placeholder="Link Tujuan (mis. /category/fun)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={banImgUrl}
                        onChangeText={setBanImgUrl}
                        placeholder="URL Gambar (/images/ayam-geprek.jpg)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(['emerald', 'purple', 'amber', 'blue'] as const).map((tc) => (
                          <TouchableOpacity
                            key={tc}
                            onPress={() => setBanTheme(tc)}
                            style={[
                              styles.miniChip,
                              banTheme === tc && styles.miniChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniChipText,
                                banTheme === tc && { color: '#FFFFFF' },
                              ]}
                            >
                              {tc}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <TouchableOpacity
                        onPress={createBanner}
                        disabled={savingBanner}
                        style={styles.gateBtn}
                      >
                        <Text style={styles.gateBtnText}>Simpan Banner</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.card}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <ImageIcon size={16} color={COLORS.green} />
                      <Text style={styles.cardTitle}>
                        Daftar Banner Beranda ({banners.length})
                      </Text>
                    </View>
                    {banners.map((b) => (
                      <View key={b.id} style={styles.listRow}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.rowTitle, { flex: 1 }]}>
                            #{b.sort_order} {b.title}
                          </Text>
                          <TouchableOpacity
                            onPress={() => removeBanner(b.id)}
                            hitSlop={6}
                          >
                            <Trash2 size={15} color={COLORS.rose600} />
                          </TouchableOpacity>
                        </View>
                        <Text style={styles.rowMeta}>
                          Mode: {b.display_mode} • Tema: {b.theme_color} • Link:{' '}
                          {b.link_url}
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {(
                            [
                              { f: 'is_active', lbl: b.is_active ? 'Aktif' : 'Nonaktif' },
                              { f: 'show_on_mobile', lbl: 'Guest Mobile' },
                              { f: 'show_on_member_mobile', lbl: 'Member Mobile' },
                              { f: 'show_on_desktop', lbl: 'Desktop' },
                            ] as const
                          ).map((tg) => {
                            const on = b[tg.f];
                            return (
                              <TouchableOpacity
                                key={tg.f}
                                onPress={() => toggleBannerField(b, tg.f)}
                                style={[
                                  styles.miniChip,
                                  on && styles.miniChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.miniChipText,
                                    on && { color: '#FFFFFF' },
                                  ]}
                                >
                                  {tg.lbl}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* 3. OFFERS MODERATION */}
              {tab === 'offers' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Moderasi Program Penawaran ({offers.length})
                  </Text>
                  {offers.map((o) => (
                    <View key={o.id} style={styles.listRow}>
                      <Text style={styles.rowTitle}>{o.title}</Text>
                      <Text style={styles.rowMeta}>
                        {o.partner?.name} • Kuota {o.quota_remaining}/{o.quota_total} •
                        Status: {o.status.toUpperCase()}
                      </Text>
                      <View style={styles.actionRow}>
                        {o.status !== 'active' && (
                          <TouchableOpacity
                            onPress={() => moderateOffer(o.id, 'approve_publish')}
                            style={styles.approveBtn}
                          >
                            <Text style={styles.approveText}>Setujui & Tayang</Text>
                          </TouchableOpacity>
                        )}
                        {o.status !== 'revision' && (
                          <TouchableOpacity
                            onPress={() => moderateOffer(o.id, 'request_revision')}
                            style={styles.reviseBtn}
                          >
                            <Text style={styles.reviseText}>Minta Revisi</Text>
                          </TouchableOpacity>
                        )}
                        {o.status === 'active' && (
                          <TouchableOpacity
                            onPress={() => moderateOffer(o.id, 'pause')}
                            style={styles.reviseBtn}
                          >
                            <Text style={styles.reviseText}>Jeda</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 4. CATEGORIES */}
              {tab === 'categories' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Aktivasi Kategori Ekosistem</Text>
                  {categories.map((c) => {
                    const active = c.status === 'active';
                    return (
                      <View key={c.id} style={[styles.listRow, styles.rowBetween]}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowTitle}>{c.name}</Text>
                          <Text style={styles.rowMeta}>{c.tagline}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => toggleCategory(c)}
                          style={[
                            styles.approveBtn,
                            !active && { backgroundColor: COLORS.slate700 },
                          ]}
                        >
                          <Text style={styles.approveText}>
                            {active ? 'AKTIF' : 'SEGERA HADIR'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* 5. PARTNERS */}
              {tab === 'partners' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Verifikasi & Kelola Mitra ({partners.length})
                  </Text>
                  {partners.map((p) => (
                    <View key={p.id} style={styles.listRow}>
                      <Text style={styles.rowTitle}>{p.name}</Text>
                      <Text style={styles.rowMeta}>
                        {p.business_type} • {p.offers_count ?? 0} program • Status:{' '}
                        {(p.status || 'active').toUpperCase()}
                      </Text>
                      <View style={styles.actionRow}>
                        {p.status !== 'active' && (
                          <TouchableOpacity
                            onPress={() => setPartnerStatus(p.id, 'active')}
                            style={styles.approveBtn}
                          >
                            <Text style={styles.approveText}>Aktifkan</Text>
                          </TouchableOpacity>
                        )}
                        {p.status !== 'suspended' && (
                          <TouchableOpacity
                            onPress={() => setPartnerStatus(p.id, 'suspended')}
                            style={styles.dangerBtn}
                          >
                            <Text style={styles.dangerText}>Tangguhkan</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 6. MEMBERS */}
              {tab === 'members' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Kelola Member ({filteredMembers.length})
                  </Text>
                  <TextInput
                    value={memberSearch}
                    onChangeText={setMemberSearch}
                    placeholder="Cari nama, nomor member, HP, atau email..."
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                  {filteredMembers.slice(0, 40).map((m) => (
                    <View key={m.id} style={styles.listRow}>
                      <Text style={styles.rowTitle}>
                        {m.name} ({m.member_number})
                      </Text>
                      <Text style={styles.rowMeta}>
                        {m.city} • {m.phone || m.email} • Voucher:{' '}
                        {m.redeemed_vouchers_count}/{m.vouchers_count} • Status:{' '}
                        {m.account_status.toUpperCase()}
                      </Text>
                      <View style={styles.actionRow}>
                        {(['active', 'restricted', 'suspended'] as const).map((st) => (
                          <TouchableOpacity
                            key={st}
                            onPress={() => setMemberStatus(m.id, st)}
                            style={[
                              styles.miniChip,
                              m.account_status === st && styles.miniChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniChipText,
                                m.account_status === st && { color: '#FFFFFF' },
                              ]}
                            >
                              {st}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 7. VOUCHERS */}
              {tab === 'vouchers' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Monitoring Voucher ({vouchers.length})
                  </Text>
                  {vouchers.slice(0, 40).map((v) => (
                    <View key={v.id} style={[styles.listRow, styles.rowBetween]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>
                          {v.voucher_code} • {v.status.toUpperCase()}
                        </Text>
                        <Text style={styles.rowMeta}>
                          {v.user?.name} → {v.offer?.title} ({v.partner?.name})
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => toggleVoucherFlag(v)}
                        style={[
                          styles.miniChip,
                          v.is_flagged && {
                            backgroundColor: COLORS.rose600,
                            borderColor: COLORS.rose600,
                          },
                        ]}
                      >
                        <Flag
                          size={12}
                          color={v.is_flagged ? '#FFFFFF' : COLORS.slate600}
                        />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* 8. SUPPORT TICKETS & FEEDBACK */}
              {tab === 'support' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Tiket Pengaduan ({tickets.length})
                    </Text>
                    {tickets.map((tk) => (
                      <View key={tk.id} style={styles.listRow}>
                        <Text style={styles.rowTitle}>
                          {tk.subject} • [{tk.status.toUpperCase()}]
                        </Text>
                        <Text style={styles.rowMeta}>
                          {tk.user?.name} • {tk.message}
                        </Text>
                        <TextInput
                          value={ticketReplies[tk.id] ?? tk.response_note ?? ''}
                          onChangeText={(v) =>
                            setTicketReplies((p) => ({ ...p, [tk.id]: v }))
                          }
                          placeholder="Tulis tanggapan admin..."
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <View style={styles.actionRow}>
                          <TouchableOpacity
                            onPress={() => updateTicket(tk, 'in_progress')}
                            style={styles.reviseBtn}
                          >
                            <Text style={styles.reviseText}>Diproses</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => updateTicket(tk, 'resolved')}
                            style={styles.approveBtn}
                          >
                            <Send size={11} color="#FFFFFF" />
                            <Text style={styles.approveText}>Selesaikan</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Masukan & Saran Pengguna ({feedbacks.length})
                    </Text>
                    {feedbacks.slice(0, 25).map((fb) => (
                      <View key={fb.id} style={styles.listRow}>
                        <Text style={styles.rowTitle}>
                          [{fb.category.toUpperCase()}] ★ {fb.rating ?? '-'} •{' '}
                          {fb.status.toUpperCase()}
                        </Text>
                        <Text style={styles.rowMeta}>{fb.message}</Text>
                        <TextInput
                          value={feedbackNotes[fb.id] ?? fb.admin_note ?? ''}
                          onChangeText={(v) =>
                            setFeedbackNotes((p) => ({ ...p, [fb.id]: v }))
                          }
                          placeholder="Catatan tindak lanjut admin..."
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {(['new', 'reviewed', 'planned', 'done'] as const).map((st) => (
                            <TouchableOpacity
                              key={st}
                              onPress={() => updateFeedback(fb, st)}
                              style={[
                                styles.miniChip,
                                fb.status === st && styles.miniChipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniChipText,
                                  fb.status === st && { color: '#FFFFFF' },
                                ]}
                              >
                                {st}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* 9. ROLES & AUDIT LOG */}
              {tab === 'analytics' && <MobileAdminAnalyticsPanel />}

              {tab === 'users' && <MobileAdminUsersPanel />}

              {tab === 'features' && <MobileAdminFeatureFlagsPanel />}

              {tab === 'syslogs' && <MobileAdminSystemLogsPanel />}

              {tab === 'audit' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Matriks Peran & Hak Akses</Text>
                    {rolesMatrix.map((rm) => (
                      <View key={rm.role} style={styles.listRow}>
                        <Text style={styles.rowTitle}>
                          {rm.label} ({rm.users_count} akun)
                        </Text>
                        <Text style={styles.rowMeta}>{rm.scope}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Audit Log Terbaru ({auditLogs.length})
                    </Text>
                    {auditLogs.slice(0, 35).map((al) => (
                      <View key={al.id} style={styles.listRow}>
                        <Text style={styles.rowTitle}>{al.action}</Text>
                        <Text style={styles.rowMeta}>
                          {al.actor?.name || 'System'} • {al.entity_type} #{al.entity_id}{' '}
                          • {formatDateTimeId(al.created_at)}
                        </Text>
                        {!!al.reason && (
                          <Text style={styles.rowMeta}>{al.reason}</Text>
                        )}
                      </View>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  headerSub: { color: '#CBD5E1', fontSize: 11 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gateWrap: { padding: 20, justifyContent: 'center', flexGrow: 1 },
  gateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  gateTitle: { fontSize: 17, fontWeight: '900', color: COLORS.slate900 },
  gateSub: { fontSize: 12.5, color: COLORS.slate500, textAlign: 'center' },
  gateBtn: {
    width: '100%',
    backgroundColor: COLORS.forest,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  addBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  gateBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },

  tabsStrip: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingVertical: 8,
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.slate100,
  },
  tabPillActive: { backgroundColor: COLORS.forest },
  tabPillText: { fontSize: 12, fontWeight: '800', color: COLORS.slate600 },
  tabPillTextActive: { color: '#FFFFFF' },

  body: { padding: 14, gap: 12, paddingBottom: 40 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  kpiVal: { fontSize: 21, fontWeight: '900', color: COLORS.slate900 },
  kpiLabel: { fontSize: 11, color: COLORS.slate500, fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  listRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  rowMeta: { fontSize: 11.5, color: COLORS.slate500, lineHeight: 16 },
  statusPillText: { fontSize: 11.5, fontWeight: '800' },
  input: {
    width: '100%',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: COLORS.slate900,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  approveBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  approveText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  reviseBtn: {
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  reviseText: { color: COLORS.amber700, fontSize: 11.5, fontWeight: '800' },
  dangerBtn: {
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose500,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  dangerText: { color: COLORS.rose600, fontSize: 11.5, fontWeight: '800' },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  miniChipActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  miniChipText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
});
