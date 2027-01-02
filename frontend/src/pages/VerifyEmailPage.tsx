import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, MailCheck, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

type VerifyState = 'loading' | 'success' | 'failed';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const uid = (searchParams.get('uid') || '').trim();
  const token = (searchParams.get('token') || '').trim();

  const [state, setState] = useState<VerifyState>('loading');
  const [title, setTitle] = useState('Memverifikasi Email Anda...');
  const [message, setMessage] = useState('Mohon tunggu sebentar, kami sedang memvalidasi tautan verifikasi akun GRATOZ Anda.');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(5);
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);

  const verifiedOnceRef = useRef(false);

  useEffect(() => {
    if (verifiedOnceRef.current) return;
    verifiedOnceRef.current = true;

    if (!uid || !token) {
      setState('failed');
      setTitle('Verifikasi Email Gagal');
      setMessage('Tautan verifikasi tidak lengkap atau rusak. Pastikan Anda membuka seluruh tautan dari email.');
      return;
    }

    apiRequest<{ status: string; message: string; email?: string | null }>('/auth/email/verify', {
      method: 'POST',
      body: JSON.stringify({ uid, token }),
    })
      .then((res) => {
        setState('success');
        setTitle(res.status === 'already_verified' ? 'Email Sudah Terverifikasi' : 'Verifikasi Email Berhasil!');
        setMessage(res.message || 'Email Anda telah berhasil diverifikasi. Anda akan diarahkan ke halaman login dalam 5 detik.');
        if (res.email) setVerifiedEmail(res.email);
        setCountdown(5);
      })
      .catch((err) => {
        setState('failed');
        setTitle('Verifikasi Email Gagal');
        setMessage(
          err instanceof Error
            ? err.message
            : 'Tautan verifikasi tidak valid atau sudah kedaluwarsa. Silakan kirim ulang tautan verifikasi baru.',
        );
      });
  }, [uid, token]);

  useEffect(() => {
    if (state !== 'success') return;
    if (countdown <= 0) {
      navigate('/login', { replace: true });
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [state, countdown, navigate]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setResending(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/email/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: resendEmail.trim() }),
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulang tautan verifikasi.', 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex-1 bg-[#F4F8F5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-[0_14px_40px_-16px_rgba(4,75,47,0.2)] overflow-hidden">
        <div className="bg-gradient-to-r from-[#044B2F] to-[#087A4D] px-6 py-5 text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <MailCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-tight">Verifikasi Email GRATOZ</h1>
            <p className="text-[11px] text-emerald-100 flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Aktivasi Akun Member &amp; Mitra
            </p>
          </div>
        </div>

        <div className="p-6 text-center space-y-4">
          {state === 'loading' && (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                <Loader2 className="w-8 h-8 text-[#0B7A4B] animate-spin" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{message}</p>
              </div>
            </>
          )}

          {state === 'success' && (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-[#0B7A4B]" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#044B2F]">{title}</h2>
                {verifiedEmail && (
                  <p className="text-xs font-bold text-slate-700 mt-1">{verifiedEmail}</p>
                )}
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{message}</p>
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3">
                <p className="text-xs font-bold text-[#044B2F]">
                  Mengalihkan ke halaman login dalam{' '}
                  <span className="inline-flex items-center justify-center min-w-[22px] px-1.5 py-0.5 rounded-full bg-[#044B2F] text-white font-black mx-0.5">
                    {countdown}
                  </span>{' '}
                  detik...
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="gratoz-press w-full py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Masuk Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {state === 'failed' && (
            <>
              <div className="w-16 h-16 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center mx-auto">
                <XCircle className="w-9 h-9 text-rose-600" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-rose-700">{title}</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{message}</p>
              </div>

              <form onSubmit={handleResend} className="pt-2 space-y-2.5 text-left">
                <label className="block text-[11px] font-bold text-slate-700">
                  Kirim Ulang Tautan Verifikasi
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="flex-1 px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                  />
                  <button
                    type="submit"
                    disabled={resending}
                    className="gratoz-press px-4 py-2.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    <span>Kirim</span>
                  </button>
                </div>
              </form>

              <Link
                to="/login"
                className="gratoz-press w-full py-3 rounded-full border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-extrabold inline-flex items-center justify-center"
              >
                Kembali ke Halaman Masuk
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
