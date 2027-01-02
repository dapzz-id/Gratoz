import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { ArrowLeft, ShieldCheck, Wallet } from 'lucide-react-native';
import { WalletTopupModal } from '../components/WalletTopupModal';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useFeatureFlags } from '../context/FeatureFlagContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'Wallet'>;

export function WalletScreen() {
  usePreventScreenCapture();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading } = useAuth();
  const { isFeatureEnabled, getFeatureNotice, walletPolicyNote } = useFeatureFlags();
  const topupEnabled = isFeatureEnabled('wallet_topup');
  const topupNotice = getFeatureNotice('wallet_topup');
  const initialTab = route.params?.initialTab ?? 'topup';

  const handleClose = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs', { screen: 'AccountTab' });
    }
  };

  if (authLoading) {
    return (
      <View style={[styles.centerWrap, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ActivityIndicator size="large" color={COLORS.forest} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.guestContainer, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
        <TouchableOpacity onPress={handleClose} style={styles.backBtn} activeOpacity={0.8}>
          <ArrowLeft size={18} color={COLORS.forest} />
          <Text style={styles.backText}>Kembali ke Akun</Text>
        </TouchableOpacity>

        <View style={styles.guestCard}>
          <View style={styles.iconWrap}>
            <Wallet size={28} color={COLORS.forest} />
          </View>
          <Text style={styles.title}>Saldo Gratoz</Text>
          <Text style={styles.subtitle}>
            Masuk ke akun Gratoz Anda untuk melakukan top-up saldo, memantau pembayaran pending, dan mengunduh struk resmi.
          </Text>
          <TouchableOpacity
            onPress={() =>
              promptMobileAuth({
                reason: 'required',
                feature: 'Membuka Saldo Gratoz',
              })
            }
            style={styles.loginBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.loginBtnText}>Masuk / Daftar Sekarang</Text>
          </TouchableOpacity>
          <View style={styles.securityRow}>
            <ShieldCheck size={14} color={COLORS.green} />
            <Text style={styles.securityText}>Powered by FluxPay (HMAC &amp; OWASP Secured)</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F7FAF8' }}>
      {!topupEnabled && topupNotice ? (
        <View style={{ paddingHorizontal: 14, paddingTop: insets.top + 8, paddingBottom: 6, backgroundColor: '#FEF2F2', borderBottomWidth: 1, borderBottomColor: '#FECACA' }}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#991B1B' }}>
            Top-up Saldo Dinonaktifkan Sementara
          </Text>
          <Text style={{ fontSize: 11, color: '#B91C1C', marginTop: 2 }}>{topupNotice}</Text>
        </View>
      ) : null}
      <View style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#FFFBEB', borderBottomWidth: 1, borderBottomColor: '#FDE68A' }}>
        <Text style={{ fontSize: 10.5, color: '#92400E', fontWeight: '600' }}>
          {walletPolicyNote}
        </Text>
      </View>
      <WalletTopupModal
        visible
        variant="page"
        initialTab={initialTab}
        onClose={handleClose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centerWrap: {
    flex: 1,
    backgroundColor: '#F7FAF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestContainer: {
    flex: 1,
    backgroundColor: '#F7FAF8',
    paddingHorizontal: 18,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginBottom: 18,
  },
  backText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.forest,
  },
  guestCard: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.slate600,
    textAlign: 'center',
  },
  loginBtn: {
    marginTop: 4,
    backgroundColor: COLORS.forest,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  loginBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.white,
  },
  securityRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  securityText: {
    fontSize: 11,
    color: COLORS.slate500,
  },
});
