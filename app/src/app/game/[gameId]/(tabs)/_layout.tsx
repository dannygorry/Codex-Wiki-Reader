import { Ionicons } from '@expo/vector-icons';
import { Tabs, useLocalSearchParams } from 'expo-router';
import { GameIdContext } from '../../../../data/GameIdContext';
import { fonts, useColors } from '../../../../theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (name: IconName) =>
  ({ color, size }: { color: unknown; size: number }) => (
    <Ionicons name={name} color={color as string} size={size} />
  );

export default function GameTabs() {
  const colors = useColors();
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  return (
    <GameIdContext.Provider value={gameId}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: {
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.accent,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
        <Tabs.Screen
          name="mastery"
          options={{ title: 'Mastery', tabBarIcon: icon('ribbon-outline') }}
        />
        <Tabs.Screen
          name="database"
          options={{ title: 'Database', tabBarIcon: icon('library-outline') }}
        />
        <Tabs.Screen
          name="tools"
          options={{ title: 'Tools', tabBarIcon: icon('construct-outline') }}
        />
        <Tabs.Screen
          name="saved"
          options={{ title: 'Saved', tabBarIcon: icon('bookmark-outline') }}
        />
        {/* Search opens from the search boxes on Home and Database, not from the tab bar. */}
        <Tabs.Screen name="search" options={{ title: 'Search', href: null }} />
      </Tabs>
    </GameIdContext.Provider>
  );
}
