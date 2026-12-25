import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS } from '../theme';

interface GratozLogoProps {
  dark?: boolean;
  subtitle?: string;
  compact?: boolean;
  mini?: boolean;
  hero?: boolean;
}

export function GratozLogo({
  dark = false,
  subtitle,
  compact = false,
  mini = false,
  hero = false,
}: GratozLogoProps) {
  const size = hero ? 44 : mini ? 30 : compact ? 32 : 38;
  const fontSize = hero ? 30 : mini ? 16 : compact ? 18 : 22;

  return (
    <View style={[styles.row, { gap: hero ? 12 : mini ? 8 : 10 }]}>
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        {dark ? (
          <>
            <Path
              d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C11.3 5.6 4.5 12.4 4.5 20.8C4.5 29.2 11.3 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C15.7 28.1 12.4 24.8 12.4 20.8C12.4 16.8 15.7 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
              fill="#10B981"
            />
            <Path
              d="M31.6 11.4C28.8 7.9 24.5 5.6 19.7 5.6C16.1 5.6 12.8 6.9 10.2 9.1L15.6 14.8C16.8 14 18.2 13.5 19.7 13.5C21.9 13.5 23.9 14.5 25.2 16.2L31.6 11.4Z"
              fill="#6EE7B7"
            />
            <Path
              d="M9.6 31.9C12.3 34.5 15.8 36 19.7 36C24.7 36 29.2 33.5 31.9 29.8L25.4 25.1C24.1 26.9 22 28.1 19.7 28.1C17.8 28.1 16.1 27.4 14.8 26.2L9.6 31.9Z"
              fill={COLORS.gold}
            />
          </>
        ) : (
          <>
            <Defs>
              <LinearGradient id="gratozGTeal" x1="6" y1="6" x2="28" y2="34" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#0D9460" />
                <Stop offset="1" stopColor="#045838" />
              </LinearGradient>
              <LinearGradient id="gratozGGold" x1="20" y1="18" x2="36" y2="33" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFD23F" />
                <Stop offset="1" stopColor="#F5A600" />
              </LinearGradient>
            </Defs>
            <Path
              d="M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z"
              fill="url(#gratozGTeal)"
            />
            <Path
              d="M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2C19.5 23.6 19 23 19 22.3V19.5C19 18.8 19.5 18.2 20.2 18.2Z"
              fill="url(#gratozGGold)"
            />
          </>
        )}
      </Svg>
      <View style={styles.textCol}>
        <View style={styles.wordRow}>
          <Text
            style={[
              styles.wordmark,
              { fontSize, color: dark ? '#FFFFFF' : COLORS.greenDark },
            ]}
          >
            GRATOZ
          </Text>
          {!dark && <Text style={styles.reg}>®</Text>}
        </View>
        {!!subtitle && (
          <Text
            style={[
              styles.subtitle,
              {
                fontSize: mini ? 9 : 11,
                color: dark ? '#D1FAE5' : COLORS.slate600,
              },
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textCol: {
    justifyContent: 'center',
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  wordmark: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  reg: {
    fontSize: 8,
    fontWeight: '700',
    color: 'rgba(6,95,59,0.7)',
    marginTop: 2,
    marginLeft: 1,
  },
  subtitle: {
    fontWeight: '600',
    marginTop: 1,
  },
});
