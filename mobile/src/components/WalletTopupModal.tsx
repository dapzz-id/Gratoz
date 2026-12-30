import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react-native';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import { getPlayIntegrityPayload } from '../lib/playIntegrity';
import { COLORS } from '../theme';
import type {
  FluxPayMethodType,
  FluxPayPaymentMethod,
  WalletSummaryResponse,
  WalletTopup,
} from '../types/gratoz';

interface WalletTopupModalProps {
  visible: boolean;
  onClose: () => void;
}

const PRESET_AMOUNTS = [2000, 5000, 10000, 25000, 50000, 100000];

const FALLBACK_METHODS: FluxPayPaymentMethod[] = [
  { method: 'qris', type: 'qris', code: 'QRIS', name: 'QRIS (Semua E-Wallet & Mobile Banking)' },
  { method: 'va_bca', type: 'va', code: 'BCA', name: 'BCA Virtual Account' },
  { method: 'va_bni', type: 'va', code: 'BNI', name: 'BNI Virtual Account' },
  { method: 'va_bri', type: 'va', code: 'BRI', name: 'BRI Virtual Account' },
  { method: 'va_mandiri', type: 'va', code: 'MANDIRI', name: 'Mandiri Virtual Account' },
  { method: 'ewallet_ovo', type: 'ewallet', code: 'OVO', name: 'OVO' },
  { method: 'ewallet_dana', type: 'ewallet', code: 'DANA', name: 'DANA' },
  { method: 'retail_alfamart', type: 'retail', code: 'ALFAMART', name: 'Alfamart' },
];

function formatIdr(value: number): string {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

export function WalletTopupModal({ visible, onClose }: WalletTopupModalProps) {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<WalletSummaryResponse | null>(null);
  const [methods, setMethods] = useState<FluxPayPaymentMethod[]>(FALLBACK_METHODS);
  const [loading, setLoading] = useState(false);

  const [amountText, setAmountText] = useState('10000');
  const [selectedMethodType, setSelectedMethodType] = useState<FluxPayMethodType>('qris');
  const [selectedMethodCode, setSelectedMethodCode] = useState<string>('QRIS');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [submitting, setSubmitting] = useState(false);

  const [activeTopup, setActiveTopup] = useState<WalletTopup | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadWallet = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<WalletSummaryResponse>('/wallet');
      setSummary(data);
      const pending = data.topups.find((t) => t.status === 'pending');
      if (pending) {
        setActiveTopup(pending);
      }
      if (data.fluxpay_configured) {
        const methodRes = await apiRequest<{ methods?: FluxPayPaymentMethod[] }>('/wallet/payment-methods').catch(
          () => null,
        );
        if (methodRes?.methods && methodRes.methods.length > 0) {
          setMethods(methodRes.methods);
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onClose();
        return;
      }
      showToast(err instanceof Error ? err.message : 'Gagal memuat data saldo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    if (!user) {
      onClose();
      promptMobileAuth({
        reason: 'required',
        feature: 'Membuka Saldo Gratoz',
      });
      return;
    }
    setCustomerPhone(user.phone || '');
    loadWallet();
  }, [visible, user]);

  useEffect(() => {
    if (!visible || !activeTopup || activeTopup.status !== 'pending') return;
    const timer = setInterval(async () => {
      try {
        const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>(
          `/wallet/topups/${activeTopup.id}`,
        );
        setActiveTopup(res.topup);
        if (res.topup.status === 'paid') {
          showToast('Top-up berhasil! Saldo Anda sudah bertambah.', 'success');
          await refreshUser();
          await loadWallet();
        }
      } catch {
        // Ignore silent background poll error
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [visible, activeTopup?.id, activeTopup?.status]);

  const handleCreateTopup = async () => {
    const numericAmount = Number(amountText.replace(/\D/g, ''));
    const min = summary?.min_topup ?? 2000;
    const max = summary?.max_topup ?? 10000000;

    if (!Number.isInteger(numericAmount) || numericAmount < min || numericAmount > max) {
      showToast(`Nominal harus antara ${formatIdr(min)} dan ${formatIdr(max)}.`, 'error');
      return;
    }
    const method = methods.find((m) => m.type === selectedMethodType && m.code === selectedMethodCode);
    if (method?.min_amount && numericAmount < method.min_amount) {
      showToast(`${method.name} menerima minimal ${formatIdr(method.min_amount)}. Pilih metode lain atau naikkan nominal.`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const integrity = await getPlayIntegrityPayload('wallet_topup');
      const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({
          amount: numericAmount,
          method_type: selectedMethodType,
          method_code: selectedMethodType === 'qris' ? undefined : selectedMethodCode,
          customer_phone: selectedMethodType === 'ewallet' ? customerPhone.trim() : undefined,
          ...integrity,
        }),
      });
      setActiveTopup(res.topup);
      showToast('Tagihan top-up berhasil dibuat via FluxPay.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat top-up.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!activeTopup) return;
    setCheckingStatus(true);
    try {
      const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>(
        `/wallet/topups/${activeTopup.id}`,
      );
      setActiveTopup(res.topup);
      if (res.topup.status === 'paid') {
        showToast('Pembayaran terkonfirmasi! Saldo sudah masuk.', 'success');
        await refreshUser();
        await loadWallet();
      } else {
        showToast(`Status saat ini: ${res.topup.status.toUpperCase()}`, 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memeriksa status.', 'error');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCancelTopup = async () => {
    if (!activeTopup) return;
    setCancelling(true);
    try {
      const res = await apiRequest<{ topup: WalletTopup }>(`/wallet/topups/${activeTopup.id}/cancel`, {
        method: 'POST',
      });
      setActiveTopup(res.topup);
      showToast('Transaksi top-up dibatalkan.', 'info');
      await loadWallet();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const balance = summary?.wallet_balance ?? user?.wallet_balance ?? 0;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Wallet size={20} color="#fff" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Saldo Gratoz</Text>
                <View style={styles.headerSubRow}>
                  <ShieldCheck size={12} color="#D1FAE5" />
                  <Text style={styles.headerSub}>FluxPay • OWASP & HMAC Secured</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.balanceCard}>
              <View>
                <Text style={styles.balanceLabel}>Saldo Aktif Saat Ini</Text>
                <Text style={styles.balanceValue}>{formatIdr(balance)}</Text>
              </View>
              {activeTopup && activeTopup.status !== 'pending' && (
                <TouchableOpacity onPress={() => setActiveTopup(null)} style={styles.topupAgainBtn}>
                  <Text style={styles.topupAgainText}>Top-up Lagi</Text>
                </TouchableOpacity>
              )}
            </View>

            {loading && !summary ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={COLORS.forest} />
                <Text style={styles.loadingText}>Memuat dompet...</Text>
              </View>
            ) : activeTopup ? (
              <View style={styles.activeBox}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.mutedLabel}>Reference ID</Text>
                    <Text style={styles.refText}>{activeTopup.reference_id}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      activeTopup.status === 'paid'
                        ? styles.badgePaid
                        : activeTopup.status === 'pending'
                          ? styles.badgePending
                          : styles.badgeOther,
                    ]}
                  >
                    <Text style={styles.statusText}>{activeTopup.status.toUpperCase()}</Text>
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <View style={styles.amountCol}>
                    <Text style={styles.mutedLabel}>Nominal</Text>
                    <Text style={styles.amountVal}>{formatIdr(activeTopup.amount)}</Text>
                  </View>
                  <View style={styles.amountCol}>
                    <Text style={styles.mutedLabel}>Total Bayar</Text>
                    <Text style={[styles.amountVal, { color: COLORS.forest }]}>
                      {formatIdr(activeTopup.total_payment || activeTopup.amount)}
                    </Text>
                  </View>
                </View>

                {activeTopup.status === 'paid' ? (
                  <View style={styles.paidBanner}>
                    <CheckCircle2 size={18} color="#047857" />
                    <Text style={styles.paidText}>Pembayaran berhasil! Saldo telah ditambahkan.</Text>
                  </View>
                ) : activeTopup.status === 'pending' ? (
                  <>
                    {activeTopup.payment_payload?.qr_string ? (
                      <View style={styles.qrCard}>
                        <QRCode value={activeTopup.payment_payload.qr_string} size={180} />
                        <Text style={styles.qrHint}>
                          Scan QRIS dengan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking
                        </Text>
                      </View>
                    ) : null}

                    {activeTopup.payment_payload?.va_number ? (
                      <View style={styles.codeCard}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mutedLabel}>
                            {activeTopup.payment_payload.bank_name || activeTopup.method_code} Virtual Account
                          </Text>
                          <Text style={styles.codeValue}>{activeTopup.payment_payload.va_number}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() =>
                            Share.share({ message: activeTopup.payment_payload?.va_number || '' })
                          }
                          style={styles.copyBtn}
                        >
                          <Copy size={14} color={COLORS.forest} />
                          <Text style={styles.copyBtnText}>Bagikan</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {activeTopup.payment_payload?.payment_code ? (
                      <View style={styles.codeCard}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mutedLabel}>
                            Kode Bayar {activeTopup.payment_payload.retailer || activeTopup.method_code}
                          </Text>
                          <Text style={styles.codeValue}>{activeTopup.payment_payload.payment_code}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() =>
                            Share.share({ message: activeTopup.payment_payload?.payment_code || '' })
                          }
                          style={styles.copyBtn}
                        >
                          <Copy size={14} color={COLORS.forest} />
                          <Text style={styles.copyBtnText}>Bagikan</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {activeTopup.checkout_url ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(activeTopup.checkout_url!)}
                        style={styles.checkoutBtn}
                      >
                        <Text style={styles.checkoutBtnText}>Lanjutkan Pembayaran di FluxPay</Text>
                        <ExternalLink size={15} color="#fff" />
                      </TouchableOpacity>
                    ) : null}

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        onPress={handleCheckStatus}
                        disabled={checkingStatus}
                        style={styles.checkBtn}
                      >
                        {checkingStatus ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <RefreshCw size={15} color="#fff" />
                        )}
                        <Text style={styles.checkBtnText}>Cek Status</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleCancelTopup}
                        disabled={cancelling}
                        style={styles.cancelBtn}
                      >
                        <XCircle size={15} color="#BE123C" />
                        <Text style={styles.cancelBtnText}>Batalkan</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <Text style={styles.mutedLabel}>
                    Transaksi berstatus {activeTopup.status}. Silakan buat top-up baru.
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.formWrap}>
                {summary && !summary.fluxpay_configured && (
                  <View style={styles.warnBox}>
                    <Text style={styles.warnText}>
                      FluxPay belum dikonfigurasi di server (.env backend).
                    </Text>
                  </View>
                )}

                <Text style={styles.fieldLabel}>Pilih Nominal Top-up</Text>
                <View style={styles.presetGrid}>
                  {PRESET_AMOUNTS.map((preset) => {
                    const active = Number(amountText) === preset;
                    return (
                      <TouchableOpacity
                        key={preset}
                        onPress={() => setAmountText(String(preset))}
                        style={[styles.presetBtn, active && styles.presetBtnActive]}
                      >
                        <Text style={[styles.presetText, active && styles.presetTextActive]}>
                          {formatIdr(preset)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TextInput
                  keyboardType="number-pad"
                  value={amountText}
                  onChangeText={setAmountText}
                  placeholder="Nominal top-up (Rp)"
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Metode Pembayaran (FluxPay)</Text>
                <View style={styles.methodGrid}>
                  {methods.map((m) => {
                    const active = selectedMethodType === m.type && selectedMethodCode === m.code;
                    return (
                      <TouchableOpacity
                        key={`${m.type}-${m.code}`}
                        onPress={() => {
                          setSelectedMethodType(m.type);
                          setSelectedMethodCode(m.code);
                        }}
                        style={[styles.methodCard, active && styles.methodCardActive]}
                      >
                        <Text numberOfLines={1} style={[styles.methodName, active && { color: COLORS.forest }]}>
                          {m.name}
                        </Text>
                        <Text style={styles.methodType}>{m.type.toUpperCase()}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedMethodType === 'ewallet' && (
                  <View>
                    <Text style={styles.fieldLabel}>Nomor HP E-Wallet</Text>
                    <TextInput
                      keyboardType="phone-pad"
                      value={customerPhone}
                      onChangeText={setCustomerPhone}
                      placeholder="08xxxxxxxxxx"
                      style={styles.input}
                    />
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleCreateTopup}
                  disabled={submitting || (summary !== null && !summary.fluxpay_configured)}
                  style={[
                    styles.submitBtn,
                    (submitting || (summary !== null && !summary.fluxpay_configured)) && { opacity: 0.55 },
                  ]}
                >
                  {submitting && <ActivityIndicator size="small" color="#fff" />}
                  <Text style={styles.submitBtnText}>Lanjutkan Top-up Saldo</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  headerSubRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  headerSub: { color: '#D1FAE5', fontSize: 11 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, gap: 14 },
  balanceCard: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: { fontSize: 12, fontWeight: '600', color: '#065F46' },
  balanceValue: { fontSize: 22, fontWeight: '900', color: COLORS.forest, marginTop: 2 },
  topupAgainBtn: { backgroundColor: COLORS.forest, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  topupAgainText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  loadingWrap: { paddingVertical: 32, alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 13, color: '#64748B' },
  activeBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mutedLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  refText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgePaid: { backgroundColor: '#D1FAE5' },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeOther: { backgroundColor: '#FFE4E6' },
  statusText: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  amountRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  amountCol: { flex: 1 },
  amountVal: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  paidBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    padding: 12,
    borderRadius: 12,
  },
  paidText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#065F46' },
  qrCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  qrHint: { fontSize: 11, color: '#64748B', textAlign: 'center', marginTop: 10 },
  codeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeValue: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  copyBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.forest },
  checkoutBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  checkoutBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 8 },
  checkBtn: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  checkBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  cancelBtn: {
    backgroundColor: '#FFF1F2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cancelBtnText: { color: '#BE123C', fontSize: 13, fontWeight: '700' },
  formWrap: { gap: 12 },
  warnBox: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  warnText: { fontSize: 12, color: '#92400E' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
  },
  presetBtnActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  presetText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  presetTextActive: { color: '#fff' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  methodCard: {
    width: '48%',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
  },
  methodCardActive: { backgroundColor: '#ECFDF5', borderColor: COLORS.forest },
  methodName: { fontSize: 12, fontWeight: '700', color: '#1E293B' },
  methodType: { fontSize: 10, color: '#64748B', marginTop: 2 },
  submitBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  submitBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
