// app/index.tsx
// Main feed screen. Two-column masonry layout.
// Redirects to /landing if wallet is not connected.
// New additions vs previous version:
//   - NodeBackground (light mode) behind the feed
//   - Two-column masonry layout replacing FlatList
//   - Floating pill bottom nav
//   - Gradient fog fade at the bottom edge
//   - Redirect to /landing when no wallet connected

import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Redirect } from 'expo-router';
import { useFeed, SortMode } from '../hooks/useFeed';
import { useAppStore } from '../store/useAppStore';
import PostCard from '../components/PostCard';
import SkeletonPostCard from '../components/SkeletonPostCard';
import { WalletButton } from '../components/WalletButton';
import { NodeBackground } from '../components/NodeBackground';
import { PostAccount } from '../lib/anchor';
import { colors, fonts, spacing, radii, shadows } from '../constants/tokens';

// ─── Masonry helper ───────────────────────────────────────────────────────────
// Splits posts into two columns by alternating index.
// Left column: indices 0, 2, 4 ...
// Right column: indices 1, 3, 5 ...
// This creates the natural height variation of a masonry grid.

function splitMasonry(posts: PostAccount[]): [PostAccount[], PostAccount[]] {
  const left:  PostAccount[] = [];
  const right: PostAccount[] = [];
  posts.forEach((p, i) => (i % 2 === 0 ? left : right).push(p));
  return [left, right];
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function FeedScreen() {
  const router         = useRouter();
  const walletAddress  = useAppStore((s) => s.walletAddress);

  // ── ALL hooks must be called before any early return ──
  // React requires the same number of hooks every render.
  // Moving useFeed() and useWindowDimensions() above the redirect guard.
  const {
    posts,
    loading,
    refreshing,
    error,
    refreshError,
    sortMode,
    setSortMode,
    refresh,
    clearError,
  } = useFeed();

  const { height: screenHeight } = useWindowDimensions();

  const hasPosts   = posts.length > 0;
  const [leftPosts, rightPosts] = splitMasonry(posts);
  const skeletonCount = Math.ceil(screenHeight / 160) + 2;

  // ── Guard — redirect to landing if no wallet ──
  // Placed AFTER all hooks so React sees consistent hook count on every render.
  if (!walletAddress) {
    return <Redirect href="/landing" />;
  }

  // ── Hard error (initial load failed, no posts) ──────────────────────────────
  if (error && !hasPosts && !loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} />
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerLogoWrap}>
              <Image
                source={require('../assets/images/logo-without-text.png')}
                style={styles.headerLogo}
                resizeMode="cover"
              />
              {/* Tiny top-left highlight — raised button feel even at 34px */}
              <View style={styles.headerLogoHighlight} pointerEvents="none" />
            </View>
            <Text style={styles.wordmark}>ChainFeed</Text>
          </View>
          <WalletButton />
        </View>
        <View style={styles.hardErrorContainer}>
          <Text style={styles.hardErrorIcon}>⚠</Text>
          <Text style={styles.hardErrorTitle}>Couldn't load feed</Text>
          <Text style={styles.hardErrorMessage}>{error}</Text>
          <TouchableOpacity style={styles.hardErrorButton} onPress={refresh} activeOpacity={0.8}>
            <Text style={styles.hardErrorButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main render ─────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      {/* Node network animation — light mode, behind everything */}
      <NodeBackground mode="light" />

      <SafeAreaView style={styles.screen} edges={['top']}>

        {/* ── Header ── */}
        <View style={styles.header}>
          {/* Logo icon + wordmark — tapping logo scrolls back to top */}
          <View style={styles.headerLeft}>
            <View style={styles.headerLogoWrap}>
              <Image
                source={require('../assets/images/logo-without-text.png')}
                style={styles.headerLogo}
                resizeMode="cover"
              />
              {/* Tiny top-left highlight — raised button feel even at 34px */}
              <View style={styles.headerLogoHighlight} pointerEvents="none" />
            </View>
            <Text style={styles.wordmark}>ChainFeed</Text>
          </View>
          <WalletButton />
        </View>

        {/* ── Soft error banner (refresh failed, stale posts visible) ── */}
        {refreshError && hasPosts && (
          <View style={styles.softErrorBanner}>
            <Text style={styles.softErrorText}>⚠ Refresh failed — showing last known posts</Text>
            <TouchableOpacity onPress={clearError}>
              <Text style={styles.softErrorDismiss}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Sort tabs ── */}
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

        {/* ── Feed content ── */}
        {loading && !hasPosts ? (
          // Skeleton loading — two columns of placeholder cards
          <ScrollView
            style={styles.feedScroll}
            contentContainerStyle={styles.masonryContainer}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.masonryCol}>
              {Array.from({ length: Math.ceil(skeletonCount / 2) }, (_, i) => (
                <SkeletonPostCard key={`l-${i}`} />
              ))}
            </View>
            <View style={styles.masonryCol}>
              {Array.from({ length: Math.floor(skeletonCount / 2) }, (_, i) => (
                <SkeletonPostCard key={`r-${i}`} />
              ))}
            </View>
          </ScrollView>

        ) : (
          // Real masonry feed
          <ScrollView
            style={styles.feedScroll}
            contentContainerStyle={styles.masonryContainer}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={colors.brand}
                colors={[colors.brand]}
              />
            }
          >
            {hasPosts ? (
              // Two-column masonry
              <>
                <View style={styles.masonryCol}>
                  {leftPosts.map((post) => (
                    <PostCard
                      key={post.publicKey}
                      post={post}
                      currentWallet={walletAddress}
                      onRefresh={refresh}
                      compact
                    />
                  ))}
                </View>
                <View style={styles.masonryColRight}>
                  {rightPosts.map((post) => (
                    <PostCard
                      key={post.publicKey}
                      post={post}
                      currentWallet={walletAddress}
                      onRefresh={refresh}
                      compact
                    />
                  ))}
                </View>
              </>
            ) : (
              // Empty state — full width, not in masonry columns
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
            )}
          </ScrollView>
        )}

      </SafeAreaView>

      {/* ── Fog fade — pure RN, no native modules needed ── */}
      {/* Four stacked views simulate a gradient from transparent to bgBase */}
      <View style={styles.fogContainer} pointerEvents="none">
        <View style={[styles.fogLayer, { opacity: 0.0 }]} />
        <View style={[styles.fogLayer, { opacity: 0.4 }]} />
        <View style={[styles.fogLayer, { opacity: 0.75 }]} />
        <View style={[styles.fogLayer, { opacity: 1.0  }]} />
      </View>

      {/* ── Floating pill bottom nav ── */}
      <View style={styles.bottomNavWrapper}>
        <View style={styles.bottomNav}>
          <NavItem shape="home"    label="Feed"    active onPress={() => {}} />
          <NavItem shape="search"  label="Search"  active={false} onPress={() => {}} />
          <NavItem shape="create"  label="Post"    active={false} onPress={() => router.push('/post/create')} isCreate />
          <NavItem shape="profile" label="Profile" active={false} onPress={() => router.push(`/profile/${walletAddress}`)} />
        </View>
      </View>
    </View>
  );
}

// ─── Sort Tab ─────────────────────────────────────────────────────────────────

function SortTab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.sortTab} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.sortTabText, active && styles.sortTabTextActive]}>
        {label}
      </Text>
      {active && <View style={styles.sortTabUnderline} />}
    </TouchableOpacity>
  );
}

// ─── Nav Item ─────────────────────────────────────────────────────────────────
// Each tab has an icon shape (drawn with Views/Text) + a text label.
// Labels are the only reliable way to communicate tab purpose without a native icon lib.

function NavItem({
  shape,
  label,
  active,
  onPress,
  isCreate = false,
}: {
  shape: 'home' | 'search' | 'create' | 'profile';
  label: string;
  active: boolean;
  onPress: () => void;
  isCreate?: boolean;
}) {
  const iconColor  = active ? colors.brand : colors.textTertiary;
  const labelColor = active ? colors.brand : colors.textTertiary;

  const renderShape = () => {
    switch (shape) {
      case 'home':
        // House: triangle roof + rectangle body
        return (
          <View style={{ alignItems: 'center', justifyContent: 'center', width: 20, height: 20 }}>
            {/* Roof triangle */}
            <View style={{
              width: 0, height: 0,
              borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 8,
              borderLeftColor: 'transparent', borderRightColor: 'transparent',
              borderBottomColor: iconColor,
              marginBottom: 0,
            }} />
            {/* Body */}
            <View style={{
              width: 13, height: 8,
              backgroundColor: iconColor,
              borderRadius: 1,
            }} />
          </View>
        );
      case 'search':
        // Magnifying glass: circle + handle
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{
              width: 13, height: 13, borderRadius: 7,
              borderWidth: 2, borderColor: iconColor,
              position: 'absolute', top: 0, left: 0,
            }} />
            {/* Handle */}
            <View style={{
              width: 2, height: 6,
              backgroundColor: iconColor,
              borderRadius: 1,
              position: 'absolute',
              bottom: 0, right: 1,
              transform: [{ rotate: '-45deg' }],
            }} />
          </View>
        );
      case 'create':
        // Plus sign
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 18, height: 2, backgroundColor: iconColor, borderRadius: 1, position: 'absolute' }} />
            <View style={{ width: 2, height: 18, backgroundColor: iconColor, borderRadius: 1, position: 'absolute' }} />
          </View>
        );
      case 'profile':
        // Circle head + rounded shoulders
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            {/* Head */}
            <View style={{
              width: 8, height: 8, borderRadius: 4,
              backgroundColor: iconColor,
              marginBottom: 2,
            }} />
            {/* Shoulders arc */}
            <View style={{
              width: 14, height: 7, borderRadius: 7,
              backgroundColor: iconColor,
            }} />
          </View>
        );
    }
  };

  return (
    <TouchableOpacity
      style={styles.navItem}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.navIconWrap, active && !isCreate && styles.navIconWrapActive]}>
        {renderShape()}
      </View>
      <Text style={[styles.navLabel, { color: labelColor }, isCreate && styles.navLabelCreate]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  screen: {
    flex: 1,
    backgroundColor: 'transparent', // let NodeBackground show through
  },

  // ── Header ──
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    // Frosted glass — semi-transparent so nodes peek through
    backgroundColor: 'rgba(250, 248, 245, 0.82)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.06)',
  },
  // Left side of header: logo circle + wordmark text
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  // Circular header logo — compact 3D raised button
  headerLogoWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    // Offset shadow: light from top-left → shadow bottom-right
    shadowColor: '#2A1F17',
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.40,
    shadowRadius: 8,
    elevation: 8,
  },

  headerLogo: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },

  // Tiny highlight dot — top-left of the header logo
  headerLogoHighlight: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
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
    backgroundColor: 'rgba(250, 248, 245, 0.82)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.04)',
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

  // ── Masonry feed ──
  feedScroll: {
    flex: 1,
  },
  masonryContainer: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    paddingBottom: 140,
    alignItems: 'flex-start',
    flexWrap: 'nowrap',
  },
  masonryCol: {
    flex: 1,
    gap: 10,
  },
  // Right column starts lower — this is the Pinterest stagger effect.
  // Even with uniform card heights, this offset makes the grid feel dynamic.
  masonryColRight: {
    flex: 1,
    gap: 10,
    marginTop: 28,
  },

  // ── Soft error banner ──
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

  // ── Hard error screen ──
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
    flex: 1,
    alignItems: 'center',
    paddingTop: 64,
    gap: spacing.sm,
    // spans both columns since it's outside the masonry cols
    width: '100%',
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

  // ── Fog fade (pure RN — no native gradient module needed) ──
  fogContainer: {
    position: 'absolute',
    bottom: 86,              // just above the new 70px nav + 16px gap
    left: 0,
    right: 0,
    height: 100,
    zIndex: 10,
    flexDirection: 'column',
  },
  fogLayer: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // ── Floating pill bottom nav ──
  bottomNavWrapper: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    zIndex: 50,
  },
  bottomNav: {
    height: 70,              // taller to fit icon + label
    borderRadius: 35,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.08)',
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 16,
  },
  navItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navIconWrap: {
    width: 40,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconWrapActive: {
    backgroundColor: colors.brandMuted,
  },
  navLabel: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.textTertiary,
    letterSpacing: 0.2,
  },
  navLabelCreate: {
    color: colors.brand,
    fontFamily: fonts.bodyMedium,
  },
});