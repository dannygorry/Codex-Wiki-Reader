import type { Refinement } from '@codex/shared';

export const REFINEMENTS: Refinement[] = ['intact', 'exceptional', 'flawless', 'radiant'];

export const refinementLabel = (r: Refinement): string => r.charAt(0).toUpperCase() + r.slice(1);

/** A relic that drops a part, at one refinement. `chance` is a percentage. */
export interface RelicHit {
  relicId: string;
  name: string;
  era: string;
  vaulted: boolean;
  itemName: string;
  rarity: string;
  chance: number;
}

/** 25.33 → "25.33%", 11 → "11%". */
export const formatChance = (chance: number): string => `${Math.round(chance * 100) / 100}%`;
