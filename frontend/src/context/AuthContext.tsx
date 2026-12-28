import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import {
  ApiError,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  apiRequest,
  getAuthToken,
  getCachedUser,
  setAuthToken,
  setCachedUser,
} from '../api/client';
import type { User } from '../types/gratoz';
import { haversineDistanceKm, reverseGeocodeArea } from '../utils/geo';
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
  requestOtp: (identifier: string, name?: string, city?: string, turnstileToken?: string | null) => Promise<{ demo_otp?: string; message: string; channel: string; expires_in_seconds?: number }>;
  verifyOtp: (identifier: string, code: string, name?: string, city?: string, privacyConsent?: boolean) => Promise<User>;
  registerAccount: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  mobilePreviewMode: boolean;
  setMobilePreviewMode: (val: boolean) => void;
  isMobileView: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  // Synchronously hydrate user from persistent cache so refreshes / app restarts never flash logged-out UI
  const [user, setUser] = useState<User | null>(() =>
    getAuthToken() ? getCachedUser() : null
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(getAuthToken() && !getCachedUser())
  );
  const [fallbackCity, setFallbackCity] = useState<string>(() => {
    const cached = getAuthToken() ? getCachedUser() : null;
    return cached?.city || 'Bekasi';
  });
  const [locationMode, setLocationMode] = useState<'realtime' | 'manual'>('realtime');
  const [isPinnedLocation, setIsPinnedLocation] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<GpsLocationStatus>('idle');
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [realtimeArea, setRealtimeArea] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);
  const prevUnreadRef = useRef<number | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const nativeWatchIdRef = useRef<string | null>(null);
  const lastCoordsRef = useRef<GeoCoords | null>(null);
  const lastGeocodeCoordsRef = useRef<GeoCoords | null>(null);
  const explicitRequestRef = useRef<boolean>(false);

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

      if (explicitRequestRef.current) {
        explicitRequestRef.current = false;
        showToast('Lokasi real-time aktif! Menampilkan penawaran terdekat.', 'success');
      }
    },
    [showToast]
  );

  const startLocationWatch = useCallback(
    (explicit = false) => {
      // Native Capacitor Geolocation path (Android / iOS)
      if (Capacitor.isNativePlatform()) {
        stopLocationWatch();
        explicitRequestRef.current = explicit;
        setIsPinnedLocation(false);
        setLocationMode('realtime');
        setGpsStatus((prev) => (prev === 'ready' && lastCoordsRef.current ? 'ready' : 'watching'));

        (async () => {
          try {
            let perms = await Geolocation.checkPermissions();
            if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
              perms = await Geolocation.requestPermissions();
            }
            if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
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

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          handleCoordsUpdate(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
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
    startLocationWatch(false);
    return () => stopLocationWatch();
  }, [startLocationWatch, stopLocationWatch]);

  const setCity = useCallback(
    (nextCity: string) => {
      setFallbackCity(nextCity);
      setIsPinnedLocation(false);
      setLocationMode('manual');
      stopLocationWatch();
    },
    [stopLocationWatch]
  );

  const setPinnedLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      stopLocationWatch();
      explicitRequestRef.current = false;
      const nextCoords: GeoCoords = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      const cleanLabel = label.trim() || 'Lokasi Peta';
      lastCoordsRef.current = nextCoords;
      lastGeocodeCoordsRef.current = nextCoords;
      setUserCoords(nextCoords);
      setRealtimeArea(cleanLabel);
      setIsPinnedLocation(true);
      setLocationMode('realtime');
      setGpsStatus('ready');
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
    setAuthToken(null);
    setCachedUser(null);
    setUser(null);
    setUnreadNotifications(0);
    prevUnreadRef.current = null;
  }, []);

  const persistSession = useCallback((token: string, nextUser: User) => {
    setAuthToken(token);
    setCachedUser(nextUser);
    setUser(nextUser);
    if (nextUser.city) setFallbackCity(nextUser.city);
  }, []);

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getAuthToken()) {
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
    if (!getAuthToken()) {
      setCachedUser(null);
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ user: User }>('/auth/me');
      setCachedUser(res.user);
      setUser(res.user);
      if (res.user.city) setFallbackCity(res.user.city);
      await refreshUnreadNotifications();
    } catch (err) {
      // Only clear session when the backend explicitly rejects the token (401)
      // or reports the account as suspended/forbidden (403).
      // Keep the user signed in across offline blips, tab switches, timeouts, or 5xx/429 responses.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearSession();
      }
    } finally {
      setLoading(false);
    }
  }, [clearSession, refreshUnreadNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Keep session synchronized across multiple browser tabs & silently refresh when tab regains focus
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_STORAGE_KEY || e.key === USER_STORAGE_KEY) {
        const token = getAuthToken();
        if (!token) {
          setUser(null);
          setUnreadNotifications(0);
        } else {
          const cached = getCachedUser();
          if (cached) setUser(cached);
          refreshUser();
        }
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && getAuthToken()) {
        refreshUser();
      }
    };

    const onOnline = () => {
      if (getAuthToken()) {
        refreshUnreadNotifications();
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshUser, refreshUnreadNotifications]);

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
    const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier,
        password,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        ...(privacyConsent ? { privacy_consent: true } : {}),
      }),
    });
    persistSession(res.token, res.user);
    await refreshUnreadNotifications();
    return res.user;
  };

  const requestOtp = async (identifier: string, name?: string, targetCity?: string, turnstileToken?: string | null) => {
    return apiRequest<{ demo_otp?: string; message: string; channel: string; expires_in_seconds?: number }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({
        identifier,
        name,
        city: targetCity || city,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
      }),
    });
  };

  const verifyOtp = async (identifier: string, code: string, name?: string, targetCity?: string, privacyConsent?: boolean): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ identifier, code, name, city: targetCity || city, privacy_consent: privacyConsent }),
    });
    persistSession(res.token, res.user);
    await refreshUnreadNotifications();
    return res.user;
  };

  const registerAccount = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    persistSession(res.token, res.user);
    await refreshUnreadNotifications();
    return res.user;
  };

  const logout = async () => {
    try {
      if (getAuthToken()) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore logout network errors
    } finally {
      clearSession();
    }
  };

  // Prevent flashing logged-out/login screens when a persisted token exists without a cached user snapshot yet
  if (loading && getAuthToken() && !user) {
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
        requestOtp,
        verifyOtp,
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
