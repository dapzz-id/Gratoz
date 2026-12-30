import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertCircle, AlertTriangle, Check, Info, X } from 'lucide-react-native';
import { sanitizeUserErrorMessage } from '../api/client';
import { COLORS, SHADOWS } from '../theme';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  title?: string;
  duration?: number;
}

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message: string;
  duration: number;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, options?: ToastOptions) => void;
}

const MAX_VISIBLE_TOASTS = 4;

const TOAST_THEME: Record<
  ToastType,
  {
    defaultTitle: string;
    cardBorder: string;
    glowColors: [string, string];
    iconColors: [string, string];
    ringColor: string;
    titleColor: string;
    dotColor: string;
    progressColors: [string, string];
    Icon: typeof Check;
  }
> = {
  success: {
    defaultTitle: 'Berhasil',
    cardBorder: 'rgba(167, 243, 208, 0.95)',
    glowColors: ['rgba(209, 250, 229, 0.85)', 'rgba(255, 255, 255, 0)'],
    iconColors: ['#10B981', '#0B7A4B'],
    ringColor: 'rgba(52, 211, 153, 0.65)',
    titleColor: '#0B7A4B',
    dotColor: '#10B981',
    progressColors: ['#0B7A4B', '#34D399'],
    Icon: Check,
  },
  error: {
    defaultTitle: 'Terjadi Kendala',
    cardBorder: 'rgba(254, 205, 211, 0.95)',
    glowColors: ['rgba(255, 228, 230, 0.85)', 'rgba(255, 255, 255, 0)'],
    iconColors: ['#FB7185', '#E11D48'],
    ringColor: 'rgba(251, 113, 133, 0.65)',
    titleColor: '#E11D48',
    dotColor: '#F43F5E',
    progressColors: ['#E11D48', '#FBBF24'],
    Icon: AlertCircle,
  },
  warning: {
    defaultTitle: 'Peringatan',
    cardBorder: 'rgba(253, 230, 138, 0.95)',
    glowColors: ['rgba(254, 243, 199, 0.88)', 'rgba(255, 255, 255, 0)'],
    iconColors: ['#FBBF24', '#D97706'],
    ringColor: 'rgba(251, 191, 36, 0.7)',
    titleColor: '#B45309',
    dotColor: '#F59E0B',
    progressColors: ['#D97706', '#FDE047'],
    Icon: AlertTriangle,
  },
  info: {
    defaultTitle: 'Informasi',
    cardBorder: 'rgba(186, 230, 253, 0.95)',
    glowColors: ['rgba(224, 242, 254, 0.85)', 'rgba(255, 255, 255, 0)'],
    iconColors: ['#38BDF8', '#0284C7'],
    ringColor: 'rgba(56, 189, 248, 0.65)',
    titleColor: '#0369A1',
    dotColor: '#0EA5E9',
    progressColors: ['#0284C7', '#38BDF8'],
    Icon: Info,
  },
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const theme = TOAST_THEME[toast.type];
  const Icon = theme.Icon;
  const enterAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();

    Animated.timing(progressAnim, {
      toValue: 0,
      duration: toast.duration,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  }, [enterAnim, progressAnim, toast.duration]);

  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 0],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.card,
        {
          borderColor: theme.cardBorder,
          opacity: enterAnim,
          transform: [{ translateY }],
        },
      ]}
    >
      <LinearGradient
        colors={theme.glowColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.glow}
      />

      <View style={styles.row}>
        <View style={[styles.iconOuter, { borderColor: theme.ringColor }]}>
          <LinearGradient
            colors={theme.iconColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconBox}
          >
            <Icon
              size={19}
              color="#FFFFFF"
              strokeWidth={toast.type === 'success' ? 2.75 : 2.3}
            />
          </LinearGradient>
        </View>

        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <View style={[styles.dot, { backgroundColor: theme.dotColor }]} />
            <Text style={[styles.title, { color: theme.titleColor }]}>
              {toast.title}
            </Text>
          </View>
          <Text style={styles.message}>{toast.message}</Text>
        </View>

        <TouchableOpacity
          onPress={() => onDismiss(toast.id)}
          style={styles.closeBtn}
          hitSlop={8}
        >
          <X size={13} color={COLORS.slate600} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <View style={styles.progressTrack}>
        <Animated.View style={{ width: progressWidth, height: '100%' }}>
          <LinearGradient
            colors={theme.progressColors}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success', options?: ToastOptions) => {
      const id = Date.now() + Math.floor(Math.random() * 10000);
      const duration = options?.duration ?? (type === 'error' ? 4600 : 3800);
      const title = options?.title ?? TOAST_THEME[type].defaultTitle;
      const safeMessage =
        type === 'error' || type === 'warning' ? sanitizeUserErrorMessage(message) : message;

      setToasts((prev) => {
        const next = [...prev, { id, type, title, message: safeMessage, duration }];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next[0];
          const old = timersRef.current.get(evicted.id);
          if (old) {
            clearTimeout(old);
            timersRef.current.delete(evicted.id);
          }
          return next.slice(next.length - MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      const timer = setTimeout(() => dismiss(id), duration);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <View pointerEvents="box-none" style={styles.container}>
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 38,
    left: 12,
    right: 12,
    zIndex: 9999,
    gap: 10,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 368,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  glow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 130,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconOuter: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  title: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  message: {
    color: COLORS.slate900,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(241,245,249,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: COLORS.slate100,
  },
});
