import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_URL || 'https://api-dev.gratoz.com/api/v1';

export const WEB_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

const TOKEN_STORAGE_KEY = 'gratoz_auth_token';

let cachedToken: string | null = null;
let tokenHydrated = false;

export async function hydrateAuthToken(): Promise<string | null> {
  try {
    cachedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    cachedToken = null;
  }
  tokenHydrated = true;
  return cachedToken;
}

export function getAuthToken(): string | null {
  return cachedToken;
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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!tokenHydrated) {
    await hydrateAuthToken();
  }
  const token = cachedToken;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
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
