// constants/index.ts
// Central config — update HELIUS_RPC_URL with your real API key from helius.dev

export const HELIUS_RPC_URL =
  'https://devnet.helius-rpc.com/?api-key=5fbc3e71-bb70-4928-9441-079359bd45fd'; // ← paste your Helius key

export const PROGRAM_ID = 'DFmsNvcbMoZYNDxDKX4T2KkPLFZrg618n7CtDwaNz5D1'; // ✅ deployed
export const TREASURY_WALLET = 'D2Lf1YPGLDLKBpm6h5tWGYmkxVs7ArDLudGqCzDrxaeR'; // ✅ from context

export const STAKE_AMOUNT_LAMPORTS = 1_000_000; // 0.001 SOL
export const SPAM_THRESHOLD = 3;
export const MAX_POST_LENGTH = 280;
export const NETWORK = 'devnet'; // → 'mainnet-beta' at submission

// Cluster URL used by MWA — must match NETWORK above
export const CLUSTER = 'devnet' as const;