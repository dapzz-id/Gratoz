import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { User } from '../types/gratoz';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_URL || 'https://api-dev.gratoz.com/api/v1';

export const WEB_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

const TOKEN_STORAGE_KEY = 'gratoz_auth_token';
const REFRESH_TOKEN_STORAGE_KEY = 'gratoz_refresh_token';
const USER_STORAGE_KEY = 'gratoz_auth_user';
const DEVICE_ID_STORAGE_KEY = 'gratoz_device_id';

function generateMobileDeviceId(): string {
  const randomUuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (typeof randomUuid === 'function') {
    return randomUuid();
  }
  const part = () => Math.floor((1 + Math.random()) * 0x10000000).toString(16).slice(1);
  return `${part()}-${part()}-${part()}-${part()}-${Date.now().toString(16)}`;
}

const SKIP_REFRESH_PREFIXES = [
  '/auth/login',
  '/auth/register',
  '/auth/otp/',
  '/auth/firebase-google',
  '/auth/refresh',
  '/auth/password/',
];

let cachedToken: string | null = null;
let cachedRefreshToken: string | null = null;
let cachedUserSnapshot: User | null = null;
let cachedDeviceId: string | null = null;
let tokenHydrated = false;
let sessionExpiredListener: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null): void {
  sessionExpiredListener = cb;
}

export async function hydrateAuthToken(): Promise<string | null> {
  try {
    const [token, refresh, rawUser, storedDeviceId] = await Promise.all([
      AsyncStorage.getItem(TOKEN_STORAGE_KEY),
      AsyncStorage.getItem(REFRESH_TOKEN_STORAGE_KEY),
      AsyncStorage.getItem(USER_STORAGE_KEY),
      AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY),
    ]);
    cachedToken = token;
    cachedRefreshToken = refresh;
    if (storedDeviceId && storedDeviceId.length >= 16) {
      cachedDeviceId = storedDeviceId;
    } else {
      cachedDeviceId = generateMobileDeviceId();
      await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, cachedDeviceId).catch(() => {});
    }
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser) as Partial<User>;
        cachedUserSnapshot =
          parsed && typeof parsed.id === 'number' && typeof parsed.role === 'string'
            ? (parsed as User)
            : null;
      } catch {
        cachedUserSnapshot = null;
      }
    } else {
      cachedUserSnapshot = null;
    }
  } catch {
    cachedToken = null;
    cachedRefreshToken = null;
    cachedUserSnapshot = null;
  }
  tokenHydrated = true;
  return cachedToken;
}

export function getAuthToken(): string | null {
  return cachedToken;
}

export function getRefreshToken(): string | null {
  return cachedRefreshToken;
}

export function getCachedUser(): User | null {
  return cachedUserSnapshot;
}

export async function setAuthToken(token: string | null): Promise<void> {
  cachedToken = token;
  tokenHydrated = true;
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function setRefreshToken(token: string | null): Promise<void> {
  cachedRefreshToken = token;
  try {
    if (token) {
      await AsyncStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    } else {
      await AsyncStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function setCachedUser(user: User | null): Promise<void> {
  cachedUserSnapshot = user;
  try {
    if (user) {
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const FRIENDLY_SERVER_ERROR =
  'Maaf, layanan sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.';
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
    return FRIENDLY_NOT_FOUND_ERROR;
  }
  if (/^payload too large\.?$/i.test(clean) || /^content too large\.?$/i.test(clean)) {
    return FRIENDLY_PAYLOAD_TOO_LARGE_ERROR;
  }
  if (TECHNICAL_ERROR_PATTERN.test(clean)) {
    if (status === 404) return FRIENDLY_NOT_FOUND_ERROR;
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
    const rt = cachedRefreshToken;
    if (!rt) {
      return null;
    }

    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(cachedDeviceId ? { 'X-Gratoz-Device-Id': cachedDeviceId } : {}),
        },
        body: JSON.stringify({
          refresh_token: rt,
          client_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          await Promise.all([setAuthToken(null), setRefreshToken(null), setCachedUser(null)]);
          sessionExpiredListener?.();
        }
        return null;
      }

      const nextAccess =
        (typeof data?.access_token === 'string' && data.access_token) ||
        (typeof data?.token === 'string' && data.token) ||
        null;
      const nextRefresh = typeof data?.refresh_token === 'string' ? data.refresh_token : null;

      if (!nextAccess) {
        return null;
      }

      await setAuthToken(nextAccess);
      if (nextRefresh) {
        await setRefreshToken(nextRefresh);
      }
      if (data?.user && typeof data.user === 'object') {
        await setCachedUser(data.user as User);
      }

      return nextAccess;
    } catch {
      // Transient offline error: preserve refresh token so session recovers cleanly when back online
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
  if (!tokenHydrated) {
    await hydrateAuthToken();
  }
  const token = cachedToken;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(cachedDeviceId ? { 'X-Gratoz-Device-Id': cachedDeviceId } : {}),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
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
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(FRIENDLY_NETWORK_ERROR, 0);
  }

  if (
    response.status === 401 &&
    !_retried &&
    !SKIP_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix)) &&
    cachedRefreshToken
  ) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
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
