import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client';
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
  locationLabel: string;
  effectiveCity: string;
  enableRealtimeLocation: () => void;
  unreadNotifications: number;
  refreshUnreadNotifications: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginWithPassword: (identifier: string, password: string) => Promise<User>;
  requestOtp: (identifier: string, name?: string, city?: string) => Promise<{ demo_otp?: string; message: string; channel: string; expires_in_seconds?: number }>;
  verifyOtp: (identifier: string, code: string, name?: string, city?: string) => Promise<User>;
  registerAccount: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  mobilePreviewMode: boolean;
  setMobilePreviewMode: (val: boolean) => void;
  isMobileView: boolean;
  hasEntered: boolean;
  enterApp: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [fallbackCity, setFallbackCity] = useState<string>('Bekasi');
  const [locationMode, setLocationMode] = useState<'realtime' | 'manual'>('realtime');
  const [gpsStatus, setGpsStatus] = useState<GpsLocationStatus>('idle');
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [realtimeArea, setRealtimeArea] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const watchIdRef = useRef<number | null>(null);
  const lastCoordsRef = useRef<GeoCoords | null>(null);
  const lastGeocodeCoordsRef = useRef<GeoCoords | null>(null);
  const explicitRequestRef = useRef<boolean>(false);

  const [mobilePreviewMode, setMobilePreviewMode] = useState<boolean>(false);
  const [hasEntered, setHasEntered] = useState<boolean>(() =>
    typeof window !== 'undefined' ? sessionStorage.getItem('gratoz_entered') === '1' : false
  );
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  const stopLocationWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startLocationWatch = useCallback(
    (explicit = false) => {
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
      setLocationMode('realtime');
      setGpsStatus((prev) => (prev === 'ready' && lastCoordsRef.current ? 'ready' : 'watching'));

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const nextCoords: GeoCoords = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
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
    [showToast, stopLocationWatch]
  );

  useEffect(() => {
    startLocationWatch(false);
    return () => stopLocationWatch();
  }, [startLocationWatch, stopLocationWatch]);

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

  const isRealtimeActive = locationMode === 'realtime' && userCoords !== null;
  const locationLabel = isRealtimeActive ? realtimeArea || 'Sekitar Anda' : fallbackCity;
  const effectiveCity = isRealtimeActive ? 'Semua Kota' : fallbackCity;
  const city = fallbackCity;

  const enterApp = useCallback(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('gratoz_entered', '1');
    }
    setHasEntered(true);
  }, []);

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileView = isNarrowScreen || mobilePreviewMode;

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getAuthToken()) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await apiRequest<{ unread_count: number }>('/notifications');
      setUnreadNotifications(res.unread_count || 0);
    } catch {
      // ignore if token expired
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ user: User }>('/auth/me');
      setUser(res.user);
      if (res.user.city) setFallbackCity(res.user.city);
      await refreshUnreadNotifications();
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithPassword = async (identifier: string, password: string): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    enterApp();
    await refreshUnreadNotifications();
    return res.user;
  };

  const requestOtp = async (identifier: string, name?: string, targetCity?: string) => {
    return apiRequest<{ demo_otp?: string; message: string; channel: string; expires_in_seconds?: number }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ identifier, name, city: targetCity || city }),
    });
  };

  const verifyOtp = async (identifier: string, code: string, name?: string, targetCity?: string): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ identifier, code, name, city: targetCity || city }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    enterApp();
    await refreshUnreadNotifications();
    return res.user;
  };

  const registerAccount = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    setUser(res.user);
    enterApp();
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
      setAuthToken(null);
      setUser(null);
      setUnreadNotifications(0);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('gratoz_entered');
      }
      setHasEntered(false);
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
        hasEntered,
        enterApp,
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
