import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react-native';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import { safeOpenExternalUrl } from '../utils/safeUrl';
import { getPlayIntegrityPayload } from '../lib/playIntegrity';
import { COLORS } from '../theme';
import type {
  FluxPayMethodType,
  FluxPayPaymentMethod,
  WalletSummaryResponse,
  WalletTopup,
  WalletTopupReceipt,
} from '../types/gratoz';

export type WalletModalTab = 'topup' | 'pending' | 'history';

interface WalletTopupModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: WalletModalTab;
  variant?: 'modal' | 'page';
}

const PRESET_AMOUNTS = [2000, 5000, 10000, 25000, 50000, 100000];

const FALLBACK_METHODS: FluxPayPaymentMethod[] = [
  {
    method: 'qris',
    type: 'qris',
    code: 'QRIS',
    name: 'QRIS (Semua E-Wallet & Mobile Banking)',
    min_amount: 2000,
    max_amount: 10000000,
    fee: {
      percent: 0.7,
      flat: 320,
      tiers: [
        { min: 1000, max: 100000, percent: 0.7, flat: 320 },
        { min: 100001, max: 10000000, percent: 1.1, flat: 0 },
      ],
    },
  },
  {
    method: 'va_bri',
    type: 'va',
    code: 'BRI',
    name: 'BRI Virtual Account',
    min_amount: 10000,
    max_amount: 10000000,
    fee: { percent: 0, flat: 4500 },
  },
  {
    method: 'va_mandiri',
    type: 'va',
    code: 'MANDIRI',
    name: 'Mandiri Virtual Account',
    min_amount: 10000,
    max_amount: 10000000,
    fee: { percent: 0, flat: 4500 },
  },
  {
    method: 'va_bca',
    type: 'va',
    code: 'BCA',
    name: 'BCA Virtual Account',
    min_amount: 10000,
    max_amount: 10000000,
    fee: { percent: 0, flat: 4500 },
  },
  {
    method: 'ewallet_shopeepay',
    type: 'ewallet',
    code: 'SHOPEEPAY',
    name: 'ShopeePay',
    min_amount: 15000,
    max_amount: 1000000,
    fee: { percent: 3, flat: 1500 },
  },
  {
    method: 'ewallet_linkaja',
    type: 'ewallet',
    code: 'LINKAJA',
    name: 'LinkAja',
    min_amount: 15000,
    max_amount: 1000000,
    fee: { percent: 2.5, flat: 1500 },
  },
  {
    method: 'retail_alfamart',
    type: 'retail',
    code: 'ALFAMART',
    name: 'Alfamart',
    min_amount: 10000,
    max_amount: 2000000,
    fee: { percent: 0, flat: 3500 },
  },
  {
    method: 'retail_indomaret',
    type: 'retail',
    code: 'INDOMARET',
    name: 'Indomaret',
    min_amount: 10000,
    max_amount: 2000000,
    fee: { percent: 0, flat: 3500 },
  },
];

function formatIdr(value: number): string {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

function formatDateTimeId(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getSecondsUntil(iso?: string | null, nowMs = Date.now()): number {
  if (!iso) return 0;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - nowMs) / 1000));
}

function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}j ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getMethodFeeLabel(m: FluxPayPaymentMethod, amount: number): string | null {
  if (!m.fee) return null;
  let pct = Number(m.fee.percent || 0);
  let flat = Number(m.fee.flat || 0);
  if (m.fee.tiers && m.fee.tiers.length > 0 && amount > 0) {
    const matched = m.fee.tiers.find((t) => amount >= t.min && amount <= t.max);
    if (matched) {
      pct = Number(matched.percent || 0);
      flat = Number(matched.flat || 0);
    }
  }
  if (pct === 0 && flat === 0) return 'Gratis admin';
  const parts: string[] = [];
  if (pct > 0) parts.push(`${String(pct).replace('.', ',')}%`);
  if (flat > 0) parts.push(formatIdr(flat));
  return parts.join(' + ');
}

function getStatusLabel(status: WalletTopup['status']): string {
  switch (status) {
    case 'paid':
      return 'LUNAS';
    case 'pending':
      return 'MENUNGGU BAYAR';
    case 'expired':
      return 'KEDALUWARSA';
    case 'cancelled':
      return 'DIBATALKAN';
    default:
      return 'GAGAL';
  }
}

function buildFallbackReceipt(
  topup: WalletTopup,
  user: { name?: string | null; email?: string | null; phone?: string | null } | null,
  fluxpayEnv?: 'sandbox' | 'production',
): WalletTopupReceipt {
  return {
    receipt_number: topup.receipt_number || `INV-${topup.reference_id}`,
    order_id: topup.reference_id,
    gateway_transaction_id: topup.fluxpay_transaction_id,
    environment: fluxpayEnv === 'production' ? 'Production' : 'Sandbox',
    status: topup.status,
    status_label: getStatusLabel(topup.status),
    method_type: topup.method_type,
    method_code: topup.method_code,
    method_label:
      topup.method_type === 'qris'
        ? 'QRIS'
        : `${topup.method_code || topup.method_type.toUpperCase()}`,
    amount: topup.amount,
    fee: topup.fee,
    total_payment: topup.total_payment || topup.amount,
    net_amount: topup.net_amount || topup.amount,
    attempt_count: topup.attempt_count || 1,
    can_retry: Boolean(topup.can_retry),
    customer_name: user?.name || 'Pengguna Gratoz',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
    issuer_name: 'GRATOZ — CV. Transforma Alam Kreasi',
    gateway_name: 'FluxPay (PT FluxPay Digital ID)',
    created_at: topup.created_at,
    expires_at: topup.expires_at ?? null,
    order_expires_at: topup.order_expires_at ?? null,
    last_renewed_at: topup.last_renewed_at ?? null,
    paid_at: topup.paid_at ?? null,
    cancelled_at: topup.cancelled_at ?? null,
  };
}

export function WalletTopupModal({
  visible,
  onClose,
  initialTab = 'topup',
  variant = 'modal',
}: WalletTopupModalProps) {
  const isPage = variant === 'page';
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<WalletSummaryResponse | null>(null);
  const [methods, setMethods] = useState<FluxPayPaymentMethod[]>(FALLBACK_METHODS);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<WalletModalTab>(initialTab);

  const [amountText, setAmountText] = useState('10000');
  const [selectedMethodType, setSelectedMethodType] = useState<FluxPayMethodType>('qris');
  const [selectedMethodCode, setSelectedMethodCode] = useState<string>('QRIS');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [submitting, setSubmitting] = useState(false);

  const [activeTopup, setActiveTopup] = useState<WalletTopup | null>(null);
  const [receiptData, setReceiptData] = useState<WalletTopupReceipt | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const autoRenewGuardRef = useRef<string | null>(null);
  const methodsLoadedRef = useRef(false);
  const balanceSyncedRef = useRef<number | null>(null);

  const minTopup = summary?.min_topup ?? 2000;
  const maxTopup = summary?.max_topup ?? 10000000;
  const qrisOnlyBelow = summary?.qris_only_below ?? 10000;
  const numericAmount = Number(amountText.replace(/\D/g, '')) || 0;
  const isBelowQrisThreshold = numericAmount > 0 && numericAmount < qrisOnlyBelow;

  const isMethodEligible = (m: FluxPayPaymentMethod, amount: number): { ok: boolean; reason?: string } => {
    const methodMin = m.min_amount ?? (m.type === 'qris' ? minTopup : m.type === 'ewallet' ? 15000 : 10000);
    const methodMax = m.max_amount ?? maxTopup;

    if (amount > 0 && amount < qrisOnlyBelow && m.type !== 'qris') {
      return { ok: false, reason: `Min. ${formatIdr(methodMin)}` };
    }
    if (amount > 0 && amount < methodMin) {
      return { ok: false, reason: `Min. ${formatIdr(methodMin)}` };
    }
    if (amount > 0 && amount > methodMax) {
      return { ok: false, reason: `Maks. ${formatIdr(methodMax)}` };
    }
    return { ok: true };
  };

  useEffect(() => {
    if (numericAmount <= 0) return;
    if (numericAmount < qrisOnlyBelow) {
      if (selectedMethodType !== 'qris') {
        setSelectedMethodType('qris');
        setSelectedMethodCode('QRIS');
      }
      return;
    }

    const currentMethod = methods.find(
      (m) => m.type === selectedMethodType && (m.type === 'qris' || m.code === selectedMethodCode),
    );
    if (currentMethod && !isMethodEligible(currentMethod, numericAmount).ok) {
      const firstValid = methods.find((m) => isMethodEligible(m, numericAmount).ok);
      if (firstValid) {
        setSelectedMethodType(firstValid.type);
        setSelectedMethodCode(firstValid.code);
      }
    }
  }, [numericAmount, qrisOnlyBelow, methods, selectedMethodType, selectedMethodCode]);

  const loadWallet = async (preserveSelection = false) => {
    setLoading(true);
    try {
      const data = await apiRequest<WalletSummaryResponse>('/wallet');
      setSummary(data);
      if (
        typeof data.wallet_balance === 'number' &&
        data.wallet_balance !== Number(user?.wallet_balance ?? 0) &&
        balanceSyncedRef.current !== data.wallet_balance
      ) {
        balanceSyncedRef.current = data.wallet_balance;
        void refreshUser();
      }

      if (!preserveSelection) {
        const pendingOrRetryable = data.topups.find(
          (t) => t.status === 'pending' || Boolean(t.can_retry),
        );
        if (initialTab === 'history') {
          setActiveTopup(null);
        } else if (pendingOrRetryable) {
          setActiveTopup(pendingOrRetryable);
          if (initialTab === 'pending') {
            setActiveTab('pending');
          }
        } else {
          setActiveTopup(null);
        }
      }

      if (data.fluxpay_configured && !methodsLoadedRef.current) {
        const methodRes = await apiRequest<{ methods?: FluxPayPaymentMethod[] }>('/wallet/payment-methods').catch(
          () => null,
        );
        if (methodRes?.methods && methodRes.methods.length > 0) {
          methodsLoadedRef.current = true;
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
    if (!visible) {
      setReceiptData(null);
      autoRenewGuardRef.current = null;
      return;
    }
    if (!user) {
      onClose();
      promptMobileAuth({
        reason: 'required',
        feature: 'Membuka Saldo Gratoz',
      });
      return;
    }
    setActiveTab(initialTab);
    setReceiptData(null);
    setCustomerPhone(user.phone || '');
    loadWallet(false);
  }, [visible, user?.id, initialTab]);

  useEffect(() => {
    if (!visible || !activeTopup || activeTopup.status === 'paid' || activeTopup.status === 'cancelled') return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [visible, activeTopup?.id, activeTopup?.status]);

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
          await loadWallet(true);
        }
      } catch {
        // Ignore silent background poll error
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [visible, activeTopup?.id, activeTopup?.status]);

  const handleRetryTopup = async (target: WalletTopup, automatic = false) => {
    if (retrying) return;
    setRetrying(true);
    try {
      const integrity = await getPlayIntegrityPayload('wallet_topup');
      const res = await apiRequest<{
        topup: WalletTopup;
        wallet_balance: number;
        renewed: boolean;
        message?: string;
      }>(`/wallet/topups/${target.id}/retry`, {
        method: 'POST',
        body: JSON.stringify({ ...integrity }),
      });
      setActiveTopup(res.topup);
      if (res.topup.status === 'paid') {
        showToast(res.message || 'Pembayaran terkonfirmasi! Saldo sudah masuk.', 'success');
        await refreshUser();
      } else if (res.renewed) {
        showToast(
          automatic
            ? `Masa bayar 30 menit berakhir. Kode baru dibuat otomatis (Order ${res.topup.reference_id}).`
            : res.message || 'Kode pembayaran baru siap digunakan.',
          'success',
        );
      } else if (!automatic && res.message) {
        showToast(res.message, 'info');
      }
      await loadWallet(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui kode pembayaran.', 'error');
    } finally {
      setRetrying(false);
    }
  };

  useEffect(() => {
    if (!visible || !activeTopup || loading || retrying) return;
    const expiresAtMs = activeTopup.expires_at ? new Date(activeTopup.expires_at).getTime() : NaN;
    const windowSecs = getSecondsUntil(activeTopup.order_expires_at, nowMs);
    const within24h = Boolean(activeTopup.is_within_order_window) || windowSecs > 0;
    const pendingPastGrace =
      activeTopup.status === 'pending' &&
      !Number.isNaN(expiresAtMs) &&
      nowMs - expiresAtMs >= 3000;
    const chargeExpired =
      activeTopup.status === 'expired' ||
      activeTopup.status === 'failed' ||
      pendingPastGrace;

    if (within24h && chargeExpired && activeTopup.status !== 'paid' && activeTopup.status !== 'cancelled') {
      const guardKey = `${activeTopup.id}:${activeTopup.attempt_count ?? 1}`;
      if (autoRenewGuardRef.current !== guardKey) {
        autoRenewGuardRef.current = guardKey;
        void handleRetryTopup(activeTopup, true);
      }
    }
  }, [
    visible,
    loading,
    activeTopup?.id,
    activeTopup?.status,
    activeTopup?.expires_at,
    activeTopup?.attempt_count,
    nowMs,
    retrying,
  ]);

  const handleCreateTopup = async () => {
    if (!Number.isInteger(numericAmount) || numericAmount < minTopup || numericAmount > maxTopup) {
      showToast(`Nominal harus antara ${formatIdr(minTopup)} dan ${formatIdr(maxTopup)}.`, 'error');
      return;
    }
    const effectiveMethodType: FluxPayMethodType =
      numericAmount < qrisOnlyBelow ? 'qris' : selectedMethodType;
    const effectiveMethodCode =
      effectiveMethodType === 'qris' ? undefined : selectedMethodCode;

    const method = methods.find(
      (m) => m.type === effectiveMethodType && (m.type === 'qris' || m.code === effectiveMethodCode),
    );
    if (method) {
      const eligibility = isMethodEligible(method, numericAmount);
      if (!eligibility.ok) {
        showToast(`${method.name} memerlukan ${eligibility.reason}. Pilih metode lain atau sesuaikan nominal.`, 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      const integrity = await getPlayIntegrityPayload('wallet_topup');
      const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({
          amount: numericAmount,
          method_type: effectiveMethodType,
          method_code: effectiveMethodCode,
          customer_phone: effectiveMethodType === 'ewallet' ? customerPhone.trim() : undefined,
          ...integrity,
        }),
      });
      autoRenewGuardRef.current = null;
      setReceiptData(null);
      setActiveTab('pending');
      setActiveTopup(res.topup);
      showToast(
        effectiveMethodType === 'qris'
          ? 'Kode QRIS siap dipindai untuk pembayaran.'
          : 'Tagihan top-up berhasil dibuat via FluxPay.',
        'success',
      );
      await loadWallet(true);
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
        await loadWallet(true);
      } else if (res.topup.can_retry) {
        showToast('Masa bayar 30 menit habis. Memperbarui kode pembayaran...', 'info');
        await handleRetryTopup(res.topup, true);
      } else {
        showToast(`Status saat ini: ${getStatusLabel(res.topup.status)}`, 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memeriksa status.', 'error');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCancelTopup = () => {
    if (!activeTopup) return;
    Alert.alert(
      'Batalkan Pembayaran Top-up?',
      `Tagihan ${activeTopup.reference_id} (${formatIdr(activeTopup.amount)}) akan dibatalkan.`,
      [
        { text: 'Kembali', style: 'cancel' },
        {
          text: 'Ya, Batalkan',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              const res = await apiRequest<{ topup: WalletTopup }>(`/wallet/topups/${activeTopup.id}/cancel`, {
                method: 'POST',
              });
              setActiveTopup(res.topup);
              showToast('Transaksi top-up dibatalkan.', 'info');
              await loadWallet(true);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.', 'error');
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  const handleOpenReceipt = async (target: WalletTopup) => {
    setActiveTopup(target);
    setLoadingReceipt(true);
    try {
      const res = await apiRequest<{ receipt: WalletTopupReceipt; topup: WalletTopup }>(
        `/wallet/topups/${target.id}/receipt`,
      );
      setActiveTopup(res.topup);
      setReceiptData(res.receipt);
    } catch {
      setReceiptData(buildFallbackReceipt(target, user, summary?.fluxpay_env));
    } finally {
      setLoadingReceipt(false);
    }
  };

  const handleShareReceipt = (r: WalletTopupReceipt) => {
    const lines = [
      'STRUK PEMBAYARAN SALDO GRATOZ',
      r.issuer_name,
      '--------------------------------',
      `No. Struk   : ${r.receipt_number}`,
      `Order ID    : ${r.order_id}`,
      `ID FluxPay  : ${r.gateway_transaction_id || '-'}`,
      `Status      : ${r.status_label}`,
      `Metode      : ${r.method_label}`,
      `Nominal     : ${formatIdr(r.amount)}`,
      `Biaya Admin : ${formatIdr(r.fee)}`,
      `Total Bayar : ${formatIdr(r.total_payment)}`,
      `Dibuat      : ${formatDateTimeId(r.created_at)}`,
      ...(r.paid_at ? [`Lunas       : ${formatDateTimeId(r.paid_at)}`] : []),
    ];
    void Share.share({
      title: `Struk ${r.receipt_number}`,
      message: lines.join('\n'),
    });
  };

  const balance = summary?.wallet_balance ?? user?.wallet_balance ?? 0;

  const pendingOrRetryableList = useMemo(
    () => (summary?.topups ?? []).filter((t) => t.status === 'pending' || Boolean(t.can_retry)),
    [summary?.topups],
  );

  const chargeRemainingSecs = activeTopup ? getSecondsUntil(activeTopup.expires_at, nowMs) : 0;
  const orderWindowRemainingSecs = activeTopup ? getSecondsUntil(activeTopup.order_expires_at, nowMs) : 0;

  const content = (
    <>
      <View style={[styles.header, isPage && { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.headerLeft}>
          {isPage && (
            <TouchableOpacity
              onPress={onClose}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ArrowLeft size={20} color="#fff" />
            </TouchableOpacity>
          )}
          <View style={styles.headerIcon}>
            <Wallet size={20} color="#fff" />
          </View>
          <View>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerTitle}>Saldo Gratoz</Text>
              {summary?.fluxpay_env && (
                <View
                  style={[
                    styles.envPill,
                    summary.fluxpay_env === 'production' ? styles.envProd : styles.envSandbox,
                  ]}
                >
                  <Text
                    style={[
                      styles.envPillText,
                      summary.fluxpay_env === 'production' ? styles.envProdText : styles.envSandboxText,
                    ]}
                  >
                    {summary.fluxpay_env === 'production' ? 'PROD' : 'SANDBOX'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.headerSubRow}>
              <ShieldCheck size={12} color="#D1FAE5" />
              <Text style={styles.headerSub}>FluxPay • OWASP & HMAC Secured</Text>
            </View>
          </View>
        </View>
        {!isPage && (
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          isPage && { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={!isPage}
      >
            <View style={styles.balanceCard}>
              <View>
                <Text style={styles.balanceLabel}>Saldo Aktif Saat Ini</Text>
                <Text style={styles.balanceValue}>{formatIdr(balance)}</Text>
              </View>
              {(activeTopup || receiptData) && (
                <TouchableOpacity
                  onPress={() => {
                    setReceiptData(null);
                    setActiveTopup(null);
                  }}
                  style={styles.topupAgainBtn}
                >
                  <Text style={styles.topupAgainText}>+ Top-up Baru</Text>
                </TouchableOpacity>
              )}
            </View>

            {summary && !receiptData && (
              <View style={styles.tabBar}>
                <TouchableOpacity
                  onPress={() => {
                    setActiveTab('topup');
                    setActiveTopup(null);
                  }}
                  style={[styles.tabBtn, activeTab === 'topup' && !activeTopup && styles.tabBtnActive]}
                >
                  <Text
                    style={[styles.tabText, activeTab === 'topup' && !activeTopup && styles.tabTextActive]}
                  >
                    Top-up
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setActiveTab('pending');
                    if (!activeTopup && pendingOrRetryableList.length > 0) {
                      setActiveTopup(pendingOrRetryableList[0]);
                    }
                  }}
                  style={[
                    styles.tabBtn,
                    (activeTab === 'pending' || (activeTab === 'topup' && activeTopup !== null)) &&
                      styles.tabBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      (activeTab === 'pending' || (activeTab === 'topup' && activeTopup !== null)) &&
                        styles.tabTextActive,
                    ]}
                  >
                    Pending{pendingOrRetryableList.length > 0 ? ` (${pendingOrRetryableList.length})` : ''}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setActiveTab('history');
                    setActiveTopup(null);
                  }}
                  style={[styles.tabBtn, activeTab === 'history' && !activeTopup && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === 'history' && !activeTopup && styles.tabTextActive,
                    ]}
                  >
                    Riwayat & Struk
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {loading && !summary ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={COLORS.forest} />
                <Text style={styles.loadingText}>Memuat dompet...</Text>
              </View>
            ) : receiptData ? (
              /* Receipt / Struk Pembayaran View */
              <View style={styles.receiptCard}>
                <View style={styles.receiptTopBar}>
                  <TouchableOpacity onPress={() => setReceiptData(null)} style={styles.backLinkBtn}>
                    <ArrowLeft size={14} color={COLORS.forest} />
                    <Text style={styles.backLinkText}>Kembali</Text>
                  </TouchableOpacity>
                  <View
                    style={[
                      styles.statusBadge,
                      receiptData.status === 'paid'
                        ? styles.badgePaid
                        : receiptData.status === 'pending'
                          ? styles.badgePending
                          : styles.badgeOther,
                    ]}
                  >
                    <Text style={styles.statusText}>{receiptData.status_label}</Text>
                  </View>
                </View>

                {loadingReceipt ? (
                  <View style={styles.loadingWrap}>
                    <ActivityIndicator color={COLORS.forest} />
                    <Text style={styles.loadingText}>Menyiapkan struk...</Text>
                  </View>
                ) : (
                  <View style={styles.receiptBody}>
                    <View style={styles.receiptHeaderBox}>
                      <Text style={styles.receiptTitle}>STRUK PEMBAYARAN GRATOZ</Text>
                      <Text style={styles.receiptSub}>{receiptData.issuer_name}</Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>No. Struk</Text>
                      <Text style={styles.receiptVal}>{receiptData.receipt_number}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Order ID</Text>
                      <Text style={styles.receiptVal}>{receiptData.order_id}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>ID FluxPay</Text>
                      <Text style={styles.receiptVal}>{receiptData.gateway_transaction_id || '-'}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Metode</Text>
                      <Text style={styles.receiptVal}>{receiptData.method_label}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Pelanggan</Text>
                      <Text style={styles.receiptVal}>{receiptData.customer_name}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Lingkungan</Text>
                      <Text style={styles.receiptVal}>{receiptData.environment}</Text>
                    </View>

                    <View style={styles.receiptDivider} />

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Nominal Saldo</Text>
                      <Text style={styles.receiptVal}>{formatIdr(receiptData.amount)}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Biaya Layanan</Text>
                      <Text style={styles.receiptVal}>{formatIdr(receiptData.fee)}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptTotalKey}>Total Pembayaran</Text>
                      <Text style={styles.receiptTotalVal}>{formatIdr(receiptData.total_payment)}</Text>
                    </View>

                    <View style={styles.receiptDivider} />

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Dibuat Pada</Text>
                      <Text style={styles.receiptVal}>{formatDateTimeId(receiptData.created_at)}</Text>
                    </View>
                    {receiptData.paid_at ? (
                      <View style={styles.receiptRow}>
                        <Text style={styles.receiptKey}>Lunas Pada</Text>
                        <Text style={[styles.receiptVal, { color: COLORS.forest }]}>
                          {formatDateTimeId(receiptData.paid_at)}
                        </Text>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      onPress={() => handleShareReceipt(receiptData)}
                      style={styles.checkoutBtn}
                    >
                      <FileText size={15} color="#fff" />
                      <Text style={styles.checkoutBtnText}>Bagikan / Simpan Struk</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : activeTopup ? (
              <View style={styles.activeBox}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.mutedLabel}>Order ID (Tetap Sama)</Text>
                    <Text style={styles.refText} numberOfLines={1}>
                      {activeTopup.reference_id}
                    </Text>
                    {(activeTopup.attempt_count ?? 1) > 1 && (
                      <Text style={styles.renewSubText}>
                        Kode diperbarui #{activeTopup.attempt_count} • Order & nominal sama
                      </Text>
                    )}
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
                    <Text style={styles.statusText}>{getStatusLabel(activeTopup.status)}</Text>
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <View style={styles.amountCol}>
                    <Text style={styles.mutedLabel}>Nominal</Text>
                    <Text style={styles.amountVal}>{formatIdr(activeTopup.amount)}</Text>
                  </View>
                  <View style={styles.amountCol}>
                    <Text style={styles.mutedLabel}>Biaya</Text>
                    <Text style={styles.amountVal}>{formatIdr(activeTopup.fee)}</Text>
                  </View>
                  <View style={styles.amountCol}>
                    <Text style={styles.mutedLabel}>Total Bayar</Text>
                    <Text style={[styles.amountVal, { color: COLORS.forest }]}>
                      {formatIdr(activeTopup.total_payment || activeTopup.amount)}
                    </Text>
                  </View>
                </View>

                {activeTopup.status !== 'paid' && activeTopup.status !== 'cancelled' && (
                  <View style={styles.timerRow}>
                    <View style={styles.timerBoxAmber}>
                      <Clock size={13} color="#92400E" />
                      <View>
                        <Text style={styles.timerLabelAmber}>Batas Kode (30m)</Text>
                        <Text style={styles.timerValAmber}>
                          {chargeRemainingSecs > 0 ? formatCountdown(chargeRemainingSecs) : 'Diperbarui...'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.timerBoxGreen}>
                      <ShieldCheck size={13} color={COLORS.forest} />
                      <View>
                        <Text style={styles.timerLabelGreen}>Masa Order (24 Jam)</Text>
                        <Text style={styles.timerValGreen}>
                          {orderWindowRemainingSecs > 0 ? formatCountdown(orderWindowRemainingSecs) : 'Habis'}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                {activeTopup.status === 'paid' ? (
                  <View style={{ gap: 10 }}>
                    <View style={styles.paidBanner}>
                      <CheckCircle2 size={18} color="#047857" />
                      <Text style={styles.paidText}>
                        Pembayaran berhasil! Saldo {formatIdr(activeTopup.amount)} telah masuk.
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleOpenReceipt(activeTopup)}
                      style={styles.checkoutBtn}
                    >
                      <FileText size={15} color="#fff" />
                      <Text style={styles.checkoutBtnText}>Lihat Struk Pembayaran</Text>
                    </TouchableOpacity>
                  </View>
                ) : retrying ? (
                  <View style={styles.loadingWrap}>
                    <ActivityIndicator color={COLORS.forest} />
                    <Text style={styles.loadingText}>
                      Membuat kode pembayaran baru dengan Order ID & nominal yang sama...
                    </Text>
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

                    {activeTopup.checkout_url &&
                    (activeTopup.method_type === 'ewallet' ||
                      activeTopup.method_type === 'payment_link' ||
                      (!activeTopup.payment_payload?.qr_string &&
                        !activeTopup.payment_payload?.va_number &&
                        !activeTopup.payment_payload?.payment_code)) ? (
                      <TouchableOpacity
                        onPress={() => safeOpenExternalUrl(activeTopup.checkout_url)}
                        style={styles.checkoutBtn}
                      >
                        <Text style={styles.checkoutBtnText}>
                          Lanjutkan Pembayaran {activeTopup.method_code || 'E-Wallet'}
                        </Text>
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
                        onPress={() => handleOpenReceipt(activeTopup)}
                        style={styles.receiptMiniBtn}
                      >
                        <FileText size={14} color="#334155" />
                        <Text style={styles.receiptMiniBtnText}>Struk</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleCancelTopup}
                        disabled={cancelling}
                        style={styles.cancelBtn}
                      >
                        <XCircle size={15} color="#BE123C" />
                        <Text style={styles.cancelBtnText}>Batal</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : activeTopup.can_retry || (activeTopup.status !== 'cancelled' && orderWindowRemainingSecs > 0) ? (
                  <View style={styles.retryCard}>
                    <Text style={styles.retryHint}>
                      Masa bayar 30 menit sudah habis, namun order masih berlaku dalam 24 jam. Perbarui kode
                      bayar dengan ID pesanan & nominal yang sama.
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRetryTopup(activeTopup, false)}
                      style={styles.checkoutBtn}
                    >
                      <RotateCcw size={15} color="#fff" />
                      <Text style={styles.checkoutBtnText}>Perbarui Kode Bayar (Order Sama)</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.mutedLabel}>
                      Transaksi berstatus {getStatusLabel(activeTopup.status)}. Silakan buat top-up baru.
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleOpenReceipt(activeTopup)}
                      style={styles.receiptMiniBtnFull}
                    >
                      <FileText size={14} color="#334155" />
                      <Text style={styles.receiptMiniBtnText}>Lihat Struk</Text>
                    </TouchableOpacity>
                  </View>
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

                {pendingOrRetryableList.length > 0 && (
                  <View style={styles.pendingBannerBox}>
                    <Text style={styles.pendingBannerTitle}>
                      Menunggu Pembayaran ({pendingOrRetryableList.length} • 24 Jam)
                    </Text>
                    {pendingOrRetryableList.slice(0, 3).map((item) => (
                      <View key={item.id} style={styles.pendingBannerRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pendingRowAmt}>
                            {formatIdr(item.amount)} • {item.method_code || item.method_type.toUpperCase()}
                          </Text>
                          <Text style={styles.pendingRowRef} numberOfLines={1}>
                            {item.reference_id}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            setActiveTopup(item);
                            if (item.can_retry) {
                              void handleRetryTopup(item, false);
                            }
                          }}
                          style={styles.pendingRowBtn}
                        >
                          <Text style={styles.pendingRowBtnText}>
                            {item.can_retry ? 'Perbarui' : 'Bayar'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.rowBetween}>
                  <Text style={styles.fieldLabel}>Pilih Nominal Top-up</Text>
                  <Text style={styles.mutedLabel}>Min. {formatIdr(minTopup)}</Text>
                </View>

                <View style={styles.presetGrid}>
                  {PRESET_AMOUNTS.map((preset) => {
                    const active = numericAmount === preset;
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
                  placeholder={`Nominal top-up (min ${formatIdr(minTopup)})`}
                  style={styles.input}
                />

                {isBelowQrisThreshold && (
                  <View style={styles.infoBox}>
                    <Info size={16} color={COLORS.forest} />
                    <Text style={styles.infoBoxText}>
                      Nominal di bawah {formatIdr(qrisOnlyBelow)} hanya mengaktifkan metode QRIS dan langsung
                      diproses melalui QRIS.
                    </Text>
                  </View>
                )}

                <View style={styles.rowBetween}>
                  <Text style={styles.fieldLabel}>Metode Pembayaran (FluxPay)</Text>
                  <Text style={styles.mutedLabel}>
                    {methods.filter((m) => isMethodEligible(m, numericAmount).ok).length}/{methods.length} aktif
                  </Text>
                </View>

                <View style={styles.methodGrid}>
                  {methods.map((m) => {
                    const check = isMethodEligible(m, numericAmount);
                    const active =
                      check.ok &&
                      selectedMethodType === m.type &&
                      (m.type === 'qris' || selectedMethodCode === m.code);
                    const feeLabel = getMethodFeeLabel(m, numericAmount);
                    return (
                      <TouchableOpacity
                        key={`${m.type}-${m.code}`}
                        disabled={!check.ok}
                        onPress={() => {
                          setSelectedMethodType(m.type);
                          setSelectedMethodCode(m.code);
                        }}
                        style={[
                          styles.methodCard,
                          active && styles.methodCardActive,
                          !check.ok && styles.methodCardDisabled,
                        ]}
                      >
                        <Text numberOfLines={1} style={[styles.methodName, active && { color: COLORS.forest }]}>
                          {m.name}
                        </Text>
                        <Text style={styles.methodType}>
                          {check.ok ? m.type.toUpperCase() : check.reason}
                        </Text>
                        {feeLabel && check.ok ? (
                          <Text style={styles.methodFee}>{feeLabel}</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedMethodType === 'ewallet' && !isBelowQrisThreshold && (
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
                  <Text style={styles.submitBtnText}>
                    {isBelowQrisThreshold ? 'Bayar Langsung via QRIS' : 'Lanjutkan Top-up Saldo'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Riwayat Top-up, Mutasi Saldo & Struk */}
            {!receiptData && (activeTab === 'history' || (activeTab === 'pending' && !activeTopup)) && (
              <View style={styles.historySection}>
                <Text style={styles.fieldLabel}>
                  {activeTab === 'pending' ? 'Pembayaran Menunggu (< 24 Jam)' : 'Riwayat Pembelian & Cetak Struk'}
                </Text>
                {(activeTab === 'pending' ? pendingOrRetryableList : summary?.topups ?? []).length === 0 ? (
                  <Text style={styles.mutedLabel}>
                    {activeTab === 'pending'
                      ? 'Tidak ada pembayaran yang sedang menunggu.'
                      : 'Belum ada riwayat pembelian top-up.'}
                  </Text>
                ) : (
                  (activeTab === 'pending' ? pendingOrRetryableList : summary?.topups ?? []).map((item) => (
                    <View key={item.id} style={styles.historyRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.historyAmt}>
                          {formatIdr(item.amount)} • {getStatusLabel(item.status)}
                        </Text>
                        <Text style={styles.historyRef} numberOfLines={1}>
                          {item.reference_id} • {formatDateTimeId(item.paid_at || item.created_at)}
                        </Text>
                      </View>
                      <View style={styles.historyBtns}>
                        {(item.status === 'pending' || item.can_retry) && (
                          <TouchableOpacity
                            onPress={() => {
                              setActiveTab('pending');
                              setActiveTopup(item);
                              if (item.can_retry) {
                                void handleRetryTopup(item, false);
                              }
                            }}
                            style={styles.historyPayBtn}
                          >
                            <Text style={styles.historyPayBtnText}>
                              {item.can_retry ? 'Perbarui' : 'Bayar'}
                            </Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          onPress={() => handleOpenReceipt(item)}
                          style={styles.historyReceiptBtn}
                        >
                          <Text style={styles.historyReceiptBtnText}>Struk</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}

                {activeTab === 'history' && summary && summary.transactions.length > 0 && (
                  <View style={{ marginTop: 8, gap: 6 }}>
                    <Text style={styles.fieldLabel}>Mutasi Saldo (Top-up & Klaim)</Text>
                    {summary.transactions.slice(0, 10).map((tx) => (
                      <View key={tx.id} style={styles.historyRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.historyAmt} numberOfLines={1}>
                            {tx.description}
                          </Text>
                          <Text style={styles.historyRef}>{formatDateTimeId(tx.created_at)}</Text>
                        </View>
                        <Text
                          style={[
                            styles.historyAmt,
                            { color: tx.amount >= 0 ? '#047857' : '#BE123C' },
                          ]}
                        >
                          {tx.amount >= 0 ? '+' : ''}
                          {formatIdr(tx.amount)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
      </ScrollView>
    </>
  );

  if (isPage) {
    return <View style={styles.pageRoot}>{content}</View>;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>{content}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  tabTextActive: {
    color: COLORS.forest,
    fontWeight: '800',
  },
  pageRoot: { flex: 1, backgroundColor: '#F7FAF8' },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  envPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  envProd: { backgroundColor: '#6EE7B7' },
  envSandbox: { backgroundColor: '#FCD34D' },
  envPillText: { fontSize: 9, fontWeight: '900' },
  envProdText: { color: '#064E3B' },
  envSandboxText: { color: '#78350F' },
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
  loadingWrap: { paddingVertical: 28, alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12, color: '#64748B', textAlign: 'center' },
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
  renewSubText: { fontSize: 10, fontWeight: '700', color: '#047857', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgePaid: { backgroundColor: '#D1FAE5' },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeOther: { backgroundColor: '#FFE4E6' },
  statusText: { fontSize: 10, fontWeight: '800', color: '#0F172A' },
  amountRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 8,
  },
  amountCol: { flex: 1 },
  amountVal: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  timerRow: { flexDirection: 'row', gap: 8 },
  timerBoxAmber: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  timerLabelAmber: { fontSize: 10, color: '#92400E' },
  timerValAmber: { fontSize: 12, fontWeight: '800', color: '#78350F' },
  timerBoxGreen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  timerLabelGreen: { fontSize: 10, color: '#065F46' },
  timerValGreen: { fontSize: 12, fontWeight: '800', color: COLORS.forest },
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
  actionRow: { flexDirection: 'row', gap: 6 },
  checkBtn: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  checkBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  receiptMiniBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  receiptMiniBtnFull: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  receiptMiniBtnText: { color: '#334155', fontSize: 12, fontWeight: '700' },
  cancelBtn: {
    backgroundColor: '#FFF1F2',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cancelBtnText: { color: '#BE123C', fontSize: 12, fontWeight: '700' },
  retryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    gap: 10,
  },
  retryHint: { fontSize: 12, color: '#475569', lineHeight: 17 },
  formWrap: { gap: 12 },
  warnBox: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  warnText: { fontSize: 12, color: '#92400E' },
  pendingBannerBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  pendingBannerTitle: { fontSize: 11, fontWeight: '800', color: '#78350F' },
  pendingBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 9,
    gap: 8,
  },
  pendingRowAmt: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  pendingRowRef: { fontSize: 10, color: '#64748B' },
  pendingRowBtn: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pendingRowBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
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
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
  },
  infoBoxText: { flex: 1, fontSize: 11, color: '#065F46', lineHeight: 16 },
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
  methodCardDisabled: { backgroundColor: '#F1F5F9', opacity: 0.5 },
  methodName: { fontSize: 12, fontWeight: '700', color: '#1E293B' },
  methodType: { fontSize: 10, color: '#64748B', marginTop: 2 },
  methodFee: { fontSize: 10, fontWeight: '700', color: '#047857', marginTop: 2 },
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
  receiptCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  receiptTopBar: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backLinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backLinkText: { fontSize: 12, fontWeight: '700', color: COLORS.forest },
  receiptBody: { padding: 14, gap: 7 },
  receiptHeaderBox: {
    alignItems: 'center',
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderBottomColor: '#CBD5E1',
  },
  receiptTitle: { fontSize: 14, fontWeight: '900', color: COLORS.forest },
  receiptSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  receiptKey: { fontSize: 11, color: '#64748B' },
  receiptVal: { fontSize: 11, fontWeight: '700', color: '#0F172A', textAlign: 'right', flexShrink: 1 },
  receiptDivider: { borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: '#CBD5E1', marginVertical: 4 },
  receiptTotalKey: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  receiptTotalVal: { fontSize: 14, fontWeight: '900', color: COLORS.forest },
  historySection: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 12, gap: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  historyAmt: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  historyRef: { fontSize: 10, color: '#64748B', marginTop: 1 },
  historyBtns: { flexDirection: 'row', gap: 6 },
  historyPayBtn: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  historyPayBtnText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  historyReceiptBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  historyReceiptBtnText: { color: '#334155', fontSize: 10, fontWeight: '700' },
});
