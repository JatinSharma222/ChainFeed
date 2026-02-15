import 'react-native-get-random-values'; 
import 'react-native-url-polyfill/auto'; 
import { TextDecoder, TextEncoder } from 'text-encoding'; global.TextDecoder = TextDecoder; global.TextEncoder = TextEncoder;

import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text>Open up App.tsx to start working on your app!</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
