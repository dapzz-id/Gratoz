import { useEffect, useState } from 'react';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { apiRequest } from '../api/client';
import {
  type AuthProvider,
  FacebookAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

const defaultAuthDomain =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'gratoz.com' ||
    window.location.hostname === 'www.gratoz.com' ||
    window.location.hostname === 'dev.gratoz.com')
    ? window.location.hostname === 'www.gratoz.com'
      ? 'gratoz.com'
      : window.location.hostname
    : 'gratoz.firebaseapp.com';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDlrYnuhkLibBnWNrqVe0KGWKCl7ADq_R0',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultAuthDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gratoz',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gratoz.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '695351621017',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:695351621017:web:bafb95cdf48111f01e4f08',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-DELNZZE71P',
};

function getFirebaseAuth() {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

async function signInWithFirebaseProviderPopup(provider: AuthProvider): Promise<{
  idToken: string;
  email: string | null;
  name: string | null;
  oauthAccessToken: string | null;
}> {
  const auth = getFirebaseAuth();
  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken(true);
  const fbCredential = FacebookAuthProvider.credentialFromResult(result);
  const githubCredential = GithubAuthProvider.credentialFromResult(result);
  const oauthCredential = OAuthProvider.credentialFromResult(result);

  return {
    idToken,
    email: result.user.email,
    name: result.user.displayName,
    oauthAccessToken:
      fbCredential?.accessToken ??
      githubCredential?.accessToken ??
      oauthCredential?.accessToken ??
      null,
  };
}

export async function signInWithGoogleAndGetFirebaseToken() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFirebaseProviderPopup(provider);
}

export async function signInWithFacebookAndGetFirebaseToken() {
  const provider = new FacebookAuthProvider();
  provider.addScope('email');
  provider.addScope('public_profile');
  return signInWithFirebaseProviderPopup(provider);
}

export async function signInWithMicrosoftAndGetFirebaseToken() {
  const provider = new OAuthProvider('microsoft.com');
  provider.addScope('openid');
  provider.addScope('profile');
  provider.addScope('email');
  provider.addScope('User.Read');
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFirebaseProviderPopup(provider);
}

export async function signInWithGithubAndGetFirebaseToken() {
  const provider = new GithubAuthProvider();
  provider.addScope('read:user');
  provider.addScope('user:email');
  return signInWithFirebaseProviderPopup(provider);
}

let cachedWebMicrosoftEnabled: boolean | null = null;
let webMicrosoftPromise: Promise<boolean> | null = null;

export function fetchWebMicrosoftEnabled(): Promise<boolean> {
  if (cachedWebMicrosoftEnabled !== null) return Promise.resolve(cachedWebMicrosoftEnabled);
  if (!webMicrosoftPromise) {
    webMicrosoftPromise = apiRequest<{ microsoft?: { enabled?: boolean } }>('/security/config')
      .then((res) => {
        const enabled = Boolean(res.microsoft?.enabled);
        cachedWebMicrosoftEnabled = enabled;
        return enabled;
      })
      .catch(() => false);
  }
  return webMicrosoftPromise;
}

export function useWebMicrosoftEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(() => Boolean(cachedWebMicrosoftEnabled));

  useEffect(() => {
    let active = true;
    fetchWebMicrosoftEnabled().then((val) => {
      if (active) setEnabled(val);
    });
    return () => {
      active = false;
    };
  }, []);

  return enabled;
}

export function mapFirebaseAuthError(
  err: unknown,
  providerLabel = 'akun sosial'
): { message: string; type: 'info' | 'warning' | 'error' } {
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : '';

  if (
    code === 'auth/user-cancelled' ||
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/redirect-cancelled-by-user' ||
    /IdP denied access|user refuses to grant permission|\(auth\/user-cancelled\)/i.test(rawMessage)
  ) {
    return {
      message: `Masuk dengan ${providerLabel} dibatalkan atau akses profil tidak diberikan.`,
      type: 'info',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      message: `Jendela login ${providerLabel} diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.`,
      type: 'warning',
    };
  }

  if (
    code === 'auth/account-exists-with-different-credential' ||
    code === 'auth/credential-already-in-use'
  ) {
    return {
      message: `Email akun ${providerLabel} ini sudah terdaftar dengan metode lain (Google atau kata sandi). Silakan masuk dengan metode tersebut.`,
      type: 'warning',
    };
  }

  if (code === 'auth/network-request-failed' || code === 'auth/timeout') {
    return {
      message: 'Koneksi ke layanan autentikasi terputus. Periksa jaringan Anda lalu coba lagi.',
      type: 'error',
    };
  }

  if (code === 'auth/too-many-requests') {
    return {
      message: 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat lalu coba lagi.',
      type: 'warning',
    };
  }

  if (code === 'auth/user-disabled') {
    return {
      message: 'Akun ini sedang dinonaktifkan. Silakan hubungi Pusat Bantuan GRATOZ.',
      type: 'error',
    };
  }

  if (
    code.startsWith('auth/') ||
    /^Firebase:/i.test(rawMessage) ||
    /\(auth\/[a-z0-9-]+\)/i.test(rawMessage)
  ) {
    return {
      message: `Layanan masuk ${providerLabel} sedang tidak tersedia atau dibatalkan. Silakan coba lagi beberapa saat.`,
      type: 'error',
    };
  }

  return {
    message: rawMessage || `Gagal masuk dengan ${providerLabel}. Silakan coba lagi.`,
    type: 'error',
  };
}

export async function signOutFirebase(): Promise<void> {
  try {
    if (getApps().length > 0) {
      await signOut(getAuth(getApp()));
    }
  } catch {
    // ignore sign-out errors
  }
}
