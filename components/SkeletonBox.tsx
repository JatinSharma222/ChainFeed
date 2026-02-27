// components/SkeletonBox.tsx
// Reusable animated shimmer block.
// Uses React Native's built-in Animated API — no native rebuild required.
// Pulses between bgSurface → bgSunken as specified in DESIGN.md §08.

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, ViewStyle } from 'react-native';
import { colors, radii } from '../constants/tokens';

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export default function SkeletonBox({
  width = '100%',
  height,
  borderRadius = radii.sm,
  style,
}: SkeletonBoxProps) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Pulse: 1 → 0.4 → 1, looping forever at 1.4s total (DESIGN.md timing)
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    ).start();

    return () => opacity.stopAnimation(); // clean up on unmount
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.box,
        { width, height, borderRadius, opacity },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.bgSunken,
  },
});