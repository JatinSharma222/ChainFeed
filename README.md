# ChainFeed

> The first social feed that belongs next to your camera roll — not your trading terminal.

**A wallet-based onchain social app built exclusively for the Solana Seeker.**  
Post permanently. Tip instantly. Earn reputation onchain.

---

<img width="1237" height="673" alt="banner" src="https://github.com/user-attachments/assets/5f66c0a4-479c-4615-ab90-9da4a9521b94" />


---

## What Is ChainFeed?

Every social platform today is built on the same broken promise: *your profile, your data, your audience* — but owned by a company.

ChainFeed flips that. Your wallet **is** your identity. Your posts live **onchain, forever**. Your reputation is a number that nobody can fake, shadow-ban, or delete.

No signup. No password. No middleman.  
Connect your wallet. Stake 0.001 SOL. Publish to the world.

---

## Demo



https://github.com/user-attachments/assets/954fb052-49fd-47e5-8c2f-fb11572717ec



---

## The Core Loop

```
Connect Wallet → Browse Feed → Stake 0.001 SOL → Post Onchain
                                      ↓
                              Earn Tips from Readers
                                      ↓
                         Build Onchain Reputation Score
```

Everything happens on **Solana Devnet** (→ mainnet at launch).  
Everything is verifiable. Nothing is deletable.

---

## Features

### 🔐 Wallet = Identity
- Zero signup friction — your Solana wallet is your account
- Supports **Solflare** (primary), **Phantom**, and any MWA-compatible wallet
- Address persisted across sessions via AsyncStorage

### 📝 Posts Live Onchain
- Content stored directly in a **Solana PDA** (up to 280 characters)
- Optional title + body format, parsed from a single content field
- Every post is publicly verifiable on-chain, forever

### 💸 Stake-to-Post Anti-Spam
- Posting requires staking **0.001 SOL**
- Stake is returned unless your post is flagged as spam
- 3 spam reports → stake slashed to treasury, post removed
- Aligns incentives perfectly: free for good actors, expensive for bots

### ⚡ Instant SOL Tips
- Tip any post with 0.001 / 0.005 / 0.01 SOL in two taps
- SOL goes directly wallet-to-wallet — no platform cut
- Tips accumulate on the post's PDA — fully auditable

### 🏆 Onchain Reputation
- REP score = `posts_made + tips_received_lamports − spam_reports`
- Entirely derived from onchain data — impossible to fake
- Displayed on every profile

### 🔍 Smart Search
- Search by **keyword** (client-side filter over all posts)
- Search by **wallet address** (server-side RPC filter — fast)
- Auto-detects which mode to use based on your input

---

## Screenshots


| Landing | Connect | Feed | Create | Profile |
|:---:|:---:|:---:|:---:|:---:|
| ![landing-page](https://github.com/user-attachments/assets/61eb6760-476f-49e6-a831-39b4ddebd563)  | ![connect](https://github.com/user-attachments/assets/bd9aa596-3bce-41ce-ba24-c6972d753da5)  | ![feed](https://github.com/user-attachments/assets/48428a8a-3e91-4784-9fa5-d13f7189bf0a) | ![create](https://github.com/user-attachments/assets/4c365fca-aba3-40fa-ae0c-fc7f96a3c5f7) | ![profile](https://github.com/user-attachments/assets/0a2850f7-775f-4c96-a13a-0098e884c279) |


---

## Design System: "Warm Onchain"

Every crypto-social app looks the same: dark backgrounds, neon accents, cold geometry.

ChainFeed breaks that pattern entirely.

We borrow the **organic warmth** of premium lifestyle apps — blush tones, rounded cards, airy breathing room — and fuse it with the precision that onchain finance demands. The result feels like the first social feed that belongs next to your camera roll, not your trading terminal.

```
Primary color:   #C8775A  — Warm terracotta
Background:      #FAF8F5  — Warm off-white
Type:            Cormorant Garamond (display) + DM Sans (body) + DM Mono (onchain data)
```

---

## Technical Architecture

### Onchain Program (Anchor / Rust)

```
Program ID: A9daPf2n1AxdRVx86TEVMAJCcvtPzqEnnMNBe23TXbwi
Network:    Solana Devnet (→ mainnet at submission)
```

**PostAccount PDA**

```rust
pub struct PostAccount {
    pub author:        Pubkey,   // wallet address
    pub content:       String,   // max 280 chars, stored directly onchain
    pub timestamp:     i64,      // unix timestamp (also used as PDA seed)
    pub stake_amount:  u64,      // 1_000_000 lamports (0.001 SOL)
    pub tips_received: u64,      // cumulative tips in lamports
    pub spam_count:    u8,       // slashed to treasury at 3
    pub is_removed:    bool,
}
```

**PDA Seeds:** `["post", author_pubkey, timestamp_le_bytes]`

**Instructions:**

| Instruction | What It Does |
|---|---|
| `stake_and_post` | Stakes 0.001 SOL, creates PostAccount PDA |
| `tip_post` | Transfers SOL directly from tipper to author |
| `report_spam` | Increments spam count; slashes stake at threshold 3 |

### Mobile App (React Native + Expo SDK 51)

```
app/
├── landing.tsx          Onboarding — warm dark, node animation, spring CTA
├── connect.tsx          Wallet selection — Solflare, Phantom, Other (MWA)
├── index.tsx            Feed — 2-column masonry, sort by Recent / Trending
├── search.tsx           Smart search — keyword or wallet address
├── post/create.tsx      Compose — stake warning, confirm modal, success modal
└── profile/[wallet].tsx Profile — REP badge, real onchain stats

components/
├── NodeBackground.tsx   Animated ambient dot network (pure RN Animated)
├── PostCard.tsx         Full + compact layout modes, title parsing
├── TipButton.tsx        Bottom sheet tip flow, MWA signing
├── ReportButton.tsx     Spam report with onchain transaction
├── WalletButton.tsx     Connect/disconnect with pre-connection sheet
└── SkeletonPostCard.tsx Warm loading skeleton, pixel-accurate
```

### Key Technical Decisions

| Problem | Solution | Why |
|---|---|---|
| Wallet identity | Solana Mobile Wallet Adapter v2 | Native to Seeker, real hardware signing |
| Post storage | Directly in Solana PDA | Arweave/Irys incompatible with Hermes JS engine |
| Gradients | 4 stacked Views with opacity steps | `expo-linear-gradient` requires native rebuild |
| Icons | Plain View shapes | No native icon library — works in dev build |
| Background animation | Pure `Animated` API, `useNativeDriver: true` | Reanimated not required, zero jank |
| Wallet persistence | AsyncStorage + Zustand | Survives app restarts, no re-auth needed |

---

## Getting Started

### Prerequisites

- macOS / Linux
- Node.js 18+
- Expo CLI + EAS CLI
- Android device with [Solflare](https://solflare.com/) installed
- Devnet SOL (see below)

### Install

```bash
git clone https://github.com/YOUR_USERNAME/chainfeed.git
cd ChainFeed
npm install
```

### Configure

Create a `.env` file in the project root:

```env
HELIUS_RPC_URL=https://devnet.helius-rpc.com/?api-key=YOUR_KEY
```

Get a free Helius API key at [helius.dev](https://helius.dev).

### Run

```bash
npx expo start --tunnel --clear
```

> **Note:** This project uses a custom dev build (not Expo Go) due to Solana Mobile Wallet Adapter native modules. Build the dev client with:

```bash
eas build --profile development --platform android
```

### Get Devnet SOL

```bash
solana airdrop 2 YOUR_WALLET_ADDRESS --url devnet
```

Or use the [Solana Faucet](https://faucet.solana.com).

---

## Anchor Program (Rust)

```bash
cd program && anchor build
anchor deploy --provider.cluster devnet
anchor test
```

---

## Roadmap

- [ ] **Mainnet deploy** — flip `NETWORK = 'mainnet-beta'`, redeploy program
- [ ] **.sol name resolution** — show `user.sol` instead of `8xA1...W6J`
- [ ] **Onchain follows** — new Anchor accounts for follow graph
- [ ] **Image posts** — Arweave storage once Irys/Hermes compatibility lands
- [ ] **Notifications** — tip and mention alerts via Helius webhooks
- [ ] **iOS support** — pending Solana Mobile iOS MWA release

---

## Why ChainFeed Deserves to Win

1. **Real product, real transactions.** Every feature works end-to-end on devnet. Posts are signed by a real wallet, live onchain, and survive app restarts. Tips transfer real SOL. Spam reports slash real stakes.

2. **Built for the Seeker, not the web.** MWA v2 means hardware-level signing with zero friction. No QR codes. No browser extensions. This is what mobile-native crypto UX looks like.

3. **The anti-spam mechanic is elegant.** Staking 0.001 SOL to post aligns incentives perfectly — low enough to be free for good actors, expensive enough to make bot spam economically irrational.

4. **Design that stands out.** Warm terracotta on soft parchment in an ecosystem of dark-mode neon. Judges have seen a hundred wallets and dashboards. They haven't seen this.

5. **Solo, no shortcuts.** One developer, six days, real Rust program, real MWA integration, real onchain data. No mock APIs. No hardcoded feeds.

---

## Built With

- [Solana](https://solana.com) — Blockchain
- [Solana Mobile Wallet Adapter](https://docs.solanamobile.com) — Wallet connection
- [Anchor](https://anchor-lang.com) — Solana program framework
- [React Native](https://reactnative.dev) + [Expo](https://expo.dev) SDK 51 — Mobile app
- [Helius](https://helius.dev) — RPC infrastructure
- [Zustand](https://github.com/pmndrs/zustand) — State management
- [NativeWind](https://nativewind.dev) — Styling

---

## License

MIT

---

## Author

Built solo for the [MONOLITH Solana Mobile Hackathon](https://solanamobile.radiant.nexus) — March 2026.

---

*ChainFeed — Post onchain. Earn onchain. Be onchain.*
