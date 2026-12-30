import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, Info, X } from 'lucide-react';
import { sanitizeUserErrorMessage } from '../api/client';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  title?: string;
  duration?: number;
}

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message: string;
  duration: number;
  leaving?: boolean;
  paused?: boolean;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, options?: ToastOptions) => void;
}

interface TimerRecord {
  timer: ReturnType<typeof setTimeout>;
  startedAt: number;
  remaining: number;
}

const EXIT_DURATION_MS = 240;
const MAX_VISIBLE_TOASTS = 4;

const TOAST_THEME: Record<
  ToastType,
  {
    defaultTitle: string;
    cardBorder: string;
    cardShadow: string;
    glowBg: string;
    iconBg: string;
    ringColor: string;
    titleColor: string;
    dotColor: string;
    progressBg: string;
    badgeAnim: string;
    Icon: typeof Check;
  }
> = {
  success: {
    defaultTitle: 'Berhasil',
    cardBorder: 'border-emerald-200/90',
    cardShadow: 'shadow-[0_18px_40px_-10px_rgba(11,122,75,0.28),0_4px_14px_-4px_rgba(15,23,42,0.08)]',
    glowBg: 'bg-gradient-to-br from-emerald-100/75 via-emerald-50/20 to-transparent',
    iconBg: 'bg-gradient-to-br from-[#10B981] to-[#0B7A4B] shadow-[0_8px_18px_-4px_rgba(11,122,75,0.5)]',
    ringColor: 'border-emerald-400/70',
    titleColor: 'text-[#0B7A4B]',
    dotColor: 'bg-emerald-500',
    progressBg: 'bg-gradient-to-r from-[#0B7A4B] via-[#10B981] to-[#34D399]',
    badgeAnim: 'gratoz-toast-icon-pop',
    Icon: Check,
  },
  error: {
    defaultTitle: 'Terjadi Kendala',
    cardBorder: 'border-rose-200/90',
    cardShadow: 'shadow-[0_18px_40px_-10px_rgba(225,29,72,0.26),0_4px_14px_-4px_rgba(15,23,42,0.08)]',
    glowBg: 'bg-gradient-to-br from-rose-100/75 via-rose-50/20 to-transparent',
    iconBg: 'bg-gradient-to-br from-[#FB7185] to-[#E11D48] shadow-[0_8px_18px_-4px_rgba(225,29,72,0.48)]',
    ringColor: 'border-rose-400/70',
    titleColor: 'text-rose-600',
    dotColor: 'bg-rose-500',
    progressBg: 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400',
    badgeAnim: 'gratoz-toast-error-shake',
    Icon: AlertCircle,
  },
  warning: {
    defaultTitle: 'Peringatan',
    cardBorder: 'border-amber-200/90',
    cardShadow: 'shadow-[0_18px_40px_-10px_rgba(217,119,6,0.25),0_4px_14px_-4px_rgba(15,23,42,0.08)]',
    glowBg: 'bg-gradient-to-br from-amber-100/80 via-amber-50/20 to-transparent',
    iconBg: 'bg-gradient-to-br from-[#FBBF24] to-[#D97706] shadow-[0_8px_18px_-4px_rgba(217,119,6,0.46)]',
    ringColor: 'border-amber-400/75',
    titleColor: 'text-amber-700',
    dotColor: 'bg-amber-500',
    progressBg: 'bg-gradient-to-r from-amber-600 via-[#F5B700] to-yellow-300',
    badgeAnim: 'gratoz-toast-icon-pop',
    Icon: AlertTriangle,
  },
  info: {
    defaultTitle: 'Informasi',
    cardBorder: 'border-sky-200/90',
    cardShadow: 'shadow-[0_18px_40px_-10px_rgba(2,132,199,0.24),0_4px_14px_-4px_rgba(15,23,42,0.08)]',
    glowBg: 'bg-gradient-to-br from-sky-100/80 via-sky-50/20 to-transparent',
    iconBg: 'bg-gradient-to-br from-[#38BDF8] to-[#0284C7] shadow-[0_8px_18px_-4px_rgba(2,132,199,0.46)]',
    ringColor: 'border-sky-400/70',
    titleColor: 'text-sky-700',
    dotColor: 'bg-sky-500',
    progressBg: 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]',
    badgeAnim: 'gratoz-toast-icon-pop',
    Icon: Info,
  },
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<number, TimerRecord>>(new Map());
  const removeTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const removeNow = useCallback((id: number) => {
    const activeTimer = timersRef.current.get(id);
    if (activeTimer) {
      clearTimeout(activeTimer.timer);
      timersRef.current.delete(id);
    }
    const rmTimer = removeTimersRef.current.get(id);
    if (rmTimer) {
      clearTimeout(rmTimer);
      removeTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      const activeTimer = timersRef.current.get(id);
      if (activeTimer) {
        clearTimeout(activeTimer.timer);
        timersRef.current.delete(id);
      }
      if (removeTimersRef.current.has(id)) return;

      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, leaving: true } : item))
      );

      const rmTimer = setTimeout(() => removeNow(id), EXIT_DURATION_MS);
      removeTimersRef.current.set(id, rmTimer);
    },
    [removeNow]
  );

  const scheduleDismiss = useCallback(
    (id: number, delay: number) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing.timer);
      const timer = setTimeout(() => dismiss(id), delay);
      timersRef.current.set(id, {
        timer,
        startedAt: Date.now(),
        remaining: delay,
      });
    },
    [dismiss]
  );

  const pauseToast = useCallback((id: number) => {
    const rec = timersRef.current.get(id);
    if (!rec) return;
    clearTimeout(rec.timer);
    const elapsed = Date.now() - rec.startedAt;
    rec.remaining = Math.max(250, rec.remaining - elapsed);
    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, paused: true } : item))
    );
  }, []);

  const resumeToast = useCallback(
    (id: number) => {
      const rec = timersRef.current.get(id);
      if (!rec || removeTimersRef.current.has(id)) return;
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, paused: false } : item))
      );
      scheduleDismiss(id, rec.remaining);
    },
    [scheduleDismiss]
  );

  const showToast = useCallback(
    (message: string, type: ToastType = 'success', options?: ToastOptions) => {
      const id = Date.now() + Math.floor(Math.random() * 10000);
      const duration = options?.duration ?? (type === 'error' ? 4600 : 3800);
      const title = options?.title ?? TOAST_THEME[type].defaultTitle;
      const safeMessage =
        type === 'error' || type === 'warning' ? sanitizeUserErrorMessage(message) : message;

      setToasts((prev) => {
        const next = [...prev, { id, type, title, message: safeMessage, duration }];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next[0];
          const oldTimer = timersRef.current.get(evicted.id);
          if (oldTimer) {
            clearTimeout(oldTimer.timer);
            timersRef.current.delete(evicted.id);
          }
          return next.slice(next.length - MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      scheduleDismiss(id, duration);
    },
    [scheduleDismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    const removeTimers = removeTimersRef.current;
    return () => {
      timers.forEach((rec) => clearTimeout(rec.timer));
      timers.clear();
      removeTimers.forEach((t) => clearTimeout(t));
      removeTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Floating Notification Stack: centered on mobile, top-right on desktop */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-3.5 left-1/2 -translate-x-1/2 sm:left-auto sm:right-5 sm:top-5 sm:translate-x-0 z-[100] flex flex-col gap-2.5 w-[calc(100vw-1.5rem)] max-w-[368px] pointer-events-none"
      >
        {toasts.map((toast) => {
          const theme = TOAST_THEME[toast.type];
          const Icon = theme.Icon;

          return (
            <div
              key={toast.id}
              data-toast-type={toast.type}
              role={toast.type === 'error' ? 'alert' : 'status'}
              onMouseEnter={() => pauseToast(toast.id)}
              onMouseLeave={() => resumeToast(toast.id)}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 backdrop-blur-xl border ${theme.cardBorder} ${theme.cardShadow} ${
                toast.leaving ? 'gratoz-toast-out' : 'gratoz-toast'
              }`}
            >
              {/* Subtle tinted ambient glow at left corner */}
              <div
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-32 pointer-events-none ${theme.glowBg}`}
              />

              {/* Quick glass sheen sweep on arrival */}
              <div
                aria-hidden="true"
                className="gratoz-toast-shimmer absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent pointer-events-none"
              />

              <div className="relative z-10 flex items-center gap-3 px-3.5 py-3">
                {/* Animated gradient icon badge + soft ripple ring */}
                <div className="relative shrink-0 w-10 h-10 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className={`gratoz-toast-ring absolute inset-0 rounded-2xl border-2 ${theme.ringColor} pointer-events-none`}
                  />
                  <span
                    className={`relative w-10 h-10 rounded-2xl ${theme.iconBg} text-white flex items-center justify-center ${theme.badgeAnim}`}
                  >
                    <Icon
                      className={`w-5 h-5 ${toast.type === 'success' ? 'stroke-[2.75]' : 'stroke-[2.3]'}`}
                    />
                  </span>
                </div>

                {/* Title label + readable message */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${theme.dotColor} shrink-0`} />
                    <p
                      className={`text-[10.5px] font-extrabold uppercase tracking-wider leading-none ${theme.titleColor}`}
                    >
                      {toast.title}
                    </p>
                  </div>
                  <p className="text-[13px] font-bold text-slate-900 leading-snug mt-1 break-words">
                    {toast.message}
                  </p>
                </div>

                {/* Dismiss button */}
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Tutup notifikasi"
                  className="shrink-0 w-7 h-7 rounded-full bg-slate-100/80 hover:bg-slate-200/85 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </div>

              {/* Animated auto-dismiss countdown bar */}
              <div className="h-[3px] w-full bg-slate-100/90 overflow-hidden">
                <div
                  className={`gratoz-toast-progress h-full w-full ${theme.progressBg}`}
                  style={{
                    animationDuration: `${toast.duration}ms`,
                    animationPlayState: toast.paused || toast.leaving ? 'paused' : 'running',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
