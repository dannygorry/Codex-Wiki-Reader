import { Stack } from 'expo-router';
import { useColors } from '../../../theme';
import { stackScreenOptions } from '../../../theme/navigation';

/** Article and list screens open above the game's tab bar. */
export default function GameLayout() {
  const colors = useColors();
  return (
    <Stack screenOptions={stackScreenOptions(colors)}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sections" options={{ title: 'All sections' }} />
      <Stack.Screen name="fissures" options={{ title: 'Fissures' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance' }} />
    </Stack>
  );
}
