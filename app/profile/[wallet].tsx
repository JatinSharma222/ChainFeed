// app/profile/[wallet].tsx
// Wallet profile screen — shows a wallet's posts, rep score, and stats.
// Spec: DESIGN.md §07.10 (Profile Screen) + §07.7 (Reputation Badge).
// Uses mock data for now — real fetch wired in Week 2.

import { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  SafeAreaView,
  StatusBar,
  Share,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, fonts, radii, spacing, shadows } from '@/constants/tokens';
import { PostCard, type Post } from '@/components/PostCard';
import { calculateReputation } from '@/lib/reputation';

// ─── Mock data ────────────────────────────────────────────────────────────────
// Replace with real Helius RPC fetch filtered by wallet in Week 2.

const MOCK_PROFILE_POSTS: Post[] = [
  {
    id: 'p1',
    author: '8xA1b2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5u',
    content:
      'Just staked my first post on ChainFeed. The idea that spam costs real SOL is the most interesting anti-spam mechanic I have seen in web3 social.',
    timestamp: Math.floor(Date.now() / 1000) - 180,
    stakeAmount: 1_000_000,
    tipsReceived: 5_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'abc123',
  },
  {
    id: 'p2',
    author: '8xA1b2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5u',
    content:
      'Arweave permanent storage for social posts is underrated. Your content literally cannot be deleted. That is a fundamentally different promise.',
    timestamp: Math.floor(Date.now() / 1000) - 7200,
    stakeAmount: 1_000_000,
    tipsReceived: 3_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'def456',
  },
  {
    id: 'p3',
    author: '8xA1b2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5u',
    content:
      'Reputation earned from real onchain tips actually means something. This is the right model for social credibility.',
    timestamp: Math.floor(Date.now() / 1000) - 86400,
    stakeAmount: 1_000_000,
    tipsReceived: 12_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'ghi789',
  },
];

// Mock profile stats — replace with real counts from Helius in Week 2
const MOCK_STATS = {
  postsCount: 3,
  followersCount: 142,
  followingCount: 38,
  totalTipsReceived: 20_000_000, // lamports
  spamReports: 0,
};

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
    alignSelf: 'flex-start',         // don't stretch full width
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
  const [copied, setCopied] = useState(false);

  // Use the wallet param, fall back to a placeholder if missing
  const walletAddress = wallet ?? '8xA1b2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5u';

  // Calculate rep score from DESIGN.md formula (lib/reputation.ts)
  const repScore = calculateReputation(
    MOCK_STATS.postsCount,
    MOCK_STATS.totalTipsReceived,
    MOCK_STATS.spamReports,
  );

  // Filter posts to only show this wallet's posts
  const walletPosts = MOCK_PROFILE_POSTS.filter(
    (p) => p.author === walletAddress
  );

  const handleCopyAddress = async () => {
    // Share sheet as a cross-platform way to copy/share the address
    await Share.share({ message: walletAddress });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleViewExplorer = () => {
    // TODO Week 2: open Solana explorer link in browser
    console.log('Open explorer:', walletAddress);
  };

  // ── Profile header rendered as FlatList ListHeaderComponent
  // so it scrolls away with the posts naturally
  const ProfileHeader = () => (
    <View style={styles.profileHeader}>

      {/* Avatar + stats row */}
      <View style={styles.topRow}>

        {/* Avatar — 72px, DESIGN.md §07.6 */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {avatarInitials(walletAddress)}
            </Text>
          </View>
        </View>

        {/* Stats — Posts / Followers / Following */}
        <View style={styles.statsRow}>
          <StatChip
            value={formatCount(MOCK_STATS.postsCount)}
            label="Posts"
          />
          <StatChip
            value={formatCount(MOCK_STATS.followersCount)}
            label="Followers"
          />
          <StatChip
            value={formatCount(MOCK_STATS.followingCount)}
            label="Following"
          />
        </View>
      </View>

      {/* Wallet address */}
      <Text style={styles.walletAddress}>
        {shortenAddress(walletAddress)}
      </Text>

      {/* Total earned */}
      <Text style={styles.totalEarned}>
        <Text style={styles.totalEarnedAmount}>
          {lamportsToSol(MOCK_STATS.totalTipsReceived)} SOL
        </Text>
        {' '}earned from tips
      </Text>

      {/* REP badge */}
      <View style={styles.badgeRow}>
        <RepBadge score={repScore} />
      </View>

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

      {/* Divider before posts */}
      <View style={styles.sectionDivider} />
      <Text style={styles.sectionLabel}>Posts</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} />

      {/* ── Back header ───────────────────────────────────────────────── */}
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

      {/* ── Posts list with profile header ────────────────────────────── */}
      <FlatList
        data={walletPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            isCurrentUser={false}
            onTip={(id) => console.log('Tip:', id)}
            onReport={(id) => console.log('Report:', id)}
          />
        )}
        ListHeaderComponent={<ProfileHeader />}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptySub}>
              This wallet hasn't posted onchain
            </Text>
          </View>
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
    minWidth: 60,                    // balances the back button on the left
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
    fontFamily: fonts.monoMedium,    // DM Mono for SOL amounts — always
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