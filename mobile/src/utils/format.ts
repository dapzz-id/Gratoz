import type { ImageSourcePropType } from 'react-native';
import { WEB_ORIGIN } from '../api/client';

export function formatDateId(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeId(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRupiah(amount: number | null | undefined): string {
  const num = Number(amount || 0);
  return 'Rp ' + num.toLocaleString('id-ID');
}

export const LOCAL_IMAGES: Record<string, ImageSourcePropType> = {
  'auth-hero-hd.jpg': require('../../assets/images/auth-hero-hd.jpg'),
  'ayam-geprek.jpg': require('../../assets/images/ayam-geprek.jpg'),
  'biliar-fun.jpg': require('../../assets/images/biliar-fun.jpg'),
  'dimsum-sore.jpg': require('../../assets/images/dimsum-sore.jpg'),
  'es-teh-manis.jpg': require('../../assets/images/es-teh-manis.jpg'),
  'karaoke-fun.jpg': require('../../assets/images/karaoke-fun.jpg'),
  'kopi-susu.jpg': require('../../assets/images/kopi-susu.jpg'),
  'matcha-latte.jpg': require('../../assets/images/matcha-latte.jpg'),
  'member-greeting-dish.png': require('../../assets/images/member-greeting-dish.png'),
  'member-promo-food.jpg': require('../../assets/images/member-promo-food.jpg'),
  'mie-ayam.jpg': require('../../assets/images/mie-ayam.jpg'),
  'spa-lounge.jpg': require('../../assets/images/spa-lounge.jpg'),
  'splash-food.jpg': require('../../assets/images/splash-food.jpg'),
  'staff-mitra-hero.jpg': require('../../assets/images/staff-mitra-hero.jpg'),
  'wahana-fun.jpg': require('../../assets/images/wahana-fun.jpg'),
};

export function resolveImageSource(
  url: string | null | undefined,
  categorySlug?: string
): ImageSourcePropType {
  if (url) {
    const trimmed = url.trim();
    const match = trimmed.match(/\/images\/([^/?#]+)$/);
    if (match && LOCAL_IMAGES[match[1]]) {
      return LOCAL_IMAGES[match[1]];
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return { uri: trimmed };
    }
    if (trimmed.startsWith('/')) {
      return { uri: `${WEB_ORIGIN}${trimmed}` };
    }
  }
  return categorySlug === 'fun'
    ? LOCAL_IMAGES['karaoke-fun.jpg']
    : LOCAL_IMAGES['kopi-susu.jpg'];
}

export function formatBadgeTitle(text: string): string {
  const upper = (text || '').trim().toUpperCase();
  if (upper === 'GRATIS') return 'Gratis';
  if (upper === 'BONUS') return 'Bonus';
  if (upper === 'DISKON') return 'Diskon';
  if (upper === 'PAKET') return 'Paket';
  if (upper === 'UPGRADE') return 'Upgrade';
  return text;
}

/** Countdown such as "23:59:59", or "3 hari 04:05:06" for longer periods. */
export function formatCountdown(totalSeconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const days = Math.floor(totalSeconds / 86400);
  const time = `${pad(Math.floor((totalSeconds % 86400) / 3600))}:${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
  return days > 0 ? `${days} hari ${time}` : time;
}
