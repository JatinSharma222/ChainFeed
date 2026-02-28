// app/index.tsx
// Main feed screen. Fetches real posts from chain, supports Recent/Trending sort.
//
// Edge cases handled:
//  - Hard error (initial load failed, no posts) → centered error screen with retry
//  - Soft error (refresh failed, stale posts exist) → dismissible top banner
//  - Empty feed → friendly message with CTA
//  - Loading → skeleton cards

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

const CARD_APPROX_HEIGHT = 145;
const SORT_TABS_HEIGHT   = 44;
const HEADER_HEIGHT      = 56;
const BOTTOM_NAV_HEIGHT  = 64;

function getSkeletonCount(screenHeight: number): number {
  const usable = screenHeight - HEADER_HEIGHT - SORT_TABS_HEIGHT - BOTTOM_NAV_HEIGHT;
  return Math.ceil(usable / CARD_APPROX_HEIGHT) + 1;
}

export default function FeedScreen() {
  const router = useRouter();
  const { height: screenHeight } = useWindowDimensions();
  const walletAddress = useAppStore((s) => s.walletAddress);

  const {
    posts,
    loading,
    refreshing,
    error,
    refreshError,  // soft error — posts exist but refresh just failed
    sortMode,
    setSortMode,
    refresh,
    clearError,
  } = useFeed();

  const skeletonCount = getSkeletonCount(screenHeight);
  const hasPosts = posts.length > 0;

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
      <SortTab label="Recent"   active={sortMode === 'recent'}   onPress={() => setSortMode('recent')} />
      <SortTab label="Trending" active={sortMode === 'trending'} onPress={() => setSortMode('trending')} />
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

  const SkeletonFeed = () => (
    <FlatList
      data={Array.from({ length: skeletonCount }, (_, i) => i)}
      keyExtractor={(item) => `skeleton-${item}`}
      renderItem={() => <SkeletonPostCard />}
      ListHeaderComponent={<ListHeader />}
      contentContainerStyle={styles.listContent}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
    />
  );

  // ── Hard error state (initial load failed, no posts to show) ────────────────
  // Shows a centered screen instead of a feed so the user knows nothing loaded.
  const HardErrorScreen = () => (
    <View style={styles.hardErrorContainer}>
      <Text style={styles.hardErrorIcon}>⚠</Text>
      <Text style={styles.hardErrorTitle}>Couldn't load feed</Text>
      <Text style={styles.hardErrorMessage}>{error}</Text>
      <TouchableOpacity style={styles.hardErrorButton} onPress={refresh} activeOpacity={0.8}>
        <Text style={styles.hardErrorButtonText}>Try Again</Text>
      </TouchableOpacity>
    </View>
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

      {/* ── Soft error banner: refresh failed but stale posts are still visible ── */}
      {/* Only shown when we have posts already loaded — doesn't block the feed.  */}
      {refreshError && hasPosts && (
        <View style={styles.softErrorBanner}>
          <Text style={styles.softErrorText}>⚠ Refresh failed — showing last known posts</Text>
          <TouchableOpacity onPress={clearError}>
            <Text style={styles.softErrorDismiss}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Hard error: initial load failed, nothing to show ── */}
      {error && !hasPosts && !loading ? (
        <HardErrorScreen />

      ) : loading && !hasPosts ? (
        // ── Loading skeletons (initial load only) ──
        <SkeletonFeed />

      ) : (
        // ── Real feed ──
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

      {/* ── FAB (only when wallet connected) ── */}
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

  // ── Header ──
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

  // ── Sort tabs ──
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

  // ── Feed list ──
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 100,
  },
  separator: {
    height: 12,
  },

  // ── Soft error banner (refresh failed, stale posts visible) ──
  // Sits below the header, dismissible with ✕, doesn't block scrolling
  softErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(184, 75, 67, 0.12)',
  },
  softErrorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.danger,
    flex: 1,
  },
  softErrorDismiss: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.danger,
    paddingLeft: spacing.md,
  },

  // ── Hard error screen (initial load failed, nothing to show) ──
  // Centered layout so the user clearly understands the feed didn't load
  hardErrorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  hardErrorIcon: {
    fontSize: 32,
    color: colors.warning,
    marginBottom: spacing.md,
  },
  hardErrorTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  hardErrorMessage: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 22,
  },
  hardErrorButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: 12,
    paddingHorizontal: 32,
  },
  hardErrorButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },

  // ── Empty state ──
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

  // ── FAB ──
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