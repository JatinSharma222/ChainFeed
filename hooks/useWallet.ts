// hooks/useWallet.ts
// Real MWA wallet connection using Solana Mobile Wallet Adapter.
// Wallet address is saved to AsyncStorage so the user stays connected on relaunch.

import { useCallback } from 'react';
import { Alert } from 'react-native';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey } from '@solana/web3.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppStore } from '@/store/useAppStore';

// Key used to persist wallet address between sessions
export const WALLET_STORAGE_KEY = 'chainfeed_wallet_address';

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
        });

        const firstAccount = authResult.accounts[0];
        if (!firstAccount) {
          throw new Error('No accounts returned from wallet');
        }

        // Solflare sends address as base64 — convert to base58
        const address = base64ToBase58(firstAccount.address);

        // Save to Zustand store (in-memory)
        setWallet(address);

        // Save to AsyncStorage so it survives app restarts
        await AsyncStorage.setItem(WALLET_STORAGE_KEY, address);

        console.log('Wallet connected and saved:', address);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet connection failed';
      console.error('MWA connect error:', err);
      Alert.alert('Connection Failed', msg);
    }
  }, [setWallet]);

  const disconnect = useCallback(async () => {
    // Clear from Zustand store
    clearWallet();

    // Clear from AsyncStorage so user sees landing screen next launch
    try {
      await AsyncStorage.removeItem(WALLET_STORAGE_KEY);
      console.log('Wallet disconnected and cleared from storage');
    } catch (err) {
      console.error('Failed to clear wallet from storage:', err);
    }
  }, [clearWallet]);

  return {
    walletAddress,
    isWalletConnected,
    connect,
    disconnect,
  };
}