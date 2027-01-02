import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Compass, Lock, LogIn, ShieldAlert, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

export const AUTH_PROMPT_EVENT = 'gratoz:auth-prompt';

export interface AuthPromptOptions {
  reason?: 'required' | 'expired';
  feature?: string;
  title?: string;
  description?: string;
  onContinue?: () => void;
}

interface AuthPromptContextValue {
  promptAuth: (options?: AuthPromptOptions) => void;
  closeAuthPrompt: () => void;
}

const AuthPromptContext = createContext<AuthPromptContextValue | null>(null);

export function dispatchAuthPrompt(options: AuthPromptOptions = {}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<AuthPromptOptions>(AUTH_PROMPT_EVENT, { detail: options }));
}

const AUTH_ROUTES = ['/login', '/register', '/business/staff-login'];

export function AuthPromptProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState<(AuthPromptOptions & { open: boolean })>({
    open: false,
    reason: 'required',
  });
  const onContinueRef = useRef<(() => void) | undefined>(undefined);
  const lastExpiredShownAtRef = useRef<number>(0);

  const closeAuthPrompt = useCallback(() => {
    setState((prev) => ({ ...prev, open: false }));
    onContinueRef.current = undefined;
  }, []);

  const promptAuth = useCallback(
    (options: AuthPromptOptions = {}) => {
      const reason = options.reason ?? 'required';
      if (AUTH_ROUTES.includes(location.pathname)) {
        return;
      }
      if (reason === 'expired') {
        const now = Date.now();
        if (now - lastExpiredShownAtRef.current < 2500) {
          return;
        }
        lastExpiredShownAtRef.current = now;
        // Auto-redirect immediately to Beranda (/), never forcing the user onto /login
        if (location.pathname !== '/') {
          navigate('/', { replace: true });
        }
      }
      onContinueRef.current = options.onContinue;
      setState({
        open: true,
        reason,
        feature: options.feature,
        title: options.title,
        description: options.description,
      });
    },
    [location.pathname]
  );

  useEffect(() => {
    const onCustomPrompt = (e: Event) => {
      const detail = (e as CustomEvent<AuthPromptOptions>).detail || {};
      promptAuth(detail);
    };
    window.addEventListener(AUTH_PROMPT_EVENT, onCustomPrompt);
    return () => window.removeEventListener(AUTH_PROMPT_EVENT, onCustomPrompt);
  }, [promptAuth]);

  // Close popup automatically if user manually navigates to a login screen
  useEffect(() => {
    if (state.open && AUTH_ROUTES.includes(location.pathname)) {
      closeAuthPrompt();
    }
  }, [location.pathname, state.open, closeAuthPrompt]);

  const handleContinueBrowsing = () => {
    const cb = onContinueRef.current;
    closeAuthPrompt();
    cb?.();
  };

  const handleGoToLogin = () => {
    closeAuthPrompt();
    navigate('/login');
  };

  const isExpired = state.reason === 'expired';
  const resolvedTitle =
    state.title ||
    (isExpired
      ? 'Sesi Login Anda Telah Berakhir'
      : state.feature
        ? `Masuk untuk ${state.feature}`
        : 'Perlu Masuk Akun GRATOZ');

  const resolvedDesc =
    state.description ||
    (isExpired
      ? 'Sesi Anda telah berakhir secara otomatis demi menjaga keamanan akun (batas sesi Web maksimal 1 bulan). Silakan masuk kembali atau lanjut jelajah promo sebagai tamu.'
      : 'Fitur ini memerlukan akun GRATOZ. Anda bisa masuk/daftar dengan Email, Google, Facebook, atau Microsoft, atau lanjut jelajah promo gratis terlebih dahulu.');

  return (
    <AuthPromptContext.Provider value={{ promptAuth, closeAuthPrompt }}>
      {children}
      {state.open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/55 backdrop-blur-xs animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-prompt-title"
          >
            <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden">
              <div
                className={`relative px-6 pt-6 pb-5 ${
                  isExpired
                    ? 'bg-gradient-to-br from-amber-50 via-white to-emerald-50/60 border-b border-amber-100'
                    : 'bg-gradient-to-br from-[#ECFDF5] via-white to-amber-50/50 border-b border-emerald-100'
                }`}
              >
                <button
                  type="button"
                  onClick={handleContinueBrowsing}
                  aria-label="Tutup"
                  className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/90 hover:bg-slate-100 border border-slate-200/80 text-slate-500 flex items-center justify-center cursor-pointer transition"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex items-start gap-3.5 pr-8">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                      isExpired
                        ? 'bg-amber-100 text-amber-700 border border-amber-200'
                        : 'bg-[#0B7A4B] text-white'
                    }`}
                  >
                    {isExpired ? <ShieldAlert className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full mb-1.5 ${
                        isExpired
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-[#065F3B]'
                      }`}
                    >
                      {isExpired ? 'Sesi Kedaluwarsa' : 'Akses Member GRATOZ'}
                    </span>
                    <h2
                      id="auth-prompt-title"
                      className="text-[17px] font-extrabold text-slate-900 leading-snug"
                    >
                      {resolvedTitle}
                    </h2>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <p className="text-[13.5px] text-slate-600 leading-relaxed">{resolvedDesc}</p>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleContinueBrowsing}
                    className="gratoz-press flex-1 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Compass className="w-4 h-4 text-slate-500" />
                    <span>Lanjut Jelajah Dulu</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGoToLogin}
                    className="gratoz-press flex-1 px-4 py-3 rounded-2xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-900/15 cursor-pointer transition"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isExpired ? 'Masuk Lagi' : 'Masuk ke Akun'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </AuthPromptContext.Provider>
  );
}

export function useAuthPrompt() {
  const ctx = useContext(AuthPromptContext);
  if (!ctx) {
    return {
      promptAuth: dispatchAuthPrompt,
      closeAuthPrompt: () => {},
    };
  }
  return ctx;
}
