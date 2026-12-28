import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Globe,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  PRIVACY_CONTENT,
  TERMS_CONTENT,
  type LegalLang,
} from '../data/legalContent';
import { useAuth } from '../context/AuthContext';

const LEGAL_LANG_STORAGE_KEY = 'gratoz_legal_lang';

interface LegalConsentModalProps {
  open: boolean;
  onClose?: () => void;
  onAgreed: () => void | Promise<void>;
  mandatory?: boolean;
  submitting?: boolean;
}

export function LegalConsentModal({
  open,
  onClose,
  onAgreed,
  mandatory = false,
  submitting = false,
}: LegalConsentModalProps) {
  const { mobilePreviewMode } = useAuth();
  const [lang, setLang] = useState<LegalLang>(() => {
    try {
      const saved = localStorage.getItem(LEGAL_LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'id') return saved;
    } catch {
      // ignore
    }
    return 'id';
  });
  const [step, setStep] = useState<1 | 2>(1);
  const [termsRead, setTermsRead] = useState(false);
  const [privacyRead, setPrivacyRead] = useState(false);
  const [finalChecked, setFinalChecked] = useState(false);
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  const switchLang = (next: LegalLang) => {
    setLang(next);
    try {
      localStorage.setItem(LEGAL_LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const checkScrollBottom = useCallback(() => {
    const el = scrollBoxRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
    if (atBottom) {
      if (step === 1) {
        setTermsRead(true);
      } else {
        setPrivacyRead(true);
      }
    }
  }, [step]);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setTermsRead(false);
    setPrivacyRead(false);
    setFinalChecked(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = scrollBoxRef.current;
    if (el) {
      el.scrollTop = 0;
    }
    const timer = window.setTimeout(checkScrollBottom, 120);
    return () => window.clearTimeout(timer);
  }, [open, step, lang, checkScrollBottom]);

  if (!open) return null;

  const doc = step === 1 ? TERMS_CONTENT[lang] : PRIVACY_CONTENT[lang];
  const hasReachedBottom = step === 1 ? termsRead : privacyRead;

  const scrollToBottomNow = () => {
    const el = scrollBoxRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  return createPortal(
    <div
      onClick={() => {
        if (!mandatory && onClose) onClose();
      }}
      className={`${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] bg-white rounded-[26px] shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden"
      >
        {/* Top Emerald Header */}
        <div className="bg-gradient-to-r from-[#044B2F] via-[#07663F] to-[#0B7A4B] text-white px-5 py-4 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[10.5px] font-extrabold">
              {step === 1 ? (
                <FileText className="w-3.5 h-3.5 text-[#FFD23F]" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-[#FFD23F]" />
              )}
              <span>
                {lang === 'id'
                  ? `Langkah ${step} dari 2`
                  : `Step ${step} of 2`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-white/15 rounded-full p-0.5">
                <Globe className="w-3 h-3 text-emerald-100 ml-1.5" />
                <button
                  type="button"
                  onClick={() => switchLang('id')}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold cursor-pointer ${
                    lang === 'id' ? 'bg-white text-[#044B2F]' : 'text-white/85'
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => switchLang('en')}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold cursor-pointer ${
                    lang === 'en' ? 'bg-white text-[#044B2F]' : 'text-white/85'
                  }`}
                >
                  EN
                </button>
              </div>

              {!mandatory && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup"
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-base sm:text-lg font-black leading-snug">{doc.title}</h3>
            <p className="text-[11px] text-emerald-100/95 mt-0.5">
              {doc.versionLabel} • {doc.effectiveDate}
            </p>
          </div>

          {/* 2-Step Progress Bar */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <div
              className={`h-1.5 rounded-full ${
                step >= 1 ? 'bg-[#FFD23F]' : 'bg-white/25'
              }`}
            />
            <div
              className={`h-1.5 rounded-full ${
                step === 2 ? 'bg-[#FFD23F]' : 'bg-white/25'
              }`}
            />
          </div>
        </div>

        {/* Scrollable Legal Content */}
        <div
          ref={scrollBoxRef}
          onScroll={checkScrollBottom}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-[#FAFDFB]"
        >
          <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-2xl border border-slate-200/80">
            {doc.subtitle}
          </p>

          {doc.sections.map((section) => (
            <div key={section.id} className="space-y-1.5">
              <h4 className="text-xs sm:text-[13px] font-extrabold text-[#044B2F]">
                {section.heading}
              </h4>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-xs text-slate-700 leading-relaxed">
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="space-y-1.5 pt-0.5">
                  {section.bullets.map((b, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A4B] mt-1.5 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div className="pt-2 pb-1 text-center text-[11px] font-bold text-[#0B7A4B]">
            — {lang === 'id' ? 'Akhir Dokumen' : 'End of Document'} ({doc.versionLabel}) —
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="bg-white border-t border-slate-200 px-5 py-3.5 space-y-2.5 shrink-0">
          {!hasReachedBottom ? (
            <button
              type="button"
              onClick={scrollToBottomNow}
              className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
              <span>
                {lang === 'id'
                  ? 'Gulir hingga bagian paling bawah untuk mengaktifkan tombol Setuju'
                  : 'Scroll to the bottom to enable the Agree button'}
              </span>
            </button>
          ) : (
            <div className="py-1.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#044B2F] text-[11px] font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              <span>
                {lang === 'id'
                  ? step === 1
                    ? 'Syarat & Ketentuan telah dibaca hingga selesai.'
                    : 'Kebijakan Privasi (UU PDP) telah dibaca hingga selesai.'
                  : step === 1
                  ? 'Terms & Conditions read completely.'
                  : 'Privacy Policy read completely.'}
              </span>
            </div>
          )}

          {step === 2 && (
            <label
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-[11px] leading-snug ${
                privacyRead
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800 cursor-pointer'
                  : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                disabled={!privacyRead}
                checked={finalChecked}
                onChange={(e) => setFinalChecked(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0B7A4B] focus:ring-[#0B7A4B]"
              />
              <span>
                {lang === 'id'
                  ? 'Saya telah membaca seluruh Syarat & Ketentuan serta Kebijakan Privasi, dan memberikan persetujuan eksplisit atas pemrosesan data pribadi saya sesuai UU PDP.'
                  : 'I have read the complete Terms & Conditions and Privacy Policy, and give my explicit consent to personal data processing under Indonesia UU PDP.'}
              </span>
            </label>
          )}

          <div className="flex items-center gap-2">
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'S&K' : 'Terms'}</span>
              </button>
            )}

            {step === 1 ? (
              <button
                type="button"
                disabled={!termsRead}
                onClick={() => setStep(2)}
                className="flex-1 py-3 px-4 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition"
              >
                <span>
                  {lang === 'id'
                    ? 'Setuju & Baca Kebijakan Privasi'
                    : 'Agree & Read Privacy Policy'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!privacyRead || !finalChecked || submitting}
                onClick={() => onAgreed()}
                className="flex-1 py-3 px-4 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? lang === 'id'
                      ? 'Menyimpan...'
                      : 'Saving...'
                    : lang === 'id'
                    ? 'Saya Setuju & Konfirmasi (UU PDP)'
                    : 'I Agree & Confirm (UU PDP)'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
