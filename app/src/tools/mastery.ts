import type { Item } from '@codex/shared';

/** The highest rank that earns mastery points toward Mastery Rank. */
const POINT_RANK_CAP = 30;

/** Mastery points for each rank gained: 200 for Warframes, 100 for every other weapon or gear. */
const pointsPerRank = (categoryId: string): number => (categoryId === 'warframes' ? 200 : 100);

/** Mastery points an item gives once fully ranked. Ranks above 30 do not count. */
export function masteryPoints(categoryId: string, maxRank: number | null): number {
  return pointsPerRank(categoryId) * Math.min(maxRank ?? 0, POINT_RANK_CAP);
}

const itemPoints = (item: Item): number => masteryPoints(item.categoryId, item.maxRank);

export interface MasteryProgress {
  done: number;
  total: number;
  points: number;
  totalPoints: number;
}

/** How much of `items` is mastered. Ids in `mastered` that are not in `items` are ignored. */
export function progress(items: Item[], mastered: ReadonlySet<string>): MasteryProgress {
  const result: MasteryProgress = { done: 0, total: items.length, points: 0, totalPoints: 0 };
  for (const item of items) {
    const points = itemPoints(item);
    result.totalPoints += points;
    if (mastered.has(item.id)) {
      result.done += 1;
      result.points += points;
    }
  }
  return result;
}

/** The best Intact chance (a percentage) of one part of a Prime item; null when no allowed relic drops it. */
export interface PartChance {
  parentItemId: string;
  partName: string;
  chance: number | null;
}

export interface PrimePlan {
  item: Item;
  points: number;
  parts: { name: string; chance: number }[];
  /** Expected relics opened to get every part, each from its own best relic. */
  cost: number;
  /** Mastery points per expected relic opened. */
  efficiency: number;
}

const isPrime = (name: string): boolean => / Prime( |$)/.test(name);

/**
 * The unmastered Prime items worth farming, best mastery points per expected relic first.
 * Items with a part no allowed relic drops, or a part with no chance, are left out: their
 * cost is unknown, and leaving the part out would make the item look cheaper than it is.
 */
export function rankPrimes(
  items: Item[],
  parts: PartChance[],
  mastered: ReadonlySet<string>,
): PrimePlan[] {
  const byParent = new Map<string, PartChance[]>();
  for (const part of parts) {
    byParent.set(part.parentItemId, [...(byParent.get(part.parentItemId) ?? []), part]);
  }
  const plans: PrimePlan[] = [];
  for (const item of items) {
    const own = byParent.get(item.id);
    if (!own?.length || mastered.has(item.id) || !isPrime(item.name)) continue;
    const known = own.flatMap((p) =>
      p.chance !== null && p.chance > 0 ? [{ name: p.partName, chance: p.chance }] : [],
    );
    if (known.length !== own.length) continue;
    const cost = known.reduce((sum, p) => sum + 100 / p.chance, 0);
    const points = itemPoints(item);
    plans.push({ item, points, parts: known, cost, efficiency: points / cost });
  }
  return plans.sort(
    (a, b) => b.efficiency - a.efficiency || a.item.name.localeCompare(b.item.name),
  );
}
