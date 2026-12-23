import type { Item } from '@codex/shared';
import type { Db } from '../data/db';
import { splitRelicName } from '../tools/eras';
import type { RelicPick } from '../tools/mastery';
import { useMasteryState, useRelicPicks } from '../tools/useRelicPicks';
import { useVarziaRelics } from './useWorldState';

const NO_ITEMS: Item[] = [];
const NO_MARKS: ReadonlySet<string> = new Set();

/** How many of the best relics decide which fissure eras count as "yours". */
const TOP = 5;

export interface YourRelics {
  /** Best relics to open for mastery (not vaulted, or sold by Varzia), best first; empty until ready. */
  picks: RelicPick[];
  /** Eras of the top five picks, for marking fissures. */
  eras: ReadonlySet<string>;
  mastery: ReturnType<typeof useMasteryState>;
}

export function useYourRelics(db: Db | null, gameId: string): YourRelics {
  const mastery = useMasteryState(db, gameId);
  const varzia = useVarziaRelics();
  const result = useRelicPicks(
    mastery ? db : null,
    mastery?.items ?? NO_ITEMS,
    mastery?.mastered ?? NO_MARKS,
    false,
    varzia,
  );
  const picks = result.status === 'ready' ? result.data : [];
  const eras = new Set(picks.slice(0, TOP).map((p) => splitRelicName(p.name).era));
  return { picks, eras, mastery };
}
