import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, Lock, Sparkles, X } from 'lucide-react-native';
import type { Category } from '../types/gratoz';
import { COLORS, SHADOWS } from '../theme';
import { CategoryIcon } from './CategoryIcon';

interface ComingSoonModalProps {
  category: Category | null;
  visible: boolean;
  onClose: () => void;
  onNotify?: (category: Category) => void;
}

export function ComingSoonModal({
  category,
  visible,
  onClose,
  onNotify,
}: ComingSoonModalProps) {
  if (!category) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <X size={18} color={COLORS.slate500} />
          </TouchableOpacity>

          <LinearGradient
            colors={[COLORS.slate900, COLORS.slate800]}
            style={styles.hero}
          >
            <View style={styles.iconCircle}>
              <CategoryIcon iconKey={category.icon_key} size={28} color={COLORS.gold} />
            </View>
            <View style={styles.lockPill}>
              <Lock size={11} color="#0F172A" />
              <Text style={styles.lockPillText}>SEGERA HADIR</Text>
            </View>
            <Text style={styles.title}>{category.name}</Text>
            <Text style={styles.tagline}>{category.tagline}</Text>
          </LinearGradient>

          <View style={styles.body}>
            <Text style={styles.desc}>{category.description}</Text>
            <View style={styles.noteBox}>
              <Sparkles size={15} color={COLORS.green} />
              <Text style={styles.noteText}>
                {category.activation_note ||
                  'Kategori ini sedang disiapkan dan akan segera dibuka untuk seluruh member GRATOZ.'}
              </Text>
            </View>

            <View style={styles.actions}>
              {onNotify && (
                <TouchableOpacity
                  onPress={() => {
                    onNotify(category);
                    onClose();
                  }}
                  style={styles.notifyBtn}
                >
                  <Bell size={16} color={COLORS.slate950} />
                  <Text style={styles.notifyText}>Ingatkan Saya Saat Rilis</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.okBtn}>
                <Text style={styles.okText}>Mengerti</Text>
              </TouchableOpacity>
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
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,183,0,0.35)',
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    marginBottom: 8,
  },
  lockPillText: { fontSize: 10, fontWeight: '900', color: COLORS.slate950, letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  tagline: { fontSize: 12.5, color: '#CBD5E1', marginTop: 4, textAlign: 'center' },
  body: { padding: 20, gap: 14 },
  desc: { fontSize: 13.5, color: COLORS.slate600, lineHeight: 20, textAlign: 'center' },
  noteBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.greenLight,
    padding: 12,
    borderRadius: 14,
    alignItems: 'flex-start',
  },
  noteText: { flex: 1, fontSize: 12, color: COLORS.greenDark, fontWeight: '600', lineHeight: 17 },
  actions: { gap: 8, marginTop: 4 },
  notifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    paddingVertical: 13,
    borderRadius: 14,
  },
  notifyText: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate950 },
  okBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
  },
  okText: { fontSize: 13.5, fontWeight: '700', color: COLORS.slate700 },
});
