import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Compass,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { MapLocationPickerModal } from './MapLocationPickerModal';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

interface BackendCityItem {
  name: string;
  branches_count: number;
  offers_count: number;
  districts: string[];
}

export function CityDropdown({
  compact = false,
  accent = 'emerald',
}: {
  compact?: boolean;
  accent?: 'emerald' | 'violet';
}) {
  const isViolet = accent === 'violet';
  const {
    city,
    setCity,
    locationMode,
    gpsStatus,
    userCoords,
    realtimeArea,
    isRealtimeActive,
    isPinnedLocation,
    locationLabel,
    enableRealtimeLocation,
    setPinnedLocation,
  } = useAuth();
  const [open, setOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapInitialQuery, setMapInitialQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [showCityList, setShowCityList] = useState(false);
  const [backendCities, setBackendCities] = useState<BackendCityItem[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    const computePosition = () => {
      const trigger = containerRef.current;
      if (!trigger) return;
      const frame = trigger.closest('#gratoz-mobile-frame') || document.documentElement;
      const frameRect = frame.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      const pad = 12;
      const maxWidth = Math.max(220, Math.min(compact ? 258 : 288, frameRect.width - pad * 2));
      const idealLeftViewport = compact
        ? triggerRect.right - maxWidth
        : triggerRect.left;
      const clampedLeftViewport = Math.min(
        Math.max(idealLeftViewport, frameRect.left + pad),
        frameRect.right - pad - maxWidth
      );
      setMenuStyle({
        width: `${maxWidth}px`,
        left: `${clampedLeftViewport - triggerRect.left}px`,
        right: 'auto',
      });
    };
    computePosition();
    window.addEventListener('resize', computePosition);
    return () => window.removeEventListener('resize', computePosition);
  }, [open, compact]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setShowCityList(false);
      setCityQuery('');
      return;
    }
    let active = true;
    setLoadingCities(true);
    apiRequest<{ cities: BackendCityItem[] }>('/cities')
      .then((res) => {
        if (active) setBackendCities(res.cities || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCities(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const handleApplyCity = (targetCity: string) => {
    const clean = targetCity.trim();
    if (!clean) return;
    setCity(clean);
    setCityQuery('');
    setShowCityList(false);
    setOpen(false);
  };

  const lowerQuery = cityQuery.trim().toLowerCase();
  const matchingCities = lowerQuery
    ? backendCities.filter(
        (c) =>
          c.name.toLowerCase().includes(lowerQuery) ||
          c.districts.some((d) => d.toLowerCase().includes(lowerQuery))
      )
    : backendCities;

  const isLiveGpsActive = isRealtimeActive && !isPinnedLocation;
  const isAllSelected = locationMode === 'manual' && city === 'Semua Kota';
  const isCustomCityActive = locationMode === 'manual' && city !== 'Semua Kota';

  const openMapPicker = (query = '') => {
    setMapInitialQuery(query.trim());
    setOpen(false);
    setMapOpen(true);
  };

  const displayLabel = isRealtimeActive
    ? locationLabel
    : isAllSelected
    ? compact
      ? 'Semua'
      : 'Semua Tempat'
    : city;

  return (
    <div className={`relative ${compact ? 'min-w-0 max-w-full' : ''}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={
          isPinnedLocation
            ? `Lokasi Peta: ${locationLabel}`
            : isRealtimeActive
            ? `Lokasi GPS Real-Time: ${locationLabel}`
            : 'Pilih Lokasi atau Kota'
        }
        aria-label="Pilih lokasi"
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`inline-flex items-center rounded-full border font-bold transition-all cursor-pointer ${
          compact ? 'gap-1 px-2 h-7 text-[11px] max-w-full min-w-0' : 'gap-1.5 px-3 py-1.5 text-xs max-w-[210px] shrink-0'
        } ${
          open || isRealtimeActive
            ? isViolet
              ? 'bg-violet-50/90 border-violet-500/35 text-violet-700 hover:bg-violet-50 shadow-xs'
              : 'bg-emerald-50/90 border-[#0B7A4B]/35 text-[#0B7A4B] hover:bg-emerald-50 shadow-xs'
            : isViolet
            ? 'bg-violet-50/60 border-violet-200/80 text-violet-700 hover:bg-violet-50 hover:border-violet-300'
            : 'bg-slate-100/90 border-slate-200/70 text-slate-700 hover:bg-emerald-50/70 hover:border-emerald-200 hover:text-[#0B7A4B]'
        } ${open ? (isViolet ? 'ring-4 ring-violet-500/10' : 'ring-4 ring-emerald-500/10') : ''}`}
      >
        {isRealtimeActive ? (
          <span
            className={`relative inline-flex items-center justify-center shrink-0 ${
              compact ? 'w-3.5 h-4' : 'w-4 h-4.5'
            }`}
          >
            {/* Expanding radar ripples under the pin tip */}
            <span
              aria-hidden="true"
              className={`gratoz-pin-ripple pointer-events-none absolute left-1/2 bottom-[0.5px] rounded-full ${
                compact ? 'w-2.5 h-1' : 'w-3 h-1.5'
              } ${isViolet ? 'bg-violet-500/60' : 'bg-[#0B7A4B]/55'}`}
            />
            <span
              aria-hidden="true"
              className={`gratoz-pin-ripple-delayed pointer-events-none absolute left-1/2 bottom-[0.5px] rounded-full ${
                compact ? 'w-2.5 h-1' : 'w-3 h-1.5'
              } ${isViolet ? 'bg-violet-400/50' : 'bg-emerald-500/50'}`}
            />
            {/* Gently bobbing filled location pin */}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={`gratoz-pin-bob relative z-10 ${
                compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
              } drop-shadow-[0_1px_1.5px_rgba(4,75,47,0.28)]`}
            >
              <path
                d="M12 2C7.86 2 4.5 5.36 4.5 9.5C4.5 14.88 11.1 21.33 11.38 21.6C11.73 21.93 12.27 21.93 12.62 21.6C12.9 21.33 19.5 14.88 19.5 9.5C19.5 5.36 16.14 2 12 2Z"
                fill={isViolet ? '#7C3AED' : '#0B7A4B'}
              />
              <circle cx="12" cy="9.5" r="3" fill="#FFFFFF" />
            </svg>
          </span>
        ) : locationMode === 'realtime' && gpsStatus === 'watching' ? (
          <LocateFixed className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${isViolet ? 'text-violet-600' : 'text-[#0B7A4B]'} animate-pulse shrink-0`} />
        ) : isAllSelected ? (
          <Compass className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${isViolet ? 'text-violet-600' : 'text-[#0B7A4B]'} shrink-0`} />
        ) : (
          <MapPin className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${isViolet ? 'text-violet-600' : 'text-[#0B7A4B]'} shrink-0`} />
        )}
        <span className="leading-none truncate">{displayLabel}</span>
        <ChevronDown
          className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 transition-transform duration-200 ${
            open ? (isViolet ? 'rotate-180 text-violet-600' : 'rotate-180 text-[#0B7A4B]') : isViolet ? 'text-violet-400' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Daftar lokasi GRATOZ"
          style={menuStyle}
          className={`gratoz-dropdown absolute mt-2 bg-white rounded-2xl border border-slate-200 shadow-[0_14px_34px_-8px_rgba(15,23,42,0.22)] p-2 z-50 space-y-1.5`}
        >
          {/* 1. Lokasi Real-Time GPS */}
          <button
            type="button"
            role="option"
            aria-selected={isLiveGpsActive}
            onClick={() => {
              enableRealtimeLocation();
              setOpen(false);
            }}
            className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2 text-left transition-all cursor-pointer ${
              isLiveGpsActive
                ? isViolet
                  ? 'bg-violet-50 ring-1 ring-violet-300 text-violet-700'
                  : 'bg-emerald-50 ring-1 ring-emerald-300 text-[#0B7A4B]'
                : isViolet
                ? 'bg-slate-50 hover:bg-violet-50 text-slate-800'
                : 'bg-slate-50 hover:bg-emerald-50 text-slate-800'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                isLiveGpsActive
                  ? isViolet
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-[#0B7A4B] text-white shadow-xs'
                  : isViolet
                  ? 'bg-violet-100 text-violet-700'
                  : 'bg-emerald-100 text-[#0B7A4B]'
              }`}
            >
              <LocateFixed className={`w-3.5 h-3.5 ${gpsStatus === 'watching' ? 'animate-pulse' : ''}`} />
            </span>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-extrabold text-slate-900 whitespace-nowrap">
                  Lokasi Real-Time
                </p>
                {isLiveGpsActive && (
                  <span className={`px-1.5 py-0.5 rounded-full text-white text-[9px] font-extrabold shrink-0 ${isViolet ? 'bg-violet-600' : 'bg-[#0B7A4B]'}`}>
                    AKTIF
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-slate-600 leading-snug mt-0.5 break-words">
                {isLiveGpsActive
                  ? gpsStatus === 'watching'
                    ? `${realtimeArea || 'GPS aktif'} • Memperbarui posisi...`
                    : `${realtimeArea || 'GPS aktif'} • Penawaran terdekat`
                  : isPinnedLocation
                  ? 'Ketuk untuk kembali ke GPS live'
                  : gpsStatus === 'watching'
                  ? 'Mendeteksi titik GPS Anda...'
                  : gpsStatus === 'denied'
                  ? 'Izin GPS diblokir • Ketuk ulang'
                  : 'Cari gerai terdekat dari Anda'}
              </p>
            </div>

            {isLiveGpsActive && (
              <span className={`w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0 ${isViolet ? 'bg-violet-600' : 'bg-[#0B7A4B]'}`}>
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            )}
          </button>

          {/* 2. Semua Tempat / Semua Kota */}
          <button
            type="button"
            role="option"
            aria-selected={isAllSelected}
            onClick={() => handleApplyCity('Semua Kota')}
            className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2 text-left transition-all cursor-pointer ${
              isAllSelected
                ? isViolet
                  ? 'bg-violet-50 ring-1 ring-violet-200 text-violet-700'
                  : 'bg-emerald-50 ring-1 ring-emerald-200 text-[#0B7A4B]'
                : 'hover:bg-slate-50 text-slate-700'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                isAllSelected
                  ? isViolet
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#0B7A4B] text-white'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
            </span>

            <div className="flex-1 min-w-0">
              <p className={`text-xs leading-tight ${isAllSelected ? 'font-extrabold text-slate-900' : 'font-bold text-slate-800'}`}>
                Semua Tempat
              </p>
              <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">
                Jelajahi seluruh kota & gerai
              </p>
            </div>

            {isAllSelected && (
              <span className={`w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0 ${isViolet ? 'bg-violet-600' : 'bg-[#0B7A4B]'}`}>
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            )}
          </button>

          {/* 3. Pilih Kota Sendiri (Manual Input / Dynamic Search — No preset city list shown upfront!) */}
          <div className="pt-1.5 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
                Pilih Kota Sendiri
              </span>
              {isCustomCityActive && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold truncate max-w-[115px] ${isViolet ? 'bg-violet-50 text-violet-700' : 'bg-emerald-50 text-[#0B7A4B]'}`}>
                  {city}
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleApplyCity(cityQuery);
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Ketik nama kota..."
                  className={`w-full pl-8 pr-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none ${isViolet ? 'focus:border-violet-600' : 'focus:border-[#0B7A4B]'}`}
                />
              </div>
              <button
                type="submit"
                disabled={!cityQuery.trim()}
                className={`px-2.5 py-1.5 rounded-xl disabled:opacity-40 text-white text-[11px] font-bold shrink-0 cursor-pointer transition ${isViolet ? 'bg-violet-600 hover:bg-violet-700' : 'bg-[#0B7A4B] hover:bg-[#065F3B]'}`}
              >
                Pilih
              </button>
            </form>

            {/* Open interactive Leaflet map picker */}
            <button
              type="button"
              onClick={() => openMapPicker(cityQuery)}
              className={`w-full px-2.5 py-2 rounded-xl border flex items-center gap-2 text-left transition-all cursor-pointer ${
                isPinnedLocation
                  ? isViolet
                    ? 'bg-violet-50 border-violet-300 text-violet-700'
                    : 'bg-emerald-50 border-emerald-300 text-[#0B7A4B]'
                  : isViolet
                  ? 'bg-violet-50/50 border-violet-200/80 text-violet-700 hover:bg-violet-50'
                  : 'bg-emerald-50/50 border-emerald-200/80 text-[#0B7A4B] hover:bg-emerald-50'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  isPinnedLocation
                    ? isViolet
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#0B7A4B] text-white'
                    : isViolet
                    ? 'bg-violet-100 text-violet-700'
                    : 'bg-emerald-100 text-[#0B7A4B]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[11px] font-extrabold text-slate-900 truncate">
                    Pilih & Sesuaikan di Peta
                  </p>
                  {isPinnedLocation && (
                    <span className={`px-1.5 py-0.5 rounded-full text-white text-[8.5px] font-extrabold shrink-0 ${isViolet ? 'bg-violet-600' : 'bg-[#0B7A4B]'}`}>
                      PIN PETA
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 truncate leading-tight">
                  {isPinnedLocation
                    ? `${realtimeArea || 'Lokasi kustom'} • Ketuk untuk geser pin`
                    : 'Ketik alamat atau geser pin manual'}
                </p>
              </div>
              {isPinnedLocation && (
                <span className={`w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0 ${isViolet ? 'bg-violet-600' : 'bg-[#0B7A4B]'}`}>
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </button>

            {!lowerQuery && (
              <button
                type="button"
                onClick={() => setShowCityList((v) => !v)}
                className={`w-full px-2 py-1 rounded-lg text-[10.5px] font-semibold flex items-center justify-between cursor-pointer transition ${isViolet ? 'text-violet-700 hover:bg-violet-50' : 'text-[#0B7A4B] hover:bg-emerald-50'}`}
              >
                <span>
                  {showCityList
                    ? 'Tutup daftar kota'
                    : `Lihat daftar kota (${backendCities.length})`}
                </span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${showCityList ? 'rotate-180' : ''}`}
                />
              </button>
            )}

            {(lowerQuery !== '' || showCityList) && (
              <div className="max-h-60 overflow-y-auto space-y-1 pt-0.5 pr-1">
                {lowerQuery !== '' &&
                  !matchingCities.some((c) => c.name.toLowerCase() === lowerQuery) && (
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => handleApplyCity(cityQuery)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold flex items-center gap-2 cursor-pointer ${isViolet ? 'bg-violet-50 hover:bg-violet-100 text-violet-700' : 'bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B]'}`}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Cari di "{cityQuery.trim()}"</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openMapPicker(cityQuery)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer border border-dashed ${isViolet ? 'border-violet-300 bg-white hover:bg-violet-50 text-violet-700' : 'border-emerald-300 bg-white hover:bg-emerald-50 text-[#0B7A4B]'}`}
                      >
                        <MapIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Cari "{cityQuery.trim()}" di Peta</span>
                      </button>
                    </div>
                  )}

                {loadingCities ? (
                  <p className="px-2 py-2 text-[11px] text-slate-400 text-center">
                    Memuat kota dari server...
                  </p>
                ) : matchingCities.length > 0 ? (
                  matchingCities.map((item) => {
                    const selected =
                      isCustomCityActive &&
                      city.toLowerCase() === item.name.toLowerCase();
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => handleApplyCity(item.name)}
                        className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                          selected
                            ? isViolet
                              ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200'
                              : 'bg-emerald-50 text-[#0B7A4B] ring-1 ring-emerald-200'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{item.name}</p>
                          {item.districts.length > 0 && (
                            <p className="text-[10px] text-slate-500 truncate">
                              {item.districts.join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                          {item.offers_count}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-2 py-1.5 text-[10.5px] text-slate-400 text-center">
                    Tekan Pilih untuk filter "{cityQuery.trim()}"
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <MapLocationPickerModal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        initialQuery={mapInitialQuery}
        initialCoords={userCoords}
        initialLabel={isPinnedLocation ? realtimeArea || '' : ''}
        accent={accent}
        onConfirm={(lat, lng, label) => setPinnedLocation(lat, lng, label)}
      />
    </div>
  );
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi',
  ariaLabel,
  icon,
  align = 'left',
  placement = 'bottom',
  size = 'md',
  className = '',
  buttonClassName = '',
}: {
  value: string | number;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  align?: 'left' | 'right';
  placement?: 'bottom' | 'top';
  size?: 'sm' | 'md';
  className?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const current = options.find((opt) => opt.value === String(value));

  const menuAnimClass =
    placement === 'top'
      ? 'gratoz-dropdown-up bottom-full mb-1.5'
      : align === 'right'
      ? 'gratoz-dropdown top-full mt-1.5'
      : 'gratoz-dropdown-left top-full mt-1.5';

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full flex items-center justify-between gap-2 rounded-xl border text-left font-semibold transition-all cursor-pointer ${
          size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs'
        } ${
          open
            ? 'bg-white border-[#0B7A4B] ring-4 ring-emerald-500/10 text-slate-900 shadow-xs'
            : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-[#0B7A4B] shrink-0">{icon}</span>}
          <span className={`truncate ${current ? '' : 'text-slate-400 font-medium'}`}>
            {current ? current.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#0B7A4B]' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`${menuAnimClass} absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } min-w-full w-max max-w-[min(248px,calc(100vw-2rem))] bg-white rounded-2xl border border-slate-200 shadow-[0_14px_34px_-8px_rgba(15,23,42,0.22)] p-1.5 z-50 max-h-60 overflow-y-auto no-scrollbar space-y-0.5`}
        >
          {options.map((opt) => {
            const selected = opt.value === String(value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-emerald-50 text-[#0B7A4B] font-bold'
                    : 'hover:bg-slate-50 text-slate-700 font-medium'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs truncate">{opt.label}</span>
                    {opt.badge && (
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold shrink-0">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                  {opt.description && (
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">{opt.description}</p>
                  )}
                </div>
                {selected && (
                  <span className="w-4 h-4 rounded-full bg-[#0B7A4B] text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
