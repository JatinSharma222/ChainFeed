// lib/reputation.ts
// Calculates the onchain reputation score for a wallet.
// Formula from CHAINFEED_CONTEXT.md:
//   score = (postsCount × 10) + (tipsReceived in SOL) - (spamReports × 15)
// Score is always >= 0.

export function calculateReputation(
  postsCount: number,
  tipsReceived: number,  // in lamports
  spamReports: number,
): number {
  const postScore = postsCount * 10;
  const tipScore = Math.floor(tipsReceived / 1_000_000_000); // convert lamports → SOL
  const spamPenalty = spamReports * 15;
  return Math.max(0, postScore + tipScore - spamPenalty);
}