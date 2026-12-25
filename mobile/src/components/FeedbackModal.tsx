import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MessageSquarePlus, Star, X } from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';

const FEEDBACK_CATEGORIES = [
  { key: 'suggestion', label: 'Saran Umum' },
  { key: 'feature', label: 'Ide Fitur' },
  { key: 'ui_ux', label: 'Tampilan & UI' },
  { key: 'partner', label: 'Usul Mitra' },
  { key: 'bug', label: 'Lapor Bug' },
];

export function FeedbackModal({
  visible,
  onClose,
  pageContext = 'mobile',
}: {
  visible: boolean;
  onClose: () => void;
  pageContext?: string;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [category, setCategory] = useState('suggestion');
  const [rating, setRating] = useState(5);
  const [senderName, setSenderName] = useState(user?.name || '');
  const [senderContact, setSenderContact] = useState(user?.phone || user?.email || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (message.trim().length < 5) {
      showToast('Tuliskan masukan minimal 5 karakter.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          category,
          rating,
          message: message.trim(),
          sender_name: user?.name || senderName.trim() || null,
          sender_contact: user?.phone || user?.email || senderContact.trim() || null,
          page_context: pageContext,
        }),
      });
      showToast('Terima kasih! Masukan Anda sudah diterima tim GRATOZ.', 'success');
      setMessage('');
      onClose();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengirim masukan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <MessageSquarePlus size={18} color={COLORS.green} />
              </View>
              <View>
                <Text style={styles.title}>Masukan & Saran</Text>
                <Text style={styles.subtitle}>Bantu kami membuat GRATOZ makin baik</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color={COLORS.slate600} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Topik Masukan</Text>
            <View style={styles.chipRow}>
              {FEEDBACK_CATEGORIES.map((c) => {
                const active = category === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setCategory(c.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Penilaian Pengalaman</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setRating(n)} hitSlop={6}>
                  <Star
                    size={28}
                    color={n <= rating ? COLORS.amber400 : COLORS.slate300}
                    fill={n <= rating ? COLORS.amber400 : 'transparent'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            {!user && (
              <>
                <Text style={styles.label}>Nama (Opsional)</Text>
                <TextInput
                  value={senderName}
                  onChangeText={setSenderName}
                  placeholder="Nama Anda"
                  placeholderTextColor={COLORS.slate400}
                  style={styles.input}
                />
                <Text style={styles.label}>Kontak WA / Email (Opsional)</Text>
                <TextInput
                  value={senderContact}
                  onChangeText={setSenderContact}
                  placeholder="08xx / email@contoh.com"
                  placeholderTextColor={COLORS.slate400}
                  style={styles.input}
                />
              </>
            )}

            <Text style={styles.label}>Pesan / Saran *</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Ceritakan saran, kendala, atau mitra impian Anda..."
              placeholderTextColor={COLORS.slate400}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[styles.input, { minHeight: 100 }]}
            />

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>Kirim Masukan</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.slate900 },
  subtitle: { fontSize: 11.5, color: COLORS.slate500 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18, gap: 10, paddingBottom: 30 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.slate700, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  chipActive: { backgroundColor: COLORS.greenLight, borderColor: COLORS.green },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.slate600 },
  chipTextActive: { color: COLORS.greenDark, fontWeight: '800' },
  starRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    color: COLORS.slate900,
  },
  submitBtn: {
    marginTop: 10,
    backgroundColor: COLORS.green,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
