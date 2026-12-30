export const ANDROID_PACKAGE_ID = 'ncs.transkreasi.gratoz';
export const PLAY_STORE_APP_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}`;

const INTENT_PATH_PREFIXES = [
  '/offers/',
  '/mitra/',
  '/vouchers',
  '/category/',
  '/categories',
  '/favorites',
  '/notifications',
  '/account',
  '/help',
];

/**
 * Detect genuine Android mobile browsers (excludes desktop browsers & in-app native shell).
 */
export function isAndroidExternalBrowser(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (!/Android/i.test(ua)) return false;
  // Do not show when already inside GRATOZ native WebView/container if any
  if (/GratozNative|; wv\)/i.test(ua)) return false;
  return true;
}

export function isAppDeepLinkPath(pathname: string): boolean {
  if (pathname === '/' || pathname === '') return true;
  return INTENT_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Build standard Android Chrome Intent URI (`intent://...#Intent;scheme=https;package=...;S.browser_fallback_url=...;end`).
 * - If GRATOZ Android app is installed: launches app directly onto the exact route.
 * - If NOT installed: browser automatically redirects to Google Play Store to install first.
 */
export function buildAndroidIntentUrl(pathWithSearch: string, hostOverride?: string): string {
  const normalizedPath = pathWithSearch.startsWith('/') ? pathWithSearch : `/${pathWithSearch}`;
  const rawHost =
    hostOverride ||
    (typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'gratoz.com');
  const safeHost =
    rawHost === 'dev.gratoz.com' || rawHost === 'www.gratoz.com' || rawHost === 'gratoz.com'
      ? rawHost === 'www.gratoz.com'
        ? 'gratoz.com'
        : rawHost
      : 'gratoz.com';

  return `intent://${safeHost}${normalizedPath}#Intent;scheme=https;package=${ANDROID_PACKAGE_ID};S.browser_fallback_url=${encodeURIComponent(
    PLAY_STORE_APP_URL
  )};end`;
}
