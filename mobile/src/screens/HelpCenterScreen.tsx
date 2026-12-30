import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Coins,
  Gift,
  HelpCircle,
  Info,
  MapPin,
  MessageCircle,
  PenSquare,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { SupportTicket } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type HelpTopicKey =
  | 'voucher'
  | 'account'
  | 'location'
  | 'promo'
  | 'points'
  | 'settings'
  | 'security'
  | 'about';

const HELP_TOPICS: Array<{ key: HelpTopicKey; label: string; Icon: typeof Ticket }> = [
  { key: 'voucher', label: 'Voucher & Klaim', Icon: Ticket },
  { key: 'account', label: 'Akun & Login', Icon: UserIcon },
  { key: 'location', label: 'Lokasi & Mitra', Icon: MapPin },
  { key: 'promo', label: 'Promo & Penawaran', Icon: Gift },
  { key: 'points', label: 'Poin GRATOZ', Icon: Coins },
  { key: 'settings', label: 'Pengaturan Aplikasi', Icon: Settings },
  { key: 'security', label: 'Keamanan & Privasi', Icon: ShieldCheck },
  { key: 'about', label: 'Tentang GRATOZ', Icon: Info },
];

const FAQ_LIST: Array<{ topic: HelpTopicKey; q: string; a: string }> = [
  {
    topic: 'voucher',
    q: 'Bagaimana cara klaim voucher?',
    a: 'Pilih penawaran FOOD atau FUN yang masih memiliki kuota, buka detail penawaran, lalu tekan tombol Klaim Voucher. Setiap klaim memotong saldo Rp1.000, jadi pastikan saldo Anda cukup (top-up minimal Rp2.000 di menu Akun). Setelah klaim berhasil, QR langsung tersedia di menu Voucher Saya.',
  },
  {
    topic: 'voucher',
    q: 'Apakah bisa klaim lebih dari satu voucher?',
    a: 'Ya, Anda dapat mengklaim voucher berbeda sesuai batas klaim masing-masing program (umumnya 1 voucher per member per program atau per periode). Cek label Maks. Klaim di detail voucher.',
  },
  {
    topic: 'voucher',
    q: 'Bagaimana jika QR voucher tidak bisa dipindai?',
    a: 'Pastikan kecerahan layar ponsel cukup tinggi dan timer QR belum habis (tekan "Perbarui" jika 00:00). Petugas mitra juga dapat memverifikasi secara manual menggunakan Kode Voucher di bawah QR.',
  },
  {
    topic: 'voucher',
    q: 'Kapan voucher saya kedaluwarsa?',
    a: 'Voucher berlaku 24 jam sejak diklaim, atau sampai penawaran berakhir jika lebih cepat. Voucher reservasi berlaku sampai akhir hari reservasi. Voucher yang lewat masa berlakunya hangus dan biaya klaim tidak dikembalikan.',
  },
  {
    topic: 'promo',
    q: 'Apakah klaim voucher GRATIS wajib membeli menu lain?',
    a: 'Tidak. Menu atau layanan berlabel GRATIS tidak mewajibkan pembelian apa pun di mitra, dan pembelian tambahan di kasir bersifat sukarela. Anda hanya membayar biaya klaim GRATOZ Rp1.000 per voucher dari saldo.',
  },
  {
    topic: 'voucher',
    q: 'Apakah biaya klaim Rp1.000 bisa dikembalikan?',
    a: 'Biaya klaim otomatis kembali ke saldo jika mitra menolak reservasi atau voucher Anda. Biaya tidak dikembalikan jika Anda membatalkan sendiri, tidak hadir, atau voucher kedaluwarsa.',
  },
  {
    topic: 'account',
    q: 'Bagaimana cara masuk dengan kode OTP?',
    a: 'Buka halaman Masuk, pilih tab Daftar Baru atau opsi login OTP, masukkan nomor HP aktif Anda, lalu masukkan 6 digit kode OTP yang berlaku selama 10 menit.',
  },
  {
    topic: 'location',
    q: 'Bagaimana cara menemukan penawaran terdekat?',
    a: 'Pilih kota atau izinkan akses lokasi GPS di dropdown lokasi / filter pencarian agar GRATOZ menampilkan penawaran terdekat lengkap dengan estimasi jarak dan rute peta.',
  },
  {
    topic: 'points',
    q: 'Bagaimana cara mendapatkan Poin GRATOZ?',
    a: 'Setiap voucher yang berhasil digunakan dan diverifikasi oleh petugas mitra otomatis menambahkan +50 Poin Gratoz ke akun member Anda.',
  },
  {
    topic: 'security',
    q: 'Apakah harus mengunggah KTP saat mendaftar?',
    a: 'Tidak perlu. GRATOZ menerapkan Privacy by Design dan hanya meminta nama tampilan, kota utama, serta nomor HP/email untuk verifikasi akun.',
  },
  {
    topic: 'settings',
    q: 'Bagaimana cara mengatur jenis notifikasi?',
    a: 'Buka menu Notifikasi lalu tekan ikon Pengaturan di kanan atas untuk mengaktifkan atau menonaktifkan kategori Voucher, Promo, Info, atau Akun sesuai kebutuhan.',
  },
  {
    topic: 'about',
    q: 'Apa itu GRATOZ?',
    a: 'GRATOZ adalah platform manfaat member dan peluang mitra yang menghadirkan penawaran gratis makanan & minuman (GRATOZ FOOD) serta hiburan (GRATOZ FUN) tanpa syarat pembelian tersembunyi.',
  },
  {
    topic: 'about',
    q: 'Bagaimana jika gerai mitra menolak voucher aktif saya?',
    a: 'Silakan tekan tombol Kirim Pengaduan di bawah dan sertakan kode voucher terkait agar tim Operasional GRATOZ dapat segera menindaklanjuti laporan Anda.',
  },
];

export function HelpCenterScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<HelpTopicKey | null>(null);
  const [showAllFaq, setShowAllFaq] = useState(false);
  const [openQ, setOpenQ] = useState<string | null>(FAQ_LIST[0].q);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user) {
      setTickets([]);
      return;
    }
    let active = true;
    apiRequest<{ tickets: SupportTicket[] }>('/support-tickets')
      .then((res) => {
        if (active) setTickets(res.tickets || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = FAQ_LIST;
    if (activeTopic) list = list.filter((f) => f.topic === activeTopic);
    if (q) {
      list = list.filter(
        (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
      );
    }
    return list;
  }, [activeTopic, searchQuery]);

  const visibleFaqs =
    showAllFaq || activeTopic || searchQuery.trim()
      ? filteredFaqs
      : filteredFaqs.slice(0, 4);

  const submitTicket = async () => {
    if (!user) {
      promptMobileAuth({
        reason: 'required',
        feature: 'Mengirim Pengaduan',
      });
      return;
    }
    if (!subject.trim() || !message.trim()) {
      showToast('Lengkapi subjek dan detail kendala Anda.', 'error');
      return;
    }
    setSending(true);
    try {
      const res = await apiRequest<{ message: string; ticket: SupportTicket }>(
        '/support-tickets',
        {
          method: 'POST',
          body: JSON.stringify({
            subject: subject.trim(),
            message: message.trim(),
          }),
        }
      );
      if (res.ticket) {
        setTickets((prev) => [res.ticket, ...prev]);
      }
      setSubject('');
      setMessage('');
      setTicketModalOpen(false);
      showToast(res.message || 'Tiket pengaduan berhasil dikirim!', 'success');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim pengaduan.', 'error');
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
          <Text style={styles.headerSub}>Bagaimana kami bisa membantu Anda?</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Search Box */}
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.slate400} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari topik bantuan atau pertanyaan..."
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={15} color={COLORS.slate400} />
            </TouchableOpacity>
          )}
        </View>

        {/* 8 Topic Grid matching HelpCenterPage.tsx */}
        <View style={styles.topicGrid}>
          {HELP_TOPICS.map((t) => {
            const active = activeTopic === t.key;
            const Icon = t.Icon;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setActiveTopic(active ? null : t.key)}
                style={[styles.topicTile, active && styles.topicTileActive]}
              >
                <View style={[styles.topicIconBox, active && { backgroundColor: COLORS.forest }]}>
                  <Icon size={17} color={active ? '#FFFFFF' : COLORS.green} />
                </View>
                <Text numberOfLines={2} style={[styles.topicLabel, active && { color: COLORS.forest }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* FAQ Card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.rowHead}>
              <HelpCircle size={17} color={COLORS.green} />
              <Text style={styles.cardTitle}>Pertanyaan Populer</Text>
            </View>
            {activeTopic && (
              <TouchableOpacity onPress={() => setActiveTopic(null)}>
                <Text style={styles.resetTopic}>Semua Topik</Text>
              </TouchableOpacity>
            )}
          </View>

          {visibleFaqs.map((item) => {
            const expanded = openQ === item.q;
            return (
              <View key={item.q} style={styles.faqItem}>
                <TouchableOpacity
                  onPress={() => setOpenQ(expanded ? null : item.q)}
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

          {!activeTopic && !searchQuery.trim() && filteredFaqs.length > 4 && (
            <TouchableOpacity
              onPress={() => setShowAllFaq((v) => !v)}
              style={styles.moreFaqBtn}
            >
              <Text style={styles.moreFaqText}>
                {showAllFaq ? 'Sembunyikan sebagian' : `Lihat semua (${filteredFaqs.length} FAQ)`}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Contact & Complaint Actions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masih Butuh Bantuan?</Text>
          <Text style={styles.contactSub}>
            Hubungi tim operasional GRATOZ jika Anda mengalami kendala klaim atau penukaran voucher di lokasi mitra.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <TouchableOpacity
              onPress={() =>
                showToast(
                  'Layanan WhatsApp resmi GRATOZ segera hadir. Silakan gunakan tombol Kirim Pengaduan.',
                  'info'
                )
              }
              style={styles.waBtn}
            >
              <MessageCircle size={15} color={COLORS.forest} />
              <Text style={styles.waBtnText}>Chat WhatsApp</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                if (!user) {
                  promptMobileAuth({
                    reason: 'required',
                    feature: 'Mengirim Pengaduan',
                  });
                  return;
                }
                setTicketModalOpen(true);
              }}
              style={styles.complaintBtn}
            >
              <PenSquare size={15} color="#FFFFFF" />
              <Text style={styles.complaintBtnText}>Kirim Pengaduan</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* User's Submitted Support Tickets from Backend */}
        {user && tickets.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Riwayat Pengaduan Saya ({tickets.length})</Text>
            {tickets.map((t) => (
              <View key={t.id} style={styles.ticketRow}>
                <View style={styles.rowBetween}>
                  <Text style={styles.ticketSubject}>{t.subject}</Text>
                  <View
                    style={[
                      styles.ticketBadge,
                      {
                        backgroundColor:
                          t.status === 'resolved'
                            ? '#D1FAE5'
                            : t.status === 'in_progress'
                            ? '#FEF3C7'
                            : '#E0F2FE',
                      },
                    ]}
                  >
                    <Text style={styles.ticketBadgeText}>{t.status.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={styles.ticketMsg}>{t.message}</Text>
                <Text style={styles.ticketDate}>{formatDateTimeId(t.created_at)}</Text>
                {!!t.response_note && (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>Tanggapan Tim GRATOZ:</Text>
                    <Text style={styles.replyText}>{t.response_note}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Complaint Modal */}
      <Modal
        visible={ticketModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTicketModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Kirim Pengaduan</Text>
              <TouchableOpacity onPress={() => setTicketModalOpen(false)}>
                <X size={18} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Subjek (mis. Voucher aktif ditolak di kasir)"
                placeholderTextColor={COLORS.slate400}
                style={styles.input}
              />
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Jelaskan detail kendala & kode voucher Anda..."
                placeholderTextColor={COLORS.slate400}
                multiline
                textAlignVertical="top"
                style={[styles.input, { minHeight: 104 }]}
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
                    <Text style={styles.sendText}>Kirim Tiket Pengaduan</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  body: { padding: 14, gap: 14, paddingBottom: 40 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 12,
    height: 44,
    ...SHADOWS.xs,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.slate900 },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  topicTile: {
    width: '23.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
    ...SHADOWS.xs,
  },
  topicTileActive: {
    backgroundColor: COLORS.emerald50,
    borderColor: COLORS.green,
  },
  topicIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate800,
    textAlign: 'center',
    lineHeight: 13,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  resetTopic: { fontSize: 11.5, fontWeight: '800', color: COLORS.green },
  faqItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    paddingTop: 10,
  },
  faqQ: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  faqQText: { flex: 1, fontSize: 13, fontWeight: '800', color: COLORS.slate800 },
  faqA: { marginTop: 6, fontSize: 12.5, color: COLORS.slate600, lineHeight: 18 },
  moreFaqBtn: { alignItems: 'center', paddingTop: 4 },
  moreFaqText: { fontSize: 12, fontWeight: '800', color: COLORS.green },
  contactSub: { fontSize: 12, color: COLORS.slate600, lineHeight: 17 },
  waBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  waBtnText: { fontSize: 12.5, fontWeight: '800', color: COLORS.forest },
  complaintBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.forest,
  },
  complaintBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  ticketRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    paddingTop: 10,
    gap: 4,
  },
  ticketSubject: { flex: 1, fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  ticketBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  ticketBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.slate800 },
  ticketMsg: { fontSize: 12, color: COLORS.slate600, lineHeight: 17 },
  ticketDate: { fontSize: 10.5, color: COLORS.slate400 },
  replyBox: {
    marginTop: 4,
    backgroundColor: COLORS.emerald50,
    borderRadius: 10,
    padding: 9,
    gap: 2,
  },
  replyLabel: { fontSize: 10.5, fontWeight: '800', color: COLORS.forest },
  replyText: { fontSize: 11.5, color: COLORS.slate700 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 24,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  modalTitle: { fontSize: 15.5, fontWeight: '900', color: COLORS.slate900 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.slate900,
  },
  sendBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
