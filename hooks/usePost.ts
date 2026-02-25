// hooks/usePost.ts
// Handles creating a post: builds the transaction, signs it via MWA, sends it.

import { useState } from 'react';
import { PublicKey } from '@solana/web3.js';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { buildStakeAndPostTx, getConnection } from '../lib/anchor';
import { useAppStore } from '../store/useAppStore';

// App identity shown in the wallet popup
const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png', // relative to uri
};

interface UsePostReturn {
  createPost: (content: string) => Promise<string | null>; // returns tx signature or null
  loading: boolean;
  error: string | null;
}

export function usePost(): UsePostReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get wallet address from global store
  const walletAddress = useAppStore((s) => s.walletAddress);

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
      // Use current time in seconds as the unique timestamp for PDA seeds
      const timestamp = Math.floor(Date.now() / 1000);

      // Build the unsigned transaction
      const tx = await buildStakeAndPostTx(authorPubkey, content.trim(), timestamp);

      let signature = '';

      // Sign and send via Mobile Wallet Adapter
      await transact(async (wallet) => {
        // Authorize (or re-use existing session)
        await wallet.authorize({
          identity: APP_IDENTITY,
          // No chain param — let wallet default to its current network
        });

        // Sign the transaction — wallet returns signed tx bytes
        const [signedTx] = await wallet.signTransactions({
          transactions: [tx],
        });

        // Broadcast to the network
        const connection = getConnection();
        signature = await connection.sendRawTransaction(
          signedTx.serialize(),
          { skipPreflight: false, preflightCommitment: 'confirmed' }
        );

        // Wait for confirmation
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

  return { createPost, loading, error };
}