import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import {
  Briefcase,
  CalendarDays,
  HeartPulse,
  Plane,
  ShoppingBag,
  Sparkles,
  Ticket,
  Utensils,
  Wrench,
} from 'lucide-react-native';

export function FoodGlyph({ size = 16, color = '#0B7A4B' }: { size?: number; color?: string }) {
  return <Utensils size={size} color={color} strokeWidth={2.2} />;
}

export function FunTicketsGlyph({
  size = 16,
  color = '#7C3AED',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="6" width="20" height="12" rx="3" fill={color} />
      <Path
        d="M8 6V18M16 6V18"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeDasharray="2 2"
      />
    </Svg>
  );
}

export function CategoryIcon({
  iconKey,
  size = 20,
  color = '#0B7A4B',
}: {
  iconKey: string;
  size?: number;
  color?: string;
}) {
  switch (iconKey) {
    case 'utensils':
    case 'food':
      return <Utensils size={size} color={color} />;
    case 'ticket':
    case 'fun':
      return <Ticket size={size} color={color} />;
    case 'shopping-bag':
    case 'daily':
      return <ShoppingBag size={size} color={color} />;
    case 'heart-pulse':
    case 'care':
      return <HeartPulse size={size} color={color} />;
    case 'plane':
    case 'travel':
      return <Plane size={size} color={color} />;
    case 'wrench':
    case 'services':
      return <Wrench size={size} color={color} />;
    case 'calendar':
    case 'learn':
    case 'events':
      return <CalendarDays size={size} color={color} />;
    case 'briefcase':
      return <Briefcase size={size} color={color} />;
    default:
      return <Sparkles size={size} color={color} />;
  }
}
