import React, { useCallback, useEffect, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bug,
  CheckCircle2,
  Lightbulb,
  MessageSquareHeart,
  Palette,
  Send,
  Star,
  Store,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COLORS, SHADOWS } from '../theme';
import type { AppFeedback } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

const FEEDBACK_CATEGORIES: Array<{
  key: AppFeedback['category'];
  label: string;
  Icon: typeof Lightbulb;
}> = [
  { key: 'feature', label: 'Fitur Baru', Icon: Lightbulb },
  { key: 'ui_ux', label: 'Tampilan / UI', Icon: Palette },
  { key: 'bug', label: 'Kendala / Bug', Icon: Bug },
  { key: 'partner', label: 'Saran Mitra', Icon: Store },
  { key: 'suggestion', label: 'Masukan Umum', Icon: MessageSquareHeart },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Perlu banyak perbaikan',
  2: 'Kurang memuaskan',
  3: 'Cukup baik',
  4: 'Bagus & membantu',
  5: 'Sangat puas!',
};

const STATUS_BADGE: Record<
  AppFeedback['status'],
  { label: string; bg: string; color: string }
> = {
  new: { label: 'Baru', bg: '#E0F2FE', color: '#075985' },
  reviewed: { label: 'Ditinjau', bg: '#FEF3C7', color: '#92400E' },
  planned: { label: 'Masuk Roadmap', bg: '#EDE9FE', color: '#5B21B6' },
  done: { label: 'Selesai', bg: '#D1FAE5', color: '#044B2F' },
};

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

  const [view, setView] = useState<'form' | 'history' | 'sent'>('form');
  const [category, setCategory] = useState<AppFeedback['category']>('suggestion');
  const [rating, setRating] = useState(5);
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [myFeedbacks, setMyFeedbacks] = useState<AppFeedback[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ feedbacks: AppFeedback[] }>('/feedback/mine');
      setMyFeedbacks(res.feedbacks || []);
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => {
    if (!visible) return;
    setView('form');
    if (user) {
      loadHistory();
    }
  }, [visible, user, loadHistory]);

  const handleSubmit = async () => {
    if (message.trim().length < 5) {
      showToast('Tuliskan masukan atau saran minimal 5 karakter.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; feedback: AppFeedback }>('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          category,
          rating: rating || null,
          message: message.trim(),
          sender_name: !user ? senderName.trim() || null : null,
          sender_contact: !user ? senderContact.trim() || null : null,
          page_context: pageContext,
        }),
      });
      if (user && res.feedback) {
        setMyFeedbacks((prev) => [res.feedback, ...prev]);
      }
      setMessage('');
      setSenderName('');
      setSenderContact('');
      setView('sent');
      showToast(res.message || 'Masukan berhasil dikirim.', 'success');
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
          <LinearGradient
            colors={['#044B2F', '#066B44', '#0B7A4B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <MessageSquareHeart size={20} color="#FFD23F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Masukan & Saran</Text>
                <Text style={styles.subtitle}>
                  Bantu kami menyempurnakan pengalaman GRATOZ
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>

          {user && (
            <View style={styles.tabRow}>
              <TouchableOpacity
                onPress={() => setView('form')}
                style={[styles.tabBtn, view !== 'history' && styles.tabBtnActive]}
              >
                <Text
                  style={[styles.tabText, view !== 'history' && styles.tabTextActive]}
                >
                  Tulis Masukan
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setView('history')}
                style={[styles.tabBtn, view === 'history' && styles.tabBtnActive]}
              >
                <Text
                  style={[styles.tabText, view === 'history' && styles.tabTextActive]}
                >
                  Riwayat Saya ({myFeedbacks.length})
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {view === 'sent' ? (
              <View style={styles.sentBox}>
                <View style={styles.sentIcon}>
                  <CheckCircle2 size={32} color={COLORS.green} />
                </View>
                <Text style={styles.sentTitle}>Terima Kasih atas Masukan Anda!</Text>
                <Text style={styles.sentSub}>
                  Tim produk GRATOZ membaca setiap saran dan laporan untuk terus meningkatkan kualitas layanan.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <TouchableOpacity
                    onPress={() => setView('form')}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineBtnText}>Kirim Lagi</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onClose} style={styles.primarySmallBtn}>
                    <Text style={styles.primarySmallBtnText}>Selesai</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : view === 'history' ? (
              loadingHistory ? (
                <View style={{ paddingVertical: 30, alignItems: 'center' }}>
                  <ActivityIndicator color={COLORS.green} />
                </View>
              ) : myFeedbacks.length === 0 ? (
                <Text style={styles.emptyHistory}>
                  Anda belum pernah mengirim masukan atau saran.
                </Text>
              ) : (
                myFeedbacks.map((fb) => {
                  const badge = STATUS_BADGE[fb.status] || STATUS_BADGE.new;
                  return (
                    <View key={fb.id} style={styles.historyCard}>
                      <View style={styles.historyTop}>
                        <Text style={styles.historyDate}>
                          {formatDateTimeId(fb.created_at)}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.badgeText, { color: badge.color }]}>
                            {badge.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.historyMsg}>{fb.message}</Text>
                      {!!fb.admin_note && (
                        <View style={styles.adminNoteBox}>
                          <Text style={styles.adminNoteLabel}>Catatan Tim GRATOZ:</Text>
                          <Text style={styles.adminNoteText}>{fb.admin_note}</Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )
            ) : (
              <>
                <Text style={styles.label}>Topik Masukan</Text>
                <View style={styles.chipRow}>
                  {FEEDBACK_CATEGORIES.map((c) => {
                    const active = category === c.key;
                    const Icon = c.Icon;
                    return (
                      <TouchableOpacity
                        key={c.key}
                        onPress={() => setCategory(c.key)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Icon
                          size={13}
                          color={active ? '#FFFFFF' : COLORS.green}
                        />
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {c.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.label}>Penilaian Pengalaman</Text>
                <View style={styles.starWrap}>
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
                  <Text style={styles.ratingCaption}>{RATING_LABELS[rating]}</Text>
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
                  placeholder="Ceritakan fitur yang diinginkan, kendala, atau mitra favorit yang ingin diajak ke GRATOZ..."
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
                    <>
                      <Send size={15} color="#FFFFFF" />
                      <Text style={styles.submitText}>Kirim Masukan</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 10,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  subtitle: { fontSize: 11.5, color: '#D1FAE5', marginTop: 1 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    padding: 8,
    gap: 6,
    backgroundColor: COLORS.slate50,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.xs,
  },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.slate500 },
  tabTextActive: { color: COLORS.forest, fontWeight: '800' },
  body: { padding: 18, gap: 12, paddingBottom: 32 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.slate800 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.slate700 },
  chipTextActive: { color: '#FFFFFF' },
  starWrap: { alignItems: 'center', gap: 4, paddingVertical: 4 },
  starRow: { flexDirection: 'row', gap: 10 },
  ratingCaption: { fontSize: 11.5, fontWeight: '700', color: COLORS.green },
  input: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.slate900,
    backgroundColor: COLORS.slate50,
  },
  submitBtn: {
    marginTop: 4,
    backgroundColor: COLORS.forest,
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  sentBox: { alignItems: 'center', paddingVertical: 22, gap: 8 },
  sentIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: { fontSize: 16, fontWeight: '900', color: COLORS.slate900, textAlign: 'center' },
  sentSub: {
    fontSize: 12.5,
    color: COLORS.slate600,
    textAlign: 'center',
    lineHeight: 18,
  },
  outlineBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  outlineBtnText: { fontSize: 12.5, fontWeight: '800', color: COLORS.slate700 },
  primarySmallBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.forest,
  },
  primarySmallBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  emptyHistory: {
    paddingVertical: 28,
    textAlign: 'center',
    fontSize: 12.5,
    color: COLORS.slate500,
  },
  historyCard: {
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    padding: 12,
    gap: 6,
    backgroundColor: '#FFFFFF',
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyDate: { fontSize: 11, color: COLORS.slate500, fontWeight: '600' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  historyMsg: { fontSize: 12.5, color: COLORS.slate800, lineHeight: 18 },
  adminNoteBox: {
    marginTop: 4,
    backgroundColor: COLORS.emerald50,
    borderRadius: 10,
    padding: 9,
    gap: 2,
  },
  adminNoteLabel: { fontSize: 10.5, fontWeight: '800', color: COLORS.forest },
  adminNoteText: { fontSize: 11.5, color: COLORS.slate700 },
});
