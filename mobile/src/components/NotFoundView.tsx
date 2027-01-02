import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Home, SearchX } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';

export function NotFoundView() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        { paddingTop: Math.max(insets.top + 16, 28), paddingBottom: Math.max(insets.bottom + 16, 24) },
      ]}
    >
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <SearchX size={34} color={COLORS.slate500} />
        </View>
        <Text style={styles.code}>ERROR 404</Text>
        <Text style={styles.title}>Halaman Tidak Ditemukan</Text>
        <Text style={styles.subtitle}>
          Maaf, halaman yang Anda cari tidak tersedia, sudah dipindahkan, atau tautannya tidak valid.
        </Text>

        <TouchableOpacity
          onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
          style={styles.primaryBtn}
          activeOpacity={0.85}
        >
          <Home size={16} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Kembali ke Beranda</Text>
        </TouchableOpacity>

        {navigation.canGoBack() ? (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.secondaryBtn}
            activeOpacity={0.8}
          >
            <ArrowLeft size={15} color={COLORS.slate700} />
            <Text style={styles.secondaryBtnText}>Halaman Sebelumnya</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7FAF8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.sm,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  code: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: COLORS.slate400,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.slate900,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 6,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: COLORS.forest,
    paddingVertical: 13,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingVertical: 11,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    color: COLORS.slate700,
    fontSize: 13,
    fontWeight: '700',
  },
});
