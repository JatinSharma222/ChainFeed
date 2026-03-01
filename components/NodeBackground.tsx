// components/NodeBackground.tsx
// Animated floating dot network used on Landing, Connect, and Feed screens.
// Dark mode: higher opacity for onboarding screens.
// Light mode: subtle ambient layer behind the feed.
// No external dependencies — pure React Native Animated API.

import React, { useEffect, useRef, memo } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { colors } from '@/constants/tokens';

// ─── Types ────────────────────────────────────────────────────────────────────

interface NodeData {
  x: Animated.Value;
  y: Animated.Value;
  opacity: Animated.Value;
  scale: Animated.Value;
  size: number;
  initialX: number;
  initialY: number;
}

interface NodeBackgroundProps {
  /** 'dark' for landing/connect screens, 'light' for the feed */
  mode?: 'dark' | 'light';
  /** Override node count (defaults: dark=28, light=22) */
  nodeCount?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Picks a new random target and animates there, then loops indefinitely */
function driftNode(
  xAnim: Animated.Value,
  yAnim: Animated.Value,
  W: number,
  H: number,
) {
  const newX     = Math.random() * W;
  const newY     = Math.random() * H;
  const duration = 7000 + Math.random() * 8000; // 7-15s per leg

  Animated.parallel([
    Animated.timing(xAnim, {
      toValue: newX,
      duration,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: true,
    }),
    Animated.timing(yAnim, {
      toValue: newY,
      duration,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: true,
    }),
  ]).start(({ finished }) => {
    // Keep looping even if animation was interrupted during unmount
    if (finished) driftNode(xAnim, yAnim, W, H);
  });
}

/** Pulse opacity and scale independently on each node */
function pulseNode(
  opacityAnim: Animated.Value,
  scaleAnim: Animated.Value,
  minOpacity: number,
  maxOpacity: number,
) {
  const duration = 2500 + Math.random() * 2500; // 2.5-5s cycle

  Animated.loop(
    Animated.sequence([
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: maxOpacity,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1.4,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: minOpacity,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]),
  ).start();
}

// ─── Component ────────────────────────────────────────────────────────────────

export const NodeBackground = memo(function NodeBackground({
  mode = 'dark',
  nodeCount,
}: NodeBackgroundProps) {
  const { width: W, height: H } = useWindowDimensions();

  const isDark = mode === 'dark';
  const count  = nodeCount ?? (isDark ? 28 : 22);

  // Opacity ranges differ per mode — dark is bolder, light stays ambient
  const minOpacity = isDark ? 0.30 : 0.12;
  const maxOpacity = isDark ? 0.65 : 0.30;

  // Build node data once on mount
  const nodesRef = useRef<NodeData[]>([]);
  if (nodesRef.current.length === 0) {
    for (let i = 0; i < count; i++) {
      const startX = Math.random() * W;
      const startY = Math.random() * H;
      nodesRef.current.push({
        x:        new Animated.Value(startX),
        y:        new Animated.Value(startY),
        opacity:  new Animated.Value(minOpacity + Math.random() * (maxOpacity - minOpacity)),
        scale:    new Animated.Value(1),
        size:     Math.random() * (isDark ? 3.5 : 2.5) + (isDark ? 1.5 : 1),
        initialX: startX,
        initialY: startY,
      });
    }
  }

  useEffect(() => {
    const nodes = nodesRef.current;

    nodes.forEach((node, i) => {
      // Stagger drift start so all nodes don't move at once
      const driftDelay = i * 180;
      setTimeout(() => driftNode(node.x, node.y, W, H), driftDelay);

      // Stagger pulse start
      const pulseDelay = i * 120;
      setTimeout(
        () => pulseNode(node.opacity, node.scale, minOpacity, maxOpacity),
        pulseDelay,
      );
    });

    // Cleanup: stopping animations is handled by component unmount
    return () => {
      nodes.forEach((node) => {
        node.x.stopAnimation();
        node.y.stopAnimation();
        node.opacity.stopAnimation();
        node.scale.stopAnimation();
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {nodesRef.current.map((node, i) => (
        <Animated.View
          key={i}
          style={[
            styles.node,
            {
              width:  node.size * 2,
              height: node.size * 2,
              borderRadius: node.size,
              backgroundColor: colors.brand,
              opacity: node.opacity,
              transform: [
                { translateX: node.x },
                { translateY: node.y },
                { scale: node.scale },
              ],
              // Warm glow via shadow — visible on both dark and light
              shadowColor: colors.brand,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: isDark ? 0.8 : 0.5,
              shadowRadius: node.size * 3,
              elevation: 0, // Android shadow not needed — just use color
            },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  node: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});