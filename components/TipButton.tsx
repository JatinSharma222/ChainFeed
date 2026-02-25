// components/TipButton.tsx
// Pill button that lets a user tip SOL on a post.
// Shows the tip amount in DM Mono, opens a bottom sheet to confirm.

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { PublicKey } from '@solana/web3.js';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { buildTipPostTx, getConnection } from '../lib/anchor';
import { useAppStore } from '../store/useAppStore';
import { colors, fonts, radii, spacing } from '../constants/tokens';

// ─── Tip amounts available to the user ───────────────────────────────────────
const TIP_OPTIONS = [
  { label: '0.001', lamports: 1_000_000 },
  { label: '0.005', lamports: 5_000_000 },
  { label: '0.01',  lamports: 10_000_000 },
];

const APP_IDENTITY = {
  name: 'ChainFeed',
  uri: 'https://chainfeed.app',
  icon: '/favicon.png',
};

interface TipButtonProps {
  postPDA: string;          // base58 PDA address of the post
  authorAddress: string;    // base58 wallet of the post author
  tipsReceived: number;     // current tip total in lamports (for display)
  onTipSuccess?: () => void; // optional callback to refresh the feed
}

export default function TipButton({
  postPDA,
  authorAddress,
  tipsReceived,
  onTipSuccess,
}: TipButtonProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tippedThisSession, setTippedThisSession] = useState(false);

  const walletAddress = useAppStore((s) => s.walletAddress);

  // Format lamports as a readable SOL string
  const formatSOL = (lamports: number): string => {
    if (lamports === 0) return '0';
    return (lamports / 1_000_000_000).toFixed(4).replace(/\.?0+$/, '');
  };

  const handleTip = async (amountLamports: number) => {
    if (!walletAddress) {
      Alert.alert('Wallet Required', 'Connect your wallet to tip.');
      return;
    }

    if (walletAddress === authorAddress) {
      Alert.alert('Cannot Tip Yourself', "You can't tip your own post.");
      return;
    }

    setLoading(true);

    try {
      const tipperPubkey  = new PublicKey(walletAddress);
      const postPubkey    = new PublicKey(postPDA);
      const authorPubkey  = new PublicKey(authorAddress);

      const tx = await buildTipPostTx(tipperPubkey, postPubkey, authorPubkey, amountLamports);

      await transact(async (wallet) => {
        await wallet.authorize({ identity: APP_IDENTITY });

        const [signedTx] = await wallet.signTransactions({ transactions: [tx] });

        const connection = getConnection();
        const sig = await connection.sendRawTransaction(signedTx.serialize(), {
          skipPreflight: false,
          preflightCommitment: 'confirmed',
        });

        const latestBlockhash = await connection.getLatestBlockhash('confirmed');
        await connection.confirmTransaction({
          signature: sig,
          blockhash: latestBlockhash.blockhash,
          lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
        });

        console.log('Tip confirmed:', sig);
      });

      setTippedThisSession(true);
      setModalVisible(false);
      onTipSuccess?.();

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Tip failed';
      Alert.alert('Tip Failed', msg);
      console.error('TipButton error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* ── Tip Pill Button ── */}
      <TouchableOpacity
        style={[styles.tipButton, tippedThisSession && styles.tipButtonActive]}
        onPress={() => {
          if (!walletAddress) {
            Alert.alert('Wallet Required', 'Connect your wallet to tip.');
            return;
          }
          setModalVisible(true);
        }}
        activeOpacity={0.75}
      >
        <Text style={[styles.tipLabel, tippedThisSession && styles.tipLabelActive]}>
          ♡ Tip
        </Text>
        {tipsReceived > 0 && (
          <Text style={[styles.tipAmount, tippedThisSession && styles.tipAmountActive]}>
            {formatSOL(tipsReceived)} SOL
          </Text>
        )}
      </TouchableOpacity>

      {/* ── Tip Amount Modal ── */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => !loading && setModalVisible(false)}
        >
          {/* Bottom sheet — stop touch propagation so it doesn't close on tap inside */}
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetTitle}>Send a tip</Text>
            <Text style={styles.sheetSubtitle}>SOL goes directly to the author's wallet.</Text>

            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.brand} />
                <Text style={styles.loadingText}>Confirm in wallet…</Text>
              </View>
            ) : (
              <View style={styles.optionsRow}>
                {TIP_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.label}
                    style={styles.optionButton}
                    onPress={() => handleTip(opt.lamports)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.optionIcon}>◈</Text>
                    <Text style={styles.optionAmount}>{opt.label}</Text>
                    <Text style={styles.optionUnit}>SOL</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setModalVisible(false)}
              disabled={loading}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // ── Pill button (inline on PostCard) ──────────────────────────────────────
  tipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brandMuted,
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
    height: 30,
  },
  tipButtonActive: {
    backgroundColor: colors.brand,
  },
  tipLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.brand,
  },
  tipLabelActive: {
    color: colors.textOnBrand,
  },
  tipAmount: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tipAmountActive: {
    color: colors.textOnBrand,
  },

  // ── Modal backdrop ────────────────────────────────────────────────────────
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.45)',
    justifyContent: 'flex-end',
  },

  // ── Bottom sheet ──────────────────────────────────────────────────────────
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    backgroundColor: colors.borderSoft ?? '#E0D8D0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    fontFamily: fonts.displayRegular,
    fontSize: 22,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  sheetSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },

  // ── Tip amount options ────────────────────────────────────────────────────
  optionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  optionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.brandMuted,
  },
  optionIcon: {
    fontSize: 16,
    color: colors.brand,
    marginBottom: 4,
  },
  optionAmount: {
    fontFamily: fonts.monoMedium,
    fontSize: 18,
    color: colors.textPrimary,
  },
  optionUnit: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // ── Loading state ─────────────────────────────────────────────────────────
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    marginBottom: spacing.xl,
  },
  loadingText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
  },

  // ── Cancel button ─────────────────────────────────────────────────────────
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  cancelText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textTertiary,
  },
});