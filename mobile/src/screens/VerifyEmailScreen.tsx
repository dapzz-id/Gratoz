import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, CheckCircle2, MailCheck, RefreshCw, ShieldCheck, XCircle } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'VerifyEmail'>;

export function VerifyEmailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const uid = (route.params?.uid || '').trim();
  const token = (route.params?.token || '').trim();

  const [state, setState] = useState<'loading' | 'success' | 'failed'>('loading');
  const [title, setTitle] = useState('Memverifikasi Email Anda...');
  const [message, setMessage] = useState('Mohon tunggu sebentar, kami sedang memvalidasi tautan verifikasi akun Anda.');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(5);
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);

  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (!uid || !token) {
      setState('failed');
      setTitle('Verifikasi Email Gagal');
      setMessage('Tautan verifikasi tidak lengkap atau rusak. Buka kembali tautan dari email Anda.');
      return;
    }

    apiRequest<{ status: string; message: string; email?: string | null }>('/auth/email/verify', {
      method: 'POST',
      body: JSON.stringify({ uid, token }),
    })
      .then((res) => {
        setState('success');
        setTitle(res.status === 'already_verified' ? 'Email Sudah Terverifikasi' : 'Verifikasi Email Berhasil!');
        setMessage(res.message || 'Email Anda berhasil diverifikasi! Mengarahkan ke halaman masuk dalam 5 detik.');
        if (res.email) setVerifiedEmail(res.email);
        setCountdown(5);
      })
      .catch((err) => {
        setState('failed');
        setTitle('Verifikasi Email Gagal');
        setMessage(
          err instanceof Error
            ? err.message
            : 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.',
        );
      });
  }, [uid, token]);

  useEffect(() => {
    if (state !== 'success') return;
    if (countdown <= 0) {
      navigation.replace('Auth', { initialMode: 'login' });
      return;
    }
    const id = setTimeout(() => setCountdown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(id);
  }, [state, countdown, navigation]);

  const handleResend = async () => {
    if (!resendEmail.trim()) {
      showToast('Masukkan alamat email Anda.', 'error');
      return;
    }
    setResending(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/email/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: resendEmail.trim() }),
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulang tautan verifikasi.', 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top + 16, 32), paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <MailCheck size={20} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Verifikasi Email GRATOZ</Text>
            <View style={styles.headerSubRow}>
              <ShieldCheck size={12} color="#D1FAE5" />
              <Text style={styles.headerSub}>Aktivasi Akun Member & Mitra</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {state === 'loading' && (
            <>
              <View style={styles.iconCircleGreen}>
                <ActivityIndicator size="large" color={COLORS.green} />
              </View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.desc}>{message}</Text>
            </>
          )}

          {state === 'success' && (
            <>
              <View style={styles.iconCircleGreen}>
                <CheckCircle2 size={36} color={COLORS.green} />
              </View>
              <Text style={[styles.title, { color: COLORS.forest }]}>{title}</Text>
              {!!verifiedEmail && <Text style={styles.emailLabel}>{verifiedEmail}</Text>}
              <Text style={styles.desc}>{message}</Text>
              <View style={styles.countdownBox}>
                <Text style={styles.countdownText}>
                  Mengarahkan ke halaman login dalam{' '}
                  <Text style={styles.countdownNum}>{countdown}</Text> detik...
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.replace('Auth', { initialMode: 'login' })}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Masuk Sekarang</Text>
                <ArrowRight size={16} color="#fff" />
              </TouchableOpacity>
            </>
          )}

          {state === 'failed' && (
            <>
              <View style={styles.iconCircleRed}>
                <XCircle size={36} color="#DC2626" />
              </View>
              <Text style={[styles.title, { color: '#B91C1C' }]}>{title}</Text>
              <Text style={styles.desc}>{message}</Text>
              <View style={styles.resendWrap}>
                <Text style={styles.resendLabel}>Kirim Ulang Tautan Verifikasi</Text>
                <View style={styles.resendRow}>
                  <TextInput
                    value={resendEmail}
                    onChangeText={setResendEmail}
                    placeholder="nama@email.com"
                    placeholderTextColor={COLORS.slate400}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={styles.resendInput}
                  />
                  <TouchableOpacity
                    onPress={handleResend}
                    disabled={resending}
                    style={styles.resendBtn}
                  >
                    <RefreshCw size={14} color={COLORS.slate950} />
                    <Text style={styles.resendBtnText}>{resending ? '...' : 'Kirim'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => navigation.replace('Auth', { initialMode: 'login' })}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Kembali ke Halaman Masuk</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4F8F5',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  headerSubRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  headerSub: { color: '#D1FAE5', fontSize: 11 },
  body: { padding: 22, alignItems: 'center', gap: 12 },
  iconCircleGreen: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleRed: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '900', color: COLORS.slate900, textAlign: 'center' },
  emailLabel: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  desc: { fontSize: 13, color: COLORS.slate600, textAlign: 'center', lineHeight: 19 },
  countdownBox: {
    width: '100%',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  countdownText: { fontSize: 12.5, fontWeight: '700', color: COLORS.forest, textAlign: 'center' },
  countdownNum: { fontWeight: '900', color: '#044B2F' },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 999,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  resendWrap: { width: '100%', gap: 6, marginTop: 6 },
  resendLabel: { fontSize: 11.5, fontWeight: '700', color: COLORS.slate700 },
  resendRow: { flexDirection: 'row', gap: 8 },
  resendInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 12.5,
    color: COLORS.slate900,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5B700',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  resendBtnText: { fontSize: 12.5, fontWeight: '800', color: COLORS.slate950 },
  secondaryBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '800', color: COLORS.slate700 },
});
