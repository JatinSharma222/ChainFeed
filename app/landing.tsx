// app/landing.tsx
// Landing screen — shown to users who haven't connected a wallet.
// First thing they see when opening ChainFeed for the first time.
// Design: dark warm background, node animation, logo, 3 feature rows, CTA.

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { NodeBackground } from '@/components/NodeBackground';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

// Dark theme values — inlined because colors.dark may not exist in all token setups
const DARK = {
  bgBase:        '#1C1712',
  textPrimary:   '#F0E8DF',
  textSecondary: '#9E8A7A',
};

// ─── Feature row data ────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: '◈',
    title: 'Post permanently onchain',
    desc: 'Every word, forever on Solana. No takedowns, no censorship.',
  },
  {
    icon: '⚡',
    title: 'Stake to speak',
    desc: '0.001 SOL stake per post. Spam gets slashed. Quality rises.',
  },
  {
    icon: '♡',
    title: 'Tip what matters',
    desc: 'Send SOL directly to creators. Build your onchain reputation.',
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function LandingScreen() {
  const router = useRouter();

  // Staggered fade-in for each element
  const logoAnim    = useRef(new Animated.Value(0)).current;
  const featuresAnim = useRef(new Animated.Value(0)).current;
  const ctaAnim     = useRef(new Animated.Value(0)).current;

  // Logo pulse glow (matches the HTML preview)
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Staggered entrance
    Animated.stagger(180, [
      Animated.timing(logoAnim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(featuresAnim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ctaAnim, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    // Infinite logo glow pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  const handleGetStarted = () => {
    router.push('/connect');
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={DARK.bgBase} />

      {/* Animated node network behind everything */}
      <NodeBackground mode="dark" />

      {/* Warm radial vignette — edges darker than center */}
      <View style={styles.vignette} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >

          {/* ── Logo + Wordmark ── */}
          <Animated.View
            style={[
              styles.heroSection,
              {
                opacity: logoAnim,
                transform: [{
                  translateY: logoAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [16, 0],
                  }),
                }],
              },
            ]}
          >
            {/* Pulsing glow ring behind the logo */}
            <Animated.View
              style={[
                styles.logoGlowRing,
                {
                  opacity: glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.20, 0.50],
                  }),
                  transform: [{
                    scale: glowAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1.0, 1.22],
                    }),
                  }],
                },
              ]}
            />

            {/* 3D logo stack: dark base shadow → logo → white highlight rim */}
            <Animated.View
              style={[
                styles.logoMark,
                {
                  shadowOpacity: glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.45, 0.75],
                  }),
                },
              ]}
            >
              {/* Dark base layer — gives depth below the button */}
              <View style={styles.logoShadowBase} />

              {/* The logo image */}
              <Image
                source={require('../assets/images/logo-with-text.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />

              {/* Top-left highlight — simulates light hitting a raised surface */}
              <View style={styles.logoHighlight} pointerEvents="none" />
            </Animated.View>

            <Text style={styles.tagline}>YOUR WALLET. YOUR VOICE. ONCHAIN.</Text>
          </Animated.View>

          {/* ── Feature rows ── */}
          <Animated.View
            style={[
              styles.featuresSection,
              {
                opacity: featuresAnim,
                transform: [{
                  translateY: featuresAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [16, 0],
                  }),
                }],
              },
            ]}
          >
            {/* Divider */}
            <View style={styles.divider} />

            {FEATURES.map((f, i) => (
              <FeatureRow key={i} icon={f.icon} title={f.title} desc={f.desc} />
            ))}
          </Animated.View>

          {/* ── CTA buttons ── */}
          <Animated.View
            style={[
              styles.ctaSection,
              {
                opacity: ctaAnim,
                transform: [{
                  translateY: ctaAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                }],
              },
            ]}
          >
            <SpringButton
              label="Get Started"
              onPress={handleGetStarted}
              style={styles.primaryBtn}
              textStyle={styles.primaryBtnText}
              wrapperStyle={{ alignSelf: 'stretch' }}
            />

            <TouchableOpacity
              style={styles.ghostBtn}
              onPress={() => router.replace('/')}
              activeOpacity={0.6}
            >
              <Text style={styles.ghostBtnText}>Already connected  →</Text>
            </TouchableOpacity>
          </Animated.View>

        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// ─── Feature Row ──────────────────────────────────────────────────────────────

function FeatureRow({
  icon,
  title,
  desc,
}: {
  icon: string;
  title: string;
  desc: string;
}) {
  return (
    <View style={featureStyles.row}>
      <View style={featureStyles.iconWrap}>
        <Text style={featureStyles.icon}>{icon}</Text>
      </View>
      <View style={featureStyles.text}>
        <Text style={featureStyles.title}>{title}</Text>
        <Text style={featureStyles.desc}>{desc}</Text>
      </View>
    </View>
  );
}

const featureStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(200, 119, 90, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(200, 119, 90, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  icon: {
    fontSize: 15,
    color: colors.brand,
  },
  text: {
    flex: 1,
    paddingTop: 2,
  },
  title: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: DARK.textPrimary,
    marginBottom: 3,
  },
  desc: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: DARK.textSecondary,
    lineHeight: 18,
  },
});

// ─── Spring Button ────────────────────────────────────────────────────────────
// Tactile spring press animation — scales down then overshoots slightly.

function SpringButton({
  label,
  onPress,
  style,
  textStyle,
  wrapperStyle = {},
}: {
  label: string;
  onPress: () => void;
  style: object;
  textStyle: object;
  wrapperStyle?: object;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.timing(scale, {
      toValue: 0.96,
      duration: 70,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    // Spring: compress → overshoot → settle
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.03,
        duration: 120,
        easing: Easing.out(Easing.back(3)),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 100,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
    onPress();
  };

  return (
    <TouchableOpacity
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      style={wrapperStyle}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        <Text style={textStyle}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DARK.bgBase,
  },

  // Warm radial vignette — simulated with nested views
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    // React Native doesn't support radial gradients without expo-linear-gradient.
    // We simulate it with a semi-transparent dark overlay at edges only.
    // For a true vignette, use expo-linear-gradient RadialGradient.
  },

  safeArea: {
    flex: 1,
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl2,
  },

  // ── Hero ──
  heroSection: {
    alignItems: 'center',
    paddingTop: spacing.xl3,
    paddingBottom: spacing.xl,
  },

  // Outer breathing glow ring — sits behind logoMark
  logoGlowRing: {
    position: 'absolute',
    width: 164,            // logoMark size (140) + 24px halo
    height: 164,
    borderRadius: 82,
    backgroundColor: colors.brand,
  },

  // Circular logo container — layered 3D effect
  logoMark: {
    width: 140,
    height: 140,
    borderRadius: 70,
    overflow: 'hidden',
    marginBottom: spacing.xl,
    // Primary brand-colored shadow — lifted and offset top-left
    shadowColor: colors.brand,
    shadowOffset: { width: -4, height: 12 },
    shadowRadius: 32,
    elevation: 20,
  },

  // Dark base layer behind logo — deepens the 3D base shadow on Android
  logoShadowBase: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(42, 20, 10, 0.55)',
    top: 6,
    left: 3,
    zIndex: 0,
  },

  // The logo image fills the circle exactly
  logoImage: {
    width: 140,
    height: 140,
    borderRadius: 70,
    zIndex: 1,
  },

  // Top-left highlight arc — simulates convex surface catching light
  logoHighlight: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    zIndex: 2,
    // Feathered edge via shadow on itself
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },

  tagline: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: DARK.textSecondary,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  // ── Features ──
  featuresSection: {
    flex: 1,
    paddingTop: spacing.md,
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(200, 119, 90, 0.2)',
    marginBottom: spacing.xl,
  },

  // ── CTA ──
  ctaSection: {
    paddingTop: spacing.xl2,
    gap: spacing.md,
    alignItems: 'center',
  },

  primaryBtn: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 8,
    overflow: 'hidden',
  },
  primaryBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.textOnBrand,
    letterSpacing: 0.2,
  },

  ghostBtn: {
    paddingVertical: spacing.sm,
  },
  ghostBtnText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: DARK.textSecondary,
  },
});