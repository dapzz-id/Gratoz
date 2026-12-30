import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, LogOut, Trash2, X } from 'lucide-react';

export type ConfirmTone = 'danger' | 'warning' | 'emerald';

export interface ConfirmOptions {
  title: string;
  description?: string;
  details?: Array<{ label: string; value: string; highlight?: boolean }>;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  icon?: 'logout' | 'delete' | 'warning' | 'check';
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const settle = useCallback((accepted: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    resolve?.(accepted);
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    setState(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!state) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        settle(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, settle]);

  const tone: ConfirmTone = state?.tone ?? 'danger';
  const iconKind = state?.icon ?? (tone === 'emerald' ? 'check' : 'warning');

  const toneClasses =
    tone === 'emerald'
      ? {
          iconBg: 'bg-emerald-50 text-[#044B2F] border-emerald-200',
          btn: 'bg-[#044B2F] hover:bg-[#033A24] text-white',
        }
      : tone === 'warning'
        ? {
            iconBg: 'bg-amber-50 text-amber-700 border-amber-200',
            btn: 'bg-amber-600 hover:bg-amber-700 text-white',
          }
        : {
            iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
            btn: 'bg-rose-600 hover:bg-rose-700 text-white',
          };

  const IconComp =
    iconKind === 'logout'
      ? LogOut
      : iconKind === 'delete'
        ? Trash2
        : iconKind === 'check'
          ? CheckCircle2
          : AlertTriangle;

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {state &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
            <button
              type="button"
              aria-label="Tutup popup konfirmasi"
              onClick={() => settle(false)}
              className="absolute inset-0 w-full h-full cursor-pointer"
            />
            <div
              role="dialog"
              aria-modal="true"
              className="relative w-full max-w-sm rounded-3xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4"
            >
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => settle(false)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-3 pr-6">
                <div
                  className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${toneClasses.iconBg}`}
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {state.title}
                  </h3>
                  {state.description && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{state.description}</p>
                  )}
                </div>
              </div>

              {state.details && state.details.length > 0 && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5 text-xs">
                  {state.details.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">{row.label}</span>
                      <span
                        className={
                          row.highlight
                            ? 'font-black text-[#044B2F]'
                            : 'font-bold text-slate-900 text-right'
                        }
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => settle(false)}
                  className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  {state.cancelLabel || 'Batal'}
                </button>
                <button
                  type="button"
                  onClick={() => settle(true)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${toneClasses.btn}`}
                >
                  {state.confirmLabel || 'Ya, Lanjutkan'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within ConfirmProvider');
  }
  return ctx;
}
