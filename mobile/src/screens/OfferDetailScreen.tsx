import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  Users,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { EligibilityInfo, Offer, SlotAvailability, Voucher } from '../types/gratoz';
import { formatDateId, formatRupiah, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'OfferDetail'>;

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function OfferDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { slug } = route.params;

  const [offer, setOffer] = useState<Offer | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [reservationDate, setReservationDate] = useState(todayIso());
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [partySize, setPartySize] = useState(1);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [claiming, setClaiming] = useState(false);

  const loadDetail = useCallback(async () => {
    try {
      const res = await apiRequest<{
        offer: Offer;
        eligibility?: EligibilityInfo;
        slots?: SlotAvailability[];
      }>(`/offers/${slug}`);
      setOffer(res.offer);
      setEligibility(res.eligibility || null);
      if (res.offer.branches?.length) {
        setSelectedBranchId((prev) => prev || res.offer.branches[0].id);
      }
      if (res.slots) setSlots(res.slots);
      if (res.offer.available_slots?.length && !selectedSlot) {
        setSelectedSlot(res.offer.available_slots[0]);
      }
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat detail penawaran.', 'error');
    } finally {
      setLoading(false);
    }
  }, [slug, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleFavorite = async () => {
    if (!offer) return;
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menyimpan favorit.', 'info');
      navigation.navigate('Auth', { initialMode: 'login' });
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/offers/${offer.id}/favorite`,
        { method: 'POST' }
      );
      setOffer({ ...offer, is_favorited: res.is_favorited });
      showToast(res.message, 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah favorit.', 'error');
    }
  };

  const handleClaim = async () => {
    if (!offer) return;
    if (!user) {
      showToast('Silakan masuk atau daftar cepat via OTP untuk klaim voucher.', 'info');
      navigation.navigate('Auth', { initialMode: 'login' });
      return;
    }
    if (!selectedBranchId) {
      showToast('Pilih cabang mitra terlebih dahulu.', 'error');
      return;
    }
    const needsSlot = offer.reservation_mode !== 'none';
    if (needsSlot && !selectedSlot) {
      showToast('Pilih slot waktu reservasi terlebih dahulu.', 'error');
      return;
    }

    setClaiming(true);
    try {
      const payload: Record<string, unknown> = {
        branch_id: selectedBranchId,
      };
      if (needsSlot) {
        payload.reservation_date = reservationDate;
        payload.reservation_slot = selectedSlot;
        payload.party_size = partySize;
      }
      const res = await apiRequest<{ voucher: Voucher; message: string }>(
        `/offers/${offer.id}/claim`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      showToast(res.message || 'Voucher berhasil diklaim!', 'success');
      navigation.replace('VoucherQr', { id: res.voucher.id });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengklaim voucher.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.green} />
      </View>
    );
  }

  if (!offer) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundText}>Penawaran tidak ditemukan.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backFallback}>
          <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isFun = offer.category?.slug === 'fun';
  const accent = isFun ? COLORS.violet600 : COLORS.green;
  const activeBranch =
    offer.branches?.find((b) => b.id === selectedBranchId) || offer.branches?.[0];
  const needsSlot = offer.reservation_mode !== 'none';
  const originalPrice = offer.original_price ?? 0;
  const dateChoices = [0, 1, 2, 3].map((offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label =
      offset === 0
        ? 'Hari Ini'
        : offset === 1
        ? 'Besok'
        : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
    return { iso, label };
  });

  const openMaps = () => {
    if (!activeBranch) return;
    const url =
      activeBranch.latitude && activeBranch.longitude
        ? `https://www.google.com/maps/search/?api=1&query=${activeBranch.latitude},${activeBranch.longitude}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${activeBranch.name} ${activeBranch.address}`
          )}`;
    Linking.openURL(url);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Hero image */}
        <View style={styles.heroWrap}>
          <Image
            source={resolveImageSource(offer.image_url, offer.category?.slug)}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.heroTop, { top: Math.max(insets.top + 8, 16) }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.circleBtn}>
              <ArrowLeft size={20} color="#0F172A" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleFavorite} style={styles.circleBtn}>
              <Heart
                size={20}
                color={offer.is_favorited ? COLORS.rose500 : '#0F172A'}
                fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.heroBottom}>
            <View style={styles.badgeRow}>
              <View style={[styles.pill, { backgroundColor: COLORS.gold }]}>
                <Text style={[styles.pillText, { color: COLORS.slate950 }]}>
                  {offer.badge_text}
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: accent }]}>
                <Text style={styles.pillText}>{offer.category?.name}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{offer.title}</Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* Partner card */}
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('PublicPartner', { slug: offer.partner.slug })
            }
            style={styles.card}
          >
            <View style={styles.partnerRow}>
              <View style={[styles.partnerIcon, { backgroundColor: isFun ? COLORS.violet50 : COLORS.greenLight }]}>
                <Store size={20} color={accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.partnerName}>{offer.partner.name}</Text>
                <View style={styles.inlineRow}>
                  <Star size={13} color={COLORS.amber400} fill={COLORS.amber400} />
                  <Text style={styles.partnerMeta}>
                    {offer.partner.rating?.toFixed(1)} ({offer.partner.review_count} ulasan) •{' '}
                    {offer.partner.business_type}
                  </Text>
                </View>
              </View>
              <Text style={[styles.linkText, { color: accent }]}>Profil →</Text>
            </View>
          </TouchableOpacity>

          {/* Benefit & Price Card */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionLabel}>MANFAAT UTAMA</Text>
                <Text style={[styles.benefitBig, { color: accent }]}>
                  {offer.benefit_label}
                </Text>
              </View>
              {!offer.requires_purchase && originalPrice > 0 && (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.strike}>{formatRupiah(originalPrice)}</Text>
                  <Text style={styles.freeBig}>Rp 0</Text>
                </View>
              )}
            </View>
            <View style={styles.complianceBox}>
              <ShieldCheck size={16} color={COLORS.green} />
              <Text style={styles.complianceText}>
                {offer.requires_purchase
                  ? offer.min_purchase_label
                  : 'GRATIS murni tanpa syarat pembelian menu lain. Pembelian tambahan di lokasi bersifat sukarela.'}
              </Text>
            </View>

            <View style={styles.quotaRow}>
              <View style={styles.quotaCell}>
                <Text style={styles.quotaVal}>{offer.quota_remaining}</Text>
                <Text style={styles.quotaKey}>Sisa Kuota</Text>
              </View>
              <View style={styles.quotaCell}>
                <Text style={styles.quotaVal}>{offer.quota_total}</Text>
                <Text style={styles.quotaKey}>Total Kuota</Text>
              </View>
              <View style={styles.quotaCell}>
                <Text style={styles.quotaVal}>{formatDateId(offer.ends_at)}</Text>
                <Text style={styles.quotaKey}>Berlaku s.d.</Text>
              </View>
            </View>
          </View>

          {/* Eligibility notice */}
          {eligibility && !eligibility.eligible && !eligibility.requires_login && (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>{eligibility.reason}</Text>
            </View>
          )}

          {/* Description */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Deskripsi</Text>
            <Text style={styles.bodyText}>{offer.description}</Text>
            {offer.terms?.length > 0 && (
              <>
                <Text style={[styles.cardTitle, { marginTop: 12 }]}>Syarat & Ketentuan</Text>
                {offer.terms.map((t, idx) => (
                  <View key={idx} style={styles.termRow}>
                    <CheckCircle2 size={14} color={accent} />
                    <Text style={styles.termText}>{t}</Text>
                  </View>
                ))}
              </>
            )}
          </View>

          {/* Branch selector */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Pilih Cabang Mitra</Text>
              {activeBranch && (
                <TouchableOpacity onPress={openMaps} style={styles.inlineRow}>
                  <ExternalLink size={13} color={accent} />
                  <Text style={[styles.linkText, { color: accent }]}>Buka Peta</Text>
                </TouchableOpacity>
              )}
            </View>
            {offer.branches?.map((br) => {
              const selected = br.id === selectedBranchId;
              return (
                <TouchableOpacity
                  key={br.id}
                  onPress={() => setSelectedBranchId(br.id)}
                  style={[
                    styles.branchItem,
                    selected && {
                      borderColor: accent,
                      backgroundColor: isFun ? COLORS.violet50 : COLORS.greenLight,
                    },
                  ]}
                >
                  <MapPin size={16} color={selected ? accent : COLORS.slate400} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.branchName}>{br.name}</Text>
                    <Text style={styles.branchAddr}>{br.address}</Text>
                    <Text style={styles.branchHours}>
                      {br.operating_hours} • {br.distance_km} km
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Reservation Slot Picker for FUN */}
          {needsSlot && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Reservasi Jadwal</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {dateChoices.map((dc) => {
                    const active = reservationDate === dc.iso;
                    return (
                      <TouchableOpacity
                        key={dc.iso}
                        onPress={() => setReservationDate(dc.iso)}
                        style={[
                          styles.slotChip,
                          active && { backgroundColor: accent, borderColor: accent },
                        ]}
                      >
                        <Calendar size={12} color={active ? '#FFFFFF' : COLORS.slate600} />
                        <Text style={[styles.slotText, active && { color: '#FFFFFF' }]}>
                          {dc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={[styles.sectionLabel, { marginTop: 8 }]}>PILIH JAM</Text>
              <View style={styles.slotGrid}>
                {(offer.available_slots || []).map((sl) => {
                  const info = slots.find((s) => s.slot === sl);
                  const active = selectedSlot === sl;
                  return (
                    <TouchableOpacity
                      key={sl}
                      onPress={() => setSelectedSlot(sl)}
                      style={[
                        styles.slotChip,
                        active && { backgroundColor: accent, borderColor: accent },
                      ]}
                    >
                      <Clock size={12} color={active ? '#FFFFFF' : COLORS.slate600} />
                      <Text style={[styles.slotText, active && { color: '#FFFFFF' }]}>
                        {sl}
                        {info ? ` (${info.remaining})` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.rowBetween, { marginTop: 10 }]}>
                <View style={styles.inlineRow}>
                  <Users size={15} color={COLORS.slate600} />
                  <Text style={styles.branchName}>Jumlah Orang</Text>
                </View>
                <View style={styles.qtyRow}>
                  <TouchableOpacity
                    onPress={() => setPartySize((p) => Math.max(1, p - 1))}
                    style={styles.qtyBtn}
                  >
                    <Text style={styles.qtyBtnText}>-</Text>
                  </TouchableOpacity>
                  <Text style={styles.qtyVal}>{partySize}</Text>
                  <TouchableOpacity
                    onPress={() => setPartySize((p) => Math.min(10, p + 1))}
                    style={styles.qtyBtn}
                  >
                    <Text style={styles.qtyBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom + 8, 16) },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.bottomHint}>Biaya Klaim</Text>
          <Text style={[styles.bottomPrice, { color: accent }]}>
            {offer.requires_purchase ? 'Sesuai Ketentuan' : 'GRATIS (Rp 0)'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleClaim}
          disabled={claiming || offer.quota_remaining <= 0}
          style={[
            styles.claimBtn,
            { backgroundColor: offer.quota_remaining <= 0 ? COLORS.slate300 : accent },
          ]}
        >
          {claiming ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ticket size={18} color="#FFFFFF" />
              <Text style={styles.claimBtnText}>
                {offer.quota_remaining <= 0
                  ? 'Kuota Habis'
                  : needsSlot
                  ? 'Reservasi & Klaim'
                  : 'Klaim Voucher Gratis'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notFoundText: { fontSize: 15, fontWeight: '700', color: COLORS.slate600 },
  backFallback: { backgroundColor: COLORS.green, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12 },
  heroWrap: { height: 270, backgroundColor: COLORS.slate800, justifyContent: 'flex-end' },
  heroTop: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  heroBottom: { padding: 16, gap: 8 },
  badgeRow: { flexDirection: 'row', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', lineHeight: 27 },

  content: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
    ...SHADOWS.xs,
  },
  partnerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  partnerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerName: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  partnerMeta: { fontSize: 11.5, color: COLORS.slate500 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  linkText: { fontSize: 12, fontWeight: '800' },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: COLORS.slate400, letterSpacing: 0.6 },
  benefitBig: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  strike: { fontSize: 12, color: COLORS.slate400, textDecorationLine: 'line-through', fontWeight: '600' },
  freeBig: { fontSize: 18, fontWeight: '900', color: COLORS.green },
  complianceBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.greenLight,
    padding: 11,
    borderRadius: 12,
    alignItems: 'flex-start',
  },
  complianceText: { flex: 1, fontSize: 11.5, color: COLORS.greenDark, fontWeight: '600', lineHeight: 16 },
  quotaRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    paddingTop: 10,
    marginTop: 2,
  },
  quotaCell: { flex: 1, alignItems: 'center' },
  quotaVal: { fontSize: 13.5, fontWeight: '900', color: COLORS.slate900 },
  quotaKey: { fontSize: 10.5, color: COLORS.slate500, marginTop: 1 },
  warnBox: {
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    borderRadius: 14,
    padding: 12,
  },
  warnText: { color: COLORS.amber700, fontSize: 12.5, fontWeight: '700' },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  bodyText: { fontSize: 13, color: COLORS.slate600, lineHeight: 20 },
  termRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  termText: { flex: 1, fontSize: 12.5, color: COLORS.slate600, lineHeight: 18 },
  branchItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  branchName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  branchAddr: { fontSize: 12, color: COLORS.slate600, marginTop: 1 },
  branchHours: { fontSize: 11, color: COLORS.slate500, marginTop: 3 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  slotText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: { fontSize: 18, fontWeight: '800', color: COLORS.slate800 },
  qtyVal: { fontSize: 15, fontWeight: '900', color: COLORS.slate900, minWidth: 20, textAlign: 'center' },

  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.lg,
  },
  bottomHint: { fontSize: 10.5, color: COLORS.slate500, fontWeight: '600' },
  bottomPrice: { fontSize: 15, fontWeight: '900' },
  claimBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
  },
  claimBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
