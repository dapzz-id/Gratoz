import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, LocateFixed, MapPin, X } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { CITIES, COLORS, SHADOWS } from '../theme';

export function CityPickerModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { city, setCity, isRealtimeActive, enableRealtimeLocation } = useAuth();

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
              style={[styles.gpsBtn, isRealtimeActive && styles.gpsBtnActive]}
            >
              <LocateFixed size={18} color={isRealtimeActive ? COLORS.green : COLORS.slate700} />
              <View style={{ flex: 1 }}>
                <Text style={styles.gpsTitle}>Gunakan Lokasi GPS Real-Time</Text>
                <Text style={styles.gpsSub}>Tampilkan penawaran terdekat dari posisi Anda</Text>
              </View>
              {isRealtimeActive && <Check size={18} color={COLORS.green} />}
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>ATAU PILIH KOTA</Text>
            {CITIES.map((item) => {
              const active = !isRealtimeActive && city === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => {
                    setCity(item);
                    onClose();
                  }}
                  style={[styles.cityRow, active && styles.cityRowActive]}
                >
                  <MapPin size={16} color={active ? COLORS.green : COLORS.slate400} />
                  <Text style={[styles.cityText, active && styles.cityTextActive]}>
                    {item}
                  </Text>
                  {active && <Check size={16} color={COLORS.green} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '78%',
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
  gpsBtnActive: { backgroundColor: COLORS.greenLight, borderColor: COLORS.green },
  gpsTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  gpsSub: { fontSize: 11.5, color: COLORS.slate500, marginTop: 2 },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.slate400,
    letterSpacing: 0.6,
    marginTop: 10,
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
  cityRowActive: { backgroundColor: COLORS.greenLight },
  cityText: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.slate700 },
  cityTextActive: { color: COLORS.greenDark, fontWeight: '800' },
});
