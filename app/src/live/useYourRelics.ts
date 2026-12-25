import type { Item } from '@codex/shared';
import type { Db } from '../data/db';
import { splitRelicName } from '../tools/eras';
import { ownedIds, type OwnedRelics } from '../data/ownedStore';
import { splitByOwned, type RelicPick } from '../tools/mastery';
import { useMemo } from 'react';
import { useOwnedRelics } from '../tools/useOwnedRelics';
import { useMasteryState, useRelicPicks } from '../tools/useRelicPicks';
import { useVarziaRelics } from './useWorldState';

const NO_ITEMS: Item[] = [];
const NO_MARKS: ReadonlySet<string> = new Set();
const NO_OWNED: OwnedRelics = {};

/** How many of the best relics decide which fissure eras count as "yours". */
const TOP = 5;

export interface YourRelics {
  /**
   * Best relics to open for mastery (not vaulted, sold by Varzia, or owned): the owned ones
   * first, then the rest, each best first. Empty until ready.
   */
  picks: RelicPick[];
  /** The relic counts the player entered; empty until loaded. */
  owned: OwnedRelics;
  /** Eras of the top five picks, for marking fissures. */
  eras: ReadonlySet<string>;
  mastery: ReturnType<typeof useMasteryState>;
}

export function useYourRelics(db: Db | null, gameId: string): YourRelics {
  const mastery = useMasteryState(db, gameId);
  const { owned } = useOwnedRelics(gameId);
  const ids = useMemo(() => ownedIds(owned ?? {}), [owned]);
  const varzia = useVarziaRelics();
  const result = useRelicPicks(
    mastery && owned ? db : null,
    mastery?.items ?? NO_ITEMS,
    mastery?.mastered ?? NO_MARKS,
    false,
    varzia,
    ids,
  );
  const picks = useMemo(() => {
    const groups = splitByOwned(result.status === 'ready' ? result.data : [], owned ?? {});
    return [...groups.fromOwned, ...groups.farmNext];
  }, [result, owned]);
  const eras = new Set(picks.slice(0, TOP).map((p) => splitRelicName(p.name).era));
  return { picks, eras, mastery, owned: owned ?? NO_OWNED };
}
