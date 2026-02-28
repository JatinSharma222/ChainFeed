// hooks/usePost.ts
// Handles creating a post: builds the transaction, signs it via MWA, sends it.

import { useState, useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { buildStakeAndPostTx, getConnection } from '../lib/anchor';
import { useAppStore } from '../store/useAppStore';

const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png',
};

interface UsePostReturn {
  createPost: (content: string) => Promise<string | null>;
  loading: boolean;
  error: string | null;
  clearError: () => void; // ← added so create.tsx can reset on edit
}

export function usePost(): UsePostReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const walletAddress = useAppStore((s) => s.walletAddress);

  // Lets the screen clear the error when the user starts editing again
  const clearError = useCallback(() => setError(null), []);

  const createPost = async (content: string): Promise<string | null> => {
    if (!walletAddress) {
      setError('Connect your wallet first');
      return null;
    }

    if (content.trim().length === 0) {
      setError('Post cannot be empty');
      return null;
    }

    if (content.length > 280) {
      setError('Post too long (max 280 characters)');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const authorPubkey = new PublicKey(walletAddress);
      const timestamp = Math.floor(Date.now() / 1000);

      const tx = await buildStakeAndPostTx(authorPubkey, content.trim(), timestamp);

      let signature = '';

      await transact(async (wallet) => {
        await wallet.authorize({ identity: APP_IDENTITY });

        const [signedTx] = await wallet.signTransactions({ transactions: [tx] });

        const connection = getConnection();
        signature = await connection.sendRawTransaction(
          signedTx.serialize(),
          { skipPreflight: false, preflightCommitment: 'confirmed' }
        );

        const latestBlockhash = await connection.getLatestBlockhash('confirmed');
        await connection.confirmTransaction({
          signature,
          blockhash: latestBlockhash.blockhash,
          lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
        });
      });

      console.log('Post confirmed! Signature:', signature);
      return signature;

    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transaction failed';
      setError(message);
      console.error('createPost error:', err);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createPost, loading, error, clearError };
}