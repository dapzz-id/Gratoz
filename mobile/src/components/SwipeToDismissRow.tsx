import React, { useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Trash2 } from 'lucide-react-native';

interface SwipeToDismissRowProps {
  children: React.ReactNode;
  onDismiss: () => void | Promise<void>;
  dismissLabel?: string;
  disabled?: boolean;
}

/**
 * Horizontal swipe-left-to-dismiss wrapper using PanResponder & native driver transform.
 * Yields smoothly to vertical ScrollView scrolling until clear horizontal intent is detected.
 */
export function SwipeToDismissRow({
  children,
  onDismiss,
  dismissLabel = 'Arsipkan',
  disabled = false,
}: SwipeToDismissRowProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const [dismissing, setDismissing] = useState(false);

  const THRESHOLD = -84;

  const triggerDismiss = () => {
    if (disabled || dismissing) return;
    setDismissing(true);
    Animated.timing(translateX, {
      toValue: -360,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      void Promise.resolve(onDismiss()).finally(() => {
        setDismissing(false);
        translateX.setValue(0);
      });
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) => {
        if (disabled || dismissing) return false;
        return Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4;
      },
      onPanResponderMove: (_evt, gesture) => {
        if (disabled || dismissing) return;
        const clamped = gesture.dx < 0 ? Math.max(gesture.dx, -160) : Math.min(gesture.dx * 0.15, 18);
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dx <= THRESHOLD) {
          triggerDismiss();
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return (
    <View style={styles.container}>
      <View style={styles.backdrop}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={triggerDismiss}
          style={styles.backdropAction}
        >
          <Trash2 size={16} color="#FFFFFF" />
          <Text style={styles.backdropText}>{dismissLabel}</Text>
        </TouchableOpacity>
      </View>

      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.foreground, { transform: [{ translateX }] }]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 18,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#E11D48',
    borderRadius: 18,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 18,
  },
  backdropAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backdropText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  foreground: {
    width: '100%',
  },
});
