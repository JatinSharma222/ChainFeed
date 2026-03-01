// components/WalletButton.tsx
// The connect/disconnect button shown in the app header.
// Two visual states: DISCONNECTED (terracotta pill) and CONNECTED (address pill).
// Shows a pre-connection bottom sheet before opening MWA.
// Spec: DESIGN.md § 07.2 WalletButton

import {
  TouchableOpacity,
  Text,
  View,
  Image,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Pressable,
  Animated,
  Easing,
} from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { colors, fonts, spacing, radii } from '@/constants/tokens';

export function WalletButton() {
  const { walletAddress, isWalletConnected, connect, disconnect } = useWallet();
  const [isLoading, setIsLoading]         = useState(false);
  const [sheetVisible, setSheetVisible]   = useState(false);
  const [disconnectVisible, setDisconnectVisible] = useState(false);

  // Slide-in animation for disconnect sheet
  const slideAnimRef = useRef(new Animated.Value(0));
  const slideAnim = slideAnimRef.current;

  const openDisconnect = () => {
    setDisconnectVisible(true);
    Animated.timing(slideAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  // closeDisconnect animates the sheet away, then calls optional callback
  const closeDisconnect = (onDone?: () => void) => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setDisconnectVisible(false);
      if (onDone) onDone(); // called AFTER sheet is fully gone
    });
  };

  const handleDisconnectConfirm = () => {
    // Disconnect fires inside the animation callback — no setTimeout,
    // no risk of setState on unmounted component.
    closeDisconnect(() => disconnect());
  };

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
    openDisconnect();
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const shortenAddress = (address: string) =>
    `${address.slice(0, 4)}...${address.slice(-4)}`;

  // ─── Single return — all states share both Modals in the tree ─────────────
  // IMPORTANT: Modals must always be rendered or they never open when
  // the connected early-return fires before reaching them.

  const renderButton = () => {
    // Loading
    if (isLoading) {
      return (
        <View style={styles.disconnected}>
          <ActivityIndicator size="small" color={colors.textOnBrand} />
        </View>
      );
    }
    // Connected — tap opens disconnect sheet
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
    // Disconnected — tap opens connect sheet
    return (
      <TouchableOpacity
        style={styles.disconnected}
        onPress={handleConnectPress}
        activeOpacity={0.8}
      >
        <Text style={styles.connectText}>Connect Wallet</Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      {/* The button itself — switches between all 3 states */}
      {renderButton()}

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
      {/* ── Disconnect bottom sheet ─────────────────────────────────── */}
      <Modal
        visible={disconnectVisible}
        transparent
        animationType="none"
        onRequestClose={() => closeDisconnect()}
        statusBarTranslucent
      >
        <Pressable style={styles.scrim} onPress={() => closeDisconnect()}>
          <Animated.View
            style={[
              styles.disconnectSheet,
              {
                transform: [{
                  translateY: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [400, 0],
                  }),
                }],
                opacity: slideAnim.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: [0, 1, 1],
                }),
              },
            ]}
          >
            <Pressable onPress={() => {}}>

              {/* Drag handle */}
              <View style={styles.disconnectHandle} />

              {/* Wallet avatar + address block */}
              <View style={styles.disconnectIdentity}>
                {/* Avatar circle — first 2 chars of address */}
                <View style={styles.disconnectAvatar}>
                  <View style={styles.disconnectAvatarInner}>
                    <Text style={styles.disconnectAvatarText}>
                      {walletAddress ? walletAddress.slice(0, 2).toUpperCase() : 'CF'}
                    </Text>
                  </View>
                  {/* Green connected dot */}
                  <View style={styles.disconnectDot} />
                </View>

                <View style={styles.disconnectAddressBlock}>
                  <Text style={styles.disconnectLabel}>Connected wallet</Text>
                  <Text style={styles.disconnectAddress}>
                    {walletAddress ? shortenAddress(walletAddress) : ''}
                  </Text>
                  <View style={styles.disconnectNetwork}>
                    <View style={styles.disconnectNetworkDot} />
                    <Text style={styles.disconnectNetworkText}>Solana Devnet</Text>
                  </View>
                </View>
              </View>

              {/* Divider */}
              <View style={styles.disconnectDivider} />

              {/* Info row */}
              <View style={styles.disconnectInfoRow}>
                <View style={styles.disconnectInfoItem}>
                  <Text style={styles.disconnectInfoIcon}>◈</Text>
                  <Text style={styles.disconnectInfoLabel}>Your posts stay onchain</Text>
                </View>
                <View style={styles.disconnectInfoItem}>
                  <Text style={styles.disconnectInfoIcon}>⚡</Text>
                  <Text style={styles.disconnectInfoLabel}>Stakes are permanent</Text>
                </View>
              </View>

              {/* Divider */}
              <View style={styles.disconnectDivider} />

              {/* Disconnect button */}
              <TouchableOpacity
                style={styles.disconnectBtn}
                onPress={handleDisconnectConfirm}
                activeOpacity={0.85}
              >
                <Text style={styles.disconnectBtnIcon}>⏻</Text>
                <Text style={styles.disconnectBtnText}>Disconnect Wallet</Text>
              </TouchableOpacity>

              {/* Cancel */}
              <TouchableOpacity
                style={styles.disconnectCancelBtn}
                onPress={() => closeDisconnect()}
                activeOpacity={0.7}
              >
                <Text style={styles.disconnectCancelText}>Keep Connected</Text>
              </TouchableOpacity>

            </Pressable>
          </Animated.View>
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

  // ── Disconnect sheet ────────────────────────────────────────────────────────

  disconnectSheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl3,
    paddingTop: spacing.md,
    // Warm elevated shadow
    shadowColor: '#2A1F17',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.06)',
  },

  disconnectHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(42, 31, 23, 0.15)',
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },

  // Identity block — avatar + address
  disconnectIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xl,
  },

  disconnectAvatar: {
    position: 'relative',
    width: 56,
    height: 56,
  },

  disconnectAvatarInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandMuted,
    borderWidth: 2,
    borderColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    // 3D raised shadow on avatar
    shadowColor: colors.brand,
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 10,
    elevation: 8,
  },

  disconnectAvatarText: {
    fontFamily: fonts.monoMedium,
    fontSize: 18,
    color: colors.brand,
    letterSpacing: 1,
  },

  // Green connected status dot on avatar
  disconnectDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: colors.bgElevated,
  },

  disconnectAddressBlock: {
    flex: 1,
    gap: 4,
  },

  disconnectLabel: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  disconnectAddress: {
    fontFamily: fonts.mono,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: 0.5,
  },

  disconnectNetwork: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },

  disconnectNetworkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
    opacity: 0.8,
  },

  disconnectNetworkText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
  },

  disconnectDivider: {
    height: 1,
    backgroundColor: 'rgba(42, 31, 23, 0.07)',
    marginVertical: spacing.md,
    marginHorizontal: spacing.sm,
  },

  // Info rows
  disconnectInfoRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },

  disconnectInfoItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgSurface,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(42, 31, 23, 0.05)',
  },

  disconnectInfoIcon: {
    fontSize: 13,
    color: colors.brand,
  },

  disconnectInfoLabel: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 15,
  },

  // Disconnect button — muted danger styling
  disconnectBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radii.pill,
    paddingVertical: 15,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(184, 75, 67, 0.18)',
  },

  disconnectBtnIcon: {
    fontSize: 16,
    color: colors.danger,
  },

  disconnectBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.danger,
  },

  // Keep connected — ghost link
  disconnectCancelBtn: {
    width: '100%',
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },

  disconnectCancelText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textSecondary,
  },
});