// hooks/useFeed.ts
// Fetches all posts from the chain_feed program and manages feed state.
// Supports Recent (newest first) and Trending (most tips first) sort modes.
//
// Edge cases handled:
//  - RPC timeout (15s) — stops the fetch from hanging forever
//  - Stale data preserved on refresh failure — user keeps seeing old posts
//  - Error type classification — readable messages per failure type
//  - Auto-retry once on initial load before showing the error banner

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchAllPosts, PostAccount } from '../lib/anchor';

export type SortMode = 'recent' | 'trending';

const FETCH_TIMEOUT_MS = 15_000;   // give up after 15 seconds
const INITIAL_RETRY_LIMIT = 1;     // silently retry once before surfacing error

interface FeedState {
  posts: PostAccount[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refreshError: boolean; // NEW: soft error when refresh fails but posts exist
  sortMode: SortMode;
  setSortMode: (mode: SortMode) => void;
  refresh: () => Promise<void>;
  clearError: () => void; // NEW: lets index.tsx dismiss the soft banner
}

// Wrap a promise so it rejects after `ms` milliseconds
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('Request timed out. Check your connection and try again.')),
      ms
    )
  );
  return Promise.race([promise, timeout]);
}

// Turn any thrown value into something readable for the UI
function toUserMessage(err: unknown): string {
  if (!(err instanceof Error)) return 'Something went wrong. Please try again.';

  const msg = err.message.toLowerCase();

  if (msg.includes('timed out') || msg.includes('timeout')) {
    return 'Connection timed out. Check your internet and retry.';
  }
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('econnrefused')) {
    return 'Network error. Make sure you\'re connected and retry.';
  }
  if (msg.includes('429') || msg.includes('rate limit')) {
    return 'RPC rate limit hit. Wait a moment and retry.';
  }
  if (msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('invalid api key')) {
  return 'RPC access error. The Helius API key may need attention.';
}
  return err.message || 'Failed to load feed. Please retry.';
}

export function useFeed(): FeedState {
  const [allPosts, setAllPosts]       = useState<PostAccount[]>([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState(false);
  const [sortMode, setSortMode]       = useState<SortMode>('recent');

  const initialRetryCount = useRef(0);

  const loadPosts = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
        setRefreshError(false);
      } else {
        setLoading(true);
        setError(null);
      }

      const fetched = await withTimeout(fetchAllPosts(), FETCH_TIMEOUT_MS);

      // Success — update everything and clear errors
      setAllPosts(fetched);
      setError(null);
      setRefreshError(false);

    } catch (err) {
      const message = toUserMessage(err);
      console.error('useFeed error:', err);

      if (isRefresh) {
        // Refresh failed — keep stale posts, show soft banner only
        setRefreshError(true);
      } else {
        // Initial load failed — retry once silently before showing error
        if (initialRetryCount.current < INITIAL_RETRY_LIMIT) {
          initialRetryCount.current += 1;
          console.log(`useFeed: retrying initial load (attempt ${initialRetryCount.current})…`);
          setLoading(false);
          await new Promise((r) => setTimeout(r, 2_000)); // wait 2s before retry
          await loadPosts(false);
          return;
        }
        setError(message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(false);
  }, [loadPosts]);

  const refresh = useCallback(() => loadPosts(true), [loadPosts]);

  const clearError = useCallback(() => {
    setError(null);
    setRefreshError(false);
  }, []);

  // Sort client-side
  const posts = [...allPosts].sort((a, b) => {
    if (sortMode === 'trending') {
      if (b.tipsReceived !== a.tipsReceived) {
        return b.tipsReceived - a.tipsReceived;
      }
    }
    return b.timestamp - a.timestamp;
  });

  return { posts, loading, refreshing, error, refreshError, sortMode, setSortMode, refresh, clearError };
}