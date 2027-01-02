import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Percent,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, apiRequest } from '../api/client';
import { CustomSelect } from '../components/CustomSelect';
import { LegalConsentModal } from '../components/LegalConsentModal';
import { TurnstileWidget, useTurnstileConfig } from '../components/TurnstileWidget';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  mapFirebaseAuthError,
  signInWithFacebookAndGetFirebaseToken,
  signInWithGithubAndGetFirebaseToken,
  signInWithGoogleAndGetFirebaseToken,
  signInWithMicrosoftAndGetFirebaseToken,
  useWebMicrosoftEnabled,
} from '../lib/firebase';

function GratozSmileWordmark({
  compact = false,
  hideTagline = false,
}: {
  compact?: boolean;
  hideTagline?: boolean;
}) {
  return (
    <div className={`inline-flex flex-col select-none leading-none ${hideTagline ? 'items-center' : 'items-start'}`}>
      <div className="flex flex-col items-center">
        <span
          className={`font-black tracking-tight text-[#044B2F] ${
            compact ? 'text-[26px]' : 'text-[34px]'
          }`}
        >
          GRATOZ
        </span>
        {/* Signature golden smile curve under wordmark matching reference image */}
        <svg
          width={compact ? 94 : 122}
          height={compact ? 11 : 13}
          viewBox="0 0 110 14"
          fill="none"
          className="-mt-1"
          aria-hidden="true"
        >
          <path
            d="M12 3C34 12.5 76 12.5 98 3"
            stroke="#F5B700"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!hideTagline && (
        <span
          className={`font-bold text-slate-800 tracking-tight ${
            compact ? 'text-[10.5px] mt-0.5' : 'text-xs mt-1'
          }`}
        >
          Pengen Gratis, buka Gratoz
        </span>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"
      />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#181717"
        d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
      />
    </svg>
  );
}

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    loginWithPassword,
    loginWithGoogle,
    loginWithFacebook,
    loginWithMicrosoft,
    loginWithGithub,
    registerAccount,
    isMobileView,
  } = useAuth();
  const { showToast } = useToast();

  const searchParams = new URLSearchParams(location.search);
  const mobileSocialProvider = searchParams.get('mobile_social');
  const mobileSocialState = searchParams.get('mobile_state');
  const mobileSocialAction = searchParams.get('mobile_action') === 'link' ? 'link' : 'login';
  const isMobileFacebookHandoff =
    mobileSocialProvider === 'facebook' &&
    Boolean(mobileSocialState && /^[A-Za-z0-9_-]{16,64}$/.test(mobileSocialState));

  const isRegisterRoute = location.pathname === '/register';
  const [authTab, setAuthTab] = useState<'login' | 'register'>(
    isRegisterRoute ? 'register' : 'login'
  );
  const [loginMethod, setLoginMethod] = useState<'password' | 'reset'>('password');

  useEffect(() => {
    if (location.pathname === '/register') {
      setAuthTab('register');
    } else {
      setAuthTab('login');
    }
  }, [location.pathname]);

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Anti-enumeration Reset Password state (no Terms/Privacy wall required)
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  // Register state
  const [regAccountType, setRegAccountType] = useState<'member' | 'partner'>('member');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [regCity, setRegCity] = useState('Bekasi');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regBusinessType, setRegBusinessType] = useState('Restoran');
  const [regCategoryFocus, setRegCategoryFocus] = useState<'food' | 'fun' | 'both'>('food');
  const [regAddress, setRegAddress] = useState('');
  const [regPrivacyConsent, setRegPrivacyConsent] = useState(false);
  const [loginPrivacyConsent, setLoginPrivacyConsent] = useState(false);
  const [consentModalTarget, setConsentModalTarget] = useState<'register' | 'login' | 'google' | 'facebook' | 'microsoft' | 'github' | null>(null);
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState<{
    idToken: string;
    consentChallenge?: string;
  } | null>(null);
  const [pendingFacebookAuth, setPendingFacebookAuth] = useState<{
    idToken: string;
    consentChallenge?: string;
    oauthAccessToken?: string | null;
  } | null>(null);
  const [pendingMicrosoftAuth, setPendingMicrosoftAuth] = useState<{
    idToken: string;
    consentChallenge?: string;
    oauthAccessToken?: string | null;
  } | null>(null);
  const [pendingGithubAuth, setPendingGithubAuth] = useState<{
    idToken: string;
    consentChallenge?: string;
    oauthAccessToken?: string | null;
  } | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileConfig = useTurnstileConfig();
  const microsoftEnabled = useWebMicrosoftEnabled();

  const [submitting, setSubmitting] = useState(false);

  const handlePasswordLogin = async (e?: React.FormEvent, forceConsent?: boolean) => {
    e?.preventDefault();
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi anti-bot Cloudflare Turnstile.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser = await loginWithPassword(
        identifier,
        password,
        turnstileToken,
        forceConsent ?? loginPrivacyConsent
      );
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      if (loggedUser.role === 'partner_owner' || loggedUser.role === 'partner_staff') {
        navigate('/business');
      } else if (loggedUser.role === 'marketing') {
        navigate('/marketing');
      } else if (loggedUser.role === 'management') {
        navigate('/management');
      } else if (loggedUser.role === 'admin' || loggedUser.role === 'superadmin') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      if (err instanceof ApiError && err.requiresConsent) {
        setConsentModalTarget('login');
        showToast(err.message, 'warning');
        return;
      }
      if (err instanceof ApiError && err.requiresEmailVerification) {
        setVerificationPendingEmail(err.email || identifier.trim());
        showToast(err.message, 'warning');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetIdentifier.trim()) {
      showToast('Masukkan email akun Anda.', 'warning');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi anti-bot Cloudflare Turnstile.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/password/forgot', {
        method: 'POST',
        body: JSON.stringify({
          identifier: resetIdentifier.trim(),
          ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        }),
      });
      setResetSent(true);
      setResetCode('');
      setTurnstileResetKey((k) => k + 1);
      showToast(res.message, 'success');
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Gagal mengirim permintaan reset.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetCode.length < 6) {
      showToast('Masukkan 6 digit kode verifikasi.', 'warning');
      return;
    }
    if (resetNewPassword.length < 8) {
      showToast('Kata sandi baru minimal 8 karakter.', 'warning');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      showToast('Konfirmasi kata sandi tidak cocok.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/password/reset', {
        method: 'POST',
        body: JSON.stringify({
          identifier: resetIdentifier.trim(),
          code: resetCode,
          password: resetNewPassword,
          password_confirmation: resetConfirmPassword,
        }),
      });
      showToast(res.message, 'success');
      setIdentifier(resetIdentifier.trim());
      setPassword('');
      setResetSent(false);
      setResetCode('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setLoginMethod('password');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset kata sandi gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regPrivacyConsent) {
      setConsentModalTarget('register');
      showToast('Baca hingga bawah & setujui Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.', 'warning');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi anti-bot Cloudflare Turnstile.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const regResult = await registerAccount({
        name: regName,
        email: regEmail.trim(),
        phone: null,
        password: regPassword,
        city: regCity,
        account_type: regAccountType,
        business_name: regAccountType === 'partner' ? regBusinessName : null,
        business_type: regBusinessType,
        category_focus: regCategoryFocus,
        branch_address: regAddress,
        privacy_consent: regPrivacyConsent,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
      });
      if (regResult.requiresEmailVerification) {
        const sentEmail = regResult.email || regEmail.trim();
        setVerificationPendingEmail(sentEmail);
        setIdentifier(sentEmail);
        setPassword('');
        setAuthTab('login');
        setLoginMethod('password');
        showToast(
          regResult.message || `Link verifikasi telah dikirim ke ${sentEmail}. Cek email Anda sebelum masuk.`,
          'success',
        );
        return;
      }
      showToast('Pendaftaran berhasil!', 'success');
      navigate(regResult.user.role === 'partner_owner' ? '/business' : '/');
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Pendaftaran gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    const emailTarget = (verificationPendingEmail || identifier).trim();
    if (!emailTarget || resendingVerify) return;
    setResendingVerify(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/email/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: emailTarget }),
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulang link verifikasi.', 'error');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleSocialLogin = async (
    provider: 'google' | 'facebook' | 'microsoft' | 'github',
    forcedConsent?: boolean,
    overrideAuth?: { idToken: string; consentChallenge?: string; oauthAccessToken?: string | null }
  ) => {
    const label =
      provider === 'facebook'
        ? 'Facebook'
        : provider === 'microsoft'
        ? 'Microsoft'
        : provider === 'github'
        ? 'GitHub'
        : 'Google';
    if (!overrideAuth && turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi anti-bot Cloudflare Turnstile terlebih dahulu.', 'warning');
      return;
    }
    setSubmitting(true);
    let activeIdToken = overrideAuth?.idToken;
    let activeOAuthAccessToken = overrideAuth?.oauthAccessToken ?? null;
    try {
      if (!activeIdToken) {
        const socialRes =
          provider === 'facebook'
            ? await signInWithFacebookAndGetFirebaseToken()
            : provider === 'microsoft'
            ? await signInWithMicrosoftAndGetFirebaseToken()
            : provider === 'github'
            ? await signInWithGithubAndGetFirebaseToken()
            : await signInWithGoogleAndGetFirebaseToken();
        activeIdToken = socialRes.idToken;
        activeOAuthAccessToken = socialRes.oauthAccessToken;
      }

      const loggedUser =
        provider === 'facebook'
          ? await loginWithFacebook(
              activeIdToken,
              overrideAuth ? null : turnstileToken,
              forcedConsent,
              overrideAuth?.consentChallenge,
              activeOAuthAccessToken
            )
          : provider === 'microsoft'
          ? await loginWithMicrosoft(
              activeIdToken,
              overrideAuth ? null : turnstileToken,
              forcedConsent,
              overrideAuth?.consentChallenge,
              activeOAuthAccessToken
            )
          : provider === 'github'
          ? await loginWithGithub(
              activeIdToken,
              overrideAuth ? null : turnstileToken,
              forcedConsent,
              overrideAuth?.consentChallenge,
              activeOAuthAccessToken
            )
          : await loginWithGoogle(
              activeIdToken,
              overrideAuth ? null : turnstileToken,
              forcedConsent,
              overrideAuth?.consentChallenge
            );
      if (provider === 'facebook') {
        setPendingFacebookAuth(null);
      } else if (provider === 'microsoft') {
        setPendingMicrosoftAuth(null);
      } else if (provider === 'github') {
        setPendingGithubAuth(null);
      } else {
        setPendingGoogleAuth(null);
      }
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      navigate(
        loggedUser.role === 'admin' || loggedUser.role === 'superadmin'
          ? '/admin'
          : loggedUser.role === 'partner_owner' || loggedUser.role === 'partner_staff'
          ? '/business'
          : loggedUser.role === 'marketing'
          ? '/marketing'
          : loggedUser.role === 'management'
          ? '/management'
          : '/'
      );
    } catch (err) {
      if (err instanceof ApiError && err.requiresConsent && activeIdToken) {
        if (provider === 'facebook') {
          setPendingFacebookAuth({
            idToken: activeIdToken,
            consentChallenge: err.consentChallenge,
            oauthAccessToken: activeOAuthAccessToken,
          });
          setConsentModalTarget('facebook');
        } else if (provider === 'microsoft') {
          setPendingMicrosoftAuth({
            idToken: activeIdToken,
            consentChallenge: err.consentChallenge,
            oauthAccessToken: activeOAuthAccessToken,
          });
          setConsentModalTarget('microsoft');
        } else if (provider === 'github') {
          setPendingGithubAuth({
            idToken: activeIdToken,
            consentChallenge: err.consentChallenge,
            oauthAccessToken: activeOAuthAccessToken,
          });
          setConsentModalTarget('github');
        } else {
          setPendingGoogleAuth({ idToken: activeIdToken, consentChallenge: err.consentChallenge });
          setConsentModalTarget('google');
        }
        showToast(err.message, 'warning');
        return;
      }
      setTurnstileResetKey((k) => k + 1);
      const mapped = mapFirebaseAuthError(err, label);
      showToast(mapped.message, mapped.type);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMobileFacebookHandoff = async () => {
    if (!mobileSocialState) return;
    setSubmitting(true);
    try {
      const fbRes = await signInWithFacebookAndGetFirebaseToken();
      const handoff = await apiRequest<{ handoff_code: string }>('/auth/firebase-mobile-handoff', {
        method: 'POST',
        body: JSON.stringify({
          id_token: fbRes.idToken,
          mobile_state: mobileSocialState,
          ...(fbRes.oauthAccessToken ? { oauth_access_token: fbRes.oauthAccessToken } : {}),
        }),
      });
      const deepLink = `gratoz://auth?provider=facebook&action=${mobileSocialAction}&code=${encodeURIComponent(handoff.handoff_code)}&state=${encodeURIComponent(mobileSocialState)}`;
      window.location.href = deepLink;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'Facebook');
      showToast(mapped.message, mapped.type);
    } finally {
      setSubmitting(false);
    }
  };

  const authCardContent = (
    <div className="space-y-4">
      {isMobileFacebookHandoff && (
        <div className="rounded-2xl bg-[#EEF4FF] border border-[#1877F2]/25 p-4 space-y-2.5 text-center">
          <p className="text-xs font-extrabold text-slate-900">
            {mobileSocialAction === 'link'
              ? 'Lanjutkan Tautkan Facebook untuk Aplikasi GRATOZ'
              : 'Lanjutkan Login Facebook untuk Aplikasi GRATOZ'}
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Ketuk tombol di bawah untuk verifikasi akun Facebook dan kembali otomatis ke aplikasi Android.
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleMobileFacebookHandoff()}
            className="w-full py-2.5 px-4 rounded-full bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <FacebookIcon />
            <span>{submitting ? 'Menghubungkan Facebook...' : 'Lanjutkan dengan Facebook'}</span>
          </button>
        </div>
      )}

      {/* Top Segmented Tabs matching reference image */}
      <div className="bg-[#EAF4EE] p-1 rounded-full grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => {
            setAuthTab('login');
            setLoginMethod('password');
          }}
          className={`gratoz-press py-2.5 px-3 rounded-full text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
            authTab === 'login'
              ? 'bg-[#044B2F] text-white shadow-sm'
              : 'text-[#044B2F] hover:bg-white/60'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>Masuk (Member)</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthTab('register')}
          className={`gratoz-press py-2.5 px-3 rounded-full text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
            authTab === 'register'
              ? 'bg-[#044B2F] text-white shadow-sm'
              : 'text-[#044B2F] hover:bg-white/60'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Daftar Baru</span>
        </button>
      </div>

      {/* LOGIN TAB */}
      {authTab === 'login' && loginMethod === 'password' && (
        <form key="login-pwd" onSubmit={handlePasswordLogin} className="gratoz-page-enter space-y-3.5">
          {verificationPendingEmail && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
              <p className="font-extrabold text-amber-950">Verifikasi Email Diperlukan</p>
              <p className="text-amber-900 leading-relaxed">
                Kami telah mengirimkan tautan aktivasi ke <strong>{verificationPendingEmail}</strong>. Klik tautan di kotak masuk atau folder spam Anda sebelum masuk.
              </p>
              <button
                type="button"
                disabled={resendingVerify}
                onClick={() => void handleResendVerificationEmail()}
                className="px-3.5 py-1.5 rounded-full bg-[#044B2F] hover:bg-[#033A24] text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
              >
                {resendingVerify ? 'Mengirim...' : 'Kirim Ulang Link Verifikasi'}
              </button>
            </div>
          )}
          <div>
            <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nama@email.com"
                className="w-full pl-11 pr-4 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-11 pr-11 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs px-1">
            <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-[#044B2F]"
              />
              <span>Ingat saya</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setResetIdentifier(identifier);
                setResetSent(false);
                setResetCode('');
                setLoginMethod('reset');
              }}
              className="font-bold text-[#044B2F] underline underline-offset-2 hover:text-[#0B7A4B] cursor-pointer"
            >
              Lupa kata sandi?
            </button>
          </div>

          <TurnstileWidget
            onToken={setTurnstileToken}
            resetKey={turnstileResetKey}
          />

          <button
            type="submit"
            disabled={submitting}
            className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-60 text-slate-950 font-extrabold text-[15px] shadow-sm cursor-pointer transition"
          >
            {submitting ? 'Memverifikasi...' : 'Masuk'}
          </button>

          <p className="text-[10.5px] text-slate-500 text-center leading-relaxed px-2">
            Dengan masuk, Anda menyetujui{' '}
            <Link to="/terms" className="font-bold text-[#0B7A4B] hover:underline">
              Syarat &amp; Ketentuan
            </Link>{' '}
            dan{' '}
            <Link to="/privacy" className="font-bold text-[#0B7A4B] hover:underline">
              Kebijakan Privasi (UU PDP)
            </Link>
            .
          </p>

          {/* Divider */}
          <div className="flex items-center gap-3 py-0.5">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
              atau masuk dengan
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Social buttons */}
          <div className={`grid ${microsoftEnabled ? 'grid-cols-2 gap-2' : 'grid-cols-3 gap-2'}`}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSocialLogin('google')}
              className="gratoz-press py-2.5 px-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSocialLogin('facebook')}
              className="gratoz-press py-2.5 px-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
            >
              <FacebookIcon />
              <span>Facebook</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSocialLogin('github')}
              className="gratoz-press py-2.5 px-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
            >
              <GithubIcon />
              <span>GitHub</span>
            </button>
            {microsoftEnabled && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSocialLogin('microsoft')}
                className="gratoz-press py-2.5 px-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
              >
                <MicrosoftIcon />
                <span>Microsoft</span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* ANTI-ENUMERATION RESET PASSWORD (No Terms/Privacy wall) */}
      {authTab === 'login' && loginMethod === 'reset' && (
        <div key="login-reset" className="gratoz-page-enter space-y-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-start gap-2 text-[11px] text-[#065F3B] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0B7A4B]" />
            <span>
              Masukkan email akun Anda. Untuk keamanan, kami menampilkan konfirmasi yang sama tanpa membocorkan status pendaftaran akun.
            </span>
          </div>

          {!resetSent ? (
            <form onSubmit={handleForgotPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
                  Email Akun
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="Contoh: nama@email.com"
                    className="w-full pl-11 pr-4 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
              </div>
              <TurnstileWidget
                onToken={setTurnstileToken}
                resetKey={turnstileResetKey}
              />
              <button
                type="submit"
                disabled={submitting}
                className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-sm cursor-pointer transition"
              >
                {submitting ? 'Memproses...' : 'Kirim Kode Reset Kata Sandi'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
                Jika <strong className="text-slate-900">{resetIdentifier}</strong> terdaftar di GRATOZ, kode verifikasi 6 digit telah dikirimkan. Masukkan kode tersebut dan kata sandi baru Anda.
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Kode Verifikasi (6 Digit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6 digit kode verifikasi"
                  className="w-full px-4 py-2.5 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-mono tracking-widest focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Kata Sandi Baru (Min. 8 Karakter)
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Buat kata sandi baru"
                  className="w-full px-4 py-2.5 rounded-full border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Ulangi Kata Sandi Baru
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full px-4 py-2.5 rounded-full border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetSent(false)}
                  className="px-4 py-3 rounded-full border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Ubah
                </button>
                <button
                  type="submit"
                  disabled={submitting || resetCode.length < 6}
                  className="gratoz-press flex-1 py-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-50 text-slate-950 font-extrabold text-sm cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                </button>
              </div>
            </form>
          )}

          <button
            type="button"
            onClick={() => setLoginMethod('password')}
            className="w-full py-1.5 text-[11px] font-bold text-slate-600 hover:text-[#044B2F] cursor-pointer"
          >
            ← Kembali ke Masuk dengan Kata Sandi
          </button>
        </div>
      )}

      {/* REGISTER TAB */}
      {authTab === 'register' && (
        <form key="register-form" onSubmit={handleRegister} className="gratoz-page-enter space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegAccountType('member')}
              className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                regAccountType === 'member'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#044B2F]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <p className="text-xs font-extrabold">Akun Member</p>
              <p className="text-[10px] opacity-80">Klaim FOOD &amp; FUN gratis</p>
            </button>
            <button
              type="button"
              onClick={() => setRegAccountType('partner')}
              className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                regAccountType === 'partner'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#044B2F]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <p className="text-xs font-extrabold flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                Mitra Usaha
              </p>
              <p className="text-[10px] opacity-80">Kelola promo &amp; gerai</p>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Nama lengkap"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <input
              type="text"
              value={regCity}
              onChange={(e) => setRegCity(e.target.value)}
              placeholder="Kota"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>

          <div>
            <input
              type="email"
              required
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Email aktif (link verifikasi akan dikirim ke sini)"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>

          {regAccountType === 'partner' && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-[10.5px] font-extrabold text-slate-700 uppercase tracking-wide">
                Informasi Usaha / Gerai
              </p>
              <input
                type="text"
                required
                value={regBusinessName}
                onChange={(e) => setRegBusinessName(e.target.value)}
                placeholder="Nama Usaha (mis. Kopi Senja)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  value={regCategoryFocus}
                  onChange={(val) => setRegCategoryFocus(val as 'food' | 'fun' | 'both')}
                  ariaLabel="Kategori Usaha"
                  size="sm"
                  options={[
                    { value: 'food', label: 'FOOD' },
                    { value: 'fun', label: 'FUN' },
                    { value: 'both', label: 'FOOD & FUN' },
                  ]}
                />
                <input
                  type="text"
                  value={regBusinessType}
                  onChange={(e) => setRegBusinessType(e.target.value)}
                  placeholder="Restoran / Kafe"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <input
                type="text"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="Alamat cabang utama"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
          )}

          <div className="relative">
            <Lock className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Buat kata sandi (min. 8 karakter)"
              className="w-full pl-11 pr-11 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer p-1"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConsentModalTarget('register')}
            className={`w-full text-left flex items-start gap-2.5 p-3 rounded-2xl border text-[11px] leading-relaxed cursor-pointer transition ${
              regPrivacyConsent
                ? 'bg-emerald-50 border-emerald-300 text-[#044B2F]'
                : 'bg-amber-50/70 border-amber-200 text-slate-700 hover:bg-amber-50'
            }`}
          >
            <span
              className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                regPrivacyConsent
                  ? 'bg-[#0B7A4B] border-[#0B7A4B] text-white'
                  : 'bg-white border-slate-300'
              }`}
            >
              {regPrivacyConsent ? '✓' : ''}
            </span>
            <span>
              {regPrivacyConsent ? (
                <strong>Syarat &amp; Ketentuan serta Kebijakan Privasi (UU PDP) telah dibaca &amp; disetujui.</strong>
              ) : (
                <>
                  <strong className="text-[#044B2F] underline">Klik untuk baca &amp; setujui Syarat &amp; Ketentuan serta Kebijakan Privasi (UU PDP)</strong>{' '}
                  (wajib digulir hingga selesai).
                </>
              )}
            </span>
          </button>

          <TurnstileWidget
            onToken={setTurnstileToken}
            resetKey={turnstileResetKey}
          />

          <button
            type="submit"
            disabled={submitting}
            className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-60 text-slate-950 font-extrabold text-[15px] shadow-sm cursor-pointer transition"
          >
            {submitting ? 'Mendaftarkan...' : 'Daftar Sekarang'}
          </button>
        </form>
      )}

      <LegalConsentModal
        open={consentModalTarget !== null}
        onClose={() => setConsentModalTarget(null)}
        onAgreed={() => {
          const target = consentModalTarget;
          setConsentModalTarget(null);
          if (target === 'register') {
            setRegPrivacyConsent(true);
            showToast('Persetujuan S&K dan Kebijakan Privasi (UU PDP) tercatat.', 'success');
          } else if (target === 'login') {
            setLoginPrivacyConsent(true);
            if (!turnstileConfig.enabled || turnstileToken) {
              void handlePasswordLogin(undefined, true);
            } else {
              showToast('Persetujuan tercatat. Klik Masuk untuk melanjutkan.', 'success');
            }
          } else if (target === 'google' && pendingGoogleAuth) {
            void handleSocialLogin('google', true, pendingGoogleAuth);
          } else if (target === 'facebook' && pendingFacebookAuth) {
            void handleSocialLogin('facebook', true, pendingFacebookAuth);
          } else if (target === 'microsoft' && pendingMicrosoftAuth) {
            void handleSocialLogin('microsoft', true, pendingMicrosoftAuth);
          } else if (target === 'github' && pendingGithubAuth) {
            void handleSocialLogin('github', true, pendingGithubAuth);
          }
        }}
      />

      {/* Bottom Promo Strip matching reference image */}
      <div className="rounded-2xl bg-[#EEF7F2] border border-emerald-100/90 px-3.5 py-2.5 flex items-center gap-3">
        <img
          src="/images/member-greeting-dish.png"
          alt="Hidangan gratis GRATOZ"
          className="w-12 h-12 rounded-full object-contain shrink-0 drop-shadow-xs"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[12px] font-extrabold text-slate-900 truncate">
            {authTab === 'login' ? 'Belum punya akun GRATOZ?' : 'Sudah punya akun GRATOZ?'}
          </p>
          <p className="text-[10.5px] text-slate-600 mt-0.5 truncate">
            {authTab === 'login'
              ? 'Daftar sekarang, gratis dan mudah!'
              : 'Masuk untuk lihat voucher aktifmu.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAuthTab(authTab === 'login' ? 'register' : 'login');
            setLoginMethod('password');
          }}
          className="gratoz-press px-3.5 py-2 rounded-full bg-white border border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-0.5 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span>{authTab === 'login' ? 'Daftar Sekarang' : 'Masuk'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  // MOBILE VIEW — Exact match to Reference Image using generated HD hero photo
  if (isMobileView) {
    return (
      <div className="relative flex-1 min-h-full w-full flex flex-col bg-[#044B2F] overflow-x-clip">
        {/* Bright Full-Bleed Hero Top Section */}
        <div className="relative bg-[#FBF9F2] pt-2.5 pb-12 px-4 min-h-[272px] overflow-hidden shrink-0 flex flex-col justify-between">
          <img
            src="/images/auth-hero-hd.jpg"
            alt="Pengguna GRATOZ menikmati penawaran gratis"
            className="absolute inset-0 w-full h-full object-cover object-[72%_16%] pointer-events-none select-none"
          />
          {/* Subtle left readability fade keeping woman & yellow awning crisp on right */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, #FBF9F2 0%, rgba(251,249,242,0.95) 36%, rgba(251,249,242,0.58) 50%, rgba(251,249,242,0) 64%)',
            }}
          />

          {/* Compact floating Back button */}
          <div className="relative z-10 flex items-center justify-between mb-1">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-xs border border-slate-200/90 text-[#044B2F] text-[10.5px] font-bold shadow-2xs cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Beranda</span>
            </button>
          </div>

          {/* Left Copy & Bullet Highlights sitting cleanly in negative space */}
          <div className="relative z-10 max-w-[200px] space-y-2">
            <GratozSmileWordmark compact />

            <h1 className="font-extrabold text-[19px] leading-[1.12] tracking-tight text-[#044B2F]">
              Temukan
              <br />
              Berbagai
              <br />
              Penawaran
              <br />
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#044B2F] -rotate-2 shadow-2xs">
                Gratis
              </span>
            </h1>

            <ul className="space-y-1.5 pt-0.5 text-[10.5px] font-extrabold text-slate-900">
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Utensils className="w-2.5 h-2.5" />
                </span>
                <span>Makan &amp; Minum Gratis</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Percent className="w-2.5 h-2.5" />
                </span>
                <span>Promo Menarik Mitra</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Bell className="w-2.5 h-2.5" />
                </span>
                <span>Info Program Terbaru</span>
              </li>
            </ul>
          </div>

          {/* Curved Yellow-and-Forest-Green bottom wave matching reference image */}
          <svg
            viewBox="0 0 412 52"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-[50px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 16C110 42 290 42 412 6V52H0V16Z" fill="#FFD23F" />
            <path d="M0 24C115 48 290 48 412 14V52H0V24Z" fill="#044B2F" />
          </svg>
        </div>

        {/* Elevated White Rounded Auth Card */}
        <div className="relative z-10 flex-1 bg-[#044B2F] px-2 pb-5 -mt-1 flex flex-col">
          <div className="gratoz-pop bg-white rounded-[28px] p-4 shadow-2xl border border-emerald-900/10">
            {authCardContent}
          </div>
        </div>
      </div>
    );
  }

  // DESKTOP WEB VIEW — Full-bleed bright hero matching desktop reference image
  return (
    <div className="relative flex-1 min-h-[calc(100vh-72px)] w-full overflow-hidden bg-[#FBF9F2] flex items-center">
      {/* Sunny Cafe Woman Hero Photo framed between left copy and right card */}
      <img
        src="/images/auth-hero-hd.jpg"
        alt="Pengguna GRATOZ menikmati penawaran gratis"
        className="absolute left-0 top-0 h-full w-[70%] xl:w-[66%] object-cover object-[76%_14%] pointer-events-none select-none"
      />

      {/* Smooth left readability fade so wordmark, headline & bullets stay razor sharp */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[44%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, #FFFFFF 0%, #FBF9F2 42%, rgba(251,249,242,0.88) 64%, rgba(251,249,242,0) 100%)',
        }}
      />

      {/* Right soft cream tint behind floating auth card */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-[48%] pointer-events-none"
        style={{
          background:
            'linear-gradient(270deg, #EAF6EF 0%, rgba(234,246,239,0.92) 55%, rgba(234,246,239,0) 100%)',
        }}
      />

      {/* Curved Golden-Yellow & Forest-Green Bottom Wave spanning entire screen */}
      <svg
        viewBox="0 0 1440 160"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[116px] lg:h-[132px] pointer-events-none z-10"
        aria-hidden="true"
      >
        <path
          d="M0 16C180 96 420 132 700 112C980 92 1210 118 1440 42V160H0V16Z"
          fill="#FFD23F"
        />
        <path
          d="M0 44C190 118 440 146 720 124C1000 102 1220 130 1440 60V160H0V44Z"
          fill="#044B2F"
        />
      </svg>

      {/* Main Content Grid */}
      <div className="relative z-20 max-w-7xl mx-auto w-full px-8 lg:px-12 py-10 pb-20 flex items-center justify-between gap-8">
        {/* Left Copy & Highlights */}
        <div className="w-[340px] lg:w-[370px] shrink-0 space-y-5 relative">
          {/* Playful golden burst marks floating toward woman */}
          <svg
            width="46"
            height="46"
            viewBox="0 0 46 46"
            fill="none"
            className="hidden xl:block absolute top-32 -right-8 text-[#FFD23F] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M12 10L20 20" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M28 6L27 18" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M6 26L17 27" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
          </svg>

          <GratozSmileWordmark />

          <h1 className="font-extrabold text-[40px] xl:text-[44px] leading-[1.06] tracking-tight text-[#044B2F]">
            Temukan
            <br />
            Berbagai
            <br />
            Penawaran
            <br />
            <span className="inline-block mt-1.5 px-4 py-1 rounded-2xl bg-[#FFD23F] text-[#044B2F] -rotate-2 shadow-xs">
              Gratis
            </span>
          </h1>

          <ul className="space-y-2.5 pt-1 text-[13.5px] font-extrabold text-slate-900">
            <li className="inline-flex items-center gap-2.5 pr-5 py-1 pl-1 rounded-full bg-white/95 backdrop-blur-xs shadow-2xs border border-slate-200/70">
              <span className="w-8 h-8 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                <Utensils className="w-4 h-4" />
              </span>
              <span>Makan &amp; Minum Gratis</span>
            </li>
            <li className="inline-flex items-center gap-2.5 pr-5 py-1 pl-1 rounded-full bg-white/95 backdrop-blur-xs shadow-2xs border border-slate-200/70">
              <span className="w-8 h-8 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                <Percent className="w-4 h-4" />
              </span>
              <span>Promo Menarik Mitra</span>
            </li>
            <li className="inline-flex items-center gap-2.5 pr-5 py-1 pl-1 rounded-full bg-white/95 backdrop-blur-xs shadow-2xs border border-slate-200/70">
              <span className="w-8 h-8 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <span>Info Program Terbaru</span>
            </li>
          </ul>
        </div>

        {/* Right Floating White Rounded Auth Card */}
        <div className="gratoz-pop w-full max-w-[490px] xl:max-w-[520px] shrink-0 bg-white rounded-[30px] p-7 xl:p-8 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] border border-emerald-900/10">
          {authCardContent}
        </div>
      </div>
    </div>
  );
}
