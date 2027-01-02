import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import {
  ApiError,
  REFRESH_TOKEN_STORAGE_KEY,
  SESSION_EXPIRED_EVENT,
  SESSION_UPDATED_EVENT,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  type SessionDeadlinePayload,
  apiRequest,
  clearStoredAuthSession,
  ensureFreshAccessToken,
  getAccessExpiresAt,
  getAuthToken,
  getCachedUser,
  getRefreshToken,
  getSessionExpiresAt,
  saveSessionDeadlines,
  setCachedUser,
} from '../api/client';
import type { User } from '../types/gratoz';
import { signOutFirebase } from '../lib/firebase';
import { haversineDistanceKm, reverseGeocodeArea } from '../utils/geo';
import { dispatchAuthPrompt } from './AuthPromptContext';
import { useToast } from './ToastContext';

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
  locationMode: 'realtime' | 'manual';
  gpsStatus: GpsLocationStatus;
  userCoords: GeoCoords | null;
  realtimeArea: string | null;
  isRealtimeActive: boolean;
  isPinnedLocation: boolean;
  locationLabel: string;
  effectiveCity: string;
  enableRealtimeLocation: () => void;
  setPinnedLocation: (lat: number, lng: number, label: string) => void;
  unreadNotifications: number;
  refreshUnreadNotifications: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginWithPassword: (identifier: string, password: string, turnstileToken?: string | null, privacyConsent?: boolean) => Promise<User>;
  loginWithGoogle: (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null
  ) => Promise<User>;
  loginWithFacebook: (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) => Promise<User>;
  loginWithMicrosoft: (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) => Promise<User>;
  loginWithGithub: (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) => Promise<User>;
  linkSocialAccount: (params: {
    provider: 'google' | 'facebook' | 'microsoft' | 'github';
    idToken: string;
    oauthAccessToken?: string | null;
  }) => Promise<User>;
  unlinkSocialAccount: (provider: 'google' | 'facebook' | 'microsoft' | 'github') => Promise<User>;
  registerAccount: (payload: Record<string, unknown>) => Promise<{
    requiresEmailVerification: boolean;
    email: string | null;
    message?: string;
    user: User;
  }>;
  logout: () => Promise<void>;
  mobilePreviewMode: boolean;
  setMobilePreviewMode: (val: boolean) => void;
  isMobileView: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCATION_STORAGE_KEY = 'gratoz_location_pref_v1';
const MAX_TIMEOUT_CHUNK_MS = 2_000_000_000; // < 2^31-1 (~23.1 days) to prevent 32-bit timer overflow
const PROACTIVE_REFRESH_LEAD_MS = 60_000; // silently refresh 60s before access_token expires

interface StoredLocationPref {
  mode: 'realtime' | 'manual';
  city: string;
  isPinned: boolean;
  coords: GeoCoords | null;
  area: string | null;
  explicit: boolean;
}

function readStoredLocationPref(): StoredLocationPref | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocationPref>;
    const mode = parsed.mode === 'manual' ? 'manual' : 'realtime';
    const city = typeof parsed.city === 'string' && parsed.city.trim() ? parsed.city.trim() : 'Bekasi';
    const isPinned = Boolean(parsed.isPinned);
    const hasCoords =
      parsed.coords &&
      typeof parsed.coords.lat === 'number' &&
      Number.isFinite(parsed.coords.lat) &&
      typeof parsed.coords.lng === 'number' &&
      Number.isFinite(parsed.coords.lng);
    const coords = hasCoords ? { lat: parsed.coords!.lat, lng: parsed.coords!.lng } : null;
    const area = typeof parsed.area === 'string' && parsed.area.trim() ? parsed.area.trim() : null;
    return {
      mode,
      city,
      isPinned: mode === 'realtime' && isPinned && coords !== null,
      coords,
      area,
      explicit: Boolean(parsed.explicit),
    };
  } catch {
    return null;
  }
}

function writeStoredLocationPref(pref: StoredLocationPref): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [initialLoc] = useState<StoredLocationPref | null>(() => readStoredLocationPref());

  // Synchronously hydrate user from persistent cache so refreshes / app restarts never flash logged-out UI
  // (unless the hard 30-day session deadline has already passed locally).
  const [user, setUser] = useState<User | null>(() => {
    const exp = getSessionExpiresAt();
    if (exp && Date.now() >= exp) {
      clearStoredAuthSession();
      return null;
    }
    return getAuthToken() || getRefreshToken() ? getCachedUser() : null;
  });
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean((getAuthToken() || getRefreshToken()) && !getCachedUser())
  );
  const [fallbackCity, setFallbackCity] = useState<string>(() => {
    if (initialLoc?.explicit && initialLoc.city) return initialLoc.city;
    const cached = getAuthToken() ? getCachedUser() : null;
    return cached?.city || initialLoc?.city || 'Bekasi';
  });
  const [locationMode, setLocationMode] = useState<'realtime' | 'manual'>(() =>
    initialLoc?.explicit ? initialLoc.mode : 'realtime'
  );
  const [isPinnedLocation, setIsPinnedLocation] = useState<boolean>(() =>
    Boolean(initialLoc?.isPinned)
  );
  const [gpsStatus, setGpsStatus] = useState<GpsLocationStatus>(() =>
    initialLoc?.isPinned ? 'ready' : initialLoc?.coords ? 'watching' : 'idle'
  );
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(() =>
    initialLoc?.coords || null
  );
  const [realtimeArea, setRealtimeArea] = useState<string | null>(() =>
    initialLoc?.area || null
  );
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);
  const prevUnreadRef = useRef<number | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const nativeWatchIdRef = useRef<string | null>(null);
  const lastCoordsRef = useRef<GeoCoords | null>(initialLoc?.coords || null);
  const lastGeocodeCoordsRef = useRef<GeoCoords | null>(initialLoc?.isPinned ? initialLoc.coords : null);
  const explicitRequestRef = useRef<boolean>(false);
  const explicitLocationChoiceRef = useRef<boolean>(Boolean(initialLoc?.explicit));
  const geocodeSeqRef = useRef<number>(0);
  const activeModeRef = useRef<'realtime' | 'manual'>(initialLoc?.explicit ? initialLoc.mode : 'realtime');
  const activePinnedRef = useRef<boolean>(Boolean(initialLoc?.isPinned));
  const fallbackCityRef = useRef<string>(fallbackCity);
  const realtimeAreaRef = useRef<string | null>(initialLoc?.area || null);

  useEffect(() => {
    activeModeRef.current = locationMode;
  }, [locationMode]);
  useEffect(() => {
    activePinnedRef.current = isPinnedLocation;
  }, [isPinnedLocation]);
  useEffect(() => {
    fallbackCityRef.current = fallbackCity;
  }, [fallbackCity]);
  useEffect(() => {
    realtimeAreaRef.current = realtimeArea;
  }, [realtimeArea]);

  const [mobilePreviewMode, setMobilePreviewMode] = useState<boolean>(false);
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  const stopLocationWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (nativeWatchIdRef.current !== null) {
      const id = nativeWatchIdRef.current;
      nativeWatchIdRef.current = null;
      Geolocation.clearWatch({ id }).catch(() => {});
    }
  }, []);

  const handleCoordsUpdate = useCallback(
    (lat: number, lng: number) => {
      // Guard against late GPS callbacks after the user switched to manual city or map pin
      if (activeModeRef.current !== 'realtime' || activePinnedRef.current) {
        return;
      }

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
        writeStoredLocationPref({
          mode: 'realtime',
          city: fallbackCityRef.current,
          isPinned: false,
          coords: nextCoords,
          area: realtimeAreaRef.current,
          explicit: explicitLocationChoiceRef.current,
        });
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

      if (!lastGeocodeCoordsRef.current || movedFromGeocode >= 0.4 || !realtimeAreaRef.current) {
        lastGeocodeCoordsRef.current = nextCoords;
        const seq = ++geocodeSeqRef.current;
        reverseGeocodeArea(nextCoords.lat, nextCoords.lng).then((area) => {
          // Ignore stale reverse-geocode results if mode/pin changed meanwhile
          if (
            !area ||
            seq !== geocodeSeqRef.current ||
            activeModeRef.current !== 'realtime' ||
            activePinnedRef.current
          ) {
            return;
          }
          realtimeAreaRef.current = area;
          setRealtimeArea(area);
          writeStoredLocationPref({
            mode: 'realtime',
            city: fallbackCityRef.current,
            isPinned: false,
            coords: nextCoords,
            area,
            explicit: explicitLocationChoiceRef.current,
          });
        });
      }

      if (explicitRequestRef.current) {
        explicitRequestRef.current = false;
        showToast('Lokasi real-time aktif! Menampilkan penawaran terdekat.', 'success');
      }
    },
    [showToast]
  );

  const startLocationWatch = useCallback(
    (explicit = false) => {
      if (explicit) {
        explicitLocationChoiceRef.current = true;
      }
      activeModeRef.current = 'realtime';
      activePinnedRef.current = false;

      // Native Capacitor Geolocation path (Android / iOS)
      if (Capacitor.isNativePlatform()) {
        stopLocationWatch();
        explicitRequestRef.current = explicit;
        setIsPinnedLocation(false);
        setLocationMode('realtime');
        setGpsStatus((prev) => (prev === 'ready' && lastCoordsRef.current ? 'ready' : 'watching'));
        if (explicit) {
          writeStoredLocationPref({
            mode: 'realtime',
            city: fallbackCityRef.current,
            isPinned: false,
            coords: lastCoordsRef.current,
            area: realtimeAreaRef.current,
            explicit: true,
          });
        }

        (async () => {
          try {
            let perms = await Geolocation.checkPermissions();
            if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
              perms = await Geolocation.requestPermissions();
            }
            if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
              activeModeRef.current = 'manual';
              setGpsStatus('denied');
              setLocationMode('manual');
              if (explicitRequestRef.current) {
                explicitRequestRef.current = false;
                showToast(
                  'Izin lokasi belum diaktifkan di perangkat. Mengembalikan filter kota.',
                  'info'
                );
              }
              return;
            }

            const id = await Geolocation.watchPosition(
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
              (pos, err) => {
                if (err || !pos) {
                  if (activeModeRef.current !== 'realtime' || activePinnedRef.current) return;
                  activeModeRef.current = 'manual';
                  setGpsStatus('denied');
                  setLocationMode('manual');
                  if (explicitRequestRef.current) {
                    explicitRequestRef.current = false;
                    showToast(
                      'Tidak dapat mengambil titik GPS saat ini. Mengembalikan filter kota.',
                      'info'
                    );
                  }
                  return;
                }
                handleCoordsUpdate(pos.coords.latitude, pos.coords.longitude);
              }
            );
            nativeWatchIdRef.current = id;
          } catch {
            if (activeModeRef.current !== 'realtime' || activePinnedRef.current) return;
            activeModeRef.current = 'manual';
            setGpsStatus('denied');
            setLocationMode('manual');
            if (explicitRequestRef.current) {
              explicitRequestRef.current = false;
              showToast('Gagal mengakses GPS perangkat.', 'error');
            }
          }
        })();
        return;
      }

      // Standard Browser Geolocation path
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        activeModeRef.current = 'manual';
        setGpsStatus('denied');
        setLocationMode('manual');
        if (explicit) {
          showToast('Browser tidak mendukung akses lokasi GPS.', 'error');
        }
        return;
      }

      stopLocationWatch();
      explicitRequestRef.current = explicit;
      setIsPinnedLocation(false);
      setLocationMode('realtime');
      setGpsStatus((prev) => (prev === 'ready' && lastCoordsRef.current ? 'ready' : 'watching'));
      if (explicit) {
        writeStoredLocationPref({
          mode: 'realtime',
          city: fallbackCityRef.current,
          isPinned: false,
          coords: lastCoordsRef.current,
          area: realtimeAreaRef.current,
          explicit: true,
        });
      }

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          handleCoordsUpdate(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          if (activeModeRef.current !== 'realtime' || activePinnedRef.current) return;
          activeModeRef.current = 'manual';
          setGpsStatus('denied');
          setLocationMode('manual');
          if (explicitRequestRef.current) {
            explicitRequestRef.current = false;
            showToast(
              'Izin lokasi belum diaktifkan di browser. Mengembalikan filter kota.',
              'info'
            );
          }
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
      );
    },
    [handleCoordsUpdate, showToast, stopLocationWatch]
  );

  useEffect(() => {
    // Prefer user's saved profile address/map coordinates over continuous live GPS
    if (
      user &&
      typeof user.latitude === 'number' &&
      Number.isFinite(user.latitude) &&
      typeof user.longitude === 'number' &&
      Number.isFinite(user.longitude)
    ) {
      stopLocationWatch();
      const nextCoords: GeoCoords = {
        lat: Number(user.latitude.toFixed(6)),
        lng: Number(user.longitude.toFixed(6)),
      };
      const cleanLabel = (user.address || user.city || 'Lokasi Tersimpan').trim();
      explicitLocationChoiceRef.current = true;
      activeModeRef.current = 'realtime';
      activePinnedRef.current = true;
      lastCoordsRef.current = nextCoords;
      lastGeocodeCoordsRef.current = nextCoords;
      realtimeAreaRef.current = cleanLabel;
      fallbackCityRef.current = user.city || fallbackCityRef.current;
      setFallbackCity(user.city || fallbackCityRef.current);
      setUserCoords(nextCoords);
      setRealtimeArea(cleanLabel);
      setIsPinnedLocation(true);
      setLocationMode('realtime');
      setGpsStatus('ready');
      writeStoredLocationPref({
        mode: 'realtime',
        city: user.city || fallbackCityRef.current,
        isPinned: true,
        coords: nextCoords,
        area: cleanLabel,
        explicit: true,
      });
      return () => stopLocationWatch();
    }

    // Respect explicit manual city or pinned map location across reloads & logins
    if (initialLoc?.explicit && (initialLoc.mode === 'manual' || initialLoc.isPinned)) {
      return () => stopLocationWatch();
    }
    startLocationWatch(false);
    return () => stopLocationWatch();
  }, [initialLoc, startLocationWatch, stopLocationWatch, user?.id, user?.latitude, user?.longitude, user?.address, user?.city]);

  const setCity = useCallback(
    (nextCity: string) => {
      const clean = nextCity.trim() || 'Semua Kota';
      geocodeSeqRef.current++;
      explicitLocationChoiceRef.current = true;
      activeModeRef.current = 'manual';
      activePinnedRef.current = false;
      fallbackCityRef.current = clean;
      setFallbackCity(clean);
      setIsPinnedLocation(false);
      setLocationMode('manual');
      stopLocationWatch();
      writeStoredLocationPref({
        mode: 'manual',
        city: clean,
        isPinned: false,
        coords: lastCoordsRef.current,
        area: realtimeAreaRef.current,
        explicit: true,
      });
    },
    [stopLocationWatch]
  );

  const setPinnedLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      stopLocationWatch();
      geocodeSeqRef.current++;
      explicitRequestRef.current = false;
      explicitLocationChoiceRef.current = true;
      activeModeRef.current = 'realtime';
      activePinnedRef.current = true;
      const nextCoords: GeoCoords = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      const cleanLabel = label.trim() || 'Lokasi Peta';
      lastCoordsRef.current = nextCoords;
      lastGeocodeCoordsRef.current = nextCoords;
      realtimeAreaRef.current = cleanLabel;
      setUserCoords(nextCoords);
      setRealtimeArea(cleanLabel);
      setIsPinnedLocation(true);
      setLocationMode('realtime');
      setGpsStatus('ready');
      writeStoredLocationPref({
        mode: 'realtime',
        city: fallbackCityRef.current,
        isPinned: true,
        coords: nextCoords,
        area: cleanLabel,
        explicit: true,
      });
      showToast(`Lokasi peta "${cleanLabel}" diterapkan! Menampilkan penawaran terdekat.`, 'success');
    },
    [showToast, stopLocationWatch]
  );

  const enableRealtimeLocation = useCallback(() => {
    startLocationWatch(true);
  }, [startLocationWatch]);

  const isRealtimeActive = locationMode === 'realtime' && userCoords !== null;
  const locationLabel = isRealtimeActive ? realtimeArea || 'Sekitar Anda' : fallbackCity;
  const effectiveCity = isRealtimeActive ? 'Semua Kota' : fallbackCity;
  const city = fallbackCity;

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileView = isNarrowScreen || mobilePreviewMode;

  const clearSession = useCallback(() => {
    clearStoredAuthSession();
    setUser(null);
    setUnreadNotifications(0);
    prevUnreadRef.current = null;
  }, []);

  const [sessionSyncTick, setSessionSyncTick] = useState(0);
  const userRef = useRef<User | null>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const persistSession = useCallback(
    (
      token: string,
      nextUser: User,
      refreshToken?: string | null,
      sessionMeta?: SessionDeadlinePayload | null
    ) => {
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
        if (refreshToken !== undefined) {
          if (refreshToken) {
            localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
          } else {
            localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
          }
        }
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      } catch {
        // ignore storage errors
      }
      saveSessionDeadlines(sessionMeta);
      setUser(nextUser);
      setSessionSyncTick((t) => t + 1);
      // Do not overwrite a city/pin that the user explicitly picked before logging in
      if (nextUser.city && !explicitLocationChoiceRef.current) {
        fallbackCityRef.current = nextUser.city;
        setFallbackCity(nextUser.city);
      }
    },
    []
  );

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getAuthToken() && !getRefreshToken()) {
      setUnreadNotifications(0);
      prevUnreadRef.current = null;
      return;
    }
    try {
      const res = await apiRequest<{
        unread_count: number;
        notifications?: Array<{ id: number; title: string; read_at: string | null; data?: { kind?: string } | null }>;
      }>('/notifications');
      const nextCount = res.unread_count || 0;
      const prevCount = prevUnreadRef.current;
      prevUnreadRef.current = nextCount;
      setUnreadNotifications(nextCount);

      const latestUnread = res.notifications?.find((n) => !n.read_at);
      window.dispatchEvent(
        new CustomEvent('gratoz:notifications-updated', {
          detail: {
            unreadCount: nextCount,
            increased: prevCount !== null && nextCount > prevCount,
            latestTitle: latestUnread?.title || '',
            latestKind: latestUnread?.data?.kind || '',
          },
        })
      );
    } catch {
      // ignore transient errors; do not drop session here
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const exp = getSessionExpiresAt();
    if (exp && Date.now() >= exp) {
      const wasSignedIn = Boolean(userRef.current);
      clearSession();
      setLoading(false);
      if (wasSignedIn) {
        dispatchAuthPrompt({ reason: 'expired' });
      }
      return;
    }
    if (!getAuthToken() && !getRefreshToken()) {
      clearSession();
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ user: User; session?: SessionDeadlinePayload | null }>('/auth/me');
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      } catch {
        // ignore
      }
      if (res.session) {
        saveSessionDeadlines(res.session);
      }
      setUser(res.user);
      // Only use account city as fallback when the user hasn't explicitly chosen a location
      if (res.user.city && !explicitLocationChoiceRef.current) {
        fallbackCityRef.current = res.user.city;
        setFallbackCity(res.user.city);
      }
      await refreshUnreadNotifications();
    } catch (err) {
      // Only clear session when the backend explicitly rejects the token (401)
      // or reports the account as suspended/forbidden (403).
      // Keep the user signed in across offline blips, tab switches, timeouts, or 5xx/429 responses.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        const wasSignedIn = Boolean(userRef.current);
        clearSession();
        if (wasSignedIn) {
          dispatchAuthPrompt({ reason: 'expired' });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [clearSession, refreshUnreadNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Real-time auto-logout at hard Web session ceiling (30 days) + proactive access_token auto-refresh
  useEffect(() => {
    if (!user) return;

    let sessionTimer: number | null = null;
    let refreshTimer: number | null = null;
    let cancelled = false;

    const scheduleSessionExpiryTimer = () => {
      if (sessionTimer !== null) window.clearTimeout(sessionTimer);
      const sessionExp = getSessionExpiresAt();
      if (!sessionExp) return;
      const remaining = sessionExp - Date.now();
      if (remaining <= 0) {
        clearSession();
        dispatchAuthPrompt({ reason: 'expired' });
        return;
      }
      const delay = Math.min(remaining, MAX_TIMEOUT_CHUNK_MS);
      sessionTimer = window.setTimeout(() => {
        if (!cancelled) scheduleSessionExpiryTimer();
      }, delay);
    };

    const scheduleProactiveRefresh = () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      const rt = getRefreshToken();
      const accessExp = getAccessExpiresAt();
      const sessionExp = getSessionExpiresAt();
      if (!rt || !accessExp) return;
      if (sessionExp && Date.now() >= sessionExp) return;

      const triggerInMs = Math.max(5_000, accessExp - Date.now() - PROACTIVE_REFRESH_LEAD_MS);
      const delay = Math.min(triggerInMs, MAX_TIMEOUT_CHUNK_MS);
      refreshTimer = window.setTimeout(async () => {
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

    const onUpdated = () => {
      if (!cancelled) {
        scheduleSessionExpiryTimer();
        scheduleProactiveRefresh();
      }
    };
    window.addEventListener(SESSION_UPDATED_EVENT, onUpdated);

    return () => {
      cancelled = true;
      if (sessionTimer !== null) window.clearTimeout(sessionTimer);
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      window.removeEventListener(SESSION_UPDATED_EVENT, onUpdated);
    };
  }, [user, sessionSyncTick, clearSession]);

  // Keep session synchronized across multiple browser tabs & silently refresh when tab regains focus
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_STORAGE_KEY || e.key === REFRESH_TOKEN_STORAGE_KEY || e.key === USER_STORAGE_KEY) {
        const token = getAuthToken();
        const refresh = getRefreshToken();
        if (!token && !refresh) {
          setUser(null);
          setUnreadNotifications(0);
        } else {
          const cached = getCachedUser();
          if (cached) setUser(cached);
          refreshUser();
        }
      }
    };

    const onSessionExpired = () => {
      const wasSignedIn = Boolean(userRef.current);
      clearSession();
      if (wasSignedIn) {
        dispatchAuthPrompt({ reason: 'expired' });
      }
    };

    const checkSessionFreshness = async () => {
      const exp = getSessionExpiresAt();
      if (exp && Date.now() >= exp) {
        if (getAuthToken() || getRefreshToken() || userRef.current) {
          const wasSignedIn = Boolean(userRef.current);
          clearSession();
          if (wasSignedIn) dispatchAuthPrompt({ reason: 'expired' });
        }
        return;
      }
      if (getAuthToken() || getRefreshToken()) {
        const accessExp = getAccessExpiresAt();
        if (accessExp && Date.now() >= accessExp - PROACTIVE_REFRESH_LEAD_MS && getRefreshToken()) {
          await ensureFreshAccessToken();
        }
        await refreshUser();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkSessionFreshness();
      }
    };

    const onFocus = () => {
      void checkSessionFreshness();
    };

    const onOnline = () => {
      if (getAuthToken() || getRefreshToken()) {
        void checkSessionFreshness();
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearSession, refreshUser, refreshUnreadNotifications]);

  // Periodically check unread notifications every 45s while tab is visible (no page refresh needed)
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && getAuthToken()) {
        refreshUnreadNotifications();
      }
    }, 45_000);
    return () => window.clearInterval(interval);
  }, [user, refreshUnreadNotifications]);

  const loginWithPassword = async (identifier: string, password: string, turnstileToken?: string | null, privacyConsent?: boolean): Promise<User> => {
    const res = await apiRequest<SessionDeadlinePayload & { token: string; access_token?: string; refresh_token?: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier,
        password,
        client_platform: 'web',
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
      }),
    });
    persistSession(res.access_token || res.token, res.user, res.refresh_token ?? null, res);
    await refreshUnreadNotifications();
    return res.user;
  };

  const loginWithFirebaseEndpoint = async (
    endpoint: '/auth/firebase-google' | '/auth/firebase-facebook' | '/auth/firebase-microsoft' | '/auth/firebase-github',
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ): Promise<User> => {
    const res = await apiRequest<SessionDeadlinePayload & { token: string; access_token?: string; refresh_token?: string; user: User }>(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        id_token: idToken,
        city,
        client_platform: 'web',
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
        ...(consentChallenge ? { consent_challenge: consentChallenge } : {}),
        ...(oauthAccessToken ? { oauth_access_token: oauthAccessToken } : {}),
      }),
    });
    persistSession(res.access_token || res.token, res.user, res.refresh_token ?? null, res);
    await refreshUnreadNotifications();
    return res.user;
  };

  const loginWithGoogle = (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null
  ) => loginWithFirebaseEndpoint('/auth/firebase-google', idToken, turnstileToken, privacyConsent, consentChallenge);

  const loginWithFacebook = (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) =>
    loginWithFirebaseEndpoint(
      '/auth/firebase-facebook',
      idToken,
      turnstileToken,
      privacyConsent,
      consentChallenge,
      oauthAccessToken
    );

  const loginWithMicrosoft = (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) =>
    loginWithFirebaseEndpoint(
      '/auth/firebase-microsoft',
      idToken,
      turnstileToken,
      privacyConsent,
      consentChallenge,
      oauthAccessToken
    );

  const loginWithGithub = (
    idToken: string,
    turnstileToken?: string | null,
    privacyConsent?: boolean,
    consentChallenge?: string | null,
    oauthAccessToken?: string | null
  ) =>
    loginWithFirebaseEndpoint(
      '/auth/firebase-github',
      idToken,
      turnstileToken,
      privacyConsent,
      consentChallenge,
      oauthAccessToken
    );

  const linkSocialAccount = async ({
    provider,
    idToken,
    oauthAccessToken,
  }: {
    provider: 'google' | 'facebook' | 'microsoft' | 'github';
    idToken: string;
    oauthAccessToken?: string | null;
  }): Promise<User> => {
    const res = await apiRequest<{ message: string; user: User }>('/auth/social/link', {
      method: 'POST',
      body: JSON.stringify({
        provider,
        id_token: idToken,
        ...(oauthAccessToken ? { oauth_access_token: oauthAccessToken } : {}),
      }),
    });
    setUser(res.user);
    setCachedUser(res.user);
    return res.user;
  };

  const unlinkSocialAccount = async (provider: 'google' | 'facebook' | 'microsoft' | 'github'): Promise<User> => {
    const res = await apiRequest<{ message: string; user: User }>('/auth/social/unlink', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    });
    setUser(res.user);
    setCachedUser(res.user);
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
      body: JSON.stringify({ ...payload, client_platform: 'web' }),
    });
    const accessToken = res.access_token || res.token;
    if (!res.requires_email_verification && accessToken) {
      persistSession(accessToken, res.user, res.refresh_token ?? null, res);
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
      // ignore logout network errors
    } finally {
      await signOutFirebase();
      clearSession();
    }
  };

  // Prevent flashing logged-out/login screens when a persisted token exists without a cached user snapshot yet
  if (loading && (getAuthToken() || getRefreshToken()) && !user) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F4F8F5] gap-3">
        <div className="w-10 h-10 rounded-full border-4 border-[#0B7A4B]/20 border-t-[#0B7A4B] animate-spin" />
        <p className="text-xs font-bold text-[#044B2F]">Memuat sesi akun GRATOZ…</p>
      </div>
    );
  }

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
        isPinnedLocation,
        locationLabel,
        effectiveCity,
        enableRealtimeLocation,
        setPinnedLocation,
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
        mobilePreviewMode,
        setMobilePreviewMode,
        isMobileView,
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
