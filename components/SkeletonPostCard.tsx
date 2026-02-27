// components/SkeletonPostCard.tsx
// Pixel-accurate skeleton placeholder for PostCard.
// Matches PostCard's padding, avatar size, and action row layout from DESIGN.md §07.1.
// Import and use wherever PostCard would appear while loading.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii, spacing, shadows } from '../constants/tokens';
import SkeletonBox from './SkeletonBox';

export default function SkeletonPostCard() {
  return (
    <View style={styles.card}>

      {/* ── Author row: avatar circle + address + timestamp ── */}
      <View style={styles.authorRow}>
        {/* Avatar — 32px circle, matches PostCard exactly */}
        <SkeletonBox
          width={32}
          height={32}
          borderRadius={radii.circle}
          style={styles.avatar}
        />

        <View style={styles.authorMeta}>
          {/* Wallet address line */}
          <SkeletonBox width={120} height={12} borderRadius={4} />
          {/* Timestamp line */}
          <SkeletonBox width={60} height={10} borderRadius={4} style={styles.timestampSkeleton} />
        </View>
      </View>

      {/* ── Post content — two lines ── */}
      <SkeletonBox width="100%" height={12} borderRadius={4} style={styles.contentLine} />
      <SkeletonBox width="75%"  height={12} borderRadius={4} style={styles.contentLine} />
      <SkeletonBox width="90%"  height={12} borderRadius={4} style={styles.contentLine} />

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── Action row: SOL amount left, buttons right ── */}
      <View style={styles.actionRow}>
        <SkeletonBox width={80}  height={12} borderRadius={4} />
        <View style={styles.actionButtons}>
          <SkeletonBox width={56} height={28} borderRadius={radii.pill} />
          <SkeletonBox width={28} height={28} borderRadius={radii.sm}   />
        </View>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: spacing.lg,
    ...shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
  },

  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatar: {
    marginRight: 10,
  },
  authorMeta: {
    gap: 6,
    flex: 1,
  },
  timestampSkeleton: {
    marginTop: 4,
  },

  contentLine: {
    marginBottom: 8,
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.06)',
    marginVertical: spacing.md,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
});