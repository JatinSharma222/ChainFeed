// app/post/create.tsx
// Create Post screen — stakes 0.001 SOL and writes content onchain.
// Slides up as a modal from the feed FAB.

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { usePost } from '../../hooks/usePost';
import { useAppStore } from '../../store/useAppStore';
import { colors, fonts, radii, spacing, shadows } from '../../constants/tokens';

const MAX_LENGTH = 280;

export default function CreatePostScreen() {
  const router = useRouter();
  const [content, setContent] = useState('');
  const walletAddress = useAppStore((s) => s.walletAddress);

  const { createPost, loading, error } = usePost();

  const charsLeft = MAX_LENGTH - content.length;
  const canPost = content.trim().length > 0 && content.length <= MAX_LENGTH && !!walletAddress;

  const handlePost = async () => {
    if (!canPost) return;

    const sig = await createPost(content);

    if (sig) {
      // Success — go back to feed
      Alert.alert(
        '✓ Posted Onchain',
        'Your post is live. It may take a few seconds to appear in the feed.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    }
    // Error is shown via the error state from usePost
  };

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
          disabled={loading}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>New Post</Text>

        {/* Post button */}
        <TouchableOpacity
          style={[styles.postButton, !canPost && styles.postButtonDisabled]}
          onPress={handlePost}
          disabled={!canPost || loading}
          activeOpacity={0.8}
        >
          {loading ? (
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

        {/* ── Error (from usePost) ── */}
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠ {error}</Text>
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
            onChangeText={setContent}
            editable={!loading}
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

        {/* ── What you're paying breakdown ── */}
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
      {loading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator color={colors.brand} size="large" />
            <Text style={styles.loadingTitle}>Posting Onchain</Text>
            <Text style={styles.loadingSubtitle}>Confirm in your wallet…</Text>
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

  // ── Error ─────────────────────────────────────────────────────────────────
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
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