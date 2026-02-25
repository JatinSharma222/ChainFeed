// hooks/useFeed.ts
// Fetches all posts from the chain_feed program and manages feed state.
// Supports Recent (newest first) and Trending (most tips first) sort modes.

import { useState, useEffect, useCallback } from 'react';
import { fetchAllPosts, PostAccount } from '../lib/anchor';

export type SortMode = 'recent' | 'trending';

interface FeedState {
  posts: PostAccount[];
  loading: boolean;
  refreshing: boolean; // true only during pull-to-refresh (not initial load)
  error: string | null;
  sortMode: SortMode;
  setSortMode: (mode: SortMode) => void;
  refresh: () => Promise<void>;
}

export function useFeed(): FeedState {
  const [allPosts, setAllPosts] = useState<PostAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('recent');

  // Fetches posts from chain and updates state
  const loadPosts = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const posts = await fetchAllPosts();
      setAllPosts(posts);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load feed';
      setError(message);
      console.error('useFeed error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadPosts(false);
  }, [loadPosts]);

  // Pull-to-refresh handler (called from FlatList onRefresh)
  const refresh = useCallback(() => loadPosts(true), [loadPosts]);

  // Sort posts based on current sort mode
  const posts = [...allPosts].sort((a, b) => {
    if (sortMode === 'trending') {
      // Sort by tips received descending, then by timestamp as tiebreaker
      if (b.tipsReceived !== a.tipsReceived) {
        return b.tipsReceived - a.tipsReceived;
      }
    }
    // Default: newest first
    return b.timestamp - a.timestamp;
  });

  return {
    posts,
    loading,
    refreshing,
    error,
    sortMode,
    setSortMode,
    refresh,
  };
}