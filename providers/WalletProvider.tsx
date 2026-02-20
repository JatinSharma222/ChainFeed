// providers/WalletProvider.tsx
// Provides the Solana RPC connection to every screen via useConnection().
// Wallet state (address, connect, disconnect) lives in useAppStore + useWallet hook —
// we don't need a separate wallet context because Zustand handles it globally.

import { type ReactNode, createContext, useContext, useMemo } from 'react';
import { Connection } from '@solana/web3.js';
import { HELIUS_RPC_URL } from '@/constants';

// ─── Connection context ───────────────────────────────────────────────────────

interface ConnectionContextValue {
  connection: Connection;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

// ─── Hook ─────────────────────────────────────────────────────────────────────
// Usage: const { connection } = useConnection();

export function useConnection(): ConnectionContextValue {
  const ctx = useContext(ConnectionContext);
  if (!ctx) {
    throw new Error('useConnection must be used inside <WalletProvider>');
  }
  return ctx;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

interface WalletProviderProps {
  children: ReactNode;
}

export function WalletProvider({ children }: WalletProviderProps) {
  // Memoized so the Connection object isn't recreated on every render
  const connection = useMemo(
    () => new Connection(HELIUS_RPC_URL, 'confirmed'),
    []
  );

  return (
    <ConnectionContext.Provider value={{ connection }}>
      {children}
    </ConnectionContext.Provider>
  );
}