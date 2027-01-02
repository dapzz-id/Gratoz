import { Linking } from 'react-native';

export function sanitizeExternalHttpUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (
      typeof __DEV__ !== 'undefined' &&
      __DEV__ &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '10.0.2.2')
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

export function safeOpenExternalUrl(raw: string | null | undefined): void {
  const safe = sanitizeExternalHttpUrl(raw);
  if (!safe) return;
  Linking.openURL(safe).catch(() => {});
}

export function safeOpenTelUrl(rawPhone: string | null | undefined): void {
  const cleaned = (rawPhone || '').replace(/[^\d+]/g, '');
  if (cleaned.length < 5 || cleaned.length > 20) return;
  Linking.openURL(`tel:${cleaned}`).catch(() => {});
}

export function isAllowedHttpsWebViewUrl(rawUrl: string | null | undefined, allowedHosts: string[]): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return allowedHosts.some((entry) => {
      const normalized = entry.toLowerCase();
      if (normalized.startsWith('*.')) {
        const suffix = normalized.slice(1);
        return host.endsWith(suffix);
      }
      return host === normalized;
    });
  } catch {
    return false;
  }
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}
