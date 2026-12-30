import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Gift,
  Heart,
  Info,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Ticket,
  Users,
} from 'lucide-react-native';
import { ApiError, apiRequest, fetchLiveOfferStocks } from '../api/client';
import { MobileGlobalHeader } from '../components/MobileGlobalHeader';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { HeroBannerSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { WalletTopupModal } from '../components/WalletTopupModal';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import { getPlayIntegrityPayload } from '../lib/playIntegrity';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { EligibilityInfo, Offer, SlotAvailability, Voucher } from '../types/gratoz';
import { formatDateId, formatRupiah, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'OfferDetail'>;

/**
 * Exact 1:1 port of OfferDetailPage.tsx mobile layout
 */
export function OfferDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { user, userCoords, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { slug } = route.params;

  const [offer, setOffer] = useState<Offer | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityInfo | null>(null);
  const [slotAvailability, setSlotAvailability] = useState<SlotAvailability[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [partySize, setPartySize] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [syncedBalance, setSyncedBalance] = useState<number | null>(null);
  const claimFee = eligibility?.claim_fee ?? 0;
  const balance = syncedBalance ?? Number(user?.wallet_balance ?? 0);

  const syncLiveBalance = useCallback(async (): Promise<number> => {
    if (!user) return 0;
    try {
      const wRes = await apiRequest<{ wallet_balance: number }>('/wallet');
      if (typeof wRes.wallet_balance === 'number') {
        setSyncedBalance(wRes.wallet_balance);
        if (wRes.wallet_balance !== Number(user.wallet_balance ?? 0)) {
          void refreshUser();
        }
        return wRes.wallet_balance;
      }
    } catch {
      // Fallback to cached balance
    }
    return Number(user.wallet_balance ?? 0);
  }, [refreshUser, user]);

  useEffect(() => {
    if (!user?.id) {
      setSyncedBalance(null);
      return;
    }
    void syncLiveBalance();
  }, [user?.id, user?.wallet_balance]);

  const loadDetail = useCallback(async (forceRefresh = false) => {
    try {
      const qs = new URLSearchParams();
      qs.set('date', selectedDate);
      if (userCoords) {
        qs.set('lat', String(userCoords.lat));
        qs.set('lng', String(userCoords.lng));
      }

      const res = await apiRequest<{
        offer: Offer;
        eligibility?: EligibilityInfo;
        slot_availability?: SlotAvailability[];
      }>(`/offers/${slug}?${qs.toString()}`, { forceRefresh });

      setOffer(res.offer);
      setEligibility(res.eligibility || null);
      const avail = res.slot_availability || [];
      setSlotAvailability(avail);

      if (res.offer.branches?.length && !selectedBranchId) {
        setSelectedBranchId(res.offer.branches[0].id);
      }
      if (avail.length && !selectedSlot) {
        const first = avail.find((s) => s.remaining > 0);
        if (first) setSelectedSlot(first.slot);
      } else if (res.offer.available_slots?.length && !selectedSlot) {
        setSelectedSlot(res.offer.available_slots[0]);
      }
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Penawaran tidak ditemukan', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedBranchId, selectedDate, selectedSlot, showToast, slug, userCoords]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const liveOfferId = offer?.id ?? null;
  const syncOfferStock = useCallback(async () => {
    if (!liveOfferId) return;
    try {
      const stocks = await fetchLiveOfferStocks([liveOfferId]);
      const live = stocks.find((s) => s.id === liveOfferId);
      if (!live) return;
      setOffer((prev) =>
        prev && prev.id === liveOfferId
          ? {
              ...prev,
              quota_total: live.quota_total,
              quota_remaining: live.quota_remaining,
              claimed_new_count: live.claimed_new_count,
              claimed_returning_count: live.claimed_returning_count,
              status: live.status,
            }
          : prev
      );
    } catch {
      // ignore silent stock sync errors
    }
  }, [liveOfferId]);

  useFocusEffect(
    useCallback(() => {
      void syncOfferStock();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') {
          void syncOfferStock();
        }
      }, 15_000);
      return () => clearInterval(timer);
    }, [syncOfferStock])
  );

  const handleToggleFavorite = async () => {
    if (!offer) return;
    if (!user) {
      promptMobileAuth({
        reason: 'required',
        feature: 'Menyimpan Favorit',
      });
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offer.id}/toggle`,
        { method: 'POST' }
      );
      setOffer((prev) => (prev ? { ...prev, is_favorited: res.is_favorited } : prev));
      showToast(res.message, 'success');
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 401) return;
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  const executeClaim = async () => {
    if (!offer) return;
    setClaiming(true);
    try {
      const integrity = await getPlayIntegrityPayload('voucher_claim');
      const res = await apiRequest<{ message: string; voucher: Voucher }>(
        `/offers/${offer.id}/claim`,
        {
          method: 'POST',
          body: JSON.stringify({
            branch_id: selectedBranchId,
            reservation_date: offer.reservation_mode !== 'none' ? selectedDate : null,
            reservation_slot: offer.reservation_mode !== 'none' ? selectedSlot : null,
            party_size: partySize,
            confirmed_fee: claimFee,
            ...integrity,
          }),
        }
      );
      showToast(res.message, 'success');
      void refreshUser();
      navigation.replace('VoucherQr', { id: res.voucher.uid || res.voucher.id, justClaimed: true });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Klaim voucher gagal.', 'error');
      // The cached offer may carry an outdated fee or quota.
      if (e instanceof ApiError && e.status === 422) void loadDetail(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleClaim = async () => {
    if (!offer) return;
    if (!user) {
      promptMobileAuth({
        reason: 'required',
        feature: 'Membeli Tiket Voucher',
      });
      return;
    }

    const liveBalance = await syncLiveBalance();

    if (liveBalance < claimFee) {
      Alert.alert(
        'Saldo Gratoz Belum Mencukupi',
        `Harga 1 tiket voucher: ${formatRupiah(claimFee)}\nSaldo saat ini: ${formatRupiah(liveBalance)}\nKekurangan: ${formatRupiah(claimFee - liveBalance)}\n\nIsi Saldo Gratoz Anda terlebih dahulu (min. Rp 2.000 via QRIS).`,
        [
          { text: 'Nanti Saja', style: 'cancel' },
          { text: 'Top-up Saldo', onPress: () => setWalletOpen(true) },
        ],
      );
      return;
    }

    const branchLabel =
      offer.branches?.find((b) => b.id === selectedBranchId)?.name ||
      offer.partner?.name ||
      'Mitra GRATOZ';

    const summaryLines = [
      `Penawaran: ${offer.title}`,
      `Mitra: ${branchLabel}`,
      'Tiket: 1 Tiket Voucher (1 makanan/minuman/hiburan)',
      ...(offer.reservation_mode !== 'none'
        ? [`Jadwal: ${formatDateId(selectedDate)} • ${selectedSlot} (${partySize} org)`]
        : []),
      ...(claimFee > 0
        ? [
            `Harga Tiket: ${formatRupiah(claimFee)} (potong saldo)`,
            `Saldo Saat Ini: ${formatRupiah(liveBalance)}`,
            `Sisa Saldo: ${formatRupiah(liveBalance - claimFee)}`,
          ]
        : ['Biaya Klaim: GRATIS (Rp 0)']),
    ];

    Alert.alert(
      claimFee > 0 ? 'Konfirmasi Pembelian Tiket Voucher' : 'Konfirmasi Klaim Voucher',
      summaryLines.join('\n'),
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: claimFee > 0 ? `Beli • ${formatRupiah(claimFee)}` : 'Konfirmasi Klaim',
          onPress: () => {
            void executeClaim();
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.root}>
        <MobileGlobalHeader />
        <View style={{ padding: 14, gap: 12 }}>
          <HeroBannerSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      </View>
    );
  }

  if (!offer) {
    return (
      <View style={styles.root}>
        <MobileGlobalHeader />
        <View style={styles.center}>
          <Gift size={36} color={COLORS.slate400} />
          <Text style={styles.notFoundTitle}>Penawaran tidak ditemukan</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
            style={styles.backHomeBtn}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
              Kembali ke Beranda
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isFun = offer.category?.slug === 'fun';
  const accent = isFun ? COLORS.violet600 : COLORS.green;
  const activeBranch =
    offer.branches?.find((b) => b.id === selectedBranchId) || offer.branches?.[0];
  const needsSlot = offer.reservation_mode !== 'none';
  const dateChoices = [0, 1, 2, 3, 4].map((offset) => {
    const d = new Date(Date.now() + offset * 86400000);
    const iso = d.toISOString().slice(0, 10);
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
      <MobileGlobalHeader />

      <ScrollView
        contentContainerStyle={{ paddingBottom: 112 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadDetail(true);
            }}
            colors={[COLORS.green]}
            tintColor={COLORS.green}
          />
        }
      >
        {/* Hero Photo */}
        <View style={styles.heroWrap}>
          <Image
            source={resolveImageSource(offer.image_url, offer.category?.slug)}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroTopRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.circleWhiteBtn}
            >
              <ArrowLeft size={18} color={COLORS.slate900} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleToggleFavorite}
              style={styles.circleWhiteBtn}
            >
              <Heart
                size={18}
                color={offer.is_favorited ? COLORS.rose500 : COLORS.slate700}
                fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.heroBottom}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <View
                style={[
                  styles.heroPill,
                  {
                    backgroundColor: offer.requires_purchase
                      ? COLORS.amber500
                      : COLORS.green,
                  },
                ]}
              >
                <Text style={styles.heroPillText}>{offer.badge_text}</Text>
              </View>
              <View style={[styles.heroPill, { backgroundColor: accent }]}>
                <Text style={styles.heroPillText}>{offer.category?.name}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{offer.title}</Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('PublicPartner', { slug: offer.partner.slug })
              }
              style={styles.partnerInline}
            >
              <Text style={styles.partnerLinkText}>{offer.partner?.name}</Text>
              <Star size={12} color={COLORS.gold} fill={COLORS.gold} />
              <Text style={styles.partnerRatingText}>
                {offer.partner?.rating?.toFixed(1)} ({offer.partner?.review_count})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.content}>
          {/* 3-Col Summary Metrics matching OfferDetailPage.tsx */}
          <View style={styles.metricsGrid}>
            <View style={[styles.metricBox, styles.metricBoxGreen]}>
              <View style={styles.metricHead}>
                <Gift size={12} color={COLORS.green} />
                <Text style={styles.metricCaption}>Manfaat</Text>
              </View>
              <Text numberOfLines={2} style={styles.metricVal}>
                {offer.benefit_label}
              </Text>
              {!offer.requires_purchase && (offer.original_price ?? 0) > 0 && (
                <View style={styles.priceStrikeRow}>
                  <Text style={styles.strikeText}>
                    {formatRupiah(offer.original_price ?? 0)}
                  </Text>
                  <Text style={styles.freeZeroText}>Rp 0</Text>
                </View>
              )}
            </View>

            <View style={styles.metricBox}>
              <View style={styles.metricHead}>
                <Ticket size={12} color={COLORS.slate600} />
                <Text style={styles.metricCaption}>Sisa Kuota</Text>
              </View>
              <Text style={styles.metricVal}>
                {offer.quota_remaining} / {offer.quota_total}
              </Text>
            </View>

            <View style={styles.metricBox}>
              <View style={styles.metricHead}>
                <Calendar size={12} color={COLORS.slate600} />
                <Text style={styles.metricCaption}>Berlaku s.d</Text>
              </View>
              <Text style={styles.metricVal}>{formatDateId(offer.ends_at)}</Text>
            </View>
          </View>

          {/* Transparency Banner */}
          <View
            style={[
              styles.transparencyBox,
              offer.requires_purchase
                ? styles.transparencyAmber
                : styles.transparencyGreen,
            ]}
          >
            <ShieldCheck
              size={20}
              color={offer.requires_purchase ? COLORS.amber600 : COLORS.green}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.transparencyTitle}>
                {offer.requires_purchase
                  ? 'Transparansi Program BONUS / Pembelian'
                  : 'Jaminan Manfaat GRATIS GRATOZ'}
              </Text>
              <Text style={styles.transparencyBody}>
                {offer.purchase_requirement_note ||
                  'GRATIS murni tanpa syarat pembelian menu lain.'}
                {offer.admin_fee_amount > 0
                  ? ` • Biaya administrasi: ${formatRupiah(offer.admin_fee_amount)}.`
                  : ''}
              </Text>
              {!!offer.optional_upsell_note && (
                <Text style={styles.transparencyItalic}>
                  {offer.optional_upsell_note}
                </Text>
              )}
            </View>
          </View>

          {/* Claim & Branch Selection Card */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.upperLabel}>PENGAMBILAN MANFAAT</Text>
              {eligibility && (
                <View
                  style={[
                    styles.segmentPill,
                    {
                      backgroundColor:
                        eligibility.customer_segment === 'new_customer'
                          ? COLORS.emerald50
                          : COLORS.blue50,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          eligibility.customer_segment === 'new_customer'
                            ? COLORS.green
                            : COLORS.blue700,
                      },
                    ]}
                  >
                    {eligibility.customer_segment === 'new_customer'
                      ? 'Pelanggan Baru'
                      : 'Pelanggan Lama'}
                  </Text>
                </View>
              )}
            </View>

            {eligibility && !eligibility.eligible && !eligibility.requires_login && (
              <View style={styles.ineligibleBox}>
                <Text style={styles.ineligibleText}>{eligibility.reason}</Text>
              </View>
            )}

            {claimFee > 0 && (
              <Text style={styles.bodyText}>
                Biaya klaim {formatRupiah(claimFee)} per voucher dipotong dari saldo. Voucher berlaku{' '}
                {offer.reservation_mode !== 'none' ? 'sampai akhir hari reservasi' : 'maksimal 24 jam'}.
                Biaya kembali otomatis jika ditolak mitra, tidak kembali jika Anda membatalkan atau
                voucher kedaluwarsa.
              </Text>
            )}

            {/* Branch list */}
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Pilih Cabang Mitra</Text>
              {activeBranch && (
                <TouchableOpacity onPress={openMaps} style={styles.mapsChip}>
                  <Navigation size={11} color={accent} />
                  <Text style={[styles.mapsChipText, { color: accent }]}>
                    Buka Peta
                  </Text>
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
                      backgroundColor: isFun ? COLORS.violet50 : COLORS.emerald50,
                    },
                  ]}
                >
                  <MapPin size={15} color={selected ? accent : COLORS.slate400} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.branchName}>{br.name}</Text>
                    <Text style={styles.branchAddr}>{br.address}</Text>
                    <Text style={styles.branchMeta}>
                      {br.operating_hours} • {br.distance_km} km
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}

            {/* Reservation Slot Picker */}
            {needsSlot && (
              <View style={{ gap: 10, marginTop: 4 }}>
                <Text style={styles.cardTitle}>Pilih Tanggal & Slot Waktu</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {dateChoices.map((dc) => {
                    const active = selectedDate === dc.iso;
                    return (
                      <TouchableOpacity
                        key={dc.iso}
                        onPress={() => setSelectedDate(dc.iso)}
                        style={[
                          styles.slotChip,
                          active && { backgroundColor: accent, borderColor: accent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.slotChipText,
                            active && { color: '#FFFFFF' },
                          ]}
                        >
                          {dc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.slotsWrap}>
                  {(slotAvailability.length > 0
                    ? slotAvailability
                    : (offer.available_slots || []).map((s) => ({
                        slot: s,
                        capacity: offer.slot_capacity || 5,
                        booked: 0,
                        remaining: offer.slot_capacity || 5,
                      }))
                  ).map((sl) => {
                    const active = selectedSlot === sl.slot;
                    const full = sl.remaining <= 0;
                    return (
                      <TouchableOpacity
                        key={sl.slot}
                        disabled={full}
                        onPress={() => setSelectedSlot(sl.slot)}
                        style={[
                          styles.slotChip,
                          active && { backgroundColor: accent, borderColor: accent },
                          full && { opacity: 0.4 },
                        ]}
                      >
                        <Clock
                          size={12}
                          color={active ? '#FFFFFF' : COLORS.slate600}
                        />
                        <Text
                          style={[
                            styles.slotChipText,
                            active && { color: '#FFFFFF' },
                          ]}
                        >
                          {sl.slot} ({sl.remaining})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Users size={15} color={COLORS.slate600} />
                    <Text style={styles.branchName}>Jumlah Tamu</Text>
                  </View>
                  <View style={styles.qtyRow}>
                    <TouchableOpacity
                      onPress={() => setPartySize((p) => Math.max(1, p - 1))}
                      style={styles.qtyBtn}
                    >
                      <Text style={styles.qtyBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyNum}>{partySize}</Text>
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

          {activeBranch && (
            <PartnerMapCard
              partnerName={offer.partner?.name || 'Mitra GRATOZ'}
              branch={activeBranch}
              rating={offer.partner?.rating}
              reviewCount={offer.partner?.review_count}
            />
          )}

          {/* Offer Details Body Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Deskripsi</Text>
            <Text style={styles.bodyText}>{offer.description}</Text>

            <View style={styles.subInfoBox}>
              <Text style={styles.subInfoLabel}>Jam & Hari Berlaku</Text>
              <Text style={styles.subInfoVal}>
                {offer.operating_days || 'Setiap hari'} •{' '}
                {offer.time_window_label || 'Jam operasional'}
              </Text>
            </View>

            <View style={styles.subInfoBox}>
              <Text style={styles.subInfoLabel}>Sasaran & Batas Klaim</Text>
              <Text style={styles.subInfoVal}>
                {offer.target_audience === 'all'
                  ? 'Pelanggan Baru & Lama'
                  : offer.target_audience === 'new_customer'
                  ? 'Khusus Pelanggan Baru'
                  : 'Khusus Pelanggan Lama'}{' '}
                (Maks. {offer.claim_limit_per_member}x/program)
              </Text>
            </View>

            {offer.terms?.length > 0 && (
              <View style={{ gap: 5, marginTop: 4 }}>
                <Text style={styles.cardTitle}>Syarat & Ketentuan</Text>
                {offer.terms.map((t, idx) => (
                  <Text key={idx} style={styles.bodyText}>
                    {idx + 1}. {t}
                  </Text>
                ))}
              </View>
            )}

            {(offer.no_show_policy || offer.cancellation_policy) && (
              <View style={styles.funPolicyBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Info size={14} color="#4C1D95" />
                  <Text style={styles.funPolicyTitle}>
                    Kebijakan Reservasi & No-Show (GRATOZ FUN)
                  </Text>
                </View>
                {!!offer.no_show_policy && (
                  <Text style={styles.funPolicyText}>• No-Show: {offer.no_show_policy}</Text>
                )}
                {!!offer.cancellation_policy && (
                  <Text style={styles.funPolicyText}>
                    • Pembatalan: {offer.cancellation_policy}
                  </Text>
                )}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Sticky Claim Bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom + 8, 14) },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.bottomCaption}>
            {offer.requires_purchase ? 'Program Bonus' : 'Manfaat Gratis'}
          </Text>
          <Text style={[styles.bottomPrice, { color: accent }]}>
            {offer.requires_purchase
              ? offer.min_purchase_label
              : claimFee > 0
              ? `Biaya klaim ${formatRupiah(claimFee)}`
              : 'Rp 0 (Tanpa Syarat)'}
          </Text>
          {claimFee > 0 && (
            <Text style={styles.bottomCaption}>
              {user ? `Saldo Anda ${formatRupiah(balance)}` : 'Dipotong dari saldo'}
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={handleClaim}
          disabled={claiming || offer.quota_remaining <= 0}
          style={[
            styles.claimCta,
            {
              backgroundColor:
                offer.quota_remaining <= 0
                  ? COLORS.slate300
                  : isFun
                  ? COLORS.violet600
                  : COLORS.gold,
            },
          ]}
        >
          {claiming ? (
            <ActivityIndicator color={isFun ? '#FFFFFF' : COLORS.slate950} />
          ) : (
            <Text
              style={[
                styles.claimCtaText,
                { color: isFun ? '#FFFFFF' : COLORS.slate950 },
              ]}
            >
              {offer.quota_remaining <= 0
                ? 'Kuota Habis'
                : needsSlot
                ? 'Reservasi & Klaim'
                : claimFee > 0
                ? 'Klaim Voucher'
                : 'Ambil Voucher Gratis'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
      <WalletTopupModal
        visible={walletOpen}
        onClose={() => {
          setWalletOpen(false);
          void syncLiveBalance();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notFoundTitle: { fontSize: 17, fontWeight: '800', color: COLORS.slate900 },
  backHomeBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },

  heroWrap: { height: 228, backgroundColor: COLORS.slate800, justifyContent: 'space-between', padding: 14 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between' },
  circleWhiteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.xs,
  },
  heroBottom: { gap: 6 },
  heroPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7 },
  heroPillText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  heroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', lineHeight: 24 },
  partnerInline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  partnerLinkText: { color: '#ECFDF5', fontSize: 12.5, fontWeight: '700', textDecorationLine: 'underline' },
  partnerRatingText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },

  content: { padding: 14, gap: 12 },
  metricsGrid: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    justifyContent: 'space-between',
  },
  metricBoxGreen: {
    backgroundColor: COLORS.emerald50,
    borderColor: COLORS.emerald100,
  },
  metricHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metricCaption: { fontSize: 10, fontWeight: '600', color: COLORS.slate500 },
  metricVal: { fontSize: 12, fontWeight: '800', color: COLORS.slate900, marginTop: 4 },
  priceStrikeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 3 },
  strikeText: { fontSize: 9.5, color: COLORS.slate400, textDecorationLine: 'line-through' },
  freeZeroText: { fontSize: 11, fontWeight: '900', color: COLORS.green },

  transparencyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  transparencyGreen: {
    backgroundColor: '#ECFDF5',
    borderColor: COLORS.emerald200,
  },
  transparencyAmber: {
    backgroundColor: COLORS.amber50,
    borderColor: COLORS.amber200,
  },
  transparencyTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  transparencyBody: { fontSize: 12, color: COLORS.slate700, lineHeight: 17 },
  transparencyItalic: { fontSize: 11, fontStyle: 'italic', color: COLORS.slate500 },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 15,
    gap: 10,
    ...SHADOWS.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  upperLabel: { fontSize: 10.5, fontWeight: '800', color: COLORS.slate400, letterSpacing: 0.6 },
  segmentPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 },
  segmentText: { fontSize: 10.5, fontWeight: '700' },
  ineligibleBox: {
    backgroundColor: COLORS.amber50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    padding: 10,
  },
  ineligibleText: { fontSize: 12, fontWeight: '700', color: COLORS.amber700 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  mapsChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mapsChipText: { fontSize: 11.5, fontWeight: '800' },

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
  branchName: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  branchAddr: { fontSize: 11.5, color: COLORS.slate600, marginTop: 1 },
  branchMeta: { fontSize: 10.5, color: COLORS.slate500, marginTop: 2 },

  slotsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  slotChipText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: { fontSize: 17, fontWeight: '800', color: COLORS.slate800 },
  qtyNum: { fontSize: 14.5, fontWeight: '900', color: COLORS.slate900 },

  bodyText: { fontSize: 12.5, color: COLORS.slate600, lineHeight: 19 },
  subInfoBox: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
    gap: 2,
  },
  subInfoLabel: { fontSize: 10.5, fontWeight: '600', color: COLORS.slate400 },
  subInfoVal: { fontSize: 12, fontWeight: '700', color: COLORS.slate800 },
  funPolicyBox: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.violet50,
    borderWidth: 1,
    borderColor: COLORS.violet100,
    gap: 4,
  },
  funPolicyTitle: { fontSize: 12, fontWeight: '800', color: '#4C1D95' },
  funPolicyText: { fontSize: 11.5, color: COLORS.slate700, lineHeight: 16 },

  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    paddingHorizontal: 16,
    paddingTop: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.lg,
  },
  bottomCaption: { fontSize: 10.5, fontWeight: '600', color: COLORS.slate500 },
  bottomPrice: { fontSize: 14, fontWeight: '900' },
  claimCta: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 99,
    ...SHADOWS.xs,
  },
  claimCtaText: { fontSize: 13, fontWeight: '900' },
});
