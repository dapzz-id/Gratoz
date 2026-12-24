import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Footprints,
  LocateFixed,
  MapPin,
  MousePointerClick,
  Navigation,
  Phone,
  Route as RouteIcon,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PartnerBranch } from '../types/gratoz';
import {
  fetchRouteOptions,
  haversineDistanceKm,
  type RoadClassType,
  type RouteOption,
  type RoutePreference,
} from '../utils/geo';

interface Point {
  lat: number;
  lng: number;
  label: string;
}

const DEFAULT_ORIGIN_BEKASI: Point = {
  lat: -6.2363,
  lng: 106.9994,
  label: 'Lokasi Awal',
};

const DEFAULT_ORIGIN_JAKARTA: Point = {
  lat: -6.2564,
  lng: 106.8142,
  label: 'Lokasi Awal',
};

function roadBadgeStyle(type: RoadClassType): string {
  switch (type) {
    case 'tol':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'jalan_raya':
      return 'bg-emerald-100 text-[#0B7A4B] border-emerald-200';
    case 'jalan_penghubung':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'jalan_kecil':
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}

export function PartnerMapCard({
  partnerName,
  branch,
  rating,
  reviewCount,
}: {
  partnerName: string;
  branch: PartnerBranch;
  rating?: number;
  reviewCount?: number;
}) {
  const { isMobileView, userCoords } = useAuth();
  const destLat = branch.latitude ?? -6.241586;
  const destLng = branch.longitude ?? 106.992416;

  const defaultOrigin: Point = userCoords
    ? { lat: userCoords.lat, lng: userCoords.lng, label: 'Lokasi GPS Anda (Real-time)' }
    : branch.city === 'Jakarta'
    ? DEFAULT_ORIGIN_JAKARTA
    : DEFAULT_ORIGIN_BEKASI;

  const [userPoint, setUserPoint] = useState<Point>(defaultOrigin);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'watching' | 'denied' | 'manual'>('idle');
  const [pickOnMapMode, setPickOnMapMode] = useState(false);
  const [preference, setPreference] = useState<RoutePreference>('fastest_car');
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [showRoadList, setShowRoadList] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeLinesRef = useRef<L.Polyline[]>([]);
  const watchIdRef = useRef<number | null>(null);
  const pickOnMapRef = useRef<boolean>(false);

  useEffect(() => {
    pickOnMapRef.current = pickOnMapMode;
  }, [pickOnMapMode]);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startGpsWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    stopGpsWatch();
    setGpsStatus('watching');
    setPickOnMapMode(false);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPoint({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Lokasi GPS Anda (Real-time)',
        });
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [stopGpsWatch]);

  useEffect(() => {
    startGpsWatch();
    return () => stopGpsWatch();
  }, [startGpsWatch, stopGpsWatch]);

  const computeRoutes = useCallback(async () => {
    setRoutingLoading(true);
    const options = await fetchRouteOptions(
      userPoint.lat,
      userPoint.lng,
      destLat,
      destLng,
      preference
    );
    setRouteOptions(options);
    setSelectedRouteIndex(0);
    setRoutingLoading(false);
  }, [userPoint.lat, userPoint.lng, destLat, destLng, preference]);

  useEffect(() => {
    computeRoutes();
  }, [computeRoutes]);

  const activeRoute = routeOptions[selectedRouteIndex] || routeOptions[0] || null;

  // Initialize Leaflet OpenStreetMap
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [(userPoint.lat + destLat) / 2, (userPoint.lng + destLng) / 2],
      zoom: 14,
      zoomControl: true,
      attributionControl: false,
    });

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    });
    let tileErrors = 0;
    let switchedFallback = false;
    osmLayer.on('tileerror', () => {
      tileErrors += 1;
      if (!switchedFallback && tileErrors >= 4) {
        switchedFallback = true;
        osmLayer.setUrl(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
        );
      }
    });
    osmLayer.addTo(map);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickOnMapRef.current) {
        stopGpsWatch();
        setGpsStatus('manual');
        setUserPoint({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
          label: 'Titik Lokasi Pilihan Anda',
        });
        setPickOnMapMode(false);
      }
    });

    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      destMarkerRef.current = null;
      routeLinesRef.current = [];
    };
  }, []);

  // Sync Markers & Active + Alternative Route Polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const userIcon = L.divIcon({
      className: 'gratoz-user-pin',
      html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(37,99,235,0.28);"></span>
        <span style="width:13px;height:13px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
      </div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const destIcon = L.divIcon({
      className: 'gratoz-dest-pin',
      html: `<div style="display:flex;flex-direction:column;align-items:center;">
        <div style="background:#0B7A4B;color:#fff;font-weight:800;font-size:11px;padding:4px 9px;border-radius:10px;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.25);border:2px solid #fff;">
          ${partnerName}
        </div>
        <div style="width:12px;height:12px;border-radius:9999px;background:#0B7A4B;border:2.5px solid #fff;margin-top:2px;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>`,
      iconSize: [140, 40],
      iconAnchor: [70, 36],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userPoint.lat, userPoint.lng]);
      userMarkerRef.current.setPopupContent(
        `<strong>${userPoint.label}</strong><br/><small>${userPoint.lat.toFixed(5)}, ${userPoint.lng.toFixed(5)}</small>`
      );
    } else {
      userMarkerRef.current = L.marker([userPoint.lat, userPoint.lng], { icon: userIcon })
        .addTo(map)
        .bindPopup(
          `<strong>${userPoint.label}</strong><br/><small>${userPoint.lat.toFixed(5)}, ${userPoint.lng.toFixed(5)}</small>`
        );
    }

    if (destMarkerRef.current) {
      destMarkerRef.current.setLatLng([destLat, destLng]);
      destMarkerRef.current.setIcon(destIcon);
    } else {
      destMarkerRef.current = L.marker([destLat, destLng], { icon: destIcon })
        .addTo(map)
        .bindPopup(`<strong>${branch.name}</strong><br/><small>${branch.address}</small>`);
    }

    // Clear old lines
    routeLinesRef.current.forEach((line) => line.remove());
    routeLinesRef.current = [];

    // Draw alternative lines first (muted), then active line on top
    const primaryColor =
      preference === 'foot'
        ? '#7C3AED'
        : preference === 'non_toll'
        ? '#059669'
        : '#2563EB';

    routeOptions.forEach((opt, idx) => {
      if (idx !== selectedRouteIndex && opt.coordinates.length >= 2) {
        const altLine = L.polyline(opt.coordinates, {
          color: '#94A3B8',
          weight: 4,
          opacity: 0.55,
          dashArray: '6 6',
        }).addTo(map);
        altLine.on('click', () => setSelectedRouteIndex(idx));
        routeLinesRef.current.push(altLine);
      }
    });

    if (activeRoute && activeRoute.coordinates.length >= 2) {
      const mainLine = L.polyline(activeRoute.coordinates, {
        color: primaryColor,
        weight: 5.5,
        opacity: 0.92,
        dashArray: activeRoute.isFallback ? '8 8' : undefined,
      }).addTo(map);
      routeLinesRef.current.push(mainLine);

      const bounds = L.latLngBounds(activeRoute.coordinates);
      bounds.extend([userPoint.lat, userPoint.lng]);
      bounds.extend([destLat, destLng]);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    } else {
      const bounds = L.latLngBounds([
        [userPoint.lat, userPoint.lng],
        [destLat, destLng],
      ]);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [
    userPoint,
    destLat,
    destLng,
    partnerName,
    branch.name,
    branch.address,
    routeOptions,
    selectedRouteIndex,
    activeRoute,
    preference,
  ]);

  const straightDistanceKm = haversineDistanceKm(userPoint.lat, userPoint.lng, destLat, destLng);
  const googleMapsRouteUrl = `https://www.google.com/maps/dir/?api=1&origin=${userPoint.lat},${userPoint.lng}&destination=${destLat},${destLng}&travelmode=${preference === 'foot' ? 'walking' : 'driving'}`;

  return (
    <div className={`bg-white border border-slate-200 overflow-hidden ${isMobileView ? 'rounded-2xl shadow-xs' : 'rounded-3xl shadow-sm'}`}>
      {/* Top Toolbar: Real-time GPS & Route Preference */}
      <div className={`${isMobileView ? 'px-3.5 py-2.5' : 'px-4 py-3'} bg-slate-50 border-b border-slate-200/80 space-y-2`}>
        <div className={isMobileView ? 'grid grid-cols-2 gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
          <button
            type="button"
            onClick={startGpsWatch}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              gpsStatus === 'watching'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{gpsStatus === 'watching' ? 'GPS Real-Time Aktif' : 'GPS Real-Time'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPickOnMapMode((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              pickOnMapMode
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{pickOnMapMode ? 'Klik Titik Peta...' : 'Pilih Titik Peta'}</span>
          </button>
        </div>

        {/* Route Type Selector: Via Tol vs Bebas Tol (Jalan Raya) vs Jalan Kaki (Jalan Kecil) */}
        <div className={isMobileView ? 'flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5' : 'flex flex-wrap items-center gap-1.5'}>
          <button
            type="button"
            onClick={() => setPreference('fastest_car')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
              preference === 'fastest_car'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Tercepat (Boleh Jalan Tol)
          </button>
          <button
            type="button"
            onClick={() => setPreference('non_toll')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
              preference === 'non_toll'
                ? 'bg-[#0B7A4B] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Bebas Tol (Jalan Raya / Motor)
          </button>
          <button
            type="button"
            onClick={() => setPreference('foot')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
              preference === 'foot'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            Jalan Kaki (Jalan Kecil)
          </button>
        </div>
      </div>

      {/* Real Interactive OpenStreetMap Canvas (never change className on mapContainerRef!) */}
      <div className={`relative ${pickOnMapMode ? '[&_.leaflet-container]:!cursor-crosshair' : ''}`}>
        {pickOnMapMode && (
          <div className="gratoz-pop absolute top-3 left-1/2 -translate-x-1/2 z-[450] w-[calc(100%-5rem)] max-w-md px-3.5 py-2 rounded-2xl bg-amber-500 text-white text-[11px] font-bold text-center shadow-lg pointer-events-none">
            Ketuk di mana saja pada peta untuk menaruh lokasi Anda ke {partnerName}
          </div>
        )}

        <div ref={mapContainerRef} className={`w-full ${isMobileView ? 'h-56' : 'h-72 lg:h-80'} z-10`} />

        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-xs px-3 py-1.5 rounded-xl shadow-md border border-slate-200 text-[11px] flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Lokasi Anda
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0B7A4B]" />
            Lokasi Mitra
          </span>
        </div>
      </div>

      {/* Route Analysis & Road Types */}
      <div className={isMobileView ? 'p-3.5 space-y-3.5' : 'p-5 space-y-4'}>
        {/* Main Stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-emerald-50/80 border border-emerald-100`}>
            <p className="text-[10px] font-bold uppercase text-slate-500 whitespace-nowrap">Jarak Rute</p>
            <p className={`${isMobileView ? 'text-sm' : 'text-lg'} font-extrabold text-[#0B7A4B] mt-0.5 whitespace-nowrap`}>
              {routingLoading ? '...' : `${activeRoute?.distanceKm ?? straightDistanceKm} km`}
            </p>
          </div>
          <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-slate-50 border border-slate-200/70`}>
            <p className="text-[10px] font-bold uppercase text-slate-500 whitespace-nowrap">Estimasi</p>
            <p className={`${isMobileView ? 'text-sm' : 'text-lg'} font-extrabold text-slate-900 mt-0.5 whitespace-nowrap`}>
              {routingLoading ? '...' : `~${activeRoute?.durationMinutes ?? 5} mnt`}
            </p>
          </div>
          <div className={`${isMobileView ? 'p-2.5 rounded-xl' : 'p-3 rounded-2xl'} bg-slate-50 border border-slate-200/70`}>
            <p className="text-[10px] font-bold uppercase text-slate-500 whitespace-nowrap">Garis Lurus</p>
            <p className={`${isMobileView ? 'text-sm' : 'text-lg'} font-extrabold text-slate-700 mt-0.5 whitespace-nowrap`}>
              {straightDistanceKm} km
            </p>
          </div>
        </div>

        {/* Route Alternatives Switcher (if OSRM found multiple routes) */}
        {routeOptions.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Pilihan Rute Tersedia ({routeOptions.length})
            </p>
            <div className={`grid gap-2 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {routeOptions.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedRouteIndex(idx)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    selectedRouteIndex === idx
                      ? 'border-blue-500 bg-blue-50/60 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">{opt.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        opt.usesToll
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-emerald-100 text-[#0B7A4B]'
                      }`}
                    >
                      {opt.usesToll ? 'Lewat Jalan Tol' : 'Non-Tol'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 truncate">
                    Via {opt.summary}
                  </p>
                  <p className="text-[11px] font-bold text-slate-800 mt-1">
                    {opt.distanceKm} km • ~{opt.durationMinutes} menit
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Road Type Composition Breakdown (Tol / Jalan Raya / Jalan Penghubung / Jalan Kecil) */}
        {activeRoute && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <p className="text-xs font-extrabold text-slate-900">
              Komposisi Jalur yang Dilewati ({activeRoute.usesToll ? 'Melalui Jalan Tol' : 'Tanpa Jalan Tol'})
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              {activeRoute.breakdown.tolKm > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-blue-100 text-blue-800 border border-blue-200">
                  Jalan Tol: {activeRoute.breakdown.tolKm} km
                </span>
              )}
              {activeRoute.breakdown.jalanRayaKm > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-[#0B7A4B] border border-emerald-200">
                  Jalan Raya: {activeRoute.breakdown.jalanRayaKm} km
                </span>
              )}
              {activeRoute.breakdown.jalanPenghubungKm > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-white text-slate-700 border border-slate-200">
                  Jalan Penghubung: {activeRoute.breakdown.jalanPenghubungKm} km
                </span>
              )}
              {activeRoute.breakdown.jalanKecilKm > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 border border-amber-200">
                  Jalan Kecil / Akses: {activeRoute.breakdown.jalanKecilKm} km
                </span>
              )}
            </div>
          </div>
        )}

        {/* Clean Grouped Road Segments List (Jalan Tol, Jalan Raya, Jalan Kecil) */}
        {activeRoute && activeRoute.segments.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRoadList((s) => !s)}
              className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <RouteIcon className="w-3.5 h-3.5 text-[#0B7A4B]" />
                Rincian Jalan yang Dilewati ({activeRoute.segments.length} ruas jalan)
              </span>
              {showRoadList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showRoadList && (
              <ol className={`gratoz-dropdown p-3.5 space-y-2 bg-white text-xs text-slate-700 max-h-56 overflow-y-auto divide-y divide-slate-100 ${isMobileView ? 'no-scrollbar' : ''}`}>
                {activeRoute.segments.map((seg, idx) => (
                  <li key={idx} className="pt-2 first:pt-0 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold shrink-0 ${roadBadgeStyle(
                          seg.roadType
                        )}`}
                      >
                        {seg.roadTypeLabel}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{seg.roadName}</span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">
                      {seg.distanceM >= 1000
                        ? `${seg.distanceKm} km`
                        : `${seg.distanceM} m`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {/* Branch Metadata */}
        <div className="flex items-start justify-between gap-3 pt-1">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">{branch.name}</h4>
            <p className="text-xs text-slate-500 mt-0.5 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              {branch.address} ({branch.branch_code})
            </p>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              Buka: {branch.operating_hours}
            </p>
          </div>
          {rating && (
            <span className="text-xs font-bold bg-amber-50 text-amber-700 px-2 py-1 rounded-lg shrink-0">
              ★ {rating.toFixed(1)} ({reviewCount})
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className={`grid gap-2 ${isMobileView ? 'grid-cols-2' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={computeRoutes}
            disabled={routingLoading}
            className={`${isMobileView ? 'col-span-2' : ''} flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            {routingLoading ? 'Menghitung...' : 'Cari Rute Tercepat'}
          </button>
          <a
            href={googleMapsRouteUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            Google Maps
          </a>
          <a
            href={`tel:${branch.phone || '02188901122'}`}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            <Phone className="w-3.5 h-3.5" />
            Telepon
          </a>
        </div>
      </div>
    </div>
  );
}
