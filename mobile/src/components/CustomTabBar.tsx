import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Grid2x2, Home, Ticket, User } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, SHADOWS } from '../theme';

const TAB_CONFIG: Record<string, { label: string; Icon: typeof Home }> = {
  HomeTab: { label: 'Beranda', Icon: Home },
  CategoriesTab: { label: 'Kategori', Icon: Grid2x2 },
  VouchersTab: { label: 'Voucher', Icon: Ticket },
  NotificationsTab: { label: 'Info', Icon: Bell },
  AccountTab: { label: 'Akun', Icon: User },
};

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { unreadNotifications } = useAuth();

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 8) },
      ]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name] || { label: route.name, Icon: Home };
          const { Icon, label } = config;
          const isNotif = route.name === 'NotificationsTab';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const { options } = descriptors[route.key];

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              activeOpacity={0.85}
              style={styles.tabItem}
            >
              {isFocused ? (
                <View style={styles.activeOrbWrap}>
                  <View style={styles.activeOrbRing}>
                    <View style={styles.activeOrb}>
                      <Icon size={21} color="#FFFFFF" strokeWidth={2.4} />
                      {isNotif && unreadNotifications > 0 && (
                        <View style={styles.badgeDotOrb}>
                          <Text style={styles.badgeText}>
                            {unreadNotifications > 9 ? '9+' : unreadNotifications}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <Text style={styles.activeLabel}>{label}</Text>
                </View>
              ) : (
                <View style={styles.inactiveWrap}>
                  <View style={styles.iconBox}>
                    <Icon size={21} color={COLORS.slate500} strokeWidth={2} />
                    {isNotif && unreadNotifications > 0 && (
                      <View style={styles.badgeDot}>
                        <Text style={styles.badgeText}>
                          {unreadNotifications > 9 ? '9+' : unreadNotifications}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.inactiveLabel}>{label}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: 'transparent',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    height: 66,
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    ...SHADOWS.lg,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  inactiveWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconBox: { position: 'relative' },
  inactiveLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  activeOrbWrap: {
    alignItems: 'center',
    marginTop: -22,
  },
  activeOrbRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(11,122,75,0.12)',
    ...SHADOWS.md,
  },
  activeOrb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.green,
    marginTop: 2,
  },
  badgeDot: {
    position: 'absolute',
    top: -5,
    right: -7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.rose600,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeDotOrb: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: COLORS.rose600,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderWidth: 1.5,
    borderColor: COLORS.green,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '900',
  },
});
