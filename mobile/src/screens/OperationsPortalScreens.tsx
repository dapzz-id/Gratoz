import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import type { RootStackParamList } from '../navigation/types';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BarChart3,
  Megaphone,
  Plus,
  Send,
  TrendingUp,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { GratozLogo } from '../components/GratozLogo';
import { NotFoundView } from '../components/NotFoundView';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';
import type {
  MarketingCampaign,
  PartnerProspect,
  StrategicDecision,
} from '../types/gratoz';
import { formatRupiah } from '../utils/format';

interface ManagementOverviewResponse {
  kpi: {
    total_members: number;
    active_partners: number;
    total_claims: number;
    redeemed_count: number;
    redemption_rate: number;
    voluntary_upsell_total: number;
    estimated_benefit_value?: number;
  };
  category_performance: Array<{
    id: number;
    slug: string;
    name: string;
    partners_count?: number;
    claims_count: number;
    redeemed_count: number;
    redemption_rate: number;
  }>;
  city_growth: Array<{
    city: string;
    partners_count: number;
    branches_count: number;
    claims_count: number;
    redeemed_count: number;
  }>;
  top_partners: Array<{
    id: number;
    name: string;
    vouchers_count: number;
    redeemed_count: number;
    upsell_total: number;
    rating: number;
  }>;
  decisions: StrategicDecision[];
}

interface MarketingOverviewData {
  kpi: {
    total_prospects: number;
    negotiating_count: number;
    ready_to_activate: number;
    active_partners: number;
    active_campaigns: number;
    covered_cities: number;
    total_members?: number;
    redeemed_vouchers_30d?: number;
  };
  stage_counts: Record<string, number>;
  prospects: PartnerProspect[];
  campaigns: MarketingCampaign[];
  city_coverage: Array<{
    city: string;
    partners_count: number;
    branches_count: number;
  }>;
  partner_relations: Array<{
    id: number;
    name: string;
    business_type: string;
    category_focus: string;
    status: string;
    active_offers_count: number;
    total_claims_count: number;
    redeemed_count: number;
  }>;
}

const STAGES: PartnerProspect['stage'][] = [
  'prospek',
  'dihubungi',
  'negosiasi',
  'siap_aktif',
  'ditolak',
];

export function MarketingPortalScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading, loginWithPassword } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'prospects' | 'partners' | 'campaigns'>(
    'overview'
  );
  const [data, setData] = useState<MarketingOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Inline Login State
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Add Prospect Form
  const [showAddProspect, setShowAddProspect] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizCity, setBizCity] = useState('Bekasi');
  const [bizCat, setBizCat] = useState<'food' | 'fun'>('food');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [savingProspect, setSavingProspect] = useState(false);

  // Add Campaign Form
  const [showAddCampaign, setShowAddCampaign] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campTarget, setCampTarget] = useState('500');
  const [campChannel, setCampChannel] = useState<
    'app_banner' | 'community' | 'merchant_promo' | 'referral'
  >('app_banner');
  const [savingCamp, setSavingCamp] = useState(false);

  const authorized = Boolean(
    user && (user.role === 'marketing' || user.role === 'admin' || user.role === 'superadmin')
  );

  const load = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiRequest<MarketingOverviewData>(
        '/operations/marketing/overview'
      );
      setData(res);
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal memuat Portal Marketing.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogin = async () => {
    if (!email.trim() || !pass) return;
    setLoggingIn(true);
    try {
      const logged = await loginWithPassword(email.trim(), pass);
      showToast(`Masuk sebagai ${logged.name}`, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Login Marketing gagal.', 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  const createProspect = async () => {
    if (!bizName.trim() || !contactName.trim()) {
      showToast('Lengkapi nama usaha dan nama kontak.', 'error');
      return;
    }
    setSavingProspect(true);
    try {
      const res = await apiRequest<{ message: string }>(
        '/operations/marketing/prospects',
        {
          method: 'POST',
          body: JSON.stringify({
            business_name: bizName.trim(),
            category_slug: bizCat,
            city: bizCity.trim() || 'Bekasi',
            contact_name: contactName.trim(),
            contact_phone: contactPhone.trim() || null,
            estimated_monthly_quota: 150,
          }),
        }
      );
      showToast(res.message, 'success');
      setBizName('');
      setContactName('');
      setContactPhone('');
      setShowAddProspect(false);
      load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah prospek.', 'error');
    } finally {
      setSavingProspect(false);
    }
  };

  const advanceProspectStage = async (p: PartnerProspect) => {
    const idx = STAGES.indexOf(p.stage);
    const nextStage = STAGES[(idx + 1) % STAGES.length];
    try {
      const res = await apiRequest<{ message: string }>(
        `/operations/marketing/prospects/${p.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ stage: nextStage }),
        }
      );
      showToast(`${p.business_name} → ${nextStage.toUpperCase()} (${res.message})`, 'success');
      load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui prospek.', 'error');
    }
  };

  const createCampaign = async () => {
    if (!campTitle.trim()) {
      showToast('Masukkan judul kampanye.', 'error');
      return;
    }
    setSavingCamp(true);
    try {
      const res = await apiRequest<{ message: string }>(
        '/operations/marketing/campaigns',
        {
          method: 'POST',
          body: JSON.stringify({
            title: campTitle.trim(),
            category_slug: 'all',
            channel: campChannel,
            target_claims: Math.max(10, Number(campTarget) || 500),
            status: 'active',
          }),
        }
      );
      showToast(res.message, 'success');
      setCampTitle('');
      setShowAddCampaign(false);
      load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal membuat kampanye.', 'error');
    } finally {
      setSavingCamp(false);
    }
  };

  const toggleCampaignStatus = async (c: MarketingCampaign) => {
    const next = c.status === 'active' ? 'paused' : 'active';
    try {
      const res = await apiRequest<{ message: string }>(
        `/operations/marketing/campaigns/${c.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: next }),
        }
      );
      showToast(res.message, 'success');
      load();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah status.', 'error');
    }
  };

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
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Marketing & Partnership</Text>
          <Text style={styles.sub}>Pipeline mitra, relasi aktif & kampanye</Text>
        </View>
        <GratozLogo dark mini />
      </LinearGradient>

      {!authorized ? (
        <ScrollView contentContainerStyle={styles.gateWrap}>
          <View style={styles.gateCard}>
            <Megaphone size={36} color={COLORS.green} />
            {user ? (
              <>
                <Text style={styles.gateTitle}>Akses Ditolak (Khusus Marketing)</Text>
                <Text style={styles.gateSub}>
                  Peran akun Anda saat ini ({user.role}) tidak memiliki izin untuk membuka Portal Marketing &amp; Partnership.
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Kembali ke Beranda</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.gateTitle}>Login Tim Marketing</Text>
                <Text style={styles.gateSub}>
                  Masuk dengan akun Marketing, Admin, atau Super Admin GRATOZ untuk mengelola akuisisi mitra &amp; kampanye.
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Masuk melalui Halaman Login</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.tabsBar}>
            {(
              [
                { id: 'overview', label: 'Ringkasan' },
                { id: 'prospects', label: `Prospek (${data?.prospects.length ?? 0})` },
                {
                  id: 'partners',
                  label: `Mitra (${data?.partner_relations.length ?? 0})`,
                },
                { id: 'campaigns', label: `Kampanye (${data?.campaigns.length ?? 0})` },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
                    load();
                  }}
                  colors={[COLORS.green]}
                />
              }
            >
              {tab === 'overview' && data && (
                <>
                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{data.kpi.total_prospects}</Text>
                      <Text style={styles.kpiLabel}>Total Prospek</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                        {data.kpi.active_partners}
                      </Text>
                      <Text style={styles.kpiLabel}>Mitra Aktif</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.amber700 }]}>
                        {data.kpi.ready_to_activate}
                      </Text>
                      <Text style={styles.kpiLabel}>Siap Aktif</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{data.kpi.active_campaigns}</Text>
                      <Text style={styles.kpiLabel}>Kampanye Aktif</Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Sebaran Kota Aktif ({data.city_coverage.length} Kota)
                    </Text>
                    {data.city_coverage.map((c) => (
                      <View key={c.city} style={styles.item}>
                        <Text style={styles.itemTitle}>{c.city}</Text>
                        <Text style={styles.itemMeta}>
                          {c.partners_count} mitra • {c.branches_count} cabang aktif
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {tab === 'prospects' && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowAddProspect((v) => !v)}
                    style={styles.addHeaderBtn}
                  >
                    <Plus size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Tambah Prospek Mitra</Text>
                  </TouchableOpacity>

                  {showAddProspect && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Prospek Mitra Baru</Text>
                      <TextInput
                        value={bizName}
                        onChangeText={setBizName}
                        placeholder="Nama Usaha"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {(['food', 'fun'] as const).map((cat) => (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => setBizCat(cat)}
                            style={[
                              styles.smallPill,
                              bizCat === cat && styles.smallPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.smallPillText,
                                bizCat === cat && { color: '#FFFFFF' },
                              ]}
                            >
                              GRATOZ {cat.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <TextInput
                        value={bizCity}
                        onChangeText={setBizCity}
                        placeholder="Kota"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={contactName}
                        onChangeText={setContactName}
                        placeholder="Nama Pemilik / PIC"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={contactPhone}
                        onChangeText={setContactPhone}
                        placeholder="No. WhatsApp PIC"
                        placeholderTextColor={COLORS.slate400}
                        keyboardType="phone-pad"
                        style={styles.input}
                      />
                      <TouchableOpacity
                        onPress={createProspect}
                        disabled={savingProspect}
                        style={styles.primaryBtn}
                      >
                        <Text style={styles.primaryBtnText}>Simpan Prospek</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Pipeline Prospek</Text>
                    {(data?.prospects || []).map((p) => (
                      <View key={p.id} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle}>{p.business_name}</Text>
                          <Text style={styles.itemMeta}>
                            {p.city} • {p.category_slug.toUpperCase()} • PIC:{' '}
                            {p.contact_name}
                          </Text>
                          <Text style={styles.itemMeta}>
                            Est. {p.estimated_monthly_quota} voucher/bln
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => advanceProspectStage(p)}
                          style={styles.stageChip}
                        >
                          <Text style={styles.stageChipText}>
                            {p.stage.toUpperCase()} ↻
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {tab === 'partners' && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Relasi Mitra Aktif</Text>
                  {(data?.partner_relations || []).map((pr) => (
                    <View key={pr.id} style={styles.item}>
                      <Text style={styles.itemTitle}>{pr.name}</Text>
                      <Text style={styles.itemMeta}>
                        {pr.business_type} • {pr.active_offers_count} program aktif •{' '}
                        {pr.redeemed_count}/{pr.total_claims_count} voucher ditebus
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {tab === 'campaigns' && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowAddCampaign((v) => !v)}
                    style={styles.addHeaderBtn}
                  >
                    <Plus size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Buat Kampanye Baru</Text>
                  </TouchableOpacity>

                  {showAddCampaign && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Kampanye Promosi Baru</Text>
                      <TextInput
                        value={campTitle}
                        onChangeText={setCampTitle}
                        placeholder="Judul Kampanye"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={campTarget}
                        onChangeText={setCampTarget}
                        placeholder="Target Klaim"
                        placeholderTextColor={COLORS.slate400}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {(
                          [
                            'app_banner',
                            'community',
                            'merchant_promo',
                            'referral',
                          ] as const
                        ).map((ch) => (
                          <TouchableOpacity
                            key={ch}
                            onPress={() => setCampChannel(ch)}
                            style={[
                              styles.smallPill,
                              campChannel === ch && styles.smallPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.smallPillText,
                                campChannel === ch && { color: '#FFFFFF' },
                              ]}
                            >
                              {ch}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <TouchableOpacity
                        onPress={createCampaign}
                        disabled={savingCamp}
                        style={styles.primaryBtn}
                      >
                        <Text style={styles.primaryBtnText}>Luncurkan Kampanye</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Daftar Kampanye</Text>
                    {(data?.campaigns || []).map((c) => (
                      <View key={c.id} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle}>{c.title}</Text>
                          <Text style={styles.itemMeta}>
                            {c.channel} • {c.achieved_claims}/{c.target_claims} klaim
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => toggleCampaignStatus(c)}
                          style={styles.stageChip}
                        >
                          <Text style={styles.stageChipText}>
                            {c.status.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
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

interface EconomyData {
  kpi?: {
    total_free_benefit_value?: number;
    total_voluntary_upsell?: number;
    total_economic_impact?: number;
    avg_benefit_per_claim?: number;
  };
}

interface GrowthData {
  kpi?: {
    total_members?: number;
    new_members_period?: number;
    active_cities?: number;
    retention_rate?: number;
  };
}

export function ManagementPortalScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading, loginWithPassword } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'growth' | 'economy' | 'decisions'>(
    'overview'
  );
  const [range, setRange] = useState<'all' | '7d' | '30d' | '3m'>('all');
  const [data, setData] = useState<ManagementOverviewResponse | null>(null);
  const [growth, setGrowth] = useState<GrowthData | null>(null);
  const [economy, setEconomy] = useState<EconomyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Login
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // New Strategic Decision
  const [decTitle, setDecTitle] = useState('');
  const [decRegion, setDecRegion] = useState('Jabodetabek');
  const [decType, setDecType] =
    useState<StrategicDecision['decision_type']>('expansion');
  const [decSummary, setDecSummary] = useState('');
  const [savingDec, setSavingDec] = useState(false);

  const authorized = Boolean(
    user && (user.role === 'management' || user.role === 'admin' || user.role === 'superadmin')
  );

  const load = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ov, gr, ec] = await Promise.all([
        apiRequest<ManagementOverviewResponse>(
          `/operations/management/overview?range=${range}`
        ),
        apiRequest<GrowthData>(`/operations/management/growth?range=${range}`).catch(
          () => null
        ),
        apiRequest<EconomyData>(
          `/operations/management/economy?range=${range}`
        ).catch(() => null),
      ]);
      setData(ov);
      setGrowth(gr);
      setEconomy(ec);
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal memuat Executive Management.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, range, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogin = async () => {
    if (!email.trim() || !pass) return;
    setLoggingIn(true);
    try {
      const logged = await loginWithPassword(email.trim(), pass);
      showToast(`Masuk sebagai ${logged.name}`, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Login Management gagal.', 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  const submitDecision = async () => {
    if (!decTitle.trim() || !decSummary.trim()) {
      showToast('Lengkapi judul dan ringkasan keputusan strategis.', 'error');
      return;
    }
    setSavingDec(true);
    try {
      const res = await apiRequest<{ message: string }>(
        '/operations/management/decisions',
        {
          method: 'POST',
          body: JSON.stringify({
            title: decTitle.trim(),
            decision_type: decType,
            target_region: decRegion.trim() || 'Nasional',
            summary: decSummary.trim(),
          }),
        }
      );
      showToast(res.message || 'Keputusan strategis dicatat.', 'success');
      setDecTitle('');
      setDecSummary('');
      load();
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal menyimpan keputusan.',
        'error'
      );
    } finally {
      setSavingDec(false);
    }
  };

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
        colors={['#044B2F', '#065F3B', '#0B7A4B']}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Executive Management</Text>
          <Text style={styles.sub}>Analitik eksekutif, ekonomi & strategi</Text>
        </View>
        <GratozLogo dark mini />
      </LinearGradient>

      {!authorized ? (
        <ScrollView contentContainerStyle={styles.gateWrap}>
          <View style={styles.gateCard}>
            <BarChart3 size={36} color={COLORS.green} />
            {user ? (
              <>
                <Text style={styles.gateTitle}>Akses Ditolak (Khusus Management)</Text>
                <Text style={styles.gateSub}>
                  Peran akun Anda saat ini ({user.role}) tidak memiliki izin untuk membuka Portal Executive Management.
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Kembali ke Beranda</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.gateTitle}>Login Executive Management</Text>
                <Text style={styles.gateSub}>
                  Masuk dengan akun Management, Admin, atau Super Admin untuk memantau KPI eksekutif &amp; strategi.
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Auth', { initialMode: 'login' })}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Masuk melalui Halaman Login</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.tabsBar}>
            {(
              [
                { id: 'overview', label: 'KPI Utama' },
                { id: 'growth', label: 'Pertumbuhan' },
                { id: 'economy', label: 'Ekonomi' },
                { id: 'decisions', label: 'Strategi' },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
                    load();
                  }}
                  colors={[COLORS.green]}
                />
              }
            >
              {/* Time Range Filter */}
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: '7d', label: '7 Hari' },
                    { id: '30d', label: '30 Hari' },
                    { id: '3m', label: '3 Bulan' },
                  ] as const
                ).map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    onPress={() => setRange(r.id)}
                    style={[
                      styles.smallPill,
                      range === r.id && styles.smallPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.smallPillText,
                        range === r.id && { color: '#FFFFFF' },
                      ]}
                    >
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {tab === 'overview' && data && (
                <>
                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>{data.kpi.total_members}</Text>
                      <Text style={styles.kpiLabel}>Total Member</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                        {data.kpi.active_partners}
                      </Text>
                      <Text style={styles.kpiLabel}>Mitra Aktif</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiVal}>
                        {data.kpi.redeemed_count}/{data.kpi.total_claims}
                      </Text>
                      <Text style={styles.kpiLabel}>
                        Voucher Ditebus ({data.kpi.redemption_rate}%)
                      </Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text
                        numberOfLines={1}
                        style={[styles.kpiVal, { fontSize: 16, color: COLORS.forest }]}
                      >
                        {formatRupiah(
                          data.kpi.estimated_benefit_value ||
                            data.kpi.voluntary_upsell_total
                        )}
                      </Text>
                      <Text style={styles.kpiLabel}>Nilai Manfaat Member</Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Performa Lintas Kategori</Text>
                    {data.category_performance.map((cp) => (
                      <View key={cp.id} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle}>{cp.name}</Text>
                          <Text style={styles.itemMeta}>
                            {cp.partners_count ?? 0} mitra • {cp.redeemed_count}/
                            {cp.claims_count} voucher ditebus
                          </Text>
                        </View>
                        <View style={styles.stageChip}>
                          <Text style={styles.stageChipText}>
                            {cp.redemption_rate}%
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {tab === 'growth' && data && (
                <View style={styles.card}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TrendingUp size={17} color={COLORS.green} />
                    <Text style={styles.cardTitle}>Pertumbuhan Wilayah & Member</Text>
                  </View>
                  {growth?.kpi && (
                    <Text style={styles.itemMeta}>
                      Member Baru Periode Ini: {growth.kpi.new_members_period ?? 0} • Kota
                      Aktif: {growth.kpi.active_cities ?? data.city_growth.length}
                    </Text>
                  )}
                  {data.city_growth.map((cg) => (
                    <View key={cg.city} style={styles.item}>
                      <Text style={styles.itemTitle}>{cg.city}</Text>
                      <Text style={styles.itemMeta}>
                        {cg.partners_count} mitra • {cg.branches_count} cabang •{' '}
                        {cg.redeemed_count}/{cg.claims_count} klaim ditebus
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {tab === 'economy' && data && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Dampak Ekonomi Ekosistem</Text>
                  <View style={styles.item}>
                    <Text style={styles.itemMeta}>Estimasi Nilai Manfaat Gratis</Text>
                    <Text style={styles.itemTitle}>
                      {formatRupiah(
                        economy?.kpi?.total_free_benefit_value ??
                          data.kpi.estimated_benefit_value ??
                          0
                      )}
                    </Text>
                  </View>
                  <View style={styles.item}>
                    <Text style={styles.itemMeta}>Penjualan Tambahan Sukarela Mitra</Text>
                    <Text style={styles.itemTitle}>
                      {formatRupiah(
                        economy?.kpi?.total_voluntary_upsell ??
                          data.kpi.voluntary_upsell_total ??
                          0
                      )}
                    </Text>
                  </View>
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>
                    Mitra Berdampak Tertinggi
                  </Text>
                  {data.top_partners.map((tp) => (
                    <View key={tp.id} style={styles.item}>
                      <Text style={styles.itemTitle}>{tp.name}</Text>
                      <Text style={styles.itemMeta}>
                        {tp.redeemed_count}/{tp.vouchers_count} ditebus • Upsell{' '}
                        {formatRupiah(tp.upsell_total)} • ★ {tp.rating}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {tab === 'decisions' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Catat Keputusan Strategis</Text>
                    <TextInput
                      value={decTitle}
                      onChangeText={setDecTitle}
                      placeholder="Judul Keputusan (mis. Ekspansi FUN Bandung)"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {(
                        [
                          'expansion',
                          'category_activation',
                          'quality_policy',
                          'partnership_focus',
                        ] as const
                      ).map((dt) => (
                        <TouchableOpacity
                          key={dt}
                          onPress={() => setDecType(dt)}
                          style={[
                            styles.smallPill,
                            decType === dt && styles.smallPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.smallPillText,
                              decType === dt && { color: '#FFFFFF' },
                            ]}
                          >
                            {dt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      value={decRegion}
                      onChangeText={setDecRegion}
                      placeholder="Target Wilayah"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                    <TextInput
                      value={decSummary}
                      onChangeText={setDecSummary}
                      placeholder="Ringkasan arah kebijakan eksekutif..."
                      placeholderTextColor={COLORS.slate400}
                      multiline
                      textAlignVertical="top"
                      style={[styles.input, { minHeight: 82 }]}
                    />
                    <TouchableOpacity
                      onPress={submitDecision}
                      disabled={savingDec}
                      style={styles.primaryBtn}
                    >
                      <Send size={14} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Simpan Keputusan</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Log Keputusan Strategis ({data?.decisions.length ?? 0})
                    </Text>
                    {(data?.decisions || []).map((d) => (
                      <View key={d.id} style={styles.item}>
                        <Text style={styles.itemTitle}>{d.title}</Text>
                        <Text style={styles.itemMeta}>
                          {d.decision_type} • {d.target_region || 'Nasional'} •{' '}
                          {d.status.toUpperCase()}
                        </Text>
                        <Text style={styles.itemDesc}>{d.summary}</Text>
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
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '900' },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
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
  gateSub: {
    fontSize: 12.5,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 18,
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingHorizontal: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: { borderBottomColor: COLORS.green },
  tabText: { fontSize: 11.5, fontWeight: '700', color: COLORS.slate500 },
  tabTextActive: { color: COLORS.forest, fontWeight: '900' },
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
    gap: 9,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  item: { borderTopWidth: 1, borderTopColor: COLORS.slate100, paddingTop: 9, gap: 2 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    paddingTop: 9,
  },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  itemMeta: { fontSize: 11.5, color: COLORS.slate500, fontWeight: '600' },
  itemDesc: { fontSize: 12, color: COLORS.slate600, marginTop: 2, lineHeight: 17 },
  input: {
    width: '100%',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.slate900,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: COLORS.forest,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addHeaderBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 11,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  smallPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  smallPillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  smallPillText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  stageChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.emerald50,
  },
  stageChipText: { fontSize: 10.5, fontWeight: '900', color: COLORS.forest },
});
