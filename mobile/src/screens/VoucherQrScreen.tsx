import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  MapPin,
  Navigation,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { FoodGlyph, FunTicketsGlyph } from '../components/CategoryIcon';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Voucher } from '../types/gratoz';
import { formatDateId, formatDateTimeId, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'VoucherQr'>;

/**
 * Exact 1:1 port of VoucherQrPage.tsx + ClaimSuccessView
 */
export function VoucherQrScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { id, justClaimed } = route.params;

  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [refreshingQr, setRefreshingQr] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadVoucher = useCallback(async () => {
    try {
      const res = await apiRequest<{ voucher: Voucher }>(`/vouchers/${id}`);
      setVoucher(res.voucher);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Voucher tidak ditemukan', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadVoucher();
  }, [loadVoucher]);

  useEffect(() => {
    if (!voucher?.qr_expires_at) return;
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(voucher.qr_expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [voucher?.qr_expires_at]);

  const handleRefreshQr = async () => {
    if (!voucher) return;
    setRefreshingQr(true);
    try {
      const voucherKey = voucher.uid || voucher.id;
      const res = await apiRequest<{
        qr_token?: string;
        qr_expires_at?: string;
        voucher?: Voucher;
        message?: string;
      }>(`/vouchers/${voucherKey}/refresh-qr`, { method: 'POST' });
      if (res.voucher) {
        setVoucher(res.voucher);
      } else if (res.qr_token && res.qr_expires_at) {
        setVoucher((prev) =>
          prev
            ? {
                ...prev,
                qr_token: res.qr_token!,
                qr_expires_at: res.qr_expires_at!,
              }
            : prev
        );
      }
      showToast(res.message || 'QR diperbarui!', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui QR', 'error');
    } finally {
      setRefreshingQr(false);
    }
  };

  const handleCopyCode = async () => {
    if (!voucher) return;
    await Clipboard.setStringAsync(voucher.voucher_code);
    showToast(`Kode ${voucher.voucher_code} disalin!`, 'success');
  };

  const handleCancel = () => {
    if (!voucher) return;
    Alert.alert(
      'Batalkan Voucher?',
      'Voucher tidak dapat digunakan lagi dan biaya klaim tidak dikembalikan ke saldo.',
      [
        { text: 'Tidak', style: 'cancel' },
        {
          text: 'Batalkan',
          style: 'destructive',
          onPress: async () => {
            try {
              const voucherKey = voucher.uid || voucher.id;
              const res = await apiRequest<{ message: string; voucher: Voucher }>(
                `/vouchers/${voucherKey}/cancel`,
                {
                  method: 'POST',
                  body: JSON.stringify({
                    reason: 'Dibatalkan oleh member melalui aplikasi.',
                  }),
                }
              );
              if (res.voucher) setVoucher(res.voucher);
              else loadVoucher();
              showToast(res.message || 'Voucher dibatalkan.', 'info');
            } catch (e: unknown) {
              showToast(
                e instanceof Error ? e.message : 'Gagal membatalkan voucher',
                'error'
              );
            }
          },
        },
      ]
    );
  };

  const handleReviewSubmit = async () => {
    if (!voucher) return;
    setSubmittingReview(true);
    try {
      const voucherKey = voucher.uid || voucher.id;
      const res = await apiRequest<{
        message: string;
        review: { id: number; rating: number; comment: string | null };
      }>(`/vouchers/${voucherKey}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      });
      setVoucher((prev) => (prev ? { ...prev, review: res.review } : prev));
      showToast(res.message || 'Ulasan berhasil dikirim!', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim ulasan', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.green} />
      </View>
    );
  }

  if (!voucher) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.slate900 }}>
          Voucher tidak ditemukan
        </Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backFallbackBtn}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
            ← Kembali ke Voucher Saya
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const offer = voucher.offer;
  const isFun = offer?.category?.slug === 'fun';
  const partnerName = voucher.partner?.name || offer?.partner?.name || 'Mitra GRATOZ';
  const shortPartner = partnerName.split(/\s+/).slice(0, 2).join(' ');
  const branch = voucher.branch;
  const locationLabel = branch
    ? `${partnerName} – ${branch.district || branch.city}`
    : partnerName;

  const statusPill =
    voucher.status === 'active'
      ? { label: 'Aktif', bg: '#FFD23F', color: COLORS.slate950, Icon: Clock }
      : voucher.status === 'pending'
      ? { label: 'Menunggu', bg: '#FDE68A', color: '#451A03', Icon: Clock }
      : voucher.status === 'used'
      ? { label: 'Digunakan', bg: COLORS.emerald100, color: COLORS.forest, Icon: CheckCircle2 }
      : voucher.status === 'cancelled' || voucher.status === 'no_show'
      ? {
          label: voucher.status === 'no_show' ? 'No-Show' : 'Dibatalkan',
          bg: '#FFE4E6',
          color: '#BE123C',
          Icon: XCircle,
        }
      : { label: 'Kedaluwarsa', bg: COLORS.slate200, color: COLORS.slate700, Icon: Clock };

  const StatusIcon = statusPill.Icon;
  const isActive = voucher.status === 'active';
  const termsList =
    offer?.terms && offer.terms.length > 0
      ? offer.terms
      : [
          'Voucher hanya berlaku untuk Anda (tidak dapat dipindahtangankan).',
          'Tunjukkan QR kepada petugas untuk verifikasi.',
          `Berlaku di ${branch?.name || partnerName} sesuai periode dan jam yang ditentukan.`,
          `Maksimal ${offer?.claim_limit_per_member ?? 1} voucher per member per program.`,
        ];

  const openMaps = () => {
    if (!branch) return;
    const url =
      branch.latitude && branch.longitude
        ? `https://www.google.com/maps/search/?api=1&query=${branch.latitude},${branch.longitude}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${branch.name} ${branch.address}`
          )}`;
    Linking.openURL(url);
  };

  return (
    <View style={styles.root}>
      {/* Sticky white header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 12) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {justClaimed ? 'Voucher Berhasil Diambil' : 'Detail Voucher & QR'}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Celebration Banner when justClaimed */}
        {justClaimed && (
          <LinearGradient
            colors={['#045A38', '#0B7A4B', '#149E5E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.claimBanner}
          >
            <View style={styles.claimCheckCircle}>
              <CheckCircle2 size={26} color={COLORS.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.claimBannerTitle}>Klaim Berhasil!</Text>
              <Text style={styles.claimBannerSub}>
                Tunjukkan QR Dinamis di bawah kepada petugas kasir mitra saat penukaran.
              </Text>
            </View>
          </LinearGradient>
        )}

        {/* Main White Rounded-3xl QR Card matching VoucherQrPage.tsx */}
        <View style={styles.qrCard}>
          {/* Top Row: Category Badge + Yellow Status Pill */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.catPill,
                { backgroundColor: isFun ? COLORS.violet600 : COLORS.green },
              ]}
            >
              {isFun ? (
                <FunTicketsGlyph size={14} color="#FFFFFF" cutoutColor={COLORS.violet600} />
              ) : (
                <FoodGlyph size={14} color="#FFFFFF" />
              )}
              <Text style={styles.catPillText}>
                Voucher {offer?.category?.name || (isFun ? 'FUN' : 'FOOD')}
              </Text>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusPill.bg }]}>
              <StatusIcon size={13} color={statusPill.color} strokeWidth={2.4} />
              <Text style={[styles.statusBadgeText, { color: statusPill.color }]}>
                {statusPill.label}
              </Text>
            </View>
          </View>

          {/* Product Photo + Info */}
          <View style={styles.productRow}>
            <View style={styles.productThumbWrap}>
              <Image
                source={resolveImageSource(offer?.image_url, offer?.category?.slug)}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
              <View style={styles.partnerEmblem}>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.partnerEmblemText,
                    { color: isFun ? COLORS.violet700 : '#8B4513' },
                  ]}
                >
                  {shortPartner}
                </Text>
              </View>
            </View>

            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.offerTitle}>{offer?.title}</Text>
              <Text style={styles.benefitLabel}>{offer?.benefit_label}</Text>
              <View style={styles.inlineMeta}>
                <MapPin size={12} color={COLORS.green} />
                <Text numberOfLines={1} style={styles.inlineMetaText}>
                  {locationLabel}
                </Text>
              </View>
              <View style={styles.inlineMeta}>
                <Calendar size={12} color={COLORS.slate400} />
                <Text numberOfLines={1} style={styles.inlineMetaText}>
                  {voucher.reservation_date
                    ? `${formatDateId(voucher.reservation_date)} • ${voucher.reservation_slot || ''}`
                    : `s.d. ${formatDateId(voucher.expires_at)}`}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.dashedLine} />

          {/* QR Code Box + Countdown + Refresh */}
          <View style={styles.qrCenter}>
            {isActive ? (
              <>
                <View style={styles.qrFrame}>
                  <QRCode
                    value={voucher.qr_token || voucher.voucher_code}
                    size={200}
                    color="#0F172A"
                    backgroundColor="#FFFFFF"
                  />
                </View>

                <View style={styles.timerBar}>
                  <Clock
                    size={14}
                    color={secondsLeft < 60 ? COLORS.rose600 : COLORS.green}
                  />
                  <Text
                    style={[
                      styles.timerText,
                      secondsLeft < 60 && { color: COLORS.rose600 },
                    ]}
                  >
                    QR Dinamis berlaku {formatTimer(secondsLeft)}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleRefreshQr}
                  disabled={refreshingQr}
                  style={styles.refreshBtn}
                >
                  {refreshingQr ? (
                    <ActivityIndicator size="small" color={COLORS.forest} />
                  ) : (
                    <>
                      <RefreshCw size={14} color={COLORS.forest} />
                      <Text style={styles.refreshBtnText}>Perbarui Kode QR</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.inactiveBox}>
                <StatusIcon size={34} color={statusPill.color} />
                <Text style={styles.inactiveTitle}>
                  {voucher.status === 'used'
                    ? `Ditukarkan pada ${formatDateTimeId(voucher.verified_at)}`
                    : voucher.status === 'pending'
                    ? 'Menunggu konfirmasi jadwal dari mitra.'
                    : `Status voucher: ${statusPill.label}`}
                </Text>
              </View>
            )}

            {/* Voucher Code Copy Pill */}
            <TouchableOpacity onPress={handleCopyCode} style={styles.codeBox}>
              <View>
                <Text style={styles.codeCaption}>KODE VERIFIKASI MANUAL</Text>
                <Text style={styles.codeVal}>{voucher.voucher_code}</Text>
              </View>
              <View style={styles.copyChip}>
                <Copy size={14} color={COLORS.forest} />
                <Text style={styles.copyChipText}>Salin</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Location & Navigation Card */}
        {branch && (
          <View style={styles.infoCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardHeading}>Lokasi Penukaran</Text>
              <TouchableOpacity onPress={openMaps} style={styles.mapsBtn}>
                <Navigation size={12} color="#FFFFFF" />
                <Text style={styles.mapsBtnText}>Rute Peta</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.branchName}>{branch.name}</Text>
            <Text style={styles.branchAddr}>{branch.address}</Text>
            <Text style={styles.branchHours}>Jam buka: {branch.operating_hours}</Text>
          </View>
        )}

        {/* Terms Card */}
        <View style={styles.infoCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Info size={15} color={COLORS.green} />
            <Text style={styles.cardHeading}>Ketentuan Penggunaan</Text>
          </View>
          {termsList.map((t, idx) => (
            <Text key={idx} style={styles.termItem}>
              {idx + 1}. {t}
            </Text>
          ))}
        </View>

        {/* Review Card when Used */}
        {voucher.status === 'used' && !voucher.review && (
          <View style={styles.infoCard}>
            <Text style={styles.cardHeading}>Bagikan Ulasan Anda</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setRating(n)}>
                  <Star
                    size={28}
                    color={n <= rating ? COLORS.amber400 : COLORS.slate300}
                    fill={n <= rating ? COLORS.amber400 : 'transparent'}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Ceritakan pengalaman Anda di gerai mitra..."
              placeholderTextColor={COLORS.slate400}
              multiline
              style={styles.reviewInput}
            />
            <TouchableOpacity
              onPress={handleReviewSubmit}
              disabled={submittingReview}
              style={styles.submitReviewBtn}
            >
              {submittingReview ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                  Kirim Ulasan
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {(voucher.status === 'active' || voucher.status === 'pending') && (
          <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelBtnText}>Batalkan Voucher</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7FAF8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  backFallbackBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.forest },

  body: { padding: 14, paddingBottom: 40, gap: 12 },

  claimBanner: {
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.sm,
  },
  claimCheckCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBannerTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '900' },
  claimBannerSub: { color: '#ECFDF5', fontSize: 11.5, lineHeight: 16, marginTop: 2 },

  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
    padding: 16,
    gap: 14,
    ...SHADOWS.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
  },
  catPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
  },
  statusBadgeText: { fontSize: 11.5, fontWeight: '800' },

  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productThumbWrap: {
    width: 118,
    height: 90,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.slate100,
    position: 'relative',
  },
  partnerEmblem: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    ...SHADOWS.xs,
  },
  partnerEmblemText: { fontSize: 6.5, fontWeight: '900', textAlign: 'center', lineHeight: 8 },
  offerTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  benefitLabel: { fontSize: 12, fontWeight: '700', color: COLORS.green },
  inlineMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inlineMetaText: { flex: 1, fontSize: 11, color: COLORS.slate600 },

  dashedLine: {
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderTopColor: COLORS.slate200,
  },

  qrCenter: { alignItems: 'center', gap: 12 },
  qrFrame: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  timerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emerald50,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
  },
  timerText: { fontSize: 12, fontWeight: '800', color: COLORS.forest },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(11,122,75,0.4)',
    backgroundColor: '#FFFFFF',
  },
  refreshBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.forest },
  inactiveBox: { paddingVertical: 18, alignItems: 'center', gap: 8 },
  inactiveTitle: { fontSize: 13, fontWeight: '700', color: COLORS.slate700, textAlign: 'center' },

  codeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.slate50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  codeCaption: { fontSize: 9.5, fontWeight: '800', color: COLORS.slate400, letterSpacing: 0.6 },
  codeVal: { fontSize: 17, fontWeight: '900', color: COLORS.slate900, letterSpacing: 0.8 },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emerald50,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  copyChipText: { fontSize: 11.5, fontWeight: '800', color: COLORS.forest },

  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 15,
    gap: 8,
    ...SHADOWS.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeading: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  mapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.green,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  mapsBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  branchName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate800 },
  branchAddr: { fontSize: 12, color: COLORS.slate600, lineHeight: 17 },
  branchHours: { fontSize: 11, color: COLORS.slate500 },
  termItem: { fontSize: 12, color: COLORS.slate600, lineHeight: 18 },

  reviewInput: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    fontSize: 13,
    color: COLORS.slate900,
  },
  submitReviewBtn: {
    backgroundColor: COLORS.green,
    paddingVertical: 12,
    borderRadius: 99,
    alignItems: 'center',
  },
  cancelBtn: {
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: '#FFF3F3',
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '800', color: COLORS.rose600 },
});
