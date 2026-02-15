// app/index.tsx
// Feed screen — the home screen of ChainFeed.
// Spec: DESIGN.md §10 (Feed screen).
// Uses mock data for now — real Helius RPC fetch added in Week 2.

import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts, radii, spacing, shadows } from '@/constants/tokens';
import { PostCard, type Post } from '@/components/PostCard';

// ─── Mock posts ───────────────────────────────────────────────────────────────
// Swap this array for a real Helius RPC fetch in Week 2.

const MOCK_POSTS: Post[] = [
  {
    id: '1',
    author: '8xA1b2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5u',
    content:
      'Just staked my first post on ChainFeed. The idea that spam costs real SOL is honestly the most interesting anti-spam mechanic I have seen in web3 social.',
    timestamp: Math.floor(Date.now() / 1000) - 180,
    stakeAmount: 1_000_000,
    tipsReceived: 5_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'abc123',
  },
  {
    id: '2',
    author: 'DxB2c3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5uV6',
    content:
      'Solana Seeker is genuinely the best mobile crypto device I have used. The form factor alone makes onchain feel natural for the first time.',
    timestamp: Math.floor(Date.now() / 1000) - 900,
    stakeAmount: 1_000_000,
    tipsReceived: 12_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'def456',
  },
  {
    id: '3',
    author: 'FxC3D4e5F6g7H8i9J0kL1mN2oP3qR4sT5uV6w7',
    content:
      'Arweave permanent storage for social posts is underrated. Your content literally cannot be deleted. That is a fundamentally different promise than any web2 platform.',
    timestamp: Math.floor(Date.now() / 1000) - 3600,
    stakeAmount: 1_000_000,
    tipsReceived: 3_000_000,
    spamCount: 1,
    isRemoved: false,
    arweaveTxId: 'ghi789',
  },
  {
    id: '4',
    author: 'KxD4E5f6G7h8I9j0K1lM2nO3pQ4rS5tU6vW7xY',
    content:
      'Reputation earned from real tips received onchain actually means something. Follower counts are broken. This is the right model.',
    timestamp: Math.floor(Date.now() / 1000) - 7200,
    stakeAmount: 1_000_000,
    tipsReceived: 24_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'jkl012',
  },
  {
    id: '5',
    author: 'PxE5F6g7H8i9J0kL1mN2oP3qR4sT5uV6wX7yZ8',
    content: 'This post was flagged three times. Stake slashed.',
    timestamp: Math.floor(Date.now() / 1000) - 10800,
    stakeAmount: 1_000_000,
    tipsReceived: 0,
    spamCount: 3,
    isRemoved: true,
    arweaveTxId: 'mno345',
  },
  {
    id: '6',
    author: 'TxF6G7h8I9j0K1lM2nO3pQ4rS5tU6vW7xY8zA9',
    content:
      'MONOLITH hackathon entries are impressive this year. The quality of mobile Solana apps being built right now is genuinely exciting.',
    timestamp: Math.floor(Date.now() / 1000) - 14400,
    stakeAmount: 1_000_000,
    tipsReceived: 8_000_000,
    spamCount: 0,
    isRemoved: false,
    arweaveTxId: 'pqr678',
  },
];

// ─── Sort helpers ─────────────────────────────────────────────────────────────

type SortMode = 'recent' | 'trending';

function sortPosts(posts: Post[], mode: SortMode): Post[] {
  if (mode === 'recent') {
    return [...posts].sort((a, b) => b.timestamp - a.timestamp);
  }
  // Trending = sorted by tips received, highest first
  return [...posts].sort((a, b) => b.tipsReceived - a.tipsReceived);
}

// ─── Bottom nav config ────────────────────────────────────────────────────────

type NavTab = 'feed' | 'search' | 'create' | 'profile';

const NAV_TABS: { id: NavTab; icon: string }[] = [
  { id: 'feed',    icon: '⌂'  },
  { id: 'search',  icon: '⊙'  },
  { id: 'create',  icon: '+'  },
  { id: 'profile', icon: '◯'  },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function FeedScreen() {
  const router = useRouter();
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [activeNav, setActiveNav] = useState<NavTab>('feed');

  // Wallet connection — hardcoded false for now, wired up via MWA in Week 2
  const isConnected = false;
  const connectedWallet: string | null = null;

  const sorted = sortPosts(MOCK_POSTS, sortMode);

  const handleTip = useCallback((postId: string) => {
    console.log('Tip tapped:', postId);
    // TODO Week 2: trigger SOL transfer via MWA
  }, []);

  const handleReport = useCallback((postId: string) => {
    console.log('Report tapped:', postId);
    // TODO Week 2: call report_spam Anchor instruction
  }, []);

  const handleNavPress = (tab: NavTab) => {
    setActiveNav(tab);
    if (tab === 'create') router.push('/post/create');
    // search + profile wired in Week 2
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} />

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.wordmark}>ChainFeed</Text>

        {/* Wallet button — DESIGN.md §07.2 */}
        <Pressable
          style={({ pressed }) => [
            styles.walletBtn,
            isConnected ? styles.walletConnected : styles.walletDisconnected,
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => console.log('Connect wallet — Week 2')}
        >
          {isConnected && connectedWallet ? (
            <View style={styles.walletInner}>
              <View style={styles.greenDot} />
              <Text style={styles.walletAddress}>
                {connectedWallet.slice(0, 4)}...{connectedWallet.slice(-4)}
              </Text>
            </View>
          ) : (
            <Text style={styles.walletLabel}>Connect Wallet</Text>
          )}
        </Pressable>
      </View>

      {/* ── Sort tabs ──────────────────────────────────────────────────── */}
      <View style={styles.tabs}>
        {(['recent', 'trending'] as SortMode[]).map((mode) => (
          <Pressable
            key={mode}
            style={styles.tab}
            onPress={() => setSortMode(mode)}
          >
            <Text style={[styles.tabText, sortMode === mode && styles.tabTextActive]}>
              {mode === 'recent' ? 'Recent' : 'Trending'}
            </Text>
            {sortMode === mode && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </View>

      {/* ── Post list ──────────────────────────────────────────────────── */}
      <FlatList
        data={sorted}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            isCurrentUser={item.author === connectedWallet}
            onTip={handleTip}
            onReport={handleReport}
          />
        )}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptySub}>Be the first to post onchain</Text>
          </View>
        }
      />

      {/* ── Bottom nav ─────────────────────────────────────────────────── */}
      <View style={styles.nav}>
        {NAV_TABS.map((tab) => {
          const isActive = activeNav === tab.id;
          const isCreate = tab.id === 'create';
          return (
            <Pressable
              key={tab.id}
              style={styles.navItem}
              onPress={() => handleNavPress(tab.id)}
            >
              <View style={[
                styles.navPill,
                isActive && !isCreate && styles.navPillActive,
              ]}>
                <Text style={[
                  styles.navIcon,
                  isCreate
                    ? styles.navIconCreate
                    : isActive
                      ? styles.navIconActive
                      : styles.navIconInactive,
                  isCreate && styles.navIconCreateLg,
                ]}>
                  {tab.icon}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // Header — DESIGN.md §07.3
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderFaint,
    backgroundColor: colors.bgBase,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 22,
    letterSpacing: -0.44,            // -0.02em at 22px
    color: colors.textPrimary,
  },

  // Wallet button — DESIGN.md §07.2
  walletBtn: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  walletDisconnected: {
    backgroundColor: colors.brand,
  },
  walletConnected: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  walletLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.textOnBrand,
  },
  walletInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: radii.circle,
    backgroundColor: colors.success,
  },
  walletAddress: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textPrimary,
  },

  // Sort tabs — DESIGN.md §07.5 (underline only, no fill)
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderFaint,
  },
  tab: {
    paddingBottom: spacing.sm,
    position: 'relative',
  },
  tabText: {
    fontFamily: fonts.body,
    fontSize: 14,
    letterSpacing: 0.14,
    color: colors.textTertiary,
  },
  tabTextActive: {
    fontFamily: fonts.bodySemiBold,
    color: colors.textPrimary,
  },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.brand,
    borderRadius: 1,
  },

  // Post list
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 90,               // clear bottom nav
  },

  // Empty state
  empty: {
    marginTop: 64,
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

  // Bottom nav — DESIGN.md §07.4
  nav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === 'ios' ? 80 : 64,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.borderFaint,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0,
    ...shadows.floating,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navPill: {
    width: 56,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navPillActive: {
    backgroundColor: colors.brandMuted,
  },
  navIcon: {
    fontSize: 20,
  },
  navIconActive: {
    color: colors.brand,
  },
  navIconInactive: {
    color: colors.textTertiary,
  },
  navIconCreate: {
    color: colors.brand,
  },
  navIconCreateLg: {
    fontSize: 24,
  },
});