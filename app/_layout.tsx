/**
 * Root layout: loads the codex fonts, installs the clock, holds the splash
 * until ready, and provides gesture + safe-area context.
 */
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  CormorantGaramond_500Medium_Italic,
} from '@expo-google-fonts/cormorant-garamond';
import {
  Spectral_400Regular,
  Spectral_500Medium,
  Spectral_600SemiBold,
  Spectral_400Regular_Italic,
} from '@expo-google-fonts/spectral';
import { useClock } from '../src/state/clock';
import { useAuth } from '../src/state/auth';
import { useTheme } from '../src/state/theme';
import { useTextScale } from '../src/state/textScale';
import { useNotifications } from '../src/state/notifications';
import { initContent } from '../src/state/content';
import { ErrorBoundary } from '../src/ui/ErrorBoundary';
import { WhatsNewSheet } from '../src/ui/WhatsNewSheet';
import { useWhatsNew } from '../src/state/whatsNew';
import { APP_VERSION } from '../src/lib/config';
import { startWidgetSync } from '../src/state/widgets';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Initialise the clock store (installs the system today-provider).
  useClock();

  // Wire bundled content (Synaxarium + KJV scripture) into the domain.
  useEffect(() => {
    initContent();
  }, []);

  // Restore the persisted theme before first paint (gates the splash below).
  const palette = useTheme((s) => s.palette);
  const themeReady = useTheme((s) => s.ready);
  const loadTheme = useTheme((s) => s.load);
  const loadTextScale = useTextScale((s) => s.load);
  useEffect(() => {
    void loadTheme();
    void loadTextScale();
  }, [loadTheme, loadTextScale]);

  // Restore the session on first mount (auth.load also loads the active
  // account's rule + devotion data), then load notification config + reschedule.
  const loadAuth = useAuth((s) => s.load);
  useEffect(() => {
    void loadAuth().then(async () => {
      await useNotifications.getState().load();
      await useNotifications.getState().reschedule();
    });
  }, [loadAuth]);

  // Keep the iOS home-screen widgets in step with the rule and the date
  // (no-op off iOS and in Expo Go). Also re-reads the clock on foreground.
  useEffect(() => startWidgetSync(), []);

  // Decide whether this launch is the first after an update. Runs once; the
  // store writes the seen-marker on a first install so a new user never meets
  // a changelog for an app they have not used.
  useEffect(() => {
    void useWhatsNew.getState().check(APP_VERSION);
  }, []);

  const [fontsLoaded] = useFonts({
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    CormorantGaramond_500Medium_Italic,
    Spectral_400Regular,
    Spectral_500Medium,
    Spectral_600SemiBold,
    Spectral_400Regular_Italic,
    NewAthenaUnicode: require('../assets/fonts/NewAthenaUnicode.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded && themeReady) void SplashScreen.hideAsync();
  }, [fontsLoaded, themeReady]);

  if (!fontsLoaded || !themeReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.bg }}>
      <SafeAreaProvider>
        <StatusBar style={palette.barStyle} />
        <ErrorBoundary>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="practice" options={{ presentation: 'card' }} />
          </Stack>
          <WhatsNewSheet />
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
