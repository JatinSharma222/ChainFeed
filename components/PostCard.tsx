// components/PostCard.tsx
// The core feed card. Shows post title + content preview, with tap-to-expand.
//
// Title convention (no Anchor changes needed):
//   Content stored as "Title\n\nBody text here"
//   If no \n\n separator → treated as body only (backwards compatible)
//
// Props:
//   compact — true when rendered inside masonry columns (~175px wide)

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

/**
 * Parses "Title\n\nBody" format.
 * If no \n\n found → { title: null, body: raw }
 * Backwards compatible with all existing posts.
 */
function parseContent(raw: string): { title: string | null; body: string } {
  const sep = raw.indexOf('\n\n');
  if (sep === -1) return { title: null, body: raw };
  const title = raw.slice(0, sep).trim();
  const body  = raw.slice(sep + 2).trim();
  // If title is empty after trimming, treat whole thing as body
  if (!title) return { title: null, body: raw };
  return { title, body };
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
  compact?: boolean;
}

export default function PostCard({
  post,
  currentWallet,
  onRefresh,
  compact = false,
}: PostCardProps) {
  const router    = useRouter();
  const isOwnPost = currentWallet === post.author;

  // Controls whether the full body is shown (tap to expand)
  const [expanded, setExpanded] = useState(false);

  const navigateToProfile = () => router.push(`/profile/${post.author}`);

  const { title, body } = parseContent(post.content);

  // ── Content renderer ───────────────────────────────────────────────────────

  const renderContent = (isCompact: boolean) => {
    if (post.isRemoved) {
      return (
        <Text style={isCompact ? cStyles.removedText : styles.removedText}>
          Removed by community
        </Text>
      );
    }

    if (!hasVisibleContent(post.content)) {
      return (
        <Text style={isCompact ? cStyles.emptyText : styles.emptyContentText}>
          [No content]
        </Text>
      );
    }

    if (isCompact) {
      return (
        <View>
          {/* Title — bold, 1 line max */}
          {title ? (
            <Text style={cStyles.title} numberOfLines={1}>{title}</Text>
          ) : null}

          {/* Body — 2 lines in compact, expands on tap */}
          <Text
            style={cStyles.content}
            numberOfLines={expanded ? undefined : 2}
          >
            {body || post.content}
          </Text>

          {/* "Read more" / "Show less" — only if body is long enough to truncate */}
          {(body || post.content).length > 80 && (
            <TouchableOpacity
              onPress={() => setExpanded(!expanded)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={cStyles.readMore}>
                {expanded ? 'Show less' : 'Read more'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    // Full layout
    return (
      <View>
        {/* Title */}
        {title ? (
          <Text style={styles.title}>{title}</Text>
        ) : null}

        {/* Body — always fully shown in full layout */}
        <Text style={styles.content}>{body || post.content}</Text>
      </View>
    );
  };

  // ── Compact layout ─────────────────────────────────────────────────────────
  if (compact) {
    return (
      <TouchableOpacity
        style={[
          cStyles.card,
          post.isRemoved && cStyles.cardRemoved,
          isOwnPost && cStyles.cardOwn,
        ]}
        activeOpacity={0.95}
        onPress={() => setExpanded(!expanded)}
      >
        {/* Author row */}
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
              {post.spamCount > 0 && !post.isRemoved && (
                <Text style={cStyles.spamInline}> · {post.spamCount}/3 ⚑</Text>
              )}
            </View>
          </View>
        </View>

        {/* Content with title + truncation */}
        {renderContent(true)}

        {/* Divider */}
        <View style={cStyles.divider} />

        {/* Action row */}
        <View style={cStyles.actionRow}>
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

  // ── Full layout ─────────────────────────────────────────────────────────────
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

      {renderContent(false)}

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

// ─── Compact styles ───────────────────────────────────────────────────────────

const cStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: 10,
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
    minWidth: 0,
  },
  address: {
    fontFamily: fonts.mono,
    fontSize: 10.5,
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

  // Title — compact
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.textPrimary,
    marginBottom: 3,
    letterSpacing: 0.1,
  },

  // Body — compact, 2 lines by default
  content: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 13 * 1.6,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  readMore: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.brand,
    marginBottom: 6,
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

  actionRow: { gap: 6 },
  solRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  solGlyph: { fontSize: 10, color: colors.textTertiary },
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

// ─── Full styles ──────────────────────────────────────────────────────────────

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
  authorMeta: { flex: 1 },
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

  // Title — full layout
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    letterSpacing: 0.1,
  },

  // Body — full layout, always fully visible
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
  solDiamond: { fontSize: 12, color: colors.textTertiary },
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
  reportBtnActive: { backgroundColor: colors.dangerBg },
  reportIcon: { fontSize: 14, color: colors.textTertiary },
  reportIconActive: { color: colors.danger },
});