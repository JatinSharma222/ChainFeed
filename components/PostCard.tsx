// components/PostCard.tsx
// The most important component — defines the app's feel.
// Built to exact spec from DESIGN.md §07.1

import { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts, radii, spacing, shadows } from '@/constants/tokens';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Post {
  id: string;               // unique ID (will be PDA address in production)
  author: string;           // full wallet address
  content: string;          // post text (max 280 chars)
  timestamp: number;        // unix timestamp in seconds
  stakeAmount: number;      // in lamports (1_000_000 = 0.001 SOL)
  tipsReceived: number;     // in lamports
  spamCount: number;        // number of spam reports
  isRemoved: boolean;       // true if stake was slashed
  arweaveTxId: string;      // Arweave TX ID (shown in future)
}

interface PostCardProps {
  post: Post;
  isCurrentUser?: boolean;  // true if this post belongs to the connected wallet
  onTip?: (postId: string) => void;
  onReport?: (postId: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Shortens a wallet address: "8xA1b2...c3D4"
function shortenAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Converts a unix timestamp to a relative string: "3m ago", "2h ago"
function timeAgo(timestamp: number): string {
  const seconds = Math.floor(Date.now() / 1000) - timestamp;
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// Converts lamports to a SOL string: "0.0010 SOL"
function lamportsToSol(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(4);
}

// First 2 chars of address for avatar fallback initials
function avatarInitials(address: string): string {
  return address.slice(0, 2).toUpperCase();
}

// ─── Component ────────────────────────────────────────────────────────────────

export function PostCard({
  post,
  isCurrentUser = false,
  onTip,
  onReport,
}: PostCardProps) {
  const router = useRouter();
  const [tipped, setTipped] = useState(false);
  const [reported, setReported] = useState(false);

  // Removed/slashed state — dimmed with community notice
  if (post.isRemoved) {
    return (
      <View style={[styles.card, styles.cardRemoved]}>
        <Text style={styles.removedText}>Removed by community</Text>
      </View>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isCurrentUser && styles.cardCurrentUser,
        pressed && styles.cardPressed,
      ]}
      onPress={() => router.push(`/profile/${post.author}`)}
    >
      {/* ── Author row ──────────────────────────────────────────────────── */}
      <View style={styles.authorRow}>

        {/* Avatar circle — initials fallback */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarInitials(post.author)}</Text>
          </View>
          {/* Brand ring on current user's posts */}
          {isCurrentUser && <View style={styles.avatarRing} />}
        </View>

        {/* Shortened address · timestamp */}
        <View style={styles.authorMeta}>
          <Text style={styles.authorAddress}>
            {shortenAddress(post.author)}
          </Text>
          <Text style={styles.dot}> · </Text>
          <Text style={styles.timestamp}>{timeAgo(post.timestamp)}</Text>
        </View>
      </View>

      {/* ── Post content ────────────────────────────────────────────────── */}
      <Text style={styles.content}>{post.content}</Text>

      {/* ── Divider ─────────────────────────────────────────────────────── */}
      <View style={styles.divider} />

      {/* ── Action row ──────────────────────────────────────────────────── */}
      <View style={styles.actionRow}>

        {/* SOL stake amount — DM Mono always */}
        <Text style={styles.solAmount}>
          ◈ {lamportsToSol(post.stakeAmount)} SOL
        </Text>

        <View style={styles.actionButtons}>

          {/* Tip button */}
          <Pressable
            style={({ pressed }) => [
              styles.tipButton,
              (pressed || tipped) && styles.tipButtonActive,
            ]}
            onPress={() => {
              setTipped(true);
              onTip?.(post.id);
            }}
          >
            <Text style={[styles.tipText, tipped && styles.tipTextActive]}>
              ♡ Tip
            </Text>
          </Pressable>

          {/* Report button — ghost */}
          <Pressable
            style={({ pressed }) => [
              styles.reportButton,
              (pressed || reported) && styles.reportButtonActive,
            ]}
            onPress={() => {
              setReported(true);
              onReport?.(post.id);
            }}
          >
            <Text style={[styles.reportIcon, reported && styles.reportIconActive]}>
              ⚑
            </Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Card container — Layer 1 from DESIGN.md §05
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderFaint,
    ...shadows.card,
  },
  cardCurrentUser: {
    borderLeftWidth: 2,
    borderLeftColor: colors.brand,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
  },
  cardRemoved: {
    opacity: 0.4,
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  removedText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.06 * 12,
  },

  // Author row
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radii.circle,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    color: colors.brand,
  },
  avatarRing: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: radii.circle,
    borderWidth: 2,
    borderColor: colors.brandRing,
  },
  authorMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorAddress: {
    fontFamily: fonts.mono,
    fontSize: 13,
    letterSpacing: 0.02 * 13,
    color: colors.textPrimary,
  },
  dot: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
  },
  timestamp: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
  },

  // Content
  content: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 15 * 1.65,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },

  // Divider
  divider: {
    height: 1,
    backgroundColor: colors.borderFaint,
    marginBottom: spacing.md,
  },

  // Action row
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  solAmount: {
    fontFamily: fonts.mono,
    fontSize: 13,
    letterSpacing: 0.02 * 13,
    color: colors.textSecondary,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  // Tip button — pill, brand-muted bg, brand text
  tipButton: {
    backgroundColor: colors.brandMuted,
    borderRadius: radii.pill,
    height: 30,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipButtonActive: {
    backgroundColor: colors.brand,
  },
  tipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.brand,
  },
  tipTextActive: {
    color: colors.textOnBrand,
  },

  // Report button — ghost
  reportButton: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportButtonActive: {
    backgroundColor: colors.dangerBg,
  },
  reportIcon: {
    fontSize: 16,
    color: colors.textTertiary,
  },
  reportIconActive: {
    color: colors.danger,
  },
});