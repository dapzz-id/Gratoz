import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import { sanitizeExternalHttpUrl } from '../utils/safeUrl';
import { PaymentMethodLogo } from './PaymentMethodLogo';
import type {
  FluxPayMethodType,
  FluxPayPaymentMethod,
  WalletSummaryResponse,
  WalletTopup,
  WalletTopupReceipt,
} from '../types/gratoz';

export type WalletModalTab = 'topup' | 'pending' | 'history';

interface WalletTopupModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: WalletModalTab;
  variant?: 'modal' | 'page';
  backLabel?: string;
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
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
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

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const METHOD_TYPE_LABELS: Record<string, string> = {
  qris: 'QRIS Instan',
  va: 'Virtual Account',
  ewallet: 'E-Wallet',
  retail: 'Gerai Ritel',
  payment_link: 'Payment Link',
};

function getMethodDisplay(m: FluxPayPaymentMethod): { title: string; subtitle: string } {
  if (m.type === 'qris') {
    return {
      title: 'QRIS',
      subtitle: 'Semua E-Wallet & M-Banking',
    };
  }
  const cleanName = m.name.replace(/\s+Virtual Account$/i, ' VA');
  return {
    title: cleanName,
    subtitle: METHOD_TYPE_LABELS[m.type] || m.type.toUpperCase(),
  };
}

function getMethodFeeLabel(m: FluxPayPaymentMethod, amount: number): string | null {
  if (!m.fee) return null;
  let pct = Number(m.fee.percent || 0);
  let flat = Number(m.fee.flat || 0);

  if (m.fee.tiers && m.fee.tiers.length > 0 && amount > 0) {
    const matchedTier = m.fee.tiers.find((t) => amount >= t.min && amount <= t.max);
    if (matchedTier) {
      pct = Number(matchedTier.percent || 0);
      flat = Number(matchedTier.flat || 0);
    }
  }

  if (pct === 0 && flat === 0) return 'Gratis admin';
  const parts: string[] = [];
  if (pct > 0) parts.push(`${String(pct).replace('.', ',')}%`);
  if (flat > 0) parts.push(formatIdr(flat));
  return parts.join(' + ');
}

function getStatusBadgeMeta(status: WalletTopup['status']): { label: string; cls: string } {
  switch (status) {
    case 'paid':
      return { label: 'LUNAS', cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200' };
    case 'pending':
      return { label: 'MENUNGGU BAYAR', cls: 'bg-amber-100 text-amber-800 border border-amber-200' };
    case 'expired':
      return { label: 'KEDALUWARSA', cls: 'bg-orange-100 text-orange-800 border border-orange-200' };
    case 'cancelled':
      return { label: 'DIBATALKAN', cls: 'bg-slate-200 text-slate-700 border border-slate-300' };
    default:
      return { label: 'GAGAL', cls: 'bg-rose-100 text-rose-800 border border-rose-200' };
  }
}

function buildFallbackReceipt(
  topup: WalletTopup,
  user: { name?: string | null; email?: string | null; phone?: string | null } | null,
  fluxpayEnv?: 'sandbox' | 'production',
): WalletTopupReceipt {
  const statusMeta = getStatusBadgeMeta(topup.status);
  const methodLabel =
    topup.method_type === 'qris'
      ? 'QRIS'
      : topup.method_type === 'va'
        ? `${topup.payment_payload?.bank_name || topup.method_code || ''} Virtual Account`
        : `${topup.method_code || topup.method_type.toUpperCase()}`;

  return {
    receipt_number: topup.receipt_number || `INV-${topup.reference_id}`,
    order_id: topup.reference_id,
    gateway_transaction_id: topup.fluxpay_transaction_id,
    environment: fluxpayEnv === 'production' ? 'Production' : 'Sandbox',
    status: topup.status,
    status_label: statusMeta.label,
    method_type: topup.method_type,
    method_code: topup.method_code,
    method_label: methodLabel.trim(),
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
  open,
  onClose,
  initialTab = 'topup',
  variant = 'modal',
  backLabel = 'Kembali',
}: WalletTopupModalProps) {
  const isPage = variant === 'page';
  const { user, refreshUser } = useAuth();
  const { confirm } = useConfirm();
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

  // Force auto-QRIS whenever nominal < 10.000 or current selected method becomes ineligible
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
    if (!open) {
      setReceiptData(null);
      autoRenewGuardRef.current = null;
      return;
    }
    if (!user) {
      onClose();
      dispatchAuthPrompt({
        reason: 'required',
        feature: 'Membuka Saldo Gratoz',
      });
      return;
    }
    setActiveTab(initialTab);
    setReceiptData(null);
    setCustomerPhone(user.phone || '');
    loadWallet(false);
  }, [open, user?.id, initialTab]);

  // Live 1s countdown ticker while modal is open on an active order
  useEffect(() => {
    if (!open || !activeTopup || activeTopup.status === 'paid' || activeTopup.status === 'cancelled') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, activeTopup?.id, activeTopup?.status]);

  // Auto-poll pending transaction every 12 seconds (important for Sandbox where webhook is unavailable)
  useEffect(() => {
    if (!open || !activeTopup || activeTopup.status !== 'pending') return;
    const timer = window.setInterval(async () => {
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
        // Silent background poll failure
      }
    }, 12000);
    return () => window.clearInterval(timer);
  }, [open, activeTopup?.id, activeTopup?.status]);

  const handleRetryTopup = async (target: WalletTopup, automatic = false) => {
    if (retrying) return;
    setRetrying(true);
    try {
      const res = await apiRequest<{
        topup: WalletTopup;
        wallet_balance: number;
        renewed: boolean;
        message?: string;
      }>(`/wallet/topups/${target.id}/retry`, {
        method: 'POST',
        body: JSON.stringify({
          return_url: window.location.origin + '/wallet?tab=pending',
        }),
      });
      setActiveTopup(res.topup);
      if (res.topup.status === 'paid') {
        showToast(res.message || 'Pembayaran terkonfirmasi! Saldo sudah masuk.', 'success');
        await refreshUser();
      } else if (res.renewed) {
        showToast(
          automatic
            ? `Masa bayar 30 menit berakhir. Kode bayar baru dibuat otomatis (Order ${res.topup.reference_id}).`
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

  // Auto-generate new gateway charge (same Order ID & nominal) when 30m TTL expires inside 24h window
  useEffect(() => {
    if (!open || !activeTopup || loading || retrying) return;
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
    open,
    loading,
    activeTopup?.id,
    activeTopup?.status,
    activeTopup?.expires_at,
    activeTopup?.attempt_count,
    nowMs,
    retrying,
  ]);

  const pendingOrRetryableList = useMemo(
    () => (summary?.topups ?? []).filter((t) => t.status === 'pending' || Boolean(t.can_retry)),
    [summary?.topups],
  );

  if (!open) return null;

  const handleSelectMethod = (m: FluxPayPaymentMethod) => {
    const check = isMethodEligible(m, numericAmount);
    if (!check.ok) {
      showToast(
        numericAmount < qrisOnlyBelow
          ? `Nominal di bawah ${formatIdr(qrisOnlyBelow)} hanya dapat menggunakan QRIS.`
          : `Metode ${m.name} membutuhkan ${check.reason}.`,
        'info',
      );
      return;
    }
    setSelectedMethodType(m.type);
    setSelectedMethodCode(m.code);
  };

  const handleCreateTopup = async (e: React.FormEvent) => {
    e.preventDefault();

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
      const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({
          amount: numericAmount,
          method_type: effectiveMethodType,
          method_code: effectiveMethodCode,
          customer_phone: effectiveMethodType === 'ewallet' ? customerPhone.trim() : undefined,
          return_url: window.location.origin + '/wallet?tab=pending',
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
        showToast(`Status saat ini: ${getStatusBadgeMeta(res.topup.status).label}`, 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memeriksa status.', 'error');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCancelTopup = async () => {
    if (!activeTopup) return;
    const ok = await confirm({
      title: 'Batalkan Pembayaran Top-up?',
      description: `Tagihan ${activeTopup.reference_id} sebesar ${formatIdr(activeTopup.amount)} akan dibatalkan dan tidak dapat dilanjutkan.`,
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      tone: 'danger',
      icon: 'warning',
    });
    if (!ok) return;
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

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} disalin.`, 'success');
    } catch {
      showToast('Gagal menyalin teks.', 'error');
    }
  };

  const handleCopyReceipt = (r: WalletTopupReceipt) => {
    const lines = [
      '================================',
      'STRUK PEMBAYARAN SALDO GRATOZ',
      r.issuer_name,
      '================================',
      `No. Struk   : ${r.receipt_number}`,
      `Order ID    : ${r.order_id}`,
      `ID FluxPay  : ${r.gateway_transaction_id || '-'}`,
      `Status      : ${r.status_label}`,
      `Lingkungan  : ${r.environment}`,
      `Metode      : ${r.method_label}`,
      `Pelanggan   : ${r.customer_name}`,
      '--------------------------------',
      `Nominal     : ${formatIdr(r.amount)}`,
      `Biaya Admin : ${formatIdr(r.fee)}`,
      `Total Bayar : ${formatIdr(r.total_payment)}`,
      '--------------------------------',
      `Dibuat      : ${formatDateTimeId(r.created_at)}`,
      `Lunas       : ${formatDateTimeId(r.paid_at)}`,
      '================================',
    ];
    void copyText(lines.join('\n'), 'Struk pembayaran');
  };

  const handlePrintReceipt = (r: WalletTopupReceipt) => {
    const win = window.open('', '_blank', 'width=480,height=760');
    if (!win) {
      showToast('Popup diblokir browser. Izinkan popup atau gunakan Salin Struk.', 'info');
      return;
    }

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(r.receipt_number)} - Struk Pembayaran GRATOZ</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: #f8fafc; margin: 0; padding: 24px; color: #0f172a; }
    .card { max-width: 400px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; padding: 24px; }
    .brand { text-align: center; border-bottom: 1.5px dashed #cbd5e1; padding-bottom: 14px; margin-bottom: 14px; }
    .brand h1 { margin: 0; font-size: 20px; color: #044B2F; letter-spacing: 0.5px; }
    .brand p { margin: 4px 0 0; font-size: 11px; color: #64748b; }
    .badge { display: inline-block; margin-top: 10px; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; background: ${r.status === 'paid' ? '#dcfce7' : '#fef3c7'}; color: ${r.status === 'paid' ? '#166534' : '#92400e'}; }
    .row { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; padding: 5px 0; }
    .row span:first-child { color: #64748b; }
    .row strong { text-align: right; word-break: break-all; }
    .divider { border-top: 1.5px dashed #cbd5e1; margin: 12px 0; }
    .total { font-size: 15px; font-weight: 900; color: #044B2F; }
    .foot { text-align: center; font-size: 10px; color: #64748b; margin-top: 16px; }
    @media print { body { background: #fff; padding: 0; } .card { border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <h1>GRATOZ</h1>
      <p>${escapeHtml(r.issuer_name)}</p>
      <span class="badge">${escapeHtml(r.status_label)}</span>
    </div>
    <div class="row"><span>No. Struk</span><strong>${escapeHtml(r.receipt_number)}</strong></div>
    <div class="row"><span>ID Pesanan</span><strong>${escapeHtml(r.order_id)}</strong></div>
    <div class="row"><span>ID FluxPay</span><strong>${escapeHtml(r.gateway_transaction_id || '-')}</strong></div>
    <div class="row"><span>Lingkungan</span><strong>${escapeHtml(r.environment)}</strong></div>
    <div class="row"><span>Metode Bayar</span><strong>${escapeHtml(r.method_label)}</strong></div>
    <div class="row"><span>Pelanggan</span><strong>${escapeHtml(r.customer_name)}</strong></div>
    <div class="divider"></div>
    <div class="row"><span>Nominal Saldo</span><strong>${escapeHtml(formatIdr(r.amount))}</strong></div>
    <div class="row"><span>Biaya Layanan</span><strong>${escapeHtml(formatIdr(r.fee))}</strong></div>
    <div class="row total"><span>Total Pembayaran</span><strong>${escapeHtml(formatIdr(r.total_payment))}</strong></div>
    <div class="divider"></div>
    <div class="row"><span>Dibuat Pada</span><strong>${escapeHtml(formatDateTimeId(r.created_at))}</strong></div>
    ${r.paid_at ? `<div class="row"><span>Dibayar Pada</span><strong>${escapeHtml(formatDateTimeId(r.paid_at))}</strong></div>` : ''}
    <div class="foot">Diproses resmi melalui ${escapeHtml(r.gateway_name)}</div>
  </div>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      try {
        win.print();
      } catch {
        // Ignore if popup was closed before print triggered
      }
    }, 150);
  };

  const balance = summary?.wallet_balance ?? user?.wallet_balance ?? 0;

  const chargeRemainingSecs = activeTopup ? getSecondsUntil(activeTopup.expires_at, nowMs) : 0;
  const orderWindowRemainingSecs = activeTopup ? getSecondsUntil(activeTopup.order_expires_at, nowMs) : 0;

  const walletCard = (
    <div
      className={
        isPage
          ? 'bg-white w-full rounded-3xl shadow-[0_8px_28px_-14px_rgba(6,78,59,0.16)] border border-slate-200 overflow-hidden flex flex-col'
          : 'bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col'
      }
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#044B2F] to-[#087A4D] px-5 py-4 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold leading-tight">Saldo Gratoz</h2>
              {summary?.fluxpay_env && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                    summary.fluxpay_env === 'production'
                      ? 'bg-emerald-300 text-[#044B2F]'
                      : 'bg-amber-300 text-amber-950'
                  }`}
                >
                  {summary.fluxpay_env === 'production' ? 'PROD' : 'SANDBOX'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-emerald-100 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Powered by FluxPay (HMAC & OWASP Secured)
            </p>
          </div>
        </div>
        {!isPage && (
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={isPage ? 'p-5 sm:p-6 space-y-5' : 'p-5 overflow-y-auto space-y-4'}>
          {/* Current Balance */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-800">Saldo Aktif Saat Ini</p>
              <p className="text-2xl font-black text-[#044B2F] mt-0.5">{formatIdr(balance)}</p>
            </div>
            {(activeTopup || receiptData) && (
              <button
                type="button"
                onClick={() => {
                  setReceiptData(null);
                  setActiveTopup(null);
                }}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#044B2F] text-white hover:bg-[#033A24] cursor-pointer shrink-0"
              >
                + Top-up Baru
              </button>
            )}
          </div>

          {summary?.fluxpay_key_mismatch && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              <strong>Peringatan Konfigurasi:</strong> Environment FluxPay (
              <code>{summary.fluxpay_env}</code>) tidak cocok dengan prefix API key yang terpasang.
            </div>
          )}

          {/* 3-Tab Navigation: Top-up / Pending / Riwayat & Struk */}
          {summary && !receiptData && (
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('topup');
                  setActiveTopup(null);
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                  activeTab === 'topup' && !activeTopup
                    ? 'bg-white text-[#044B2F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Top-up Saldo
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('pending');
                  if (!activeTopup && pendingOrRetryableList.length > 0) {
                    setActiveTopup(pendingOrRetryableList[0]);
                  }
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 ${
                  activeTab === 'pending' || (activeTab === 'topup' && activeTopup !== null)
                    ? 'bg-white text-[#044B2F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Pending</span>
                {pendingOrRetryableList.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9.5px] font-black">
                    {pendingOrRetryableList.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('history');
                  setActiveTopup(null);
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                  activeTab === 'history' && !activeTopup
                    ? 'bg-white text-[#044B2F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Riwayat & Struk
              </button>
            </div>
          )}

          {loading && !summary ? (
            <div className="py-10 flex items-center justify-center text-slate-500 gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat dompet...
            </div>
          ) : receiptData ? (
            /* Receipt / Struk Pembayaran View */
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setReceiptData(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#044B2F] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Detail
                </button>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${getStatusBadgeMeta(receiptData.status).cls}`}>
                  {receiptData.status_label}
                </span>
              </div>

              {loadingReceipt ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" /> Menyiapkan struk pembayaran...
                </div>
              ) : (
                <div className="p-4 space-y-3 text-xs">
                  <div className="text-center border-b border-dashed border-slate-200 pb-3">
                    <p className="text-sm font-black text-[#044B2F]">STRUK PEMBAYARAN GRATOZ</p>
                    <p className="text-[11px] text-slate-500">{receiptData.issuer_name}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">No. Struk</span>
                      <span className="font-mono font-bold text-slate-900">{receiptData.receipt_number}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Order ID</span>
                      <span className="font-mono font-bold text-slate-900">{receiptData.order_id}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">ID FluxPay</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {receiptData.gateway_transaction_id || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Metode Bayar</span>
                      <span className="font-bold text-slate-900">{receiptData.method_label}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Pelanggan</span>
                      <span className="font-semibold text-slate-900">{receiptData.customer_name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Mode Gateway</span>
                      <span className="font-semibold text-slate-700">{receiptData.environment}</span>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-200 pt-2.5 space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Nominal Saldo Masuk</span>
                      <span className="font-bold text-slate-900">{formatIdr(receiptData.amount)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Biaya Layanan</span>
                      <span className="font-bold text-slate-900">{formatIdr(receiptData.fee)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-sm pt-1">
                      <span className="font-extrabold text-slate-900">Total Pembayaran</span>
                      <span className="font-black text-[#044B2F]">{formatIdr(receiptData.total_payment)}</span>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-200 pt-2.5 space-y-1 text-[11px] text-slate-500">
                    <div className="flex justify-between gap-2">
                      <span>Dibuat pada</span>
                      <span className="text-slate-700 font-medium">{formatDateTimeId(receiptData.created_at)}</span>
                    </div>
                    {receiptData.paid_at && (
                      <div className="flex justify-between gap-2">
                        <span>Lunas pada</span>
                        <span className="text-emerald-700 font-bold">{formatDateTimeId(receiptData.paid_at)}</span>
                      </div>
                    )}
                    {receiptData.order_expires_at && receiptData.status !== 'paid' && (
                      <div className="flex justify-between gap-2">
                        <span>Batas Pesanan (24 Jam)</span>
                        <span className="text-slate-700 font-medium">
                          {formatDateTimeId(receiptData.order_expires_at)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handlePrintReceipt(receiptData)}
                      className="py-2.5 px-3 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Cetak / PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyReceipt(receiptData)}
                      className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-200"
                    >
                      <Copy className="w-3.5 h-3.5" /> Salin Struk
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : activeTopup ? (
            /* Active Payment Instruction View */
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500">Order ID (Tetap Sama)</p>
                  <p className="text-xs font-mono font-bold text-slate-900 truncate">{activeTopup.reference_id}</p>
                  {(activeTopup.attempt_count ?? 1) > 1 && (
                    <p className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                      Kode bayar diperbarui #{activeTopup.attempt_count} • Order ID & nominal sama
                    </p>
                  )}
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${getStatusBadgeMeta(activeTopup.status).cls}`}>
                  {getStatusBadgeMeta(activeTopup.status).label}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs bg-white p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-500 block">Nominal Saldo</span>
                  <p className="font-bold text-slate-900">{formatIdr(activeTopup.amount)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Biaya</span>
                  <p className="font-bold text-slate-700">{formatIdr(activeTopup.fee)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Total Bayar</span>
                  <p className="font-extrabold text-[#044B2F]">
                    {formatIdr(activeTopup.total_payment || activeTopup.amount)}
                  </p>
                </div>
              </div>

              {/* Dual Timer Bar: 30m Gateway TTL + 24h Order Window */}
              {activeTopup.status !== 'paid' && activeTopup.status !== 'cancelled' && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <div>
                      <span className="text-amber-800 block text-[10px]">Sisa Waktu Kode (30m)</span>
                      <strong className="text-amber-950 font-mono">
                        {chargeRemainingSecs > 0 ? formatCountdown(chargeRemainingSecs) : 'Diperbarui...'}
                      </strong>
                    </div>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl px-3 py-2 flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
                    <div>
                      <span className="text-emerald-800 block text-[10px]">Masa Order (24 Jam)</span>
                      <strong className="text-[#044B2F] font-mono">
                        {orderWindowRemainingSecs > 0 ? formatCountdown(orderWindowRemainingSecs) : 'Habis'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {activeTopup.status === 'paid' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs font-semibold">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    Pembayaran berhasil! Saldo sebesar {formatIdr(activeTopup.amount)} telah masuk.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenReceipt(activeTopup)}
                    className="w-full py-2.5 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" /> Lihat Struk Pembayaran (Report)
                  </button>
                </div>
              ) : activeTopup.status === 'pending' && !retrying ? (
                <>
                  {/* QRIS */}
                  {activeTopup.payment_payload?.qr_string && (
                    <div className="flex flex-col items-center bg-white p-4 rounded-2xl border border-slate-200 gap-2">
                      <div className="flex items-center gap-2">
                        <PaymentMethodLogo code="QRIS" type="qris" />
                        <span className="text-xs font-extrabold text-slate-800">Scan Kode QRIS</span>
                      </div>
                      <QRCodeSVG value={activeTopup.payment_payload.qr_string} size={188} />
                      <p className="text-[11px] text-slate-500 text-center">
                        Scan QRIS menggunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking
                      </p>
                      {summary?.fluxpay_env === 'sandbox' && (
                        <p className="text-[10px] text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg text-center">
                          Mode Sandbox: Selesaikan simulasi bayar di Dashboard FluxPay memakai ID{' '}
                          <span className="font-mono font-bold">{activeTopup.fluxpay_transaction_id}</span>.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Virtual Account */}
                  {activeTopup.payment_payload?.va_number && (
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodLogo
                          code={activeTopup.payment_payload.bank_name || activeTopup.method_code}
                          type="va"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-500 truncate">
                            {activeTopup.payment_payload.bank_name || activeTopup.method_code} Virtual Account
                          </p>
                          <p className="text-base font-mono font-extrabold text-slate-900 truncate">
                            {activeTopup.payment_payload.va_number}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(activeTopup.payment_payload?.va_number || '', 'Nomor VA')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-[#044B2F] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" /> Salin
                      </button>
                    </div>
                  )}

                  {/* Retail Payment Code */}
                  {activeTopup.payment_payload?.payment_code && (
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodLogo
                          code={activeTopup.payment_payload.retailer || activeTopup.method_code}
                          type="retail"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-500 truncate">
                            Kode Bayar {activeTopup.payment_payload.retailer || activeTopup.method_code}
                          </p>
                          <p className="text-base font-mono font-extrabold text-slate-900 truncate">
                            {activeTopup.payment_payload.payment_code}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(activeTopup.payment_payload?.payment_code || '', 'Kode bayar')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-[#044B2F] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" /> Salin
                      </button>
                    </div>
                  )}

                  {/* E-Wallet / Payment Link Checkout URL (hidden for QRIS/VA/Retail which render directly inside popup) */}
                  {activeTopup.checkout_url &&
                    (activeTopup.method_type === 'ewallet' ||
                      activeTopup.method_type === 'payment_link' ||
                      (!activeTopup.payment_payload?.qr_string &&
                        !activeTopup.payment_payload?.va_number &&
                        !activeTopup.payment_payload?.payment_code)) && (
                      <button
                        type="button"
                        onClick={() => {
                          const url = sanitizeExternalHttpUrl(activeTopup.checkout_url);
                          if (!url) {
                            showToast('Tautan pembayaran tidak valid atau tidak aman.', 'error');
                            return;
                          }
                          const w = 460;
                          const h = 700;
                          const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
                          const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
                          const popup = window.open(
                            url,
                            'gratoz_payment_popup',
                            `popup=yes,width=${w},height=${h},left=${left},top=${top},noopener,noreferrer`,
                          );
                          if (!popup) {
                            window.open(url, '_blank', 'noopener,noreferrer');
                          }
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#044B2F] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#033A24] cursor-pointer"
                      >
                        Buka Popup Pembayaran {activeTopup.method_code || 'E-Wallet'}{' '}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCheckStatus}
                      disabled={checkingStatus}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {checkingStatus ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      Cek Status
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(activeTopup)}
                      className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Struk
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelTopup}
                      disabled={cancelling}
                      className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Batalkan
                    </button>
                  </div>
                </>
              ) : retrying ? (
                <div className="py-6 flex flex-col items-center justify-center gap-2 text-xs text-slate-600 bg-white rounded-xl border border-slate-200">
                  <Loader2 className="w-5 h-5 animate-spin text-[#044B2F]" />
                  <span>Membuat kode pembayaran baru dengan Order ID & nominal yang sama...</span>
                </div>
              ) : activeTopup.can_retry || (activeTopup.status !== 'cancelled' && orderWindowRemainingSecs > 0) ? (
                <div className="space-y-2.5 bg-white p-3.5 rounded-xl border border-amber-200 text-xs">
                  <p className="text-slate-700">
                    Kode bayar FluxPay berbatas 30 menit telah berakhir, namun pesanan Anda masih berlaku dalam batas{' '}
                    <strong>24 jam</strong>. Buat kode bayar baru dengan nominal & Order ID yang sama.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleRetryTopup(activeTopup, false)}
                    className="w-full py-2.5 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Generate Pembayaran Baru (Order Sama)
                  </button>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200">
                  <p>
                    Transaksi berstatus <strong>{getStatusBadgeMeta(activeTopup.status).label}</strong>. Batas
                    waktu pesanan 24 jam sudah berakhir atau dibatalkan.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(activeTopup)}
                      className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Lihat Struk
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTopup(null)}
                      className="flex-1 py-2 rounded-xl bg-[#044B2F] text-white font-bold cursor-pointer"
                    >
                      Buat Top-up Baru
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'history' && !activeTopup ? (
            /* Riwayat Pembelian Top-up & Mutasi Saldo (Cetak Struk) */
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-extrabold text-slate-800">Riwayat Pembelian Top-up</p>
                  <span className="text-[10px] font-semibold text-slate-500">
                    {summary?.topups.length ?? 0} transaksi
                  </span>
                </div>
                {!summary?.topups.length ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    Belum ada transaksi top-up.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                    {summary.topups.map((item) => {
                      const badge = getStatusBadgeMeta(item.status);
                      return (
                        <div
                          key={item.id}
                          className="bg-slate-50 px-3.5 py-2.5 rounded-2xl border border-slate-200/80 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-slate-900">{formatIdr(item.amount)}</span>
                                <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500">
                                  • {item.method_code || item.method_type.toUpperCase()}
                                </span>
                              </div>
                              <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                                {item.reference_id}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {formatDateTimeId(item.paid_at || item.created_at)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {(item.status === 'pending' || item.can_retry) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('pending');
                                  setActiveTopup(item);
                                  if (item.can_retry) {
                                    void handleRetryTopup(item, false);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#044B2F] text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                {item.can_retry ? 'Perbarui & Bayar' : 'Lanjut Bayar'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3 h-3" /> Lihat Struk
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePrintReceipt(buildFallbackReceipt(item, user, summary?.fluxpay_env))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[#044B2F] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" /> Cetak PDF
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {summary && summary.transactions.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-extrabold text-slate-800 mb-2">Mutasi Saldo (Top-up & Klaim)</p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {summary.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-100"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-slate-800 truncate">{tx.description}</p>
                          <p className="text-[10px] text-slate-500">{formatDateTimeId(tx.created_at)}</p>
                        </div>
                        <span
                          className={`font-extrabold whitespace-nowrap ${
                            tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {tx.amount >= 0 ? '+' : ''}
                          {formatIdr(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'pending' && !activeTopup ? (
            /* Empty / List state for Pending Tab */
            <div className="space-y-3">
              {pendingOrRetryableList.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-slate-600">
                    Tidak ada pembayaran yang sedang menunggu.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('topup')}
                    className="px-4 py-2 rounded-xl bg-[#044B2F] text-white text-xs font-bold cursor-pointer"
                  >
                    Buat Top-up Saldo
                  </button>
                </div>
              ) : (
                pendingOrRetryableList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 bg-amber-50/70 px-3.5 py-3 rounded-2xl border border-amber-200 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-900">
                        {formatIdr(item.amount)} • {item.method_code || item.method_type.toUpperCase()}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 truncate">{item.reference_id}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTopup(item);
                        if (item.can_retry) {
                          void handleRetryTopup(item, false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#044B2F] text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {item.can_retry ? 'Perbarui & Bayar' : 'Lanjut Bayar'}
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Create Top-up Form */
            <form onSubmit={handleCreateTopup} className="space-y-4">
              {summary && !summary.fluxpay_configured && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                  FluxPay API belum dikonfigurasi di server (.env backend). Hubungi admin untuk mengisi{' '}
                  <code>FLUXPAY_SLUG</code> dan <code>FLUXPAY_API_KEY</code>.
                </div>
              )}

              {/* Pending / Retryable Banner */}
              {pendingOrRetryableList.length > 0 && (
                <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-extrabold text-amber-900">
                      Menunggu Pembayaran ({pendingOrRetryableList.length})
                    </p>
                    <span className="text-[10px] font-semibold text-amber-700">Berlaku 24 jam</span>
                  </div>
                  <div className="space-y-1.5">
                    {pendingOrRetryableList.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-amber-100 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">
                            {formatIdr(item.amount)} • {item.method_code || item.method_type.toUpperCase()}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 truncate">{item.reference_id}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTopup(item);
                            if (item.can_retry) {
                              void handleRetryTopup(item, false);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#044B2F] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          {item.can_retry ? 'Perbarui & Bayar' : 'Lanjut Bayar'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">Pilih Nominal Top-up</label>
                  <span className="text-[10px] font-semibold text-slate-500">Min. {formatIdr(minTopup)}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {PRESET_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountText(String(preset))}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        numericAmount === preset
                          ? 'bg-[#044B2F] text-white border-[#044B2F]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      {formatIdr(preset)}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={minTopup}
                  max={maxTopup}
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder={`Minimal ${formatIdr(minTopup)}`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#044B2F]"
                />
              </div>

              {isBelowQrisThreshold && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2 text-xs text-emerald-900">
                  <Info className="w-4 h-4 text-[#044B2F] shrink-0 mt-0.5" />
                  <span>
                    Untuk nominal di bawah <strong>{formatIdr(qrisOnlyBelow)}</strong>, hanya metode{' '}
                    <strong>QRIS</strong> yang aktif. Klik bayar untuk langsung membuat QRIS.
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Metode Pembayaran (FluxPay)
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {methods.filter((m) => isMethodEligible(m, numericAmount).ok).length}/{methods.length} aktif
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {methods.map((m) => {
                    const eligibility = isMethodEligible(m, numericAmount);
                    const isSelected =
                      eligibility.ok &&
                      selectedMethodType === m.type &&
                      (m.type === 'qris' || selectedMethodCode === m.code);
                    const display = getMethodDisplay(m);
                    const feeLabel = getMethodFeeLabel(m, numericAmount);

                    return (
                      <button
                        key={`${m.type}-${m.code}`}
                        type="button"
                        disabled={!eligibility.ok}
                        onClick={() => handleSelectMethod(m)}
                        className={`relative text-left p-2.5 rounded-xl border transition-all flex items-center gap-2.5 min-w-0 ${
                          !eligibility.ok
                            ? 'bg-slate-100/70 border-slate-200 opacity-55 cursor-not-allowed'
                            : isSelected
                              ? 'bg-emerald-50/90 border-[#0B7A4B] ring-1 ring-[#0B7A4B]/20 shadow-[0_2px_8px_-4px_rgba(4,75,47,0.3)] cursor-pointer'
                              : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:bg-slate-50/60 cursor-pointer'
                        }`}
                      >
                        <PaymentMethodLogo code={m.code} type={m.type} />
                        <div className="min-w-0 flex-1 pr-3">
                          <span
                            className={`block text-[12px] font-extrabold leading-tight truncate ${
                              isSelected ? 'text-[#044B2F]' : 'text-slate-900'
                            }`}
                          >
                            {display.title}
                          </span>
                          <span className="block text-[10px] text-slate-500 leading-tight truncate mt-0.5">
                            {eligibility.ok ? display.subtitle : eligibility.reason}
                          </span>
                          {feeLabel && (
                            <span
                              className={`inline-block mt-0.5 text-[9.5px] font-bold leading-none ${
                                feeLabel === 'Gratis admin' ? 'text-[#0B7A4B]' : 'text-amber-700'
                              }`}
                            >
                              {feeLabel}
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#0B7A4B] text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedMethodType === 'ewallet' && !isBelowQrisThreshold && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nomor HP E-Wallet</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#044B2F]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (summary !== null && !summary.fluxpay_configured)}
                className="w-full py-3 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isBelowQrisThreshold ? 'Bayar Langsung via QRIS' : 'Lanjutkan Top-up Saldo'}
              </button>
            </form>
          )}
      </div>
    </div>
  );

  if (isPage) {
    return (
      <div className="flex-1 bg-[#F7FAF8] min-h-full">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-4 sm:py-7">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#044B2F] hover:text-[#033A24] mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {backLabel}
          </button>
          {walletCard}
        </div>
      </div>
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      {walletCard}
    </div>,
    document.body,
  );
}
