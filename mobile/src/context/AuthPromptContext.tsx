import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { Compass, Lock, LogIn, ShieldAlert, X } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';

export interface MobileAuthPromptOptions {
  reason?: 'required' | 'expired';
  feature?: string;
  title?: string;
  description?: string;
  onContinue?: () => void;
}

type PromptListener = (options: MobileAuthPromptOptions) => void;
const listeners = new Set<PromptListener>();

export function promptMobileAuth(options: MobileAuthPromptOptions = {}): void {
  listeners.forEach((cb) => cb(options));
}

export function MobileAuthPromptHost({
  navigationRef,
}: {
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>;
}) {
  const [state, setState] = useState<MobileAuthPromptOptions & { visible: boolean }>({
    visible: false,
    reason: 'required',
  });
  const onContinueRef = useRef<(() => void) | undefined>(undefined);
  const lastExpiredShownAtRef = useRef<number>(0);

  const closePrompt = useCallback(() => {
    setState((prev) => ({ ...prev, visible: false }));
    onContinueRef.current = undefined;
  }, []);

  useEffect(() => {
    const handler: PromptListener = (options) => {
      const reason = options.reason ?? 'required';
      const currentRoute = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
      if (currentRoute === 'Auth' || currentRoute === 'StaffLogin') {
        return;
      }
      if (reason === 'expired') {
        const now = Date.now();
        if (now - lastExpiredShownAtRef.current < 2500) {
          return;
        }
        lastExpiredShownAtRef.current = now;
        // Redirect immediately to Beranda (HomeTab), never forcing the user onto the Login screen
        if (navigationRef.isReady()) {
          navigationRef.reset({
            index: 0,
            routes: [
              {
                name: 'MainTabs',
                params: { screen: 'HomeTab' },
              },
            ],
          });
        }
      }
      onContinueRef.current = options.onContinue;
      setState({
        visible: true,
        reason,
        feature: options.feature,
        title: options.title,
        description: options.description,
      });
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [navigationRef]);

  const handleContinueBrowsing = () => {
    const cb = onContinueRef.current;
    closePrompt();
    cb?.();
  };

  const handleGoToLogin = () => {
    closePrompt();
    if (navigationRef.isReady()) {
      navigationRef.navigate('Auth', { initialMode: 'login' });
    }
  };

  const isExpired = state.reason === 'expired';
  const resolvedTitle =
    state.title ||
    (isExpired
      ? 'Sesi Login Anda Telah Berakhir'
      : state.feature
        ? `Masuk untuk ${state.feature}`
        : 'Perlu Masuk Akun GRATOZ');

  const resolvedDesc =
    state.description ||
    (isExpired
      ? 'Sesi aplikasi Anda telah mencapai batas maksimal 1 tahun atau diperbarui di server demi keamanan akun. Anda dapat masuk kembali atau lanjut jelajah promo sebagai tamu.'
      : 'Fitur ini memerlukan akun GRATOZ. Anda tetap bisa lanjut jelajah penawaran gratis dulu atau langsung masuk ke akun Anda.');

  return (
    <Modal
      visible={state.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleContinueBrowsing}
    >
      <Pressable style={styles.backdrop} onPress={handleContinueBrowsing}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View
            style={[
              styles.topBand,
              isExpired ? styles.topBandExpired : styles.topBandRequired,
            ]}
          >
            <TouchableOpacity
              onPress={handleContinueBrowsing}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Tutup"
            >
              <X size={16} color="#64748B" />
            </TouchableOpacity>

            <View style={styles.headerRow}>
              <View
                style={[
                  styles.iconBox,
                  isExpired ? styles.iconBoxExpired : styles.iconBoxRequired,
                ]}
              >
                {isExpired ? (
                  <ShieldAlert size={22} color="#B45309" />
                ) : (
                  <Lock size={20} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <View
                  style={[
                    styles.badgePill,
                    isExpired ? styles.badgeExpired : styles.badgeRequired,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      isExpired ? styles.badgeTextExpired : styles.badgeTextRequired,
                    ]}
                  >
                    {isExpired ? 'SESI KEDALUWARSA' : 'AKSES MEMBER GRATOZ'}
                  </Text>
                </View>
                <Text style={styles.title}>{resolvedTitle}</Text>
              </View>
            </View>
          </View>

          <View style={styles.body}>
            <Text style={styles.desc}>{resolvedDesc}</Text>

            <View style={styles.actionsCol}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handleGoToLogin}
                style={styles.primaryBtn}
              >
                <LogIn size={17} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {isExpired ? 'Masuk Lagi' : 'Masuk ke Akun'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleContinueBrowsing}
                style={styles.secondaryBtn}
              >
                <Compass size={16} color="#475569" />
                <Text style={styles.secondaryBtnText}>Lanjut Jelajah Dulu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topBand: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  topBandExpired: {
    backgroundColor: '#FFFBEB',
  },
  topBandRequired: {
    backgroundColor: '#ECFDF5',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingRight: 28,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxExpired: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  iconBoxRequired: {
    backgroundColor: '#0B7A4B',
  },
  badgePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  badgeExpired: {
    backgroundColor: '#FEF3C7',
  },
  badgeRequired: {
    backgroundColor: '#D1FAE5',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  badgeTextExpired: {
    color: '#92400E',
  },
  badgeTextRequired: {
    color: '#065F3B',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  body: {
    padding: 20,
    gap: 16,
  },
  desc: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
  },
  actionsCol: {
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: '#0B7A4B',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#334155',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
