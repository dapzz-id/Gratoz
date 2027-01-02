import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

export function FoodGlyph({
  size = 16,
  color = '#FFFFFF',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 3.5V9C6.5 10.7 7.6 11.8 9 12V20.5M4.5 3.5V8.5C4.5 9.9 5.5 11 6.8 11M9 3.5V8.5C9 9.9 8 11 6.7 11M6.75 3.5V9.5"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Ellipse cx="16.5" cy="7.2" rx="2.7" ry="3.7" stroke={color} strokeWidth="2.1" />
      <Path d="M16.5 11V20.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

export function FunDualTicketEmblem({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <SvgLinearGradient id="gratozFunBack" x1="8" y1="6" x2="26" y2="38" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#B855FF" />
          <Stop offset="1" stopColor="#7C22E8" />
        </SvgLinearGradient>
        <SvgLinearGradient id="gratozFunFront" x1="20" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#C46BFF" />
          <Stop offset="0.55" stopColor="#8E2BF5" />
          <Stop offset="1" stopColor="#6516CE" />
        </SvgLinearGradient>
      </Defs>
      <Ellipse cx="24" cy="42.5" rx="13" ry="2.2" fill="#7C3AED" fillOpacity="0.16" />
      <G rotation={-11} origin="18, 24">
        <Rect
          x="8.5"
          y="7"
          width="17.5"
          height="30"
          rx="4.2"
          fill="url(#gratozFunBack)"
          stroke="#6D18D4"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <Path
          d="M 11.5 34.5 Q 17.25 32 23 34.5"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <Circle cx="15.2" cy="24" r="2.2" stroke="#FFFFFF" strokeWidth="1.7" />
        <Path
          d="M 17.4 24 V 16.5 L 21 15.8 V 19.5"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      <G rotation={10} origin="30, 24">
        <Rect
          x="21.5"
          y="8"
          width="17.5"
          height="30"
          rx="4.2"
          fill="url(#gratozFunFront)"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
        <Path
          d="M 24.5 35.5 Q 30.25 33 36 35.5"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <Rect x="26" y="16.2" width="8.5" height="11.2" rx="2" stroke="#FFFFFF" strokeWidth="1.6" />
        <Path
          d="M 30.25 19 L 31.1 21.1 L 33.3 21.3 L 31.6 22.8 L 32.1 25 L 30.25 23.8 L 28.4 25 L 28.9 22.8 L 27.2 21.3 L 29.4 21.1 Z"
          fill="#FFFFFF"
        />
      </G>
    </Svg>
  );
}

export function FunTicketsGlyph({
  size = 16,
  color = '#7C3AED',
  cutoutColor = '#FFFFFF',
}: {
  size?: number;
  color?: string;
  cutoutColor?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <G rotation={-12} origin="14, 16">
        <Rect x="4" y="9" width="17" height="11" rx="2.5" fill={color} fillOpacity="0.65" />
        <Circle cx="4" cy="14.5" r="2" fill={cutoutColor} />
        <Circle cx="21" cy="14.5" r="2" fill={cutoutColor} />
      </G>
      <G rotation={10} origin="18, 17">
        <Rect x="10" y="10" width="18" height="12" rx="2.5" fill={color} />
        <Circle cx="10" cy="16" r="2" fill={cutoutColor} />
        <Circle cx="28" cy="16" r="2" fill={cutoutColor} />
        <Path
          d="M19 13L19.8 14.8L21.7 15L20.3 16.3L20.7 18.2L19 17.2L17.3 18.2L17.7 16.3L16.3 15L18.2 14.8L19 13Z"
          fill={cutoutColor}
        />
      </G>
    </Svg>
  );
}

export function WahanaFerrisGlyph({
  size = 16,
  color = '#B45309',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="10.5" r="6.5" stroke={color} strokeWidth="1.8" />
      <Circle cx="12" cy="10.5" r="1.5" fill={color} />
      <Path d="M12 4V17M5.5 10.5H18.5M7.5 6L16.5 15M16.5 6L7.5 15" stroke={color} strokeWidth="1.3" />
      <Path
        d="M8.5 21L12 12L15.5 21M7 21H17"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SpaLotusGlyph({
  size = 16,
  color = '#0F766E',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4C10 7.2 9.5 10.5 12 14.5C14.5 10.5 14 7.2 12 4Z"
        fill={color}
        fillOpacity="0.25"
        stroke={color}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <Path d="M5 9C6.2 13 8.8 15.5 12 15.5C9.8 12.2 7.5 10 5 9Z" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
      <Path d="M19 9C17.8 13 15.2 15.5 12 15.5C14.2 12.2 16.5 10 19 9Z" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
      <Path d="M4 18.5C7 17.2 17 17.2 20 18.5" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Exact 1:1 port of BlueprintCategoryIcon from frontend/src/components/CategoryIcon.tsx
 */
export function BlueprintCategoryIcon({
  slug,
  size = 34,
}: {
  slug: string;
  size?: number;
}) {
  if (slug === 'food') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path d="M23 18L31.5 7.5" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
        <Path d="M25.5 18.5L34.5 11" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        <Path d="M10.5 19.5C10.5 14 14.8 11 20 11C25.2 11 29.5 14 29.5 19.5H10.5Z" fill="#FDE047" />
        <Path
          d="M13 17.5C15 14.5 18 14.2 21 16.5C23.2 14.5 26 14.8 27.5 17.5"
          stroke="#F59E0B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <Circle cx="16.5" cy="15" r="1.4" fill="#16A34A" />
        <Circle cx="22.5" cy="14" r="1.2" fill="#16A34A" />
        <Path d="M7 19.5H33C32.4 27.2 27.2 31.8 20 31.8C12.8 31.8 7.6 27.2 7 19.5Z" fill="#0B7A4B" />
        <Path d="M7 19.5H33V21.5H7V19.5Z" fill="#065F3B" />
        <Rect x="14.5" y="31.2" width="11" height="2.8" rx="1.4" fill="#044B2F" />
        <Path
          d="M11.5 23.2C12.1 26.2 14.2 28.1 17 28.8"
          stroke="#34D399"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity={0.7}
        />
      </Svg>
    );
  }

  if (slug === 'fun') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M12.5 13H27.5C31.8 13 35.1 17.5 35.8 24.4C36.2 28.4 33.8 31 30.8 30.4C29 30 27.4 28.2 26.2 26.5H13.8C12.6 28.2 11 30 9.2 30.4C6.2 31 3.8 28.4 4.2 24.4C4.9 17.5 8.2 13 12.5 13Z"
          fill="#F5B700"
          stroke="#D97706"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <Path d="M13 17.5V23.5M10 20.5H16" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        <Circle cx="27" cy="18.2" r="1.7" fill="#FFFFFF" />
        <Circle cx="30" cy="20.7" r="1.7" fill="#0B7A4B" />
        <Circle cx="24" cy="20.7" r="1.7" fill="#EF4444" />
        <Circle cx="27" cy="23.2" r="1.7" fill="#FFFFFF" />
        <Path d="M12 15.2H28" stroke="#FEF08A" strokeWidth="1.2" strokeLinecap="round" opacity={0.8} />
      </Svg>
    );
  }

  if (slug === 'care') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M20 33.5C20 33.5 6.5 25.2 6.5 15.2C6.5 10.6 10.1 7.2 14.5 7.2C17.2 7.2 19 8.7 20 10.4C21 8.7 22.8 7.2 25.5 7.2C29.9 7.2 33.5 10.6 33.5 15.2C33.5 25.2 20 33.5 20 33.5Z"
          fill="#EF4444"
        />
        <Path d="M14.5 10C11.8 10 9.6 12 9.4 14.6" stroke="#FCA5A5" strokeWidth="1.8" strokeLinecap="round" />
        <Path d="M20 15V25M15 20H25" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      </Svg>
    );
  }

  if (slug === 'daily') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path d="M13 17.5L17.2 9.5M27 17.5L22.8 9.5" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
        <Rect x="6" y="16.5" width="28" height="4.2" rx="2.1" fill="#F59E0B" />
        <Path
          d="M8.5 20.5H31.5L29 31.2C28.7 32.5 27.6 33.4 26.2 33.4H13.8C12.4 33.4 11.3 32.5 11 31.2L8.5 20.5Z"
          fill="#F5B700"
        />
        <Path d="M14.5 23.5V30M20 23.5V30M25.5 23.5V30" stroke="#FFFBEB" strokeWidth="2.4" strokeLinecap="round" />
      </Svg>
    );
  }

  if (slug === 'services') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M27.8 9.2C25 8.5 22 9.6 20.3 12C19 13.8 18.8 16.1 19.6 18.1L8.8 28.9C7.5 30.2 7.5 32.3 8.8 33.6C10.1 34.9 12.2 34.9 13.5 33.6L24.3 22.8C26.3 23.6 28.6 23.4 30.4 22.1C32.8 20.4 33.9 17.4 33.2 14.6L28.7 19.1L24.4 18L23.3 13.7L27.8 9.2Z"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <Circle cx="11.4" cy="31" r="1.4" fill="#FFFBEB" />
      </Svg>
    );
  }

  if (slug === 'travel') {
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M33.2 7.2C34.1 8.1 33.5 10.6 31.4 12.7L26.2 17.9L29.6 32.6C29.8 33.3 29.6 33.9 29.1 34.3L27.1 35.8C26.6 36.2 25.8 35.9 25.5 35.3L20.1 24.1L14.9 29.3L15.7 33.8C15.8 34.3 15.6 34.8 15.2 35.1L13.7 36.2C13.2 36.6 12.5 36.4 12.2 35.8L9.6 30.9L4.7 28.3C4.1 28 3.9 27.3 4.3 26.8L5.4 25.3C5.7 24.9 6.2 24.7 6.7 24.8L11.2 25.6L16.4 20.4L5.2 15C4.6 14.7 4.3 13.9 4.7 13.4L6.2 11.4C6.6 10.9 7.2 10.7 7.9 10.9L22.6 14.3L27.8 9.1C29.9 7 32.3 6.4 33.2 7.2Z"
          fill="#0B8F63"
        />
        <Path d="M27.8 9.1L16.4 20.4" stroke="#6EE7B7" strokeWidth="1.2" strokeLinecap="round" opacity={0.6} />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path d="M11 20.5V27.2C11 29.8 15 32 20 32C25 32 29 29.8 29 27.2V20.5L20 24.8L11 20.5Z" fill="#065F3B" />
      <Path
        d="M20 9L36 16.5L20 24L4 16.5L20 9Z"
        fill="#0D9460"
        stroke="#044B2F"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <Path
        d="M20 16.5L31.5 19V27"
        stroke="#F5B700"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="31.5" cy="27.8" r="2.2" fill="#F5B700" />
      <Circle cx="20" cy="16.5" r="2" fill="#FDE047" />
    </Svg>
  );
}

export function CategoryIcon({
  slug,
  iconKey,
  size = 40,
}: {
  slug?: string;
  iconKey?: string;
  size?: number;
  color?: string;
}) {
  const key = slug || iconKey || 'food';
  if (key === 'food' || key === 'utensils') {
    return (
      <LinearGradient
        colors={['#10935B', '#0B7A4B']}
        style={{
          width: size,
          height: size,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <FoodGlyph size={Math.round(size * 0.56)} color="#FFFFFF" />
      </LinearGradient>
    );
  }
  if (key === 'fun' || key === 'ticket') {
    return <FunDualTicketEmblem size={size} />;
  }
  return <BlueprintCategoryIcon slug={key} size={size} />;
}

/**
 * Exact 1:1 port of StorefrontPartnerEmblem from frontend/src/pages/HomePage.tsx
 */
export function StorefrontPartnerEmblem({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Ellipse cx="32" cy="56" rx="23" ry="3.2" fill="#0B7A4B" fillOpacity="0.14" />
      <Rect x="11" y="26" width="42" height="27" rx="2.5" fill="#FFFFFF" stroke="#085C3A" strokeWidth="2.4" />
      <Rect x="8" y="51.5" width="48" height="4" rx="2" fill="#0B7A4B" />
      <Rect x="16.5" y="34" width="13" height="18.5" rx="1.5" fill="#0D8A54" stroke="#064E31" strokeWidth="2" />
      <Rect x="19" y="36.5" width="8" height="6.5" rx="0.8" fill="#B8F0D2" />
      <Circle cx="26.5" cy="46" r="1.2" fill="#FDE047" />
      <Rect x="34" y="34" width="13.5" height="12" rx="1.5" fill="#D6F5E3" stroke="#064E31" strokeWidth="2" />
      <Path d="M37 44L41.5 36" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity={0.85} />
      <Path d="M41.5 44L44.5 38.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity={0.7} />
      <Rect x="32.5" y="45.5" width="16.5" height="2.6" rx="1.2" fill="#0B7A4B" />
      <Path d="M13 11H51L56.5 23.5H7.5L13 11Z" fill="#FFFDF5" stroke="#085C3A" strokeWidth="2.2" strokeLinejoin="round" />
      <Path d="M13 11H20.8L16.5 23.5H7.5L13 11Z" fill="#F5B700" />
      <Path d="M20.8 11H28.3L26 23.5H16.5L20.8 11Z" fill="#0D8A54" />
      <Path d="M28.3 11H35.7L38 23.5H26L28.3 11Z" fill="#FFFFFF" />
      <Path d="M35.7 11H43.2L47.5 23.5H38L35.7 11Z" fill="#F5B700" />
      <Path d="M43.2 11H51L56.5 23.5H47.5L43.2 11Z" fill="#0D8A54" />
      <Path d="M13 11H51L56.5 23.5H7.5L13 11Z" stroke="#085C3A" strokeWidth="2.2" strokeLinejoin="round" />
      <Path d="M7.5 23.5H16.5V26C16.5 28.5 14.5 30 12 30C9.5 30 7.5 28.5 7.5 26V23.5Z" fill="#F5B700" stroke="#085C3A" strokeWidth="2" />
      <Path d="M16.5 23.5H26V26C26 28.5 23.9 30 21.25 30C18.6 30 16.5 28.5 16.5 26V23.5Z" fill="#0D8A54" stroke="#085C3A" strokeWidth="2" />
      <Path d="M26 23.5H38V26C38 28.5 35.3 30 32 30C28.7 30 26 28.5 26 26V23.5Z" fill="#FFFFFF" stroke="#085C3A" strokeWidth="2" />
      <Path d="M38 23.5H47.5V26C47.5 28.5 45.4 30 42.75 30C40.1 30 38 28.5 38 26V23.5Z" fill="#F5B700" stroke="#085C3A" strokeWidth="2" />
      <Path d="M47.5 23.5H56.5V26C56.5 28.5 54.5 30 52 30C49.5 30 47.5 28.5 47.5 26V23.5Z" fill="#0D8A54" stroke="#085C3A" strokeWidth="2" />
    </Svg>
  );
}

/**
 * Exact 1:1 port of CalendarComingSoonEmblem from frontend/src/pages/CategoriesPage.tsx
 */
export function CalendarComingSoonEmblem({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect x="6" y="10" width="36" height="32" rx="6" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="2.4" />
      <Path d="M6 16C6 12.7 8.7 10 12 10H36C39.3 10 42 12.7 42 16V19.5H6V16Z" fill="#0B7A4B" />
      <Rect x="14" y="6" width="4" height="8" rx="2" fill="#F5B700" stroke="#065F3B" strokeWidth="1.4" />
      <Rect x="30" y="6" width="4" height="8" rx="2" fill="#F5B700" stroke="#065F3B" strokeWidth="1.4" />
      <Rect x="12.5" y="25" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <Rect x="21.5" y="25" width="5" height="4.5" rx="1.2" fill="#F5B700" />
      <Rect x="30.5" y="25" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <Rect x="12.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.4" />
      <Rect x="21.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.85" />
      <Rect x="30.5" y="32.5" width="5" height="4.5" rx="1.2" fill="#0B7A4B" fillOpacity="0.4" />
    </Svg>
  );
}

/**
 * Exact 1:1 port of GratozSmileWordmark from AuthPage / HomePage / AccountPage / FavoritesPage
 */
export function GratozSmileWordmark({
  size = 'md',
  hideTagline = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  hideTagline?: boolean;
}) {
  const fontSize = size === 'sm' ? 19 : size === 'lg' ? 30 : 23;
  const curveW = size === 'sm' ? 68 : size === 'lg' ? 110 : 78;
  const curveH = size === 'sm' ? 8 : size === 'lg' ? 12 : 9;

  return (
    <View style={{ alignItems: hideTagline ? 'center' : 'flex-start' }}>
      <View style={{ alignItems: 'center' }}>
        <Text style={[styles.smileWord, { fontSize }]}>GRATOZ</Text>
        <Svg width={curveW} height={curveH} viewBox="0 0 110 14" fill="none" style={{ marginTop: -3 }}>
          <Path
            d="M12 3C34 12.5 76 12.5 98 3"
            stroke="#F5B700"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
        </Svg>
      </View>
      {!hideTagline && (
        <Text style={styles.smileTagline}>Pengen Gratis, buka Gratoz</Text>
      )}
    </View>
  );
}

/**
 * Exact 1:1 port of OtpPhoneIllustration from AuthPage.tsx
 */
export function OtpPhoneIllustration({ width = 148, height = 124 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 172 146" fill="none">
      <Circle cx="88" cy="76" r="50" fill="#FFF4C4" fillOpacity="0.85" />
      <Ellipse cx="94" cy="134" rx="44" ry="5.5" fill="#0B7A4B" fillOpacity="0.16" />
      <Path d="M56 126C36 122 22 108 18 92C36 96 50 108 56 126Z" fill="#52B768" />
      <Path d="M60 128C44 114 36 96 36 80C50 92 58 110 60 128Z" fill="#2F9E4F" />
      <Path d="M124 124C144 118 158 102 162 84C144 90 130 104 124 124Z" fill="#52B768" />
      <Path d="M120 126C136 112 144 94 142 78C128 92 120 108 120 126Z" fill="#2F9E4F" />
      <G x={52} y={10} rotation={-11} origin="38, 60">
        <Rect x="6" y="4" width="66" height="114" rx="14" fill="#044B2F" />
        <Rect x="10" y="8" width="58" height="106" rx="11" fill="#F0FAF5" stroke="#0E9F6E" strokeWidth="1.5" />
        <Rect x="29" y="12" width="20" height="4" rx="2" fill="#044B2F" />
        <Circle cx="39" cy="62" r="24" fill="#FFFFFF" />
        <Path d="M17 58L39 42L61 58V92C61 95 59 97 56 97H22C19 97 17 95 17 92V58Z" fill="#F5B700" />
        <Path d="M19 59L39 46L59 59H19Z" fill="#38BDF8" fillOpacity="0.8" />
        <Rect x="20" y="54" width="38" height="18" rx="4" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="1.4" />
        <Rect x="23" y="57" width="32" height="12" rx="2.5" fill="#0B7A4B" />
        <SvgText
          x="39"
          y="66"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="7.5"
          fontWeight="800"
        >
          123456
        </SvgText>
        <Path d="M17 61L39 78L61 61V92C61 95 59 97 56 97H22C19 97 17 95 17 92V61Z" fill="#FBBF24" />
        <Path d="M17 94L39 76L61 94" stroke="#EAB308" strokeWidth="1.6" />
        <Path d="M17 61L39 78L61 61" stroke="#FEF08A" strokeWidth="1.5" />
      </G>
      <Path d="M40 50L46 56" stroke="#F5B700" strokeWidth="2.8" strokeLinecap="round" />
      <Path d="M35 61L43 63" stroke="#F5B700" strokeWidth="2.8" strokeLinecap="round" />
      <Path d="M48 44L50 51" stroke="#F5B700" strokeWidth="2.6" strokeLinecap="round" />
      <G x={106} y={22}>
        <Rect x="0" y="0" width="52" height="27" rx="13.5" fill="#FFD23F" />
        <Path d="M18 24L13 33L26 25Z" fill="#FFD23F" />
        <SvgText x="26" y="18" textAnchor="middle" fill="#044B2F" fontSize="13.5" fontWeight="900">
          OTP
        </SvgText>
      </G>
    </Svg>
  );
}

export function GoogleIconSvg({ size = 17 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.28A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.09Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </Svg>
  );
}

export function FacebookIconSvg({ size = 17 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#1877F2"
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"
      />
    </Svg>
  );
}

export function MicrosoftIconSvg({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 21 21">
      <Rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <Rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <Rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <Rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </Svg>
  );
}

export function GithubIconSvg({ size = 17 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#181717"
        d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  smileWord: {
    fontWeight: '900',
    color: '#044B2F',
    letterSpacing: -0.6,
    lineHeight: 28,
  },
  smileTagline: {
    fontSize: 9,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 1,
    paddingLeft: 1,
  },
});
