import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { listOwned, setOwned, type OwnedRelics } from '../data/ownedStore';

export interface OwnedRelicsState {
  /** Null until loaded. */
  owned: OwnedRelics | null;
  /** Sets a relic's count on screen at once, then saves it; a failed save puts it back. */
  set: (relicId: string, count: number) => void;
  /** A save failed, and that relic has not been saved since. */
  failed: boolean;
}

/** The relic counts the player entered, read again each time the screen comes into focus. */
export function useOwnedRelics(gameId: string): OwnedRelicsState {
  const [owned, setOwnedState] = useState<OwnedRelics | null>(null);
  /** The relic whose save failed, until it saves or the screen comes back into focus. */
  const [failedId, setFailedId] = useState<string | null>(null);
  const current = useRef<OwnedRelics | null>(null);
  const show = useCallback((next: OwnedRelics) => {
    current.current = next;
    setOwnedState(next);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setFailedId(null);
      void listOwned(gameId).then((next) => live && show(next));
      return () => {
        live = false;
      };
    }, [gameId, show]),
  );

  const set = useCallback(
    (relicId: string, count: number) => {
      const { [relicId]: _old, ...rest } = current.current ?? {};
      show(count > 0 ? { ...rest, [relicId]: count } : rest);
      // On success the screen already shows the change; showing each save's result instead would
      // flicker back during quick taps. On failure the store decides, after any later saves, so
      // those are not undone with it.
      setOwned(gameId, relicId, count).then(
        () => setFailedId((id) => (id === relicId ? null : id)),
        () => {
          setFailedId(relicId);
          void listOwned(gameId).then(show);
        },
      );
    },
    [gameId, show],
  );

  return { owned, set, failed: failedId !== null };
}
