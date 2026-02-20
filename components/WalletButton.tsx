// components/WalletButton.tsx
// The connect/disconnect button shown in the app header.
// Two visual states: DISCONNECTED (terracotta pill) and CONNECTED (address pill).
// Spec: DESIGN.md § 07.2 WalletButton

import {
  TouchableOpacity,
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

export function WalletButton() {
  const { walletAddress, isWalletConnected, connect, disconnect } = useWallet();
  const [isLoading, setIsLoading] = useState(false);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  const handleConnect = async () => {
    setIsLoading(true);
    await connect();
    setIsLoading(false);
  };

  const handleConnectedPress = () => {
    // Show a confirmation sheet before disconnecting
    Alert.alert(
      'Disconnect Wallet',
      `${shortenAddress(walletAddress!)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: disconnect,
        },
      ]
    );
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────

  // Shortens "AbCdEfGh...XyZ" → "AbCd...XyZ" for display
  const shortenAddress = (address: string) =>
    `${address.slice(0, 4)}...${address.slice(-4)}`;

  // ─── Loading state ─────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={styles.disconnected}>
        <ActivityIndicator size="small" color={colors.textOnBrand} />
      </View>
    );
  }

  // ─── Connected state ───────────────────────────────────────────────────────

  if (isWalletConnected && walletAddress) {
    return (
      <TouchableOpacity
        style={styles.connected}
        onPress={handleConnectedPress}
        activeOpacity={0.7}
      >
        {/* Green dot indicator */}
        <View style={styles.greenDot} />
        {/* Shortened wallet address in mono font */}
        <Text style={styles.addressText}>
          {shortenAddress(walletAddress)}
        </Text>
      </TouchableOpacity>
    );
  }

  // ─── Disconnected state ────────────────────────────────────────────────────

  return (
    <TouchableOpacity
      style={styles.disconnected}
      onPress={handleConnect}
      activeOpacity={0.8}
    >
      <Text style={styles.connectText}>Connect Wallet</Text>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
// Matches DESIGN.md § 07.2 exactly

const styles = StyleSheet.create({
  // DISCONNECTED — terracotta pill
  disconnected: {
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minWidth: 44,         // ensure loading spinner has room
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  connectText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.textOnBrand,
    letterSpacing: 0,
  },

  // CONNECTED — elevated pill with address
  connected: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.10)', // --border-soft
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success, // #4E8A5F — muted forest green
  },
  addressText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textPrimary,
  },
});