import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, BarChart3, Megaphone } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';
import type {
  MarketingCampaign,
  PartnerProspect,
  StrategicDecision,
} from '../types/gratoz';

export function MarketingPortalScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [prospects, setProspects] = useState<PartnerProspect[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [loading, setLoading] = useState(true);

  const authorized = user && (user.role === 'marketing' || user.role === 'admin' || user.role === 'management');

  const load = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      return;
    }
    try {
      const [pRes, cRes] = await Promise.all([
        apiRequest<{ prospects: PartnerProspect[] }>('/marketing/prospects'),
        apiRequest<{ campaigns: MarketingCampaign[] }>('/marketing/campaigns'),
      ]);
      setProspects(pRes.prospects || []);
      setCampaigns(cRes.campaigns || []);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat data marketing.', 'error');
    } finally {
      setLoading(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.funDark, COLORS.violet600]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Portal Marketing</Text>
          <Text style={styles.sub}>Prospek mitra & kampanye aktif</Text>
        </View>
      </LinearGradient>

      {!authorized ? (
        <View style={styles.center}>
          <Megaphone size={44} color={COLORS.slate300} />
          <Text style={styles.emptyTitle}>Akses Khusus Tim Marketing</Text>
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.violet600} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Prospek Mitra ({prospects.length})</Text>
            {prospects.map((p) => (
              <View key={p.id} style={styles.item}>
                <Text style={styles.itemTitle}>{p.business_name}</Text>
                <Text style={styles.itemMeta}>
                  {p.city} • {p.stage.toUpperCase()} • Est. {p.estimated_monthly_quota}/bln
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Kampanye ({campaigns.length})</Text>
            {campaigns.map((c) => (
              <View key={c.id} style={styles.item}>
                <Text style={styles.itemTitle}>{c.title}</Text>
                <Text style={styles.itemMeta}>
                  {c.channel} • {c.achieved_claims}/{c.target_claims} klaim ({c.status})
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

export function ManagementPortalScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [decisions, setDecisions] = useState<StrategicDecision[]>([]);
  const [loading, setLoading] = useState(true);

  const authorized = user && (user.role === 'management' || user.role === 'admin');

  useEffect(() => {
    if (!authorized) {
      setLoading(false);
      return;
    }
    apiRequest<{ decisions: StrategicDecision[] }>('/management/decisions')
      .then((res) => setDecisions(res.decisions || []))
      .catch((e: unknown) =>
        showToast(e instanceof Error ? e.message : 'Gagal memuat data.', 'error')
      )
      .finally(() => setLoading(false));
  }, [authorized, showToast]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.blue700, COLORS.blue600]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Portal Management</Text>
          <Text style={styles.sub}>Keputusan strategis & ekspansi</Text>
        </View>
      </LinearGradient>

      {!authorized ? (
        <View style={styles.center}>
          <BarChart3 size={44} color={COLORS.slate300} />
          <Text style={styles.emptyTitle}>Akses Khusus Management</Text>
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.blue600} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Keputusan Strategis ({decisions.length})</Text>
            {decisions.map((d) => (
              <View key={d.id} style={styles.item}>
                <Text style={styles.itemTitle}>{d.title}</Text>
                <Text style={styles.itemMeta}>
                  {d.decision_type} • {d.target_region || 'Nasional'} • {d.status.toUpperCase()}
                </Text>
                <Text style={styles.itemDesc}>{d.summary}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate700 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  item: { borderTopWidth: 1, borderTopColor: COLORS.slate100, paddingTop: 10, gap: 2 },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  itemMeta: { fontSize: 11.5, color: COLORS.slate500, fontWeight: '600' },
  itemDesc: { fontSize: 12, color: COLORS.slate600, marginTop: 3, lineHeight: 17 },
});
