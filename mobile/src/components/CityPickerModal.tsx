import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, LocateFixed, Map as MapIcon, MapPin, Search, X } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CITIES, COLORS, SHADOWS } from '../theme';
import { MapLocationPickerModal } from './MapLocationPickerModal';

export function CityPickerModal({
  visible,
  onClose,
  accent = 'emerald',
}: {
  visible: boolean;
  onClose: () => void;
  accent?: 'emerald' | 'violet';
}) {
  const {
    city,
    setCity,
    isRealtimeActive,
    enableRealtimeLocation,
    setCustomLocation,
    userCoords,
    locationLabel,
  } = useAuth();
  const [cityList, setCityList] = useState<string[]>(CITIES);
  const [search, setSearch] = useState('');
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    apiRequest<{ cities: { name: string }[] }>('/cities')
      .then((res) => {
        if (!active || !Array.isArray(res.cities)) return;
        const names = res.cities.map((c) => c.name).filter(Boolean);
        const merged = Array.from(new Set(['Semua Kota', ...names]));
        if (merged.length > 1) setCityList(merged);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible]);

  const primaryColor = accent === 'violet' ? COLORS.violet700 : COLORS.green;
  const lightBg = accent === 'violet' ? COLORS.violet50 : COLORS.greenLight;
  const filteredCities = cityList.filter((item) =>
    item.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Pilih Lokasi</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color={COLORS.slate600} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <TouchableOpacity
              onPress={() => {
                enableRealtimeLocation();
                onClose();
              }}
              style={[
                styles.gpsBtn,
                isRealtimeActive && { backgroundColor: lightBg, borderColor: primaryColor },
              ]}
            >
              <LocateFixed size={18} color={isRealtimeActive ? primaryColor : COLORS.slate700} />
              <View style={{ flex: 1 }}>
                <Text style={styles.gpsTitle}>Gunakan Lokasi GPS Real-Time</Text>
                <Text style={styles.gpsSub}>Tampilkan penawaran terdekat dari posisi Anda</Text>
              </View>
              {isRealtimeActive && <Check size={18} color={primaryColor} />}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMapPickerOpen(true)}
              style={styles.mapBtn}
            >
              <MapIcon size={18} color={primaryColor} />
              <View style={{ flex: 1 }}>
                <Text style={styles.gpsTitle}>Pilih Titik di Peta (Leaflet)</Text>
                <Text style={styles.gpsSub}>Cari alamat bebas atau geser pin di peta</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.searchBox}>
              <Search size={14} color={COLORS.slate400} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Cari dari 58 kota..."
                placeholderTextColor={COLORS.slate400}
                style={styles.searchInput}
              />
            </View>

            <Text style={styles.sectionLabel}>ATAU PILIH KOTA ({filteredCities.length})</Text>
            {filteredCities.map((item) => {
              const active = !isRealtimeActive && city === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => {
                    setCity(item);
                    onClose();
                  }}
                  style={[styles.cityRow, active && { backgroundColor: lightBg }]}
                >
                  <MapPin size={16} color={active ? primaryColor : COLORS.slate400} />
                  <Text
                    style={[
                      styles.cityText,
                      active && { color: primaryColor, fontWeight: '800' },
                    ]}
                  >
                    {item === 'Semua Kota' ? 'Semua Lokasi' : item}
                  </Text>
                  {active && <Check size={16} color={primaryColor} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <MapLocationPickerModal
        visible={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        initialCoords={userCoords}
        initialLabel={locationLabel}
        accent={accent}
        onConfirm={(lat, lng, label) => {
          setCustomLocation(lat, lng, label);
          onClose();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.slate900 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, gap: 8, paddingBottom: 30 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  gpsTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  gpsSub: { fontSize: 11.5, color: COLORS.slate500, marginTop: 2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    marginTop: 4,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.slate900 },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.slate400,
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
  },
  cityText: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.slate700 },
});
