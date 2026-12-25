import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronDown, ChevronUp, HelpCircle, Send } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';

const FAQS = [
  {
    q: 'Apakah voucher berlabel GRATIS benar-benar tanpa syarat beli?',
    a: 'Ya. Sesuai Blueprint GRATOZ, seluruh penawaran berlabel GRATIS dilarang mensyaratkan pembelian menu lain. Pembelian tambahan bersifat sukarela.',
  },
  {
    q: 'Bolehkah saya klaim FOOD dan FUN di hari yang sama?',
    a: 'Boleh! Satu akun member dapat mengklaim penawaran FOOD dan FUN di hari yang sama selama kuota masih tersedia.',
  },
  {
    q: 'Kenapa QR Voucher memiliki timer 5 menit?',
    a: 'Untuk menjaga keamanan anti-screenshot. Jika waktu habis sebelum dipindai kasir, tekan tombol Perbarui QR di halaman Voucher.',
  },
  {
    q: 'Bagaimana cara reservasi slot waktu di GRATOZ FUN?',
    a: 'Pilih tanggal, jam yang tersedia, dan jumlah orang pada halaman detail penawaran FUN. Sistem otomatis mengecek kapasitas slot.',
  },
];

export function HelpCenterScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const submitTicket = async () => {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk mengirim tiket bantuan.', 'info');
      return;
    }
    if (!subject.trim() || !message.trim()) {
      showToast('Lengkapi subjek dan pesan kendala Anda.', 'error');
      return;
    }
    setSending(true);
    try {
      await apiRequest('/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category: 'general',
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setSubject('');
      setMessage('');
      showToast('Tiket bantuan terkirim! Tim GRATOZ akan segera merespons.', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim tiket.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.forest, COLORS.green]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Pusat Bantuan</Text>
          <Text style={styles.headerSub}>FAQ & dukungan member GRATOZ</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <View style={styles.rowHead}>
            <HelpCircle size={17} color={COLORS.green} />
            <Text style={styles.cardTitle}>Pertanyaan Umum</Text>
          </View>
          {FAQS.map((item, idx) => {
            const expanded = openIdx === idx;
            return (
              <View key={idx} style={styles.faqItem}>
                <TouchableOpacity
                  onPress={() => setOpenIdx(expanded ? null : idx)}
                  style={styles.faqQ}
                >
                  <Text style={styles.faqQText}>{item.q}</Text>
                  {expanded ? (
                    <ChevronUp size={18} color={COLORS.slate400} />
                  ) : (
                    <ChevronDown size={18} color={COLORS.slate400} />
                  )}
                </TouchableOpacity>
                {expanded && <Text style={styles.faqA}>{item.a}</Text>}
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Buat Tiket Pengaduan</Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Subjek (misal: Voucher gagal dipindai)"
            placeholderTextColor={COLORS.slate400}
            style={styles.input}
          />
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Jelaskan kendala Anda..."
            placeholderTextColor={COLORS.slate400}
            multiline
            textAlignVertical="top"
            style={[styles.input, { minHeight: 96 }]}
          />
          <TouchableOpacity
            onPress={submitTicket}
            disabled={sending}
            style={styles.sendBtn}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Send size={15} color="#FFFFFF" />
                <Text style={styles.sendText}>Kirim Tiket</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  headerSub: { color: '#D1FAE5', fontSize: 11.5 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  faqItem: { borderTopWidth: 1, borderTopColor: COLORS.slate100, paddingTop: 10 },
  faqQ: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  faqQText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: COLORS.slate800 },
  faqA: { fontSize: 12.5, color: COLORS.slate600, lineHeight: 19, marginTop: 6 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13.5,
    color: COLORS.slate900,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 12,
  },
  sendText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
