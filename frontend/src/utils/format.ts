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

export function getOfferFallbackSvg(categorySlug?: string, title?: string): string {
  const isFun = categorySlug === 'fun';
  const bg1 = isFun ? '#4C1D95' : '#065F3B';
  const bg2 = isFun ? '#7C3AED' : '#0B7A4B';
  const label = (title || 'GRATOZ').slice(0, 22).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="600" height="400" fill="url(#g)"/><circle cx="510" cy="70" r="90" fill="white" fill-opacity="0.08"/><circle cx="90" cy="340" r="110" fill="white" fill-opacity="0.06"/><text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="sans-serif" font-weight="800" font-size="28">${isFun ? 'GRATOZ FUN' : 'GRATOZ FOOD'}</text><text x="50%" y="59%" dominant-baseline="middle" text-anchor="middle" fill="white" fill-opacity="0.88" font-family="sans-serif" font-weight="600" font-size="18">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Countdown such as "23:59:59", or "3 hari 04:05:06" for longer periods. */
export function formatCountdown(totalSeconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const days = Math.floor(totalSeconds / 86400);
  const time = `${pad(Math.floor((totalSeconds % 86400) / 3600))}:${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
  return days > 0 ? `${days} hari ${time}` : time;
}
