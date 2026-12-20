import { Stack } from 'expo-router';
import { stackScreenOptions } from '../../../theme/navigation';

/** Article and list screens open above the game's tab bar. */
export default function GameLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sections" options={{ title: 'All sections' }} />
      <Stack.Screen name="fissures" options={{ title: 'Fissures' }} />
    </Stack>
  );
}
