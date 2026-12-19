import type { Item } from '@codex/shared';
import { modEffects, type ModInfo, type StatKey } from './modStats';
import type { StatUnit } from './statFormat';

/** Mod capacity of an item at its highest rank ("Orokin Reactor" page: 30, or 60 with a reactor). */
export const BASE_CAPACITY = 30;

export interface BuildSlot {
  mod: ModInfo | null;
  rank: number;
  /** The polarity of the slot ("madurai", ..., "any"), or null when it has none. */
  slotPolarity: string | null;
}

export interface Build {
  slots: BuildSlot[];
  aura: BuildSlot | null;
  /** An Orokin Reactor (or Catalyst) doubles the capacity. */
  reactor: boolean;
}

const clampRank = (mod: ModInfo, rank: number) =>
  Math.min(Math.max(Math.trunc(rank) || 0, 0), mod.fusionLimit);

/** "any" (Omni) fits every polarity except umbra. */
const matches = (mod: ModInfo, slotPolarity: string) =>
  slotPolarity === 'any' ? mod.polarity !== 'umbra' : mod.polarity === slotPolarity;

/**
 * The capacity a mod uses in a slot. An aura (negative base drain) gives capacity instead,
 * so its result is negative. Integer arithmetic keeps 25% and 80% free of rounding error.
 */
export function slotDrain(mod: ModInfo, rank: number, slotPolarity: string | null): number {
  const drain = Math.abs(mod.baseDrain) + clampRank(mod, rank);
  if (mod.baseDrain < 0) {
    if (slotPolarity === null) return -drain;
    return matches(mod, slotPolarity) ? -drain * 2 : -Math.floor((drain * 4) / 5);
  }
  if (slotPolarity === null) return drain;
  return matches(mod, slotPolarity) ? Math.ceil(drain / 2) : Math.ceil((drain * 5) / 4);
}

export function capacity(build: Build): { used: number; available: number; over: boolean } {
  let used = 0;
  for (const s of build.slots) {
    // Auras belong in the aura slot; in a normal slot one would add free capacity.
    if (s.mod && s.mod.baseDrain >= 0) used += slotDrain(s.mod, s.rank, s.slotPolarity);
  }
  const auraBonus =
    build.aura?.mod && build.aura.mod.baseDrain < 0
      ? -slotDrain(build.aura.mod, build.aura.rank, build.aura.slotPolarity)
      : 0;
  const available = BASE_CAPACITY * (build.reactor ? 2 : 1) + auraBonus;
  return { used, available, over: used > available };
}

interface StatRow {
  /** The key in `Item['stats']`. */
  base: string;
  label: string;
  key: StatKey;
  unit: StatUnit;
  /** Reload time shrinks as reload speed grows. */
  inverse?: boolean;
}

const STAT_ROWS: StatRow[] = [
  { base: 'totalDamage', label: 'Total damage', key: 'damage', unit: 'number' },
  { base: 'criticalChance', label: 'Critical chance', key: 'criticalChance', unit: 'percent' },
  {
    base: 'criticalMultiplier',
    label: 'Critical multiplier',
    key: 'criticalMultiplier',
    unit: 'multiplier',
  },
  { base: 'procChance', label: 'Status chance', key: 'statusChance', unit: 'percent' },
  { base: 'fireRate', label: 'Fire rate', key: 'fireRate', unit: 'number' },
  { base: 'multishot', label: 'Multishot', key: 'multishot', unit: 'number' },
  { base: 'magazineSize', label: 'Magazine', key: 'magazine', unit: 'number' },
  { base: 'reloadTime', label: 'Reload', key: 'reload', unit: 'seconds', inverse: true },
  { base: 'health', label: 'Health', key: 'health', unit: 'number' },
  { base: 'shield', label: 'Shield', key: 'shield', unit: 'number' },
  { base: 'armor', label: 'Armor', key: 'armor', unit: 'number' },
  { base: 'power', label: 'Energy', key: 'energy', unit: 'number' },
  { base: 'sprintSpeed', label: 'Sprint speed', key: 'sprintSpeed', unit: 'number' },
];

const ELEMENTS: { key: StatKey; label: string }[] = [
  { key: 'heat', label: 'Heat damage' },
  { key: 'cold', label: 'Cold damage' },
  { key: 'electricity', label: 'Electricity damage' },
  { key: 'toxin', label: 'Toxin damage' },
];

/** Ability stats start at 100%. */
const ABILITIES: { key: StatKey; label: string }[] = [
  { key: 'abilityStrength', label: 'Ability strength' },
  { key: 'abilityDuration', label: 'Ability duration' },
  { key: 'abilityEfficiency', label: 'Ability efficiency' },
  { key: 'abilityRange', label: 'Ability range' },
];

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** One line of the build's stat table; `unit` says how to write both numbers. */
export interface ModdedRow {
  label: string;
  base: number;
  modded: number;
  unit: StatUnit;
}

/**
 * The stats of an item with a build's mods applied. Bonuses add up; conditional
 * effects are only listed. Element combination and per-enemy bonuses are not modelled.
 */
export function moddedStats(
  base: Item['stats'],
  build: Build,
): { rows: ModdedRow[]; text: string[] } {
  const percent: Partial<Record<StatKey, number>> = {};
  const text: string[] = [];
  for (const s of [...build.slots, ...(build.aura ? [build.aura] : [])]) {
    if (!s.mod) continue;
    const fx = modEffects(s.mod, clampRank(s.mod, s.rank));
    for (const [k, v] of Object.entries(fx.percent) as [StatKey, number][])
      percent[k] = (percent[k] ?? 0) + v;
    text.push(...fx.text.map((line) => `${s.mod!.name}: ${line}`));
  }

  const rows: ModdedRow[] = [];
  for (const spec of STAT_ROWS) {
    const value = base[spec.base];
    if (!finite(value)) continue;
    const factor = Math.max(1 + (percent[spec.key] ?? 0) / 100, 0);
    const modded = spec.inverse ? (factor > 0 ? value / factor : value) : value * factor;
    rows.push({ label: spec.label, base: value, modded, unit: spec.unit });
  }
  const damage = base.totalDamage;
  if (finite(damage)) {
    for (const e of ELEMENTS) {
      const p = percent[e.key];
      if (p) rows.push({ label: e.label, base: 0, modded: (damage * p) / 100, unit: 'number' });
    }
  }
  for (const a of ABILITIES) {
    const p = percent[a.key];
    if (p) rows.push({ label: a.label, base: 100, modded: 100 + p, unit: 'number' });
  }
  return { rows, text };
}
