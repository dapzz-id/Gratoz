import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
  Eye,
  EyeOff,
  Lock,
  Mail,
  Percent,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  Utensils,
} from 'lucide-react-native';
import { ApiError, apiRequest } from '../api/client';
import {
  FacebookIconSvg,
  GithubIconSvg,
  GoogleIconSvg,
  GratozSmileWordmark,
  MicrosoftIconSvg,
} from '../components/CategoryIcon';
import { GithubLoginModal } from '../components/GithubLoginModal';
import { MicrosoftLoginModal } from '../components/MicrosoftLoginModal';
import {
  TurnstileWidget,
  useMobileTurnstileConfig,
} from '../components/TurnstileWidget';
import { LegalConsentModal } from '../components/LegalConsentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  FacebookSignInCancelledError,
  fetchMobileGithubConfig,
  fetchMobileMicrosoftConfig,
  type GithubPublicConfig,
  GithubSignInCancelledError,
  GoogleSignInCancelledError,
  type MicrosoftPublicConfig,
  MicrosoftSignInCancelledError,
  signInWithFacebookAndGetFirebaseToken,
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
  const { user, loading: authLoading, loginWithPassword, loginWithGoogle, loginWithFacebook, loginWithMicrosoft, loginWithGithub, registerAccount } = useAuth();
  const { showToast } = useToast();
  const didRedirectRef = useRef(false);

  const [authTab, setAuthTab] = useState<'login' | 'register'>(
    route.params?.initialMode === 'register' ? 'register' : 'login'
  );
  const [loginMethod, setLoginMethod] = useState<'password' | 'reset'>('password');

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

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
    oauthAccessToken?: string | null;
    consentChallenge?: string;
  } | null>(null);
  const [pendingMicrosoftAuth, setPendingMicrosoftAuth] = useState<{
    idToken: string;
    oauthAccessToken?: string | null;
    consentChallenge?: string;
  } | null>(null);
  const [pendingGithubAuth, setPendingGithubAuth] = useState<{
    idToken: string;
    oauthAccessToken?: string | null;
    consentChallenge?: string;
  } | null>(null);
  const [microsoftPopupVisible, setMicrosoftPopupVisible] = useState(false);
  const [githubPopupVisible, setGithubPopupVisible] = useState(false);
  const [microsoftCfg, setMicrosoftCfg] = useState<MicrosoftPublicConfig>({
    enabled: false,
    clientId: '',
    tenantId: 'common',
  });
  const [githubCfg, setGithubCfg] = useState<GithubPublicConfig>({
    enabled: false,
    clientId: '',
    mobilePopupReady: false,
    redirectUri: 'https://gratoz.com/__/auth/handler',
  });
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileConfig = useMobileTurnstileConfig();

  useEffect(() => {
    let active = true;
    fetchMobileMicrosoftConfig().then((cfg) => {
      if (active) setMicrosoftCfg(cfg);
    });
    fetchMobileGithubConfig().then((cfg) => {
      if (active) setGithubCfg(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const [submitting, setSubmitting] = useState(false);

  const navigateAfterLogin = (role: string) => {
    didRedirectRef.current = true;
    if (role === 'partner_owner' || role === 'partner_staff') {
      navigation.replace('BusinessPortal');
    } else if (role === 'marketing') {
      navigation.replace('MarketingPortal');
    } else if (role === 'management') {
      navigation.replace('ManagementPortal');
    } else if (role === 'admin' || role === 'superadmin') {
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
      showToast('Isi email dan kata sandi.', 'error');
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
      if (err instanceof ApiError && err.requiresEmailVerification) {
        setVerificationPendingEmail(err.email || identifier.trim());
        showToast(err.message, 'error');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetIdentifier.trim()) {
      showToast('Masukkan email akun Anda.', 'error');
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
    if (!regName.trim() || !regEmail.trim() || regPassword.length < 8) {
      showToast('Lengkapi nama, email aktif, dan kata sandi min. 8 karakter.', 'error');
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
      const regResult = await registerAccount({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: null,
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
      if (regResult.requiresEmailVerification) {
        const sentEmail = regResult.email || regEmail.trim();
        setVerificationPendingEmail(sentEmail);
        setIdentifier(sentEmail);
        setPassword('');
        setAuthTab('login');
        setLoginMethod('password');
        showToast(
          regResult.message || `Link verifikasi telah dikirim ke ${sentEmail}. Cek email Anda sebelum masuk.`,
          'success'
        );
        return;
      }
      showToast('Pendaftaran berhasil!', 'success');
      navigateAfterLogin(regResult.user.role);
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
    forceConsent?: boolean,
    overrideAuth?: { idToken: string; oauthAccessToken?: string | null; consentChallenge?: string }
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
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'error');
      return;
    }
    setSubmitting(true);
    let activeIdToken = overrideAuth?.idToken;
    let activeOAuthAccessToken = overrideAuth?.oauthAccessToken ?? null;
    try {
      if (!activeIdToken) {
        if (provider === 'facebook') {
          const fbRes = await signInWithFacebookAndGetFirebaseToken();
          activeIdToken = fbRes.idToken;
          activeOAuthAccessToken = fbRes.oauthAccessToken;
        } else if (provider === 'google') {
          const googleRes = await signInWithGoogleAndGetFirebaseToken();
          activeIdToken = googleRes.idToken;
        } else if (provider === 'github') {
          setSubmitting(false);
          if (!githubCfg.mobilePopupReady || !githubCfg.clientId) {
            showToast('Masuk dengan GitHub sedang disiapkan. Gunakan Email, Google, atau Facebook.', 'info');
            return;
          }
          setGithubPopupVisible(true);
          return;
        } else {
          setSubmitting(false);
          if (!microsoftCfg.enabled || !microsoftCfg.clientId) {
            showToast('Masuk dengan Microsoft belum aktif. Gunakan Email, Google, atau Facebook.', 'info');
            return;
          }
          setMicrosoftPopupVisible(true);
          return;
        }
      }

      const loggedUser =
        provider === 'facebook'
          ? await loginWithFacebook({
              idToken: activeIdToken,
              oauthAccessToken: activeOAuthAccessToken,
              turnstileToken: overrideAuth ? null : turnstileToken,
              privacyConsent: forceConsent,
              consentChallenge: overrideAuth?.consentChallenge,
            })
          : provider === 'microsoft'
          ? await loginWithMicrosoft({
              idToken: activeIdToken,
              oauthAccessToken: activeOAuthAccessToken,
              turnstileToken: overrideAuth ? null : turnstileToken,
              privacyConsent: forceConsent,
              consentChallenge: overrideAuth?.consentChallenge,
            })
          : provider === 'github'
          ? await loginWithGithub({
              idToken: activeIdToken,
              oauthAccessToken: activeOAuthAccessToken,
              turnstileToken: overrideAuth ? null : turnstileToken,
              privacyConsent: forceConsent,
              consentChallenge: overrideAuth?.consentChallenge,
            })
          : await loginWithGoogle(
              activeIdToken,
              overrideAuth ? null : turnstileToken,
              forceConsent,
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
      navigateAfterLogin(loggedUser.role);
    } catch (err) {
      if (
        err instanceof GoogleSignInCancelledError ||
        err instanceof FacebookSignInCancelledError ||
        err instanceof MicrosoftSignInCancelledError ||
        err instanceof GithubSignInCancelledError
      ) {
        showToast(err.message, 'info');
        return;
      }
      if (err instanceof ApiError && err.requiresConsent && activeIdToken) {
        if (provider === 'facebook') {
          setPendingFacebookAuth({
            idToken: activeIdToken,
            oauthAccessToken: activeOAuthAccessToken,
            consentChallenge: err.consentChallenge,
          });
          setConsentModalTarget('facebook');
        } else if (provider === 'microsoft') {
          setPendingMicrosoftAuth({
            idToken: activeIdToken,
            oauthAccessToken: activeOAuthAccessToken,
            consentChallenge: err.consentChallenge,
          });
          setConsentModalTarget('microsoft');
        } else if (provider === 'github') {
          setPendingGithubAuth({
            idToken: activeIdToken,
            oauthAccessToken: activeOAuthAccessToken,
            consentChallenge: err.consentChallenge,
          });
          setConsentModalTarget('github');
        } else {
          setPendingGoogleAuth({
            idToken: activeIdToken,
            consentChallenge: err.consentChallenge,
          });
          setConsentModalTarget('google');
        }
        showToast(err.message, 'warning');
        return;
      }
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : `Gagal masuk dengan ${label}.`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => handleSocialLogin('google');
  const handleFacebookLogin = () => handleSocialLogin('facebook');
  const handleGithubLogin = () => handleSocialLogin('github');
  const handleMicrosoftLogin = () => handleSocialLogin('microsoft');

  // =========================================================================
  // MAIN MOBILE AUTH VIEW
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
                {!!verificationPendingEmail && (
                  <View
                    style={{
                      backgroundColor: '#FFFBEB',
                      borderWidth: 1,
                      borderColor: '#FDE68A',
                      borderRadius: 14,
                      padding: 12,
                      gap: 6,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#78350F' }}>
                      Verifikasi Email Diperlukan
                    </Text>
                    <Text style={{ fontSize: 11.5, color: '#92400E', lineHeight: 17 }}>
                      Tautan aktivasi telah dikirim ke {verificationPendingEmail}. Silakan klik tautan di email Anda sebelum masuk.
                    </Text>
                    <TouchableOpacity
                      onPress={() => void handleResendVerificationEmail()}
                      disabled={resendingVerify}
                      style={{
                        alignSelf: 'flex-start',
                        backgroundColor: COLORS.forest,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>
                        {resendingVerify ? 'Mengirim...' : 'Kirim Ulang Link Verifikasi'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
                <View>
                  <Text style={styles.fieldLabel}>Email</Text>
                  <View style={styles.pillInputRow}>
                    <Mail size={16} color={COLORS.forest} />
                    <TextInput
                      value={identifier}
                      onChangeText={setIdentifier}
                      placeholder="nama@email.com"
                      placeholderTextColor={COLORS.slate400}
                      keyboardType="email-address"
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

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => void handleGoogleLogin()}
                    disabled={submitting}
                    style={styles.socialBtn}
                  >
                    <GoogleIconSvg size={16} />
                    <Text style={styles.socialBtnText}>Google</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleFacebookLogin()}
                    disabled={submitting}
                    style={styles.socialBtn}
                  >
                    <FacebookIconSvg size={16} />
                    <Text style={styles.socialBtnText}>Facebook</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleGithubLogin()}
                    disabled={submitting}
                    style={styles.socialBtn}
                  >
                    <GithubIconSvg size={16} />
                    <Text style={styles.socialBtnText}>GitHub</Text>
                  </TouchableOpacity>
                  {microsoftCfg.enabled && (
                    <TouchableOpacity
                      onPress={() => void handleMicrosoftLogin()}
                      disabled={submitting}
                      style={styles.socialBtn}
                    >
                      <MicrosoftIconSvg size={15} />
                      <Text style={styles.socialBtnText}>Microsoft</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* ANTI-ENUMERATION RESET PASSWORD (No Terms/Privacy wall) */}
            {authTab === 'login' && loginMethod === 'reset' && (
              <View style={{ gap: 12 }}>
                <View style={styles.otpInfoBanner}>
                  <ShieldCheck size={16} color={COLORS.green} />
                  <Text style={styles.otpInfoText}>
                    Masukkan email akun Anda. Kami menampilkan konfirmasi yang sama tanpa membocorkan apakah akun terdaftar atau tidak.
                  </Text>
                </View>

                {!resetSent ? (
                  <>
                    <View>
                      <Text style={styles.fieldLabel}>Email Akun</Text>
                      <View style={styles.pillInputRow}>
                        <Mail size={16} color={COLORS.forest} />
                        <TextInput
                          value={resetIdentifier}
                          onChangeText={setResetIdentifier}
                          placeholder="Contoh: nama@email.com"
                          placeholderTextColor={COLORS.slate400}
                          keyboardType="email-address"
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

                <View>
                  <TextInput
                    value={regEmail}
                    onChangeText={setRegEmail}
                    placeholder="Email aktif (link verifikasi dikirim ke sini)"
                    placeholderTextColor={COLORS.slate400}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={styles.regSmallInput}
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
          } else if (target === 'login') {
            setLoginPrivacyConsent(true);
            if (!turnstileConfig.enabled || turnstileToken) {
              void handlePasswordLogin(true);
            } else {
              showToast('Persetujuan tercatat. Ketuk Masuk untuk melanjutkan.', 'success');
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

      <GithubLoginModal
        visible={githubPopupVisible}
        clientId={githubCfg.clientId}
        redirectUri={githubCfg.redirectUri}
        onCancel={() => {
          setGithubPopupVisible(false);
          showToast('Login GitHub dibatalkan.', 'info');
        }}
        onError={(err) => {
          setGithubPopupVisible(false);
          showToast(
            err.message,
            err instanceof GithubSignInCancelledError ? 'info' : 'error'
          );
        }}
        onSuccess={(res) => {
          setGithubPopupVisible(false);
          void handleSocialLogin('github', undefined, {
            idToken: res.idToken,
            oauthAccessToken: res.oauthAccessToken,
          });
        }}
      />

      <MicrosoftLoginModal
        visible={microsoftPopupVisible}
        clientId={microsoftCfg.clientId}
        tenantId={microsoftCfg.tenantId}
        onCancel={() => {
          setMicrosoftPopupVisible(false);
          showToast('Login Microsoft dibatalkan.', 'info');
        }}
        onError={(err) => {
          setMicrosoftPopupVisible(false);
          showToast(
            err.message,
            err instanceof MicrosoftSignInCancelledError ? 'info' : 'error'
          );
        }}
        onSuccess={(res) => {
          setMicrosoftPopupVisible(false);
          void handleSocialLogin('microsoft', undefined, {
            idToken: res.idToken,
            oauthAccessToken: res.oauthAccessToken,
          });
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
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  socialBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate800 },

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
