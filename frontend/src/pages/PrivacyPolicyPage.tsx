import { useEffect, useState } from 'react';
import { ArrowLeft, FileText, Globe, Lock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GratozLogo } from '../components/GratozLogo';
import { useAuth } from '../context/AuthContext';
import { PRIVACY_CONTENT, type LegalLang } from '../data/legalContent';

const LEGAL_LANG_STORAGE_KEY = 'gratoz_legal_lang';

function resolveInitialLang(paramLang: string | null): LegalLang {
  if (paramLang === 'en' || paramLang === 'id') return paramLang;
  try {
    const saved = localStorage.getItem(LEGAL_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // ignore storage errors
  }
  return 'id';
}

export function PrivacyPolicyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isMobileView } = useAuth();
  const [lang, setLang] = useState<LegalLang>(() => resolveInitialLang(searchParams.get('lang')));

  useEffect(() => {
    const q = searchParams.get('lang');
    if (q === 'en' || q === 'id') {
      setLang(q);
    }
  }, [searchParams]);

  const handleSwitchLang = (next: LegalLang) => {
    setLang(next);
    try {
      localStorage.setItem(LEGAL_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      updated.set('lang', next);
      return updated;
    }, { replace: true });
  };

  const doc = PRIVACY_CONTENT[lang];

  return (
    <div className="flex-1 bg-[#F5F7F6] min-h-full">
      <div className={`max-w-4xl mx-auto ${isMobileView ? 'px-4 py-4' : 'px-4 sm:px-6 py-8'} space-y-5`}>
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-xs font-extrabold text-[#044B2F] hover:text-[#0B7A4B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'id' ? 'Kembali' : 'Back'}</span>
          </button>

          {/* Language Switcher */}
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1 shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-[#0B7A4B] ml-2" />
            <span className="text-[11px] font-bold text-slate-500 mr-1 hidden sm:inline">
              {lang === 'id' ? 'Bahasa:' : 'Language:'}
            </span>
            <button
              type="button"
              onClick={() => handleSwitchLang('id')}
              className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                lang === 'id'
                  ? 'bg-[#044B2F] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Bahasa Indonesia
            </button>
            <button
              type="button"
              onClick={() => handleSwitchLang('en')}
              className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#044B2F] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Hero Card */}
        <div className="rounded-[24px] bg-gradient-to-br from-[#044B2F] via-[#07663F] to-[#0B7A4B] text-white p-6 sm:p-8 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FFD23F]" />
              {doc.badge}
            </span>
            <span className="text-[11px] font-bold text-emerald-100">{doc.versionLabel}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{doc.title}</h1>
          <p className="text-xs sm:text-sm text-emerald-50/95 leading-relaxed max-w-2xl">
            {doc.subtitle}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-emerald-100/90 font-medium">
            <span>{doc.effectiveDate}</span>
            <span>•</span>
            <span>{doc.controllerNote}</span>
          </div>
        </div>

        {/* Sections */}
        <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-xs p-5 sm:p-8 space-y-7">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className="space-y-2.5 border-b border-slate-100 last:border-b-0 pb-6 last:pb-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#044B2F]">{section.heading}</h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2 pt-1">
                  {section.bullets.map((b, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A4B] mt-2 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Cross-navigation footer */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <GratozLogo mini subtitle="UU PDP & Security" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/terms?lang=${lang}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-extrabold transition"
            >
              <FileText className="w-3.5 h-3.5 text-[#0B7A4B]" />
              <span>{lang === 'id' ? 'Baca Syarat & Ketentuan' : 'Read Terms & Conditions'}</span>
            </Link>
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Unduh / Hapus Data Akun' : 'Export / Delete Account Data'}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
