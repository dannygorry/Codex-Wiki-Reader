import { Cinzel_600SemiBold, Cinzel_700Bold } from '@expo-google-fonts/cinzel';
import {
  Inter_400Regular,
  Inter_400Regular_Italic,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_700Bold_Italic,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { TextSizeProvider } from '../components/TextSize';
import { BundleProvider } from '../data/BundleProvider';
import { UserDataProvider } from '../data/UserDataProvider';
import { useColors } from '../theme';
import { stackScreenOptions } from '../theme/navigation';
import { loadTheme } from '../theme/themeStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_700Bold_Italic,
    Cinzel_600SemiBold,
    Cinzel_700Bold,
  });
  const [themeReady, setThemeReady] = useState(false);
  const colors = useColors();

  useEffect(() => {
    loadTheme().finally(() => setThemeReady(true));
  }, []);

  const ready = (loaded || !!error) && themeReady;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <BundleProvider>
      <UserDataProvider>
        <TextSizeProvider>
          <StatusBar style={colors.statusBar} />
          <Stack screenOptions={stackScreenOptions(colors)}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="search" options={{ title: 'Search' }} />
            <Stack.Screen name="game/[gameId]" options={{ headerShown: false }} />
          </Stack>
        </TextSizeProvider>
      </UserDataProvider>
    </BundleProvider>
  );
}
