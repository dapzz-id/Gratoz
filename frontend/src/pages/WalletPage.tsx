import { useMemo } from 'react';
import { ArrowLeft, ShieldCheck, Wallet } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { WalletTopupModal, type WalletModalTab } from '../components/WalletTopupModal';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';

const VALID_TABS: WalletModalTab[] = ['topup', 'pending', 'history'];

export function WalletPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const initialTab: WalletModalTab = useMemo(() => {
    const raw = searchParams.get('tab');
    return raw && VALID_TABS.includes(raw as WalletModalTab) ? (raw as WalletModalTab) : 'topup';
  }, [searchParams]);

  const returnTo = useMemo(() => {
    const raw = searchParams.get('returnTo');
    if (raw && raw.startsWith('/') && !raw.startsWith('//')) {
      return raw;
    }
    return '/account';
  }, [searchParams]);

  const backLabel = returnTo.startsWith('/offers/') ? 'Kembali ke Penawaran' : 'Kembali ke Akun';

  if (authLoading) {
    return (
      <div className="flex-1 bg-[#F7FAF8] min-h-full">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 animate-pulse space-y-4">
            <div className="h-6 w-40 bg-slate-200 rounded-lg" />
            <div className="h-24 bg-slate-100 rounded-2xl" />
            <div className="h-48 bg-slate-100 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 bg-[#F7FAF8] min-h-full">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10">
          <button
            type="button"
            onClick={() => navigate(returnTo)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#044B2F] hover:text-[#033A24] mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {backLabel}
          </button>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-[#044B2F]">
              <Wallet className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Saldo Gratoz</h1>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                Masuk ke akun Gratoz Anda untuk melakukan top-up saldo, memantau pembayaran pending, dan mengunduh struk resmi.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                dispatchAuthPrompt({
                  reason: 'required',
                  feature: 'Membuka Saldo Gratoz',
                })
              }
              className="px-6 py-3 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white text-sm font-extrabold cursor-pointer"
            >
              Masuk / Daftar Sekarang
            </button>
            <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" /> Powered by FluxPay (HMAC &amp; OWASP Secured)
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WalletTopupModal
      open
      variant="page"
      backLabel={backLabel}
      initialTab={initialTab}
      onClose={() => navigate(returnTo)}
    />
  );
}
