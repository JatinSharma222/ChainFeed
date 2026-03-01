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

// ─── 3. Safe area ─────────────────────────────────────────────────────────────
import { SafeAreaProvider } from 'react-native-safe-area-context';

// ─── 4. Wallet provider ───────────────────────────────────────────────────────
import { WalletProvider } from '@/providers/WalletProvider';

// ─── 5. Design tokens ─────────────────────────────────────────────────────────
import { colors } from '@/constants/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'CormorantGaramond-Regular':  CormorantGaramond_400Regular,
    'CormorantGaramond-SemiBold': CormorantGaramond_600SemiBold,
    'DMSans-Light':     DMSans_300Light,
    'DMSans-Regular':   DMSans_400Regular,
    'DMSans-Medium':    DMSans_500Medium,
    'DMSans-SemiBold':  DMSans_600SemiBold,
    'DMMono-Regular':   DMMono_400Regular,
    'DMMono-Medium':    DMMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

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
    <SafeAreaProvider>
      <WalletProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bgBase },
            animation: 'fade',
          }}
        >
          {/* ── Onboarding ── */}
          {/* Landing — shown to users who haven't connected a wallet */}
          <Stack.Screen
            name="landing"
            options={{
              animation: 'fade',
              // No gesture back from landing — it's the entry point
              gestureEnabled: false,
            }}
          />

          {/* Connect — wallet selection screen, slides from landing */}
          <Stack.Screen
            name="connect"
            options={{
              animation: 'slide_from_right',
            }}
          />

          {/* ── Main app ── */}
          {/* Feed screen (home) */}
          <Stack.Screen
            name="index"
            options={{
              animation: 'fade',
              // Prevent going back to landing once connected
              gestureEnabled: false,
            }}
          />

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
    backgroundColor: colors.bgBase,
  },
});