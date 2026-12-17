import {
  Inter_400Regular,
  Inter_400Regular_Italic,
  Inter_500Medium,
  Inter_700Bold,
  Inter_700Bold_Italic,
} from '@expo-google-fonts/inter';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { TextSizeProvider } from '../components/TextSize';
import { BundleProvider } from '../data/BundleProvider';
import { UserDataProvider } from '../data/UserDataProvider';
import { stackScreenOptions } from '../theme/navigation';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_500Medium,
    Inter_700Bold,
    Inter_700Bold_Italic,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <BundleProvider>
      <UserDataProvider>
        <TextSizeProvider>
          <StatusBar style="light" />
          <Stack screenOptions={stackScreenOptions}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="search" options={{ title: 'Search' }} />
            <Stack.Screen name="game/[gameId]" options={{ headerShown: false }} />
          </Stack>
        </TextSizeProvider>
      </UserDataProvider>
    </BundleProvider>
  );
}
