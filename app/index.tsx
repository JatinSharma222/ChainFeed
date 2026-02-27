// app/index.tsx
// Main feed screen. Fetches real posts from chain, supports Recent/Trending sort.

import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFeed, SortMode } from '../hooks/useFeed';
import { useAppStore } from '../store/useAppStore';
import PostCard from '../components/PostCard';
import SkeletonPostCard from '../components/SkeletonPostCard';
import { WalletButton } from '../components/WalletButton';
import { PostAccount } from '../lib/anchor';
import { colors, fonts, spacing, radii, shadows } from '../constants/tokens';

// ─── How many skeleton cards to show ─────────────────────────────────────────
// Each card is ~145px tall (content + padding + separator).
// We calculate enough to fill the visible screen so nothing looks empty.

const CARD_APPROX_HEIGHT = 145; // px — close enough for any Android screen
const SORT_TABS_HEIGHT    = 44;
const HEADER_HEIGHT       = 56;
const BOTTOM_NAV_HEIGHT   = 64;

function getSkeletonCount(screenHeight: number): number {
  const usable = screenHeight - HEADER_HEIGHT - SORT_TABS_HEIGHT - BOTTOM_NAV_HEIGHT;
  return Math.ceil(usable / CARD_APPROX_HEIGHT) + 1; // +1 so it always overflows slightly
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function FeedScreen() {
  const router = useRouter();
  const { height: screenHeight } = useWindowDimensions();
  const walletAddress = useAppStore((s) => s.walletAddress);

  const {
    posts,
    loading,
    refreshing,
    error,
    sortMode,
    setSortMode,
    refresh,
  } = useFeed();

  // How many skeleton cards to render while loading
  const skeletonCount = getSkeletonCount(screenHeight);

  // ── Render helpers ──────────────────────────────────────────────────────────

  const renderPost = ({ item }: { item: PostAccount }) => (
    <PostCard
      post={item}
      currentWallet={walletAddress}
      onRefresh={refresh}
    />
  );

  const ListHeader = () => (
    <View style={styles.sortTabsContainer}>
      <SortTab
        label="Recent"
        active={sortMode === 'recent'}
        onPress={() => setSortMode('recent')}
      />
      <SortTab
        label="Trending"
        active={sortMode === 'trending'}
        onPress={() => setSortMode('trending')}
      />
    </View>
  );

  const ListEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyIcon}>◈</Text>
        <Text style={styles.emptyTitle}>No posts yet</Text>
        <Text style={styles.emptySubtitle}>
          {walletAddress
            ? 'Be the first to post onchain.'
            : 'Connect your wallet to post.'}
        </Text>
        {walletAddress && (
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => router.push('/post/create')}
            activeOpacity={0.8}
          >
            <Text style={styles.emptyButtonText}>Post Onchain</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // ── Skeleton feed (shown while loading initial data) ────────────────────────
  // Renders the sort tabs header + screen-filling skeleton cards in a FlatList
  // so the layout is identical to the real feed — no jarring layout shift.

  const SkeletonFeed = () => (
    <FlatList
      data={Array.from({ length: skeletonCount }, (_, i) => i)} // dummy array for keys
      keyExtractor={(item) => `skeleton-${item}`}
      renderItem={() => <SkeletonPostCard />}
      ListHeaderComponent={<ListHeader />}
      contentContainerStyle={styles.listContent}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      scrollEnabled={false} // not scrollable while loading
      showsVerticalScrollIndicator={false}
    />
  );

  // ── Main render ─────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} />

      {/* ── Header ── */}
      <View style={styles.header}>
        <Text style={styles.wordmark}>ChainFeed</Text>
        <WalletButton />
      </View>

      {/* ── Error banner ── */}
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>⚠ {error}</Text>
          <TouchableOpacity onPress={() => refresh()}>
            <Text style={styles.errorRetry}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Loading: show skeleton feed instead of spinner ── */}
      {loading && posts.length === 0 ? (
        <SkeletonFeed />
      ) : (
        <FlatList
          data={posts}
          renderItem={renderPost}
          keyExtractor={(item) => item.publicKey}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={<ListHeader />}
          ListEmptyComponent={<ListEmpty />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.brand}
              colors={[colors.brand]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* ── FAB: Post button (only when wallet connected) ── */}
      {walletAddress && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/post/create')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabText}>+ Post</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

// ─── Sort Tab ─────────────────────────────────────────────────────────────────

interface SortTabProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

function SortTab({ label, active, onPress }: SortTabProps) {
  return (
    <TouchableOpacity style={styles.sortTab} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.sortTabText, active && styles.sortTabTextActive]}>
        {label}
      </Text>
      {active && <View style={styles.sortTabUnderline} />}
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.bgBase,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.06)',
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },

  // ── Sort tabs ─────────────────────────────────────────────────────────────
  sortTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xl,
  },
  sortTab: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  sortTabText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
  },
  sortTabTextActive: {
    fontFamily: fonts.bodySemiBold,
    color: colors.textPrimary,
  },
  sortTabUnderline: {
    height: 2,
    width: '100%',
    backgroundColor: colors.brand,
    borderRadius: 1,
    marginTop: 4,
  },

  // ── Feed list ─────────────────────────────────────────────────────────────
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 100, // room for FAB
  },
  separator: {
    height: 12, // card gap per design system
  },

  // ── Error banner ──────────────────────────────────────────────────────────
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.danger,
  },
  errorRetry: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.brand,
  },

  // ── Empty state ───────────────────────────────────────────────────────────
  emptyState: {
    alignItems: 'center',
    paddingTop: 64,
    gap: spacing.sm,
  },
  emptyIcon: {
    fontSize: 32,
    color: colors.brandLight,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  emptySubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 240,
  },
  emptyButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  emptyButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },

  // ── FAB ───────────────────────────────────────────────────────────────────
  fab: {
    position: 'absolute',
    bottom: 88,
    right: spacing.lg,
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: 14,
    paddingHorizontal: 22,
    ...shadows.elevated,
  },
  fabText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },
});