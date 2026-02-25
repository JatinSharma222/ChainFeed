const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  buffer: require.resolve('buffer'),
  events: require.resolve('events'),
  stream: require.resolve('readable-stream'),
  crypto: require.resolve('crypto-browserify'),
  path:   require.resolve('path-browserify'),
  os:     require.resolve('os-browserify/browser'),
  fs:     require.resolve('./shims/empty.js'),
};

module.exports = withNativeWind(config, { input: './global.css' });