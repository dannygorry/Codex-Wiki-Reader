import type { Item } from '@codex/shared';
import type { OwnedRelics } from '../data/ownedStore';

/**
 * The highest rank that earns mastery points. Kuva, Tenet and Coda weapons, the Paracesis and
 * Necramechs rank to 40 with Forma, and those extra ranks earn points like the others.
 */
const POINT_RANK_CAP = 40;

/** Categories that earn 200 points a rank; weapons, Amps, Zaws and Kitguns earn 100. */
const DOUBLE_POINT_CATEGORIES = new Set([
  'warframes',
  'companions',
  'sentinels',
  'archwings',
  'necramechs',
  'k-drives',
]);

const pointsPerRank = (categoryId: string): number =>
  DOUBLE_POINT_CATEGORIES.has(categoryId) ? 200 : 100;

/** Mastery points an item gives once fully ranked. */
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

/** One Prime part a relic drops, with its Intact chance (a percentage). */
export interface RelicPart {
  relicId: string;
  name: string;
  vaulted: boolean;
  /** Varzia sells it now. */
  varzia: boolean;
  parentItemId: string;
  chance: number;
}

/** A relic worth opening for mastery. */
export interface RelicPick {
  relicId: string;
  name: string;
  vaulted: boolean;
  /** Varzia sells it now. */
  varzia: boolean;
  /** Mastery points one opening is expected to bring toward unmastered items. */
  score: number;
  /** The unmastered items it drops parts for, by name. */
  items: Item[];
}

/**
 * Relics ranked by the mastery they are expected to bring per opening. Each part of a planned
 * item is worth an equal share of the item's points; a relic's score is the sum, over its parts
 * of planned items, of that share times the part's chance. Only items in `plans` count, so
 * mastered items and items that cannot be completed with the allowed relics add nothing.
 */
export function rankRelics(plans: PrimePlan[], parts: RelicPart[]): RelicPick[] {
  const byItem = new Map(plans.map((p) => [p.item.id, p]));
  const picks = new Map<string, RelicPick & { helps: Map<string, Item> }>();
  for (const part of parts) {
    const plan = byItem.get(part.parentItemId);
    if (!plan) continue;
    const pick = picks.get(part.relicId) ?? {
      relicId: part.relicId,
      name: part.name,
      vaulted: part.vaulted,
      varzia: part.varzia,
      score: 0,
      items: [],
      helps: new Map<string, Item>(),
    };
    pick.score += (part.chance / 100) * (plan.points / plan.parts.length);
    pick.helps.set(plan.item.id, plan.item);
    picks.set(part.relicId, pick);
  }
  return [...picks.values()]
    .map(({ helps, ...pick }) => ({
      ...pick,
      items: [...helps.values()].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/**
 * Splits ranked picks into the relics the player owns (a count above 0) and the rest, each
 * group in the order given. Owning a relic does not change its score.
 */
export function splitByOwned(
  picks: RelicPick[],
  owned: OwnedRelics,
): { fromOwned: RelicPick[]; farmNext: RelicPick[] } {
  const fromOwned: RelicPick[] = [];
  const farmNext: RelicPick[] = [];
  for (const pick of picks) ((owned[pick.relicId] ?? 0) > 0 ? fromOwned : farmNext).push(pick);
  return { fromOwned, farmNext };
}
