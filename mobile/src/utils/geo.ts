export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function cleanAreaName(raw: string): string {
  return raw
    .replace(/^(Kota Administrasi|Kota|Kabupaten|Kecamatan|Kec\.|Kelurahan|Kel\.)\s+/i, '')
    .trim();
}

export async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&accept-language=id`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};

    const candidate =
      addr.city_district ||
      addr.suburb ||
      addr.village ||
      addr.town ||
      addr.city ||
      addr.municipality ||
      addr.state_district ||
      addr.county;

    if (typeof candidate === 'string' && candidate.trim()) {
      return cleanAreaName(candidate);
    }
    return null;
  } catch {
    return null;
  }
}
