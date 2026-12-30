import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, ChevronDown, LocateFixed, MapPin, Search } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import { CityPickerModal } from './CityPickerModal';
import { GratozLogo } from './GratozLogo';
import { SearchCommandModal } from './SearchCommandModal';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Exact 1:1 port of AppShell.tsx mobile global header:
 * White sticky bar with GratozLogo mini subtitle="Cari Gratis? Gratoz ajaa!" + compact CityDropdown + circular Bell button
 */
export function MobileGlobalHeader() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { unreadNotifications, isRealtimeActive, locationLabel } = useAuth();
  const [cityOpen, setCityOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, 12) }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
        >
          <GratozLogo mini subtitle="Cari Gratis? Gratoz ajaa!" />
        </TouchableOpacity>

        <View style={styles.rightRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setCityOpen(true)}
            style={styles.cityPill}
          >
            {isRealtimeActive ? (
              <LocateFixed size={12} color={COLORS.green} />
            ) : (
              <MapPin size={12} color={COLORS.green} />
            )}
            <Text numberOfLines={1} style={styles.cityText}>
              {locationLabel}
            </Text>
            <ChevronDown size={12} color={COLORS.slate400} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setSearchOpen(true)}
            style={styles.bellBtn}
            accessibilityLabel="Cari promo, mitra, atau perintah cepat"
          >
            <Search size={17} color={COLORS.slate800} strokeWidth={2.1} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Notifications')}
            style={styles.bellBtn}
          >
            <Bell size={18} color={COLORS.slate800} strokeWidth={2} />
            {unreadNotifications > 0 && <View style={styles.redDot} />}
          </TouchableOpacity>
        </View>
      </View>

      <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} />
      <SearchCommandModal visible={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    maxWidth: 148,
    ...SHADOWS.xs,
  },
  cityText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.slate800,
    flexShrink: 1,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...SHADOWS.xs,
  },
  redDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.rose500,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
