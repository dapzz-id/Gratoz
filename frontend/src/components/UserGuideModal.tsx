import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dispatchAuthPrompt } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import { ROLE_GUIDES, getAllowedGuideRoles } from '../data/roleGuides';
import type { UserRole } from '../types/gratoz';
import { downloadAllGuidesPdf, downloadRoleGuidePdf } from '../utils/generateGuidePdf';

type GuideTab = 'steps' | 'features' | 'tips';

interface UserGuideContextValue {
  openGuide: (role?: UserRole) => void;
  closeGuide: () => void;
}

const UserGuideContext = createContext<UserGuideContextValue | null>(null);

const SKIP_AUTO_ROUTES = ['/login', '/register', '/terms', '/terms-and-conditions', '/privacy', '/privacy-policy'];

function getStorageKey(userKey: string, role: UserRole) {
  return `gratoz_guide_seen_${userKey}_${role}`;
}

export function UserGuideProvider({ children }: { children: React.ReactNode }) {
  const { user, loading, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [openedAutomatically, setOpenedAutomatically] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('member');
  const [activeTab, setActiveTab] = useState<GuideTab>('steps');
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const [downloadingSingle, setDownloadingSingle] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const userKey = user ? String(user.uid || user.id) : '';
  const allowedRoles = useMemo(
    () => (user ? getAllowedGuideRoles(user.role) : []),
    [user]
  );

  // Sync default selected role whenever user changes
  useEffect(() => {
    if (user) {
      setSelectedRole(user.role);
    } else {
      setOpen(false);
      setOpenedAutomatically(false);
    }
  }, [user?.id, user?.role]);

  // Automatic post-login popup (only after mandatory legal consent is completed!)
  useEffect(() => {
    if (loading || !user || !user.privacy_consent_at) return;
    if (SKIP_AUTO_ROUTES.some((path) => location.pathname.startsWith(path))) return;

    const seenKey = getStorageKey(userKey, user.role);
    try {
      if (window.localStorage.getItem(seenKey) === '1') return;
      if (window.sessionStorage.getItem(seenKey) === 'snoozed') return;
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      setSelectedRole(user.role);
      setActiveTab('steps');
      setDontShowAgain(true);
      setOpenedAutomatically(true);
      setOpen(true);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [loading, user, userKey, location.pathname]);

  const closeGuide = useCallback(() => {
    if (user && openedAutomatically) {
      const seenKey = getStorageKey(userKey, user.role);
      try {
        if (dontShowAgain) {
          window.localStorage.setItem(seenKey, '1');
        } else {
          window.sessionStorage.setItem(seenKey, 'snoozed');
        }
      } catch {
        // ignore storage errors
      }
    }
    setOpen(false);
    setOpenedAutomatically(false);
  }, [user, userKey, openedAutomatically, dontShowAgain]);

  const openGuide = useCallback(
    (role?: UserRole) => {
      if (!user) {
        dispatchAuthPrompt({
          reason: 'required',
          feature: 'Membuka Panduan Pengguna',
        });
        return;
      }
      const allowed = getAllowedGuideRoles(user.role);
      const target = role && allowed.includes(role) ? role : user.role;
      setSelectedRole(target);
      setActiveTab('steps');
      setOpenedAutomatically(false);
      setOpen(true);
    },
    [user]
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeGuide();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeGuide]);

  const handleDownloadSingle = async () => {
    setDownloadingSingle(true);
    try {
      const filename = await downloadRoleGuidePdf(selectedRole, user?.name);
      showToast(`Panduan PDF berhasil diunduh: ${filename}`, 'success');
    } catch {
      showToast('Gagal membuat file PDF. Silakan coba lagi.', 'error');
    } finally {
      setDownloadingSingle(false);
    }
  };

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    try {
      const filename = await downloadAllGuidesPdf(allowedRoles, user?.name);
      showToast(`Bundel panduan PDF berhasil diunduh: ${filename}`, 'success');
    } catch {
      showToast('Gagal membuat file PDF gabungan. Silakan coba lagi.', 'error');
    } finally {
      setDownloadingAll(false);
    }
  };

  const guide = ROLE_GUIDES[selectedRole] || ROLE_GUIDES.member;
  const portalTarget =
    typeof document !== 'undefined'
      ? (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
      : null;

  return (
    <UserGuideContext.Provider value={{ openGuide, closeGuide }}>
      {children}

      {open &&
        user &&
        portalTarget &&
        createPortal(
          <div
            onClick={closeGuide}
            className={`gratoz-backdrop ${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-[130] bg-slate-950/55 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-4`}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={guide.title}
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-2xl max-h-[92%] sm:max-h-[90vh] bg-white rounded-[26px] border border-slate-200/80 shadow-[0_24px_64px_-16px_rgba(2,44,28,0.48)] flex flex-col overflow-hidden"
            >
              {/* Gradient Hero Header */}
              <div
                className="relative px-4 sm:px-6 py-4 sm:py-5 text-white shrink-0 space-y-3"
                style={{ background: guide.headerGradient }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 mt-0.5">
                      <BookOpen className="w-5 h-5 text-[#FFD23F]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#044B2F] text-[9.5px] font-black tracking-wide">
                          {guide.badgeLabel}
                        </span>
                        {selectedRole === user.role && (
                          <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[9.5px] font-bold">
                            Peran Anda
                          </span>
                        )}
                        {openedAutomatically && (
                          <span className="px-2 py-0.5 rounded-full bg-white/15 text-emerald-50 text-[9.5px] font-bold">
                            Selamat Datang
                          </span>
                        )}
                      </div>
                      <h2 className="text-sm sm:text-lg font-extrabold leading-tight">
                        {guide.title}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-white/85 leading-snug mt-0.5">
                        {guide.subtitle}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeGuide}
                    aria-label="Tutup panduan"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Role Switcher Pills (for Owner, Marketing, Management, Admin, Staff) */}
                {allowedRoles.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {allowedRoles.map((r) => {
                      const active = r === selectedRole;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setSelectedRole(r);
                            setActiveTab('steps');
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                            active
                              ? 'bg-white text-[#044B2F] shadow-xs'
                              : 'bg-white/15 hover:bg-white/25 text-white'
                          }`}
                        >
                          {ROLE_GUIDES[r].shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Content Tabs — always fit evenly on mobile & desktop (no clipping!) */}
              <div className="px-3.5 sm:px-6 pt-2.5 pb-2.5 bg-slate-50/90 border-b border-slate-100 shrink-0">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/60">
                  {[
                    { id: 'steps' as GuideTab, mobileLabel: 'Langkah', label: 'Langkah Cepat', icon: FileText },
                    { id: 'features' as GuideTab, mobileLabel: 'Fitur', label: 'Fitur Lengkap', icon: Layers },
                    { id: 'tips' as GuideTab, mobileLabel: 'Keamanan', label: 'Tips & Keamanan', icon: ShieldCheck },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap min-w-0 ${
                          active
                            ? 'bg-white text-[#0B7A4B] shadow-sm ring-1 ring-emerald-200/70'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="sm:hidden truncate">{tab.mobileLabel}</span>
                        <span className="hidden sm:inline truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
                {activeTab === 'steps' && (
                  <>
                    <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/70 p-3.5 text-xs text-slate-700 leading-relaxed">
                      {guide.overview}
                    </div>

                    <div className="space-y-2.5">
                      {guide.quickSteps.map((step, idx) => (
                        <div
                          key={step.title}
                          className="rounded-2xl border border-slate-200/80 bg-white p-3.5 flex items-start gap-3 shadow-2xs"
                        >
                          <span
                            className="w-7 h-7 rounded-full text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                            style={{ backgroundColor: guide.accentHex }}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-[13px] font-extrabold text-slate-900">
                              {step.title}
                            </p>
                            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed mt-0.5">
                              {step.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {guide.shortcuts.length > 0 && (
                      <div className="space-y-2.5 pt-1">
                        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                          Akses Cepat Terkait
                        </p>
                        <div
                          className={`grid gap-2 ${
                            guide.shortcuts.length === 3
                              ? 'grid-cols-2 sm:grid-cols-3'
                              : guide.shortcuts.length === 4
                              ? 'grid-cols-2'
                              : 'grid-cols-2'
                          }`}
                        >
                          {guide.shortcuts.map((sc, idx) => {
                            const isOddLast =
                              guide.shortcuts.length % 2 === 1 &&
                              idx === guide.shortcuts.length - 1;
                            const spanClass =
                              guide.shortcuts.length === 3
                                ? isOddLast
                                  ? 'col-span-2 sm:col-span-1'
                                  : ''
                                : isOddLast
                                ? 'col-span-2'
                                : '';
                            return (
                              <button
                                key={`${guide.role}-${sc.to}`}
                                type="button"
                                onClick={() => {
                                  closeGuide();
                                  navigate(sc.to);
                                }}
                                className={`gratoz-press w-full px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 hover:border-emerald-300 text-[11.5px] font-bold text-slate-800 hover:text-[#0B7A4B] flex items-center justify-between gap-2 cursor-pointer transition shadow-2xs min-w-0 ${spanClass}`}
                              >
                                <span className="truncate">{sc.label}</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {activeTab === 'features' && (
                  <div className="space-y-3">
                    {guide.sections.map((section) => (
                      <div
                        key={section.title}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5 shadow-2xs"
                      >
                        <h3
                          className="text-xs sm:text-sm font-extrabold"
                          style={{ color: guide.accentHex }}
                        >
                          {section.title}
                        </h3>
                        <ul className="space-y-2">
                          {section.items.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-[11.5px] sm:text-xs text-slate-700 leading-relaxed">
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                style={{ color: guide.accentHex }}
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'tips' && (
                  <div className="space-y-2.5">
                    {guide.tips.map((tip, idx) => (
                      <div
                        key={tip}
                        className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC] p-3.5 flex items-start gap-2.5"
                      >
                        <span className="w-6 h-6 rounded-full bg-[#F5B700] text-slate-950 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-[11.5px] sm:text-xs text-amber-950 leading-relaxed font-medium">
                          {tip}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer: Dismiss Preference + PDF Download Buttons */}
              <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200/80 space-y-2.5 shrink-0">
                {openedAutomatically && (
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={dontShowAgain}
                      onChange={(e) => setDontShowAgain(e.target.checked)}
                      className="rounded border-slate-300 text-[#0B7A4B] focus:ring-[#0B7A4B]"
                    />
                    <span>Jangan tampilkan otomatis lagi (bisa dibuka kembali di Akun / Pusat Bantuan)</span>
                  </label>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className={`grid gap-2 sm:flex sm:items-center ${allowedRoles.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <button
                      type="button"
                      onClick={handleDownloadSingle}
                      disabled={downloadingSingle || downloadingAll}
                      className="px-3.5 py-2.5 sm:py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-[#0B7A4B] text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60 shadow-2xs whitespace-nowrap"
                    >
                      {downloadingSingle ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Download className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>Download PDF</span>
                    </button>

                    {allowedRoles.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDownloadAll}
                        disabled={downloadingSingle || downloadingAll}
                        className="px-3 py-2.5 sm:py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60 whitespace-nowrap"
                      >
                        {downloadingAll ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {allowedRoles.length === 6 ? 'PDF Semua Peran' : `PDF Bundel (${allowedRoles.length})`}
                        </span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeGuide}
                    className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer transition shadow-xs"
                    style={{ backgroundColor: guide.accentHex }}
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            </div>
          </div>,
          portalTarget
        )}
    </UserGuideContext.Provider>
  );
}

export function useUserGuide() {
  const ctx = useContext(UserGuideContext);
  if (!ctx) throw new Error('useUserGuide must be used within UserGuideProvider');
  return ctx;
}
