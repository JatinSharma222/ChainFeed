// app/post/create.tsx
// Create Post — stakes 0.001 SOL and writes content onchain.
// Title is optional. If provided, stored as "Title\n\nBody" in a single content field.
// No Anchor changes needed — the title is a UI-only convention.

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { usePost } from '../../hooks/usePost';
import { useAppStore } from '../../store/useAppStore';
import { getConnection } from '../../lib/anchor';
import { colors, fonts, radii, spacing, shadows } from '../../constants/tokens';

const MAX_TITLE_LENGTH = 80;   // title chars
const MAX_BODY_LENGTH  = 196;  // leaves room for \n\n + title within 280 total

// Minimum balance: 0.001 SOL stake + ~0.00089 SOL PDA rent + fee → round up to 0.002
const MIN_BALANCE_LAMPORTS = 2_000_000;
const MIN_BALANCE_SOL      = MIN_BALANCE_LAMPORTS / LAMPORTS_PER_SOL;

export default function CreatePostScreen() {
  const router         = useRouter();
  const walletAddress  = useAppStore((s) => s.walletAddress);
  const { createPost, loading, error: postError, clearError } = usePost();

  const [title, setTitle]                     = useState('');
  const [body, setBody]                       = useState('');
  const [balanceError, setBalanceError]       = useState<string | null>(null);
  const [checkingBalance, setCheckingBalance] = useState(false);

  // Modal states
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Total chars used — title + separator (if title exists) + body
  const totalChars = title.trim()
    ? title.length + 2 + body.length   // +2 for \n\n
    : body.length;
  const charsLeft = 280 - totalChars;
  const canPost   = body.trim().length > 0 && totalChars <= 280 && !!walletAddress;

  // Clear errors when user edits
  const handleTitleChange = useCallback((text: string) => {
    setTitle(text);
    if (balanceError) setBalanceError(null);
    if (postError) clearError?.();
  }, [balanceError, postError, clearError]);

  const handleBodyChange = useCallback((text: string) => {
    setBody(text);
    if (balanceError) setBalanceError(null);
    if (postError) clearError?.();
  }, [balanceError, postError, clearError]);

  // ── Balance check ─────────────────────────────────────────────────────────
  const checkBalance = useCallback(async (): Promise<boolean> => {
    if (!walletAddress) return false;
    setCheckingBalance(true);
    setBalanceError(null);
    try {
      const conn     = getConnection();
      const pubkey   = new PublicKey(walletAddress);
      const lamports = await conn.getBalance(pubkey, 'confirmed');
      if (lamports < MIN_BALANCE_LAMPORTS) {
        const hasSol = (lamports / LAMPORTS_PER_SOL).toFixed(4);
        setBalanceError(
          `Need at least ${MIN_BALANCE_SOL} SOL to post. Your balance: ${hasSol} SOL.`
        );
        return false;
      }
      return true;
    } catch {
      // RPC error — don't block the user, the tx will surface the real error
      return true;
    } finally {
      setCheckingBalance(false);
    }
  }, [walletAddress]);

  // ── Tap "Post" in header → balance check → show confirm modal ─────────────
  const handlePostPress = async () => {
    if (!canPost) return;
    const hasEnough = await checkBalance();
    if (!hasEnough) return;
    setShowConfirmModal(true);
  };

  // ── Confirmed inside modal → actually post onchain ────────────────────────
  const handleConfirmedPost = async () => {
    setShowConfirmModal(false);

    const content = title.trim()
      ? `${title.trim()}\n\n${body.trim()}`
      : body.trim();

    const sig = await createPost(content);
    if (sig) {
      setShowSuccessModal(true);
    }
  };

  // ── Success modal dismissed → go back to feed ─────────────────────────────
  const handleSuccessDismiss = () => {
    setShowSuccessModal(false);
    router.back();
  };

  const displayError = balanceError ?? postError ?? null;
  const isLoading    = loading || checkingBalance;

  // Shortened wallet address for preview
  const shortAddress = walletAddress
    ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`
    : '';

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
            onPress={handlePostPress}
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

          {/* ── Error banner ── */}
          {displayError && (
            <View style={[
              styles.errorBanner,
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

          {/* ── Title input (optional) ── */}
          <View style={styles.titleContainer}>
            <TextInput
              style={styles.titleInput}
              placeholder="Title (optional)"
              placeholderTextColor={colors.textTertiary}
              value={title}
              onChangeText={handleTitleChange}
              maxLength={MAX_TITLE_LENGTH}
              editable={!isLoading}
              returnKeyType="next"
              blurOnSubmit={false}
            />
            {/* Divider between title and body */}
            <View style={styles.titleDivider} />
          </View>

          {/* ── Body input ── */}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="What's happening onchain?"
              placeholderTextColor={colors.textTertiary}
              multiline
              value={body}
              onChangeText={handleBodyChange}
              editable={!isLoading}
              autoFocus={!title}
              textAlignVertical="top"
            />
          </View>

          {/* ── Char counter ── */}
          <View style={styles.counterRow}>
            <Text style={[
              styles.counter,
              charsLeft <= 20 && styles.counterWarning,
              charsLeft < 0  && styles.counterDanger,
            ]}>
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

      {/* ─────────────────────────────────────────────────────────────────────
          CONFIRM MODAL — post preview before signing
      ───────────────────────────────────────────────────────────────────── */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowConfirmModal(false)}
      >
        {/* Scrim */}
        <View style={styles.modalScrim}>
          <View style={styles.confirmCard}>

            {/* Header row */}
            <View style={styles.confirmHeader}>
              <Text style={styles.confirmHeaderTitle}>Review your post</Text>
              <Text style={styles.confirmHeaderSub}>
                Staking{' '}
                <Text style={styles.confirmHeaderSolAmount}>◈ 0.001 SOL</Text>
                {' '}to publish
              </Text>
            </View>

            {/* Divider */}
            <View style={styles.confirmDivider} />

            {/* Post preview bubble */}
            <View style={styles.previewBubble}>
              {/* Author row */}
              <View style={styles.previewAuthorRow}>
                <View style={styles.previewAvatar}>
                  <Text style={styles.previewAvatarText}>
                    {walletAddress ? walletAddress.slice(0, 2).toUpperCase() : '??'}
                  </Text>
                </View>
                <Text style={styles.previewAddress}>{shortAddress}</Text>
              </View>

              {/* Title (if present) */}
              {title.trim().length > 0 && (
                <Text style={styles.previewTitle}>{title.trim()}</Text>
              )}

              {/* Body */}
              <Text style={styles.previewBody}>{body.trim()}</Text>

              {/* Stake pill at bottom of preview */}
              <View style={styles.previewStakePill}>
                <Text style={styles.previewStakeText}>◈ staked</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.confirmDivider} />

            {/* Warning note */}
            <View style={styles.confirmWarningRow}>
              <Text style={styles.confirmWarningIcon}>⚡</Text>
              <Text style={styles.confirmWarningText}>
                This action is permanent. Posts are stored onchain and cannot be deleted.
              </Text>
            </View>

            {/* Action buttons */}
            <View style={styles.confirmButtonRow}>
              <TouchableOpacity
                style={styles.confirmCancelButton}
                onPress={() => setShowConfirmModal(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmPostButton}
                onPress={handleConfirmedPost}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmPostText}>Post Onchain</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

      {/* ─────────────────────────────────────────────────────────────────────
          SUCCESS MODAL — replaces the cold Android Alert
      ───────────────────────────────────────────────────────────────────── */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={handleSuccessDismiss}
      >
        <View style={styles.modalScrim}>
          <View style={styles.successCard}>

            {/* Green check circle */}
            <View style={styles.successIconWrap}>
              <Text style={styles.successIconText}>✓</Text>
            </View>

            <Text style={styles.successTitle}>Posted Onchain</Text>
            <Text style={styles.successSubtitle}>
              Your post is live. It may take a few seconds to appear in the feed.
            </Text>

            {/* Sol amount row */}
            <View style={styles.successSolRow}>
              <Text style={styles.successSolLabel}>Staked</Text>
              <Text style={styles.successSolAmount}>◈ 0.001 SOL</Text>
            </View>

            <TouchableOpacity
              style={styles.successButton}
              onPress={handleSuccessDismiss}
              activeOpacity={0.8}
            >
              <Text style={styles.successButtonText}>Back to Feed</Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // ── Header ──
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
  postButtonDisabled: { opacity: 0.4 },
  postButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textOnBrand,
  },
  postButtonTextDisabled: { color: colors.textOnBrand },

  // ── Body ──
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },

  // ── Stake banner ──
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
  stakeIcon: { fontSize: 14, color: colors.warning, marginTop: 1 },
  stakeTextBlock: { flex: 1 },
  stakeLine1: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textPrimary },
  stakeLine2: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  // ── Error banners ──
  errorBanner: {
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorBannerWarning: {
    backgroundColor: '#FFF7ED',
    borderLeftWidth: 2,
    borderLeftColor: colors.warning,
  },
  errorBannerDanger: { backgroundColor: colors.dangerBg },
  errorText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  errorTextWarning: { color: colors.warning },
  errorTextDanger:  { color: colors.danger },

  walletWarning: {
    backgroundColor: colors.bgSunken,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  walletWarningText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },

  // ── Title input ──
  titleContainer: {
    marginBottom: 4,
  },
  titleInput: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
    paddingTop: 0,
  },
  titleDivider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.07)',
    marginBottom: spacing.sm,
  },

  // ── Body input ──
  inputContainer: { minHeight: 140 },
  input: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 16 * 1.6,
    color: colors.textPrimary,
    minHeight: 140,
    paddingTop: 0,
  },

  // ── Char counter ──
  counterRow: { alignItems: 'flex-end', paddingBottom: spacing.md },
  counter: { fontFamily: fonts.mono, fontSize: 13, color: colors.textTertiary },
  counterWarning: { color: colors.warning },
  counterDanger:  { color: colors.danger },

  // ── Cost breakdown ──
  costBreakdown: {
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(42, 31, 23, 0.06)',
  },
  costRow: { flexDirection: 'row', justifyContent: 'space-between' },
  costLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textTertiary },
  costValue: { fontFamily: fonts.mono, fontSize: 12, color: colors.textSecondary },

  // ── Loading overlay ──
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
  loadingTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.textPrimary },
  loadingSubtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },

  // ─────────────────────────────────────────────────────────────────────────
  // SHARED MODAL STYLES
  // ─────────────────────────────────────────────────────────────────────────
  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // CONFIRM MODAL
  // ─────────────────────────────────────────────────────────────────────────
  confirmCard: {
    width: '100%',
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    overflow: 'hidden',
    ...shadows.floating,
  },

  // Header section
  confirmHeader: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  confirmHeaderTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  confirmHeaderSub: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },
  confirmHeaderSolAmount: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.brand,
  },

  confirmDivider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.07)',
    marginHorizontal: spacing.xl,
  },

  // Post preview bubble
  previewBubble: {
    margin: spacing.lg,
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.07)',
  },
  previewAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  previewAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.brandRing,
  },
  previewAvatarText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.brand,
  },
  previewAddress: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  previewTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 6,
    lineHeight: 15 * 1.35,
  },
  previewBody: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 14 * 1.65,
  },
  previewStakePill: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    backgroundColor: colors.bgSunken,
    borderRadius: radii.pill,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  previewStakeText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textTertiary,
  },

  // Warning note
  confirmWarningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  confirmWarningIcon: {
    fontSize: 12,
    color: colors.warning,
    marginTop: 1,
  },
  confirmWarningText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    lineHeight: 12 * 1.5,
  },

  // Buttons
  confirmButtonRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(42, 31, 23, 0.07)',
  },
  confirmCancelButton: {
    flex: 1,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(42, 31, 23, 0.07)',
  },
  confirmCancelText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  confirmPostButton: {
    flex: 1.4,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    backgroundColor: colors.brand,
  },
  confirmPostText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textOnBrand,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // SUCCESS MODAL
  // ─────────────────────────────────────────────────────────────────────────
  successCard: {
    width: '100%',
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    padding: spacing.xl2,
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.floating,
  },

  // Check icon circle
  successIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EAF4EE',   // muted success green tint — warm
    borderWidth: 1.5,
    borderColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successIconText: {
    fontSize: 26,
    color: colors.success,
    fontFamily: fonts.bodySemiBold,
  },

  successTitle: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  successSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 14 * 1.6,
  },

  // SOL amount row
  successSolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: colors.bgSunken,
    borderRadius: radii.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: 4,
  },
  successSolLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },
  successSolAmount: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.brand,
  },

  // Back to feed button
  successButton: {
    width: '100%',
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    marginTop: 4,
    ...shadows.card,
  },
  successButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textOnBrand,
  },
});