import '../global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Platform } from 'react-native';
import { useUniwind } from 'uniwind';

import { GlassBackdropProvider } from '@/components/glass/glass-backdrop';

SplashScreen.preventAutoHideAsync();

/**
 * On iOS/Android Switzer is embedded at build time (expo-font plugin in
 * app.json). Web has no build step for fonts, so load it at runtime there.
 */
const WEB_FONTS =
  Platform.OS === 'web'
    ? [
        {
          fontFamily: 'Switzer',
          fontDefinitions: [
            { path: require('../../assets/fonts/Switzer-Regular.otf'), weight: 400, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Medium.otf'), weight: 500, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Semibold.otf'), weight: 600, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Bold.otf'), weight: 700, style: 'normal' as const },
          ],
        },
      ]
    : [];

export default function RootLayout() {
  const { theme } = useUniwind();
  const [fontsLoaded, fontError] = useFonts(WEB_FONTS);
  const ready = fontsLoaded || !!fontError;

  React.useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      <GlassBackdropProvider>
        {/* Follow the app theme (not the OS), so icons stay readable when the user forces light/dark. */}
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="lab" options={{ presentation: 'modal' }} />
        </Stack>
      </GlassBackdropProvider>
    </ThemeProvider>
  );
}
