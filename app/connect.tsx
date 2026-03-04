// app/connect.tsx
// Connect Wallet screen — shown after user taps "Get Started" on landing.
//
// Wallet behaviour:
//   Solflare  → calls MWA connect() directly (recommended, usually installed on Seeker)
//   Phantom   → calls MWA connect(). If Phantom isn't installed, shows Play Store link.
//   Other     → expands an inline list of other popular wallets with install links
//               + a "Connect installed wallet" button that triggers MWA for anything else.

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  StatusBar,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { NodeBackground } from '@/components/NodeBackground';
import { useWallet } from '@/hooks/useWallet';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

// Dark theme values — inlined (not in tokens.ts)
const DARK = {
  bgBase:        '#1C1712',
  textPrimary:   '#F0E8DF',
  textSecondary: '#9E8A7A',
};

// ─── Play Store URLs for each wallet ─────────────────────────────────────────

const PLAY_STORE = {
  phantom:   'https://play.google.com/store/apps/details?id=app.phantom',
  glow:      'https://play.google.com/store/apps/details?id=io.glow.app',
  backpack:  'https://play.google.com/store/apps/details?id=app.backpack',
  magiceden: 'https://play.google.com/store/apps/details?id=io.magiceden.wallet',
};

// ─── "Other wallets" expanded list ───────────────────────────────────────────
// Shown when user taps the "Other wallet" row.
// Each entry has a Play Store install link.

const OTHER_WALLETS = [
  { id: 'glow',      name: 'Glow',         sub: 'Solana-native wallet',       initial: 'GL', logoBg: '#2D6BE4' },
  { id: 'backpack',  name: 'Backpack',      sub: 'xNFT wallet by Coral',       initial: 'BP', logoBg: '#E33E3E' },
  { id: 'magiceden', name: 'Magic Eden',    sub: 'Marketplace wallet',         initial: 'ME', logoBg: '#E542A3' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function ConnectScreen() {
  const router = useRouter();
  const { connect } = useWallet();

  // Which wallet row is currently loading (MWA is open)
  const [connecting, setConnecting] = useState<string | null>(null);

  // Whether the "Other wallet" section is expanded
  const [otherExpanded, setOtherExpanded] = useState(false);

  // Ring pulse animation — three concentric rings
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;

  // Content entrance
  const contentAnim = useRef(new Animated.Value(0)).current;

  // "Other" section expand animation
  const expandAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(contentAnim, {
      toValue: 1,
      duration: 350,
      delay: 80,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    function pulseRing(anim: Animated.Value, delay: number) {
      setTimeout(() => {
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 2200,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.delay(200),
            Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ).start();
      }, delay);
    }

    pulseRing(ring1, 0);
    pulseRing(ring2, 700);
    pulseRing(ring3, 1400);
  }, []);

  // Animate "Other" expand / collapse
  useEffect(() => {
    Animated.timing(expandAnim, {
      toValue: otherExpanded ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [otherExpanded]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  // Open a Play Store link for a wallet that isn't installed
  const handleInstall = (walletId: keyof typeof PLAY_STORE) => {
    Linking.openURL(PLAY_STORE[walletId]);
  };

  // Generic MWA connect — used for Solflare and "other" flow
  const handleConnect = async (walletId: string) => {
    if (connecting) return;
    setConnecting(walletId);
    await connect();
    setConnecting(null);
    router.replace('/');
  };

  // Phantom-specific: check if Phantom is actually installed first.
  // If not installed → open Play Store silently (no confusing Solflare opening).
  // If installed → call connect() normally; Android will show both wallets.
  const handlePhantom = async () => {
    if (connecting) return;
    const installed = await Linking.canOpenURL('phantom://');
    if (!installed) {
      // Phantom not on device — send straight to Play Store
      handleInstall('phantom');
      return;
    }
    // Phantom is installed — MWA will now find it
    setConnecting('phantom');
    await connect();
    setConnecting(null);
    router.replace('/');
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={DARK.bgBase} />

      <NodeBackground mode="dark" />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>

        {/* Back button */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Animated.View
          style={[
            styles.content,
            {
              opacity: contentAnim,
              transform: [{
                translateY: contentAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              }],
            },
          ]}
        >

          {/* ── Pulsing ring + wallet icon ── */}
          <View style={styles.ringContainer}>
            {[ring3, ring2, ring1].map((ring, i) => (
              <Animated.View
                key={i}
                style={[
                  styles.ring,
                  {
                    opacity: ring.interpolate({
                      inputRange: [0, 0.3, 1],
                      outputRange: [0, 0.25, 0],
                    }),
                    transform: [{
                      scale: ring.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 2.2 + i * 0.4],
                      }),
                    }],
                  },
                ]}
              />
            ))}
            <View style={styles.walletIconWrap}>
              <Image
                source={require('../assets/images/logo-without-text.png')}
                style={styles.walletLogoImage}
                resizeMode="cover"
              />
              <View style={styles.walletLogoHighlight} pointerEvents="none" />
            </View>
          </View>

          {/* ── Title ── */}
          <Text style={styles.title}>Connect your{'\n'}Solana wallet</Text>
          <Text style={styles.subtitle}>
            Your wallet is your identity.{'\n'}No account needed — just connect and start.
          </Text>

          {/* ── Wallet list ── */}
          <View style={styles.walletList}>

            {/* Solflare — recommended, direct MWA */}
            <WalletRow
              name="Solflare"
              sub="Recommended for Seeker device"
              initial="SF"
              logoBg="#1A56DB"
              primary
              loading={connecting === 'solflare'}
              disabled={!!connecting}
              onPress={() => handleConnect('solflare')}
            />

            {/* Phantom — checks if installed; if not, opens Play Store silently */}
            <WalletRow
              name="Phantom"
              sub="Popular Solana wallet"
              initial="PH"
              logoBg="#6C52E1"
              loading={connecting === 'phantom'}
              disabled={!!connecting}
              onPress={handlePhantom}
            />

            {/* Other wallet — expandable section */}
            <View>
              <WalletRow
                name={otherExpanded ? 'Other wallets ↑' : 'Other wallets'}
                sub="Glow, Backpack, Magic Eden & more"
                initial="◈"
                logoBg="transparent"
                isOther
                loading={connecting === 'other'}
                disabled={!!connecting}
                onPress={() => setOtherExpanded(!otherExpanded)}
              />

              {/* Expanded wallet list */}
              {otherExpanded && (
                <Animated.View
                  style={[
                    styles.otherExpanded,
                    {
                      opacity: expandAnim,
                      transform: [{
                        translateY: expandAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-8, 0],
                        }),
                      }],
                    },
                  ]}
                >
                  {/* Individual other wallets — each goes to Play Store */}
                  {OTHER_WALLETS.map((w) => (
                    <TouchableOpacity
                      key={w.id}
                      style={styles.otherRow}
                      onPress={() => handleInstall(w.id as keyof typeof PLAY_STORE)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.otherLogo, { backgroundColor: w.logoBg }]}>
                        <Text style={styles.otherLogoText}>{w.initial}</Text>
                      </View>
                      <View style={styles.otherLabel}>
                        <Text style={styles.otherName}>{w.name}</Text>
                        <Text style={styles.otherSub}>{w.sub}</Text>
                      </View>
                      <Text style={styles.otherInstall}>Install →</Text>
                    </TouchableOpacity>
                  ))}

                  {/* Divider */}
                  <View style={styles.otherDivider} />

                  {/* Connect any MWA wallet already installed */}
                  <TouchableOpacity
                    style={styles.otherConnectAny}
                    onPress={() => handleConnect('other')}
                    disabled={!!connecting}
                    activeOpacity={0.8}
                  >
                    {connecting === 'other' ? (
                      <ActivityIndicator size="small" color={colors.brand} />
                    ) : (
                      <Text style={styles.otherConnectAnyText}>
                        Connect installed wallet
                      </Text>
                    )}
                  </TouchableOpacity>
                </Animated.View>
              )}
            </View>

          </View>

          {/* ── Fine print ── */}
          <Text style={styles.note}>
            By connecting, your wallet address becomes your{'\n'}
            public identity on ChainFeed. Your keys, your posts.
          </Text>

        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

// ─── Wallet Row ───────────────────────────────────────────────────────────────

interface WalletRowProps {
  name: string;
  sub: string;
  initial: string;
  logoBg: string;
  primary?: boolean;
  isOther?: boolean;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}

function WalletRow({
  name, sub, initial, logoBg, primary, isOther, loading, disabled, onPress,
}: WalletRowProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(scale, { toValue: 0.97, duration: 80, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.timing(scale, {
      toValue: 1, duration: 120, easing: Easing.out(Easing.back(2)), useNativeDriver: true,
    }).start();
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      activeOpacity={1}
    >
      <Animated.View
        style={[
          optStyles.row,
          primary && optStyles.rowPrimary,
          isOther && optStyles.rowOther,
          { transform: [{ scale }] },
        ]}
      >
        {/* Logo */}
        <View
          style={[
            optStyles.logo,
            { backgroundColor: isOther ? 'rgba(240,232,223,0.06)' : logoBg },
            isOther && optStyles.logoOther,
          ]}
        >
          <Text style={[optStyles.logoText, isOther && optStyles.logoTextOther]}>
            {initial}
          </Text>
        </View>

        {/* Label */}
        <View style={optStyles.labelWrap}>
          <Text style={[optStyles.name, isOther && optStyles.nameOther]}>{name}</Text>
          <Text style={optStyles.sub}>{sub}</Text>
        </View>

        {/* Right: spinner or arrow */}
        {loading ? (
          <ActivityIndicator size="small" color={colors.brand} />
        ) : (
          <Text style={[optStyles.arrow, isOther && { opacity: 0.35 }]}>→</Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Option styles ────────────────────────────────────────────────────────────

const optStyles = StyleSheet.create({
  row: {
    height: 60,
    borderRadius: 16,
    backgroundColor: 'rgba(240, 232, 223, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(240, 232, 223, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: 14,
  },
  rowPrimary: {
    backgroundColor: 'rgba(200, 119, 90, 0.10)',
    borderColor: 'rgba(200, 119, 90, 0.28)',
  },
  rowOther: {
    borderStyle: 'dashed',
    borderColor: 'rgba(240, 232, 223, 0.12)',
  },

  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  logoOther: {
    borderWidth: 1,
    borderColor: 'rgba(240, 232, 223, 0.1)',
  },
  logoText: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 0.5,
  },
  logoTextOther: {
    fontSize: 16,
    color: 'rgba(240,232,223,0.4)',
    fontFamily: fonts.body,
  },

  labelWrap: { flex: 1 },
  name: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: DARK.textPrimary,
    marginBottom: 2,
  },
  nameOther: { color: DARK.textSecondary },
  sub: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: DARK.textSecondary,
  },
  arrow: {
    fontSize: 16,
    color: DARK.textSecondary,
  },
});

// ─── Main styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DARK.bgBase,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },

  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(240, 232, 223, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(240, 232, 223, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  backArrow: {
    fontSize: 18,
    color: DARK.textPrimary,
    lineHeight: 20,
  },

  content: {
    flex: 1,
    alignItems: 'center',
  },

  // ── Pulsing ring ──
  ringContainer: {
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl2,
  },
  ring: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1,
    borderColor: colors.brand,
  },
  walletIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(200, 119, 90, 0.40)',
    shadowColor: colors.brand,
    shadowOffset: { width: -3, height: 8 },
    shadowOpacity: 0.55,
    shadowRadius: 18,
    elevation: 16,
  },
  walletLogoImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  walletLogoHighlight: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
  },

  // ── Title ──
  title: {
    fontFamily: fonts.display,
    fontSize: 34,
    color: DARK.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 40,
    marginBottom: spacing.md,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: DARK.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl2,
  },

  // ── Wallet list ──
  walletList: {
    width: '100%',
    gap: 10,
    marginBottom: spacing.xl,
  },

  // ── Other expanded section ──
  otherExpanded: {
    marginTop: 6,
    backgroundColor: 'rgba(240, 232, 223, 0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(240, 232, 223, 0.07)',
    overflow: 'hidden',
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    gap: 12,
  },
  otherLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  otherLogoText: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 0.3,
  },
  otherLabel: { flex: 1 },
  otherName: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: DARK.textPrimary,
    marginBottom: 1,
  },
  otherSub: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: DARK.textSecondary,
  },
  otherInstall: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.brand,
  },

  otherDivider: {
    height: 1,
    backgroundColor: 'rgba(240, 232, 223, 0.06)',
    marginHorizontal: spacing.lg,
  },

  // "Connect installed wallet" button at bottom of expanded section
  otherConnectAny: {
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  otherConnectAnyText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.brand,
  },

  // ── Note ──
  note: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: DARK.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    opacity: 0.6,
    paddingHorizontal: spacing.lg,
  },
});