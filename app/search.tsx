// app/search.tsx
// Search screen — smart detects wallet address vs keyword.
// Wallet address (32–44 base58 chars) → fetchPostsByWallet() via RPC filter.
// Keyword → fetchAllPosts() then filters client-side by content match.

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { fetchAllPosts, fetchPostsByWallet, PostAccount } from '@/lib/anchor';
import { useAppStore } from '@/store/useAppStore';
import PostCard from '@/components/PostCard';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

// A base58 wallet address is 32–44 chars, only alphanumeric (no 0, O, I, l)
const WALLET_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type SearchState = 'idle' | 'loading' | 'results' | 'empty' | 'error';

export default function SearchScreen() {
  const router       = useRouter();
  const walletAddress = useAppStore((s) => s.walletAddress);

  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<PostAccount[]>([]);
  const [state, setState]       = useState<SearchState>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [searchType, setSearchType] = useState<'keyword' | 'wallet' | null>(null);

  const inputRef = useRef<TextInput>(null);

  // Detect if the query looks like a Solana wallet address
  const isWalletQuery = (q: string) => WALLET_REGEX.test(q.trim());

  const handleSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) return;

    Keyboard.dismiss();
    setState('loading');
    setErrorMsg('');
    setResults([]);

    try {
      let found: PostAccount[] = [];

      if (isWalletQuery(trimmed)) {
        // Wallet address search — hits RPC with memcmp filter (fast, server-side)
        setSearchType('wallet');
        found = await fetchPostsByWallet(trimmed);
      } else {
        // Keyword search — fetch all posts then filter client-side
        setSearchType('keyword');
        const all = await fetchAllPosts();
        const lower = trimmed.toLowerCase();
        found = all.filter((p) =>
          p.content.toLowerCase().includes(lower)
        );
        // Sort by newest first for keyword results
        found.sort((a, b) => b.timestamp - a.timestamp);
      }

      setResults(found);
      setState(found.length > 0 ? 'results' : 'empty');

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Search failed';
      setErrorMsg(msg);
      setState('error');
    }
  }, [query]);

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setState('idle');
    setSearchType(null);
    inputRef.current?.focus();
  };

  // Label shown above results
  const resultLabel = () => {
    if (searchType === 'wallet') {
      const short = query.length > 12
        ? `${query.slice(0, 6)}...${query.slice(-4)}`
        : query;
      return `Posts by ${short}`;
    }
    return `Results for "${query}"`;
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} translucent />

      <SafeAreaView style={styles.screen} edges={['top']}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.wordmark}>Search</Text>
        </View>

        {/* ── Search bar ── */}
        <View style={styles.searchBarWrapper}>
          <View style={styles.searchBar}>
            {/* Search icon — drawn with Views */}
            <View style={styles.searchIconWrap}>
              <View style={styles.searchCircle} />
              <View style={styles.searchHandle} />
            </View>

            <TextInput
              ref={inputRef}
              style={styles.searchInput}
              placeholder="Search posts or paste a wallet…"
              placeholderTextColor={colors.textTertiary}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
            />

            {/* Clear button — only shown when there's text */}
            {query.length > 0 && (
              <TouchableOpacity onPress={handleClear} style={styles.clearBtn} activeOpacity={0.7}>
                <Text style={styles.clearBtnText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Search button */}
          <TouchableOpacity
            style={[styles.searchBtn, !query.trim() && styles.searchBtnDisabled]}
            onPress={handleSearch}
            disabled={!query.trim() || state === 'loading'}
            activeOpacity={0.8}
          >
            {state === 'loading' ? (
              <ActivityIndicator size="small" color={colors.textOnBrand} />
            ) : (
              <Text style={styles.searchBtnText}>Go</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Type hint — shows what kind of search will run ── */}
        {query.length > 0 && state !== 'loading' && (
          <View style={styles.hintRow}>
            <Text style={styles.hintText}>
              {isWalletQuery(query)
                ? '◈ Searching by wallet address'
                : '⌕  Searching post content'}
            </Text>
          </View>
        )}

        {/* ── Body ── */}
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >

          {/* Idle — show helper tips */}
          {state === 'idle' && (
            <View style={styles.idleState}>
              <Text style={styles.idleTitle}>Find anything onchain</Text>
              <View style={styles.idleTips}>
                <TipRow icon="⌕" text="Type any word to search post content" />
                <TipRow icon="◈" text="Paste a wallet address to see their posts" />
              </View>
            </View>
          )}

          {/* Loading */}
          {state === 'loading' && (
            <View style={styles.centeredState}>
              <ActivityIndicator color={colors.brand} size="large" />
              <Text style={styles.loadingText}>Searching the chain…</Text>
            </View>
          )}

          {/* Error */}
          {state === 'error' && (
            <View style={styles.centeredState}>
              <Text style={styles.errorIcon}>⚠</Text>
              <Text style={styles.errorTitle}>Search failed</Text>
              <Text style={styles.errorMsg}>{errorMsg}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={handleSearch} activeOpacity={0.8}>
                <Text style={styles.retryBtnText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Empty results */}
          {state === 'empty' && (
            <View style={styles.centeredState}>
              <Text style={styles.emptyIcon}>◈</Text>
              <Text style={styles.emptyTitle}>No results</Text>
              <Text style={styles.emptyMsg}>
                {searchType === 'wallet'
                  ? 'This wallet hasn\'t posted anything yet.'
                  : `No posts contain "${query}".`}
              </Text>
            </View>
          )}

          {/* Results */}
          {state === 'results' && (
            <>
              <View style={styles.resultsHeader}>
                <Text style={styles.resultsLabel}>{resultLabel()}</Text>
                <Text style={styles.resultsCount}>{results.length} post{results.length !== 1 ? 's' : ''}</Text>
              </View>

              {results.map((post) => (
                <PostCard
                  key={post.publicKey}
                  post={post}
                  currentWallet={walletAddress}
                  // No onRefresh needed — search results don't auto-refresh
                />
              ))}

              {/* Extra padding so last card clears the floating nav */}
              <View style={{ height: 100 }} />
            </>
          )}

        </ScrollView>

      </SafeAreaView>
    </View>
  );
}

// ─── Tip Row ──────────────────────────────────────────────────────────────────

function TipRow({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={tipStyles.row}>
      <Text style={tipStyles.icon}>{icon}</Text>
      <Text style={tipStyles.text}>{text}</Text>
    </View>
  );
}

const tipStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  icon: {
    fontSize: 16,
    color: colors.brand,
    width: 20,
    textAlign: 'center',
  },
  text: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    flex: 1,
  },
});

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
    paddingHorizontal: spacing.lg,
    backgroundColor: 'rgba(250, 248, 245, 0.82)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.06)',
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },

  // ── Search bar ──
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bgBase,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.04)',
  },
  searchBar: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSunken,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.08)',
  },
  // Magnifying glass icon drawn with Views
  searchIconWrap: {
    width: 16,
    height: 16,
    position: 'relative',
  },
  searchCircle: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.textTertiary,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  searchHandle: {
    width: 1.5,
    height: 5,
    backgroundColor: colors.textTertiary,
    borderRadius: 1,
    position: 'absolute',
    bottom: 0,
    right: 0,
    transform: [{ rotate: '-45deg' }],
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
  },
  searchBtn: {
    height: 44,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.brand,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 52,
  },
  searchBtnDisabled: {
    opacity: 0.4,
  },
  searchBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },

  // ── Type hint ──
  hintRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    backgroundColor: colors.bgBase,
  },
  hintText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
  },

  // ── Body ──
  body: {
    flex: 1,
  },
  bodyContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
  },

  // ── Idle state ──
  idleState: {
    paddingTop: spacing.xl3,
    alignItems: 'center',
    gap: spacing.xl,
  },
  idleTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  idleTips: {
    alignSelf: 'stretch',
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.06)',
  },

  // ── Centered states (loading / error / empty) ──
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 64,
    gap: spacing.sm,
  },
  loadingText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  errorIcon: { fontSize: 32, color: colors.warning, marginBottom: spacing.md },
  errorTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  errorMsg: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center', maxWidth: 280 },
  retryBtn: { marginTop: spacing.md, backgroundColor: colors.brand, borderRadius: radii.pill, paddingVertical: 10, paddingHorizontal: 28 },
  retryBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.textOnBrand },
  emptyIcon: { fontSize: 32, color: colors.brandLight, marginBottom: spacing.md },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
  emptyMsg: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center', maxWidth: 260 },

  // ── Results ──
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  resultsLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  resultsCount: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textTertiary,
  },
});