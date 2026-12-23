import type { Refinement } from '@codex/shared';

export const REFINEMENTS: Refinement[] = ['intact', 'exceptional', 'flawless', 'radiant'];

export const refinementLabel = (r: Refinement): string => r.charAt(0).toUpperCase() + r.slice(1);

/** A relic that drops a part, at one refinement. `chance` is a percentage. */
export interface RelicHit {
  relicId: string;
  name: string;
  era: string;
  vaulted: boolean;
  /** The game's ID for the Intact relic, to match Varzia's stock. */
  uniqueName: string | null;
  itemName: string;
  rarity: string;
  chance: number;
}

/** 25.33 → "25.33%", 11 → "11%". */
export const formatChance = (chance: number): string => `${Math.round(chance * 100) / 100}%`;

/** A relic ranked by how many wanted parts it holds. `score` is the sum of their chances. */
export interface RelicSuggestion {
  relicId: string;
  name: string;
  vaulted: boolean;
  parts: { itemName: string; rarity: string; chance: number }[];
  score: number;
}

/** More wanted parts first, then the higher combined chance, then the name. */
export function rankSuggestions(hits: RelicHit[]): RelicSuggestion[] {
  const byRelic = new Map<string, RelicSuggestion>();
  for (const h of hits) {
    const s = byRelic.get(h.relicId) ?? {
      relicId: h.relicId,
      name: h.name,
      vaulted: h.vaulted,
      parts: [],
      score: 0,
    };
    s.parts.push({ itemName: h.itemName, rarity: h.rarity, chance: h.chance });
    s.score = Math.round((s.score + h.chance) * 100) / 100;
    byRelic.set(h.relicId, s);
  }
  for (const s of byRelic.values()) s.parts.sort((a, b) => b.chance - a.chance);
  return [...byRelic.values()].sort(
    (a, b) => b.parts.length - a.parts.length || b.score - a.score || a.name.localeCompare(b.name),
  );
}
