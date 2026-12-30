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

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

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
      firstFieldError || data?.message || 'Terjadi kesalahan pada server GRATOZ.',
      response.status,
      data?.errors,
      Boolean(data?.requires_consent),
      typeof data?.consent_challenge === 'string' ? data.consent_challenge : undefined
    );
  }

  return data as T;
}
