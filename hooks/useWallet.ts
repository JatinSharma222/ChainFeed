// hooks/useWallet.ts
// Real MWA wallet connection using Solana Mobile Wallet Adapter.
// Solflare returns the wallet address as a base64 string — we convert it to base58.

import { useCallback } from 'react';
import { Alert } from 'react-native';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey } from '@solana/web3.js';
import { useAppStore } from '@/store/useAppStore';

const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png',
};

/**
 * Solflare returns the wallet address as a base64-encoded byte array.
 * We need to decode it to a Uint8Array, then wrap it in PublicKey to get base58.
 */
function base64ToBase58(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new PublicKey(bytes).toBase58();
}

export function useWallet() {
  const { walletAddress, isWalletConnected, setWallet, clearWallet } = useAppStore();

  const connect = useCallback(async () => {
    try {
      await transact(async (wallet) => {
        const authResult = await wallet.authorize({
          identity: APP_IDENTITY,
          // no chain param — let wallet use its default
        });

        const firstAccount = authResult.accounts[0];
        if (!firstAccount) {
          throw new Error('No accounts returned from wallet');
        }

        // Solflare sends address as base64 — convert to base58 for Solana use
        const address = base64ToBase58(firstAccount.address);
        setWallet(address);
        console.log('Wallet connected:', address);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet connection failed';
      console.error('MWA connect error:', err);
      Alert.alert('Connection Failed', msg);
    }
  }, [setWallet]);

  const disconnect = useCallback(() => {
    clearWallet();
  }, [clearWallet]);

  return {
    walletAddress,
    isWalletConnected,
    connect,
    disconnect,
  };
}