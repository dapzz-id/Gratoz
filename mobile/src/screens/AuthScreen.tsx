import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  ArrowLeft,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Percent,
  Phone,
  RotateCw,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  UserPlus,
  Utensils,
} from 'lucide-react-native';
import { ApiError, API_BASE, apiRequest } from '../api/client';
import {
  FacebookIconSvg,
  GoogleIconSvg,
  GratozSmileWordmark,
  OtpPhoneIllustration,
} from '../components/CategoryIcon';
import {
  TurnstileWidget,
  useMobileTurnstileConfig,
} from '../components/TurnstileWidget';
import { LegalConsentModal } from '../components/LegalConsentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  GoogleSignInCancelledError,
  signInWithGoogleAndGetFirebaseToken,
} from '../lib/firebase';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'Auth'>;

export function AuthScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading, loginWithPassword, loginWithGoogle, loginWithFacebook, requestOtp, verifyOtp, registerAccount } = useAuth();
  const { showToast } = useToast();
  const didRedirectRef = useRef(false);

  const [authTab, setAuthTab] = useState<'login' | 'register'>(
    route.params?.initialMode === 'register' ? 'register' : 'login'
  );
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp' | 'reset'>('password');

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // OTP state
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const otpInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Anti-enumeration Reset Password state (no Terms/Privacy wall)
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  // Register state
  const [regAccountType, setRegAccountType] = useState<'member' | 'partner'>('member');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCity, setRegCity] = useState('Bekasi');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regBusinessType, setRegBusinessType] = useState('Restoran');
  const [regCategoryFocus, setRegCategoryFocus] = useState<'food' | 'fun' | 'both'>('food');
  const [regAddress, setRegAddress] = useState('');
  const [regPrivacyConsent, setRegPrivacyConsent] = useState(false);
  const [otpPrivacyConsent, setOtpPrivacyConsent] = useState(false);
  const [loginPrivacyConsent, setLoginPrivacyConsent] = useState(false);
  const [consentModalTarget, setConsentModalTarget] = useState<'register' | 'otp' | 'login' | 'otp-verify' | 'google' | 'facebook' | null>(null);
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState<{ idToken: string; consentChallenge?: string } | null>(null);
  const [pendingFacebookConsent, setPendingFacebookConsent] = useState<{ consentChallenge: string } | null>(null);
  const facebookStateRef = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileConfig = useMobileTurnstileConfig();

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!otpSent || otpCountdown <= 0) return;
    const t = setInterval(() => {
      setOtpCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [otpSent, otpCountdown]);

  const formatOtpTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const navigateAfterLogin = (role: string) => {
    didRedirectRef.current = true;
    if (role === 'partner_owner' || role === 'partner_staff') {
      navigation.replace('BusinessPortal');
    } else if (role === 'marketing') {
      navigation.replace('MarketingPortal');
    } else if (role === 'management') {
      navigation.replace('ManagementPortal');
    } else if (role === 'admin') {
      navigation.replace('AdminPortal');
    } else {
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    }
  };

  useEffect(() => {
    if (!authLoading && user && !didRedirectRef.current) {
      navigateAfterLogin(user.role);
    }
  }, [authLoading, user]);

  if (user) {
    return <View style={[styles.root, { backgroundColor: COLORS.forest }]} />;
  }

  const handlePasswordLogin = async (forceConsent?: boolean) => {
    if (!identifier.trim() || !password) {
      showToast('Isi nomor HP/email dan kata sandi.', 'error');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser = await loginWithPassword(
        identifier.trim(),
        password,
        turnstileToken,
        forceConsent ?? loginPrivacyConsent
      );
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      navigateAfterLogin(loggedUser.role);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      if (err instanceof ApiError && err.requiresConsent) {
        setConsentModalTarget('login');
        showToast(err.message, 'error');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!otpIdentifier.trim()) {
      showToast('Masukkan nomor HP atau email.', 'error');
      return;
    }
    if (!otpPrivacyConsent) {
      setConsentModalTarget('otp');
      showToast('Baca hingga bawah & setujui Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.', 'error');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestOtp(otpIdentifier.trim(), otpName.trim() || undefined, undefined, turnstileToken);
      setOtpSent(true);
      setOtpCode('');
      setDemoOtp(res.demo_otp || null);
      setOtpCountdown(res.expires_in_seconds ?? 300);
      showToast(res.message, 'success');
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Gagal mengirim OTP', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpIdentifier.trim()) return;
    setSubmitting(true);
    try {
      const res = await requestOtp(otpIdentifier.trim(), otpName.trim() || undefined, undefined, turnstileToken);
      setOtpCode('');
      setDemoOtp(res.demo_otp || null);
      setOtpCountdown(res.expires_in_seconds ?? 300);
      showToast('Kode OTP baru telah dikirim.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulang OTP', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (forceConsent?: boolean) => {
    if (otpCode.length < 6) {
      showToast('Masukkan 6 digit kode OTP.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const logged = await verifyOtp(
        otpIdentifier.trim(),
        otpCode,
        otpName.trim() || undefined,
        undefined,
        forceConsent ?? otpPrivacyConsent
      );
      showToast('Selamat datang di GRATOZ!', 'success');
      navigateAfterLogin(logged.role);
    } catch (err) {
      if (err instanceof ApiError && err.requiresConsent) {
        setConsentModalTarget('otp-verify');
        showToast(err.message, 'error');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Verifikasi OTP gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetIdentifier.trim()) {
      showToast('Masukkan email atau nomor HP Anda.', 'error');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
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

  const handleResetPasswordSubmit = async () => {
    if (resetCode.length < 6) {
      showToast('Masukkan 6 digit kode verifikasi.', 'error');
      return;
    }
    if (resetNewPassword.length < 8) {
      showToast('Kata sandi baru minimal 8 karakter.', 'error');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      showToast('Konfirmasi kata sandi tidak cocok.', 'error');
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

  const handleRegister = async () => {
    if (!regName.trim() || (!regEmail.trim() && !regPhone.trim()) || regPassword.length < 8) {
      showToast('Lengkapi nama, kontak, dan kata sandi min. 8 karakter.', 'error');
      return;
    }
    if (!regPrivacyConsent) {
      setConsentModalTarget('register');
      showToast('Baca hingga bawah & setujui Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.', 'error');
      return;
    }
    if (turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
      return;
    }
    if (regAccountType === 'partner' && !regBusinessName.trim()) {
      showToast('Masukkan nama usaha mitra.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await registerAccount({
        name: regName.trim(),
        email: regEmail.trim() || null,
        phone: regPhone.trim() || null,
        password: regPassword,
        city: regCity.trim() || 'Bekasi',
        account_type: regAccountType,
        business_name: regAccountType === 'partner' ? regBusinessName.trim() : null,
        business_type: regBusinessType,
        category_focus: regCategoryFocus,
        branch_address: regAddress,
        privacy_consent: regPrivacyConsent,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
      });
      showToast('Pendaftaran berhasil!', 'success');
      navigateAfterLogin(created.role);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Pendaftaran gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async (
    forceConsent?: boolean,
    overrideAuth?: { idToken: string; consentChallenge?: string }
  ) => {
    if (!overrideAuth && turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
      return;
    }
    setSubmitting(true);
    let activeIdToken = overrideAuth?.idToken;
    try {
      if (!activeIdToken) {
        const googleRes = await signInWithGoogleAndGetFirebaseToken();
        activeIdToken = googleRes.idToken;
      }

      const loggedUser = await loginWithGoogle(
        activeIdToken,
        overrideAuth ? null : turnstileToken,
        forceConsent,
        overrideAuth?.consentChallenge
      );
      setPendingGoogleAuth(null);
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      navigateAfterLogin(loggedUser.role);
    } catch (err) {
      if (err instanceof GoogleSignInCancelledError) {
        showToast(err.message, 'info');
        return;
      }
      if (err instanceof ApiError && err.requiresConsent && activeIdToken) {
        setPendingGoogleAuth({
          idToken: activeIdToken,
          consentChallenge: err.consentChallenge,
        });
        setConsentModalTarget('google');
        showToast(err.message, 'error');
        return;
      }
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Gagal masuk dengan Google.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const completeFacebookHandoff = useCallback(
    async (opts: { handoffCode?: string; handoffState?: string; forceConsent?: boolean; consentChallenge?: string }) => {
      setSubmitting(true);
      try {
        const loggedUser = await loginWithFacebook({
          handoffCode: opts.handoffCode,
          handoffState: opts.handoffState,
          privacyConsent: opts.forceConsent,
          consentChallenge: opts.consentChallenge,
        });
        facebookStateRef.current = null;
        setPendingFacebookConsent(null);
        showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
        navigateAfterLogin(loggedUser.role);
      } catch (err) {
        if (err instanceof ApiError && err.requiresConsent && err.consentChallenge) {
          setPendingFacebookConsent({ consentChallenge: err.consentChallenge });
          setConsentModalTarget('facebook');
          showToast(err.message, 'error');
          return;
        }
        showToast(err instanceof Error ? err.message : 'Gagal masuk dengan Facebook.', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithFacebook, showToast]
  );

  useEffect(() => {
    const handleDeepLinkUrl = (url: string | null) => {
      if (!url || !url.startsWith('gratoz://auth')) return;
      const queryPart = url.split('?')[1] || '';
      const params = new URLSearchParams(queryPart);
      const provider = params.get('provider');
      const action = params.get('action') || 'login';
      const code = params.get('code');
      const state = params.get('state');
      if (
        provider === 'facebook' &&
        action !== 'link' &&
        code &&
        state &&
        facebookStateRef.current &&
        state === facebookStateRef.current
      ) {
        void completeFacebookHandoff({ handoffCode: code, handoffState: state });
      }
    };

    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLinkUrl(url));
    void Linking.getInitialURL().then((url) => handleDeepLinkUrl(url ?? null));
    return () => sub.remove();
  }, [completeFacebookHandoff]);

  const handleFacebookLogin = async () => {
    const state =
      Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 14);
    facebookStateRef.current = state;
    const isDevApi = API_BASE.includes('api-dev.gratoz.com');
    const siteOrigin = isDevApi ? 'https://dev.gratoz.com' : 'https://gratoz.com';
    const targetUrl = `${siteOrigin}/login?mobile_social=facebook&mobile_state=${encodeURIComponent(state)}`;
    try {
      await Linking.openURL(targetUrl);
    } catch {
      facebookStateRef.current = null;
      showToast('Tidak dapat membuka browser untuk autentikasi Facebook.', 'error');
    }
  };

  // =========================================================================
  // 1. DEDICATED FULL-SCREEN 6-BOX OTP VERIFICATION UI (Exact match to AuthPage.tsx)
  // =========================================================================
  if (authTab === 'login' && loginMethod === 'otp' && otpSent) {
    const isEmailOtp = otpIdentifier.includes('@');

    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, { backgroundColor: '#FAFCFB' }]}
      >
        <Svg
          viewBox="0 0 412 180"
          preserveAspectRatio="none"
          style={styles.otpTopWave}
        >
          <Path d="M0 0H412V112C330 78 260 156 175 110C95 68 42 108 0 92V0Z" fill="#EAF7F0" />
          <Path d="M0 32C65 18 115 68 180 58C265 45 335 12 412 44V0H0V32Z" fill="#0E9F6E" fillOpacity={0.22} />
          <Path d="M0 14C78 2 140 42 225 22C295 6 355 0 412 16V0H0V14Z" fill="#0B7A4B" />
        </Svg>

        <ScrollView
          contentContainerStyle={[
            styles.otpScroll,
            { paddingTop: Math.max(insets.top + 8, 16) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.otpHeader}>
            <TouchableOpacity
              onPress={() => setOtpSent(false)}
              style={styles.otpBackBtn}
            >
              <ArrowLeft size={20} color={COLORS.forest} strokeWidth={2.2} />
            </TouchableOpacity>
            <GratozSmileWordmark size="md" hideTagline />
            <View style={{ width: 36 }} />
          </View>

          <View style={styles.otpHeroRow}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={styles.otpHeroHeading}>
                {'Verifikasi\n'}
                {isEmailOtp ? 'Email Anda' : 'Nomor HP'}
              </Text>
              <Text style={styles.otpHeroSub}>
                Masukkan kode OTP yang telah dikirim ke {isEmailOtp ? 'email' : 'nomor'} Anda
              </Text>
              <View style={styles.otpIdPill}>
                <Phone size={13} color={COLORS.forest} />
                <Text numberOfLines={1} style={styles.otpIdPillText}>
                  {otpIdentifier}
                </Text>
              </View>
            </View>

            <OtpPhoneIllustration width={144} height={122} />
          </View>

          <View style={styles.otpCard}>
            <Text style={styles.otpCardLabel}>Kode OTP</Text>

            {demoOtp && (
              <View style={styles.demoOtpPill}>
                <ShieldCheck size={14} color={COLORS.greenDark} />
                <Text style={styles.demoOtpText}>
                  OTP Demo: <Text style={{ fontWeight: '900' }}>{demoOtp}</Text>
                </Text>
              </View>
            )}

            {/* 6 Individual OTP Digit Boxes */}
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => otpInputRef.current?.focus()}
              style={styles.otpBoxesWrap}
            >
              <TextInput
                ref={otpInputRef}
                value={otpCode}
                onChangeText={(t) => setOtpCode(t.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                style={styles.hiddenOtpInput}
              />
              {Array.from({ length: 6 }, (_, i) => {
                const digit = otpCode[i] || '';
                const isActive =
                  otpCode.length === i || (i === 5 && otpCode.length === 6);
                return (
                  <View
                    key={i}
                    style={[
                      styles.otpCell,
                      digit
                        ? styles.otpCellFilled
                        : isActive
                        ? styles.otpCellActive
                        : styles.otpCellIdle,
                    ]}
                  >
                    <Text style={styles.otpCellText}>{digit}</Text>
                  </View>
                );
              })}
            </TouchableOpacity>

            <View style={styles.otpTimerRow}>
              <Clock size={15} color={COLORS.green} />
              <Text style={styles.otpTimerCaption}>Kode berlaku selama</Text>
              <Text style={styles.otpTimerBold}>{formatOtpTimer(otpCountdown)}</Text>
            </View>

            <TouchableOpacity
              onPress={() => handleVerifyOtp()}
              disabled={submitting || otpCode.length < 6}
              style={[
                styles.goldSubmitBtn,
                (submitting || otpCode.length < 6) && { opacity: 0.55 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.slate950} />
              ) : (
                <Text style={styles.goldSubmitText}>Verifikasi</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleResendOtp}
              disabled={submitting}
              style={styles.resendBtn}
            >
              <RotateCw size={15} color={COLORS.forest} />
              <Text style={styles.resendBtnText}>Kirim Ulang Kode OTP</Text>
            </TouchableOpacity>

            <View style={styles.otpSecurityStrip}>
              <ShieldCheck size={28} color={COLORS.forest} />
              <View style={{ flex: 1 }}>
                <Text style={styles.otpSecTitle}>Keamanan Akun</Text>
                <Text style={styles.otpSecSub}>
                  Kode OTP digunakan untuk memverifikasi {isEmailOtp ? 'email' : 'nomor HP'} Anda dan menjaga keamanan akun GRATOZ.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        <Svg
          viewBox="0 0 412 56"
          preserveAspectRatio="none"
          style={styles.otpBottomWave}
        >
          <Path d="M0 24C120 2 260 44 412 12V56H0V24Z" fill="#10B981" fillOpacity={0.24} />
          <Path d="M165 56C255 42 335 28 412 14V56H165Z" fill="#F5B700" />
          <Path d="M0 32C115 16 245 48 412 30V56H0V32Z" fill="#0B7A4B" />
        </Svg>
      </KeyboardAvoidingView>
    );
  }

  // =========================================================================
  // 2. MAIN MOBILE AUTH VIEW (Exact match to AuthPage.tsx lines 993-1083)
  // =========================================================================
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: COLORS.forest }]}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Bright Full-Bleed Hero Top Section */}
        <View
          style={[
            styles.heroSection,
            { paddingTop: Math.max(insets.top + 8, 14) },
          ]}
        >
          <Image
            source={LOCAL_IMAGES['auth-hero-hd.jpg']}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={[
              '#FBF9F2',
              'rgba(251,249,242,0.95)',
              'rgba(251,249,242,0.58)',
              'rgba(251,249,242,0)',
            ]}
            locations={[0, 0.36, 0.52, 0.68]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />

          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
            style={styles.backHomePill}
          >
            <ArrowLeft size={12} color={COLORS.forest} />
            <Text style={styles.backHomeText}>Beranda</Text>
          </TouchableOpacity>

          <View style={styles.heroLeftCopy}>
            <GratozSmileWordmark size="md" />

            <View>
              <Text style={styles.heroHeadline}>
                {'Temukan\nBerbagai\nPenawaran'}
              </Text>
              <View style={styles.heroGratisBadge}>
                <Text style={styles.heroGratisText}>Gratis</Text>
              </View>
            </View>

            <View style={{ gap: 5, paddingTop: 2 }}>
              <View style={styles.bulletRow}>
                <View style={styles.bulletCircle}>
                  <Utensils size={10} color="#FFFFFF" />
                </View>
                <Text style={styles.bulletText}>Makan & Minum Gratis</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={styles.bulletCircle}>
                  <Percent size={10} color="#FFFFFF" />
                </View>
                <Text style={styles.bulletText}>Promo Menarik Mitra</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={styles.bulletCircle}>
                  <Bell size={10} color="#FFFFFF" />
                </View>
                <Text style={styles.bulletText}>Info Program Terbaru</Text>
              </View>
            </View>
          </View>

          <Svg
            viewBox="0 0 412 52"
            preserveAspectRatio="none"
            style={styles.heroBottomWave}
          >
            <Path d="M0 16C110 42 290 42 412 6V52H0V16Z" fill="#FFD23F" />
            <Path d="M0 24C115 48 290 48 412 14V52H0V24Z" fill="#044B2F" />
          </Svg>
        </View>

        {/* Elevated White Rounded Auth Card Framed in Forest Green */}
        <View style={styles.forestFrame}>
          <View style={styles.whiteAuthCard}>
            {/* Segmented Pill Tabs */}
            <View style={styles.segBar}>
              <TouchableOpacity
                onPress={() => {
                  setAuthTab('login');
                  setLoginMethod('password');
                }}
                style={[styles.segTab, authTab === 'login' && styles.segTabActive]}
              >
                <UserIcon
                  size={15}
                  color={authTab === 'login' ? '#FFFFFF' : COLORS.slate700}
                />
                <Text
                  style={[
                    styles.segTabText,
                    authTab === 'login' && styles.segTabTextActive,
                  ]}
                >
                  Masuk (Member)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setAuthTab('register')}
                style={[styles.segTab, authTab === 'register' && styles.segTabActive]}
              >
                <UserPlus
                  size={15}
                  color={authTab === 'register' ? '#FFFFFF' : COLORS.slate700}
                />
                <Text
                  style={[
                    styles.segTabText,
                    authTab === 'register' && styles.segTabTextActive,
                  ]}
                >
                  Daftar Baru
                </Text>
              </TouchableOpacity>
            </View>

            {/* PASSWORD LOGIN */}
            {authTab === 'login' && loginMethod === 'password' && (
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={styles.fieldLabel}>Nomor HP / Email</Text>
                  <View style={styles.pillInputRow}>
                    <Phone size={16} color={COLORS.forest} />
                    <TextInput
                      value={identifier}
                      onChangeText={setIdentifier}
                      placeholder="Contoh: 0812 3456 7890"
                      placeholderTextColor={COLORS.slate400}
                      autoCapitalize="none"
                      style={styles.pillInput}
                    />
                  </View>
                </View>

                <View>
                  <Text style={styles.fieldLabel}>Kata Sandi</Text>
                  <View style={styles.pillInputRow}>
                    <Lock size={16} color={COLORS.forest} />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Masukkan kata sandi"
                      placeholderTextColor={COLORS.slate400}
                      secureTextEntry={!showPassword}
                      style={styles.pillInput}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={8}
                    >
                      {showPassword ? (
                        <EyeOff size={16} color={COLORS.slate500} />
                      ) : (
                        <Eye size={16} color={COLORS.slate500} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.rememberRow}>
                  <TouchableOpacity
                    onPress={() => setRememberMe((v) => !v)}
                    style={styles.checkboxRow}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        rememberMe && styles.checkboxChecked,
                      ]}
                    >
                      {rememberMe && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                    </View>
                    <Text style={styles.rememberText}>Ingat saya</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      setResetIdentifier(identifier);
                      setResetSent(false);
                      setResetCode('');
                      setLoginMethod('reset');
                    }}
                  >
                    <Text style={styles.forgotText}>Lupa kata sandi?</Text>
                  </TouchableOpacity>
                </View>

                <TurnstileWidget
                  onToken={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />

                <TouchableOpacity
                  onPress={() => handlePasswordLogin()}
                  disabled={submitting}
                  style={styles.goldSubmitBtn}
                >
                  {submitting ? (
                    <ActivityIndicator color={COLORS.slate950} />
                  ) : (
                    <Text style={styles.goldSubmitText}>Masuk</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>atau masuk dengan</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => void handleGoogleLogin()}
                    disabled={submitting}
                    style={styles.socialBtn}
                  >
                    <GoogleIconSvg size={17} />
                    <Text style={styles.socialBtnText}>Google</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleFacebookLogin()}
                    disabled={submitting}
                    style={styles.socialBtn}
                  >
                    <FacebookIconSvg size={17} />
                    <Text style={styles.socialBtnText}>Facebook</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    setOtpIdentifier(identifier);
                    setOtpSent(false);
                    setLoginMethod('otp');
                  }}
                  style={styles.otpSwitchLink}
                >
                  <Smartphone size={14} color={COLORS.green} />
                  <Text style={styles.otpSwitchText}>
                    Masuk cepat pakai OTP (tanpa kata sandi)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* OTP REQUEST FORM */}
            {authTab === 'login' && loginMethod === 'otp' && !otpSent && (
              <View style={{ gap: 12 }}>
                <View style={styles.otpInfoBanner}>
                  <ShieldCheck size={16} color={COLORS.green} />
                  <Text style={styles.otpInfoText}>
                    Masuk cepat cukup dengan verifikasi kode OTP tanpa perlu unggah KTP.
                  </Text>
                </View>

                <View>
                  <Text style={styles.fieldLabel}>Nomor HP atau Email</Text>
                  <View style={styles.pillInputRow}>
                    <Phone size={16} color={COLORS.forest} />
                    <TextInput
                      value={otpIdentifier}
                      onChangeText={setOtpIdentifier}
                      placeholder="Contoh: 0812 3456 7890"
                      placeholderTextColor={COLORS.slate400}
                      autoCapitalize="none"
                      style={styles.pillInput}
                    />
                  </View>
                </View>

                <View>
                  <Text style={styles.fieldLabel}>
                    Nama Tampilan (jika member baru)
                  </Text>
                  <View style={styles.pillInputRow}>
                    <TextInput
                      value={otpName}
                      onChangeText={setOtpName}
                      placeholder="Nama panggilan Anda"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.pillInput}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setConsentModalTarget('otp')}
                  style={[
                    styles.consentBox,
                    !otpPrivacyConsent && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      otpPrivacyConsent && styles.checkboxChecked,
                      { marginTop: 2 },
                    ]}
                  >
                    {otpPrivacyConsent && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={styles.consentText}>
                    {otpPrivacyConsent ? (
                      'Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) telah dibaca & disetujui.'
                    ) : (
                      <>
                        <Text style={styles.consentLink}>
                          Ketuk untuk baca &amp; setujui Syarat &amp; Ketentuan + Kebijakan Privasi (UU PDP)
                        </Text>{' '}
                        (wajib gulir hingga selesai).
                      </>
                    )}
                  </Text>
                </TouchableOpacity>

                <TurnstileWidget
                  onToken={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />

                <TouchableOpacity
                  onPress={handleRequestOtp}
                  disabled={submitting}
                  style={styles.goldSubmitBtn}
                >
                  {submitting ? (
                    <ActivityIndicator color={COLORS.slate950} />
                  ) : (
                    <Text style={styles.goldSubmitText}>Kirim Kode OTP</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setLoginMethod('password')}
                  style={{ alignItems: 'center', paddingVertical: 4 }}
                >
                  <Text style={styles.backToPwdText}>
                    ← Kembali ke Masuk dengan Kata Sandi
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* ANTI-ENUMERATION RESET PASSWORD (No Terms/Privacy wall) */}
            {authTab === 'login' && loginMethod === 'reset' && (
              <View style={{ gap: 12 }}>
                <View style={styles.otpInfoBanner}>
                  <ShieldCheck size={16} color={COLORS.green} />
                  <Text style={styles.otpInfoText}>
                    Masukkan email atau nomor HP Anda. Kami menampilkan konfirmasi yang sama tanpa membocorkan apakah akun terdaftar atau tidak.
                  </Text>
                </View>

                {!resetSent ? (
                  <>
                    <View>
                      <Text style={styles.fieldLabel}>Email atau Nomor HP Akun</Text>
                      <View style={styles.pillInputRow}>
                        <Phone size={16} color={COLORS.forest} />
                        <TextInput
                          value={resetIdentifier}
                          onChangeText={setResetIdentifier}
                          placeholder="Contoh: email@domain.com / 0812..."
                          placeholderTextColor={COLORS.slate400}
                          autoCapitalize="none"
                          style={styles.pillInput}
                        />
                      </View>
                    </View>
                    <TurnstileWidget
                      onToken={setTurnstileToken}
                      resetKey={turnstileResetKey}
                    />
                    <TouchableOpacity
                      onPress={handleForgotPassword}
                      disabled={submitting}
                      style={styles.goldSubmitBtn}
                    >
                      {submitting ? (
                        <ActivityIndicator color={COLORS.slate950} />
                      ) : (
                        <Text style={styles.goldSubmitText}>Kirim Kode Reset Kata Sandi</Text>
                      )}
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={styles.consentText}>
                      Jika <Text style={{ fontWeight: '800' }}>{resetIdentifier}</Text> terdaftar di GRATOZ, kode verifikasi 6 digit telah dikirimkan.
                    </Text>
                    <TextInput
                      value={resetCode}
                      onChangeText={(t) => setResetCode(t.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Kode verifikasi 6 digit"
                      placeholderTextColor={COLORS.slate400}
                      keyboardType="number-pad"
                      maxLength={6}
                      style={styles.regSmallInput}
                    />
                    <TextInput
                      value={resetNewPassword}
                      onChangeText={setResetNewPassword}
                      placeholder="Kata sandi baru (min. 8 karakter)"
                      placeholderTextColor={COLORS.slate400}
                      secureTextEntry
                      style={styles.regSmallInput}
                    />
                    <TextInput
                      value={resetConfirmPassword}
                      onChangeText={setResetConfirmPassword}
                      placeholder="Ulangi kata sandi baru"
                      placeholderTextColor={COLORS.slate400}
                      secureTextEntry
                      style={styles.regSmallInput}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => setResetSent(false)}
                        style={[styles.socialBtn, { flex: 0.45 }]}
                      >
                        <Text style={styles.socialBtnText}>Ubah</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleResetPasswordSubmit}
                        disabled={submitting || resetCode.length < 6}
                        style={[styles.goldSubmitBtn, { flex: 1 }]}
                      >
                        {submitting ? (
                          <ActivityIndicator color={COLORS.slate950} />
                        ) : (
                          <Text style={styles.goldSubmitText}>Simpan Kata Sandi Baru</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                <TouchableOpacity
                  onPress={() => setLoginMethod('password')}
                  style={{ alignItems: 'center', paddingVertical: 4 }}
                >
                  <Text style={styles.backToPwdText}>
                    ← Kembali ke Masuk dengan Kata Sandi
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* REGISTER TAB */}
            {authTab === 'register' && (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setRegAccountType('member')}
                    style={[
                      styles.accTypeCard,
                      regAccountType === 'member' && styles.accTypeCardActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.accTypeTitle,
                        regAccountType === 'member' && { color: COLORS.forest },
                      ]}
                    >
                      Akun Member
                    </Text>
                    <Text style={styles.accTypeSub}>Klaim FOOD & FUN gratis</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setRegAccountType('partner')}
                    style={[
                      styles.accTypeCard,
                      regAccountType === 'partner' && styles.accTypeCardActive,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Building2
                        size={13}
                        color={
                          regAccountType === 'partner'
                            ? COLORS.forest
                            : COLORS.slate600
                        }
                      />
                      <Text
                        style={[
                          styles.accTypeTitle,
                          regAccountType === 'partner' && { color: COLORS.forest },
                        ]}
                      >
                        Mitra Usaha
                      </Text>
                    </View>
                    <Text style={styles.accTypeSub}>Kelola promo & gerai</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={regName}
                    onChangeText={setRegName}
                    placeholder="Nama lengkap"
                    placeholderTextColor={COLORS.slate400}
                    style={[styles.regSmallInput, { flex: 1 }]}
                  />
                  <TextInput
                    value={regCity}
                    onChangeText={setRegCity}
                    placeholder="Kota"
                    placeholderTextColor={COLORS.slate400}
                    style={[styles.regSmallInput, { flex: 1 }]}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={regEmail}
                    onChangeText={setRegEmail}
                    placeholder="Email (opsional)"
                    placeholderTextColor={COLORS.slate400}
                    autoCapitalize="none"
                    style={[styles.regSmallInput, { flex: 1 }]}
                  />
                  <TextInput
                    value={regPhone}
                    onChangeText={setRegPhone}
                    placeholder="Nomor HP aktif"
                    placeholderTextColor={COLORS.slate400}
                    keyboardType="phone-pad"
                    style={[styles.regSmallInput, { flex: 1 }]}
                  />
                </View>

                {regAccountType === 'partner' && (
                  <View style={styles.partnerRegBox}>
                    <Text style={styles.partnerRegCaption}>
                      INFORMASI USAHA / GERAI
                    </Text>
                    <TextInput
                      value={regBusinessName}
                      onChangeText={setRegBusinessName}
                      placeholder="Nama Usaha (mis. Kopi Senja)"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.partnerRegInput}
                    />
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {(['food', 'fun', 'both'] as const).map((cf) => (
                        <TouchableOpacity
                          key={cf}
                          onPress={() => setRegCategoryFocus(cf)}
                          style={[
                            styles.focusChip,
                            regCategoryFocus === cf && styles.focusChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.focusChipText,
                              regCategoryFocus === cf && { color: '#FFFFFF' },
                            ]}
                          >
                            {cf === 'both' ? 'FOOD & FUN' : cf.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      value={regBusinessType}
                      onChangeText={setRegBusinessType}
                      placeholder="Jenis Usaha (Restoran / Kafe / Karaoke)"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.partnerRegInput}
                    />
                    <TextInput
                      value={regAddress}
                      onChangeText={setRegAddress}
                      placeholder="Alamat cabang utama"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.partnerRegInput}
                    />
                  </View>
                )}

                <View style={styles.pillInputRow}>
                  <Lock size={16} color={COLORS.forest} />
                  <TextInput
                    value={regPassword}
                    onChangeText={setRegPassword}
                    placeholder="Buat kata sandi (min. 8 karakter)"
                    placeholderTextColor={COLORS.slate400}
                    secureTextEntry={!showPassword}
                    style={styles.pillInput}
                  />
                  <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
                    {showPassword ? (
                      <EyeOff size={16} color={COLORS.slate500} />
                    ) : (
                      <Eye size={16} color={COLORS.slate500} />
                    )}
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setConsentModalTarget('register')}
                  style={[
                    styles.consentBox,
                    !regPrivacyConsent && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      regPrivacyConsent && styles.checkboxChecked,
                      { marginTop: 2 },
                    ]}
                  >
                    {regPrivacyConsent && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={styles.consentText}>
                    {regPrivacyConsent ? (
                      'Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) telah dibaca & disetujui.'
                    ) : (
                      <>
                        <Text style={styles.consentLink}>
                          Ketuk untuk baca &amp; setujui Syarat &amp; Ketentuan + Kebijakan Privasi (UU PDP)
                        </Text>{' '}
                        (wajib gulir hingga selesai).
                      </>
                    )}
                  </Text>
                </TouchableOpacity>

                <TurnstileWidget
                  onToken={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />

                <TouchableOpacity
                  onPress={handleRegister}
                  disabled={submitting}
                  style={styles.goldSubmitBtn}
                >
                  {submitting ? (
                    <ActivityIndicator color={COLORS.slate950} />
                  ) : (
                    <Text style={styles.goldSubmitText}>Daftar Sekarang</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Bottom Promo Strip matching AuthPage.tsx */}
            <View style={styles.bottomPromoStrip}>
              <Image
                source={LOCAL_IMAGES['ayam-geprek.jpg']}
                style={styles.bottomPromoThumb}
                resizeMode="cover"
              />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.bottomPromoTitle}>
                  {authTab === 'login'
                    ? 'Belum punya akun GRATOZ?'
                    : 'Sudah punya akun GRATOZ?'}
                </Text>
                <Text numberOfLines={1} style={styles.bottomPromoSub}>
                  {authTab === 'login'
                    ? 'Daftar sekarang, gratis dan mudah!'
                    : 'Masuk untuk lihat voucher aktifmu.'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setAuthTab(authTab === 'login' ? 'register' : 'login');
                  setLoginMethod('password');
                }}
                style={styles.bottomPromoBtn}
              >
                <Text style={styles.bottomPromoBtnText}>
                  {authTab === 'login' ? 'Daftar Sekarang' : 'Masuk'}
                </Text>
                <ChevronRight size={13} color={COLORS.forest} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <LegalConsentModal
        visible={consentModalTarget !== null}
        onClose={() => setConsentModalTarget(null)}
        onAgreed={() => {
          const target = consentModalTarget;
          setConsentModalTarget(null);
          if (target === 'register') {
            setRegPrivacyConsent(true);
            showToast('Persetujuan S&K dan Kebijakan Privasi (UU PDP) tercatat.', 'success');
          } else if (target === 'otp') {
            setOtpPrivacyConsent(true);
            showToast('Persetujuan S&K dan Kebijakan Privasi (UU PDP) tercatat.', 'success');
          } else if (target === 'login') {
            setLoginPrivacyConsent(true);
            if (!turnstileConfig.enabled || turnstileToken) {
              void handlePasswordLogin(true);
            } else {
              showToast('Persetujuan tercatat. Ketuk Masuk untuk melanjutkan.', 'success');
            }
          } else if (target === 'otp-verify') {
            setOtpPrivacyConsent(true);
            void handleVerifyOtp(true);
          } else if (target === 'google' && pendingGoogleAuth) {
            void handleGoogleLogin(true, pendingGoogleAuth);
          } else if (target === 'facebook' && pendingFacebookConsent) {
            void completeFacebookHandoff({
              forceConsent: true,
              consentChallenge: pendingFacebookConsent.consentChallenge,
            });
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Hero Top
  heroSection: {
    backgroundColor: '#FBF9F2',
    minHeight: 276,
    paddingHorizontal: 16,
    paddingBottom: 46,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  backHomePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
  },
  backHomeText: { fontSize: 10.5, fontWeight: '700', color: COLORS.forest },
  heroLeftCopy: { maxWidth: 204, gap: 8, marginTop: 6 },
  heroHeadline: {
    fontSize: 19,
    fontWeight: '900',
    lineHeight: 21.5,
    color: COLORS.forest,
  },
  heroGratisBadge: {
    alignSelf: 'flex-start',
    marginTop: 3,
    backgroundColor: '#FFD23F',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 8,
    transform: [{ rotate: '-2deg' }],
  },
  heroGratisText: { fontSize: 18, fontWeight: '900', color: COLORS.forest },
  bulletRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bulletCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletText: { fontSize: 10.5, fontWeight: '800', color: COLORS.slate900 },
  heroBottomWave: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 50,
  },

  // Forest frame + White Card
  forestFrame: {
    flex: 1,
    backgroundColor: COLORS.forest,
    paddingHorizontal: 10,
    paddingBottom: 24,
    marginTop: -2,
  },
  whiteAuthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 16,
    gap: 14,
    ...SHADOWS.lg,
  },
  segBar: {
    flexDirection: 'row',
    backgroundColor: '#F3F5F7',
    borderRadius: 99,
    padding: 4,
    gap: 4,
  },
  segTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 99,
  },
  segTabActive: { backgroundColor: COLORS.forest, ...SHADOWS.xs },
  segTabText: { fontSize: 12, fontWeight: '800', color: COLORS.slate700 },
  segTabTextActive: { color: '#FFFFFF' },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.slate900,
    marginBottom: 6,
  },
  pillInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    paddingHorizontal: 16,
    height: 46,
  },
  pillInput: { flex: 1, fontSize: 13, color: COLORS.slate900 },

  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.slate300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  rememberText: { fontSize: 12, fontWeight: '600', color: COLORS.slate700 },
  forgotText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.forest,
    textDecorationLine: 'underline',
  },

  goldSubmitBtn: {
    backgroundColor: COLORS.gold,
    paddingVertical: 14,
    borderRadius: 99,
    alignItems: 'center',
    ...SHADOWS.xs,
  },
  goldSubmitText: { fontSize: 15, fontWeight: '900', color: COLORS.slate950 },

  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.slate200 },
  dividerText: { fontSize: 11, fontWeight: '500', color: COLORS.slate500 },

  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  socialBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.slate800 },

  otpSwitchLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  otpSwitchText: { fontSize: 11.5, fontWeight: '700', color: COLORS.green },

  otpInfoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
  },
  otpInfoText: { flex: 1, fontSize: 11, fontWeight: '600', color: COLORS.greenDark, lineHeight: 15 },
  backToPwdText: { fontSize: 11.5, fontWeight: '700', color: COLORS.slate600 },

  // Register
  accTypeCard: {
    flex: 1,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  accTypeCardActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.emerald50,
  },
  accTypeTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate700 },
  accTypeSub: { fontSize: 10, color: COLORS.slate500, marginTop: 2 },
  regSmallInput: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 99,
    paddingHorizontal: 14,
    height: 42,
    fontSize: 12.5,
    color: COLORS.slate900,
  },
  partnerRegBox: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  partnerRegCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate700,
    letterSpacing: 0.5,
  },
  partnerRegInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 38,
    fontSize: 12,
    color: COLORS.slate900,
  },
  focusChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  focusChipActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  focusChipText: { fontSize: 10.5, fontWeight: '800', color: COLORS.slate700 },

  bottomPromoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    backgroundColor: '#EEF7F2',
    borderWidth: 1,
    borderColor: COLORS.emerald100,
  },
  bottomPromoThumb: { width: 48, height: 44, borderRadius: 12 },
  bottomPromoTitle: { fontSize: 11, fontWeight: '800', color: COLORS.slate900 },
  bottomPromoSub: { fontSize: 9.5, color: COLORS.slate600, marginTop: 1 },
  bottomPromoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(11,122,75,0.4)',
  },
  bottomPromoBtnText: { fontSize: 10.5, fontWeight: '800', color: COLORS.forest },

  // Dedicated 6-Box OTP Verification Screen
  otpTopWave: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 170,
  },
  otpBottomWave: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 52,
  },
  otpScroll: { paddingHorizontal: 14, paddingBottom: 70, gap: 10 },
  otpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  otpBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    gap: 8,
  },
  otpHeroHeading: {
    fontSize: 23,
    fontWeight: '900',
    lineHeight: 26,
    color: COLORS.forest,
  },
  otpHeroSub: { fontSize: 11, color: COLORS.slate600, lineHeight: 15 },
  otpIdPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#EBF7F0',
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    maxWidth: '100%',
  },
  otpIdPillText: { fontSize: 11, fontWeight: '800', color: COLORS.forest },
  otpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    padding: 18,
    gap: 14,
    ...SHADOWS.md,
  },
  otpCardLabel: { fontSize: 14, fontWeight: '800', color: COLORS.slate900 },
  demoOtpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  demoOtpText: { fontSize: 12, color: COLORS.greenDark, fontWeight: '600' },
  otpBoxesWrap: {
    flexDirection: 'row',
    gap: 8,
    position: 'relative',
  },
  hiddenOtpInput: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0,
    zIndex: 10,
  },
  otpCell: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpCellFilled: {
    borderColor: COLORS.green,
    backgroundColor: '#F4FCF7',
  },
  otpCellActive: {
    borderColor: COLORS.green,
    backgroundColor: '#FFFFFF',
  },
  otpCellIdle: {
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  otpCellText: { fontSize: 22, fontWeight: '900', color: COLORS.forest },
  otpTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  otpTimerCaption: { fontSize: 12, color: COLORS.slate600 },
  otpTimerBold: { fontSize: 12.5, fontWeight: '900', color: COLORS.forest },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(11,122,75,0.45)',
    backgroundColor: '#FFFFFF',
  },
  resendBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.forest },
  otpSecurityStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EDF7F2',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  otpSecTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate900 },
  otpSecSub: { fontSize: 10.5, color: COLORS.slate600, lineHeight: 14.5, marginTop: 2 },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F4FAF6',
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    borderRadius: 14,
    padding: 11,
  },
  consentText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.slate700,
    lineHeight: 16.5,
  },
  consentLink: {
    color: COLORS.green,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
