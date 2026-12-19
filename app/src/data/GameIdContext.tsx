import { createContext, useContext } from 'react';

/**
 * The game whose tabs are showing. The tab layout reads it from the URL and
 * provides it here, because a tab opened from the tab bar does not get the
 * `gameId` route param itself.
 */
export const GameIdContext = createContext<string | null>(null);

export function useTabGameId(): string {
  const gameId = useContext(GameIdContext);
  if (gameId === null) throw new Error('useTabGameId must be used inside the game tabs');
  return gameId;
}
