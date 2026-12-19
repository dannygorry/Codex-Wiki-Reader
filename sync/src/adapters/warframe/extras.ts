import type { Item, Refinement, Relic, RelicReward } from '@codex/shared';

/** The subset of a @wfcd/items relic record that we read. One record per refinement level. */
export interface WfcdRelic {
  /** "Axi A1 Intact", "Axi A1 Radiant", ... */
  name: string;
  vaulted?: boolean;
  rewards?: { chance: number; rarity: string; item: { name: string } }[];
}

const REFINEMENT_SUFFIX = / (Intact|Exceptional|Flawless|Radiant)$/;

/** Prime items own relic parts ("Braton Prime" owns "Braton Prime Barrel"). */
function primeParentFinder(items: Item[]): (partName: string) => string | null {
  const primes = items
    .filter((i) => /\bPrime\b/.test(i.name))
    .sort((a, b) => b.name.length - a.name.length);
  const cache = new Map<string, string | null>();
  return (partName) => {
    if (!cache.has(partName)) {
      cache.set(partName, primes.find((p) => partName.startsWith(`${p.name} `))?.id ?? null);
    }
    return cache.get(partName)!;
  };
}

/**
 * Turns WFCD's one-record-per-refinement relics into one relic each, with its
 * rewards at every refinement. Records that are not relics of a known refinement are skipped.
 */
export function relicsFromWfcd(raw: WfcdRelic[], items: Item[]): Relic[] {
  const parentOf = primeParentFinder(items);
  const byId = new Map<string, Relic>();
  for (const entry of raw) {
    const suffix = REFINEMENT_SUFFIX.exec(entry.name);
    if (!suffix) continue;
    const id = entry.name.slice(0, suffix.index);
    const refinement = suffix[1]!.toLowerCase() as Refinement;
    let relic = byId.get(id);
    if (!relic) {
      relic = {
        id,
        gameId: 'warframe',
        name: id,
        era: id.split(' ')[0]!,
        vaulted: false,
        rewards: [],
      };
      byId.set(id, relic);
    }
    relic.vaulted ||= entry.vaulted === true;
    const seen = new Set(
      relic.rewards.filter((r) => r.refinement === refinement).map((r) => r.itemName),
    );
    for (const r of entry.rewards ?? []) {
      if (seen.has(r.item.name)) continue;
      seen.add(r.item.name);
      const reward: RelicReward = {
        relicId: id,
        refinement,
        itemName: r.item.name,
        parentItemId: parentOf(r.item.name),
        rarity: r.rarity as RelicReward['rarity'],
        chance: r.chance,
      };
      relic.rewards.push(reward);
    }
  }
  return [...byId.values()];
}
