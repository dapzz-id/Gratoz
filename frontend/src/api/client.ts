import type { User } from '../types/gratoz';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

export const TOKEN_STORAGE_KEY = 'gratoz_auth_token';
export const USER_STORAGE_KEY = 'gratoz_auth_user';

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

const TECHNICAL_ERROR_PATTERN =
  /sqlstate|no such table|connection:|select\s+[\s\S]*\s+from\s+|insert\s+into\s+|delete\s+from\s+|pdoexception|queryexception|stack\s*trace|database\.sqlite|\.php\b|vendor[\\/]|[a-z]:\\|\/var\/|\/home\/|call to undefined|syntax error|undefined property|class .* not found|uncaught /i;

export function sanitizeUserErrorMessage(raw: string | null | undefined, status?: number): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) {
    return FRIENDLY_SERVER_ERROR;
  }
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(clean)) {
    return FRIENDLY_NETWORK_ERROR;
  }
  if (TECHNICAL_ERROR_PATTERN.test(clean)) {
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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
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
      sanitizeUserErrorMessage(firstFieldError || data?.message, response.status),
      response.status,
      data?.errors,
      Boolean(data?.requires_consent),
      typeof data?.consent_challenge === 'string' ? data.consent_challenge : undefined
    );
  }

  return data as T;
}
