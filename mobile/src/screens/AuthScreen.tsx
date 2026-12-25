import React, { useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, KeyRound, Mail, Phone, ShieldCheck, User } from 'lucide-react-native';
import { GratozLogo } from '../components/GratozLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function AuthScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { loginWithPassword, requestOtp, verifyOtp, registerAccount, city } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'otp' | 'password' | 'register'>('otp');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async () => {
    if (!identifier.trim()) {
      showToast('Masukkan nomor WhatsApp atau email.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await requestOtp(identifier.trim(), name.trim() || undefined, city);
      setOtpSent(true);
      setDemoOtp(res.demo_otp || null);
      showToast(res.message || 'Kode OTP telah dikirim.', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim OTP.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) {
      showToast('Masukkan kode OTP.', 'error');
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(identifier.trim(), otpCode.trim(), name.trim() || undefined, city);
      showToast('Berhasil masuk ke GRATOZ!', 'success');
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Kode OTP tidak valid.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async () => {
    if (!identifier.trim() || !password) {
      showToast('Isi email/HP dan kata sandi.', 'error');
      return;
    }
    setLoading(true);
    try {
      const user = await loginWithPassword(identifier.trim(), password);
      showToast(`Selamat datang, ${user.name}!`, 'success');
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Login gagal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!name.trim() || (!email.trim() && !phone.trim()) || password.length < 6) {
      showToast('Lengkapi nama, kontak, dan password min. 6 karakter.', 'error');
      return;
    }
    setLoading(true);
    try {
      await registerAccount({
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        password,
        city,
        privacy_consent: true,
      });
      showToast('Akun GRATOZ berhasil dibuat!', 'success');
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Pendaftaran gagal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Full-bleed hero */}
        <View style={styles.hero}>
          <Image
            source={LOCAL_IMAGES['auth-hero-hd.jpg']}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(4,75,47,0.82)', 'rgba(6,95,59,0.92)']}
            style={StyleSheet.absoluteFill}
          />
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.backBtn, { top: Math.max(insets.top + 8, 18) }]}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.heroContent}>
            <GratozLogo dark hero />
            <Text style={styles.heroTitle}>Manfaat Nyata. Peluang Bersama.</Text>
            <Text style={styles.heroSub}>
              Tanpa unggah KTP. Klaim makanan & hiburan gratis setiap hari.
            </Text>
          </View>
        </View>

        {/* Form sheet */}
        <View style={styles.sheet}>
          <View style={styles.modeTabs}>
            {[
              { key: 'otp', label: 'OTP Cepat' },
              { key: 'password', label: 'Password' },
              { key: 'register', label: 'Daftar' },
            ].map((t) => {
              const active = mode === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => {
                    setMode(t.key as 'otp' | 'password' | 'register');
                    setOtpSent(false);
                  }}
                  style={[styles.modeTab, active && styles.modeTabActive]}
                >
                  <Text style={[styles.modeTabText, active && styles.modeTabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {mode === 'otp' && (
            <View style={styles.form}>
              <Text style={styles.label}>Nomor WhatsApp atau Email</Text>
              <View style={styles.inputRow}>
                <Phone size={17} color={COLORS.slate400} />
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="0812xxxx atau nama@email.com"
                  placeholderTextColor={COLORS.slate400}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
              {!otpSent && (
                <>
                  <Text style={styles.label}>Nama Panggilan (Jika Member Baru)</Text>
                  <View style={styles.inputRow}>
                    <User size={17} color={COLORS.slate400} />
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Contoh: Budi"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                  </View>
                </>
              )}

              {otpSent && (
                <>
                  {demoOtp && (
                    <View style={styles.demoBox}>
                      <ShieldCheck size={15} color={COLORS.greenDark} />
                      <Text style={styles.demoText}>
                        Kode OTP Demo: <Text style={{ fontWeight: '900' }}>{demoOtp}</Text>
                      </Text>
                    </View>
                  )}
                  <Text style={styles.label}>Masukkan Kode OTP</Text>
                  <View style={styles.inputRow}>
                    <KeyRound size={17} color={COLORS.slate400} />
                    <TextInput
                      value={otpCode}
                      onChangeText={setOtpCode}
                      placeholder="6 digit OTP"
                      placeholderTextColor={COLORS.slate400}
                      keyboardType="number-pad"
                      style={styles.input}
                    />
                  </View>
                </>
              )}

              <TouchableOpacity
                onPress={otpSent ? handleVerifyOtp : handleRequestOtp}
                disabled={loading}
                style={styles.submitBtn}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitText}>
                    {otpSent ? 'Verifikasi & Masuk' : 'Kirim Kode OTP'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {mode === 'password' && (
            <View style={styles.form}>
              <Text style={styles.label}>Email / Nomor HP</Text>
              <View style={styles.inputRow}>
                <Mail size={17} color={COLORS.slate400} />
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="member@gratoz.test / 08xx"
                  placeholderTextColor={COLORS.slate400}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
              <Text style={styles.label}>Kata Sandi</Text>
              <View style={styles.inputRow}>
                <KeyRound size={17} color={COLORS.slate400} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.slate400}
                  secureTextEntry
                  style={styles.input}
                />
              </View>
              <TouchableOpacity
                onPress={handlePasswordLogin}
                disabled={loading}
                style={styles.submitBtn}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitText}>Masuk</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {mode === 'register' && (
            <View style={styles.form}>
              <Text style={styles.label}>Nama Lengkap</Text>
              <View style={styles.inputRow}>
                <User size={17} color={COLORS.slate400} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Nama Anda"
                  placeholderTextColor={COLORS.slate400}
                  style={styles.input}
                />
              </View>
              <Text style={styles.label}>Email</Text>
              <View style={styles.inputRow}>
                <Mail size={17} color={COLORS.slate400} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="nama@email.com"
                  placeholderTextColor={COLORS.slate400}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
              <Text style={styles.label}>Nomor WhatsApp</Text>
              <View style={styles.inputRow}>
                <Phone size={17} color={COLORS.slate400} />
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="0812xxxxxxxx"
                  placeholderTextColor={COLORS.slate400}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
              <Text style={styles.label}>Kata Sandi (min. 6 karakter)</Text>
              <View style={styles.inputRow}>
                <KeyRound size={17} color={COLORS.slate400} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Buat kata sandi"
                  placeholderTextColor={COLORS.slate400}
                  secureTextEntry
                  style={styles.input}
                />
              </View>
              <TouchableOpacity
                onPress={handleRegister}
                disabled={loading}
                style={styles.submitBtn}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitText}>Daftar Akun GRATOZ</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.forest },
  hero: { height: 260, justifyContent: 'flex-end', padding: 20 },
  backBtn: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { gap: 6, marginBottom: 18 },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: 6 },
  heroSub: { color: '#D1FAE5', fontSize: 12.5, lineHeight: 17 },
  sheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    marginTop: -18,
    gap: 16,
    ...SHADOWS.lg,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.slate100,
    borderRadius: 14,
    padding: 4,
  },
  modeTab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  modeTabActive: { backgroundColor: '#FFFFFF', ...SHADOWS.xs },
  modeTabText: { fontSize: 12.5, fontWeight: '700', color: COLORS.slate500 },
  modeTabTextActive: { color: COLORS.greenDark, fontWeight: '800' },
  form: { gap: 10 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.slate700, marginTop: 2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  input: { flex: 1, fontSize: 14, color: COLORS.slate900 },
  demoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.greenLight,
    padding: 10,
    borderRadius: 10,
  },
  demoText: { color: COLORS.greenDark, fontSize: 12.5, fontWeight: '600' },
  submitBtn: {
    marginTop: 10,
    backgroundColor: COLORS.green,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  submitText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
