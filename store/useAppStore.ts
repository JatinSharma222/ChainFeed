// store/useAppStore.ts
// Global state using Zustand.
// Keeps wallet info in one place so any screen can read it without prop drilling.

import { create } from 'zustand';

interface AppState {
  // ─── Wallet ────────────────────────────────────────────────────────────────
  walletAddress: string | null;       // connected wallet's base58 public key
  isWalletConnected: boolean;         // convenience flag
  setWallet: (address: string) => void;
  clearWallet: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // ─── Initial state ─────────────────────────────────────────────────────────
  walletAddress: null,
  isWalletConnected: false,

  // ─── Actions ───────────────────────────────────────────────────────────────

  // Call this after a successful MWA connect — stores the wallet address
  setWallet: (address: string) =>
    set({ walletAddress: address, isWalletConnected: true }),

  // Call this on disconnect — clears wallet state
  clearWallet: () =>
    set({ walletAddress: null, isWalletConnected: false }),
}));