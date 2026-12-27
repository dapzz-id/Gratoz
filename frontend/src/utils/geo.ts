export type RoadClassType = 'tol' | 'jalan_raya' | 'jalan_penghubung' | 'jalan_kecil';

export interface RoadSegment {
  roadName: string;
  roadType: RoadClassType;
  roadTypeLabel: string;
  distanceKm: number;
  distanceM: number;
}

export interface RouteBreakdown {
  tolKm: number;
  jalanRayaKm: number;
  jalanPenghubungKm: number;
  jalanKecilKm: number;
}

export interface RouteOption {
  id: string;
  label: string;
  summary: string;
  usesToll: boolean;
  coordinates: [number, number][]; // [lat, lng]
  distanceKm: number;
  durationMinutes: number;
  segments: RoadSegment[];
  breakdown: RouteBreakdown;
  isFallback: boolean;
}

export type RoutePreference = 'fastest_car' | 'non_toll' | 'foot';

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

export interface GeocodeResult {
  displayName: string;
  shortLabel: string;
  subtitle: string;
  lat: number;
  lng: number;
}

export interface ReverseGeocodeDetail {
  shortLabel: string;
  subtitle: string;
}

interface NominatimAddress {
  amenity?: string;
  shop?: string;
  building?: string;
  tourism?: string;
  leisure?: string;
  road?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  suburb?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  state_district?: string;
  county?: string;
  state?: string;
}

function formatGeocodeLabels(
  addr: NominatimAddress | undefined,
  displayName: string | undefined,
  nameHint?: string
): { shortLabel: string; subtitle: string } {
  const a = addr || {};
  const primaryRaw =
    (typeof nameHint === 'string' && nameHint.trim()) ||
    a.amenity ||
    a.shop ||
    a.building ||
    a.tourism ||
    a.leisure ||
    a.neighbourhood ||
    a.suburb ||
    a.city_district ||
    a.village ||
    a.town ||
    a.city ||
    a.municipality ||
    a.county ||
    a.road ||
    (typeof displayName === 'string' ? displayName.split(',')[0] : '');

  const shortLabel = cleanAreaName(primaryRaw || 'Lokasi Peta') || 'Lokasi Peta';

  const subtitleParts: string[] = [];
  const candidates = [
    a.road,
    a.suburb || a.city_district || a.village,
    a.city || a.town || a.municipality || a.county,
    a.state,
  ];
  for (const part of candidates) {
    if (typeof part !== 'string') continue;
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.toLowerCase() === shortLabel.toLowerCase()) continue;
    if (cleanAreaName(trimmed).toLowerCase() === shortLabel.toLowerCase()) continue;
    if (!subtitleParts.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      subtitleParts.push(trimmed);
    }
  }

  const subtitle =
    subtitleParts.length > 0
      ? subtitleParts.join(', ')
      : typeof displayName === 'string'
      ? displayName
      : '';

  return { shortLabel, subtitle };
}

export async function searchGeocodeLocation(query: string): Promise<GeocodeResult[]> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      q: cleanQuery,
      countrycodes: 'id',
      limit: '6',
      'accept-language': 'id',
      addressdetails: '1',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      lat: string;
      lon: string;
      name?: string;
      display_name?: string;
      address?: NominatimAddress;
    }>;

    if (!Array.isArray(data)) return [];
    const results: GeocodeResult[] = [];
    for (const item of data) {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const { shortLabel, subtitle } = formatGeocodeLabels(
        item.address,
        item.display_name,
        item.name
      );
      results.push({
        displayName: item.display_name || shortLabel,
        shortLabel,
        subtitle,
        lat,
        lng,
      });
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function reverseGeocodeDetailed(
  lat: number,
  lng: number
): Promise<ReverseGeocodeDetail | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1&accept-language=id`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: NominatimAddress;
    };
    if (!data?.address && !data?.display_name) return null;
    return formatGeocodeLabels(data.address, data.display_name, data.name);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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

function classifyRoad(
  name: string,
  ref: string | null | undefined,
  distanceM: number,
  durationS: number,
  preference: RoutePreference
): { type: RoadClassType; label: string } {
  const lower = name.toLowerCase();
  const speedKmh = durationS > 0 ? (distanceM / durationS) * 3.6 : 0;

  // 1. Jalan Tol
  if (
    preference === 'fastest_car' &&
    (lower.includes('tol ') ||
      lower.startsWith('tol') ||
      lower.includes('jalan tol') ||
      lower.includes('simpang susun') ||
      lower.includes('cikampek') ||
      lower.includes('jagorawi') ||
      lower.includes('becakayu') ||
      lower.includes('lingkar dalam') ||
      lower.includes('lingkar luar') ||
      lower.includes('jorr') ||
      speedKmh >= 58)
  ) {
    return { type: 'tol', label: 'Jalan Tol' };
  }

  // 2. Jalan Kecil / Gang / Akses
  if (
    !name.trim() ||
    lower.includes('gang') ||
    lower.includes('gg.') ||
    lower.includes('lorong') ||
    lower.includes('komplek') ||
    lower.includes('perumahan') ||
    lower.includes('blok ') ||
    (preference === 'foot' && speedKmh < 6 && !lower.includes('raya')) ||
    (distanceM < 180 && !ref && !lower.includes('raya') && !lower.includes('ahmad yani') && !lower.includes('juanda'))
  ) {
    return { type: 'jalan_kecil', label: 'Jalan Kecil / Gang' };
  }

  // 3. Jalan Raya / Arteri Utama
  if (
    ref ||
    lower.includes('raya') ||
    lower.includes('jenderal') ||
    lower.includes('jend.') ||
    lower.includes('ahmad yani') ||
    lower.includes('noer ali') ||
    lower.includes('kalimalang') ||
    lower.includes('juanda') ||
    lower.includes('haryono') ||
    lower.includes('sudirman') ||
    lower.includes('gatot subroto') ||
    lower.includes('basuki rahmat') ||
    lower.includes('boulevard') ||
    lower.includes('kemang') ||
    speedKmh >= 34
  ) {
    return { type: 'jalan_raya', label: 'Jalan Raya' };
  }

  // 4. Jalan Penghubung / Kolektor
  return { type: 'jalan_penghubung', label: 'Jalan Penghubung' };
}

interface RawOsrmStep {
  name?: string;
  ref?: string | null;
  distance?: number;
  duration?: number;
}

interface RawOsrmRoute {
  distance?: number;
  duration?: number;
  geometry: { coordinates: [number, number][] };
  legs?: Array<{ summary?: string; steps?: RawOsrmStep[] }>;
}

function buildRouteOption(
  raw: RawOsrmRoute,
  id: string,
  label: string,
  preference: RoutePreference
): RouteOption {
  const coords: [number, number][] = raw.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
  const rawSteps = raw.legs?.[0]?.steps || [];

  // Group consecutive identical road names & merge tiny unnamed micro-steps cleanly
  const grouped: RoadSegment[] = [];
  for (const s of rawSteps) {
    const distM = Math.round(s.distance || 0);
    if (distM <= 2) continue;

    const rawName = (s.name || '').trim();
    const { type, label: typeLabel } = classifyRoad(
      rawName,
      s.ref,
      distM,
      s.duration || 0,
      preference
    );

    const displayName = rawName || (preference === 'foot' ? 'Jalur Pejalan Kaki / Jalan Kecil' : 'Jalan Akses Lingkungan');

    const last = grouped[grouped.length - 1];
    if (last && last.roadName === displayName && last.roadType === type) {
      last.distanceM += distM;
      last.distanceKm = Number((last.distanceM / 1000).toFixed(2));
    } else {
      grouped.push({
        roadName: displayName,
        roadType: type,
        roadTypeLabel: typeLabel,
        distanceM: distM,
        distanceKm: Number((distM / 1000).toFixed(2)),
      });
    }
  }

  const breakdown: RouteBreakdown = {
    tolKm: 0,
    jalanRayaKm: 0,
    jalanPenghubungKm: 0,
    jalanKecilKm: 0,
  };

  for (const seg of grouped) {
    if (seg.roadType === 'tol') breakdown.tolKm += seg.distanceM / 1000;
    else if (seg.roadType === 'jalan_raya') breakdown.jalanRayaKm += seg.distanceM / 1000;
    else if (seg.roadType === 'jalan_penghubung') breakdown.jalanPenghubungKm += seg.distanceM / 1000;
    else breakdown.jalanKecilKm += seg.distanceM / 1000;
  }

  breakdown.tolKm = Number(breakdown.tolKm.toFixed(2));
  breakdown.jalanRayaKm = Number(breakdown.jalanRayaKm.toFixed(2));
  breakdown.jalanPenghubungKm = Number(breakdown.jalanPenghubungKm.toFixed(2));
  breakdown.jalanKecilKm = Number(breakdown.jalanKecilKm.toFixed(2));

  const distanceKm = Number(((raw.distance || 0) / 1000).toFixed(2));

  // Estimate realistic Indonesian duration per preference
  let durationMinutes = Math.max(1, Math.round((raw.duration || 0) / 60));
  if (preference === 'non_toll') {
    durationMinutes = Math.max(1, Math.round((distanceKm / 26) * 60));
  } else if (preference === 'foot') {
    durationMinutes = Math.max(1, Math.round((distanceKm / 4.8) * 60));
  }

  const summaryRaw = raw.legs?.[0]?.summary?.trim();
  const topNamed = grouped
    .filter((g) => g.roadType === 'tol' || g.roadType === 'jalan_raya')
    .sort((a, b) => b.distanceM - a.distanceM)
    .slice(0, 2)
    .map((g) => g.roadName);

  const summary =
    summaryRaw ||
    (topNamed.length > 0 ? topNamed.join(' → ') : grouped[0]?.roadName || 'Rute Sekitar');

  return {
    id,
    label,
    summary,
    usesToll: breakdown.tolKm > 0,
    coordinates: coords,
    distanceKm,
    durationMinutes,
    segments: grouped,
    breakdown,
    isFallback: false,
  };
}

export async function fetchRouteOptions(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  preference: RoutePreference
): Promise<RouteOption[]> {
  // FOSSGIS OpenStreetMap routing servers separate car (with toll), bike (non-toll roads), and foot (walking paths/small streets)
  const profileEndpoint =
    preference === 'fastest_car'
      ? 'https://routing.openstreetmap.de/routed-car/route/v1/driving'
      : preference === 'non_toll'
      ? 'https://routing.openstreetmap.de/routed-bike/route/v1/driving'
      : 'https://routing.openstreetmap.de/routed-foot/route/v1/driving';

  const url = `${profileEndpoint}/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true&alternatives=true`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error('FOSSGIS OSRM failed');
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) throw new Error('No routes');

    return (data.routes as RawOsrmRoute[]).slice(0, 3).map((r, idx) => {
      const prefix =
        preference === 'fastest_car'
          ? idx === 0
            ? 'Rute Tercepat'
            : `Alternatif ${idx}`
          : preference === 'non_toll'
          ? idx === 0
            ? 'Bebas Tol Utama'
            : `Alternatif Non-Tol ${idx}`
          : idx === 0
          ? 'Jalan Kaki Terdekat'
          : `Alternatif Jalan Kaki ${idx}`;

      return buildRouteOption(r, `${preference}-${idx}`, prefix, preference);
    });
  } catch {
    // Secondary fallback to router.project-osrm.org if FOSSGIS is unreachable
    try {
      const fallbackUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true&alternatives=true`;
      const res2 = await fetch(fallbackUrl);
      const data2 = await res2.json();
      if (data2.code === 'Ok' && data2.routes?.length) {
        return (data2.routes as RawOsrmRoute[]).slice(0, 2).map((r, idx) =>
          buildRouteOption(r, `osrm-${idx}`, idx === 0 ? 'Rute Tercepat' : 'Alternatif', preference)
        );
      }
    } catch {
      // ignore
    }

    const straightKm = haversineDistanceKm(originLat, originLng, destLat, destLng);
    const speed = preference === 'foot' ? 4.8 : 28;
    return [
      {
        id: 'fallback',
        label: 'Estimasi Langsung',
        summary: 'Jalur perkiraan langsung',
        usesToll: false,
        coordinates: [
          [originLat, originLng],
          [destLat, destLng],
        ],
        distanceKm: straightKm,
        durationMinutes: Math.max(1, Math.round((straightKm / speed) * 60)),
        segments: [
          {
            roadName: 'Jalur langsung menuju lokasi mitra',
            roadType: 'jalan_raya',
            roadTypeLabel: 'Perkiraan Jalur',
            distanceM: Math.round(straightKm * 1000),
            distanceKm: straightKm,
          },
        ],
        breakdown: {
          tolKm: 0,
          jalanRayaKm: straightKm,
          jalanPenghubungKm: 0,
          jalanKecilKm: 0,
        },
        isFallback: true,
      },
    ];
  }
}
