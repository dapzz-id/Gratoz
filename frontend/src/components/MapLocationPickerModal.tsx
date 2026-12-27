import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import {
  Check,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { useAuth, type GeoCoords } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  reverseGeocodeDetailed,
  searchGeocodeLocation,
  type GeocodeResult,
} from '../utils/geo';

interface MapLocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
  initialCoords?: GeoCoords | null;
  initialLabel?: string;
  accent?: 'emerald' | 'violet';
  onConfirm: (lat: number, lng: number, label: string) => void;
}

// Default center (Monas, Jakarta) when user has no GPS/pin coordinates yet
const DEFAULT_CENTER: GeoCoords = {
  lat: -6.175392,
  lng: 106.827153,
};

function createPinIcon(isViolet: boolean) {
  const fill = isViolet ? '#7C3AED' : '#0B7A4B';
  const ring = isViolet ? 'rgba(124,58,237,0.22)' : 'rgba(11,122,75,0.22)';
  return L.divIcon({
    className: 'gratoz-picker-pin-wrapper',
    html: `<div style="position:relative;width:36px;height:44px;display:flex;align-items:flex-end;justify-content:center;cursor:grab;">
      <span style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:18px;height:6px;border-radius:9999px;background:${ring};"></span>
      <svg viewBox="0 0 24 24" width="36" height="36" fill="none" style="position:relative;z-index:2;filter:drop-shadow(0 3px 6px rgba(15,23,42,0.32));transform:translateY(-2px);">
        <path d="M12 2C7.86 2 4.5 5.36 4.5 9.5C4.5 14.88 11.1 21.33 11.38 21.6C11.73 21.93 12.27 21.93 12.62 21.6C12.9 21.33 19.5 14.88 19.5 9.5C19.5 5.36 16.14 2 12 2Z" fill="${fill}" stroke="#FFFFFF" stroke-width="1.6"/>
        <circle cx="12" cy="9.5" r="3" fill="#FFFFFF"/>
      </svg>
    </div>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
  });
}

export function MapLocationPickerModal({
  open,
  onClose,
  initialQuery = '',
  initialCoords = null,
  initialLabel = '',
  accent = 'emerald',
  onConfirm,
}: MapLocationPickerModalProps) {
  const isViolet = accent === 'violet';
  const { mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [coords, setCoords] = useState<GeoCoords>(initialCoords || DEFAULT_CENTER);
  const [labelInput, setLabelInput] = useState(initialLabel || '');
  const [subtitle, setSubtitle] = useState('');
  const [resolvingAddress, setResolvingAddress] = useState(false);

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [locatingGps, setLocatingGps] = useState(false);

  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const reverseReqIdRef = useRef(0);
  const searchReqIdRef = useRef(0);
  const skipNextAutoSearchRef = useRef(false);

  const resolveCoords = useCallback(async (lat: number, lng: number) => {
    const reqId = ++reverseReqIdRef.current;
    setResolvingAddress(true);
    const info = await reverseGeocodeDetailed(lat, lng);
    if (reqId !== reverseReqIdRef.current) return;
    setResolvingAddress(false);
    if (info) {
      setLabelInput(info.shortLabel);
      setSubtitle(info.subtitle);
    } else {
      setSubtitle(`Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    }
  }, []);

  const movePinTo = useCallback(
    (lat: number, lng: number, options?: { zoom?: number; skipReverse?: boolean; fly?: boolean }) => {
      const next: GeoCoords = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      setCoords(next);
      const map = mapRef.current;
      const marker = markerRef.current;
      if (marker) {
        marker.setLatLng([next.lat, next.lng]);
      }
      if (map) {
        const targetZoom = options?.zoom ?? map.getZoom();
        if (options?.fly) {
          map.flyTo([next.lat, next.lng], targetZoom, { duration: 0.7 });
        } else {
          map.setView([next.lat, next.lng], targetZoom);
        }
      }
      if (!options?.skipReverse) {
        void resolveCoords(next.lat, next.lng);
      }
    },
    [resolveCoords]
  );

  const runSearch = useCallback(async (queryText: string) => {
    const clean = queryText.trim();
    if (clean.length < 2) {
      setSuggestions([]);
      setSearchError('');
      setShowSuggestions(false);
      return;
    }
    const reqId = ++searchReqIdRef.current;
    setSearching(true);
    setSearchError('');
    setShowSuggestions(true);
    const results = await searchGeocodeLocation(clean);
    if (reqId !== searchReqIdRef.current) return;
    setSearching(false);
    setSuggestions(results);
    if (results.length === 0) {
      setSearchError('Lokasi tidak ditemukan. Coba tambah nama kota atau geser pin di peta.');
    }
  }, []);

  const handleSelectSuggestion = useCallback(
    (item: GeocodeResult) => {
      skipNextAutoSearchRef.current = true;
      setSearchQuery(item.shortLabel);
      setLabelInput(item.shortLabel);
      setSubtitle(item.subtitle);
      setSuggestions([]);
      setSearchError('');
      setShowSuggestions(false);
      movePinTo(item.lat, item.lng, { zoom: 16, skipReverse: true, fly: true });
    },
    [movePinTo]
  );

  const handleRecenterGps = useCallback(async () => {
    setLocatingGps(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;
      if (Capacitor.isNativePlatform()) {
        let perms = await Geolocation.checkPermissions();
        if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
          perms = await Geolocation.requestPermissions();
        }
        if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
          showToast('Izin lokasi GPS belum diaktifkan di perangkat.', 'info');
          return;
        }
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 5000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        showToast('Perangkat tidak mendukung akses GPS.', 'error');
        return;
      }

      if (lat !== null && lng !== null) {
        movePinTo(lat, lng, { zoom: 16, fly: true });
      }
    } catch {
      showToast('Gagal mengambil titik GPS saat ini. Anda tetap bisa geser pin manual.', 'info');
    } finally {
      setLocatingGps(false);
    }
  }, [movePinTo, showToast]);

  // Reset state each time modal opens
  useEffect(() => {
    if (!open) return;
    const start = initialCoords || DEFAULT_CENTER;
    setCoords(start);
    setLabelInput(initialLabel || '');
    setSubtitle('');
    setSearchQuery(initialQuery || '');
    setSuggestions([]);
    setSearchError('');
    setShowSuggestions(false);
    if (initialQuery && initialQuery.trim().length >= 2) {
      skipNextAutoSearchRef.current = true;
      void runSearch(initialQuery);
    } else if (initialCoords) {
      void resolveCoords(start.lat, start.lng);
    }
  }, [open, initialCoords, initialLabel, initialQuery, resolveCoords, runSearch]);

  // Debounced search autocomplete while user types
  useEffect(() => {
    if (!open) return;
    if (skipNextAutoSearchRef.current) {
      skipNextAutoSearchRef.current = false;
      return;
    }
    const clean = searchQuery.trim();
    if (clean.length < 3) {
      setSuggestions([]);
      setSearchError('');
      setShowSuggestions(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(clean);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [open, searchQuery, runSearch]);

  // Mount & clean up Leaflet map
  useEffect(() => {
    if (!open || !mapDivRef.current) return;
    const start = initialCoords || DEFAULT_CENTER;
    const startZoom = initialCoords ? 15 : 12;

    const map = L.map(mapDivRef.current, {
      zoomControl: true,
      attributionControl: false,
    }).setView([start.lat, start.lng], startZoom);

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

    const marker = L.marker([start.lat, start.lng], {
      draggable: true,
      icon: createPinIcon(isViolet),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const next: GeoCoords = {
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      };
      setCoords(next);
      setShowSuggestions(false);
      void resolveCoords(next.lat, next.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const next: GeoCoords = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      marker.setLatLng([next.lat, next.lng]);
      setCoords(next);
      setShowSuggestions(false);
      void resolveCoords(next.lat, next.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const rafId = window.requestAnimationFrame(() => map.invalidateSize());
    const t1 = window.setTimeout(() => map.invalidateSize(), 180);
    const t2 = window.setTimeout(() => map.invalidateSize(), 420);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapDivRef.current) {
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(mapDivRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (ro) ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Intentionally initialize map once per modal open; subsequent moves go through movePinTo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isViolet]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const portalTarget =
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body;

  const handleConfirm = () => {
    const finalLabel = labelInput.trim() || subtitle.split(',')[0]?.trim() || 'Lokasi Peta';
    onConfirm(coords.lat, coords.lng, finalLabel);
    onClose();
  };

  return createPortal(
    <div
      onClick={onClose}
      className={`gratoz-backdrop ${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-[120] bg-slate-950/55 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-4`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pilih dan sesuaikan lokasi di peta"
        onClick={(e) => e.stopPropagation()}
        className="gratoz-pop w-full max-w-2xl max-h-[92%] sm:max-h-[90vh] bg-white rounded-[26px] border border-slate-200/80 shadow-[0_24px_64px_-16px_rgba(2,44,28,0.45)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div
          className="relative px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0"
          style={{
            background: isViolet
              ? 'linear-gradient(135deg, #4C1D95 0%, #6D28D9 55%, #8B5CF6 100%)'
              : 'linear-gradient(135deg, #045A38 0%, #097A4B 55%, #13A765 100%)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <MapPin className="w-4.5 h-4.5 text-white" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                Pilih & Sesuaikan di Peta
              </h2>
              <p className="text-[11px] text-white/85 leading-snug truncate">
                Ketik alamat, kecamatan, mal, atau geser pin ke titik tepat Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup peta"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input + Autocomplete */}
        <div className="relative px-3.5 sm:px-5 py-3 bg-white border-b border-slate-100 shrink-0 z-[1050]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(searchQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0 || searchError) setShowSuggestions(true);
                }}
                placeholder="Cari jalan, kelurahan, mal, atau kota..."
                className={`w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                  isViolet ? 'focus:border-violet-600' : 'focus:border-[#0B7A4B]'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSuggestions([]);
                    setSearchError('');
                    setShowSuggestions(false);
                  }}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={searching || searchQuery.trim().length < 2}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold text-white disabled:opacity-45 shrink-0 cursor-pointer transition flex items-center gap-1.5 ${
                isViolet
                  ? 'bg-violet-600 hover:bg-violet-700'
                  : 'bg-[#0B7A4B] hover:bg-[#065F3B]'
              }`}
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Cari'}
            </button>
          </form>

          {showSuggestions && (searching || suggestions.length > 0 || searchError) && (
            <div className="mt-2 max-h-52 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-[0_14px_30px_-8px_rgba(15,23,42,0.2)] p-1.5 space-y-0.5 absolute left-3.5 right-3.5 sm:left-5 sm:right-5 top-[calc(100%-6px)]">
              {searching ? (
                <div className="px-3 py-3 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mencari lokasi di peta Indonesia...</span>
                </div>
              ) : suggestions.length > 0 ? (
                suggestions.map((item, idx) => (
                  <button
                    key={`${item.lat}-${item.lng}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    className={`w-full px-2.5 py-2 rounded-xl flex items-start gap-2.5 text-left transition cursor-pointer ${
                      isViolet ? 'hover:bg-violet-50' : 'hover:bg-emerald-50'
                    }`}
                  >
                    <MapPin
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isViolet ? 'text-violet-600' : 'text-[#0B7A4B]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {item.shortLabel}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">
                        {item.subtitle || item.displayName}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="px-3 py-2.5 text-xs text-slate-500 text-center">{searchError}</p>
              )}
            </div>
          )}
        </div>

        {/* Interactive Leaflet Map */}
        <div className="relative w-full h-[260px] sm:h-[360px] shrink-0 bg-slate-100 overflow-hidden">
          <div ref={mapDivRef} className="absolute inset-0 w-full h-full z-0" />

          {/* Top hint pill */}
          <div className="pointer-events-none select-none absolute top-2.5 left-1/2 -translate-x-1/2 z-[400] max-w-[92%]">
            <div className="px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200/80 shadow-sm text-[10.5px] font-bold text-slate-700 whitespace-nowrap truncate">
              Ketuk peta atau geser pin untuk menyesuaikan
            </div>
          </div>

          {/* Floating Recenter GPS button */}
          <button
            type="button"
            onClick={handleRecenterGps}
            disabled={locatingGps}
            className={`absolute bottom-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200 shadow-md text-xs font-extrabold cursor-pointer transition disabled:opacity-70 ${
              isViolet ? 'text-violet-700' : 'text-[#0B7A4B]'
            }`}
          >
            {locatingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            <span>Pusatkan GPS</span>
          </button>
        </div>

        {/* Selected Location Summary + Label Editor + Actions */}
        <div className="px-3.5 sm:px-5 py-3.5 bg-white border-t border-slate-100 space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="gratoz-pin-label"
                className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1"
              >
                Nama / Label Lokasi
              </label>
              <input
                id="gratoz-pin-label"
                type="text"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                placeholder="Mis. Rumah, Kantor, Cibinong, Grand Indonesia..."
                className={`w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-medium focus:outline-none ${
                  isViolet ? 'focus:border-violet-600' : 'focus:border-[#0B7A4B]'
                }`}
              />
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Koordinat Pin
              </p>
              <p className="text-[11px] font-mono font-semibold text-slate-600 mt-1">
                {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 min-h-[18px]">
            {resolvingAddress ? (
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Mendeteksi nama jalan & area...</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                {subtitle || 'Pilih hasil pencarian atau ketuk titik di peta untuk mendeteksi alamat.'}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer transition"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-sm ${
                isViolet
                  ? 'bg-violet-600 hover:bg-violet-700'
                  : 'bg-[#0B7A4B] hover:bg-[#065F3B]'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
              <span>Gunakan Lokasi Ini</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
