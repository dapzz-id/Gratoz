import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';
import {
  ApiError,
  type SessionDeadlinePayload,
  apiRequest,
  clearStoredAuthSession,
  ensureFreshAccessToken,
  getAccessExpiresAt,
  getAuthToken,
  getCachedUser,
  getRefreshToken,
  getSessionExpiresAt,
  hydrateAuthToken,
  saveSessionDeadlines,
  setAuthToken,
  setCachedUser,
  setOnSessionExpired,
  setOnSessionUpdated,
  setRefreshToken,
} from '../api/client';
import type { User } from '../types/gratoz';
import { signOutFirebaseAndGoogle } from '../lib/firebase';
import { getPlayIntegrityPayload } from '../lib/playIntegrity';
import { haversineDistanceKm, reverseGeocodeArea } from '../utils/geo';
import { promptMobileAuth } from './AuthPromptContext';
import { useToast } from './ToastContext';

const MAX_TIMEOUT_CHUNK_MS = 2_000_000_000;
const PROACTIVE_REFRESH_LEAD_MS = 60_000;

export interface GeoCoords {
  lat: number;
  lng: number;
}

export type GpsLocationStatus = 'idle' | 'watching' | 'ready' | 'denied';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  city: string;
  setCity: (city: string) => void;
  locationMode: 'realtime' | 'manual' | 'custom';
  gpsStatus: GpsLocationStatus;
  userCoords: GeoCoords | null;
  realtimeArea: string | null;
  isRealtimeActive: boolean;
  locationLabel: string;
  effectiveCity: string;
  enableRealtimeLocation: () => void;
  setCustomLocation: (lat: number, lng: number, label: string) => void;
  unreadNotifications: number;
  refreshUnreadNotifications: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginWithPassword: (
    identifier: string,
    password: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean
  ) => Promise<User>;
  loginWithGoogle: (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null
  ) => Promise<User>;
  loginWithFacebook: (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => Promise<User>;
  loginWithMicrosoft: (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => Promise<User>;
  loginWithGithub: (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => Promise<User>;
  linkSocialAccount: (params: {
    provider: 'google' | 'facebook' | 'microsoft' | 'github';
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
  }) => Promise<User>;
  unlinkSocialAccount: (provider: 'google' | 'facebook' | 'microsoft' | 'github') => Promise<User>;
  registerAccount: (payload: Record<string, unknown>) => Promise<{
    requiresEmailVerification: boolean;
    email: string | null;
    message?: string;
    user: User;
  }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [fallbackCity, setFallbackCity] = useState<string>('Bekasi');
  const [locationMode, setLocationMode] = useState<'realtime' | 'manual' | 'custom'>('realtime');
  const [gpsStatus, setGpsStatus] = useState<GpsLocationStatus>('idle');
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [realtimeArea, setRealtimeArea] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const watchSubRef = useRef<Location.LocationSubscription | null>(null);
  const lastCoordsRef = useRef<GeoCoords | null>(null);
  const lastGeocodeCoordsRef = useRef<GeoCoords | null>(null);

  const stopLocationWatch = useCallback(() => {
    if (watchSubRef.current) {
      watchSubRef.current.remove();
      watchSubRef.current = null;
    }
  }, []);

  const handleCoordsUpdate = useCallback((lat: number, lng: number) => {
    const nextCoords: GeoCoords = {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
    const movedFromLast = lastCoordsRef.current
      ? haversineDistanceKm(
          lastCoordsRef.current.lat,
          lastCoordsRef.current.lng,
          nextCoords.lat,
          nextCoords.lng
        )
      : 999;

    if (!lastCoordsRef.current || movedFromLast >= 0.08) {
      lastCoordsRef.current = nextCoords;
      setUserCoords(nextCoords);
    }

    setGpsStatus('ready');

    const movedFromGeocode = lastGeocodeCoordsRef.current
      ? haversineDistanceKm(
          lastGeocodeCoordsRef.current.lat,
          lastGeocodeCoordsRef.current.lng,
          nextCoords.lat,
          nextCoords.lng
        )
      : 999;

    if (!lastGeocodeCoordsRef.current || movedFromGeocode >= 0.4) {
      lastGeocodeCoordsRef.current = nextCoords;
      reverseGeocodeArea(nextCoords.lat, nextCoords.lng).then((area) => {
        if (area) setRealtimeArea(area);
      });
    }
  }, []);

  const startLocationWatch = useCallback(
    async (explicit = false) => {
      try {
        stopLocationWatch();
        setLocationMode('realtime');
        setGpsStatus((prev) => (prev === 'ready' && lastCoordsRef.current ? 'ready' : 'watching'));

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setGpsStatus('denied');
          setLocationMode('manual');
          if (explicit) {
            showToast(
              'Izin lokasi belum diaktifkan. Menampilkan filter kota manual.',
              'info'
            );
          }
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        handleCoordsUpdate(current.coords.latitude, current.coords.longitude);
        if (explicit) {
          showToast('Lokasi real-time aktif! Menampilkan penawaran terdekat.', 'success');
        }

        watchSubRef.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 15000,
            distanceInterval: 80,
          },
          (loc) => {
            handleCoordsUpdate(loc.coords.latitude, loc.coords.longitude);
          }
        );
      } catch {
        setGpsStatus('denied');
        setLocationMode('manual');
      }
    },
    [handleCoordsUpdate, showToast, stopLocationWatch]
  );

  useEffect(() => {
    if (loading) return;
    if (
      user &&
      typeof user.latitude === 'number' &&
      Number.isFinite(user.latitude) &&
      typeof user.longitude === 'number' &&
      Number.isFinite(user.longitude)
    ) {
      stopLocationWatch();
      const next: GeoCoords = {
        lat: Number(user.latitude.toFixed(6)),
        lng: Number(user.longitude.toFixed(6)),
      };
      lastCoordsRef.current = next;
      lastGeocodeCoordsRef.current = next;
      if (user.city) setFallbackCity(user.city);
      setUserCoords(next);
      setRealtimeArea((user.address || user.city || 'Lokasi Tersimpan').trim());
      setLocationMode('custom');
      setGpsStatus('ready');
      return () => stopLocationWatch();
    }

    startLocationWatch(false);
    return () => stopLocationWatch();
  }, [loading, user?.id, user?.latitude, user?.longitude, user?.address, user?.city, startLocationWatch, stopLocationWatch]);

  const setCity = useCallback(
    (nextCity: string) => {
      setFallbackCity(nextCity);
      setLocationMode('manual');
      stopLocationWatch();
    },
    [stopLocationWatch]
  );

  const enableRealtimeLocation = useCallback(() => {
    startLocationWatch(true);
  }, [startLocationWatch]);

  const setCustomLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      stopLocationWatch();
      const next: GeoCoords = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      lastCoordsRef.current = next;
      lastGeocodeCoordsRef.current = next;
      setUserCoords(next);
      setRealtimeArea(label.trim() || 'Lokasi Peta');
      setLocationMode('custom');
      setGpsStatus('ready');
    },
    [stopLocationWatch]
  );

  const isRealtimeActive =
    (locationMode === 'realtime' || locationMode === 'custom') && userCoords !== null;
  const locationLabel = isRealtimeActive ? realtimeArea || 'Sekitar Anda' : fallbackCity;
  const effectiveCity = isRealtimeActive ? 'Semua Kota' : fallbackCity;
  const city = fallbackCity;

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getAuthToken() && !getRefreshToken()) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await apiRequest<{ unread_count: number }>('/notifications');
      setUnreadNotifications(res.unread_count || 0);
    } catch {
      // ignore
    }
  }, []);

  const [sessionSyncTick, setSessionSyncTick] = useState(0);
  const userRef = useRef<User | null>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const clearMobileSession = useCallback(async () => {
    await clearStoredAuthSession();
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  const persistMobileSession = useCallback(
    async (
      accessToken: string,
      nextUser: User,
      refreshToken?: string | null,
      sessionMeta?: SessionDeadlinePayload | null
    ) => {
      await setAuthToken(accessToken);
      if (refreshToken !== undefined) {
        await setRefreshToken(refreshToken);
      }
      await setCachedUser(nextUser);
      await saveSessionDeadlines(sessionMeta);
      setUser(nextUser);
      setSessionSyncTick((t) => t + 1);
      if (nextUser.city) setFallbackCity(nextUser.city);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    const token = await hydrateAuthToken();
    const rt = getRefreshToken();
    const cached = getCachedUser();
    const exp = getSessionExpiresAt();
    if (exp && Date.now() >= exp) {
      const wasSignedIn = Boolean(userRef.current || cached || token || rt);
      await clearMobileSession();
      setLoading(false);
      if (wasSignedIn) promptMobileAuth({ reason: 'expired' });
      return;
    }
    if (cached && (token || rt)) {
      userRef.current = cached;
      setUser(cached);
      if (cached.city) setFallbackCity(cached.city);
    }
    if (!token && !rt) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ user: User; session?: SessionDeadlinePayload | null }>('/auth/me');
      await setCachedUser(res.user);
      if (res.session) {
        await saveSessionDeadlines(res.session);
      }
      userRef.current = res.user;
      setUser(res.user);
      if (res.user.city) setFallbackCity(res.user.city);
      await refreshUnreadNotifications();
    } catch (err) {
      // Only clear session when server explicitly rejects auth (401/403); stay signed in across offline blips
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        const wasSignedIn = Boolean(userRef.current || cached);
        await clearMobileSession();
        if (wasSignedIn) promptMobileAuth({ reason: 'expired' });
      }
    } finally {
      setLoading(false);
    }
  }, [clearMobileSession, refreshUnreadNotifications]);

  useEffect(() => {
    setOnSessionExpired(() => {
      const wasSignedIn = Boolean(userRef.current);
      setUser(null);
      setUnreadNotifications(0);
      if (wasSignedIn) {
        promptMobileAuth({ reason: 'expired' });
      }
    });
    return () => setOnSessionExpired(null);
  }, []);

  // Real-time 1-year mobile session enforcement + proactive background token refresh + AppState resume check
  useEffect(() => {
    if (!user) return;

    let sessionTimer: ReturnType<typeof setTimeout> | null = null;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const scheduleSessionExpiryTimer = () => {
      if (sessionTimer) clearTimeout(sessionTimer);
      const sessionExp = getSessionExpiresAt();
      if (!sessionExp) return;
      const remaining = sessionExp - Date.now();
      if (remaining <= 0) {
        void clearMobileSession().then(() => {
          if (!cancelled) promptMobileAuth({ reason: 'expired' });
        });
        return;
      }
      const delay = Math.min(remaining, MAX_TIMEOUT_CHUNK_MS);
      sessionTimer = setTimeout(() => {
        if (!cancelled) scheduleSessionExpiryTimer();
      }, delay);
    };

    const scheduleProactiveRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      const rt = getRefreshToken();
      const accessExp = getAccessExpiresAt();
      const sessionExp = getSessionExpiresAt();
      if (!rt || !accessExp) return;
      if (sessionExp && Date.now() >= sessionExp) return;

      const triggerInMs = Math.max(5_000, accessExp - Date.now() - PROACTIVE_REFRESH_LEAD_MS);
      const delay = Math.min(triggerInMs, MAX_TIMEOUT_CHUNK_MS);
      refreshTimer = setTimeout(async () => {
        if (cancelled) return;
        const currentAccessExp = getAccessExpiresAt();
        if (currentAccessExp && currentAccessExp - Date.now() > PROACTIVE_REFRESH_LEAD_MS + 10_000) {
          scheduleProactiveRefresh();
          return;
        }
        await ensureFreshAccessToken();
        if (!cancelled) scheduleProactiveRefresh();
      }, delay);
    };

    scheduleSessionExpiryTimer();
    scheduleProactiveRefresh();

    setOnSessionUpdated(() => {
      if (!cancelled) {
        scheduleSessionExpiryTimer();
        scheduleProactiveRefresh();
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        const exp = getSessionExpiresAt();
        if (exp && Date.now() >= exp) {
          void clearMobileSession().then(() => {
            if (!cancelled) promptMobileAuth({ reason: 'expired' });
          });
          return;
        }
        const accessExp = getAccessExpiresAt();
        if (accessExp && Date.now() >= accessExp - PROACTIVE_REFRESH_LEAD_MS && getRefreshToken()) {
          void ensureFreshAccessToken().then(() => refreshUser());
        } else {
          void refreshUser();
        }
      }
    });

    return () => {
      cancelled = true;
      if (sessionTimer) clearTimeout(sessionTimer);
      if (refreshTimer) clearTimeout(refreshTimer);
      setOnSessionUpdated(null);
      appStateSub.remove();
    };
  }, [user, sessionSyncTick, clearMobileSession, refreshUser]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithPassword = async (
    identifier: string,
    password: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean
  ): Promise<User> => {
    const integrity = await getPlayIntegrityPayload('auth');
    const res = await apiRequest<SessionDeadlinePayload & { token: string; access_token?: string; refresh_token?: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier,
        password,
        client_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        ...integrity,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
      }),
    });
    await persistMobileSession(res.access_token || res.token, res.user, res.refresh_token ?? null, res);
    await refreshUnreadNotifications();
    return res.user;
  };

  const loginWithGoogle = async (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null
  ): Promise<User> => {
    const integrity = privacyConsent ? {} : await getPlayIntegrityPayload('auth');
    const res = await apiRequest<SessionDeadlinePayload & { token: string; access_token?: string; refresh_token?: string; user: User }>('/auth/firebase-google', {
      method: 'POST',
      body: JSON.stringify({
        id_token: idToken,
        city,
        client_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        ...integrity,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
        ...(consentChallenge ? { consent_challenge: consentChallenge } : {}),
      }),
    });
    await persistMobileSession(res.access_token || res.token, res.user, res.refresh_token ?? null, res);
    await refreshUnreadNotifications();
    return res.user;
  };

  const loginWithOAuthEndpoint = async (
    endpoint: '/auth/firebase-facebook' | '/auth/firebase-microsoft' | '/auth/firebase-github',
    {
      idToken,
      oauthAccessToken,
      handoffCode,
      handoffState,
      turnstileToken,
      privacyConsent,
      consentChallenge,
    }: {
      idToken?: string;
      oauthAccessToken?: string | null;
      handoffCode?: string;
      handoffState?: string;
      turnstileToken?: string | null;
      privacyConsent?: boolean;
      consentChallenge?: string | null;
    }
  ): Promise<User> => {
    const integrity = privacyConsent ? {} : await getPlayIntegrityPayload('auth');
    const res = await apiRequest<SessionDeadlinePayload & { token: string; access_token?: string; refresh_token?: string; user: User }>(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        ...(idToken ? { id_token: idToken } : {}),
        ...(oauthAccessToken ? { oauth_access_token: oauthAccessToken } : {}),
        ...(handoffCode ? { handoff_code: handoffCode, handoff_state: handoffState } : {}),
        city,
        client_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        ...integrity,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
        ...(consentChallenge ? { consent_challenge: consentChallenge } : {}),
      }),
    });
    await persistMobileSession(res.access_token || res.token, res.user, res.refresh_token ?? null, res);
    await refreshUnreadNotifications();
    return res.user;
  };

  const loginWithFacebook = (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => loginWithOAuthEndpoint('/auth/firebase-facebook', params);

  const loginWithMicrosoft = (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => loginWithOAuthEndpoint('/auth/firebase-microsoft', params);

  const loginWithGithub = (params: {
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
    turnstileToken?: string | null;
    privacyConsent?: boolean;
    consentChallenge?: string | null;
  }) => loginWithOAuthEndpoint('/auth/firebase-github', params);

  const linkSocialAccount = async ({
    provider,
    idToken,
    oauthAccessToken,
    handoffCode,
    handoffState,
  }: {
    provider: 'google' | 'facebook' | 'microsoft' | 'github';
    idToken?: string;
    oauthAccessToken?: string | null;
    handoffCode?: string;
    handoffState?: string;
  }): Promise<User> => {
    const res = await apiRequest<{ message: string; user: User }>('/auth/social/link', {
      method: 'POST',
      body: JSON.stringify({
        provider,
        ...(idToken ? { id_token: idToken } : {}),
        ...(oauthAccessToken ? { oauth_access_token: oauthAccessToken } : {}),
        ...(handoffCode ? { handoff_code: handoffCode, handoff_state: handoffState } : {}),
      }),
    });
    setUser(res.user);
    await setCachedUser(res.user);
    return res.user;
  };

  const unlinkSocialAccount = async (provider: 'google' | 'facebook' | 'microsoft' | 'github'): Promise<User> => {
    const res = await apiRequest<{ message: string; user: User }>('/auth/social/unlink', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    });
    setUser(res.user);
    await setCachedUser(res.user);
    return res.user;
  };

  const registerAccount = async (payload: Record<string, unknown>): Promise<{
    requiresEmailVerification: boolean;
    email: string | null;
    message?: string;
    user: User;
  }> => {
    const res = await apiRequest<SessionDeadlinePayload & {
      token?: string;
      access_token?: string;
      refresh_token?: string;
      requires_email_verification?: boolean;
      email?: string | null;
      message?: string;
      user: User;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        client_platform: Platform.OS === 'ios' ? 'ios' : 'android',
      }),
    });
    const accessToken = res.access_token || res.token;
    if (!res.requires_email_verification && accessToken) {
      await persistMobileSession(accessToken, res.user, res.refresh_token ?? null, res);
      await refreshUnreadNotifications();
    }
    return {
      requiresEmailVerification: Boolean(res.requires_email_verification),
      email: res.email ?? res.user?.email ?? null,
      message: res.message,
      user: res.user,
    };
  };

  const logout = async () => {
    try {
      const rt = getRefreshToken();
      if (getAuthToken() || rt) {
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: JSON.stringify(rt ? { refresh_token: rt } : {}),
        });
      }
    } catch {
      // ignore
    } finally {
      await signOutFirebaseAndGoogle();
      await clearMobileSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        city,
        setCity,
        locationMode,
        gpsStatus,
        userCoords,
        realtimeArea,
        isRealtimeActive,
        locationLabel,
        effectiveCity,
        enableRealtimeLocation,
        setCustomLocation,
        unreadNotifications,
        refreshUnreadNotifications,
        refreshUser,
        loginWithPassword,
        loginWithGoogle,
        loginWithFacebook,
        loginWithMicrosoft,
        loginWithGithub,
        linkSocialAccount,
        unlinkSocialAccount,
        registerAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
