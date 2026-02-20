// hooks/useWallet.ts
// MOCK wallet for development — lets us build the full app flow without
// MWA working. Swap connect() for real transact() call before submission.

import { useCallback } from 'react';
import { useAppStore } from '@/store/useAppStore';

// Your real Solflare devnet wallet address
const MOCK_WALLET_ADDRESS = '6cFQMbVSEKY79xn5WQAunn5X8nW6DKo4dEkca8dcfsaA';

export function useWallet() {
  const { walletAddress, isWalletConnected, setWallet, clearWallet } = useAppStore();

  const connect = useCallback(async () => {
    setWallet(MOCK_WALLET_ADDRESS);
    console.log('Mock wallet connected:', MOCK_WALLET_ADDRESS);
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