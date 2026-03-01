// app/connect.tsx
// Connect Wallet screen — shown after user taps "Get Started" on landing.
// Three wallet options: Solflare (recommended), Phantom, Other.
// All options call the same useWallet().connect() — MWA handles wallet selection.
// Design: dark warm background, pulsing ring, wallet list.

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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { NodeBackground } from '@/components/NodeBackground';
import { useWallet } from '@/hooks/useWallet';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

// Dark theme values — inlined because colors.dark may not exist in all token setups
const DARK = {
  bgBase:        '#1C1712',
  textPrimary:   '#F0E8DF',
  textSecondary: '#9E8A7A',
};

// ─── Wallet option data ───────────────────────────────────────────────────────

const WALLETS = [
  {
    id:      'solflare',
    name:    'Solflare',
    sub:     'Recommended for Seeker device',
    primary: true,
    // Color used for the logo background
    logoBg:  '#1A56DB',
    initial: 'SF',
  },
  {
    id:      'phantom',
    name:    'Phantom',
    sub:     'Popular Solana wallet',
    primary: false,
    logoBg:  '#6C52E1',
    initial: 'PH',
  },
  {
    id:      'other',
    name:    'Other wallet',
    sub:     'Any MWA-compatible wallet',
    primary: false,
    logoBg:  'transparent',
    initial: '◈',
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function ConnectScreen() {
  const router = useRouter();
  const { connect } = useWallet();
  const [connecting, setConnecting] = useState<string | null>(null); // wallet id being connected

  // Ring pulse animation — three concentric rings that expand and fade
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;

  // Content entrance
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance animation
    Animated.timing(contentAnim, {
      toValue: 1,
      duration: 350,
      delay: 80,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // Staggered pulsing rings — ring1 leads, ring2 and ring3 follow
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
            Animated.timing(anim, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        ).start();
      }, delay);
    }

    pulseRing(ring1, 0);
    pulseRing(ring2, 700);
    pulseRing(ring3, 1400);
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleConnect = async (walletId: string) => {
    if (connecting) return; // prevent double-tap
    setConnecting(walletId);
    await connect(); // MWA handles the actual wallet picker
    // If connect() succeeded, useWallet sets walletAddress in the store.
    // index.tsx reads walletAddress and if connected, shows the feed.
    // If it failed, connect() shows its own Alert. Either way, clear loading.
    setConnecting(null);
    // Navigate to feed — index.tsx will redirect back to landing if still disconnected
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
            {/* Outer rings expand outward and fade */}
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
            {/* Center — 3D raised logo button */}
            <View style={styles.walletIconWrap}>
              <Image
                source={require('../assets/images/logo-without-text.png')}
                style={styles.walletLogoImage}
                resizeMode="cover"
              />
              {/* Top-left highlight for raised look */}
              <View style={styles.walletLogoHighlight} pointerEvents="none" />
            </View>
          </View>

          {/* ── Title ── */}
          <Text style={styles.title}>Connect your{'\n'}Solana wallet</Text>
          <Text style={styles.subtitle}>
            Your wallet is your identity.{'\n'}No account needed — just connect and start.
          </Text>

          {/* ── Wallet options ── */}
          <View style={styles.walletList}>
            {WALLETS.map((w) => (
              <WalletOption
                key={w.id}
                wallet={w}
                loading={connecting === w.id}
                disabled={!!connecting}
                onPress={() => handleConnect(w.id)}
              />
            ))}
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

// ─── Wallet Option Row ────────────────────────────────────────────────────────

function WalletOption({
  wallet,
  loading,
  disabled,
  onPress,
}: {
  wallet: typeof WALLETS[0];
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(scale, {
      toValue: 0.97,
      duration: 80,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(scale, {
      toValue: 1,
      duration: 120,
      easing: Easing.out(Easing.back(2)),
      useNativeDriver: true,
    }).start();
  };

  const isOther = wallet.id === 'other';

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
          wallet.primary && optStyles.rowPrimary,
          isOther && optStyles.rowOther,
          { transform: [{ scale }] },
        ]}
      >
        {/* Logo / avatar */}
        <View
          style={[
            optStyles.logo,
            { backgroundColor: isOther ? 'rgba(240,232,223,0.06)' : wallet.logoBg },
            isOther && optStyles.logoOther,
          ]}
        >
          <Text style={[optStyles.logoText, isOther && optStyles.logoTextOther]}>
            {wallet.initial}
          </Text>
        </View>

        {/* Label */}
        <View style={optStyles.labelWrap}>
          <Text style={[optStyles.name, isOther && optStyles.nameOther]}>
            {wallet.name}
          </Text>
          <Text style={optStyles.sub}>{wallet.sub}</Text>
        </View>

        {/* Right side: loading spinner or arrow */}
        {loading ? (
          <ActivityIndicator size="small" color={colors.brand} />
        ) : (
          <Text style={[optStyles.arrow, isOther && { opacity: 0.35 }]}>→</Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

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

  labelWrap: {
    flex: 1,
  },
  name: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: DARK.textPrimary,
    marginBottom: 2,
  },
  nameOther: {
    color: DARK.textSecondary,
  },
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

// ─── Styles ───────────────────────────────────────────────────────────────────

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
    // 3D multi-layer shadow: brand color offset top-left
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
  // Top-left shimmer — convex raised surface highlight
  walletLogoHighlight: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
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