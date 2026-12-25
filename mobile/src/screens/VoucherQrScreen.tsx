import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  Clock,
  Copy,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Star,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Voucher } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'VoucherQr'>;

export function VoucherQrScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { id } = route.params;

  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingQr, setRefreshingQr] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadVoucher = useCallback(async () => {
    try {
      const res = await apiRequest<{ voucher: Voucher }>(`/vouchers/${id}`);
      setVoucher(res.voucher);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat voucher.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadVoucher();
  }, [loadVoucher]);

  useEffect(() => {
    if (!voucher?.qr_expires_at) return;
    const tick = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(voucher.qr_expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [voucher?.qr_expires_at]);

  const handleRefreshQr = async () => {
    if (!voucher) return;
    setRefreshingQr(true);
    try {
      const res = await apiRequest<{ voucher: Voucher }>(
        `/vouchers/${voucher.id}/refresh-qr`,
        { method: 'POST' }
      );
      setVoucher(res.voucher);
      showToast('QR Dinamis berhasil diperbarui!', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui QR.', 'error');
    } finally {
      setRefreshingQr(false);
    }
  };

  const handleCopyCode = async () => {
    if (!voucher) return;
    await Clipboard.setStringAsync(voucher.voucher_code);
    showToast('Kode voucher disalin!', 'success');
  };

  const handleCancel = () => {
    if (!voucher) return;
    Alert.alert(
      'Batalkan Voucher?',
      'Kuota akan dikembalikan dan voucher tidak dapat digunakan lagi.',
      [
        { text: 'Tidak', style: 'cancel' },
        {
          text: 'Batalkan',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/vouchers/${voucher.id}/cancel`, {
                method: 'POST',
                body: JSON.stringify({ reason: 'Dibatalkan melalui aplikasi mobile' }),
              });
              showToast('Voucher berhasil dibatalkan.', 'info');
              loadVoucher();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal membatalkan.', 'error');
            }
          },
        },
      ]
    );
  };

  const handleSubmitReview = async () => {
    if (!voucher) return;
    setSubmittingReview(true);
    try {
      await apiRequest(`/vouchers/${voucher.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment.trim() || null,
        }),
      });
      showToast('Terima kasih atas ulasan Anda!', 'success');
      loadVoucher();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim ulasan.', 'error');
    } finally {
      setSubmittingReview(false);
    }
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
        <Text style={styles.notFound}>Voucher tidak ditemukan.</Text>
      </View>
    );
  }

  const isFun = voucher.offer?.category?.slug === 'fun';
  const accent = isFun ? COLORS.violet600 : COLORS.green;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isActive = voucher.status === 'active';

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={
          isFun
            ? [COLORS.funDark, COLORS.violet600]
            : [COLORS.forest, COLORS.green]
        }
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>QR Dinamis Voucher</Text>
          <Text style={styles.headerSub}>{voucher.partner?.name}</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.ticketCard}>
          <View style={styles.statusBanner}>
            <Text style={[styles.statusLabel, { color: accent }]}>
              STATUS: {voucher.status.toUpperCase()}
            </Text>
            <Text style={styles.offerTitle}>{voucher.offer?.title}</Text>
            <Text style={styles.benefit}>{voucher.offer?.benefit_label}</Text>
          </View>

          <View style={styles.dashedDivider} />

          <View style={styles.qrSection}>
            {isActive ? (
              <>
                <View style={styles.qrBox}>
                  <QRCode
                    value={voucher.qr_token || voucher.voucher_code}
                    size={210}
                    color="#0F172A"
                    backgroundColor="#FFFFFF"
                  />
                </View>
                <View style={styles.timerPill}>
                  <Clock size={14} color={secondsLeft < 60 ? COLORS.rose600 : accent} />
                  <Text
                    style={[
                      styles.timerText,
                      secondsLeft < 60 && { color: COLORS.rose600 },
                    ]}
                  >
                    Berlaku {mins}:{secs} (Anti-Screenshot)
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handleRefreshQr}
                  disabled={refreshingQr}
                  style={styles.refreshBtn}
                >
                  {refreshingQr ? (
                    <ActivityIndicator size="small" color={accent} />
                  ) : (
                    <>
                      <RefreshCw size={14} color={accent} />
                      <Text style={[styles.refreshText, { color: accent }]}>
                        Perbarui QR
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.inactiveQr}>
                <ShieldCheck size={38} color={COLORS.slate400} />
                <Text style={styles.inactiveText}>
                  {voucher.status === 'used'
                    ? `Sudah ditukarkan pada ${formatDateTimeId(voucher.verified_at)}`
                    : voucher.status === 'pending'
                    ? 'Menunggu persetujuan reservasi dari mitra.'
                    : `Voucher berstatus ${voucher.status.toUpperCase()}`}
                </Text>
              </View>
            )}

            {/* Code Box */}
            <TouchableOpacity onPress={handleCopyCode} style={styles.codeBox}>
              <View>
                <Text style={styles.codeLabel}>KODE VOUCHER</Text>
                <Text style={styles.codeValue}>{voucher.voucher_code}</Text>
              </View>
              <Copy size={18} color={accent} />
            </TouchableOpacity>
          </View>

          <View style={styles.metaSection}>
            <View style={styles.metaRow}>
              <MapPin size={15} color={COLORS.slate400} />
              <Text style={styles.metaText}>
                {voucher.branch?.name} — {voucher.branch?.address}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Clock size={15} color={COLORS.slate400} />
              <Text style={styles.metaText}>
                Berlaku s.d. {formatDateTimeId(voucher.expires_at)}
              </Text>
            </View>
            {voucher.reservation_date && (
              <View style={styles.metaRow}>
                <Star size={15} color={COLORS.slate400} />
                <Text style={styles.metaText}>
                  Reservasi: {voucher.reservation_date} • Slot {voucher.reservation_slot} ({voucher.party_size} org)
                </Text>
              </View>
            )}
          </View>
        </View>

        {isActive && (
          <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Batalkan Voucher</Text>
          </TouchableOpacity>
        )}

        {voucher.status === 'used' && !voucher.review && (
          <View style={styles.reviewCard}>
            <Text style={styles.reviewTitle}>Beri Ulasan Mitra</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setReviewRating(n)}>
                  <Star
                    size={28}
                    color={n <= reviewRating ? COLORS.amber400 : COLORS.slate300}
                    fill={n <= reviewRating ? COLORS.amber400 : 'transparent'}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Bagaimana pengalaman Anda di lokasi mitra?"
              placeholderTextColor={COLORS.slate400}
              multiline
              style={styles.reviewInput}
            />
            <TouchableOpacity
              onPress={handleSubmitReview}
              disabled={submittingReview}
              style={[styles.submitReviewBtn, { backgroundColor: accent }]}
            >
              {submittingReview ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Kirim Ulasan</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { fontSize: 15, color: COLORS.slate500, fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.md,
  },
  statusBanner: { padding: 20, alignItems: 'center', gap: 4 },
  statusLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  offerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.slate900, textAlign: 'center' },
  benefit: { fontSize: 13, fontWeight: '700', color: COLORS.slate600 },
  dashedDivider: {
    borderTopWidth: 2,
    borderTopColor: COLORS.slate200,
    borderStyle: 'dashed',
    marginHorizontal: 16,
  },
  qrSection: { padding: 22, alignItems: 'center', gap: 12 },
  qrBox: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  timerText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.greenLight,
  },
  refreshText: { fontSize: 12.5, fontWeight: '800' },
  inactiveQr: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  inactiveText: { fontSize: 13, color: COLORS.slate600, textAlign: 'center', fontWeight: '600' },
  codeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  codeLabel: { fontSize: 9.5, fontWeight: '800', color: COLORS.slate400, letterSpacing: 0.6 },
  codeValue: { fontSize: 18, fontWeight: '900', color: COLORS.slate900, letterSpacing: 1 },
  metaSection: {
    padding: 16,
    backgroundColor: COLORS.slate50,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 8,
  },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  metaText: { flex: 1, fontSize: 12, color: COLORS.slate600, lineHeight: 17 },
  cancelBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignItems: 'center',
  },
  cancelText: { color: COLORS.rose600, fontWeight: '800', fontSize: 13.5 },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  reviewTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  starRow: { flexDirection: 'row', gap: 10 },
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
  submitReviewBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
