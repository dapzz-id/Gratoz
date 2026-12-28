import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ExternalLink, FileText, Globe, ShieldCheck } from 'lucide-react-native';
import { PRIVACY_CONTENT, type LegalLang } from '../data/legalContent';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const LEGAL_LANG_KEY = 'gratoz_legal_lang';

export function PrivacyPolicyScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<LegalLang>('id');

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

  const doc = PRIVACY_CONTENT[lang];

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={18} color={COLORS.forest} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={styles.headerTitle}>
          {lang === 'id' ? 'Kebijakan Privasi (UU PDP)' : 'Privacy Policy (UU PDP)'}
        </Text>
        <View style={styles.langSwitch}>
          <Globe size={12} color={COLORS.green} />
          <TouchableOpacity
            onPress={() => switchLang('id')}
            style={[styles.langBtn, lang === 'id' && styles.langBtnActive]}
          >
            <Text style={[styles.langText, lang === 'id' && styles.langTextActive]}>ID</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => switchLang('en')}
            style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
          >
            <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>EN</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: Math.max(insets.bottom + 24, 30) }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#044B2F', '#07663F', '#0B7A4B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroPill}>
              <ShieldCheck size={12} color={COLORS.gold} />
              <Text style={styles.heroPillText}>{doc.badge}</Text>
            </View>
            <Text style={styles.versionText}>{doc.versionLabel}</Text>
          </View>
          <Text style={styles.heroTitle}>{doc.title}</Text>
          <Text style={styles.heroSub}>{doc.subtitle}</Text>
          <Text style={styles.heroMeta}>{doc.effectiveDate}</Text>
          <Text style={styles.heroMeta}>{doc.controllerNote}</Text>
        </LinearGradient>

        <View style={styles.card}>
          {doc.sections.map((section, idx) => (
            <View
              key={section.id}
              style={[styles.sectionBox, idx > 0 && styles.sectionBorder]}
            >
              <Text style={styles.sectionHeading}>{section.heading}</Text>
              {section.paragraphs.map((p, pIdx) => (
                <Text key={pIdx} style={styles.bodyText}>
                  {p}
                </Text>
              ))}
              {section.bullets?.map((b, bIdx) => (
                <View key={bIdx} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Terms')}
            style={styles.primaryAction}
          >
            <FileText size={15} color="#FFFFFF" />
            <Text style={styles.primaryActionText}>
              {lang === 'id' ? 'Syarat & Ketentuan' : 'Terms & Conditions'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL(`https://gratoz.com/privacy?lang=${lang}`)}
            style={styles.secondaryAction}
          >
            <ExternalLink size={14} color={COLORS.forest} />
            <Text style={styles.secondaryActionText}>
              {lang === 'id' ? 'Buka Versi Web' : 'Open Web Version'}
            </Text>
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
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  langSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 99,
  },
  langBtn: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  langBtnActive: {
    backgroundColor: COLORS.forest,
  },
  langText: { fontSize: 11, fontWeight: '800', color: COLORS.slate600 },
  langTextActive: { color: '#FFFFFF' },
  hero: {
    borderRadius: 22,
    padding: 18,
    gap: 8,
    ...SHADOWS.sm,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroPillText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  versionText: { fontSize: 10.5, fontWeight: '700', color: '#D1FAE5' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  heroSub: { fontSize: 12.5, color: '#ECFDF5', lineHeight: 18 },
  heroMeta: { fontSize: 11, color: '#D1FAE5', fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 16,
    gap: 14,
  },
  sectionBox: { gap: 7 },
  sectionBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    paddingTop: 14,
  },
  sectionHeading: { fontSize: 14, fontWeight: '900', color: COLORS.forest },
  bodyText: { fontSize: 12.5, color: COLORS.slate700, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 2 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
    marginTop: 6,
  },
  bulletText: { flex: 1, fontSize: 12.5, color: COLORS.slate700, lineHeight: 18.5 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  primaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.green,
    paddingVertical: 12,
    borderRadius: 14,
  },
  primaryActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  secondaryActionText: { color: COLORS.forest, fontSize: 12, fontWeight: '800' },
});
