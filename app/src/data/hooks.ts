import { useCallback } from 'react';
import type { Item } from '@codex/shared';
import { useBundles } from './BundleProvider';
import { getItemsByIds } from './repo';
import { useQuery, type QueryState } from './useQuery';
import { useUserData } from './UserDataProvider';
import { isSaved, setSaved, type ItemRef } from './userRepo';

/** An item from a game bundle, with the game it belongs to. */
export interface GameItem {
  gameId: string;
  gameName: string;
  item: Item;
}

/**
 * Resolves user-data references (saved, history) to items, across all
 * bundles. References to items no longer in a bundle are skipped.
 */
export function useResolvedItems(
  key: string,
  load: () => Promise<ItemRef[]>,
): QueryState<GameItem[]> {
  const bundles = useBundles();
  const { db, version } = useUserData();
  const ready = bundles.status === 'ready' && db !== null;
  return useQuery(ready ? `${key}:${version}` : null, async () => {
    if (bundles.status !== 'ready') return [];
    const refs = await load();
    const out: GameItem[] = [];
    const byGame = new Map<string, string[]>();
    for (const r of refs) byGame.set(r.gameId, [...(byGame.get(r.gameId) ?? []), r.itemId]);
    const found = new Map<string, GameItem>();
    for (const [gameId, ids] of byGame) {
      const loaded = bundles.games[gameId];
      if (!loaded) continue;
      for (const item of await getItemsByIds(loaded.db, ids)) {
        found.set(`${gameId}|${item.id}`, { gameId, gameName: loaded.game.name, item });
      }
    }
    for (const r of refs) {
      const hit = found.get(`${r.gameId}|${r.itemId}`);
      if (hit) out.push(hit);
    }
    return out;
  });
}

/** Whether an item is saved, and a toggle for it. */
export function useSavedToggle(ref: ItemRef): { saved: boolean; toggle: () => void } {
  const { db, version, write } = useUserData();
  const state = useQuery(db ? `saved:${ref.gameId}:${ref.itemId}:${version}` : null, () =>
    isSaved(db!, ref),
  );
  const saved = state.status === 'ready' && state.data;
  const toggle = useCallback(() => {
    void write((udb) => setSaved(udb, ref, !saved));
  }, [write, ref, saved]);
  return { saved, toggle };
}
