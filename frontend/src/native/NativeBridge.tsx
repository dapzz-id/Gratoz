import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Configures native mobile chrome (StatusBar, SplashScreen) and Android
 * hardware/gesture Back button handling inside Capacitor WebView.
 * Strictly no-ops on regular desktop/mobile browsers.
 */
export function NativeBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    // Configure light status bar (dark icons on white header) & hide splash once mounted
    StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') {
      StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    }

    const splashTimer = window.setTimeout(() => {
      SplashScreen.hide().catch(() => {});
    }, 180);

    let disposed = false;
    let backHandle: { remove: () => Promise<void> } | null = null;

    CapApp.addListener('backButton', ({ canGoBack }) => {
      const currentPath = pathnameRef.current;
      if (currentPath === '/' || currentPath === '/welcome') {
        CapApp.exitApp().catch(() => {});
        return;
      }

      if (canGoBack || window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/', { replace: true });
      }
    })
      .then((handle) => {
        if (disposed) {
          handle.remove().catch(() => {});
        } else {
          backHandle = handle;
        }
      })
      .catch(() => {});

    return () => {
      disposed = true;
      window.clearTimeout(splashTimer);
      backHandle?.remove().catch(() => {});
    };
  }, [navigate]);

  return null;
}
