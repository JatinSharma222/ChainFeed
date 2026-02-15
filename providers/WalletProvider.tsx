// providers/WalletProvider.tsx
// Minimal connection wrapper — avoids native MWA module crash in Expo Go.
// We'll add full wallet signing (MWA) in Week 2 with a custom development build.

import { type ReactNode, createContext, useContext, useMemo } from 'react';
import { Connection } from '@solana/web3.js';
import { HELIUS_RPC_URL } from '@/constants';

// ─── Connection context ───────────────────────────────────────────────────────
// Gives every screen access to the Solana RPC connection via useConnection()

interface ConnectionContextValue {
  connection: Connection;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

// ─── Hook ─────────────────────────────────────────────────────────────────────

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
  // Memoize so the Connection object isn't recreated on every render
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