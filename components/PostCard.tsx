// components/PostCard.tsx
// The core feed card. Shows post content, author, timestamp, tip button, report button.
// Matches the design system in DESIGN.md exactly.
//
// Props:
//   compact  — true when rendered inside masonry columns (~175px wide).
//              Reduces padding, font sizes, and collapses the action row vertically.
//
// Edge cases handled:
//  - Future timestamps (negative diff from device clock skew) → shows "just now"
//  - Empty content string on a non-removed post → shows a placeholder
//  - Very short wallet address (< 8 chars) → shortAddress guard
//  - Post with whitespace-only content → treated same as empty

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { PublicKey, Transaction } from '@solana/web3.js';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PostAccount, buildReportSpamInstruction, getConnection } from '../lib/anchor';
import TipButton from './TipButton';
import { useAppStore } from '../store/useAppStore';
import { colors, fonts, radii, spacing, shadows } from '../constants/tokens';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function shortAddress(address: string): string {
  if (address.length < 8) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function timeAgo(unixSeconds: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diff < 60)     return 'now';
  if (diff < 3600)   return `${Math.floor(diff / 60)}m`;
  if (diff < 86400)  return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
  });
}

function formatSOL(lamports: number): string {
  if (lamports === 0) return '0';
  const sol = lamports / 1_000_000_000;
  return sol < 0.001
    ? sol.toFixed(6).replace(/0+$/, '')
    : sol.toFixed(4).replace(/\.?0+$/, '');
}

function avatarInitials(address: string): string {
  return address.slice(0, 2).toUpperCase();
}

function hasVisibleContent(text: string): boolean {
  return text.trim().length > 0;
}

const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png',
};

// ─── PostCard ─────────────────────────────────────────────────────────────────

interface PostCardProps {
  post: PostAccount;
  currentWallet?: string | null;
  onRefresh?: () => void;
  /** Pass true when inside masonry columns — tightens layout to fit ~175px width */
  compact?: boolean;
}

export default function PostCard({
  post,
  currentWallet,
  onRefresh,
  compact = false,
}: PostCardProps) {
  const router     = useRouter();
  const isOwnPost  = currentWallet === post.author;

  const navigateToProfile = () => router.push(`/profile/${post.author}`);

  const renderContent = () => {
    if (post.isRemoved) {
      return (
        <Text style={compact ? cStyles.removedText : styles.removedText}>
          Removed by community
        </Text>
      );
    }
    if (!hasVisibleContent(post.content)) {
      return (
        <Text style={compact ? cStyles.emptyText : styles.emptyContentText}>
          [No content]
        </Text>
      );
    }
    return (
      <Text style={compact ? cStyles.content : styles.content}>
        {post.content}
      </Text>
    );
  };

  // ── Compact layout (masonry columns) ───────────────────────────────────────
  if (compact) {
    return (
      <TouchableOpacity
        style={[
          cStyles.card,
          post.isRemoved && cStyles.cardRemoved,
          isOwnPost && cStyles.cardOwn,
        ]}
        activeOpacity={0.95}
        onPress={() => {}}
      >
        {/* Author row — avatar + address on one line, timestamp below */}
        <View style={cStyles.authorRow}>
          <TouchableOpacity onPress={navigateToProfile}>
            <View style={[cStyles.avatar, isOwnPost && cStyles.avatarOwn]}>
              <Text style={cStyles.avatarText}>{avatarInitials(post.author)}</Text>
            </View>
          </TouchableOpacity>
          <View style={cStyles.authorMeta}>
            <Text style={cStyles.address} numberOfLines={1}>
              {shortAddress(post.author)}
            </Text>
            <View style={cStyles.timestampRow}>
              <Text style={cStyles.timestamp}>{timeAgo(post.timestamp)}</Text>
              {/* Spam badge inline with timestamp to avoid layout shift */}
              {post.spamCount > 0 && !post.isRemoved && (
                <Text style={cStyles.spamInline}> · {post.spamCount}/3 ⚑</Text>
              )}
            </View>
          </View>
        </View>

        {/* Content */}
        {renderContent()}

        {/* Divider */}
        <View style={cStyles.divider} />

        {/* Action row — vertical stack in compact mode to avoid overflow */}
        <View style={cStyles.actionRow}>
          {/* SOL amount — tips if received, otherwise stake */}
          {post.tipsReceived > 0 ? (
            <View style={cStyles.solRow}>
              <Text style={cStyles.solGlyph}>◈</Text>
              <Text style={cStyles.solAmountTipped}>
                {formatSOL(post.tipsReceived)} SOL
              </Text>
            </View>
          ) : (
            <View style={cStyles.solRow}>
              <Text style={cStyles.solGlyph}>◈</Text>
              <Text style={cStyles.solAmount}>staked</Text>
            </View>
          )}

          {/* Buttons row */}
          {!isOwnPost && !post.isRemoved && (
            <View style={cStyles.btnRow}>
              <TipButton
                postPDA={post.publicKey}
                authorAddress={post.author}
                tipsReceived={post.tipsReceived}
                onTipSuccess={onRefresh}
              />
              <ReportIconButton
                postPDA={post.publicKey}
                authorAddress={post.author}
                spamCount={post.spamCount}
                onReportSuccess={onRefresh}
              />
            </View>
          )}

          {/* Own post — show tips earned */}
          {isOwnPost && post.tipsReceived > 0 && (
            <View style={cStyles.solRow}>
              <Text style={cStyles.solGlyph}>◈</Text>
              <Text style={cStyles.solAmountTipped}>
                {formatSOL(post.tipsReceived)} earned
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // ── Full layout (single-column list, profile screen, etc.) ─────────────────
  return (
    <TouchableOpacity
      style={[
        styles.card,
        post.isRemoved && styles.cardRemoved,
        isOwnPost && styles.cardOwn,
      ]}
      activeOpacity={0.97}
      onPress={() => {}}
    >
      <View style={styles.authorRow}>
        <TouchableOpacity onPress={navigateToProfile}>
          <View style={[styles.avatar, isOwnPost && styles.avatarOwn]}>
            <Text style={styles.avatarText}>{avatarInitials(post.author)}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.authorMeta}>
          <TouchableOpacity onPress={navigateToProfile}>
            <Text style={styles.address}>{shortAddress(post.author)}</Text>
          </TouchableOpacity>
          <Text style={styles.timestamp}>{timeAgo(post.timestamp)}</Text>
        </View>

        {post.spamCount > 0 && !post.isRemoved && (
          <View style={styles.spamBadge}>
            <Text style={styles.spamBadgeText}>{post.spamCount}/3 reports</Text>
          </View>
        )}
      </View>

      {renderContent()}

      <View style={styles.divider} />

      <View style={styles.actionRow}>
        <View style={styles.stakeRow}>
          <Text style={styles.solDiamond}>◈</Text>
          <Text style={styles.stakeAmount}>
            {formatSOL(post.stakeAmount)} SOL staked
          </Text>
        </View>

        <View style={styles.actionButtons}>
          {!isOwnPost && !post.isRemoved && (
            <TipButton
              postPDA={post.publicKey}
              authorAddress={post.author}
              tipsReceived={post.tipsReceived}
              onTipSuccess={onRefresh}
            />
          )}

          {isOwnPost && post.tipsReceived > 0 && (
            <View style={styles.tipsReceived}>
              <Text style={styles.solDiamond}>◈</Text>
              <Text style={styles.tipsReceivedText}>
                {formatSOL(post.tipsReceived)} earned
              </Text>
            </View>
          )}

          {!isOwnPost && !post.isRemoved && (
            <ReportIconButton
              postPDA={post.publicKey}
              authorAddress={post.author}
              spamCount={post.spamCount}
              onReportSuccess={onRefresh}
            />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Report Icon Button ───────────────────────────────────────────────────────

interface ReportIconProps {
  postPDA: string;
  authorAddress: string;
  spamCount: number;
  onReportSuccess?: () => void;
}

function ReportIconButton({
  postPDA,
  authorAddress,
  spamCount,
  onReportSuccess,
}: ReportIconProps) {
  const [loading, setLoading]   = useState(false);
  const [reported, setReported] = useState(false);
  const walletAddress = useAppStore((s) => s.walletAddress);

  const handlePress = () => {
    if (!walletAddress) {
      Alert.alert('Connect your wallet to report posts');
      return;
    }
    if (reported) {
      Alert.alert('Already Reported', 'You have already reported this post.');
      return;
    }
    Alert.alert(
      'Report as Spam?',
      `At 3 reports, the author's 0.001 SOL stake is slashed.\nCurrent: ${spamCount}/3`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: submitReport },
      ]
    );
  };

  const submitReport = async () => {
    if (!walletAddress) return;
    setLoading(true);
    try {
      const reporterKey = new PublicKey(walletAddress);
      const postPDAKey  = new PublicKey(postPDA);
      const instruction = buildReportSpamInstruction(reporterKey, postPDAKey);

      await transact(async (wallet) => {
        await wallet.authorize({ identity: APP_IDENTITY });
        const conn = getConnection();
        const { blockhash, lastValidBlockHeight } =
          await conn.getLatestBlockhash('confirmed');
        const tx = new Transaction();
        tx.add(instruction);
        tx.recentBlockhash = blockhash;
        tx.lastValidBlockHeight = lastValidBlockHeight;
        tx.feePayer = reporterKey;
        const [signed] = await wallet.signTransactions({ transactions: [tx] });
        const sig = await conn.sendRawTransaction(signed.serialize());
        await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight });
      });

      setReported(true);
      onReportSuccess?.();
      Alert.alert('Reported', 'Post reported successfully.');
    } catch (err) {
      Alert.alert('Report Failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="small" color={colors.textTertiary} />;
  }

  return (
    <TouchableOpacity
      style={[styles.reportBtn, reported && styles.reportBtnActive]}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Text style={[styles.reportIcon, reported && styles.reportIconActive]}>⚑</Text>
    </TouchableOpacity>
  );
}

// ─── Compact styles (~175px column width) ─────────────────────────────────────

const cStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: 10,             // tighter than full (16px)
    ...shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
  },
  cardRemoved: { opacity: 0.4 },
  cardOwn: {
    borderLeftWidth: 2,
    borderLeftColor: colors.brand,
  },

  // Author row: avatar left, address+time right — strict single line each
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 7,
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarOwn: {
    borderWidth: 1.5,
    borderColor: colors.brandRing,
  },
  avatarText: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    color: colors.brand,
  },
  authorMeta: {
    flex: 1,
    minWidth: 0,             // allows text truncation inside flex child
  },
  address: {
    fontFamily: fonts.mono,
    fontSize: 10.5,          // small enough to fit the column without wrapping
    color: colors.textPrimary,
    letterSpacing: 0,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timestamp: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.textTertiary,
  },
  spamInline: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.danger,
  },

  // Content
  content: {
    fontFamily: fonts.body,
    fontSize: 13,            // 2px smaller than full (15px)
    lineHeight: 13 * 1.6,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  removedText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    fontStyle: 'italic',
    marginBottom: 8,
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.06)',
    marginBottom: 8,
  },

  // Action area — vertical stack so nothing overflows horizontally
  actionRow: {
    gap: 6,
  },
  solRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  solGlyph: {
    fontSize: 10,
    color: colors.textTertiary,
  },
  solAmount: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
  solAmountTipped: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.brand,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});

// ─── Full styles (single-column, profile, etc.) ───────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: spacing.lg,
    ...shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
  },
  cardRemoved: { opacity: 0.4 },
  cardOwn: {
    borderLeftWidth: 2,
    borderLeftColor: colors.brand,
  },

  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarOwn: {
    borderWidth: 2,
    borderColor: colors.brandRing,
  },
  avatarText: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    color: colors.brand,
  },
  authorMeta: {
    flex: 1,
  },
  address: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textPrimary,
    letterSpacing: 0.02,
  },
  timestamp: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  spamBadge: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  spamBadgeText: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.danger,
  },

  content: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 15 * 1.65,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  removedText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    fontStyle: 'italic',
    marginBottom: spacing.md,
  },
  emptyContentText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textTertiary,
    fontStyle: 'italic',
    marginBottom: spacing.md,
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.06)',
    marginBottom: spacing.md,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stakeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  solDiamond: {
    fontSize: 12,
    color: colors.textTertiary,
  },
  stakeAmount: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tipsReceived: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tipsReceivedText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.brand,
  },

  reportBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  reportBtnActive: {
    backgroundColor: colors.dangerBg,
  },
  reportIcon: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  reportIconActive: {
    color: colors.danger,
  },
});