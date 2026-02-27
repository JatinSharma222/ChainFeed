// lib/anchor.ts
// Anchor client — builds raw transactions for the chain_feed program.
// No @coral-xyz/anchor needed — we talk directly to the program via @solana/web3.js.

import { Buffer } from 'buffer';
import bs58 from 'bs58';
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
  SystemProgram,
} from '@solana/web3.js';
import { PROGRAM_ID, HELIUS_RPC_URL, TREASURY_WALLET, STAKE_AMOUNT_LAMPORTS } from '../constants';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PostAccount {
  publicKey: string;          // PDA address (base58)
  author: string;             // wallet that posted (base58)
  content: string;            // post text
  timestamp: number;          // unix timestamp (seconds)
  stakeAmount: number;        // lamports
  tipsReceived: number;       // lamports
  spamCount: number;
  isRemoved: boolean;
  bump: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

// These are the 8-byte discriminators from the compiled IDL.
// Run `anchor build` and check `target/idl/chain_feed.json` to verify.
const DISCRIMINATORS = {
  stakeAndPost: Buffer.from([120, 112, 86, 131, 91, 3, 88, 244]),
  tipPost:      Buffer.from([23, 199, 181, 108, 91, 128, 240, 112]),
  reportSpam:   Buffer.from([141, 54, 241, 3, 245, 31, 197, 47]),
  postAccount:  Buffer.from([85, 236, 139, 84, 240, 243, 196, 23]),
};

const PROGRAM_PUBKEY  = new PublicKey(PROGRAM_ID);
const TREASURY_PUBKEY = new PublicKey(TREASURY_WALLET);

// ─── Connection ───────────────────────────────────────────────────────────────

let _connection: Connection | null = null;

export function getConnection(): Connection {
  if (!_connection) {
    _connection = new Connection(HELIUS_RPC_URL, 'confirmed');
  }
  return _connection;
}

// ─── PDA Helpers ──────────────────────────────────────────────────────────────

/**
 * Derives the PDA for a given post.
 * Seeds: ["post", author_pubkey, timestamp_as_little_endian_8_bytes]
 */
export async function derivePostPDA(
  authorPubkey: PublicKey,
  timestamp: number
): Promise<[PublicKey, number]> {
  const tsBuf = Buffer.alloc(8);
  tsBuf.writeBigInt64LE(BigInt(timestamp));

  return PublicKey.findProgramAddressSync(
    [Buffer.from('post'), authorPubkey.toBuffer(), tsBuf],
    PROGRAM_PUBKEY
  );
}

// ─── Account Decoder ──────────────────────────────────────────────────────────

/**
 * Decodes raw account data bytes into a PostAccount object.
 * Layout (matches Rust struct field order):
 *   [0..8]       discriminator (8 bytes)
 *   [8..40]      author Pubkey (32 bytes)
 *   [40..44]     content string length (u32 LE, 4 bytes)
 *   [44..44+len] content string (UTF-8 bytes)
 *   ...          timestamp i64, stake_amount u64, tips_received u64,
 *                spam_count u8, is_removed bool, bump u8
 */
export function decodePostAccount(
  pdaAddress: string,
  data: Buffer
): PostAccount | null {
  try {
    let offset = 0;

    // Skip 8-byte discriminator
    offset += 8;

    // Author pubkey (32 bytes)
    const author = new PublicKey(data.slice(offset, offset + 32)).toBase58();
    offset += 32;

    // Content string — Anchor encodes strings as u32 length prefix + UTF-8 bytes
    const contentLen = data.readUInt32LE(offset);
    offset += 4;
    const content = data.slice(offset, offset + contentLen).toString('utf8');
    offset += contentLen;

    // Timestamp (i64 LE, 8 bytes)
    const timestamp = Number(data.readBigInt64LE(offset));
    offset += 8;

    // Stake amount (u64 LE, 8 bytes)
    const stakeAmount = Number(data.readBigUInt64LE(offset));
    offset += 8;

    // Tips received (u64 LE, 8 bytes)
    const tipsReceived = Number(data.readBigUInt64LE(offset));
    offset += 8;

    // Spam count (u8, 1 byte)
    const spamCount = data.readUInt8(offset);
    offset += 1;

    // Is removed (bool, 1 byte — Anchor encodes as 0/1)
    const isRemoved = data.readUInt8(offset) === 1;
    offset += 1;

    // Bump (u8, 1 byte)
    const bump = data.readUInt8(offset);

    return {
      publicKey: pdaAddress,
      author,
      content,
      timestamp,
      stakeAmount,
      tipsReceived,
      spamCount,
      isRemoved,
      bump,
    };
  } catch (err) {
    console.warn('Failed to decode PostAccount at', pdaAddress, err);
    return null;
  }
}

// ─── Transaction Builders ─────────────────────────────────────────────────────

/**
 * Builds the stake_and_post instruction transaction.
 * Call this, then sign + send via MWA.
 */
export async function buildStakeAndPostTx(
  authorPubkey: PublicKey,
  content: string,
  timestamp: number
): Promise<Transaction> {
  const [postPDA] = await derivePostPDA(authorPubkey, timestamp);
  const connection = getConnection();
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');

  const contentBytes = Buffer.from(content, 'utf8');
  const tsBuf = Buffer.alloc(8);
  tsBuf.writeBigInt64LE(BigInt(timestamp));

  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32LE(contentBytes.length);

  const instructionData = Buffer.concat([
    DISCRIMINATORS.stakeAndPost,
    lenBuf,
    contentBytes,
    tsBuf,
  ]);

  const instruction = new TransactionInstruction({
    programId: PROGRAM_PUBKEY,
    keys: [
      { pubkey: authorPubkey,            isSigner: true,  isWritable: true },
      { pubkey: postPDA,                 isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: instructionData,
  });

  const tx = new Transaction();
  tx.add(instruction);
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = authorPubkey;

  return tx;
}

/**
 * Builds the tip_post instruction transaction.
 * Transfers SOL from tipper to author, records on the PDA.
 */
export async function buildTipPostTx(
  tipperPubkey: PublicKey,
  postPDA: PublicKey,
  authorPubkey: PublicKey,
  amountLamports: number
): Promise<Transaction> {
  const connection = getConnection();
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');

  const amountBuf = Buffer.alloc(8);
  amountBuf.writeBigUInt64LE(BigInt(amountLamports));

  const instructionData = Buffer.concat([
    DISCRIMINATORS.tipPost,
    amountBuf,
  ]);

  const instruction = new TransactionInstruction({
    programId: PROGRAM_PUBKEY,
    keys: [
      { pubkey: tipperPubkey,            isSigner: true,  isWritable: true },
      { pubkey: authorPubkey,            isSigner: false, isWritable: true },
      { pubkey: postPDA,                 isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: instructionData,
  });

  const tx = new Transaction();
  tx.add(instruction);
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = tipperPubkey;

  return tx;
}

/**
 * Builds the report_spam instruction transaction.
 * At 3 reports, the program slashes the stake to treasury.
 */
export async function buildReportSpamTx(
  reporterPubkey: PublicKey,
  postPDA: PublicKey,
): Promise<Transaction> {
  const connection = getConnection();
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');

  const instruction = new TransactionInstruction({
    programId: PROGRAM_PUBKEY,
    keys: [
      { pubkey: reporterPubkey,          isSigner: true,  isWritable: true  }, // reporter
      { pubkey: postPDA,                 isSigner: false, isWritable: true  }, // post_account
      { pubkey: TREASURY_PUBKEY,         isSigner: false, isWritable: true  }, // treasury
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, // system_program
    ],
    data: DISCRIMINATORS.reportSpam,
  });

  const tx = new Transaction();
  tx.add(instruction);
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = reporterPubkey;

  return tx;
}

// ─── Instruction-only Builders ────────────────────────────────────────────────
// These return just the TransactionInstruction with NO network calls.
// Use these inside a transact() callback so you can fetch a fresh blockhash
// right before signing — avoids "Blockhash not found" errors after MWA opens.

export function buildReportSpamInstruction(
  reporterPubkey: PublicKey,
  postPDA: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    programId: PROGRAM_PUBKEY,
    keys: [
      { pubkey: reporterPubkey,          isSigner: true,  isWritable: true  }, // reporter
      { pubkey: postPDA,                 isSigner: false, isWritable: true  }, // post_account
      { pubkey: TREASURY_PUBKEY,         isSigner: false, isWritable: true  }, // treasury
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, // system_program
    ],
    data: DISCRIMINATORS.reportSpam,
  });
}

export function buildTipPostInstruction(
  tipperPubkey: PublicKey,
  postPDA: PublicKey,
  authorPubkey: PublicKey,
  amountLamports: number
): TransactionInstruction {
  const amountBuf = Buffer.alloc(8);
  amountBuf.writeBigUInt64LE(BigInt(amountLamports));

  return new TransactionInstruction({
    programId: PROGRAM_PUBKEY,
    keys: [
      { pubkey: tipperPubkey,            isSigner: true,  isWritable: true },
      { pubkey: authorPubkey,            isSigner: false, isWritable: true },
      { pubkey: postPDA,                 isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([DISCRIMINATORS.tipPost, amountBuf]),
  });
}

// ─── Feed Fetcher ─────────────────────────────────────────────────────────────

/**
 * Fetches ALL PostAccount PDAs from the program.
 * Uses the 8-byte discriminator as a memcmp filter.
 */
export async function fetchAllPosts(): Promise<PostAccount[]> {
  const connection = getConnection();

  const accounts = await connection.getProgramAccounts(PROGRAM_PUBKEY, {
    filters: [
      {
        // base58 is the RPC default — more reliable than base64 across providers
        memcmp: {
          offset: 0,
          bytes: bs58.encode(DISCRIMINATORS.postAccount),
        },
      },
    ],
  });

  const posts: PostAccount[] = [];

  for (const { pubkey, account } of accounts) {
    const decoded = decodePostAccount(pubkey.toBase58(), Buffer.from(account.data));
    if (decoded && !decoded.isRemoved) {
      posts.push(decoded);
    }
  }

  return posts;
}

/**
 * Fetches all PostAccount PDAs by a specific wallet address.
 * Uses a second memcmp filter on the author field (offset 8, right after discriminator).
 * Much faster than fetchAllPosts + client-side filter for large feeds.
 */
export async function fetchPostsByWallet(walletAddress: string): Promise<PostAccount[]> {
  const connection = getConnection();

  // Validate the address before hitting the RPC
  let authorPubkey: PublicKey;
  try {
    authorPubkey = new PublicKey(walletAddress);
  } catch {
    console.warn('fetchPostsByWallet: invalid wallet address', walletAddress);
    return [];
  }

  const accounts = await connection.getProgramAccounts(PROGRAM_PUBKEY, {
    filters: [
      {
        memcmp: {
          offset: 0,
          bytes: bs58.encode(DISCRIMINATORS.postAccount),
        },
      },
      {
        // Filter by author pubkey at offset 8 (right after the 8-byte discriminator)
        memcmp: {
          offset: 8,
          bytes: authorPubkey.toBase58(),
        },
      },
    ],
  });

  const posts: PostAccount[] = [];

  for (const { pubkey, account } of accounts) {
    const decoded = decodePostAccount(pubkey.toBase58(), Buffer.from(account.data));
    if (decoded && !decoded.isRemoved) {
      posts.push(decoded);
    }
  }

  // Sort newest first
  posts.sort((a, b) => b.timestamp - a.timestamp);

  return posts;
}