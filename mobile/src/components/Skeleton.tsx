import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function SkeletonBox({
  width = '100%',
  height,
  borderRadius = 12,
  style,
}: SkeletonBoxProps) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: '#E2E8F0',
          opacity,
        },
        style,
      ]}
    />
  );
}

export function ListRowSkeleton() {
  return (
    <View style={styles.rowCard}>
      <SkeletonBox width={64} height={64} borderRadius={14} />
      <View style={styles.rowBody}>
        <SkeletonBox width="78%" height={14} borderRadius={7} />
        <SkeletonBox width="52%" height={11} borderRadius={6} />
        <View style={styles.rowBadges}>
          <SkeletonBox width={58} height={16} borderRadius={8} />
          <SkeletonBox width={74} height={12} borderRadius={6} />
        </View>
      </View>
    </View>
  );
}

export function OfferCardSkeleton({ width = 182 }: { width?: number | `${number}%` }) {
  return (
    <View style={[styles.offerCard, { width }]}>
      <SkeletonBox width="100%" height={112} borderRadius={0} />
      <View style={styles.offerBody}>
        <SkeletonBox width="45%" height={16} borderRadius={8} />
        <SkeletonBox width="85%" height={13} borderRadius={7} />
        <SkeletonBox width="60%" height={11} borderRadius={6} />
      </View>
    </View>
  );
}

export function HeroBannerSkeleton() {
  return (
    <View style={styles.heroCard}>
      <View style={styles.heroLeft}>
        <SkeletonBox width={90} height={18} borderRadius={9} />
        <SkeletonBox width="85%" height={20} borderRadius={8} />
        <SkeletonBox width="65%" height={13} borderRadius={7} />
      </View>
      <SkeletonBox width={88} height={88} borderRadius={18} />
    </View>
  );
}

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  rowBody: {
    flex: 1,
    gap: 8,
  },
  rowBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  offerCard: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  offerBody: {
    padding: 10,
    gap: 7,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  heroLeft: {
    flex: 1,
    gap: 9,
  },
});
