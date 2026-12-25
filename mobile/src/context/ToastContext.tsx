import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../theme';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
      setTimeout(() => {
        dismiss(id);
      }, 3400);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <View pointerEvents="box-none" style={styles.container}>
        {toasts.map((toast) => {
          const bg =
            toast.type === 'success'
              ? COLORS.green
              : toast.type === 'error'
              ? COLORS.red600
              : COLORS.slate900;
          const border =
            toast.type === 'success'
              ? COLORS.greenDark
              : toast.type === 'error'
              ? COLORS.red700
              : COLORS.slate700;
          return (
            <Animated.View
              key={toast.id}
              style={[styles.toast, { backgroundColor: bg, borderColor: border }]}
            >
              {toast.type === 'success' && <CheckCircle2 size={18} color="#FFFFFF" />}
              {toast.type === 'error' && <AlertCircle size={18} color="#FFFFFF" />}
              {toast.type === 'info' && <Info size={18} color="#FFFFFF" />}
              <Text style={styles.message}>{toast.message}</Text>
              <TouchableOpacity onPress={() => dismiss(toast.id)} hitSlop={8}>
                <X size={16} color="rgba(255,255,255,0.85)" />
              </TouchableOpacity>
            </Animated.View>
          );
        })}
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
    left: 16,
    right: 16,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    ...SHADOWS.lg,
  },
  message: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
