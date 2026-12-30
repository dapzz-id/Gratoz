import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Grid2x2, Heart, Home, Ticket, User } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../theme';

/**
 * Exact 1:1 port of AppShell.tsx mobile bottom navigation:
 * 5 tabs: Beranda, Kategori, Voucher, Favorit, Akun
 * Symmetrical SVG curved notch inside rounded [22px] white pill + rising emerald gradient orb!
 */
const TAB_CONFIG: Record<string, { label: string; Icon: typeof Home }> = {
  HomeTab: { label: 'Beranda', Icon: Home },
  CategoriesTab: { label: 'Kategori', Icon: Grid2x2 },
  VouchersTab: { label: 'Voucher', Icon: Ticket },
  FavoritesTab: { label: 'Favorit', Icon: Heart },
  AccountTab: { label: 'Akun', Icon: User },
};

const BAR_HEIGHT = 62;
const SIDE_PAD = 22;
const NOTCH_W = 84;
const ORB_OVERHANG = 24;
const CORNER_R = 22;
/** Android 3-button navigation is ~48dp tall; gesture navigation stays below this. */
const BUTTON_NAV_MIN_INSET = 40;

function getBottomOffset(bottomInset: number) {
  // Android insets end exactly at the system buttons, so keep a visible gap above them.
  return Platform.OS === 'android' ? bottomInset + 10 : Math.max(bottomInset, 8);
}

/** Bottom padding a tab screen needs so its last item clears the floating tab bar. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return getBottomOffset(insets.bottom) + BAR_HEIGHT + ORB_OVERHANG + 16;
}

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const orbRise = useRef(new Animated.Value(1)).current;

  const activeIndex = state.index;
  const activeRoute = state.routes[activeIndex];
  const ActiveIcon = (TAB_CONFIG[activeRoute?.name]?.Icon) || Home;

  useEffect(() => {
    orbRise.setValue(0);
    Animated.spring(orbRise, {
      toValue: 1,
      friction: 6,
      tension: 110,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, orbRise]);

  const onLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const innerW = Math.max(0, barWidth - SIDE_PAD * 2);
  const slotW = innerW / 5;
  const centerX = SIDE_PAD + slotW * activeIndex + slotW / 2;

  // Build full-width SVG pill background with smooth curved notch centered at centerX
  // The notch bottom always sits under the orb; near a corner only the outer slope gets steeper.
  const r = CORNER_R;
  const nMid = centerX;
  const nLeft = Math.max(r, nMid - NOTCH_W / 2);
  const nRight = Math.min(barWidth - r, nMid + NOTCH_W / 2);
  const leftCtrl = (nMid - nLeft) * 0.27;
  const rightCtrl = (nRight - nMid) * 0.27;

  const pillPath =
    barWidth > 120
      ? [
          `M ${r} 0.5`,
          `L ${nLeft} 0.5`,
          `C ${nLeft + leftCtrl} 0.5, ${nLeft + leftCtrl} 31.5, ${nMid} 31.5`,
          `C ${nRight - rightCtrl} 31.5, ${nRight - rightCtrl} 0.5, ${nRight} 0.5`,
          `L ${barWidth - r} 0.5`,
          `A ${r} ${r} 0 0 1 ${barWidth - 0.5} ${r}`,
          `L ${barWidth - 0.5} ${BAR_HEIGHT - r}`,
          `A ${r} ${r} 0 0 1 ${barWidth - r} ${BAR_HEIGHT - 0.5}`,
          `L ${r} ${BAR_HEIGHT - 0.5}`,
          `A ${r} ${r} 0 0 1 0.5 ${BAR_HEIGHT - r}`,
          `L 0.5 ${r}`,
          `A ${r} ${r} 0 0 1 ${r} 0.5`,
          'Z',
        ].join(' ')
      : '';

  const orbTranslateY = orbRise.interpolate({
    inputRange: [0, 1],
    outputRange: [26, 0],
  });
  const orbScale = orbRise.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.55, 1.06, 1],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          paddingBottom: getBottomOffset(insets.bottom),
          paddingLeft: 12 + insets.left,
          paddingRight: 12 + insets.right,
        },
      ]}
    >
      {/* Solid strip so page content does not show through the Android system buttons */}
      {Platform.OS === 'android' && insets.bottom >= BUTTON_NAV_MIN_INSET && (
        <View pointerEvents="none" style={[styles.systemNavStrip, { height: insets.bottom }]} />
      )}
      <View onLayout={onLayout} style={styles.barContainer}>
        {/* Layer 1: White Pill with Symmetrical Curved SVG Notch */}
        {barWidth > 120 ? (
          <Svg
            width={barWidth}
            height={BAR_HEIGHT}
            viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
            style={StyleSheet.absoluteFill}
          >
            <Path
              d={pillPath}
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeOpacity={0.9}
              strokeWidth={1}
            />
          </Svg>
        ) : (
          <View style={styles.fallbackPill} />
        )}

        {/* Layer 2: Floating Emerald Gradient Orb Rising Into Notch */}
        {barWidth > 120 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.orbOuter,
              {
                left: centerX - 27,
                transform: [{ translateY: orbTranslateY }, { scale: orbScale }],
              },
            ]}
          >
            <LinearGradient
              colors={['#10B981', '#0B7A4B', '#065F3B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.orbGradient}
            >
              <ActiveIcon size={20} color="#FFFFFF" strokeWidth={2.3} />
            </LinearGradient>
          </Animated.View>
        )}

        {/* Layer 3: 5 Evenly Spaced Tab Items */}
        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const config = TAB_CONFIG[route.name] || { label: route.name, Icon: Home };
            const { Icon, label } = config;
            const { options } = descriptors[route.key];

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
                <View style={[styles.iconSlot, isFocused && { opacity: 0 }]}>
                  <Icon size={20} color="#94A3B8" strokeWidth={2} />
                </View>
                <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 22,
  },
  systemNavStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
  },
  barContainer: {
    height: BAR_HEIGHT,
    width: '100%',
    position: 'relative',
    ...SHADOWS.lg,
  },
  fallbackPill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orbOuter: {
    position: 'absolute',
    top: -ORB_OVERHANG,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    padding: 4,
    zIndex: 10,
    shadowColor: '#0B7A4B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 8,
  },
  orbGradient: {
    flex: 1,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: SIDE_PAD,
    zIndex: 20,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconSlot: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabLabelActive: {
    fontWeight: '800',
    color: COLORS.green,
  },
});
