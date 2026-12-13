// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  // Build output and generated files.
  globalIgnores(['dist/*', 'public/@powersync/*', 'src/uniwind-types.d.ts', 'expo-env.d.ts']),
  expoConfig,
]);
