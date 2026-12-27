import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  FluxPayMethodType,
  FluxPayPaymentMethod,
  WalletSummaryResponse,
  WalletTopup,
} from '../types/gratoz';

interface WalletTopupModalProps {
  open: boolean;
  onClose: () => void;
}

const PRESET_AMOUNTS = [25000, 50000, 100000, 250000, 500000];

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

export function WalletTopupModal({ open, onClose }: WalletTopupModalProps) {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<WalletSummaryResponse | null>(null);
  const [methods, setMethods] = useState<FluxPayPaymentMethod[]>(FALLBACK_METHODS);
  const [loading, setLoading] = useState(false);

  const [amountText, setAmountText] = useState('50000');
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
      showToast(err instanceof Error ? err.message : 'Gagal memuat data saldo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setCustomerPhone(user?.phone || '');
    loadWallet();
  }, [open]);

  // Auto-poll pending transaction every 12 seconds (respecting FluxPay 10s limit)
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
          await loadWallet();
        }
      } catch {
        // Silent background poll failure
      }
    }, 12000);
    return () => window.clearInterval(timer);
  }, [open, activeTopup?.id, activeTopup?.status]);

  if (!open) return null;

  const handleSelectMethod = (m: FluxPayPaymentMethod) => {
    setSelectedMethodType(m.type);
    setSelectedMethodCode(m.code);
  };

  const handleCreateTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountText.replace(/\D/g, ''));
    const min = summary?.min_topup ?? 10000;
    const max = summary?.max_topup ?? 10000000;

    if (!Number.isInteger(numericAmount) || numericAmount < min || numericAmount > max) {
      showToast(`Nominal harus antara ${formatIdr(min)} dan ${formatIdr(max)}.`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ topup: WalletTopup; wallet_balance: number }>('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({
          amount: numericAmount,
          method_type: selectedMethodType,
          method_code: selectedMethodType === 'qris' ? undefined : selectedMethodCode,
          customer_phone: selectedMethodType === 'ewallet' ? customerPhone.trim() : undefined,
          return_url: window.location.origin + '/account',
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

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} disalin.`, 'success');
    } catch {
      showToast('Gagal menyalin teks.', 'error');
    }
  };

  const balance = summary?.wallet_balance ?? user?.wallet_balance ?? 0;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#044B2F] to-[#087A4D] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight">Saldo Gratoz</h2>
              <p className="text-[11px] text-emerald-100 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Powered by FluxPay (HMAC & OWASP Secured)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Current Balance */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-800">Saldo Aktif Saat Ini</p>
              <p className="text-2xl font-black text-[#044B2F] mt-0.5">{formatIdr(balance)}</p>
            </div>
            {activeTopup && activeTopup.status !== 'pending' && (
              <button
                type="button"
                onClick={() => setActiveTopup(null)}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#044B2F] text-white cursor-pointer"
              >
                Top-up Lagi
              </button>
            )}
          </div>

          {loading && !summary ? (
            <div className="py-10 flex items-center justify-center text-slate-500 gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat dompet...
            </div>
          ) : activeTopup ? (
            /* Active Payment Instruction View */
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Reference ID</p>
                  <p className="text-xs font-mono font-bold text-slate-800">{activeTopup.reference_id}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                    activeTopup.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : activeTopup.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {activeTopup.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-500">Nominal Top-up</span>
                  <p className="font-bold text-slate-900">{formatIdr(activeTopup.amount)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Total Bayar</span>
                  <p className="font-extrabold text-[#044B2F]">
                    {formatIdr(activeTopup.total_payment || activeTopup.amount)}
                  </p>
                </div>
              </div>

              {activeTopup.status === 'paid' ? (
                <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  Pembayaran berhasil! Saldo telah ditambahkan ke akun Anda.
                </div>
              ) : activeTopup.status === 'pending' ? (
                <>
                  {/* QRIS */}
                  {activeTopup.payment_payload?.qr_string && (
                    <div className="flex flex-col items-center bg-white p-4 rounded-2xl border border-slate-200">
                      <QRCodeSVG value={activeTopup.payment_payload.qr_string} size={188} />
                      <p className="text-[11px] text-slate-500 mt-2 text-center">
                        Scan QRIS menggunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking
                      </p>
                    </div>
                  )}

                  {/* Virtual Account */}
                  {activeTopup.payment_payload?.va_number && (
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {activeTopup.payment_payload.bank_name || activeTopup.method_code} Virtual Account
                        </p>
                        <p className="text-base font-mono font-extrabold text-slate-900">
                          {activeTopup.payment_payload.va_number}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(activeTopup.payment_payload?.va_number || '', 'Nomor VA')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-[#044B2F] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Salin
                      </button>
                    </div>
                  )}

                  {/* Retail Payment Code */}
                  {activeTopup.payment_payload?.payment_code && (
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Kode Bayar {activeTopup.payment_payload.retailer || activeTopup.method_code}
                        </p>
                        <p className="text-base font-mono font-extrabold text-slate-900">
                          {activeTopup.payment_payload.payment_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(activeTopup.payment_payload?.payment_code || '', 'Kode bayar')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-[#044B2F] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Salin
                      </button>
                    </div>
                  )}

                  {/* E-Wallet / Payment Link Checkout URL */}
                  {activeTopup.checkout_url && (
                    <a
                      href={activeTopup.checkout_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 rounded-xl bg-[#044B2F] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#033A24]"
                    >
                      Lanjutkan Pembayaran di FluxPay <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <div className="flex items-center gap-2 pt-1">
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
                      onClick={handleCancelTopup}
                      disabled={cancelling}
                      className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Batalkan
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200">
                  Transaksi berstatus <strong>{activeTopup.status}</strong>. Silakan buat top-up baru.
                </div>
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Nominal Top-up</label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {PRESET_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountText(String(preset))}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        Number(amountText) === preset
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
                  min={summary?.min_topup ?? 10000}
                  max={summary?.max_topup ?? 10000000}
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder="Masukkan nominal (Rp)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#044B2F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Metode Pembayaran (FluxPay)</label>
                <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {methods.map((m) => {
                    const isSelected = selectedMethodType === m.type && selectedMethodCode === m.code;
                    return (
                      <button
                        key={`${m.type}-${m.code}`}
                        type="button"
                        onClick={() => handleSelectMethod(m)}
                        className={`text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50 border-[#044B2F] text-[#044B2F] font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span className="block truncate font-bold">{m.name}</span>
                        <span className="text-[10px] uppercase text-slate-500">{m.type}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedMethodType === 'ewallet' && (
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
                Lanjutkan Top-up Saldo
              </button>
            </form>
          )}

          {/* Recent Wallet Ledger */}
          {summary && summary.transactions.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-700 mb-2">Mutasi Saldo Terakhir</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {summary.transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-xl"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-slate-800 truncate">{tx.description}</p>
                      <p className="text-[10px] text-slate-500">
                        {new Date(tx.created_at).toLocaleString('id-ID')}
                      </p>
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
      </div>
    </div>,
    document.body,
  );
}
