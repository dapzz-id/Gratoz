import { getApp, getApps, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithCredential, signOut } from 'firebase/auth';
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDlrYnuhkLibBnWNrqVe0KGWKCl7ADq_R0',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'gratoz.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'gratoz',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'gratoz.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '695351621017',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:695351621017:web:bafb95cdf48111f01e4f08',
};

const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '695351621017-6bc88sdguojept2k9scu55glntie0m3n.apps.googleusercontent.com';

let configured = false;

function ensureConfigured() {
  if (!configured) {
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
    configured = true;
  }
}

function getFirebaseAuth() {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Login Google dibatalkan.');
  }
}

export async function signInWithGoogleAndGetFirebaseToken(): Promise<{
  idToken: string;
  email: string | null;
  name: string | null;
}> {
  try {
    ensureConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (isCancelledResponse(response)) {
      throw new GoogleSignInCancelledError();
    }

    if (!isSuccessResponse(response) || !response.data.idToken) {
      throw new Error('Gagal mendapatkan token Google Sign-In.');
    }

    const auth = getFirebaseAuth();
    const credential = GoogleAuthProvider.credential(response.data.idToken);
    const userCredential = await signInWithCredential(auth, credential);
    const firebaseIdToken = await userCredential.user.getIdToken(true);

    return {
      idToken: firebaseIdToken,
      email: userCredential.user.email,
      name: userCredential.user.displayName,
    };
  } catch (err) {
    if (err instanceof GoogleSignInCancelledError) {
      throw err;
    }
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        throw new GoogleSignInCancelledError();
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        throw new Error('Proses masuk Google sedang berlangsung.');
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services tidak tersedia di perangkat ini.');
      }
    }
    const msg = err instanceof Error ? err.message : '';
    const fbCode =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (/TurboModule|RNGoogleSignin|not linked/i.test(msg)) {
      throw new Error('Login Google memerlukan build aplikasi Android native (.apk / .aab).');
    }
    if (fbCode === 'auth/network-request-failed') {
      throw new Error('Koneksi ke layanan Google terputus. Periksa jaringan Anda lalu coba lagi.');
    }
    if (fbCode.startsWith('auth/') || /^Firebase:/i.test(msg) || /\(auth\/[a-z0-9-]+\)/i.test(msg)) {
      throw new Error('Masuk dengan Google sedang mengalami kendala. Silakan coba lagi beberapa saat.');
    }
    throw err;
  }
}

export async function signOutFirebaseAndGoogle(): Promise<void> {
  try {
    if (getApps().length > 0) {
      await signOut(getAuth(getApp()));
    }
  } catch {
    // ignore
  }
  try {
    if (configured) {
      await GoogleSignin.signOut();
    }
  } catch {
    // ignore
  }
}
