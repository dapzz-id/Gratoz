import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Gift,
  Info,
  Megaphone,
  Settings,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PullToRefresh } from '../components/PullToRefresh';
import { ListRowSkeleton } from '../components/Skeleton';
import { SwipeToDismissRow } from '../components/SwipeToDismissRow';
import type { AppNotification } from '../types/gratoz';

type NotifTab = 'all' | 'voucher' | 'promo' | 'info' | 'account';

type NotifPrefs = {
  voucher: boolean;
  promo: boolean;
  info: boolean;
  account: boolean;
};

const PREFS_KEY = 'gratoz_notif_prefs_v1';

const DEFAULT_PREFS: NotifPrefs = {
  voucher: true,
  promo: true,
  info: true,
  account: true,
};

function loadPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotifPrefs>;
    return {
      voucher: parsed.voucher ?? true,
      promo: parsed.promo ?? true,
      info: parsed.info ?? true,
      account: parsed.account ?? true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function classifyTab(n: AppNotification): Exclude<NotifTab, 'all'> {
  if (n.data?.kind === 'app_update') return 'info';
  if (n.data?.kind === 'new_free_offer') return 'promo';
  if (n.type === 'transaction') return 'voucher';
  if (n.type === 'promo') return 'promo';
  const hay = `${n.title} ${n.body}`.toLowerCase();
  if (/(akun|verifikasi|otp|nomor hp|keamanan|sandi|password|profil|member|masuk|login)/.test(hay)) {
    return 'account';
  }
  return 'info';
}

function formatNotifTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startToday - startTarget) / 86400000);

  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  const timeStr = `${hh}.${mm}`;

  if (diffDays === 0) return `Hari ini, ${timeStr}`;
  if (diffDays === 1) return `Kemarin, ${timeStr}`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${timeStr}`;
}

function getCardStyle(n: AppNotification, tab: Exclude<NotifTab, 'all'>) {
  if (n.data?.kind === 'new_free_offer') {
    return {
      card: 'bg-[#EFFCF4] border-emerald-300/75',
      circle: 'bg-[#D7F6E3] text-[#0B7A4B]',
      variant: 'free_new' as const,
    };
  }
  if (n.data?.kind === 'app_update') {
    return {
      card: 'bg-[#EEF6FF] border-sky-300/75',
      circle: 'bg-sky-100 text-sky-700',
      variant: 'app_update' as const,
    };
  }

  const hay = `${n.title} ${n.body}`.toLowerCase();

  if (tab === 'voucher' && /(kedaluwarsa|kadaluarsa|expired|batal|dibatalkan|no-show|noshow|hangus)/.test(hay)) {
    return {
      card: 'bg-[#FFF5F5] border-rose-200/70',
      circle: 'bg-rose-100/80 text-rose-600',
      variant: 'voucher_expired' as const,
    };
  }
  if (tab === 'voucher' && /(pengingat|ingatkan|berlaku sampai|sebelum kedaluwarsa|segera gunakan)/.test(hay)) {
    return {
      card: 'bg-[#F2FBF6] border-emerald-200/70',
      circle: 'bg-[#DDF5E8] text-[#0B7A4B]',
      variant: 'voucher_reminder' as const,
    };
  }
  if (tab === 'voucher') {
    return {
      card: 'bg-[#F2FBF6] border-emerald-200/70',
      circle: 'bg-[#DDF5E8] text-[#044B2F]',
      variant: 'voucher_ok' as const,
    };
  }
  if (tab === 'promo') {
    return {
      card: 'bg-[#FFFBF0] border-amber-200/75',
      circle: 'bg-[#FEF0C7] text-[#D97706]',
      variant: 'promo' as const,
    };
  }
  if (tab === 'account') {
    return {
      card: 'bg-[#F8F5FF] border-violet-200/70',
      circle: 'bg-violet-100/85 text-violet-700',
      variant: 'account' as const,
    };
  }
  return {
    card: 'bg-[#F2F8FF] border-sky-200/70',
    circle: 'bg-sky-100/85 text-sky-600',
    variant: 'info' as const,
  };
}

function NotificationEmblem({
  variant,
  circleClass,
}: {
  variant:
    | 'voucher_expired'
    | 'voucher_reminder'
    | 'voucher_ok'
    | 'promo'
    | 'free_new'
    | 'app_update'
    | 'account'
    | 'info';
  circleClass: string;
}) {
  return (
    <div className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${circleClass}`}>
      {variant === 'voucher_ok' && <Ticket className="w-5 h-5 -rotate-12 stroke-[2.2]" />}

      {variant === 'free_new' && (
        <>
          <Gift className="w-5 h-5 stroke-[2.2]" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FFD23F] text-[#044B2F] flex items-center justify-center ring-2 ring-[#EFFCF4] text-[10px] font-black leading-none">
            +
          </span>
        </>
      )}

      {variant === 'app_update' && (
        <ArrowUpCircle className="w-5.5 h-5.5 stroke-[2.2]" />
      )}

      {variant === 'voucher_expired' && (
        <>
          <Ticket className="w-5 h-5 -rotate-12 stroke-[2.1]" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center ring-2 ring-[#FFF5F5]">
            <X className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </>
      )}

      {variant === 'voucher_reminder' && (
        <>
          <Calendar className="w-5 h-5 stroke-[2.1]" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FFD23F] text-slate-950 flex items-center justify-center ring-2 ring-[#F2FBF6]">
            <Clock className="w-2.5 h-2.5 stroke-[2.6]" />
          </span>
        </>
      )}

      {variant === 'promo' && (
        <>
          <Megaphone className="w-5 h-5 -rotate-12 stroke-[2.2]" />
          <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-rose-500" />
        </>
      )}

      {variant === 'account' && (
        <>
          <UserIcon className="w-5 h-5 stroke-[2.1]" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#16A34A] text-white flex items-center justify-center ring-2 ring-[#F8F5FF]">
            <Check className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </>
      )}

      {variant === 'info' && <Info className="w-5 h-5 stroke-[2.2]" />}
    </div>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { user, refreshUnreadNotifications, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<NotifTab>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedUpdate, setSelectedUpdate] = useState<AppNotification | null>(null);
  const [prefs, setPrefs] = useState<NotifPrefs>(() => loadPrefs());
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const loadNotifications = async () => {
    if (!user) return;
    const res = await apiRequest<{ notifications: AppNotification[] }>('/notifications?type=all');
    setItems(res.notifications);
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    apiRequest<{ notifications: AppNotification[] }>('/notifications?type=all')
      .then((res) => {
        if (active) setItems(res.notifications);
      })
      .catch((err) => {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Gagal memuat notifikasi',
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const dismissNotification = async (n: AppNotification) => {
    setItems((prev) => prev.filter((item) => item.id !== n.id));
    try {
      await apiRequest(`/notifications/${n.id}`, { method: 'DELETE' });
      await refreshUnreadNotifications();
      showToast('Notifikasi diarsipkan.', 'info');
    } catch (err) {
      setItems((prev) => [n, ...prev]);
      showToast(err instanceof Error ? err.message : 'Gagal menghapus notifikasi', 'error');
    }
  };

  // Auto-refresh notification list live whenever AuthContext polling detects updates
  useEffect(() => {
    if (!user) return;
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ increased?: boolean }>).detail;
      if (!detail?.increased) return;
      apiRequest<{ notifications: AppNotification[] }>('/notifications?type=all')
        .then((res) => setItems(res.notifications))
        .catch(() => {
          // ignore transient errors
        });
    };
    window.addEventListener('gratoz:notifications-updated', onUpdated);
    return () => window.removeEventListener('gratoz:notifications-updated', onUpdated);
  }, [user]);

  const togglePref = (key: keyof NotifPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const markRead = async (n: AppNotification) => {
    if (!n.read_at) {
      try {
        await apiRequest(`/notifications/${n.id}/read`, { method: 'POST' });
        setItems((prev) =>
          prev.map((item) =>
            item.id === n.id ? { ...item, read_at: new Date().toISOString() } : item
          )
        );
        await refreshUnreadNotifications();
      } catch {
        // ignore error when navigating
      }
    }

    const voucherRef =
      (typeof n.data?.voucher_uid === 'string' && n.data.voucher_uid) || n.data?.voucher_id;
    const offerSlug = n.data?.offer_slug;
    if (n.data?.kind === 'app_update') {
      setSelectedUpdate(n);
    } else if (voucherRef) {
      navigate(`/vouchers/${voucherRef}`);
    } else if (typeof offerSlug === 'string' && offerSlug) {
      navigate(`/offers/${offerSlug}`);
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setItems((prev) =>
        prev.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() }))
      );
      await refreshUnreadNotifications();
      showToast('Semua notifikasi ditandai sudah dibaca.', 'success');
      setSettingsOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status', 'error');
    }
  };

  const classified = useMemo(
    () =>
      items.map((n) => ({
        item: n,
        tab: classifyTab(n),
      })),
    [items]
  );

  const visibleByPref = useMemo(
    () => classified.filter((entry) => prefs[entry.tab]),
    [classified, prefs]
  );

  const counts = useMemo(() => {
    const res = { all: 0, voucher: 0, promo: 0, info: 0, account: 0 };
    for (const entry of visibleByPref) {
      res.all += 1;
      res[entry.tab] += 1;
    }
    return res;
  }, [visibleByPref]);

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? visibleByPref
        : visibleByPref.filter((entry) => entry.tab === filter),
    [visibleByPref, filter]
  );

  const unreadCount = useMemo(
    () => items.filter((n) => !n.read_at).length,
    [items]
  );

  const settingsPopover = settingsOpen && (
    <div className="gratoz-dropdown absolute right-0 mt-1.5 w-60 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-50 space-y-2.5 text-xs">
      <div className="flex items-center justify-between">
        <p className="font-extrabold text-slate-900">Pengaturan Notifikasi</p>
        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
          aria-label="Tutup pengaturan"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="space-y-1.5">
        {(
          [
            { key: 'voucher', label: 'Voucher & Transaksi' },
            { key: 'promo', label: 'Promo & Kuota Baru' },
            { key: 'info', label: 'Info Penawaran' },
            { key: 'account', label: 'Aktivitas Akun' },
          ] as Array<{ key: keyof NotifPrefs; label: string }>
        ).map((row) => (
          <label
            key={row.key}
            className="flex items-center justify-between gap-2 py-1 cursor-pointer select-none"
          >
            <span className="font-semibold text-slate-700">{row.label}</span>
            <button
              type="button"
              role="switch"
              aria-checked={prefs[row.key]}
              onClick={() => togglePref(row.key)}
              className={`w-9 h-5 rounded-full p-0.5 transition cursor-pointer ${
                prefs[row.key] ? 'bg-[#0B7A4B]' : 'bg-slate-200'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  prefs[row.key] ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </label>
        ))}
      </div>
      <div className="border-t border-slate-100 pt-2">
        <button
          type="button"
          onClick={markAllRead}
          className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Tandai Semua Dibaca
        </button>
      </div>
    </div>
  );

  const mobileHeader = isMobileView && (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 h-13 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Kembali"
          className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <Link to="/" className="inline-flex flex-col items-center leading-none shrink-0">
          <span className="font-black text-[19px] tracking-tight text-[#044B2F]">GRATOZ</span>
          <svg width="68" height="8" viewBox="0 0 110 14" fill="none" className="-mt-1" aria-hidden="true">
            <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.4" strokeLinecap="round" />
          </svg>
        </Link>
        <h1 className="text-[14px] font-extrabold text-slate-900 truncate">Notifikasi</h1>
      </div>

      {user && (
        <div className="relative shrink-0" ref={settingsRef}>
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Pengaturan notifikasi"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#044B2F] cursor-pointer"
          >
            <Settings className="w-5 h-5 stroke-[2]" />
          </button>
          {settingsPopover}
        </div>
      )}
    </header>
  );

  if (!user) {
    return (
      <div className="flex-1 flex flex-col bg-[#F7FAF8]">
        {mobileHeader}
        <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto shadow-2xs">
            <Bell className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Notifikasi</h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            Masuk untuk melihat pembaruan klaim, penukaran voucher, dan info promo.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full">
            <Link
              to="/"
              className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold"
            >
              Lanjut Jelajah
            </Link>
            <Link
              to="/login"
              className="gratoz-press w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm"
            >
              Masuk / Daftar
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: NotifTab; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'voucher', label: 'Voucher', count: counts.voucher },
    { key: 'promo', label: 'Promo', count: counts.promo },
    { key: 'info', label: 'Info', count: counts.info },
    { key: 'account', label: 'Akun', count: counts.account },
  ];

  const hiddenByPref = classified.length - visibleByPref.length;

  const updateHighlights = Array.isArray(selectedUpdate?.data?.highlights)
    ? (selectedUpdate.data.highlights as unknown[]).filter((h): h is string => typeof h === 'string')
    : [];
  const updateVersion =
    typeof selectedUpdate?.data?.version === 'string' ? selectedUpdate.data.version : 'Terbaru';
  const updateActionPath =
    typeof selectedUpdate?.data?.action_path === 'string' ? selectedUpdate.data.action_path : '';
  const updateActionLabel =
    typeof selectedUpdate?.data?.action_label === 'string'
      ? selectedUpdate.data.action_label
      : 'Jelajahi Sekarang';

  const updateModal =
    selectedUpdate &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        onClick={() => setSelectedUpdate(null)}
        className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="gratoz-pop w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
        >
          <div
            className="px-5 py-4 text-white flex items-start justify-between gap-3"
            style={{
              background: 'linear-gradient(120deg, #035A38 0%, #0B7A4B 60%, #16A34A 100%)',
            }}
          >
            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-[#044B2F] text-[10.5px] font-black">
                <ArrowUpCircle className="w-3.5 h-3.5" />
                Apa yang Baru • {updateVersion}
              </span>
              <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                {selectedUpdate.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUpdate(null)}
              aria-label="Tutup detail update"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-3.5 text-xs sm:text-sm text-slate-700 max-h-[65vh] overflow-y-auto no-scrollbar">
            <p className="leading-relaxed">{selectedUpdate.body}</p>

            {updateHighlights.length > 0 && (
              <div className="rounded-2xl bg-[#F4FCF7] border border-[#D4F3E0] p-3.5 space-y-2.5">
                <p className="text-xs font-extrabold text-[#044B2F] uppercase tracking-wide">
                  Rincian Pembaruan:
                </p>
                <ul className="space-y-2 text-[12.5px] text-slate-800">
                  {updateHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="w-5 h-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedUpdate(null)}
                className="px-4 py-2 rounded-full border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer hover:bg-slate-50 transition"
              >
                Tutup
              </button>
              {updateActionPath && (
                <button
                  type="button"
                  onClick={() => {
                    const target = updateActionPath;
                    setSelectedUpdate(null);
                    navigate(target);
                  }}
                  className="gratoz-press px-5 py-2 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white font-extrabold text-xs shadow-sm cursor-pointer transition"
                >
                  {updateActionLabel} →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>,
      (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
    );

  const heroBanner = (
    <section
      className={`gratoz-pop relative overflow-hidden rounded-[22px] text-white flex items-center justify-between gap-3 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.55)] ${
        isMobileView ? 'px-3.5 py-3.5 min-h-[96px]' : 'px-9 py-6 min-h-[126px]'
      }`}
      style={{
        background:
          'linear-gradient(118deg, #035937 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
      }}
    >
      {/* Layered Emerald Wave Vector Background */}
      <svg
        viewBox="0 0 840 128"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="notifWaveBright" x1="240" y1="0" x2="840" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id="notifWaveDeep" x1="0" y1="128" x2="480" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#023F27" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="notifGlowLeft" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(92 64) scale(130 92)">
            <stop stopColor="#FFD23F" stopOpacity="0.24" />
            <stop offset="1" stopColor="#FFD23F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="840" height="128" fill="url(#notifGlowLeft)" />
        <path d="M0 90C128 112 248 76 382 98C522 120 662 62 840 28V128H0V90Z" fill="url(#notifWaveBright)" />
        <path d="M0 108C160 128 272 70 422 104C582 138 708 82 840 54V128H0V108Z" fill="#22C55E" fillOpacity="0.22" />
        <path d="M0 0H235C160 28 112 72 0 116V0Z" fill="url(#notifWaveDeep)" />
        <path d="M580 0C652 28 748 18 840 0V44C730 50 662 24 580 0Z" fill="#6EE7B7" fillOpacity="0.16" />
      </svg>

      {/* Left: Golden 3D Bell with Red Unread Badge */}
      <div className={`relative z-10 flex items-center min-w-0 flex-1 ${isMobileView ? 'gap-3' : 'gap-5'}`}>
        <div className="relative shrink-0">
          <svg
            width={isMobileView ? '52' : '74'}
            height={isMobileView ? '52' : '74'}
            viewBox="0 0 64 64"
            fill="none"
            className="drop-shadow-[0_10px_16px_rgba(2,63,39,0.5)] -rotate-12"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bellGoldGrad" x1="16" y1="10" x2="48" y2="50" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFF08A" />
                <stop offset="48%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="11" r="4.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.5" />
            <path
              d="M32 13C21.5 13 15 20.5 15 31V41L10 47H54L49 41V31C49 20.5 42.5 13 32 13Z"
              fill="url(#bellGoldGrad)"
            />
            <path
              d="M23 21C20.5 23.8 19.5 27.6 19.5 32.5V39"
              stroke="#FFFFFF"
              strokeOpacity="0.55"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect x="9" y="45" width="46" height="5" rx="2.5" fill="#EAB308" />
            <circle cx="32" cy="52" r="5.5" fill="#D97706" />
          </svg>
          <span
            className={`absolute top-1 right-0 rounded-full bg-rose-500 ring-2 ring-[#0A7B4D] shadow-sm flex items-center justify-center text-white font-extrabold ${
              unreadCount > 0
                ? isMobileView
                  ? 'min-w-[18px] h-[18px] px-1 text-[9px]'
                  : 'min-w-[26px] h-[26px] px-1.5 text-[12px]'
                : 'w-3.5 h-3.5'
            }`}
          >
            {unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : null}
          </span>
        </div>

        <div className="min-w-0 space-y-1">
          <h1
            className={`${
              isMobileView ? 'text-[17.5px]' : 'text-[34px]'
            } font-extrabold leading-none tracking-tight text-white drop-shadow-2xs`}
          >
            Pusat Notifikasi
          </h1>
          <p
            className={`${
              isMobileView ? 'text-[10.5px] max-w-[205px]' : 'text-[14.5px] max-w-xl'
            } text-emerald-50/95 leading-snug`}
          >
            Dapatkan info menu gratis baru, update aplikasi GRATOZ, voucher, dan aktivitas akun Anda.
          </p>
        </div>
      </div>

      {/* Right: Tilted Golden Ticket Sticker with Dark Green Bell + Yellow Rays */}
      <div className={`relative z-10 shrink-0 ${isMobileView ? '' : 'mr-4'}`}>
        <svg
          width={isMobileView ? '20' : '30'}
          height={isMobileView ? '16' : '24'}
          viewBox="0 0 24 18"
          fill="none"
          className={`absolute text-[#FFD23F] -rotate-18 ${
            isMobileView ? '-top-2 -left-2' : 'top-1 -left-9'
          }`}
          aria-hidden="true"
        >
          <path d="M5 14L2 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M12 11V3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M18 13L22 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <svg
          width={isMobileView ? '74' : '124'}
          height={isMobileView ? '52' : '84'}
          viewBox="0 0 100 68"
          fill="none"
          className="-rotate-12 drop-shadow-[0_10px_18px_rgba(2,63,39,0.45)]"
          aria-hidden="true"
        >
          <path
            d="M14 6H86C91.5 6 96 10.5 96 16V25C91.2 25 87.5 28.9 87.5 34C87.5 39.1 91.2 43 96 43V52C96 57.5 91.5 62 86 62H14C8.5 62 4 57.5 4 52V43C8.8 43 12.5 39.1 12.5 34C12.5 28.9 8.8 25 4 25V16C4 10.5 8.5 6 14 6Z"
            fill="#FFFFFF"
          />
          <path
            d="M15 11H85C88.3 11 91 13.7 91 17V22.5C85.5 24 82 28.6 82 34C82 39.4 85.5 44 91 45.5V51C91 54.3 88.3 57 85 57H15C11.7 57 9 54.3 9 51V45.5C14.5 44 18 39.4 18 34C18 28.6 14.5 24 9 22.5V17C9 13.7 11.7 11 15 11Z"
            fill="#F5B700"
          />
          <path
            d="M17.5 14.5H82.5C85 14.5 87 16.5 87 19V20.5C81 22.8 77.5 28 77.5 34C77.5 40 81 45.2 87 47.5V49C87 51.5 85 53.5 82.5 53.5H17.5C15 53.5 13 51.5 13 49V47.5C19 45.2 22.5 40 22.5 34C22.5 28 19 22.8 13 20.5V19C13 16.5 15 14.5 17.5 14.5Z"
            fill="#FFE066"
          />
          <rect x="29" y="18.5" width="42" height="31" rx="6" fill="#FFFDF5" />
          <path
            d="M50 22.5C45.3 22.5 42.3 26 42.3 30.8V35.2L40 38H60L57.7 35.2V30.8C57.7 26 54.7 22.5 50 22.5Z"
            fill="#044B2F"
          />
          <circle cx="50" cy="40.5" r="2.6" fill="#044B2F" />
        </svg>
      </div>
    </section>
  );

  // DESKTOP VIEW (2-Column Layout with Right Ringkasan & Catatan Sidebar matching Reference Mockup)
  if (!isMobileView) {
    return (
      <PullToRefresh onRefresh={loadNotifications} className="flex-1 bg-[#F7FAF8]">
        <div className="max-w-6xl mx-auto w-full px-6 py-4 space-y-4">
          {/* Desktop Sub-header: Back + Notifikasi | Pengaturan Pill */}
          <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/75">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Kembali"
                className="w-9 h-9 -ml-1 rounded-full hover:bg-white border border-transparent hover:border-slate-200 text-[#044B2F] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
              <span className="text-[19px] font-extrabold text-slate-900 tracking-tight truncate">
                Notifikasi
              </span>
            </div>

            <div className="relative shrink-0" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                className="gratoz-press px-4 py-2 rounded-full bg-white hover:bg-emerald-50/70 border border-slate-300/90 text-[13px] font-extrabold text-slate-900 inline-flex items-center gap-2 shadow-2xs cursor-pointer transition"
              >
                <Settings className="w-4 h-4 text-[#0B7A4B]" />
                <span>Pengaturan</span>
              </button>
              {settingsPopover}
            </div>
          </div>

          {heroBanner}

          {/* Tab Bar + Right Mark All Read */}
          <div className="flex items-center justify-between gap-4 pt-0.5">
            <div
              role="tablist"
              aria-label="Filter notifikasi"
              className="flex items-center gap-1 flex-wrap"
            >
              {tabs.map((tab, idx) => {
                const active = filter === tab.key;
                const prevActive = idx > 0 && filter === tabs[idx - 1].key;
                return (
                  <div key={tab.key} className="flex items-center">
                    {idx > 0 && !active && !prevActive && (
                      <span className="w-px h-5 bg-slate-300/80 mx-1" aria-hidden="true" />
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab.key)}
                      className={`gratoz-press inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold whitespace-nowrap cursor-pointer transition ${
                        active
                          ? 'bg-[#045936] text-white font-extrabold shadow-xs'
                          : 'text-slate-800 hover:bg-emerald-50/80'
                      }`}
                    >
                      {tab.key === 'voucher' && (
                        <Ticket className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                      )}
                      {tab.key === 'promo' && (
                        <Megaphone className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                      )}
                      {tab.key === 'info' && (
                        <Info className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                      )}
                      {tab.key === 'account' && (
                        <UserIcon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                      )}
                      <span>
                        {tab.label} ({tab.count})
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-[#045936] hover:text-[#0B7A4B] hover:underline whitespace-nowrap cursor-pointer shrink-0 transition"
            >
              <Check className="w-4 h-4 stroke-[2.6]" />
              <span>Tandai Semua Sudah Dibaca</span>
            </button>
          </div>

          {hiddenByPref > 0 && (
            <p className="text-xs text-slate-500 px-1">
              {hiddenByPref} notifikasi disembunyikan sesuai pengaturan kategori Anda.
            </p>
          )}

          {/* Main 2-Column Content */}
          <div className="grid grid-cols-[1fr_296px] gap-5 items-start">
            {/* Left Notification Feed */}
            <div className="space-y-3 min-w-0">
              {loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <ListRowSkeleton key={i} />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="gratoz-pop bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2.5 shadow-2xs">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                    <Bell className="w-7 h-7" />
                  </div>
                  <p className="font-extrabold text-slate-900">Belum ada notifikasi</p>
                  <p className="text-xs text-slate-500">
                    Belum ada notifikasi pada kategori ini.
                  </p>
                  {filter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setFilter('all')}
                      className="gratoz-press px-4 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-bold cursor-pointer"
                    >
                      Tampilkan Semua ({counts.all})
                    </button>
                  )}
                </div>
              ) : (
                <div key={filter} className="gratoz-page-enter space-y-2.5">
                  {filtered.map(({ item: n, tab }) => {
                    const style = getCardStyle(n, tab);
                    return (
                      <SwipeToDismissRow
                        key={n.id}
                        dismissLabel="Arsipkan"
                        onDismiss={() => dismissNotification(n)}
                      >
                        <button
                          type="button"
                          onClick={() => markRead(n)}
                          className={`gratoz-press w-full text-left px-4 py-3.5 pr-11 rounded-2xl border transition flex items-center gap-3.5 cursor-pointer hover:shadow-sm ${style.card} ${
                            !n.read_at ? 'shadow-[0_3px_12px_-8px_rgba(4,75,47,0.28)]' : 'opacity-95'
                          }`}
                        >
                        {/* Left Unread Dot matching Desktop Mockup */}
                        <span className="w-2.5 shrink-0 flex items-center justify-center">
                          {!n.read_at && (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-rose-500"
                              aria-label="Belum dibaca"
                            />
                          )}
                        </span>

                        <NotificationEmblem variant={style.variant} circleClass={style.circle} />

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-extrabold text-[15px] text-slate-900 leading-tight truncate">
                              {n.title}
                            </h3>
                            {n.data?.kind === 'new_free_offer' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold shrink-0">
                                Gratis Baru
                              </span>
                            )}
                            {n.data?.kind === 'app_update' && (
                              <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-extrabold shrink-0">
                                Update {typeof n.data?.version === 'string' ? n.data.version : 'Terbaru'}
                              </span>
                            )}
                          </div>
                          <p className="text-[12.5px] text-slate-700 leading-snug line-clamp-2">
                            {n.body}
                          </p>
                          {n.data?.kind === 'app_update' && (
                            <p className="text-[11px] font-bold text-sky-700 pt-0.5">
                              Klik untuk lihat detail pembaruan →
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-2">
                          <span className="text-[12px] font-medium text-slate-600 whitespace-nowrap">
                            {formatNotifTimestamp(n.created_at)}
                          </span>
                          <ChevronRight className="w-5 h-5 text-[#045936]" />
                        </div>
                        </button>
                      </SwipeToDismissRow>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Sidebar: Ringkasan Notifikasi + Catatan Card */}
            <aside className="space-y-4 lg:sticky lg:top-24">
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-3">
                <h2 className="text-[14.5px] font-extrabold text-slate-900">
                  Ringkasan Notifikasi
                </h2>

                <div className="space-y-2.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setFilter('voucher')}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2.5 font-semibold text-slate-800">
                      <Ticket className="w-4.5 h-4.5 text-[#0B7A4B]" />
                      Voucher
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#0B7A4B] font-extrabold text-xs text-center">
                      {counts.voucher}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilter('promo')}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2.5 font-semibold text-slate-800">
                      <Megaphone className="w-4.5 h-4.5 text-amber-500" />
                      Promo
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-amber-800 font-extrabold text-xs text-center">
                      {counts.promo}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilter('info')}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2.5 font-semibold text-slate-800">
                      <Info className="w-4.5 h-4.5 text-sky-600" />
                      Info
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-sky-700 font-extrabold text-xs text-center">
                      {counts.info}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilter('account')}
                    className="w-full flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer transition"
                  >
                    <span className="inline-flex items-center gap-2.5 font-semibold text-slate-800">
                      <UserIcon className="w-4.5 h-4.5 text-violet-600" />
                      Akun
                    </span>
                    <span className="min-w-[30px] px-2.5 py-0.5 rounded-full bg-[#EDE9FE] text-violet-700 font-extrabold text-xs text-center">
                      {counts.account}
                    </span>
                  </button>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[13px] font-extrabold text-[#045936]">
                    Total Notifikasi
                  </span>
                  <span className="min-w-[34px] px-3 py-0.5 rounded-full bg-[#045936] text-white font-extrabold text-xs text-center">
                    {counts.all}
                  </span>
                </div>
              </div>

              {/* Catatan Warm Cream Card */}
              <div className="rounded-2xl bg-[#FFF9E6] border border-[#F5E3AC]/90 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <h3 className="text-[13.5px] font-extrabold text-slate-900">Catatan:</h3>
                    <p className="text-[12px] text-slate-700 leading-snug">
                      Anda dapat mengatur jenis notifikasi yang ingin diterima melalui menu Pengaturan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    setSettingsOpen(true);
                  }}
                  className="gratoz-press w-full py-2.5 px-4 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/70 text-[#045936] text-[13px] font-extrabold cursor-pointer transition"
                >
                  Buka Pengaturan
                </button>
              </div>
            </aside>
          </div>
        </div>
        {updateModal}
      </PullToRefresh>
    );
  }

  return (
    <PullToRefresh onRefresh={loadNotifications} className="flex-1 flex flex-col bg-[#F7FAF8]">
      {mobileHeader}

      <div className="max-w-3xl mx-auto w-full flex-1 flex flex-col px-3.5 py-3 space-y-3">
        {heroBanner}

        {/* 5-Tab Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter notifikasi"
          className="gratoz-snap-x bg-white rounded-2xl border border-slate-200/75 shadow-2xs p-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={`gratoz-press inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#0B6B43] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                {tab.key === 'voucher' && (
                  <Ticket className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                {tab.key === 'promo' && (
                  <Megaphone className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                {tab.key === 'info' && (
                  <Info className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                {tab.key === 'account' && (
                  <UserIcon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                )}
                <span>
                  {tab.label} ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        {hiddenByPref > 0 && (
          <p className="text-[10.5px] text-slate-500 px-1">
            {hiddenByPref} notifikasi disembunyikan sesuai pengaturan kategori Anda.
          </p>
        )}

        {/* Notification List */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <ListRowSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2.5 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                <Bell className="w-7 h-7" />
              </div>
              <p className="font-extrabold text-slate-900">Belum ada notifikasi</p>
              <p className="text-xs text-slate-500">
                Belum ada notifikasi pada kategori ini.
              </p>
              {filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="gratoz-press px-4 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] text-xs font-bold cursor-pointer"
                >
                  Tampilkan Semua ({counts.all})
                </button>
              )}
            </div>
          </div>
        ) : (
          <div key={filter} className="gratoz-page-enter space-y-2.5">
            {filtered.map(({ item: n, tab }) => {
              const style = getCardStyle(n, tab);
              return (
                <SwipeToDismissRow
                  key={n.id}
                  dismissLabel="Arsipkan"
                  onDismiss={() => dismissNotification(n)}
                >
                  <button
                    type="button"
                    onClick={() => markRead(n)}
                    className={`gratoz-press w-full text-left px-3 py-3 rounded-2xl border transition flex items-center gap-3 cursor-pointer hover:shadow-sm ${style.card} ${
                      !n.read_at ? 'shadow-[0_3px_12px_-8px_rgba(4,75,47,0.28)]' : 'opacity-95'
                    }`}
                  >
                  <NotificationEmblem variant={style.variant} circleClass={style.circle} />

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <h3 className="font-extrabold text-[12.5px] sm:text-[13px] text-slate-900 leading-tight truncate">
                          {n.title}
                        </h3>
                        {n.data?.kind === 'new_free_offer' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#16A34A] text-white text-[8.5px] font-extrabold shrink-0">
                            Gratis Baru
                          </span>
                        )}
                        {n.data?.kind === 'app_update' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white text-[8.5px] font-extrabold shrink-0">
                            {typeof n.data?.version === 'string' ? n.data.version : 'Update'}
                          </span>
                        )}
                        {!n.read_at && (
                          <span
                            className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                            aria-label="Belum dibaca"
                          />
                        )}
                      </div>
                      <span className="text-[9.5px] font-semibold text-slate-500 whitespace-nowrap shrink-0 mt-0.5">
                        {formatNotifTimestamp(n.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10.5px] sm:text-[11px] text-slate-600 leading-snug line-clamp-2 flex-1">
                        {n.body}
                      </p>
                      <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    </div>
                  </div>
                  </button>
                </SwipeToDismissRow>
              );
            })}
          </div>
        )}

        {/* Bottom Cream Settings Hint Card */}
        {!loading && (
          <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-2.5 flex items-start gap-2.5 mt-auto">
            <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
            <p className="text-[10.5px] sm:text-xs text-slate-800 leading-snug">
              <strong className="font-extrabold text-slate-900">Catatan:</strong> Anda dapat
              mengatur jenis notifikasi yang ingin diterima melalui ikon Pengaturan di kanan atas.
            </p>
          </div>
        )}
      </div>
      {updateModal}
    </PullToRefresh>
  );
}
