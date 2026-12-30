import type { User } from '../types/gratoz';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

export const TOKEN_STORAGE_KEY = 'gratoz_auth_token';
export const REFRESH_TOKEN_STORAGE_KEY = 'gratoz_refresh_token';
export const USER_STORAGE_KEY = 'gratoz_auth_user';
export const DEVICE_ID_STORAGE_KEY = 'gratoz_device_id';
export const SESSION_EXPIRED_EVENT = 'gratoz:session-expired';

function createRandomDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

let cachedWebDeviceId: string | null = null;

export function getOrCreateDeviceId(): string {
  if (cachedWebDeviceId) return cachedWebDeviceId;
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 16) {
      cachedWebDeviceId = existing;
      return existing;
    }
    const generated = createRandomDeviceId();
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    cachedWebDeviceId = generated;
    return generated;
  } catch {
    cachedWebDeviceId = createRandomDeviceId();
    return cachedWebDeviceId;
  }
}

const SKIP_REFRESH_PREFIXES = [
  '/auth/login',
  '/auth/register',
  '/auth/otp/',
  '/auth/firebase-google',
  '/auth/refresh',
  '/auth/password/',
];

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getCachedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    if (!parsed || typeof parsed.id !== 'number' || typeof parsed.role !== 'string') {
      return null;
    }
    return parsed as User;
  } catch {
    return null;
  }
}

export function setCachedUser(user: User | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const FRIENDLY_SERVER_ERROR =
  'Maaf, fitur ini sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.';
const FRIENDLY_NETWORK_ERROR =
  'Koneksi terputus atau server belum merespons. Silakan periksa jaringan Anda lalu coba lagi.';
const FRIENDLY_UNAUTHENTICATED_ERROR =
  'Silakan login terlebih dahulu untuk melanjutkan.';
const FRIENDLY_FORBIDDEN_ERROR =
  'Anda tidak memiliki izin untuk mengakses fitur atau data ini.';
const FRIENDLY_NOT_FOUND_ERROR =
  'Data atau halaman yang Anda cari tidak ditemukan.';
const FRIENDLY_RATE_LIMIT_ERROR =
  'Terlalu banyak percobaan. Silakan tunggu beberapa saat sebelum mencoba lagi.';
const FRIENDLY_PAYLOAD_TOO_LARGE_ERROR =
  'Ukuran berkas atau data terlalu besar. Silakan perkecil ukuran berkas Anda.';

const TECHNICAL_ERROR_PATTERN =
  /sqlstate|no such table|connection:|select\s+[\s\S]*\s+from\s+|insert\s+into\s+|delete\s+from\s+|pdoexception|queryexception|stack\s*trace|database\.sqlite|\.php\b|vendor[\\/]|[a-z]:\\|\/var\/|\/home\/|call to undefined|syntax error|undefined property|class .* not found|uncaught |csrf token mismatch|no query results|the route .* could not be found/i;

export function sanitizeUserErrorMessage(raw: string | null | undefined, status?: number): string {
  const clean = typeof raw === 'string' ? raw.replace(/\s*\(and \d+ more errors?\)\s*$/i, '').trim() : '';
  if (!clean) {
    if (status === 401) return FRIENDLY_UNAUTHENTICATED_ERROR;
    if (status === 403) return FRIENDLY_FORBIDDEN_ERROR;
    if (status === 404) return FRIENDLY_NOT_FOUND_ERROR;
    if (status === 413) return FRIENDLY_PAYLOAD_TOO_LARGE_ERROR;
    if (status === 429) return FRIENDLY_RATE_LIMIT_ERROR;
    return FRIENDLY_SERVER_ERROR;
  }
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(clean)) {
    return FRIENDLY_NETWORK_ERROR;
  }
  if (status === 401 || /^unauthenticated\.?$/i.test(clean)) {
    return FRIENDLY_UNAUTHENTICATED_ERROR;
  }
  if (
    /^this action is unauthorized\.?$/i.test(clean) ||
    /^unauthorized\.?$/i.test(clean) ||
    /^forbidden\.?$/i.test(clean)
  ) {
    return FRIENDLY_FORBIDDEN_ERROR;
  }
  if (/^too many attempts\.?$/i.test(clean) || /^too many requests\.?$/i.test(clean)) {
    return FRIENDLY_RATE_LIMIT_ERROR;
  }
  if (/^not found\.?$/i.test(clean) || /^page expired\.?$/i.test(clean)) {
    return status === 419
      ? 'Sesi Anda telah berakhir. Silakan muat ulang halaman dan coba lagi.'
      : FRIENDLY_NOT_FOUND_ERROR;
  }
  if (/^payload too large\.?$/i.test(clean) || /^content too large\.?$/i.test(clean)) {
    return FRIENDLY_PAYLOAD_TOO_LARGE_ERROR;
  }
  if (TECHNICAL_ERROR_PATTERN.test(clean)) {
    if (status === 404) return FRIENDLY_NOT_FOUND_ERROR;
    if (status === 419) return 'Sesi Anda telah berakhir. Silakan muat ulang halaman dan coba lagi.';
    return FRIENDLY_SERVER_ERROR;
  }
  if (status && status >= 500 && clean.length > 160) {
    return FRIENDLY_SERVER_ERROR;
  }
  return clean;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  requiresConsent?: boolean;
  consentChallenge?: string;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
    requiresConsent?: boolean,
    consentChallenge?: string
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.requiresConsent = requiresConsent;
    this.consentChallenge = consentChallenge;
  }
}

let inflightRefresh: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Gratoz-Device-Id': getOrCreateDeviceId(),
        },
        body: JSON.stringify({
          refresh_token: refreshToken,
          client_platform: 'web',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setAuthToken(null);
          setRefreshToken(null);
          setCachedUser(null);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
          }
        }
        return null;
      }

      const nextAccess = (typeof data?.access_token === 'string' && data.access_token) ||
        (typeof data?.token === 'string' && data.token) ||
        null;
      const nextRefresh = typeof data?.refresh_token === 'string' ? data.refresh_token : null;

      if (!nextAccess) {
        return null;
      }

      setAuthToken(nextAccess);
      if (nextRefresh) {
        setRefreshToken(nextRefresh);
      }
      if (data?.user && typeof data.user === 'object') {
        setCachedUser(data.user as User);
      }

      return nextAccess;
    } catch {
      // Transient network error: keep existing refresh token so user stays logged in once back online
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Gratoz-Device-Id': getOrCreateDeviceId(),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(FRIENDLY_NETWORK_ERROR, 0);
  }

  if (
    response.status === 401 &&
    !_retried &&
    !SKIP_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix)) &&
    getRefreshToken()
  ) {
    const newAccessToken = await refreshAccessTokenSingleFlight();
    if (newAccessToken) {
      return apiRequest<T>(path, options, true);
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const firstFieldError = data?.errors
      ? (Object.values(data.errors).flat()[0] as string | undefined)
      : undefined;
    throw new ApiError(
      sanitizeUserErrorMessage(firstFieldError || data?.message, response.status),
      response.status,
      data?.errors,
      Boolean(data?.requires_consent),
      typeof data?.consent_challenge === 'string' ? data.consent_challenge : undefined
    );
  }

  return data as T;
}
