import type { Item } from '@codex/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { Db } from '../data/db';
import { listMastered } from '../data/masteryStore';
import { getMasterableItems, getPrimePartChances, getPrimeRelicParts } from '../data/toolsRepo';
import { useQuery, type QueryState } from '../data/useQuery';
import { rankPrimes, rankRelics, type RelicPick } from './mastery';

/**
 * The relics ranked for mastery (see `rankRelics`), from the items not yet mastered. Relics not
 * vaulted count, all relics with `includeVaulted`, those Varzia sells (`varzia`: game IDs) and
 * those the player owns (`owned`: relic ids).
 */
export function useRelicPicks(
  db: Db | null,
  items: Item[],
  mastered: ReadonlySet<string>,
  includeVaulted: boolean,
  varzia: readonly string[],
  owned: readonly string[],
): QueryState<RelicPick[]> {
  // Stays loading while `db` is null.
  const data = useQuery(
    db ? `mastery-relics:${includeVaulted}:${varzia.join(',')}:${owned.join(',')}` : null,
    async () => ({
      chances: await getPrimePartChances(db!, { includeVaulted, varzia, owned }),
      parts: await getPrimeRelicParts(db!, { includeVaulted, varzia, owned }),
    }),
  );
  return useMemo(
    () =>
      data.status === 'ready'
        ? {
            status: 'ready',
            data: rankRelics(rankPrimes(items, data.data.chances, mastered), data.data.parts),
          }
        : data,
    [data, items, mastered],
  );
}

/**
 * The masterable items and the ids marked mastered, for screens other than the Mastery tracker.
 * The marks are read again each time the screen comes into focus, so changes made there show.
 */
export function useMasteryState(
  db: Db | null,
  gameId: string,
): { items: Item[]; mastered: ReadonlySet<string> } | null {
  const items = useQuery(db ? 'mastery-items' : null, () => getMasterableItems(db!));
  const [ids, setIds] = useState<string[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void listMastered(gameId).then((next) => live && setIds(next));
      return () => {
        live = false;
      };
    }, [gameId]),
  );
  const mastered = useMemo(() => new Set(ids ?? []), [ids]);
  if (items.status !== 'ready' || !ids) return null;
  return { items: items.data, mastered };
}
