// lib/arweave.ts
// Uploads post text to Arweave via the Irys HTTP API using plain fetch.
// No @irys/sdk — zero Node.js dependencies.
//
// Key fix: Solana signature type in ANS-104 is 4, not 2.
// Type 2 = generic ED25519, Type 4 = Solana-specific ED25519.

import 'react-native-get-random-values';
import { Keypair } from '@solana/web3.js';
import { sha384 } from '@noble/hashes/sha512';
import { NETWORK } from '@/constants';

// ─── Config ──────────────────────────────────────────────────────────────────

const IRYS_NODE =
  NETWORK === 'devnet' ? 'https://devnet.irys.xyz' : 'https://node2.irys.xyz';

const ARWEAVE_GATEWAY = 'https://arweave.net';
const IRYS_GATEWAY    = 'https://gateway.irys.xyz';
const FETCH_TIMEOUT   = 15_000;

// Solana signature type in arbundles/ANS-104 spec
// Type 1 = Arweave RSA, Type 2 = ED25519, Type 3 = Ethereum, Type 4 = Solana
const SOLANA_SIG_TYPE = 4;

// ─── Ephemeral keypair (session-scoped) ───────────────────────────────────────

let _keypair: Keypair | null = null;
function getKeypair(): Keypair {
  if (!_keypair) _keypair = Keypair.generate();
  return _keypair;
}

// ─── Binary helpers ───────────────────────────────────────────────────────────

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out   = new Uint8Array(total);
  let   off   = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

function longTo8ByteArray(n: number): Uint8Array {
  const b = new Uint8Array(8);
  let v = n;
  for (let i = 0; i < 8; i++) { b[i] = v & 0xff; v = Math.floor(v / 256); }
  return b;
}

// Little-endian uint16 — ANS-104 uses LE for sig type
// e.g. type 4 → [0x04, 0x00]
function sigTypeBytes(type: number): Uint8Array {
  return new Uint8Array([type & 0xff, (type >> 8) & 0xff]);
}

const enc = new TextEncoder();
function strBytes(s: string): Uint8Array { return enc.encode(s); }

// ─── Deep Hash (ANS-104 signature message algorithm) ─────────────────────────
// Uses @noble/hashes sha384 — synchronous, RN-compatible, no crypto.subtle needed.

type DeepHashChunk = Uint8Array | DeepHashChunk[];

function deepHashSync(data: DeepHashChunk): Uint8Array {
  if (Array.isArray(data)) {
    const tag = sha384(concatBytes(strBytes('list'), strBytes(data.length.toString())));
    let acc   = tag;
    for (const chunk of data) {
      const chunkHash = deepHashSync(chunk);
      acc = sha384(concatBytes(acc, chunkHash));
    }
    return acc;
  } else {
    const tag      = sha384(concatBytes(strBytes('blob'), strBytes(data.byteLength.toString())));
    const dataHash = sha384(data);
    return sha384(concatBytes(tag, dataHash));
  }
}

// ─── Avro tag encoding ────────────────────────────────────────────────────────

function encodeTagsAvro(tags: Array<{ name: string; value: string }>): Uint8Array {
  if (tags.length === 0) return new Uint8Array([0]);
  const items = tags.map((t) => {
    const n = strBytes(t.name);
    const v = strBytes(t.value);
    return concatBytes(
      new Uint8Array([(n.length * 2) & 0xff]), n,
      new Uint8Array([(v.length * 2) & 0xff]), v,
    );
  });
  const blockBytes = items.reduce((s, e) => s + e.length, 0);
  return concatBytes(
    new Uint8Array([(tags.length * 2) & 0xff]),
    new Uint8Array([(blockBytes   * 2) & 0xff]),
    ...items,
    new Uint8Array([0]),
  );
}

// ─── Build + sign ANS-104 data item ──────────────────────────────────────────

function buildSignedDataItem(
  data: Uint8Array,
  tags: Array<{ name: string; value: string }>,
  keypair: Keypair,
): Uint8Array {
  const owner = keypair.publicKey.toBytes(); // 32 bytes

  // Deep hash signature message — field order matches arbundles exactly
  const tagChunks: DeepHashChunk = tags.map((t) => [strBytes(t.name), strBytes(t.value)]);

  const sigMessage = deepHashSync([
    strBytes('dataitem'),
    strBytes('1'),
    strBytes(SOLANA_SIG_TYPE.toString()),
    owner,
    new Uint8Array(0),  // empty target
    new Uint8Array(0),  // empty anchor
    tagChunks,
    data,
  ]);

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const nacl = require('tweetnacl') as {
    sign: { detached: (m: Uint8Array, sk: Uint8Array) => Uint8Array };
  };
  const signature   = nacl.sign.detached(sigMessage, keypair.secretKey); // 64 bytes
  const encodedTags = encodeTagsAvro(tags);

  return concatBytes(
    sigTypeBytes(SOLANA_SIG_TYPE), // 2 bytes — big-endian hex encoding
    signature,                      // 64 bytes
    owner,                          // 32 bytes
    new Uint8Array([0]),             // target absent
    new Uint8Array([0]),             // anchor absent
    longTo8ByteArray(tags.length),
    longTo8ByteArray(encodedTags.length),
    encodedTags,
    data,
  );
}

// ─── Fetch helper ─────────────────────────────────────────────────────────────

async function fetchWithTimeout(url: string, options?: RequestInit): Promise<Response> {
  const ctrl  = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Upload post text to Arweave via Irys HTTP API.
 * Returns the 43-char Arweave TX ID — store this in the Anchor PDA.
 */
export async function uploadPostToArweave(
  content: string,
  authorWallet: string,
): Promise<string> {
  if (content.trim().length === 0) throw new Error('Post content cannot be empty.');
  if (content.length > 280)        throw new Error('Post exceeds 280 character limit.');

  const keypair = getKeypair();
  const data    = strBytes(content);
  const tags    = [
    { name: 'Content-Type', value: 'text/plain' },
    { name: 'App-Name',     value: 'ChainFeed'  },
    { name: 'App-Version',  value: '1.0'         },
    { name: 'Author',       value: authorWallet  },
    { name: 'Network',      value: NETWORK       },
  ];

  const dataItem = buildSignedDataItem(data, tags, keypair);

  // Log the first bytes so we can debug the format if needed
  console.log('Data item size:', dataItem.length, 'bytes');
  console.log('Sig type bytes:', dataItem[0], dataItem[1]);

  const res = await fetchWithTimeout(`${IRYS_NODE}/tx/solana`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body:    dataItem,
  });

  // Log full response for debugging
  const responseText = await res.text().catch(() => '');
  console.log('Irys response status:', res.status);
  console.log('Irys response body:', responseText);

  if (!res.ok) {
    throw new Error(`Irys upload failed (${res.status}): ${responseText}`);
  }

  const json = JSON.parse(responseText) as { id?: string };
  if (!json.id) throw new Error('Irys returned no TX ID.');

  return json.id;
}

/**
 * Fetch post text from Arweave by TX ID.
 */
export async function fetchPostFromArweave(arweaveTxId: string): Promise<string> {
  try {
    const res = await fetchWithTimeout(`${ARWEAVE_GATEWAY}/${arweaveTxId}`);
    if (res.ok) return res.text();
  } catch { /* fall through */ }

  try {
    const res = await fetchWithTimeout(`${IRYS_GATEWAY}/${arweaveTxId}`);
    if (res.ok) return res.text();
  } catch { /* fall through */ }

  throw new Error(`Could not retrieve post. TX: ${arweaveTxId}`);
}

/**
 * Fetch multiple posts in parallel. Failed fetches are skipped gracefully.
 */
export async function fetchPostsBatch(
  arweaveTxIds: string[],
): Promise<Record<string, string>> {
  const results = await Promise.allSettled(
    arweaveTxIds.map(async (txId) => ({
      txId,
      content: await fetchPostFromArweave(txId),
    })),
  );

  const map: Record<string, string> = {};
  for (const r of results) {
    if (r.status === 'fulfilled') map[r.value.txId] = r.value.content;
  }
  return map;
}