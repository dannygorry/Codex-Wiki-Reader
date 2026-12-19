import type { Item } from '@codex/shared';
import {
  BASE_CAPACITY,
  capacity,
  moddedStats,
  slotDrain,
  type Build,
  type BuildSlot,
} from './modBuild';
import type { ModInfo } from './modStats';

const mod = (extra: Partial<ModInfo> = {}, levels: string[][] = []): ModInfo => ({
  itemId: '/m',
  name: 'Mod',
  polarity: 'madurai',
  baseDrain: 4,
  fusionLimit: 10,
  compat: 'Rifle',
  type: 'Primary Mod',
  isAugment: false,
  levels,
  ...extra,
});

const slot = (m: ModInfo | null, rank = 0, slotPolarity: string | null = null): BuildSlot => ({
  mod: m,
  rank,
  slotPolarity,
});

const build = (slots: BuildSlot[], extra: Partial<Build> = {}): Build => ({
  slots,
  aura: null,
  reactor: false,
  ...extra,
});

// Rules below come from the wiki pages in the bundle:
// "Polarity": a matching slot cuts the cost by 50%, rounded up; a different polarity raises it by 25%, rounded up.
// "Polarity" / "Aura": an Aura gives its drain as bonus capacity; double with a matching polarity;
//   80% of it, rounded down, with a different polarity (drain 5 gives 4, drain 9 gives 7).
// "Orokin Reactor": doubles mod capacity; a rank 30 item has 30, so 60 with a reactor.

describe('slotDrain', () => {
  it('starts at the base drain and adds 1 per rank', () => {
    expect(slotDrain(mod({ baseDrain: 4 }), 0, null)).toBe(4);
    expect(slotDrain(mod({ baseDrain: 4 }), 6, null)).toBe(10);
  });

  it('stops growing at the highest rank, and ignores a rank below zero', () => {
    expect(slotDrain(mod({ baseDrain: 4, fusionLimit: 10 }), 99, null)).toBe(14);
    expect(slotDrain(mod({ baseDrain: 4 }), -2, null)).toBe(4);
  });

  it('halves the drain, rounded up, in a slot with the same polarity', () => {
    expect(slotDrain(mod({ baseDrain: 4 }), 6, 'madurai')).toBe(5); // 10 / 2
    expect(slotDrain(mod({ baseDrain: 4 }), 5, 'madurai')).toBe(5); // 9 / 2 = 4.5 -> 5
  });

  it('adds 25%, rounded up, in a slot with another polarity', () => {
    expect(slotDrain(mod({ baseDrain: 4 }), 6, 'naramon')).toBe(13); // 12.5 -> 13
    expect(slotDrain(mod({ baseDrain: 4 }), 4, 'naramon')).toBe(10); // 10
  });

  it('counts a mod with no polarity as a mismatch in a polarized slot', () => {
    expect(slotDrain(mod({ baseDrain: 4, polarity: '' }), 0, 'madurai')).toBe(5);
    expect(slotDrain(mod({ baseDrain: 4, polarity: 'universal' }), 0, 'madurai')).toBe(5);
  });

  it('treats an any-polarity slot as a match for every polarity but umbra', () => {
    expect(slotDrain(mod({ baseDrain: 4 }), 0, 'any')).toBe(2);
    expect(slotDrain(mod({ baseDrain: 4, polarity: 'umbra' }), 0, 'any')).toBe(5);
  });

  it('gives an aura as negative drain: double when matching, 80% rounded down when not', () => {
    const aura = mod({ baseDrain: -2, fusionLimit: 5, polarity: 'naramon', compat: 'AURA' });
    expect(slotDrain(aura, 3, null)).toBe(-5);
    expect(slotDrain(aura, 3, 'naramon')).toBe(-10);
    expect(slotDrain(aura, 3, 'madurai')).toBe(-4); // 5 * 0.8
    expect(slotDrain(mod({ baseDrain: -2, fusionLimit: 9 }), 7, 'zenurik')).toBe(-7); // 9 * 0.8 = 7.2
  });
});

describe('capacity', () => {
  it('has 30 points with nothing in it', () => {
    expect(BASE_CAPACITY).toBe(30);
    expect(capacity(build([slot(null)]))).toEqual({ used: 0, available: 30, over: false });
  });

  it('adds up the drain of the mods, empty slots count nothing', () => {
    const b = build([slot(mod({ baseDrain: 4 }), 6), slot(mod({ baseDrain: 6 }), 0), slot(null)]);
    expect(capacity(b)).toEqual({ used: 16, available: 30, over: false });
  });

  it('doubles the capacity with a reactor', () => {
    expect(capacity(build([], { reactor: true })).available).toBe(60);
  });

  it('adds the bonus of the aura, after the reactor doubles the base', () => {
    const aura = mod({ baseDrain: -2, fusionLimit: 5, polarity: 'naramon', compat: 'AURA' });
    const b = build([], { aura: slot(aura, 3, 'naramon'), reactor: true });
    expect(capacity(b).available).toBe(70);
  });

  it('is over only when the drain is larger than the capacity', () => {
    const exact = build([slot(mod({ baseDrain: 30, fusionLimit: 0 }))]);
    expect(capacity(exact)).toEqual({ used: 30, available: 30, over: false });
    const over = build([slot(mod({ baseDrain: 31, fusionLimit: 0 }))]);
    expect(capacity(over)).toEqual({ used: 31, available: 30, over: true });
  });

  it('counts a negative-drain mod put in a normal slot as nothing, not as free capacity', () => {
    const b = build([slot(mod({ baseDrain: -2 }), 3)]);
    expect(capacity(b).used).toBe(0);
  });
});

describe('moddedStats', () => {
  const base: Item['stats'] = {
    totalDamage: 30,
    criticalChance: 0.12,
    criticalMultiplier: 1.6,
    procChance: 0.1,
    fireRate: 8,
    multishot: 1,
    magazineSize: 45,
    reloadTime: 2,
  };
  const row = (rows: { label: string }[], label: string) =>
    rows.find((r) => r.label === label) as { label: string; base: number; modded: number };

  it('leaves every number as it is for an empty build', () => {
    const { rows, text } = moddedStats(base, build([slot(null)]));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.modded === r.base)).toBe(true);
    expect(text).toEqual([]);
  });

  it('applies +60% Damage to total damage', () => {
    const m = mod({}, [['+60% Damage']]);
    expect(row(moddedStats(base, build([slot(m)])).rows, 'Total damage').modded).toBeCloseTo(48);
  });

  it('applies +90% Critical Chance as a multiple of the base chance', () => {
    const m = mod({}, [['+90% Critical Chance']]);
    expect(row(moddedStats(base, build([slot(m)])).rows, 'Critical chance').modded).toBeCloseTo(
      0.12 * 1.9,
    );
  });

  it('divides the reload time by the reload speed bonus', () => {
    const m = mod({}, [['+100% Reload Speed']]);
    expect(row(moddedStats(base, build([slot(m)])).rows, 'Reload').modded).toBeCloseTo(1);
  });

  it('adds the bonuses of several mods, and uses the rank of each', () => {
    const a = mod({}, [['+15% Damage'], ['+30% Damage']]);
    const b = mod({}, [['+10% Damage']]);
    const rows = moddedStats(base, build([slot(a, 1), slot(b)])).rows;
    expect(row(rows, 'Total damage').modded).toBeCloseTo(30 * 1.4);
  });

  it('adds an element row worth a share of the base damage', () => {
    const m = mod({}, [['+90% <DT_FIRE_COLOR>Heat']]);
    const heat = row(moddedStats(base, build([slot(m)])).rows, 'Heat damage');
    expect(heat.base).toBe(0);
    expect(heat.modded).toBeCloseTo(27);
  });

  it('lists conditional effects as text and changes no number for them', () => {
    const m = mod({ name: 'Blood Rush' }, [['On Kill: +30% Critical Chance for 10s']]);
    const { rows, text } = moddedStats(base, build([slot(m)]));
    expect(text).toEqual(['Blood Rush: On Kill: +30% Critical Chance for 10s']);
    expect(row(rows, 'Critical chance').modded).toBe(0.12);
  });

  it('leaves out a stat the item does not have', () => {
    const m = mod({}, [['+60% Damage', '+40% Health']]);
    const { rows } = moddedStats({ totalDamage: 30 }, build([slot(m)]));
    expect(rows.map((r) => r.label)).toEqual(['Total damage']);
  });

  it('shows ability stats from 100% when a mod changes them', () => {
    const m = mod({ compat: 'WARFRAME' }, [['+30% Ability Strength']]);
    const rows = moddedStats({ health: 300 }, build([slot(m)])).rows;
    expect(row(rows, 'Ability strength')).toEqual({
      label: 'Ability strength',
      base: 100,
      modded: 130,
    });
  });

  it('never produces NaN', () => {
    const m = mod({}, [['+60% Damage', '+50% Reload Speed']]);
    const { rows } = moddedStats({ totalDamage: Number.NaN, reloadTime: 0 }, build([slot(m)]));
    expect(JSON.stringify(rows)).not.toMatch(/NaN|null/);
  });
});
