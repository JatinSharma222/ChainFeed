// components/WalletButton.tsx
// The connect/disconnect button shown in the app header.
// Two visual states: DISCONNECTED (terracotta pill) and CONNECTED (address pill).
// Shows a pre-connection bottom sheet before opening MWA.
// Spec: DESIGN.md § 07.2 WalletButton

import {
  TouchableOpacity,
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

export function WalletButton() {
  const { walletAddress, isWalletConnected, connect, disconnect } = useWallet();
  const [isLoading, setIsLoading]   = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  // Tapping "Connect Wallet" opens the sheet first — not MWA directly
  const handleConnectPress = () => {
    setSheetVisible(true);
  };

  // User taps "Connect" inside the sheet — now we open MWA
  const handleConfirm = async () => {
    setSheetVisible(false);
    setIsLoading(true);
    await connect();
    setIsLoading(false);
  };

  const handleConnectedPress = () => {
    Alert.alert(
      'Disconnect Wallet',
      `${shortenAddress(walletAddress!)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Disconnect', style: 'destructive', onPress: disconnect },
      ]
    );
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────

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
        <View style={styles.greenDot} />
        <Text style={styles.addressText}>{shortenAddress(walletAddress)}</Text>
      </TouchableOpacity>
    );
  }

  // ─── Disconnected state ────────────────────────────────────────────────────

  return (
    <>
      <TouchableOpacity
        style={styles.disconnected}
        onPress={handleConnectPress}
        activeOpacity={0.8}
      >
        <Text style={styles.connectText}>Connect Wallet</Text>
      </TouchableOpacity>

      {/* ── Pre-connection bottom sheet ────────────────────────────────── */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetVisible(false)}
      >
        {/* Scrim — tap outside to dismiss */}
        <Pressable
          style={styles.scrim}
          onPress={() => setSheetVisible(false)}
        >
          {/* Stop tap propagation so tapping the sheet doesn't dismiss it */}
          <Pressable style={styles.sheet} onPress={() => {}}>

            {/* Drag handle */}
            <View style={styles.handle} />

            {/* App icon placeholder — warm avatar */}
            <View style={styles.appIcon}>
              <Text style={styles.appIconText}>CF</Text>
            </View>

            {/* Title + subtitle */}
            <Text style={styles.sheetTitle}>Connect to ChainFeed</Text>
            <Text style={styles.sheetSubtitle}>
              Your wallet is your identity. No username or password needed.
            </Text>

            {/* What ChainFeed will access */}
            <View style={styles.permissionList}>
              <PermissionRow
                icon="◈"
                title="View your wallet address"
                sub="Used as your public identity on the feed"
              />
              <PermissionRow
                icon="◈"
                title="Request transaction signatures"
                sub="You approve every transaction in your wallet"
              />
              <PermissionRow
                icon="◈"
                title="Never access your private keys"
                sub="ChainFeed cannot move funds without your approval"
              />
            </View>

            {/* Confirm button */}
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleConfirm}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmBtnText}>Connect Wallet</Text>
            </TouchableOpacity>

            {/* Cancel */}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setSheetVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// ─── Permission row sub-component ─────────────────────────────────────────────

function PermissionRow({
  icon,
  title,
  sub,
}: {
  icon: string;
  title: string;
  sub: string;
}) {
  return (
    <View style={permStyles.row}>
      <Text style={permStyles.icon}>{icon}</Text>
      <View style={permStyles.text}>
        <Text style={permStyles.title}>{title}</Text>
        <Text style={permStyles.sub}>{sub}</Text>
      </View>
    </View>
  );
}

const permStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  icon: {
    fontSize: 16,
    color: colors.brand,
    marginTop: 2,
    width: 18,
    textAlign: 'center',
  },
  text: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
});

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // DISCONNECTED — terracotta pill
  disconnected: {
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  connectText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.textOnBrand,
  },

  // CONNECTED — elevated pill with address
  connected: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.10)',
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
    backgroundColor: colors.success,
  },
  addressText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textPrimary,
  },

  // Bottom sheet
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.45)', // warm tinted scrim
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl3,
    paddingTop: spacing.md,
    alignItems: 'center',
  },

  // Drag handle
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(42, 31, 23, 0.15)',
    marginBottom: spacing.xl,
  },

  // App icon
  appIcon: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  appIconText: {
    fontFamily: fonts.monoMedium,
    fontSize: 20,
    color: colors.brand,
  },

  // Title
  sheetTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  sheetSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.sm,
  },

  // Permission list
  permissionList: {
    width: '100%',
    backgroundColor: colors.bgSurface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xl,
  },

  // Buttons
  confirmBtn: {
    width: '100%',
    backgroundColor: colors.brand,
    borderRadius: radii.pill,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  confirmBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textOnBrand,
  },
  cancelBtn: {
    width: '100%',
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
  },
});