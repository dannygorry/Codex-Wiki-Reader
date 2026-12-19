import type { Item } from '@codex/shared';

export type StatKey =
  | 'damage'
  | 'criticalChance'
  | 'criticalMultiplier'
  | 'statusChance'
  | 'fireRate'
  | 'multishot'
  | 'magazine'
  | 'reload'
  | 'heat'
  | 'cold'
  | 'electricity'
  | 'toxin'
  | 'health'
  | 'shield'
  | 'armor'
  | 'energy'
  | 'abilityStrength'
  | 'abilityDuration'
  | 'abilityEfficiency'
  | 'abilityRange'
  | 'sprintSpeed';

/** A mod as the builder needs it. `levels[r]` is the list of effect lines at rank `r`. */
export interface ModInfo {
  itemId: string;
  name: string;
  /** "madurai", "naramon", ... or "" when the mod has none. */
  polarity: string;
  /** Drain at rank 0. Negative for auras, which add capacity instead. */
  baseDrain: number;
  /** Highest rank. */
  fusionLimit: number;
  /** What it fits: "Rifle", "Shotgun", "WARFRAME", "AURA", ... */
  compat: string;
  type: string;
  isAugment: boolean;
  levels: string[][];
}

/** What a mod does at one rank: summed plain bonuses, and the lines that are not plain bonuses. */
export interface ModEffects {
  percent: Partial<Record<StatKey, number>>;
  text: string[];
}

// The labels WFCD uses (checked against every mod's last-rank lines). Anything else is shown as text.
const LABELS: Record<string, StatKey> = {
  damage: 'damage',
  'melee damage': 'damage',
  'critical chance': 'criticalChance',
  'critical damage': 'criticalMultiplier',
  'status chance': 'statusChance',
  'fire rate': 'fireRate',
  'fire rate (x2 for bows)': 'fireRate',
  'attack speed': 'fireRate',
  multishot: 'multishot',
  'magazine capacity': 'magazine',
  'reload speed': 'reload',
  heat: 'heat',
  'heat damage': 'heat',
  cold: 'cold',
  'cold damage': 'cold',
  electricity: 'electricity',
  'electricity damage': 'electricity',
  toxin: 'toxin',
  'toxin damage': 'toxin',
  health: 'health',
  'shield capacity': 'shield',
  armor: 'armor',
  'energy max': 'energy',
  'ability strength': 'abilityStrength',
  'ability duration': 'abilityDuration',
  'ability efficiency': 'abilityEfficiency',
  'ability range': 'abilityRange',
  'sprint speed': 'sprintSpeed',
};

const PLAIN_LINE = /^([+-]\d+(?:\.\d+)?)%\s+(.+)$/;

/** WFCD lines hold markup ("<DT_FIRE_COLOR>Heat") and literal "\n" breaks. */
const cleanLine = (line: string) =>
  line
    .replace(/\\n/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** "+30% Damage" → damage +30. Conditional lines and stats we do not model give null. */
export function parseModLine(line: string): { key: StatKey; percent: number } | null {
  const m = PLAIN_LINE.exec(cleanLine(line));
  if (!m) return null;
  const key = LABELS[m[2]!.trim().toLowerCase()];
  return key ? { key, percent: Number(m[1]) } : null;
}

export function modEffects(mod: ModInfo, rank: number): ModEffects {
  const out: ModEffects = { percent: {}, text: [] };
  if (!mod.levels.length) return out;
  const level = mod.levels[Math.min(Math.max(Math.trunc(rank) || 0, 0), mod.levels.length - 1)]!;
  for (const line of level) {
    const parsed = parseModLine(line);
    if (parsed) out.percent[parsed.key] = (out.percent[parsed.key] ?? 0) + parsed.percent;
    else if (cleanLine(line)) out.text.push(cleanLine(line));
  }
  return out;
}

const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** The mod fields of an item from the "mods" category, or null for any other item. */
export function toModInfo(item: Item): ModInfo | null {
  const raw = item.stats.levelStats;
  if (typeof raw !== 'string') return null;
  let levels: string[][];
  try {
    levels = JSON.parse(raw) as string[][];
  } catch {
    return null;
  }
  if (!Array.isArray(levels)) return null;
  return {
    itemId: item.id,
    name: item.name,
    polarity: str(item.stats.polarity),
    baseDrain: num(item.stats.baseDrain, 0),
    fusionLimit: num(item.stats.fusionLimit, item.maxRank ?? 0),
    compat: str(item.stats.compatName),
    type: item.type,
    isAugment: item.stats.isAugment === true,
    levels,
  };
}
