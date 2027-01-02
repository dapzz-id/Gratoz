import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  FacebookAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  getAuth,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import { API_BASE, apiRequest } from '../api/client';
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  AccessToken as FacebookAccessToken,
  LoginManager as FacebookLoginManager,
  Settings as FacebookSettings,
} from 'react-native-fbsdk-next';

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

const FACEBOOK_APP_ID =
  process.env.EXPO_PUBLIC_FACEBOOK_APP_ID || '2263701017545787';
const FACEBOOK_CLIENT_TOKEN =
  process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN || '2cc4efca6922fd37827747a2d9a73a45';

let configured = false;
let fbConfigured = false;

function ensureConfigured() {
  if (!configured) {
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
    configured = true;
  }
}

function ensureFacebookConfigured() {
  if (!fbConfigured) {
    FacebookSettings.setAppID(FACEBOOK_APP_ID);
    FacebookSettings.setClientToken(FACEBOOK_CLIENT_TOKEN);
    FacebookSettings.setAutoLogAppEventsEnabled(false);
    FacebookSettings.setAdvertiserIDCollectionEnabled(false);
    FacebookSettings.initializeSDK();
    try {
      // Keep Android on native Facebook dialog when app is installed, or Chrome Custom Tab sheet
      FacebookLoginManager.setLoginBehavior('native_with_fallback');
    } catch {
      // ignore if platform does not override behavior
    }
    fbConfigured = true;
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

export class FacebookSignInCancelledError extends Error {
  constructor() {
    super('Login Facebook dibatalkan.');
  }
}

export class MicrosoftSignInCancelledError extends Error {
  constructor() {
    super('Login Microsoft dibatalkan.');
  }
}

export class GithubSignInCancelledError extends Error {
  constructor() {
    super('Login GitHub dibatalkan.');
  }
}

export interface MicrosoftPublicConfig {
  enabled: boolean;
  clientId: string;
  tenantId: string;
}

export interface GithubPublicConfig {
  enabled: boolean;
  clientId: string;
  mobilePopupReady: boolean;
  redirectUri: string;
}

let cachedGithubConfig: GithubPublicConfig | null = null;
let githubConfigPromise: Promise<GithubPublicConfig> | null = null;

function defaultGithubRedirectUri(): string {
  return API_BASE.includes('api-dev.gratoz.com')
    ? 'https://dev.gratoz.com/__/auth/handler'
    : 'https://gratoz.com/__/auth/handler';
}

export function fetchMobileGithubConfig(): Promise<GithubPublicConfig> {
  if (cachedGithubConfig) return Promise.resolve(cachedGithubConfig);
  const envClientId = (process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID || '').trim();
  const envRedirect = (process.env.EXPO_PUBLIC_GITHUB_REDIRECT_URI || '').trim();

  if (!githubConfigPromise) {
    githubConfigPromise = apiRequest<{
      github?: {
        enabled?: boolean;
        client_id?: string;
        mobile_popup_ready?: boolean;
        redirect_uri?: string;
      };
    }>('/security/config')
      .then((res) => {
        const clientId = (res.github?.client_id || envClientId || '').trim();
        const redirectUri = (
          res.github?.redirect_uri ||
          envRedirect ||
          defaultGithubRedirectUri()
        ).trim();
        const cfg: GithubPublicConfig = {
          enabled: Boolean(clientId),
          clientId,
          mobilePopupReady: Boolean(res.github?.mobile_popup_ready),
          redirectUri,
        };
        cachedGithubConfig = cfg;
        return cfg;
      })
      .catch(() => ({
        enabled: Boolean(envClientId),
        clientId: envClientId,
        mobilePopupReady: false,
        redirectUri: envRedirect || defaultGithubRedirectUri(),
      }));
  }

  return githubConfigPromise;
}

let cachedMicrosoftConfig: MicrosoftPublicConfig | null = null;
let microsoftConfigPromise: Promise<MicrosoftPublicConfig> | null = null;

export function fetchMobileMicrosoftConfig(): Promise<MicrosoftPublicConfig> {
  if (cachedMicrosoftConfig) return Promise.resolve(cachedMicrosoftConfig);
  const envClientId = (process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID || '').trim();
  const envTenantId = (process.env.EXPO_PUBLIC_MICROSOFT_TENANT_ID || 'common').trim() || 'common';

  if (!microsoftConfigPromise) {
    microsoftConfigPromise = apiRequest<{
      microsoft?: { enabled?: boolean; client_id?: string; tenant_id?: string };
    }>('/security/config')
      .then((res) => {
        const clientId = (res.microsoft?.client_id || envClientId || '').trim();
        const tenantId = (res.microsoft?.tenant_id || envTenantId || 'common').trim() || 'common';
        const cfg: MicrosoftPublicConfig = {
          enabled: Boolean(clientId),
          clientId,
          tenantId,
        };
        cachedMicrosoftConfig = cfg;
        return cfg;
      })
      .catch(() => ({
        enabled: Boolean(envClientId),
        clientId: envClientId,
        tenantId: envTenantId,
      }));
  }

  return microsoftConfigPromise;
}

function mapNativeFirebaseError(err: unknown, providerLabel: string): Error {
  const msg = err instanceof Error ? err.message : '';
  const fbCode =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (
    fbCode === 'auth/account-exists-with-different-credential' ||
    fbCode === 'auth/credential-already-in-use'
  ) {
    return new Error(
      `Email akun ${providerLabel} ini sudah terdaftar menggunakan metode masuk lain (Google atau kata sandi). Silakan masuk dengan metode tersebut.`
    );
  }
  if (fbCode === 'auth/network-request-failed') {
    return new Error(
      `Koneksi ke layanan ${providerLabel} terputus. Periksa jaringan Anda lalu coba lagi.`
    );
  }
  if (fbCode === 'auth/user-disabled') {
    return new Error('Akun ini sedang dinonaktifkan. Silakan hubungi Pusat Bantuan GRATOZ.');
  }
  if (/TurboModule|RNGoogleSignin|RNFBSDK|not linked/i.test(msg)) {
    return new Error(`Login ${providerLabel} memerlukan build aplikasi Android native (.apk / .aab).`);
  }
  if (fbCode.startsWith('auth/') || /^Firebase:/i.test(msg) || /\(auth\/[a-z0-9-]+\)/i.test(msg)) {
    return new Error(`Masuk dengan ${providerLabel} sedang mengalami kendala. Silakan coba lagi beberapa saat.`);
  }
  return err instanceof Error ? err : new Error(`Gagal masuk dengan ${providerLabel}.`);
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
    throw mapNativeFirebaseError(err, 'Google');
  }
}

export async function signInWithFacebookAndGetFirebaseToken(): Promise<{
  idToken: string;
  oauthAccessToken: string;
  email: string | null;
  name: string | null;
}> {
  try {
    ensureFacebookConfigured();
    try {
      FacebookLoginManager.logOut();
    } catch {
      // ignore stale session cleanup
    }

    const loginResult = await FacebookLoginManager.logInWithPermissions([
      'public_profile',
      'email',
    ]);

    if (loginResult.isCancelled) {
      throw new FacebookSignInCancelledError();
    }

    const tokenData = await FacebookAccessToken.getCurrentAccessToken();
    if (!tokenData?.accessToken) {
      throw new Error('Gagal mendapatkan akses Facebook. Silakan coba lagi.');
    }

    const auth = getFirebaseAuth();
    const credential = FacebookAuthProvider.credential(tokenData.accessToken);
    const userCredential = await signInWithCredential(auth, credential);
    const firebaseIdToken = await userCredential.user.getIdToken(true);

    return {
      idToken: firebaseIdToken,
      oauthAccessToken: tokenData.accessToken,
      email: userCredential.user.email,
      name: userCredential.user.displayName,
    };
  } catch (err) {
    if (err instanceof FacebookSignInCancelledError) {
      throw err;
    }
    throw mapNativeFirebaseError(err, 'Facebook');
  }
}

export async function completeMicrosoftFirebaseSignIn(
  microsoftIdToken: string,
  rawNonce: string,
  oauthAccessToken?: string | null
): Promise<{
  idToken: string;
  oauthAccessToken: string | null;
  email: string | null;
  name: string | null;
}> {
  try {
    const auth = getFirebaseAuth();
    const provider = new OAuthProvider('microsoft.com');
    const credential = provider.credential({
      idToken: microsoftIdToken,
      ...(oauthAccessToken ? { accessToken: oauthAccessToken } : {}),
      rawNonce,
    });
    const userCredential = await signInWithCredential(auth, credential);
    const firebaseIdToken = await userCredential.user.getIdToken(true);

    return {
      idToken: firebaseIdToken,
      oauthAccessToken: oauthAccessToken ?? null,
      email: userCredential.user.email,
      name: userCredential.user.displayName,
    };
  } catch (err) {
    if (err instanceof MicrosoftSignInCancelledError) {
      throw err;
    }
    throw mapNativeFirebaseError(err, 'Microsoft');
  }
}

export async function completeGithubFirebaseSignIn(
  githubAccessToken: string
): Promise<{
  idToken: string;
  oauthAccessToken: string | null;
  email: string | null;
  name: string | null;
}> {
  try {
    const auth = getFirebaseAuth();
    const credential = GithubAuthProvider.credential(githubAccessToken);
    const userCredential = await signInWithCredential(auth, credential);
    const firebaseIdToken = await userCredential.user.getIdToken(true);

    return {
      idToken: firebaseIdToken,
      oauthAccessToken: githubAccessToken,
      email: userCredential.user.email,
      name: userCredential.user.displayName,
    };
  } catch (err) {
    if (err instanceof GithubSignInCancelledError) {
      throw err;
    }
    throw mapNativeFirebaseError(err, 'GitHub');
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
  try {
    if (fbConfigured) {
      FacebookLoginManager.logOut();
    }
  } catch {
    // ignore
  }
}
