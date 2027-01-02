import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { User } from '../types/gratoz';
import {
  invalidateDiskCachePrefix,
  readDiskCache,
  writeDiskCache,
} from '../utils/diskCache';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_URL || 'https://api-dev.gratoz.com/api/v1';

export const WEB_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

const TOKEN_STORAGE_KEY = 'gratoz_auth_token';
const REFRESH_TOKEN_STORAGE_KEY = 'gratoz_refresh_token';
const USER_STORAGE_KEY = 'gratoz_auth_user';
const DEVICE_ID_STORAGE_KEY = 'gratoz_device_id';
const SESSION_EXPIRES_AT_KEY = 'gratoz_session_expires_at';
const ACCESS_EXPIRES_AT_KEY = 'gratoz_access_expires_at';

function generateMobileDeviceId(): string {
  const webCrypto = (globalThis as {
    crypto?: {
      randomUUID?: () => string;
      getRandomValues?: (arr: Uint8Array) => Uint8Array;
    };
  }).crypto;
  if (typeof webCrypto?.randomUUID === 'function') {
    return webCrypto.randomUUID();
  }
  if (typeof webCrypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const part = () => Math.floor((1 + Math.random()) * 0x10000000).toString(16).slice(1);
  return `${part()}-${part()}-${part()}-${part()}-${Date.now().toString(16)}`;
}

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function readSecretWithLegacyMigration(key: string): Promise<string | null> {
  try {
    const secureVal = await SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS);
    if (secureVal) {
      await AsyncStorage.removeItem(key).catch(() => {});
      return secureVal;
    }
  } catch {
    // Fall through to legacy migration lookup if SecureStore read failed
  }

  try {
    const legacyVal = await AsyncStorage.getItem(key);
    if (legacyVal) {
      await SecureStore.setItemAsync(key, legacyVal, SECURE_STORE_OPTIONS).catch(() => {});
      await AsyncStorage.removeItem(key).catch(() => {});
      return legacyVal;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

async function writeSecret(key: string, value: string | null): Promise<void> {
  if (value) {
    try {
      await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
    } catch {
      // Do not fall back to plaintext AsyncStorage for secrets
    }
    await AsyncStorage.removeItem(key).catch(() => {});
    return;
  }

  await Promise.all([
    SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS).catch(() => {}),
    AsyncStorage.removeItem(key).catch(() => {}),
  ]);
}

const SKIP_REFRESH_PREFIXES = [
  '/auth/login',
  '/auth/register',
  '/auth/firebase-google',
  '/auth/firebase-facebook',
  '/auth/firebase-microsoft',
  '/auth/firebase-github',
  '/auth/github/exchange',
  '/auth/refresh',
  '/auth/password/',
  '/auth/email/',
];

let cachedToken: string | null = null;
let cachedRefreshToken: string | null = null;
let cachedUserSnapshot: User | null = null;
let cachedDeviceId: string | null = null;
let cachedSessionExpiresAt: number | null = null;
let cachedAccessExpiresAt: number | null = null;
let tokenHydrated = false;
let sessionExpiredListener: (() => void) | null = null;
let sessionUpdatedListener: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null): void {
  sessionExpiredListener = cb;
}

export function setOnSessionUpdated(cb: (() => void) | null): void {
  sessionUpdatedListener = cb;
}

function parseTimestampMs(value: number | string | null | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const asNum = Number(value);
    if (Number.isFinite(asNum) && asNum > 0) return asNum;
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

export interface SessionDeadlinePayload {
  expires_in?: number;
  access_expires_in?: number | null;
  access_expires_at?: string | null;
  session_expires_in?: number;
  refresh_expires_in?: number;
  session_expires_at?: string | null;
}

export function getSessionExpiresAt(): number | null {
  return cachedSessionExpiresAt;
}

export function getAccessExpiresAt(): number | null {
  return cachedAccessExpiresAt;
}

export async function saveSessionDeadlines(meta?: SessionDeadlinePayload | null): Promise<void> {
  if (!meta) return;
  const accessMs =
    parseTimestampMs(meta.access_expires_at) ||
    (typeof meta.access_expires_in === 'number' && meta.access_expires_in > 0
      ? Date.now() + meta.access_expires_in * 1000
      : typeof meta.expires_in === 'number' && meta.expires_in > 0
        ? Date.now() + meta.expires_in * 1000
        : null);
  const sessionSec =
    typeof meta.session_expires_in === 'number' && meta.session_expires_in > 0
      ? meta.session_expires_in
      : typeof meta.refresh_expires_in === 'number' && meta.refresh_expires_in > 0
        ? meta.refresh_expires_in
        : null;
  const sessionMs =
    parseTimestampMs(meta.session_expires_at) ||
    (sessionSec ? Date.now() + sessionSec * 1000 : null);

  const ops: Promise<void>[] = [];
  if (accessMs) {
    cachedAccessExpiresAt = accessMs;
    ops.push(AsyncStorage.setItem(ACCESS_EXPIRES_AT_KEY, String(accessMs)).catch(() => {}));
  }
  if (sessionMs) {
    cachedSessionExpiresAt = sessionMs;
    ops.push(AsyncStorage.setItem(SESSION_EXPIRES_AT_KEY, String(sessionMs)).catch(() => {}));
  }
  await Promise.all(ops);
  if (accessMs || sessionMs) {
    sessionUpdatedListener?.();
  }
}

export async function clearStoredAuthSession(): Promise<void> {
  cachedToken = null;
  cachedRefreshToken = null;
  cachedUserSnapshot = null;
  cachedSessionExpiresAt = null;
  cachedAccessExpiresAt = null;
  await Promise.all([
    writeSecret(TOKEN_STORAGE_KEY, null),
    writeSecret(REFRESH_TOKEN_STORAGE_KEY, null),
    AsyncStorage.removeItem(USER_STORAGE_KEY).catch(() => {}),
    AsyncStorage.removeItem(SESSION_EXPIRES_AT_KEY).catch(() => {}),
    AsyncStorage.removeItem(ACCESS_EXPIRES_AT_KEY).catch(() => {}),
  ]);
}

export async function hydrateAuthToken(): Promise<string | null> {
  try {
    const [token, refresh, rawUser, storedDeviceId, rawSessionExp, rawAccessExp] = await Promise.all([
      readSecretWithLegacyMigration(TOKEN_STORAGE_KEY),
      readSecretWithLegacyMigration(REFRESH_TOKEN_STORAGE_KEY),
      AsyncStorage.getItem(USER_STORAGE_KEY),
      readSecretWithLegacyMigration(DEVICE_ID_STORAGE_KEY),
      AsyncStorage.getItem(SESSION_EXPIRES_AT_KEY),
      AsyncStorage.getItem(ACCESS_EXPIRES_AT_KEY),
    ]);
    cachedToken = token;
    cachedRefreshToken = refresh;
    cachedSessionExpiresAt = parseTimestampMs(rawSessionExp);
    cachedAccessExpiresAt = parseTimestampMs(rawAccessExp);
    if (storedDeviceId && storedDeviceId.length >= 16) {
      cachedDeviceId = storedDeviceId;
    } else {
      cachedDeviceId = generateMobileDeviceId();
      await writeSecret(DEVICE_ID_STORAGE_KEY, cachedDeviceId);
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
    if (cachedSessionExpiresAt && Date.now() >= cachedSessionExpiresAt) {
      await clearStoredAuthSession();
    }
  } catch {
    cachedToken = null;
    cachedRefreshToken = null;
    cachedUserSnapshot = null;
    cachedSessionExpiresAt = null;
    cachedAccessExpiresAt = null;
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
  await writeSecret(TOKEN_STORAGE_KEY, token);
}

export async function setRefreshToken(token: string | null): Promise<void> {
  cachedRefreshToken = token;
  await writeSecret(REFRESH_TOKEN_STORAGE_KEY, token);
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
  /sqlstate|no such table|connection:|select\s+[\s\S]*\s+from\s+|insert\s+into\s+|delete\s+from\s+|pdoexception|queryexception|stack\s*trace|database\.sqlite|\.php\b|vendor[\\/]|[a-z]:\\|\/var\/|\/home\/|call to undefined|syntax error|undefined property|class .* not found|uncaught |csrf token mismatch|no query results|the route .* could not be found|^firebase:|idp denied access|\(auth\/[a-z0-9-]+\)|^(typeerror|referenceerror|syntaxerror|rangeerror|axioserror|aborterror):|json\.parse|unexpected token|econnrefused|etimedout|enotfound/i;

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
  if (/failed to fetch|networkerror|network request failed|load failed|auth\/network-request-failed/i.test(clean)) {
    return FRIENDLY_NETWORK_ERROR;
  }
  if (/auth\/user-cancelled|auth\/popup-closed-by-user|auth\/cancelled-popup-request|idp denied access/i.test(clean)) {
    return 'Proses masuk sosial dibatalkan.';
  }
  if (/auth\/account-exists-with-different-credential/i.test(clean)) {
    return 'Email akun ini sudah terdaftar menggunakan metode masuk lain. Silakan masuk dengan Google atau kata sandi.';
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
  if (/^too many attempts\.?$/i.test(clean) || /^too many requests\.?$/i.test(clean) || /auth\/too-many-requests/i.test(clean)) {
    return FRIENDLY_RATE_LIMIT_ERROR;
  }
  if (
    /^not found\.?$/i.test(clean) ||
    /^page expired\.?$/i.test(clean) ||
    /^method not allowed\.?$/i.test(clean) ||
    /^server error\.?$/i.test(clean) ||
    /^service unavailable\.?$/i.test(clean)
  ) {
    return status && status >= 500 ? FRIENDLY_SERVER_ERROR : FRIENDLY_NOT_FOUND_ERROR;
  }
  if (/^payload too large\.?$/i.test(clean) || /^content too large\.?$/i.test(clean)) {
    return FRIENDLY_PAYLOAD_TOO_LARGE_ERROR;
  }
  if (/^the given data was invalid\.?$/i.test(clean)) {
    return 'Data yang Anda masukkan belum lengkap atau kurang tepat. Silakan periksa kembali.';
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
  requiresEmailVerification?: boolean;
  email?: string | null;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
    requiresConsent?: boolean,
    consentChallenge?: string,
    requiresEmailVerification?: boolean,
    email?: string | null
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.requiresConsent = requiresConsent;
    this.consentChallenge = consentChallenge;
    this.requiresEmailVerification = requiresEmailVerification;
    this.email = email ?? null;
  }
}

let inflightRefresh: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  if (cachedSessionExpiresAt && Date.now() >= cachedSessionExpiresAt) {
    await clearStoredAuthSession();
    sessionExpiredListener?.();
    return null;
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
          await clearStoredAuthSession();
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
      await saveSessionDeadlines(data as SessionDeadlinePayload);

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

export async function ensureFreshAccessToken(): Promise<string | null> {
  if (!tokenHydrated) {
    await hydrateAuthToken();
  }
  if (cachedSessionExpiresAt && Date.now() >= cachedSessionExpiresAt) {
    if (cachedToken || cachedRefreshToken) {
      await clearStoredAuthSession();
      sessionExpiredListener?.();
    }
    return null;
  }
  return refreshAccessTokenSingleFlight();
}

export interface ApiRequestOptions extends RequestInit {
  forceRefresh?: boolean;
  cacheMode?: 'auto' | 'network-only';
}

interface CachePolicy {
  ttlMs: number;
  maxStaleMs: number;
}

const NEVER_CACHE_PREFIXES = [
  '/auth/',
  '/offers/live-stock',
  '/vouchers',
  '/favorites',
  '/wallet',
  '/notifications',
  '/support-tickets',
  '/feedback',
  '/business',
  '/admin',
  '/marketing',
  '/management',
];

function resolveCachePolicy(path: string, method: string): CachePolicy | null {
  if (method.toUpperCase() !== 'GET') return null;
  if (NEVER_CACHE_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;

  if (path.startsWith('/categories')) {
    return { ttlMs: 5 * 60_000, maxStaleMs: 24 * 3600_000 };
  }
  if (path.startsWith('/home-banners') || path.startsWith('/banners')) {
    return { ttlMs: 2 * 60_000, maxStaleMs: 6 * 3600_000 };
  }
  if (path.startsWith('/offers') || path.startsWith('/partners')) {
    return { ttlMs: 60_000, maxStaleMs: 6 * 3600_000 };
  }
  if (path.startsWith('/search/suggest')) {
    return { ttlMs: 45_000, maxStaleMs: 3600_000 };
  }
  return null;
}

const inflightGetRequests = new Map<string, Promise<unknown>>();
const backgroundRevalidatingKeys = new Set<string>();

async function executeNetworkRequest<T>(
  path: string,
  options: ApiRequestOptions,
  _retried = false
): Promise<T> {
  if (!tokenHydrated) {
    await hydrateAuthToken();
  }
  const isAuthEndpoint = SKIP_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix));
  if (!isAuthEndpoint && (cachedToken || cachedRefreshToken) && cachedSessionExpiresAt && Date.now() >= cachedSessionExpiresAt) {
    await clearStoredAuthSession();
    sessionExpiredListener?.();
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

  if (response.status === 401 && !isAuthEndpoint) {
    if (!_retried && cachedRefreshToken) {
      const nextToken = await refreshAccessTokenSingleFlight();
      if (nextToken) {
        return executeNetworkRequest<T>(path, options, true);
      }
    } else if (token && !cachedRefreshToken) {
      await clearStoredAuthSession();
      sessionExpiredListener?.();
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
      typeof data?.consent_challenge === 'string' ? data.consent_challenge : undefined,
      Boolean(data?.requires_email_verification),
      typeof data?.email === 'string' ? data.email : null
    );
  }

  return data as T;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  _retried = false
): Promise<T> {
  if (!tokenHydrated) {
    await hydrateAuthToken();
  }

  const method = (options.method || 'GET').toUpperCase();
  const policy = options.cacheMode === 'network-only' ? null : resolveCachePolicy(path, method);
  const scopePrefix = `u_${cachedUserSnapshot?.id ?? 'guest'}_`;
  const cacheKey = `${scopePrefix}${path}`;

  if (policy && !options.forceRefresh && !_retried) {
    const cached = await readDiskCache<T>(cacheKey);
    if (cached) {
      if (!cached.fresh && !backgroundRevalidatingKeys.has(cacheKey)) {
        backgroundRevalidatingKeys.add(cacheKey);
        void executeNetworkRequest<T>(path, options)
          .then((freshData) =>
            writeDiskCache(cacheKey, freshData, policy.ttlMs, policy.maxStaleMs)
          )
          .catch(() => {})
          .finally(() => {
            backgroundRevalidatingKeys.delete(cacheKey);
          });
      }
      return cached.data;
    }
  }

  if (method === 'GET' && !options.forceRefresh) {
    const existing = inflightGetRequests.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const networkPromise = executeNetworkRequest<T>(path, options, _retried)
    .then(async (result) => {
      if (policy) {
        await writeDiskCache(cacheKey, result, policy.ttlMs, policy.maxStaleMs);
      } else if (method !== 'GET') {
        if (path.includes('/claim') || path.includes('/favorites/') || path.startsWith('/vouchers')) {
          await invalidateDiskCachePrefix(scopePrefix);
        }
      }
      return result;
    })
    .finally(() => {
      inflightGetRequests.delete(cacheKey);
    });

  if (method === 'GET' && !options.forceRefresh) {
    inflightGetRequests.set(cacheKey, networkPromise);
  }

  return networkPromise;
}

export interface LiveOfferStock {
  id: number;
  quota_total: number;
  quota_remaining: number;
  claimed_new_count: number;
  claimed_returning_count: number;
  total_claimed: number;
  status: string;
}

export async function fetchLiveOfferStocks(ids?: number[]): Promise<LiveOfferStock[]> {
  const qs = ids && ids.length > 0 ? `?ids=${ids.slice(0, 100).join(',')}` : '';
  const res = await apiRequest<{ stocks?: LiveOfferStock[] }>(`/offers/live-stock${qs}`, {
    cacheMode: 'network-only',
  });
  return Array.isArray(res.stocks) ? res.stocks : [];
}
