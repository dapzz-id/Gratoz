import { getApp, getApps, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';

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

export async function signInWithGoogleAndGetFirebaseToken(): Promise<{
  idToken: string;
  email: string | null;
  name: string | null;
}> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken(true);

  return {
    idToken,
    email: result.user.email,
    name: result.user.displayName,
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
