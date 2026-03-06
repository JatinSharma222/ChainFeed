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
  Modal,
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
          {title ? (
            <Text style={cStyles.title} numberOfLines={1}>{title}</Text>
          ) : null}

          <Text
            style={cStyles.content}
            numberOfLines={expanded ? undefined : 2}
          >
            {body || post.content}
          </Text>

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

    return (
      <View>
        {title ? (
          <Text style={styles.title}>{title}</Text>
        ) : null}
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
          isOwnPost && cStyles.cardOwn,   // brand left border for own posts
        ]}
        activeOpacity={0.95}
        onPress={() => setExpanded(!expanded)}
      >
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

        {renderContent(true)}

        <View style={cStyles.divider} />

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
        isOwnPost && styles.cardOwn,    // brand left border for own posts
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
  const [loading, setLoading]         = useState(false);
  const [reported, setReported]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError]     = useState<string | null>(null);
  const walletAddress = useAppStore((s) => s.walletAddress);

  const handlePress = () => {
    if (!walletAddress || reported) return;
    setShowConfirm(true);
  };

  const submitReport = async () => {
    if (!walletAddress) return;
    setShowConfirm(false);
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
      setShowSuccess(true);
    } catch (err) {
      setShowError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="small" color={colors.textTertiary} />;
  }

  return (
    <>
      <TouchableOpacity
        style={[styles.reportBtn, reported && styles.reportBtnActive]}
        onPress={handlePress}
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={[styles.reportIcon, reported && styles.reportIconActive]}>⚑</Text>
      </TouchableOpacity>

      {/* ── Confirm report modal ── */}
      <Modal visible={showConfirm} transparent animationType="fade"
        onRequestClose={() => setShowConfirm(false)}>
        <View style={reportStyles.scrim}>
          <View style={reportStyles.card}>
            {/* Warning icon */}
            <View style={reportStyles.iconWrap}>
              <Text style={reportStyles.iconText}>⚑</Text>
            </View>

            <Text style={reportStyles.title}>Report as Spam?</Text>
            <Text style={reportStyles.body}>
              At 3 reports, the author's{' '}
              <Text style={reportStyles.bodyBold}>0.001 SOL stake is slashed</Text>
              {' '}to the treasury.
            </Text>

            {/* Spam count indicator */}
            <View style={reportStyles.countRow}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[
                    reportStyles.countDot,
                    i < spamCount && reportStyles.countDotFilled,
                  ]}
                />
              ))}
              <Text style={reportStyles.countLabel}>{spamCount}/3 reports</Text>
            </View>

            {/* Buttons */}
            <View style={reportStyles.btnRow}>
              <TouchableOpacity
                style={reportStyles.cancelBtn}
                onPress={() => setShowConfirm(false)}
                activeOpacity={0.7}
              >
                <Text style={reportStyles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={reportStyles.reportConfirmBtn}
                onPress={submitReport}
                activeOpacity={0.8}
              >
                <Text style={reportStyles.reportConfirmText}>Report</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Success modal ── */}
      <Modal visible={showSuccess} transparent animationType="fade"
        onRequestClose={() => setShowSuccess(false)}>
        <View style={reportStyles.scrim}>
          <View style={reportStyles.card}>
            <View style={reportStyles.successIconWrap}>
              <Text style={reportStyles.successIconText}>✓</Text>
            </View>
            <Text style={reportStyles.title}>Reported</Text>
            <Text style={reportStyles.body}>
              Post reported successfully.{'\n'}
              {spamCount + 1 >= 3
                ? 'The stake has been slashed.'
                : `${spamCount + 1}/3 reports — stake slashed at 3.`}
            </Text>
            <TouchableOpacity
              style={reportStyles.okBtn}
              onPress={() => setShowSuccess(false)}
              activeOpacity={0.8}
            >
              <Text style={reportStyles.okText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Error modal ── */}
      <Modal visible={!!showError} transparent animationType="fade"
        onRequestClose={() => setShowError(null)}>
        <View style={reportStyles.scrim}>
          <View style={reportStyles.card}>
            <View style={reportStyles.errorIconWrap}>
              <Text style={reportStyles.errorIconText}>✕</Text>
            </View>
            <Text style={reportStyles.title}>Report Failed</Text>
            <Text style={reportStyles.body}>{showError}</Text>
            <TouchableOpacity
              style={reportStyles.okBtn}
              onPress={() => setShowError(null)}
              activeOpacity={0.8}
            >
              <Text style={reportStyles.okText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

// ─── Compact styles ───────────────────────────────────────────────────────────

const cStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: 10,
    ...shadows.card,
    // All cards get a subtle warm left border
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(42, 31, 23, 0.12)',
  },
  cardRemoved: { opacity: 0.4 },
  // Own posts: override left border with brand terracotta
  cardOwn: {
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

  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.textPrimary,
    marginBottom: 3,
    letterSpacing: 0.1,
  },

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
    // All cards get a subtle warm left border
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(42, 31, 23, 0.12)',
  },
  cardRemoved: { opacity: 0.4 },
  // Own posts: override left border with brand terracotta
  cardOwn: {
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

  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    letterSpacing: 0.1,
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

// ─── Report modal styles ──────────────────────────────────────────────────────

const reportStyles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl2,
  },
  card: {
    width: '100%',
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    padding: spacing.xl2,
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.floating,
  },

  // ── Warning icon (confirm) ──
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.dangerBg,
    borderWidth: 1.5,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  iconText: {
    fontSize: 20,
    color: colors.danger,
    fontFamily: fonts.bodySemiBold,
  },

  // ── Success icon ──
  successIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EAF4EE',
    borderWidth: 1.5,
    borderColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successIconText: {
    fontSize: 20,
    color: colors.success,
    fontFamily: fonts.bodySemiBold,
  },

  // ── Error icon ──
  errorIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.dangerBg,
    borderWidth: 1.5,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  errorIconText: {
    fontSize: 18,
    color: colors.danger,
    fontFamily: fonts.bodySemiBold,
  },

  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 14 * 1.6,
  },
  bodyBold: {
    fontFamily: fonts.bodyMedium,
    color: colors.textPrimary,
  },

  // Spam count dots
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgSunken,
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
  },
  countDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(42,31,23,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(42,31,23,0.18)',
  },
  countDotFilled: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  countLabel: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textSecondary,
    marginLeft: 2,
  },

  // Buttons
  btnRow: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: 'rgba(42,31,23,0.07)',
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(42,31,23,0.07)',
  },
  cancelText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  reportConfirmBtn: {
    flex: 1,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    backgroundColor: colors.dangerBg,
    borderBottomRightRadius: radii.lg,
  },
  reportConfirmText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.danger,
  },
  okBtn: {
    width: '100%',
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    marginTop: 4,
  },
  okText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textOnBrand,
  },
});