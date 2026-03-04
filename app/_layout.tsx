// app/_layout.tsx
// Root layout — wraps every screen in the app.
// ORDER MATTERS: polyfills must be imported before any Solana library.

// ─── 1. Polyfills (always first) ─────────────────────────────────────────────
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import '../global.css';

// ─── 2. React & Expo ─────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack, useRouter, usePathname } from 'expo-router';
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
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── 3. Safe area ─────────────────────────────────────────────────────────────
import { SafeAreaProvider } from 'react-native-safe-area-context';

// ─── 4. Wallet provider + store ───────────────────────────────────────────────
import { WalletProvider } from '@/providers/WalletProvider';
import { useAppStore } from '@/store/useAppStore';
import { WALLET_STORAGE_KEY } from '@/hooks/useWallet';

// ─── 5. Design tokens ─────────────────────────────────────────────────────────
import { colors, fonts, radii } from '@/constants/tokens';

SplashScreen.preventAutoHideAsync();

// Routes where the bottom nav should NOT appear
const HIDE_NAV_ON = ['/landing', '/connect', '/post/create'];

// ─── Bottom nav (global — shown on all app screens) ──────────────────────────

function GlobalBottomNav() {
  const router   = useRouter();
  const pathname = usePathname();
  const walletAddress = useAppStore((s) => s.walletAddress);

  // Don't render on onboarding or create-post screens
  if (HIDE_NAV_ON.includes(pathname) || !walletAddress) return null;

  const isHome    = pathname === '/' || pathname === '/index';
  const isSearch  = pathname === '/search';
  const isProfile = pathname.startsWith('/profile');

  return (
    <View style={navStyles.wrapper} pointerEvents="box-none">
      <View style={navStyles.nav}>
        <NavItem
          shape="home"
          label="Feed"
          active={isHome}
          onPress={() => router.push('/')}
        />
        <NavItem
          shape="search"
          label="Search"
          active={isSearch}
          onPress={() => router.push('/search')}
        />
        <NavItem
          shape="create"
          label="Post"
          active={false}
          isCreate
          onPress={() => router.push('/post/create')}
        />
        <NavItem
          shape="profile"
          label="Profile"
          active={isProfile}
          onPress={() => router.push(`/profile/${walletAddress}`)}
        />
      </View>
    </View>
  );
}

// ─── Nav Item ─────────────────────────────────────────────────────────────────

function NavItem({
  shape,
  label,
  active,
  onPress,
  isCreate = false,
}: {
  shape: 'home' | 'search' | 'create' | 'profile';
  label: string;
  active: boolean;
  onPress: () => void;
  isCreate?: boolean;
}) {
  const iconColor  = isCreate ? colors.brand : active ? colors.brand : colors.textTertiary;
  const labelColor = isCreate ? colors.brand : active ? colors.brand : colors.textTertiary;

  const renderShape = () => {
    switch (shape) {
      case 'home':
        return (
          <View style={{ alignItems: 'center', justifyContent: 'center', width: 20, height: 20 }}>
            {/* Roof triangle */}
            <View style={{
              width: 0, height: 0,
              borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 8,
              borderLeftColor: 'transparent', borderRightColor: 'transparent',
              borderBottomColor: iconColor,
            }} />
            {/* Body */}
            <View style={{ width: 13, height: 8, backgroundColor: iconColor, borderRadius: 1 }} />
          </View>
        );
      case 'search':
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{
              width: 13, height: 13, borderRadius: 7,
              borderWidth: 2, borderColor: iconColor,
              position: 'absolute', top: 0, left: 0,
            }} />
            <View style={{
              width: 2, height: 6, backgroundColor: iconColor, borderRadius: 1,
              position: 'absolute', bottom: 0, right: 1,
              transform: [{ rotate: '-45deg' }],
            }} />
          </View>
        );
      case 'create':
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 18, height: 2, backgroundColor: iconColor, borderRadius: 1, position: 'absolute' }} />
            <View style={{ width: 2, height: 18, backgroundColor: iconColor, borderRadius: 1, position: 'absolute' }} />
          </View>
        );
      case 'profile':
        return (
          <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: iconColor, marginBottom: 2 }} />
            <View style={{ width: 14, height: 7, borderRadius: 7, backgroundColor: iconColor }} />
          </View>
        );
    }
  };

  return (
    <TouchableOpacity style={navStyles.navItem} onPress={onPress} activeOpacity={0.7}>
      <View style={[navStyles.navIconWrap, active && !isCreate && navStyles.navIconWrapActive]}>
        {renderShape()}
      </View>
      <Text style={[navStyles.navLabel, { color: labelColor }, isCreate && navStyles.navLabelCreate]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ─── Root Layout ──────────────────────────────────────────────────────────────

export default function RootLayout() {
  const setWallet = useAppStore((s) => s.setWallet);

  // Track whether we've restored the wallet from storage
  const [walletRestored, setWalletRestored] = useState(false);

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

  // Restore saved wallet address on every app launch
  useEffect(() => {
    async function restoreWallet() {
      try {
        const saved = await AsyncStorage.getItem(WALLET_STORAGE_KEY);
        if (saved) {
          setWallet(saved); // Puts it back in Zustand so all screens see it
          console.log('Wallet restored from storage:', saved);
        }
      } catch (err) {
        console.error('Failed to restore wallet from storage:', err);
      } finally {
        setWalletRestored(true); // Always mark done — even if nothing was saved
      }
    }
    restoreWallet();
  }, [setWallet]);

  // Hide splash only when BOTH fonts are ready AND wallet is restored
  // This prevents a flash where index.tsx briefly redirects to /landing
  useEffect(() => {
    if ((fontsLoaded || fontError) && walletRestored) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, walletRestored]);

  // Keep splash visible while loading
  if ((!fontsLoaded && !fontError) || !walletRestored) {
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
        {/* Outer view holds both the Stack and the global nav overlay */}
        <View style={styles.root}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bgBase },
              animation: 'fade',
            }}
          >
            {/* ── Onboarding ── */}
            <Stack.Screen
              name="landing"
              options={{
                animation: 'fade',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="connect"
              options={{
                animation: 'slide_from_right',
              }}
            />

            {/* ── Main app ── */}
            <Stack.Screen
              name="index"
              options={{
                animation: 'fade',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="search"
              options={{
                animation: 'fade',
              }}
            />
            <Stack.Screen
              name="post/create"
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="profile/[wallet]" />
          </Stack>

          {/* Global bottom nav — floats over all app screens, hidden on onboarding */}
          <GlobalBottomNav />
        </View>
      </WalletProvider>
    </SafeAreaProvider>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgBase,
  },
});

const navStyles = StyleSheet.create({
  // Absolute overlay — sits above all screen content
  wrapper: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    zIndex: 50,
  },
  nav: {
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.08)',
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 16,
  },
  navItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navIconWrap: {
    width: 40,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconWrapActive: {
    backgroundColor: colors.brandMuted,
  },
  navLabel: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.textTertiary,
    letterSpacing: 0.2,
  },
  navLabelCreate: {
    color: colors.brand,
    fontFamily: fonts.bodyMedium,
  },
});