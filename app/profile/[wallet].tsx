// app/profile/[wallet].tsx
// Wallet profile screen — shows a wallet's posts, rep score, and stats.
// Spec: DESIGN.md §07.10 (Profile Screen) + §07.7 (Reputation Badge).

import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Linking,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; // ← correct import
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, fonts, radii, spacing } from '@/constants/tokens';
import PostCard from '@/components/PostCard';
import { fetchPostsByWallet, PostAccount } from '@/lib/anchor';
import { calculateReputation } from '@/lib/reputation';
import { NETWORK } from '@/constants';
import { useAppStore } from '@/store/useAppStore';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function shortenAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function avatarInitials(address: string): string {
  return address.slice(0, 2).toUpperCase();
}

function lamportsToSol(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(4);
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

// REP badge — DESIGN.md §07.7
function RepBadge({ score }: { score: number }) {
  return (
    <View style={badgeStyles.container}>
      <Text style={badgeStyles.label}>REP</Text>
      <Text style={badgeStyles.separator}> · </Text>
      <Text style={badgeStyles.score}>{score}</Text>
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandMuted,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.06 * 11,
    textTransform: 'uppercase',
    color: colors.brand,
  },
  separator: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
  },
  score: {
    fontFamily: fonts.monoMedium,
    fontSize: 16,
    color: colors.textPrimary,
  },
});

// Stat chip — DESIGN.md §07.10 (value + label stacked, no border/bg)
function StatChip({ value, label }: { value: string; label: string }) {
  return (
    <View style={statStyles.chip}>
      <Text style={statStyles.value}>{value}</Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    flex: 1,
  },
  value: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.18,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const router = useRouter();
  const { wallet } = useLocalSearchParams<{ wallet: string }>();

  const walletAddress = wallet ?? '';
  const connectedWallet = useAppStore((s) => s.walletAddress); // to detect own posts

  // ── State ─────────────────────────────────────────────────────────────────
  const [posts, setPosts] = useState<PostAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // ── Fetch posts for this wallet ───────────────────────────────────────────
  const loadPosts = useCallback(async () => {
    if (!walletAddress) return;
    try {
      setLoading(true);
      setError(null);
      const fetched = await fetchPostsByWallet(walletAddress);
      setPosts(fetched);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load profile';
      setError(msg);
      console.error('ProfileScreen fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  // ── Computed stats from real posts ────────────────────────────────────────
  // We derive everything from the fetched posts — no separate stats call needed.
  const totalTipsReceived = posts.reduce((sum, p) => sum + p.tipsReceived, 0);
  const totalSpamReports  = posts.reduce((sum, p) => sum + p.spamCount, 0);
  const repScore = calculateReputation(posts.length, totalTipsReceived, totalSpamReports);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleCopyAddress = async () => {
    await Share.share({ message: walletAddress });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleViewExplorer = async () => {
    // Build the correct explorer URL based on network (devnet vs mainnet)
    const cluster = (NETWORK as string) === 'mainnet-beta' ? '' : `?cluster=${NETWORK}`;
    const url = `https://explorer.solana.com/address/${walletAddress}${cluster}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      console.warn('Cannot open URL:', url);
    }
  };

  // ── Profile header ────────────────────────────────────────────────────────
  // Rendered as FlatList ListHeaderComponent so it scrolls with posts.

  const ProfileHeader = () => (
    <View style={styles.profileHeader}>

      {/* Avatar + stats row */}
      <View style={styles.topRow}>

        {/* Avatar — 72px, DESIGN.md §07.6 */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {walletAddress ? avatarInitials(walletAddress) : '??'}
            </Text>
          </View>
        </View>

        {/* Stats — derived from real posts */}
        <View style={styles.statsRow}>
          <StatChip
            value={loading ? '—' : formatCount(posts.length)}
            label="Posts"
          />
          <StatChip
            value="—"
            label="Followers"
          />
          <StatChip
            value="—"
            label="Following"
          />
        </View>
      </View>

      {/* Wallet address */}
      <Text style={styles.walletAddress}>
        {shortenAddress(walletAddress)}
      </Text>

      {/* Total earned — only show once loaded */}
      {!loading && (
        <Text style={styles.totalEarned}>
          <Text style={styles.totalEarnedAmount}>
            {lamportsToSol(totalTipsReceived)} SOL
          </Text>
          {' '}earned from tips
        </Text>
      )}

      {/* REP badge */}
      {!loading && (
        <View style={styles.badgeRow}>
          <RepBadge score={repScore} />
        </View>
      )}

      {/* Action buttons — DESIGN.md §07.10 */}
      <View style={styles.actionRow}>
        <Pressable
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && { backgroundColor: colors.brandHover },
          ]}
          onPress={handleViewExplorer}
        >
          <Text style={styles.primaryBtnText}>View on Explorer</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.secondaryBtn,
            pressed && { opacity: 0.7 },
          ]}
          onPress={handleCopyAddress}
        >
          <Text style={styles.secondaryBtnText}>
            {copied ? 'Copied!' : 'Copy Address'}
          </Text>
        </Pressable>
      </View>

      {/* Loading indicator */}
      {loading && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.brand} />
          <Text style={styles.loadingText}>Loading posts...</Text>
        </View>
      )}

      {/* Error state */}
      {error && !loading && (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={loadPosts} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      {/* Divider before posts list */}
      {!loading && !error && (
        <>
          <View style={styles.sectionDivider} />
          <Text style={styles.sectionLabel}>Posts</Text>
        </>
      )}
    </View>
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* Back header */}
      <View style={styles.header}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
          onPress={() => router.back()}
        >
          <Text style={styles.backIcon}>‹</Text>
          <Text style={styles.backText}>Feed</Text>
        </Pressable>
        <Text style={styles.headerAddress}>
          {shortenAddress(walletAddress)}
        </Text>
        <View style={styles.headerRight} />
      </View>

      {/* Posts list with profile header */}
      <FlatList
        data={loading ? [] : posts}  // don't render posts while loading
        keyExtractor={(item) => item.publicKey}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            currentWallet={connectedWallet}
            onRefresh={loadPosts}
          />
        )}
        ListHeaderComponent={<ProfileHeader />}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          // Only show empty state when not loading and no error
          !loading && !error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptySub}>
                This wallet hasn't posted onchain
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // Back header
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderFaint,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 60,
  },
  backIcon: {
    fontFamily: fonts.body,
    fontSize: 22,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  backText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  headerAddress: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textPrimary,
    letterSpacing: 0.02 * 13,
  },
  headerRight: {
    minWidth: 60,
  },

  // Profile header section
  profileHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },

  // Avatar — 72px, DESIGN.md §07.6
  avatarWrap: {
    marginRight: spacing.xl,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radii.circle,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.monoMedium,
    fontSize: 22,
    color: colors.brand,
  },

  // Stats row
  statsRow: {
    flex: 1,
    flexDirection: 'row',
  },

  // Wallet address
  walletAddress: {
    fontFamily: fonts.mono,
    fontSize: 13,
    letterSpacing: 0.02 * 13,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },

  // Total earned
  totalEarned: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  totalEarnedAmount: {
    fontFamily: fonts.monoMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },

  // REP badge row
  badgeRow: {
    marginBottom: spacing.lg,
  },

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.textOnBrand,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.textPrimary,
  },

  // Loading state
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  loadingText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
  },

  // Error state
  errorRow: {
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.danger,
  },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandMuted,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  retryText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.brand,
  },

  // Section divider + label
  sectionDivider: {
    height: 1,
    backgroundColor: colors.borderFaint,
    marginBottom: spacing.md,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    letterSpacing: 0.06 * 13,
    textTransform: 'uppercase',
    color: colors.textTertiary,
    marginBottom: spacing.md,
  },

  // Post list
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl3,
  },

  // Empty state
  empty: {
    paddingTop: spacing.xl3,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptySub: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
  },
});