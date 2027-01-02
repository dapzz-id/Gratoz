import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
const LeafletWebView = WebView as unknown as React.ComponentType<any>;
import {
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  LocateFixed,
  MapPin,
  MousePointerClick,
  Navigation,
  Phone,
  Route as RouteIcon,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, SHADOWS } from '../theme';
import { safeOpenExternalUrl, safeOpenTelUrl, isValidCoordinatePair } from '../utils/safeUrl';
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

function roadBadgeColors(type: RoadClassType): { bg: string; text: string; border: string } {
  switch (type) {
    case 'tol':
      return { bg: '#DBEAFE', text: '#1E40AF', border: '#BFDBFE' };
    case 'jalan_raya':
      return { bg: '#D1FAE5', text: '#0B7A4B', border: '#A7F3D0' };
    case 'jalan_penghubung':
      return { bg: '#F1F5F9', text: '#334155', border: '#E2E8F0' };
    case 'jalan_kecil':
      return { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
  }
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e2e8f0; }
    .leaflet-control-attribution { font-size: 9px !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: true }).setView([-6.24, 106.99], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    var userMarker = null;
    var destMarker = null;
    var routeLines = [];
    var pickMode = false;

    function createUserIcon() {
      return L.divIcon({
        className: '',
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#0F172A;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });
    }

    function createDestIcon() {
      return L.divIcon({
        className: '',
        html: '<div style="width:28px;height:28px;border-radius:9999px;background:#0B7A4B;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(11,122,75,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFD23F;"></div></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
    }

    map.on('click', function(e) {
      if (pickMode && window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pick_origin',
          lat: e.latlng.lat,
          lng: e.latlng.lng
        }));
      }
    });

    window.updateMapState = function(payload) {
      pickMode = !!payload.pickMode;
      var u = payload.userPoint;
      var d = payload.destPoint;

      if (!userMarker) {
        userMarker = L.marker([u.lat, u.lng], { icon: createUserIcon() }).addTo(map);
      } else {
        userMarker.setLatLng([u.lat, u.lng]);
      }

      if (!destMarker) {
        destMarker = L.marker([d.lat, d.lng], { icon: createDestIcon() }).addTo(map).bindPopup('<b>' + (d.name || 'Mitra') + '</b>');
      } else {
        destMarker.setLatLng([d.lat, d.lng]);
      }

      routeLines.forEach(function(line) { map.removeLayer(line); });
      routeLines = [];

      var routes = payload.routes || [];
      var selectedIdx = payload.selectedIndex || 0;
      routes.forEach(function(rt, idx) {
        var isSelected = idx === selectedIdx;
        var poly = L.polyline(rt.coordinates, {
          color: isSelected ? (payload.preference === 'foot' ? '#0284C7' : '#0B7A4B') : '#94A3B8',
          weight: isSelected ? 5.5 : 3.5,
          opacity: isSelected ? 0.92 : 0.55,
          dashArray: rt.isFallback || payload.preference === 'foot' ? '6, 8' : undefined
        }).addTo(map);
        if (isSelected) poly.bringToFront();
        routeLines.push(poly);
      });

      var group = L.featureGroup([userMarker, destMarker].concat(routeLines));
      map.fitBounds(group.getBounds(), { padding: [28, 28], maxZoom: 15 });
    };
  </script>
</body>
</html>`;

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
  const { userCoords } = useAuth();
  const destLat = branch.latitude ?? -6.241586;
  const destLng = branch.longitude ?? 106.992416;

  const defaultOrigin: Point = useMemo(
    () =>
      userCoords
        ? { lat: userCoords.lat, lng: userCoords.lng, label: 'Lokasi GPS Anda' }
        : branch.city === 'Jakarta'
        ? DEFAULT_ORIGIN_JAKARTA
        : DEFAULT_ORIGIN_BEKASI,
    [branch.city, userCoords]
  );

  const [userPoint, setUserPoint] = useState<Point>(defaultOrigin);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [pickOnMapMode, setPickOnMapMode] = useState(false);
  const [preference, setPreference] = useState<RoutePreference>('fastest_car');
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [showRoadList, setShowRoadList] = useState(false);

  const webViewRef = useRef<any>(null);
  const [webReady, setWebReady] = useState(false);

  useEffect(() => {
    if (userCoords) {
      setUserPoint({
        lat: userCoords.lat,
        lng: userCoords.lng,
        label: 'Lokasi GPS Anda',
      });
    }
  }, [userCoords]);

  useEffect(() => {
    let active = true;
    setRoutingLoading(true);
    fetchRouteOptions(userPoint.lat, userPoint.lng, destLat, destLng, preference)
      .then((opts) => {
        if (!active) return;
        setRouteOptions(opts);
        setSelectedRouteIndex(0);
      })
      .finally(() => {
        if (active) setRoutingLoading(false);
      });
    return () => {
      active = false;
    };
  }, [destLat, destLng, preference, userPoint.lat, userPoint.lng]);

  useEffect(() => {
    if (!webReady || !webViewRef.current) return;
    const payload = JSON.stringify({
      userPoint,
      destPoint: { lat: destLat, lng: destLng, name: partnerName },
      routes: routeOptions.map((r) => ({
        coordinates: r.coordinates,
        isFallback: r.isFallback,
      })),
      selectedIndex: selectedRouteIndex,
      preference,
      pickMode: pickOnMapMode,
    });
    webViewRef.current.injectJavaScript(`window.updateMapState && window.updateMapState(${payload}); true;`);
  }, [
    destLat,
    destLng,
    partnerName,
    pickOnMapMode,
    preference,
    routeOptions,
    selectedRouteIndex,
    userPoint,
    webReady,
  ]);

  const handleRequestGps = useCallback(async () => {
    setGpsLoading(true);
    setPickOnMapMode(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserPoint({
        lat: Number(loc.coords.latitude.toFixed(6)),
        lng: Number(loc.coords.longitude.toFixed(6)),
        label: 'GPS Real-Time',
      });
    } finally {
      setGpsLoading(false);
    }
  }, []);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (
        data.type === 'pick_origin' &&
        isValidCoordinatePair(data.lat, data.lng)
      ) {
        setUserPoint({
          lat: Number(data.lat.toFixed(6)),
          lng: Number(data.lng.toFixed(6)),
          label: 'Titik Dipilih di Peta',
        });
        setPickOnMapMode(false);
      }
    } catch {
      // ignore
    }
  };

  const selectedRoute = routeOptions[selectedRouteIndex] || null;
  const straightKm = haversineDistanceKm(userPoint.lat, userPoint.lng, destLat, destLng);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MapPin size={15} color={COLORS.green} />
            <Text numberOfLines={1} style={styles.title}>
              {branch.name}
            </Text>
          </View>
          <Text style={styles.addr}>{branch.address}</Text>
          <View style={styles.metaRow}>
            <Clock size={11} color={COLORS.slate400} />
            <Text style={styles.metaText}>{branch.operating_hours}</Text>
            {!!rating && (
              <Text style={styles.metaText}>
                • ★ {rating.toFixed(1)} ({reviewCount || 0})
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Origin Controls */}
      <View style={styles.controlsRow}>
        <TouchableOpacity onPress={handleRequestGps} style={styles.ctrlBtn}>
          {gpsLoading ? (
            <ActivityIndicator size="small" color={COLORS.green} />
          ) : (
            <LocateFixed size={13} color={COLORS.green} />
          )}
          <Text style={styles.ctrlBtnText}>GPS Saya</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setPickOnMapMode((v) => !v)}
          style={[styles.ctrlBtn, pickOnMapMode && styles.ctrlBtnActive]}
        >
          <MousePointerClick
            size={13}
            color={pickOnMapMode ? '#FFFFFF' : COLORS.slate700}
          />
          <Text
            style={[styles.ctrlBtnText, pickOnMapMode && { color: '#FFFFFF' }]}
          >
            {pickOnMapMode ? 'Tap Peta...' : 'Pilih Asal di Peta'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Interactive Leaflet WebView Map */}
      <View style={styles.mapFrame}>
        <LeafletWebView
          ref={webViewRef}
          source={{ html: LEAFLET_HTML }}
          originWhitelist={['about:blank', 'https://*']}
          allowFileAccess={false}
          allowUniversalAccessFromFileURLs={false}
          mixedContentMode="never"
          onShouldStartLoadWithRequest={(req: { url: string }) =>
            !req.url || req.url === 'about:blank' || req.url.startsWith('data:text/html')
          }
          onLoadEnd={() => setWebReady(true)}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          nestedScrollEnabled
          style={{ flex: 1 }}
        />
      </View>

      {/* Travel Mode Pills */}
      <View style={styles.prefRow}>
        {(
          [
            { id: 'fastest_car', label: 'Mobil Cepat', Icon: Car },
            { id: 'non_toll', label: 'Non-Tol', Icon: RouteIcon },
            { id: 'foot', label: 'Jalan Kaki', Icon: Footprints },
          ] as const
        ).map((m) => {
          const active = preference === m.id;
          const Icon = m.Icon;
          return (
            <TouchableOpacity
              key={m.id}
              onPress={() => setPreference(m.id)}
              style={[styles.prefPill, active && styles.prefPillActive]}
            >
              <Icon size={13} color={active ? '#FFFFFF' : COLORS.slate700} />
              <Text style={[styles.prefText, active && { color: '#FFFFFF' }]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Route Summary & Alternatives */}
      {routingLoading ? (
        <View style={styles.routeLoading}>
          <ActivityIndicator size="small" color={COLORS.green} />
          <Text style={styles.metaText}>Menghitung rute terbaik...</Text>
        </View>
      ) : selectedRoute ? (
        <View style={styles.routeSummary}>
          <View style={styles.routeHead}>
            <Text style={styles.routeMain}>
              {selectedRoute.distanceKm} km • ±{selectedRoute.durationMinutes} mnt
            </Text>
            <Text style={styles.routeSub}>Jarak lurus {straightKm} km</Text>
          </View>

          {routeOptions.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {routeOptions.map((opt, idx) => (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setSelectedRouteIndex(idx)}
                  style={[
                    styles.altPill,
                    selectedRouteIndex === idx && styles.altPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.altText,
                      selectedRouteIndex === idx && { color: COLORS.forest },
                    ]}
                  >
                    {opt.label} ({opt.durationMinutes} mnt)
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {selectedRoute.segments.length > 0 && (
            <>
              <TouchableOpacity
                onPress={() => setShowRoadList((v) => !v)}
                style={styles.roadToggle}
              >
                <Text style={styles.roadToggleText}>
                  Rincian Jalan ({selectedRoute.segments.length} ruas)
                </Text>
                {showRoadList ? (
                  <ChevronUp size={15} color={COLORS.slate600} />
                ) : (
                  <ChevronDown size={15} color={COLORS.slate600} />
                )}
              </TouchableOpacity>

              {showRoadList && (
                <View style={{ gap: 5 }}>
                  {selectedRoute.segments.slice(0, 6).map((seg, i) => {
                    const c = roadBadgeColors(seg.roadType);
                    return (
                      <View key={i} style={styles.segRow}>
                        <View
                          style={[
                            styles.segBadge,
                            { backgroundColor: c.bg, borderColor: c.border },
                          ]}
                        >
                          <Text style={[styles.segBadgeText, { color: c.text }]}>
                            {seg.roadTypeLabel}
                          </Text>
                        </View>
                        <Text numberOfLines={1} style={styles.segName}>
                          {seg.roadName}
                        </Text>
                        <Text style={styles.segDist}>{seg.distanceKm} km</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </View>
      ) : null}

      {/* External Navigation + Phone */}
      <View style={styles.footerBtns}>
        <TouchableOpacity
          onPress={() =>
            safeOpenExternalUrl(
              `https://www.google.com/maps/dir/?api=1&origin=${userPoint.lat},${userPoint.lng}&destination=${destLat},${destLng}`
            )
          }
          style={styles.navBtn}
        >
          <Navigation size={14} color="#FFFFFF" />
          <Text style={styles.navBtnText}>Buka Navigasi Maps</Text>
        </TouchableOpacity>
        {!!branch.phone && (
          <TouchableOpacity
            onPress={() => safeOpenTelUrl(branch.phone)}
            style={styles.callBtn}
          >
            <Phone size={14} color={COLORS.forest} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 14,
    gap: 10,
    ...SHADOWS.xs,
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.slate900, flex: 1 },
  addr: { fontSize: 12, color: COLORS.slate600, lineHeight: 17 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText: { fontSize: 11, color: COLORS.slate500 },
  controlsRow: { flexDirection: 'row', gap: 8 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  ctrlBtnActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  ctrlBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700 },
  mapFrame: {
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate100,
  },
  prefRow: { flexDirection: 'row', gap: 6 },
  prefPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  prefPillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  prefText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  routeLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  routeSummary: {
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.slate100,
  },
  routeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeMain: { fontSize: 13, fontWeight: '900', color: COLORS.forest },
  routeSub: { fontSize: 11, color: COLORS.slate500 },
  altPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  altPillActive: {
    backgroundColor: COLORS.emerald50,
    borderColor: COLORS.green,
  },
  altText: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate600 },
  roadToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
  roadToggleText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate700 },
  segRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  segBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  segBadgeText: { fontSize: 9.5, fontWeight: '800' },
  segName: { flex: 1, fontSize: 11, color: COLORS.slate700 },
  segDist: { fontSize: 10.5, fontWeight: '700', color: COLORS.slate500 },
  footerBtns: { flexDirection: 'row', gap: 8 },
  navBtn: {
    flex: 1,
    backgroundColor: COLORS.forest,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  callBtn: {
    width: 44,
    borderRadius: 12,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
