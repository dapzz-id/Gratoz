import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import {
  buildAndroidIntentUrl,
  isAndroidExternalBrowser,
  isAppDeepLinkPath,
} from '../utils/appIntent';

const DISMISS_KEY = 'gratoz_app_intent_bar_dismissed';

export function MobileAppIntentBar() {
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(DISMISS_KEY) === '1';
  });

  if (dismissed) return null;
  if (!isAndroidExternalBrowser()) return null;
  if (
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    !isAppDeepLinkPath(location.pathname)
  ) {
    return null;
  }

  const intentHref = buildAndroidIntentUrl(`${location.pathname}${location.search}`);

  return (
    <div className="bg-[#044B2F] text-white px-3 py-2 flex items-center justify-between gap-2 text-xs border-b border-emerald-800/60">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-7 h-7 rounded-lg bg-[#FFD23F] text-[#044B2F] flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="font-extrabold text-[11.5px] truncate">Aplikasi GRATOZ Android</p>
          <p className="text-[10px] text-emerald-100/90 truncate">
            Buka langsung di app atau pasang dari Play Store
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <a
          href={intentHref}
          className="px-3 py-1 rounded-full bg-[#FFD23F] hover:bg-[#F5C525] text-[#044B2F] font-extrabold text-[11px] whitespace-nowrap"
        >
          Buka App
        </a>
        <button
          type="button"
          aria-label="Tutup banner aplikasi"
          onClick={() => {
            setDismissed(true);
            try {
              window.sessionStorage.setItem(DISMISS_KEY, '1');
            } catch {
              // ignore storage failures
            }
          }}
          className="p-1 rounded-full text-emerald-100 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
