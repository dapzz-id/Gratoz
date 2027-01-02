import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
const LeafletWebView = WebView as unknown as React.ComponentType<any>;
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, LocateFixed, MapPin, Search, X } from 'lucide-react-native';
import type { GeoCoords } from '../context/AuthContext';
import { COLORS, SHADOWS } from '../theme';
import {
  reverseGeocodeDetailed,
  searchGeocodeLocation,
  type GeocodeResult,
} from '../utils/geo';
import { isValidCoordinatePair } from '../utils/safeUrl';

interface MapLocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  initialCoords?: GeoCoords | null;
  initialLabel?: string;
  accent?: 'emerald' | 'violet';
  onConfirm: (lat: number, lng: number, label: string) => void;
}

const DEFAULT_CENTER: GeoCoords = {
  lat: -6.175392,
  lng: 106.827153,
};

function buildPickerHtml(isViolet: boolean) {
  const fill = isViolet ? '#7C3AED' : '#0B7A4B';
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
    .leaflet-control-attribution { font-size: 9px !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map').setView([-6.175392, 106.827153], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    var pinIcon = L.divIcon({
      className: '',
      html: '<svg viewBox="0 0 24 24" width="36" height="36" fill="none" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.32));"><path d="M12 2C7.86 2 4.5 5.36 4.5 9.5C4.5 14.88 11.1 21.33 11.38 21.6C11.73 21.93 12.27 21.93 12.62 21.6C12.9 21.33 19.5 14.88 19.5 9.5C19.5 5.36 16.14 2 12 2Z" fill="${fill}" stroke="#FFFFFF" stroke-width="1.6"/><circle cx="12" cy="9.5" r="3" fill="#FFFFFF"/></svg>',
      iconSize: [36, 36],
      iconAnchor: [18, 35]
    });

    var marker = L.marker([-6.175392, 106.827153], { icon: pinIcon, draggable: true }).addTo(map);

    function emit(lat, lng) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pin_moved', lat: lat, lng: lng }));
      }
    }

    marker.on('dragend', function() {
      var pos = marker.getLatLng();
      emit(pos.lat, pos.lng);
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      emit(e.latlng.lat, e.latlng.lng);
    });

    window.movePin = function(lat, lng, zoom) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], zoom || map.getZoom(), { duration: 0.6 });
    };
  </script>
</body>
</html>`;
}

export function MapLocationPickerModal({
  visible,
  onClose,
  initialCoords = null,
  initialLabel = '',
  accent = 'emerald',
  onConfirm,
}: MapLocationPickerModalProps) {
  const insets = useSafeAreaInsets();
  const isViolet = accent === 'violet';
  const primaryColor = isViolet ? COLORS.violet700 : COLORS.green;

  const [coords, setCoords] = useState<GeoCoords>(initialCoords || DEFAULT_CENTER);
  const [labelInput, setLabelInput] = useState(initialLabel || '');
  const [subtitle, setSubtitle] = useState('');
  const [resolving, setResolving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const webViewRef = useRef<any>(null);
  const [webReady, setWebReady] = useState(false);

  const resolveCoords = useCallback(async (lat: number, lng: number) => {
    setResolving(true);
    const info = await reverseGeocodeDetailed(lat, lng);
    setResolving(false);
    if (info) {
      setLabelInput(info.shortLabel);
      setSubtitle(info.subtitle);
    } else {
      setSubtitle(`Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const start = initialCoords || DEFAULT_CENTER;
    setCoords(start);
    setLabelInput(initialLabel || '');
    setSuggestions([]);
    if (initialCoords) {
      resolveCoords(start.lat, start.lng);
    }
  }, [initialCoords, initialLabel, resolveCoords, visible]);

  useEffect(() => {
    if (!webReady || !webViewRef.current || !visible) return;
    webViewRef.current.injectJavaScript(
      `window.movePin && window.movePin(${coords.lat}, ${coords.lng}, 14); true;`
    );
  }, [coords.lat, coords.lng, visible, webReady]);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setSearching(true);
    const res = await searchGeocodeLocation(q);
    setSuggestions(res);
    setSearching(false);
  };

  const handlePickSuggestion = (item: GeocodeResult) => {
    setCoords({ lat: item.lat, lng: item.lng });
    setLabelInput(item.shortLabel);
    setSubtitle(item.subtitle);
    setSuggestions([]);
  };

  const handleGps = async () => {
    setLocatingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = Number(loc.coords.latitude.toFixed(6));
      const lng = Number(loc.coords.longitude.toFixed(6));
      setCoords({ lat, lng });
      resolveCoords(lat, lng);
    } finally {
      setLocatingGps(false);
    }
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (
        data.type === 'pin_moved' &&
        isValidCoordinatePair(data.lat, data.lng)
      ) {
        const lat = Number(data.lat.toFixed(6));
        const lng = Number(data.lng.toFixed(6));
        setCoords({ lat, lng });
        resolveCoords(lat, lng);
      }
    } catch {
      // ignore
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Pilih Lokasi di Peta</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.slate600} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBarRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={COLORS.slate400} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
              placeholder="Cari jalan, kecamatan, atau tempat..."
              placeholderTextColor={COLORS.slate400}
              style={styles.searchInput}
            />
            {searching && <ActivityIndicator size="small" color={primaryColor} />}
          </View>
          <TouchableOpacity
            onPress={handleSearch}
            style={[styles.searchBtn, { backgroundColor: primaryColor }]}
          >
            <Text style={styles.searchBtnText}>Cari</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleGps} style={styles.gpsIconBtn}>
            {locatingGps ? (
              <ActivityIndicator size="small" color={primaryColor} />
            ) : (
              <LocateFixed size={17} color={primaryColor} />
            )}
          </TouchableOpacity>
        </View>

        {suggestions.length > 0 && (
          <View style={styles.suggestionsCard}>
            {suggestions.map((s, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => handlePickSuggestion(s)}
                style={styles.suggestionRow}
              >
                <MapPin size={14} color={primaryColor} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.sugTitle}>
                    {s.shortLabel}
                  </Text>
                  <Text numberOfLines={1} style={styles.sugSub}>
                    {s.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.mapWrap}>
          <LeafletWebView
            ref={webViewRef}
            source={{ html: buildPickerHtml(isViolet) }}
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
            style={{ flex: 1 }}
          />
        </View>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 12, 16) }]}>
          <View style={{ gap: 2 }}>
            <Text style={styles.pinLabel}>
              {resolving ? 'Membaca alamat...' : labelInput || 'Lokasi Terpilih'}
            </Text>
            {!!subtitle && (
              <Text numberOfLines={2} style={styles.pinSub}>
                {subtitle}
              </Text>
            )}
          </View>
          <TouchableOpacity
            onPress={() => {
              onConfirm(coords.lat, coords.lng, labelInput || 'Lokasi Peta');
              onClose();
            }}
            style={[styles.confirmBtn, { backgroundColor: primaryColor }]}
          >
            <Check size={16} color="#FFFFFF" />
            <Text style={styles.confirmBtnText}>Gunakan Lokasi Ini</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  title: { fontSize: 16, fontWeight: '900', color: COLORS.slate900 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.slate900 },
  searchBtn: { paddingHorizontal: 12, height: 40, borderRadius: 12, justifyContent: 'center' },
  searchBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  gpsIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.slate50,
  },
  suggestionsCard: {
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
    ...SHADOWS.sm,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  sugTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.slate900 },
  sugSub: { fontSize: 11, color: COLORS.slate500 },
  mapWrap: { flex: 1, backgroundColor: COLORS.slate100 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  pinLabel: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  pinSub: { fontSize: 11.5, color: COLORS.slate500 },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
