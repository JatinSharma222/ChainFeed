// components/PostCard.tsx
// The core feed card. Shows post content, author, timestamp, tip button, report button.
// Matches the design system in DESIGN.md exactly.

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { PostAccount } from '../lib/anchor';
import TipButton from './TipButton';
import { colors, fonts, radii, spacing, shadows } from '../constants/tokens';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Shortens a wallet address: "6cFQ...saA" */
function shortAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/** "3 min ago", "2h ago", "Jan 5" */
function timeAgo(unixSeconds: number): string {
  const diff = Math.floor(Date.now() / 1000) - unixSeconds;

  if (diff < 60)        return 'just now';
  if (diff < 3600)      return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)     return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800)    return `${Math.floor(diff / 86400)}d ago`;

  return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/** Format lamports as "0.0024 SOL" */
function formatSOL(lamports: number): string {
  if (lamports === 0) return '0';
  const sol = lamports / 1_000_000_000;
  return sol < 0.001
    ? sol.toFixed(6).replace(/0+$/, '')
    : sol.toFixed(4).replace(/\.?0+$/, '');
}

/** First 2 chars of address, uppercased — used for avatar fallback */
function avatarInitials(address: string): string {
  return address.slice(0, 2).toUpperCase();
}

// ─── Component ────────────────────────────────────────────────────────────────

interface PostCardProps {
  post: PostAccount;
  currentWallet?: string | null; // to show brand ring on own posts
  onRefresh?: () => void;        // called after tip/report to refresh feed
}

export default function PostCard({ post, currentWallet, onRefresh }: PostCardProps) {
  const router = useRouter();
  const isOwnPost = currentWallet === post.author;

  const navigateToProfile = () => {
    router.push(`/profile/${post.author}`);
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        post.isRemoved && styles.cardRemoved,
        isOwnPost && styles.cardOwn,
      ]}
      activeOpacity={0.97}
      onPress={() => {}} // tap whole card = expand (future feature)
    >
      {/* ── Author row ──────────────────────────────────────────────────── */}
      <View style={styles.authorRow}>
        {/* Avatar */}
        <TouchableOpacity onPress={navigateToProfile}>
          <View style={[styles.avatar, isOwnPost && styles.avatarOwn]}>
            <Text style={styles.avatarText}>{avatarInitials(post.author)}</Text>
          </View>
        </TouchableOpacity>

        {/* Address + timestamp */}
        <View style={styles.authorMeta}>
          <TouchableOpacity onPress={navigateToProfile}>
            <Text style={styles.address}>{shortAddress(post.author)}</Text>
          </TouchableOpacity>
          <Text style={styles.timestamp}>{timeAgo(post.timestamp)}</Text>
        </View>

        {/* Spam badge — only if approaching threshold */}
        {post.spamCount > 0 && !post.isRemoved && (
          <View style={styles.spamBadge}>
            <Text style={styles.spamBadgeText}>{post.spamCount}/3 reports</Text>
          </View>
        )}
      </View>

      {/* ── Post content ────────────────────────────────────────────────── */}
      {post.isRemoved ? (
        <Text style={styles.removedText}>Removed by community</Text>
      ) : (
        <Text style={styles.content}>{post.content}</Text>
      )}

      {/* ── Divider ─────────────────────────────────────────────────────── */}
      <View style={styles.divider} />

      {/* ── Action row ──────────────────────────────────────────────────── */}
      <View style={styles.actionRow}>
        {/* Stake amount — always show so users see the skin-in-the-game */}
        <View style={styles.stakeRow}>
          <Text style={styles.solDiamond}>◈</Text>
          <Text style={styles.stakeAmount}>
            {formatSOL(post.stakeAmount)} SOL staked
          </Text>
        </View>

        <View style={styles.actionButtons}>
          {/* Tip button — disabled on own posts */}
          {!isOwnPost && !post.isRemoved && (
            <TipButton
              postPDA={post.publicKey}
              authorAddress={post.author}
              tipsReceived={post.tipsReceived}
              onTipSuccess={onRefresh}
            />
          )}

          {/* Tips received display (own posts) */}
          {isOwnPost && post.tipsReceived > 0 && (
            <View style={styles.tipsReceived}>
              <Text style={styles.solDiamond}>◈</Text>
              <Text style={styles.tipsReceivedText}>
                {formatSOL(post.tipsReceived)} earned
              </Text>
            </View>
          )}

          {/* Report button — ghost icon, only for others' posts */}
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

// ─── Inline Report Icon Button ─────────────────────────────────────────────
// Self-contained so PostCard has no extra imports

import { useState } from 'react';
import { Alert, ActivityIndicator } from 'react-native';
import { PublicKey } from '@solana/web3.js';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { buildReportSpamTx, getConnection } from '../lib/anchor';
import { useAppStore } from '../store/useAppStore';

const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png',
};

interface ReportIconProps {
  postPDA: string;
  authorAddress: string;
  spamCount: number;
  onReportSuccess?: () => void;
}

function ReportIconButton({ postPDA, authorAddress, spamCount, onReportSuccess }: ReportIconProps) {
  const [loading, setLoading] = useState(false);
  const [reported, setReported] = useState(false);
  const walletAddress = useAppStore((s) => s.walletAddress);

  const handle = () => {
    if (!walletAddress) { Alert.alert('Connect wallet to report'); return; }
    if (reported) { Alert.alert('Already Reported'); return; }

    Alert.alert(
      'Report as Spam?',
      `At 3 reports, the author's 0.001 SOL stake is slashed.\nCurrent: ${spamCount}/3`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: submit },
      ]
    );
  };

  const submit = async () => {
    if (!walletAddress) return;
    setLoading(true);
    try {
      const tx = await buildReportSpamTx(
        new PublicKey(walletAddress),
        new PublicKey(postPDA),
        new PublicKey(authorAddress)
      );
      await transact(async (wallet) => {
        await wallet.authorize({ identity: APP_IDENTITY });
        const [signed] = await wallet.signTransactions({ transactions: [tx] });
        const conn = getConnection();
        const sig = await conn.sendRawTransaction(signed.serialize());
        const bh = await conn.getLatestBlockhash('confirmed');
        await conn.confirmTransaction({ signature: sig, ...bh });
      });
      setReported(true);
      onReportSuccess?.();
    } catch (e) {
      Alert.alert('Report Failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <ActivityIndicator size="small" color={colors.textTertiary} />;

  return (
    <TouchableOpacity
      style={[styles.reportBtn, reported && styles.reportBtnActive]}
      onPress={handle}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      {/* Replace with <Flag size={16} color={...} strokeWidth={1.5} /> from lucide */}
      <Text style={[styles.reportIcon, reported && styles.reportIconActive]}>⚑</Text>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // ── Card ──────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: spacing.lg,
    ...shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)', // border-faint
  },
  cardRemoved: {
    opacity: 0.4,
  },
  cardOwn: {
    borderLeftWidth: 2,
    borderLeftColor: colors.brand,
  },

  // ── Author row ─────────────────────────────────────────────────────────────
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

  // ── Content ────────────────────────────────────────────────────────────────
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
    letterSpacing: 0.02,
  },

  // ── Divider ────────────────────────────────────────────────────────────────
  divider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.06)',
    marginBottom: spacing.md,
  },

  // ── Action row ─────────────────────────────────────────────────────────────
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

  // ── Report button ──────────────────────────────────────────────────────────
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