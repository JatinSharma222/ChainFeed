// app/index.tsx
// Main feed screen. Two-column masonry layout.
// Redirects to /landing if wallet is not connected.
// Bottom nav is now in _layout.tsx — removed from this file.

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
import { colors, fonts, spacing, radii } from '../constants/tokens';

// ─── Masonry helper ───────────────────────────────────────────────────────────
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

  // Redirect to landing if no wallet (e.g. user disconnected)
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
          <View style={styles.headerLeft}>
            <View style={styles.headerLogoWrap}>
              <Image
                source={require('../assets/images/logo-without-text.png')}
                style={styles.headerLogo}
                resizeMode="cover"
              />
              <View style={styles.headerLogoHighlight} pointerEvents="none" />
            </View>
            <Text style={styles.wordmark}>ChainFeed</Text>
          </View>
          <WalletButton />
        </View>

        {/* ── Soft error banner ── */}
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
          <SortTab label="Recent"   active={sortMode === 'recent'}   onPress={() => setSortMode('recent')}   />
          <SortTab label="Trending" active={sortMode === 'trending'} onPress={() => setSortMode('trending')} />
        </View>

        {/* ── Feed content ── */}
        {loading && !hasPosts ? (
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
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>◈</Text>
                <Text style={styles.emptyTitle}>No posts yet</Text>
                <Text style={styles.emptySubtitle}>
                  {walletAddress ? 'Be the first to post onchain.' : 'Connect your wallet to post.'}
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

      {/* Fog fade — sits above scroll, below nav */}
      <View style={styles.fogContainer} pointerEvents="none">
        <View style={[styles.fogLayer, { opacity: 0.0 }]} />
        <View style={[styles.fogLayer, { opacity: 0.4 }]} />
        <View style={[styles.fogLayer, { opacity: 0.75 }]} />
        <View style={[styles.fogLayer, { opacity: 1.0  }]} />
      </View>
    </View>
  );
}

// ─── Sort Tab ─────────────────────────────────────────────────────────────────

function SortTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.sortTab} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.sortTabText, active && styles.sortTabTextActive]}>{label}</Text>
      {active && <View style={styles.sortTabUnderline} />}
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
    backgroundColor: 'transparent',
  },

  // ── Header ──
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    backgroundColor: 'rgba(250, 248, 245, 0.82)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.06)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerLogoWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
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
    paddingBottom: 140, // clears fog fade + floating nav
    alignItems: 'flex-start',
    flexWrap: 'nowrap',
  },
  masonryCol: {
    flex: 1,
    gap: 10,
  },
  masonryColRight: {
    flex: 1,
    gap: 10,
    marginTop: 28, // Pinterest stagger effect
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
  hardErrorIcon: { fontSize: 32, color: colors.warning, marginBottom: spacing.md },
  hardErrorTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary, textAlign: 'center' },
  hardErrorMessage: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center', maxWidth: 280, lineHeight: 22 },
  hardErrorButton: { marginTop: spacing.lg, backgroundColor: colors.brand, borderRadius: radii.pill, paddingVertical: 12, paddingHorizontal: 32 },
  hardErrorButtonText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.textOnBrand },

  // ── Empty state ──
  emptyState: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 64,
    gap: spacing.sm,
    width: '100%',
  },
  emptyIcon: { fontSize: 32, color: colors.brandLight, marginBottom: spacing.md },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  emptySubtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center', maxWidth: 240 },
  emptyButton: { marginTop: spacing.lg, backgroundColor: colors.brand, borderRadius: radii.pill, paddingVertical: 12, paddingHorizontal: 28 },
  emptyButtonText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.textOnBrand },

  // ── Fog fade ──
  fogContainer: {
    position: 'absolute',
    bottom: 86,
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
});