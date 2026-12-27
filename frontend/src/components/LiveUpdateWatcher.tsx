import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

interface NotifUpdatedDetail {
  unreadCount?: number;
  increased?: boolean;
  latestTitle?: string;
  latestKind?: string;
}

/**
 * Watches for:
 * 1) Newly arrived backend notifications (via AuthContext's 45s polling event) and pops a crisp toast.
 * 2) Newly deployed frontend builds (/version.json mismatch in production builds) and displays a
 *    non-intrusive "Ada update GRATOZ terbaru — Muat Ulang" pill banner.
 */
export function LiveUpdateWatcher() {
  const { showToast } = useToast();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Toast whenever unread notifications increase during an active session
  useEffect(() => {
    const onNotifUpdated = (e: Event) => {
      const detail = (e as CustomEvent<NotifUpdatedDetail>).detail;
      if (!detail?.increased) return;

      const label =
        detail.latestKind === 'app_update'
          ? 'Ada update GRATOZ terbaru — buka menu Notifikasi untuk detailnya.'
          : detail.latestTitle
          ? `Notifikasi baru: ${detail.latestTitle}`
          : 'Ada notifikasi baru masuk di lonceng Anda.';

      showToast(label, 'info');
    };

    window.addEventListener('gratoz:notifications-updated', onNotifUpdated);
    return () => window.removeEventListener('gratoz:notifications-updated', onNotifUpdated);
  }, [showToast]);

  // Check /version.json every 45s in production builds to detect newly deployed VPS releases
  useEffect(() => {
    if (import.meta.env.DEV) return;
    let cancelled = false;

    const checkBuildVersion = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as { buildId?: string };
        if (
          !cancelled &&
          payload.buildId &&
          payload.buildId !== __APP_BUILD_ID__
        ) {
          setUpdateAvailable(true);
        }
      } catch {
        // ignore transient offline errors
      }
    };

    const initialTimer = window.setTimeout(checkBuildVersion, 10_000);
    const interval = window.setInterval(checkBuildVersion, 45_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkBuildVersion();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="gratoz-pop fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] max-w-[calc(100vw-24px)]"
    >
      <div className="flex items-center gap-2.5 pl-4 pr-2 py-2 rounded-full bg-[#044B2F] text-white shadow-[0_14px_34px_-10px_rgba(4,75,47,0.6)] border border-emerald-400/35">
        <RefreshCw className="w-4 h-4 text-[#FFD23F] shrink-0" />
        <span className="text-xs sm:text-[13px] font-bold whitespace-nowrap">
          Ada update GRATOZ terbaru
        </span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="gratoz-press px-3 py-1 rounded-full bg-[#FFD23F] hover:bg-[#FFDC66] text-[#044B2F] text-xs font-black whitespace-nowrap cursor-pointer transition"
        >
          Muat Ulang
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Tutup pemberitahuan update"
          className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-emerald-100 cursor-pointer transition shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
