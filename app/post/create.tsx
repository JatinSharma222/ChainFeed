// app/post/create.tsx
// Create Post screen — slides up as a modal from the feed.
// Spec: DESIGN.md §07.8 (Stake Notice Banner) + §10 (Create Post screen).
// Pure UI for now — real Arweave upload + Anchor tx wired in Week 2.

import { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts, radii, spacing } from '@/constants/tokens';
import { MAX_POST_LENGTH, STAKE_AMOUNT_LAMPORTS } from '@/constants';

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Converts lamports to a readable SOL string: "0.001 SOL"
function lamportsToSol(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(3);
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function CreatePostScreen() {
  const router = useRouter();
  const inputRef = useRef<TextInput>(null);
  const [text, setText] = useState('');

  const charsRemaining = MAX_POST_LENGTH - text.length;
  const isOverLimit = charsRemaining < 0;
  const isNearLimit = charsRemaining <= 20 && !isOverLimit;
  const isEmpty = text.trim().length === 0;
  const canPost = !isEmpty && !isOverLimit;

  // Wallet connection — false for now, wired in Week 2
  const isConnected = false;

  const handlePost = () => {
    if (!canPost) return;
    console.log('Post tapped — Week 2: upload to Arweave + stake via Anchor');
    // TODO Week 2:
    // 1. Upload text to Arweave via Irys → get arweaveTxId
    // 2. Call stake_and_post Anchor instruction with arweaveTxId
    // 3. On success → router.back() + show success toast on feed
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bgBase} />

      {/* KeyboardAvoidingView pushes the post button up when keyboard opens */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >

        {/* ── Modal header ──────────────────────────────────────────────── */}
        <View style={styles.header}>
          {/* Cancel — left */}
          <Pressable
            style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.6 }]}
            onPress={() => router.back()}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>

          <Text style={styles.headerTitle}>New Post</Text>

          {/* Char counter — right, color shifts near/over limit */}
          <View style={styles.counterWrap}>
            <Text style={[
              styles.counter,
              isNearLimit && styles.counterWarning,
              isOverLimit && styles.counterDanger,
            ]}>
              {charsRemaining}
            </Text>
          </View>
        </View>

        {/* ── Stake notice banner — DESIGN.md §07.8 ────────────────────── */}
        <View style={styles.stakeBanner}>
          <Text style={styles.stakeIcon}>⚡</Text>
          <View style={styles.stakeTextWrap}>
            <Text style={styles.stakeLine1}>
              Posting stakes{' '}
              <Text style={styles.stakeAmount}>
                {lamportsToSol(STAKE_AMOUNT_LAMPORTS)} SOL
              </Text>
            </Text>
            <Text style={styles.stakeLine2}>
              3 spam reports = stake slashed
            </Text>
          </View>
        </View>

        {/* ── Text input ────────────────────────────────────────────────── */}
        <Pressable
          style={styles.inputArea}
          onPress={() => inputRef.current?.focus()}
        >
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="What's happening onchain?"
            placeholderTextColor={colors.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            autoFocus
            maxLength={MAX_POST_LENGTH + 10} // slight overrun so counter shows red
            textAlignVertical="top"
            selectionColor={colors.brand}
          />
        </Pressable>

        {/* ── Bottom bar ────────────────────────────────────────────────── */}
        <View style={styles.bottomBar}>
          {!isConnected ? (
            // Wallet not connected — nudge instead of button
            <View style={styles.connectNudge}>
              <Text style={styles.connectNudgeText}>
                Connect your wallet to post onchain
              </Text>
            </View>
          ) : (
            // Wallet connected — show post button
            <Pressable
              style={({ pressed }) => [
                styles.postBtn,
                !canPost && styles.postBtnDisabled,
                pressed && canPost && styles.postBtnPressed,
              ]}
              onPress={handlePost}
              disabled={!canPost}
            >
              <Text style={styles.postBtnText}>Post Onchain</Text>
            </Pressable>
          )}
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  flex: {
    flex: 1,
  },

  // ── Header
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderFaint,
  },
  cancelBtn: {
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
    minWidth: 60,
  },
  cancelText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  headerTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.16,
  },
  counterWrap: {
    minWidth: 60,
    alignItems: 'flex-end',
  },
  counter: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textTertiary,      // plenty of chars left
  },
  counterWarning: {
    color: colors.warning,           // amber — under 20 remaining
  },
  counterDanger: {
    color: colors.danger,            // red — over the limit
  },

  // ── Stake notice banner — DESIGN.md §07.8
  stakeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.bgSunken,
    borderLeftWidth: 2,
    borderLeftColor: colors.warning,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  stakeIcon: {
    fontSize: 14,
    marginTop: 1,
  },
  stakeTextWrap: {
    flex: 1,
  },
  stakeLine1: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 13 * 1.5,
  },
  stakeAmount: {
    fontFamily: fonts.monoMedium,    // DM Mono for all SOL amounts
    fontSize: 13,
    color: colors.textPrimary,
  },
  stakeLine2: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 12 * 1.5,
  },

  // ── Text input
  inputArea: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  input: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 17,                    // slightly larger than feed — DESIGN.md §10
    lineHeight: 17 * 1.65,
    color: colors.textPrimary,
  },

  // ── Bottom bar
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderFaint,
  },
  connectNudge: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  connectNudgeText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: 'center',
  },

  // Post button — pill, brand, disabled = 0.4 opacity (DESIGN.md §10)
  postBtn: {
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postBtnDisabled: {
    opacity: 0.4,
  },
  postBtnPressed: {
    backgroundColor: colors.brandHover,
  },
  postBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textOnBrand,
  },
});