import type { User } from '../types/gratoz';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

export const TOKEN_STORAGE_KEY = 'gratoz_auth_token';
export const REFRESH_TOKEN_STORAGE_KEY = 'gratoz_refresh_token';
export const AUTH_SESSION_HINT_KEY = 'gratoz_auth_active';
export const USER_STORAGE_KEY = 'gratoz_auth_user';
export const DEVICE_ID_STORAGE_KEY = 'gratoz_device_id';
export const SESSION_EXPIRES_AT_KEY = 'gratoz_session_expires_at';
export const ACCESS_EXPIRES_AT_KEY = 'gratoz_access_expires_at';
export const SESSION_EXPIRED_EVENT = 'gratoz:session-expired';
export const SESSION_UPDATED_EVENT = 'gratoz:session-updated';

const USE_COOKIE_AUTH =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'https:' || window.location.protocol === 'http:');

// Access token lives strictly in JS memory (never written to localStorage/sessionStorage)
let inMemoryAccessToken: string | null = null;
let lastTokenUpdatedAt = 0;

interface AuthBroadcastMessage {
  type: 'token' | 'logout';
  accessToken?: string;
  user?: User | null;
  accessExpiresAt?: number | null;
  sessionExpiresAt?: number | null;
}

let authChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  try {
    authChannel = new BroadcastChannel('gratoz_auth_sync');
    authChannel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'token' && typeof msg.accessToken === 'string' && msg.accessToken) {
        inMemoryAccessToken = msg.accessToken;
        lastTokenUpdatedAt = Date.now();
        if (msg.user) setCachedUser(msg.user);
        if (msg.accessExpiresAt) setAccessExpiresAt(msg.accessExpiresAt);
        if (msg.sessionExpiresAt) setSessionExpiresAt(msg.sessionExpiresAt);
        window.dispatchEvent(new CustomEvent(SESSION_UPDATED_EVENT));
      } else if (msg.type === 'logout') {
        inMemoryAccessToken = null;
        lastTokenUpdatedAt = 0;
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { reason: 'revoked' } }));
      }
    };
  } catch {
    authChannel = null;
  }
}

export function broadcastSessionSync(accessToken: string, user?: User | null): void {
  try {
    authChannel?.postMessage({
      type: 'token',
      accessToken,
      user: user ?? null,
      accessExpiresAt: getAccessExpiresAt(),
      sessionExpiresAt: getSessionExpiresAt(),
    } satisfies AuthBroadcastMessage);
  } catch {
    // ignore BroadcastChannel errors
  }
}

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
  '/auth/firebase-google',
  '/auth/firebase-facebook',
  '/auth/firebase-microsoft',
  '/auth/firebase-github',
  '/auth/github/exchange',
  '/auth/refresh',
  '/auth/password/',
  '/auth/email/',
];

export function getAuthToken(): string | null {
  return inMemoryAccessToken;
}

export function setAuthToken(token: string | null): void {
  inMemoryAccessToken = token;
  lastTokenUpdatedAt = token ? Date.now() : 0;
  try {
    // Purge any legacy plaintext access token from localStorage
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getRefreshToken(): string | null {
  try {
    // Only present for legacy pre-cookie sessions awaiting seamless one-time migration
    return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token && !USE_COOKIE_AUTH) {
      localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function setAuthSessionHint(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(AUTH_SESSION_HINT_KEY, '1');
      if (USE_COOKIE_AUTH) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      }
    } else {
      localStorage.removeItem(AUTH_SESSION_HINT_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function hasActiveSessionHint(): boolean {
  if (inMemoryAccessToken) return true;
  try {
    return (
      localStorage.getItem(AUTH_SESSION_HINT_KEY) === '1' ||
      Boolean(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)) ||
      Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
    );
  } catch {
    return false;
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

export function getSessionExpiresAt(): number | null {
  try {
    return parseTimestampMs(localStorage.getItem(SESSION_EXPIRES_AT_KEY));
  } catch {
    return null;
  }
}

export function setSessionExpiresAt(value: number | string | null): void {
  const ms = parseTimestampMs(value);
  try {
    if (ms) {
      localStorage.setItem(SESSION_EXPIRES_AT_KEY, String(ms));
    } else {
      localStorage.removeItem(SESSION_EXPIRES_AT_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAccessExpiresAt(): number | null {
  try {
    return parseTimestampMs(localStorage.getItem(ACCESS_EXPIRES_AT_KEY));
  } catch {
    return null;
  }
}

export function setAccessExpiresAt(value: number | string | null): void {
  const ms = parseTimestampMs(value);
  try {
    if (ms) {
      localStorage.setItem(ACCESS_EXPIRES_AT_KEY, String(ms));
    } else {
      localStorage.removeItem(ACCESS_EXPIRES_AT_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export interface SessionDeadlinePayload {
  expires_in?: number;
  access_expires_in?: number | null;
  access_expires_at?: string | null;
  session_expires_in?: number;
  refresh_expires_in?: number;
  session_expires_at?: string | null;
}

export function saveSessionDeadlines(meta?: SessionDeadlinePayload | null): void {
  if (!meta) return;
  const accessMs =
    parseTimestampMs(meta.access_expires_at) ||
    (typeof meta.access_expires_in === 'number' && meta.access_expires_in > 0
      ? Date.now() + meta.access_expires_in * 1000
      : typeof meta.expires_in === 'number' && meta.expires_in > 0
        ? Date.now() + meta.expires_in * 1000
        : null);
  if (accessMs) {
    setAccessExpiresAt(accessMs);
  }

  const sessionSec =
    typeof meta.session_expires_in === 'number' && meta.session_expires_in > 0
      ? meta.session_expires_in
      : typeof meta.refresh_expires_in === 'number' && meta.refresh_expires_in > 0
        ? meta.refresh_expires_in
        : null;
  const sessionMs =
    parseTimestampMs(meta.session_expires_at) ||
    (sessionSec ? Date.now() + sessionSec * 1000 : null);
  if (sessionMs) {
    setSessionExpiresAt(sessionMs);
  }

  if (typeof window !== 'undefined' && (accessMs || sessionMs)) {
    window.dispatchEvent(new CustomEvent(SESSION_UPDATED_EVENT));
  }
}

export function clearStoredAuthSession(): void {
  setAuthToken(null);
  setRefreshToken(null);
  setAuthSessionHint(false);
  setCachedUser(null);
  setSessionExpiresAt(null);
  setAccessExpiresAt(null);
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
  /sqlstate|no such table|connection:|select\s+[\s\S]*\s+from\s+|insert\s+into\s+|delete\s+from\s+|pdoexception|queryexception|stack\s*trace|database\.sqlite|\.php\b|vendor[\\/]|[a-z]:\\|\/var\/|\/home\/|call to undefined|syntax error|undefined property|class .* not found|uncaught |csrf token mismatch|no query results|the route .* could not be found|^firebase:|idp denied access|\(auth\/[a-z0-9-]+\)|^(typeerror|referenceerror|syntaxerror|rangeerror|chunkloaderror|quotaexceedederror|axioserror|aborterror):|json\.parse|unexpected token|econnrefused|etimedout|enotfound/i;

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
  if (/auth\/popup-blocked/i.test(clean)) {
    return 'Jendela login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.';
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
    return status === 419
      ? 'Sesi Anda telah berakhir. Silakan muat ulang halaman dan coba lagi.'
      : status && status >= 500
        ? FRIENDLY_SERVER_ERROR
        : FRIENDLY_NOT_FOUND_ERROR;
  }
  if (/^payload too large\.?$/i.test(clean) || /^content too large\.?$/i.test(clean)) {
    return FRIENDLY_PAYLOAD_TOO_LARGE_ERROR;
  }
  if (/^the given data was invalid\.?$/i.test(clean)) {
    return 'Data yang Anda masukkan belum lengkap atau kurang tepat. Silakan periksa kembali.';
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

function notifySessionExpired(reason: 'expired' | 'revoked' = 'expired'): void {
  clearStoredAuthSession();
  try {
    authChannel?.postMessage({ type: 'logout' } satisfies AuthBroadcastMessage);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { reason } }));
  }
}

async function performCrossTabRefresh(): Promise<string | null> {
  const execute = async (): Promise<string | null> => {
    // If another tab just refreshed and synced a fresh access token via BroadcastChannel, reuse it
    const existingAccessExp = getAccessExpiresAt();
    if (
      inMemoryAccessToken &&
      Date.now() - lastTokenUpdatedAt < 10_000 &&
      (!existingAccessExp || existingAccessExp - Date.now() > 60_000)
    ) {
      return inMemoryAccessToken;
    }

    const legacyRefresh = getRefreshToken();
    const hasHint = hasActiveSessionHint();
    if (!legacyRefresh && !hasHint) {
      return null;
    }

    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Gratoz-Device-Id': getOrCreateDeviceId(),
          ...(USE_COOKIE_AUTH ? { 'X-Gratoz-Cookie-Auth': '1' } : {}),
        },
        body: JSON.stringify({
          ...(legacyRefresh ? { refresh_token: legacyRefresh } : {}),
          client_platform: 'web',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          notifySessionExpired('expired');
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

      setAuthToken(nextAccess);
      setRefreshToken(nextRefresh);
      setAuthSessionHint(true);
      if (data?.user && typeof data.user === 'object') {
        setCachedUser(data.user as User);
      }
      saveSessionDeadlines(data as SessionDeadlinePayload);
      broadcastSessionSync(nextAccess, (data?.user as User | undefined) ?? null);

      return nextAccess;
    } catch {
      // Transient network error: keep session hint so user stays logged in once back online
      return null;
    }
  };

  if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
    return navigator.locks.request('gratoz_auth_refresh', execute);
  }
  return execute();
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  const sessionExpiresAt = getSessionExpiresAt();
  if (sessionExpiresAt && Date.now() >= sessionExpiresAt) {
    notifySessionExpired('expired');
    return null;
  }

  inflightRefresh = performCrossTabRefresh().finally(() => {
    inflightRefresh = null;
  });

  return inflightRefresh;
}

export async function ensureFreshAccessToken(): Promise<string | null> {
  const sessionExpiresAt = getSessionExpiresAt();
  if (sessionExpiresAt && Date.now() >= sessionExpiresAt) {
    if (hasActiveSessionHint()) {
      notifySessionExpired('expired');
    }
    return null;
  }
  return refreshAccessTokenSingleFlight();
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  let token = getAuthToken();
  const hasHint = hasActiveSessionHint();
  const sessionExpiresAt = getSessionExpiresAt();
  const isAuthEndpoint = SKIP_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix));

  // Enforce hard Web session deadline in real time before sending requests
  if (!isAuthEndpoint && hasHint && sessionExpiresAt && Date.now() >= sessionExpiresAt) {
    notifySessionExpired('expired');
    token = null;
  }

  // On page reload (in-memory token empty) with active HttpOnly cookie session, hydrate access token silently first
  if (!isAuthEndpoint && !token && hasHint && !_retried) {
    token = await refreshAccessTokenSingleFlight();
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Gratoz-Device-Id': getOrCreateDeviceId(),
    ...(USE_COOKIE_AUTH ? { 'X-Gratoz-Cookie-Auth': '1' } : {}),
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
      credentials: 'include',
      headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(FRIENDLY_NETWORK_ERROR, 0);
  }

  if (response.status === 401 && !isAuthEndpoint) {
    if (!_retried && hasActiveSessionHint()) {
      const newAccessToken = await refreshAccessTokenSingleFlight();
      if (newAccessToken) {
        return apiRequest<T>(path, options, true);
      }
    } else if (token && !hasActiveSessionHint()) {
      // Stale access token rejected with no active refresh cookie -> real-time auto-logout
      notifySessionExpired('expired');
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
  const res = await apiRequest<{ stocks?: LiveOfferStock[] }>(`/offers/live-stock${qs}`);
  return Array.isArray(res.stocks) ? res.stocks : [];
}
