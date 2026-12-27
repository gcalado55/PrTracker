// PowerSync's watched queries use async iterators; must load before it does.
import '@azure/core-asynciterator-polyfill';
import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useUniwind } from 'uniwind';

import { GlassBackdropProvider } from '@/components/glass/glass-backdrop';
import { SyncProvider } from '@/db/sync-provider';
import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { StartupError } from '@/features/auth/startup-error';
import { ReminderHost } from '@/features/water/reminder-host';
import { useRestoredAppearance } from '@/lib/appearance';
import { useTimeZoneRestart } from '@/lib/time-zone';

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
  useTimeZoneRestart();
  const { theme } = useUniwind();
  const [fontsLoaded, fontError] = useFonts(WEB_FONTS);
  const fontsReady = fontsLoaded || !!fontError;

  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Follow the app theme (not the OS), so icons stay readable when the user forces light/dark. */}
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>{fontsReady ? <AppShell /> : null}</AuthProvider>
    </ThemeProvider>
  );
}

/** Keeps the splash screen up until we know who the user is. */
function AppShell() {
  const { theme } = useUniwind();
  const auth = useAuth();
  const appearanceRestored = useRestoredAppearance();
  const ready = auth.status !== 'loading' && appearanceRestored;

  React.useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (auth.status === 'loading') return null;
  if (auth.status === 'error') return <StartupError problem={auth.problem} onRetry={auth.retry} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SyncProvider>
      <GlassBackdropProvider>
        {/* On iOS the stack's screens decide the status bar style and ignore <StatusBar>, so it's set here too. */}
        <Stack screenOptions={{ headerShown: false, statusBarStyle: theme === 'dark' ? 'light' : 'dark' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="history" />
          <Stack.Screen name="weigh-ins" />
          <Stack.Screen name="drinks" />
          {/* Its pages swipe sideways, so on iOS only a swipe from the left edge goes back. */}
          <Stack.Screen name="exercise/[id]/index" options={{ fullScreenGestureEnabled: false }} />
          <Stack.Screen name="exercise/[id]/history" />
          <Stack.Screen name="exercise/[id]/edit" />
          <Stack.Screen name="exercise/new" />
          <Stack.Screen name="exercise/archived" />
          <Stack.Screen name="exercise/all" />
          <Stack.Screen name="exercise/group/[group]" />
          <Stack.Screen name="lab" options={{ presentation: 'modal' }} />
        </Stack>
        <ReminderHost />
        {/* Dialogs (React Native Reusables) render here, above every screen. */}
        <PortalHost />
      </GlassBackdropProvider>
    </SyncProvider>
    </GestureHandlerRootView>
  );
}
