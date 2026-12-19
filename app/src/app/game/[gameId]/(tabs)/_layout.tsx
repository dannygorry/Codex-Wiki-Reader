import { Ionicons } from '@expo/vector-icons';
import { Tabs, useLocalSearchParams, useRouter } from 'expo-router';
import { GameIdContext } from '../../../../data/GameIdContext';
import { colors, fonts } from '../../../../theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (name: IconName) =>
  ({ color, size }: { color: unknown; size: number }) => (
    <Ionicons name={name} color={color as string} size={size} />
  );

export default function GameTabs() {
  const router = useRouter();
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  return (
    <GameIdContext.Provider value={gameId}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Browse', tabBarIcon: icon('compass-outline') }}
        />
        <Tabs.Screen
          name="search"
          options={{ title: 'Search', tabBarIcon: icon('search-outline') }}
        />
        <Tabs.Screen
          name="tools"
          options={{ title: 'Tools', tabBarIcon: icon('construct-outline') }}
        />
        <Tabs.Screen
          name="saved"
          options={{ title: 'Saved', tabBarIcon: icon('bookmark-outline') }}
        />
        <Tabs.Screen
          name="games"
          options={{ title: 'Games', tabBarIcon: icon('grid-outline') }}
          listeners={{
            // "Games" goes back to Home rather than showing a screen of its own.
            tabPress: (e) => {
              e.preventDefault();
              router.dismissTo('/');
            },
          }}
        />
      </Tabs>
    </GameIdContext.Provider>
  );
}
