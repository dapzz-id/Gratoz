import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Globe,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import {
  PRIVACY_CONTENT,
  TERMS_CONTENT,
  type LegalLang,
} from '../data/legalContent';
import { COLORS, SHADOWS } from '../theme';

const LEGAL_LANG_KEY = 'gratoz_legal_lang';

interface LegalConsentModalProps {
  visible: boolean;
  onClose?: () => void;
  onAgreed: () => void | Promise<void>;
  mandatory?: boolean;
  submitting?: boolean;
}

export function LegalConsentModal({
  visible,
  onClose,
  onAgreed,
  mandatory = false,
  submitting = false,
}: LegalConsentModalProps) {
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<LegalLang>('id');
  const [step, setStep] = useState<1 | 2>(1);
  const [termsRead, setTermsRead] = useState(false);
  const [privacyRead, setPrivacyRead] = useState(false);
  const [finalChecked, setFinalChecked] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const viewportHeightRef = useRef(0);
  const contentHeightRef = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(LEGAL_LANG_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'id') setLang(saved);
      })
      .catch(() => {});
  }, []);

  const switchLang = (next: LegalLang) => {
    setLang(next);
    AsyncStorage.setItem(LEGAL_LANG_KEY, next).catch(() => {});
  };

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setTermsRead(false);
    setPrivacyRead(false);
    setFinalChecked(false);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [visible, step, lang]);

  const markReachedIfFits = () => {
    if (
      viewportHeightRef.current > 0 &&
      contentHeightRef.current > 0 &&
      contentHeightRef.current <= viewportHeightRef.current + 24
    ) {
      if (step === 1) setTermsRead(true);
      else setPrivacyRead(true);
    }
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const atBottom =
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 28;
    if (atBottom) {
      if (step === 1) setTermsRead(true);
      else setPrivacyRead(true);
    }
  };

  const doc = step === 1 ? TERMS_CONTENT[lang] : PRIVACY_CONTENT[lang];
  const hasReachedBottom = step === 1 ? termsRead : privacyRead;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!mandatory && onClose) onClose();
      }}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { paddingBottom: Math.max(insets.bottom + 14, 18) }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <View style={styles.stepPill}>
                {step === 1 ? (
                  <FileText size={13} color={COLORS.gold} />
                ) : (
                  <ShieldCheck size={13} color={COLORS.gold} />
                )}
                <Text style={styles.stepPillText}>
                  {lang === 'id' ? `Langkah ${step} dari 2` : `Step ${step} of 2`}
                </Text>
              </View>

              <View style={styles.headerRight}>
                <View style={styles.langSwitch}>
                  <Globe size={11} color="#D1FAE5" />
                  <TouchableOpacity
                    onPress={() => switchLang('id')}
                    style={[styles.langBtn, lang === 'id' && styles.langBtnActive]}
                  >
                    <Text style={[styles.langText, lang === 'id' && styles.langTextActive]}>
                      ID
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => switchLang('en')}
                    style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
                  >
                    <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>
                      EN
                    </Text>
                  </TouchableOpacity>
                </View>

                {!mandatory && onClose && (
                  <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                    <X size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <Text style={styles.headerTitle}>{doc.title}</Text>
            <Text style={styles.headerMeta}>
              {doc.versionLabel} • {doc.effectiveDate}
            </Text>

            <View style={styles.progressTrackRow}>
              <View style={[styles.progressBar, styles.progressActive]} />
              <View
                style={[styles.progressBar, step === 2 && styles.progressActive]}
              />
            </View>
          </View>

          {/* Scrollable Legal Body */}
          <ScrollView
            ref={scrollRef}
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            onLayout={(e) => {
              viewportHeightRef.current = e.nativeEvent.layout.height;
              markReachedIfFits();
            }}
            onContentSizeChange={(_w, h) => {
              contentHeightRef.current = h;
              markReachedIfFits();
            }}
            onScroll={handleScroll}
            scrollEventThrottle={16}
          >
            <Text style={styles.subtitleBox}>{doc.subtitle}</Text>

            {doc.sections.map((section) => (
              <View key={section.id} style={styles.sectionBox}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                {section.paragraphs.map((p, idx) => (
                  <Text key={idx} style={styles.bodyText}>
                    {p}
                  </Text>
                ))}
                {section.bullets?.map((b, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <View style={styles.bulletDot} />
                    <Text style={styles.bulletText}>{b}</Text>
                  </View>
                ))}
              </View>
            ))}

            <Text style={styles.endNote}>
              — {lang === 'id' ? 'Akhir Dokumen' : 'End of Document'} ({doc.versionLabel}) —
            </Text>
          </ScrollView>

          {/* Footer Controls */}
          <View style={styles.footer}>
            {!hasReachedBottom ? (
              <TouchableOpacity
                onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
                style={styles.scrollPrompt}
              >
                <ArrowDown size={13} color="#92400E" />
                <Text style={styles.scrollPromptText}>
                  {lang === 'id'
                    ? 'Gulir hingga paling bawah untuk lanjut'
                    : 'Scroll to the bottom to continue'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.readDonePill}>
                <CheckCircle2 size={14} color={COLORS.green} />
                <Text style={styles.readDoneText}>
                  {lang === 'id'
                    ? step === 1
                      ? 'Syarat & Ketentuan telah dibaca hingga selesai.'
                      : 'Kebijakan Privasi (UU PDP) telah dibaca hingga selesai.'
                    : step === 1
                    ? 'Terms & Conditions read completely.'
                    : 'Privacy Policy read completely.'}
                </Text>
              </View>
            )}

            {step === 2 && (
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!privacyRead}
                onPress={() => setFinalChecked((v) => !v)}
                style={[
                  styles.finalCheckBox,
                  !privacyRead && { opacity: 0.5 },
                ]}
              >
                <View
                  style={[
                    styles.checkbox,
                    finalChecked && styles.checkboxChecked,
                  ]}
                >
                  {finalChecked && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                </View>
                <Text style={styles.finalCheckText}>
                  {lang === 'id'
                    ? 'Saya telah membaca seluruh S&K serta Kebijakan Privasi, dan menyetujui pemrosesan data pribadi sesuai UU PDP.'
                    : 'I have read both Terms & Privacy Policy and consent to personal data processing under Indonesia UU PDP.'}
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.btnRow}>
              {step === 2 && (
                <TouchableOpacity
                  onPress={() => setStep(1)}
                  style={styles.backStepBtn}
                >
                  <ArrowLeft size={14} color={COLORS.slate700} />
                  <Text style={styles.backStepText}>
                    {lang === 'id' ? 'S&K' : 'Terms'}
                  </Text>
                </TouchableOpacity>
              )}

              {step === 1 ? (
                <TouchableOpacity
                  disabled={!termsRead}
                  onPress={() => setStep(2)}
                  style={[styles.nextStepBtn, !termsRead && styles.btnDisabled]}
                >
                  <Text
                    style={[
                      styles.nextStepText,
                      !termsRead && { color: COLORS.slate400 },
                    ]}
                  >
                    {lang === 'id'
                      ? 'Setuju & Baca Kebijakan Privasi'
                      : 'Agree & Read Privacy Policy'}
                  </Text>
                  <ArrowRight
                    size={15}
                    color={termsRead ? COLORS.slate950 : COLORS.slate400}
                  />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  disabled={!privacyRead || !finalChecked || submitting}
                  onPress={() => onAgreed()}
                  style={[
                    styles.confirmBtn,
                    (!privacyRead || !finalChecked || submitting) && styles.btnDisabled,
                  ]}
                >
                  <CheckCircle2
                    size={15}
                    color={privacyRead && finalChecked ? '#FFFFFF' : COLORS.slate400}
                  />
                  <Text
                    style={[
                      styles.confirmText,
                      (!privacyRead || !finalChecked) && { color: COLORS.slate400 },
                    ]}
                  >
                    {submitting
                      ? lang === 'id'
                        ? 'Menyimpan...'
                        : 'Saving...'
                      : lang === 'id'
                      ? 'Saya Setuju & Konfirmasi (UU PDP)'
                      : 'I Agree & Confirm (UU PDP)'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.62)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    height: '88%',
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  header: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  stepPillText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  langSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 99,
  },
  langBtn: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  langBtnActive: { backgroundColor: '#FFFFFF' },
  langText: { fontSize: 10.5, fontWeight: '800', color: '#ECFDF5' },
  langTextActive: { color: COLORS.forest },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#FFFFFF' },
  headerMeta: { fontSize: 11, color: '#D1FAE5', fontWeight: '600' },
  progressTrackRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  progressBar: {
    flex: 1,
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  progressActive: { backgroundColor: COLORS.gold },
  scrollArea: { flex: 1, backgroundColor: '#FAFDFB' },
  scrollContent: { padding: 16, gap: 12 },
  subtitleBox: {
    fontSize: 12,
    color: COLORS.slate600,
    lineHeight: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 14,
    padding: 12,
  },
  sectionBox: { gap: 5 },
  sectionHeading: { fontSize: 13, fontWeight: '900', color: COLORS.forest },
  bodyText: { fontSize: 12, color: COLORS.slate700, lineHeight: 18.5 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 2 },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.green,
    marginTop: 6,
  },
  bulletText: { flex: 1, fontSize: 12, color: COLORS.slate700, lineHeight: 18 },
  endNote: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.green,
    paddingVertical: 8,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  scrollPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  scrollPromptText: { fontSize: 11, fontWeight: '800', color: '#92400E' },
  readDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  readDoneText: { flex: 1, fontSize: 11, fontWeight: '800', color: COLORS.forest },
  finalCheckBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: '#F4FAF6',
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    borderRadius: 12,
    padding: 10,
  },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.slate300,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  finalCheckText: { flex: 1, fontSize: 11, color: COLORS.slate800, lineHeight: 16 },
  btnRow: { flexDirection: 'row', gap: 8 },
  backStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  backStepText: { fontSize: 12, fontWeight: '800', color: COLORS.slate700 },
  nextStepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.gold,
    borderRadius: 99,
    paddingVertical: 12,
  },
  nextStepText: { fontSize: 12.5, fontWeight: '900', color: COLORS.slate950 },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.green,
    borderRadius: 99,
    paddingVertical: 12,
  },
  confirmText: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  btnDisabled: { backgroundColor: COLORS.slate200 },
});
