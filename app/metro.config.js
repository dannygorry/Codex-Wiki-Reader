// Expo detects the pnpm workspace on its own; we only add the bundle file type.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('db');

// Web preview (`expo start --web`): expo-sqlite runs SQLite as WebAssembly.
config.resolver.assetExts.push('wasm');

module.exports = config;
