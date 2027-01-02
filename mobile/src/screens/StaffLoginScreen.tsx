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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Building2, KeyRound, Mail } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import { LOCAL_IMAGES } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function StaffLoginScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading, loginWithPassword } = useAuth();
  const { showToast } = useToast();
  const didRedirectRef = useRef(false);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      if (user.role === 'partner_owner' || user.role === 'partner_staff') {
        navigation.replace('BusinessPortal');
      } else if (user.role === 'admin' || user.role === 'superadmin') {
        navigation.replace('AdminPortal');
      } else {
        navigation.navigate('MainTabs', { screen: 'HomeTab' });
      }
    }
  }, [authLoading, user, navigation]);

  if (user) {
    return <View style={styles.root} />;
  }

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      showToast('Masukkan email/ID petugas dan kata sandi.', 'error');
      return;
    }
    setLoading(true);
    try {
      const loggedUser = await loginWithPassword(identifier.trim(), password);
      didRedirectRef.current = true;
      showToast(`Login petugas berhasil: ${loggedUser.name}`, 'success');
      navigation.replace('BusinessPortal');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Login gagal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Image
            source={LOCAL_IMAGES['staff-mitra-hero.jpg']}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(15,23,42,0.7)', 'rgba(4,75,47,0.9)']}
            style={StyleSheet.absoluteFill}
          />
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.backBtn, { top: Math.max(insets.top + 8, 18) }]}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.heroBody}>
            <View style={styles.badge}>
              <Building2 size={14} color={COLORS.slate950} />
              <Text style={styles.badgeText}>PORTAL KASIR / CABANG</Text>
            </View>
            <Text style={styles.heroTitle}>Login Petugas Cabang</Text>
            <Text style={styles.heroSub}>
              Akses cepat untuk verifikasi QR voucher & reservasi di lokasi mitra.
            </Text>
          </View>
        </View>

        <View style={styles.sheet}>
          <Text style={styles.label}>Email / ID Petugas</Text>
          <View style={styles.inputRow}>
            <Mail size={17} color={COLORS.slate400} />
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="kasir@mitra.test"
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
          <TouchableOpacity onPress={handleLogin} disabled={loading} style={styles.btn}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.btnText}>Masuk ke Portal Kasir</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate900 },
  hero: { height: 280, justifyContent: 'flex-end', padding: 20 },
  backBtn: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: { gap: 8, marginBottom: 18 },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  badgeText: { fontSize: 10, fontWeight: '900', color: COLORS.slate950 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  heroSub: { color: '#E2E8F0', fontSize: 13, lineHeight: 18 },
  sheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    marginTop: -16,
    gap: 12,
    ...SHADOWS.lg,
  },
  label: { fontSize: 12.5, fontWeight: '700', color: COLORS.slate700 },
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
  btn: {
    marginTop: 10,
    backgroundColor: COLORS.forest,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
