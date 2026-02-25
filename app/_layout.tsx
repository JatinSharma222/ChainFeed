// app/_layout.tsx
// Root layout — wraps every screen in the app.
// ORDER MATTERS: polyfills must be imported before any Solana library.

// ─── 1. Polyfills (always first) ─────────────────────────────────────────────
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import '../global.css';

// ─── 2. React & Expo ─────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import {
  CormorantGaramond_400Regular,
  CormorantGaramond_600SemiBold,
} from '@expo-google-fonts/cormorant-garamond';
import {
  DMSans_300Light,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from '@expo-google-fonts/dm-sans';
import {
  DMMono_400Regular,
  DMMono_500Medium,
} from '@expo-google-fonts/dm-mono';

// ─── 3. Safe area — must wrap everything to handle Android nav bar insets ─────
import { SafeAreaProvider } from 'react-native-safe-area-context';

// ─── 4. Wallet provider ───────────────────────────────────────────────────────
import { WalletProvider } from '@/providers/WalletProvider';

// ─── 5. Design tokens ─────────────────────────────────────────────────────────
import { colors } from '@/constants/tokens';

// Keep splash screen visible while fonts load
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Load all three font families defined in DESIGN.md
  const [fontsLoaded, fontError] = useFonts({
    'CormorantGaramond-Regular': CormorantGaramond_400Regular,
    'CormorantGaramond-SemiBold': CormorantGaramond_600SemiBold,
    'DMSans-Light': DMSans_300Light,
    'DMSans-Regular': DMSans_400Regular,
    'DMSans-Medium': DMSans_500Medium,
    'DMSans-SemiBold': DMSans_600SemiBold,
    'DMMono-Regular': DMMono_400Regular,
    'DMMono-Medium': DMMono_500Medium,
  });

  useEffect(() => {
    // Hide splash once fonts are ready (or if there's an error — don't block forever)
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Show a warm loading indicator while fonts load
  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.brand} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    // SafeAreaProvider must be the outermost wrapper — handles system insets on all screens
    <SafeAreaProvider>
      {/* WalletProvider wraps everything so any screen can call useWallet() */}
      <WalletProvider>
        <Stack
          screenOptions={{
            // Hide the default Expo header — we build our own per-screen
            headerShown: false,
            // Warm background so there's no white flash between screens
            contentStyle: { backgroundColor: colors.bgBase },
            // Page transition: fade + slight slide up (matches DESIGN.md §08)
            animation: 'fade',
          }}
        >
          {/* Feed screen (home) */}
          <Stack.Screen name="index" />

          {/* Create post — slides up as a modal */}
          <Stack.Screen
            name="post/create"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
            }}
          />

          {/* Wallet profile — standard push navigation */}
          <Stack.Screen name="profile/[wallet]" />
        </Stack>
      </WalletProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgBase, // warm off-white, never pure white
  },
});