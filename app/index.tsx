// app/index.tsx
// Feed screen — placeholder until we build the real thing
import { View, Text, StyleSheet } from 'react-native';
import { colors, fonts } from '@/constants/tokens';

export default function FeedScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>ChainFeed</Text>
      <Text style={styles.sub}>Feed coming soon</Text>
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
    fontFamily: fonts.display,
    fontSize: 34,
    color: colors.textPrimary,
    letterSpacing: -1,
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
  },
});