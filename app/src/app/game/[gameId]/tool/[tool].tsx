import { Stack, useLocalSearchParams } from 'expo-router';
import { MessageView } from '../../../../components/StateView';
import { TOOLS } from '../../../../tools/registry';

/** Opens one tool from the registry, under the game's tab bar. */
export default function ToolScreen() {
  const { gameId, tool } = useLocalSearchParams<{ gameId: string; tool: string }>();
  const def = TOOLS.find((t) => t.id === tool);
  if (!def) return <MessageView title="Tool not found" />;
  return (
    <>
      <Stack.Screen options={{ title: def.title }} />
      <def.Screen gameId={gameId} />
    </>
  );
}
