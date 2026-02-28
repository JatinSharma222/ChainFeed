// app/post/create.tsx
// Create Post screen — stakes 0.001 SOL and writes content onchain.
// Slides up as a modal from the feed FAB.
//
// Edge cases handled:
//  - Insufficient SOL balance — checked BEFORE opening MWA, clear error shown
//  - Error from previous attempt — cleared when user starts editing again
//  - Whitespace-only content — Post button stays disabled
//  - Balance check failure (RPC error) — gracefully falls through with a warning

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { usePost } from '../../hooks/usePost';
import { useAppStore } from '../../store/useAppStore';
import { getConnection } from '../../lib/anchor';
import { colors, fonts, radii, spacing, shadows } from '../../constants/tokens';

const MAX_LENGTH = 280;

// Minimum balance required to post:
//   0.001 SOL stake + ~0.00089 SOL PDA rent + ~0.000005 SOL tx fee
//   We round up to 0.002 SOL to give a comfortable margin.
const MIN_BALANCE_LAMPORTS = 2_000_000; // 0.002 SOL
const MIN_BALANCE_SOL = MIN_BALANCE_LAMPORTS / LAMPORTS_PER_SOL;

export default function CreatePostScreen() {
  const router = useRouter();
  const [content, setContent] = useState('');
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [checkingBalance, setCheckingBalance] = useState(false);
  const walletAddress = useAppStore((s) => s.walletAddress);

  const { createPost, loading, error: postError, clearError } = usePost();

  const charsLeft = MAX_LENGTH - content.length;
  const canPost = content.trim().length > 0 && content.length <= MAX_LENGTH && !!walletAddress;

  // Clear errors as soon as the user starts editing — avoids stale error from
  // a previous failed attempt confusing them when they try again.
  const handleContentChange = useCallback((text: string) => {
    setContent(text);
    if (balanceError) setBalanceError(null);
    if (postError) clearError?.();
  }, [balanceError, postError, clearError]);

  // ── Balance check ─────────────────────────────────────────────────────────
  // Runs before opening MWA. If the user doesn't have enough SOL, we surface
  // a clear message immediately instead of letting the tx fail inside the wallet.
  const checkBalance = useCallback(async (): Promise<boolean> => {
    if (!walletAddress) return false;

    setCheckingBalance(true);
    setBalanceError(null);

    try {
      const conn = getConnection();
      const pubkey = new PublicKey(walletAddress);
      const lamports = await conn.getBalance(pubkey, 'confirmed');

      if (lamports < MIN_BALANCE_LAMPORTS) {
        const hasSol = (lamports / LAMPORTS_PER_SOL).toFixed(4);
        setBalanceError(
          `Insufficient balance. You need at least ${MIN_BALANCE_SOL} SOL to post ` +
          `(stake + rent + fee). Your balance: ${hasSol} SOL.`
        );
        return false;
      }

      return true;

    } catch (err) {
      // If the balance check itself fails (RPC error), log it but don't block
      // the user — the tx will fail with a clear error if balance really is low.
      console.warn('Balance check failed, proceeding anyway:', err);
      return true;

    } finally {
      setCheckingBalance(false);
    }
  }, [walletAddress]);

  // ── Post handler ──────────────────────────────────────────────────────────
  const handlePost = async () => {
    if (!canPost) return;

    // Step 1: check balance before opening the wallet
    const hasEnough = await checkBalance();
    if (!hasEnough) return;

    // Step 2: send the real transaction
    const sig = await createPost(content);

    if (sig) {
      Alert.alert(
        '✓ Posted Onchain',
        'Your post is live. It may take a few seconds to appear in the feed.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    }
    // If sig is null, usePost already set its own error — displayed below
  };

  // Combined error: balance error takes priority, then post tx error
  const displayError = balanceError ?? postError ?? null;
  const isLoading = loading || checkingBalance;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.cancelButton}
            disabled={isLoading}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>New Post</Text>

          <TouchableOpacity
            style={[styles.postButton, !canPost && styles.postButtonDisabled]}
            onPress={handlePost}
            disabled={!canPost || isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={colors.textOnBrand} />
            ) : (
              <Text style={[styles.postButtonText, !canPost && styles.postButtonTextDisabled]}>
                Post
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
          {/* ── Stake notice banner ── */}
          <View style={styles.stakeBanner}>
            <Text style={styles.stakeIcon}>⚡</Text>
            <View style={styles.stakeTextBlock}>
              <Text style={styles.stakeLine1}>Posting stakes 0.001 SOL</Text>
              <Text style={styles.stakeLine2}>3 spam reports = stake slashed</Text>
            </View>
          </View>

          {/* ── Error banner — balance error or tx error ── */}
          {displayError && (
            <View style={[
              styles.errorBanner,
              // Balance errors get a slightly different treatment — they're
              // preventive, not a failure, so use warning colors not danger
              balanceError ? styles.errorBannerWarning : styles.errorBannerDanger,
            ]}>
              <Text style={[
                styles.errorText,
                balanceError ? styles.errorTextWarning : styles.errorTextDanger,
              ]}>
                {balanceError ? '⚡ ' : '⚠ '}{displayError}
              </Text>
            </View>
          )}

          {/* ── No wallet warning ── */}
          {!walletAddress && (
            <View style={styles.walletWarning}>
              <Text style={styles.walletWarningText}>
                Connect your wallet from the feed screen first.
              </Text>
            </View>
          )}

          {/* ── Text input ── */}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="What's happening onchain?"
              placeholderTextColor={colors.textTertiary}
              multiline
              maxLength={MAX_LENGTH}
              value={content}
              onChangeText={handleContentChange}
              editable={!isLoading}
              autoFocus
              textAlignVertical="top"
            />
          </View>

          {/* ── Char counter ── */}
          <View style={styles.counterRow}>
            <Text
              style={[
                styles.counter,
                charsLeft <= 20 && styles.counterWarning,
                charsLeft < 0 && styles.counterDanger,
              ]}
            >
              {charsLeft}
            </Text>
          </View>

          {/* ── Cost breakdown ── */}
          <View style={styles.costBreakdown}>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Stake (returned if not slashed)</Text>
              <Text style={styles.costValue}>◈ 0.001 SOL</Text>
            </View>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Network fee (est.)</Text>
              <Text style={styles.costValue}>~0.000005 SOL</Text>
            </View>
          </View>
        </ScrollView>

        {/* ── Full-screen loading overlay ── */}
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingCard}>
              <ActivityIndicator color={colors.brand} size="large" />
              <Text style={styles.loadingTitle}>
                {checkingBalance ? 'Checking Balance' : 'Posting Onchain'}
              </Text>
              <Text style={styles.loadingSubtitle}>
                {checkingBalance ? 'Verifying your SOL balance…' : 'Confirm in your wallet…'}
              </Text>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 31, 23, 0.06)',
    backgroundColor: colors.bgBase,
  },
  cancelButton: {
    paddingVertical: 4,
    paddingRight: 8,
    minWidth: 60,
  },
  cancelText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  postButton: {
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 18,
    minWidth: 60,
    alignItems: 'center',
  },
  postButtonDisabled: {
    opacity: 0.4,
  },
  postButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },
  postButtonTextDisabled: {
    color: colors.textOnBrand,
  },

  // ── Body ──────────────────────────────────────────────────────────────────
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },

  // ── Stake banner ──────────────────────────────────────────────────────────
  stakeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.bgSunken,
    borderLeftWidth: 2,
    borderLeftColor: colors.warning,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  stakeIcon: {
    fontSize: 14,
    color: colors.warning,
    marginTop: 1,
  },
  stakeTextBlock: {
    flex: 1,
  },
  stakeLine1: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  stakeLine2: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // ── Error banners ─────────────────────────────────────────────────────────
  // Two variants: warning (balance too low — preventive) and danger (tx failed)
  errorBanner: {
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorBannerWarning: {
    backgroundColor: '#FFF7ED', // warm amber tint — matches --warning spirit
    borderLeftWidth: 2,
    borderLeftColor: colors.warning,
  },
  errorBannerDanger: {
    backgroundColor: colors.dangerBg,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 20,
  },
  errorTextWarning: {
    color: colors.warning,
  },
  errorTextDanger: {
    color: colors.danger,
  },

  walletWarning: {
    backgroundColor: colors.bgSunken,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  walletWarningText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },

  // ── Text input ────────────────────────────────────────────────────────────
  inputContainer: {
    minHeight: 160,
  },
  input: {
    fontFamily: fonts.body,
    fontSize: 17,
    lineHeight: 17 * 1.6,
    color: colors.textPrimary,
    minHeight: 160,
    paddingTop: 0,
  },

  // ── Char counter ──────────────────────────────────────────────────────────
  counterRow: {
    alignItems: 'flex-end',
    paddingBottom: spacing.md,
  },
  counter: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textTertiary,
  },
  counterWarning: {
    color: colors.warning,
  },
  counterDanger: {
    color: colors.danger,
  },

  // ── Cost breakdown ────────────────────────────────────────────────────────
  costBreakdown: {
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(42, 31, 23, 0.06)',
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  costLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
  },
  costValue: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },

  // ── Loading overlay ───────────────────────────────────────────────────────
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(42, 31, 23, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    padding: spacing.xl2,
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.floating,
    minWidth: 220,
  },
  loadingTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
  },
  loadingSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },
});