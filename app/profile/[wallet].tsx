// app/profile/[wallet].tsx
// Wallet profile screen — placeholder until we build the real thing
import { View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors, fonts } from '@/constants/tokens';

export default function ProfileScreen() {
  // [wallet] is the dynamic route param — the wallet address
  const { wallet } = useLocalSearchParams<{ wallet: string }>();

  return (
    <View style={styles.container}>
      <Text style={styles.text}>Profile</Text>
      <Text style={styles.sub}>{wallet ?? 'No wallet'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 22,
    color: colors.textPrimary,
  },
  sub: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 8,
  },
});