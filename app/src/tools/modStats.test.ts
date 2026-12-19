import type { Item } from '@codex/shared';
import { modEffects, parseModLine, toModInfo, type ModInfo } from './modStats';

const mod = (levels: string[][], extra: Partial<ModInfo> = {}): ModInfo => ({
  itemId: '/m',
  name: 'Test Mod',
  polarity: 'madurai',
  baseDrain: 4,
  fusionLimit: levels.length - 1,
  compat: 'Rifle',
  type: 'Primary Mod',
  isAugment: false,
  levels,
  ...extra,
});

describe('parseModLine', () => {
  it('reads a plain bonus', () => {
    expect(parseModLine('+30% Damage')).toEqual({ key: 'damage', percent: 30 });
    expect(parseModLine('+90% Critical Chance')).toEqual({ key: 'criticalChance', percent: 90 });
    expect(parseModLine('+60% Multishot')).toEqual({ key: 'multishot', percent: 60 });
  });

  it('keeps a negative percent negative', () => {
    expect(parseModLine('-10% Reload Speed')).toEqual({ key: 'reload', percent: -10 });
  });

  it('reads decimals, and element lines with or without "Damage"', () => {
    expect(parseModLine('+7.5% Sprint Speed')).toEqual({ key: 'sprintSpeed', percent: 7.5 });
    expect(parseModLine('+165% Heat Damage')).toEqual({ key: 'heat', percent: 165 });
    expect(parseModLine('+90% Toxin')).toEqual({ key: 'toxin', percent: 90 });
  });

  it('reads the labels WFCD really uses, markup and all', () => {
    expect(parseModLine('+90% <DT_FIRE_COLOR>Heat')).toEqual({ key: 'heat', percent: 90 });
    expect(parseModLine('+120% Critical Damage')).toEqual({
      key: 'criticalMultiplier',
      percent: 120,
    });
    expect(parseModLine('+100% Magazine Capacity')).toEqual({ key: 'magazine', percent: 100 });
    expect(parseModLine('+40% Shield Capacity')).toEqual({ key: 'shield', percent: 40 });
    expect(parseModLine('+30% Fire Rate (x2 for Bows)')).toEqual({ key: 'fireRate', percent: 30 });
    expect(parseModLine('+30% Melee Damage')).toEqual({ key: 'damage', percent: 30 });
  });

  it('gives null for conditional lines, empty lines, lines with no percent and unknown stats', () => {
    expect(parseModLine('On Kill: +30% Damage for 10s')).toBeNull();
    expect(parseModLine('')).toBeNull();
    expect(parseModLine('   ')).toBeNull();
    expect(parseModLine('Grenades have 100% chance to stick to surfaces.')).toBeNull();
    expect(parseModLine('-25 Health')).toBeNull();
    expect(parseModLine('+30% Weapon Recoil')).toBeNull();
    expect(parseModLine('+10% Damage to Grineer')).toBeNull();
  });
});

describe('modEffects', () => {
  const levels = [['+15% Damage'], ['+30% Damage'], ['+45% Damage']];

  it('puts plain lines in percent and everything else in text', () => {
    const m = mod([['+10% Damage', 'On Kill: +30% Critical Chance for 10s']]);
    expect(modEffects(m, 0)).toEqual({
      percent: { damage: 10 },
      text: ['On Kill: +30% Critical Chance for 10s'],
    });
  });

  it('adds up two lines for the same stat', () => {
    expect(modEffects(mod([['+10% Damage', '+5% Damage']]), 0).percent).toEqual({ damage: 15 });
  });

  it('uses the effect of the chosen rank', () => {
    expect(modEffects(mod(levels), 1).percent).toEqual({ damage: 30 });
  });

  it('clamps a rank above the last level, and below zero', () => {
    expect(modEffects(mod(levels), 99).percent).toEqual({ damage: 45 });
    expect(modEffects(mod(levels), -3).percent).toEqual({ damage: 15 });
  });

  it('cleans the text of markup and literal line breaks', () => {
    const m = mod([['When Damaged:\\n+10% Resistance for 20s. <LOWER_IS_BETTER>Stacks.']]);
    expect(modEffects(m, 0).text).toEqual(['When Damaged: +10% Resistance for 20s. Stacks.']);
  });

  it('gives no effects for a mod with no levels', () => {
    expect(modEffects(mod([]), 3)).toEqual({ percent: {}, text: [] });
  });
});

describe('toModInfo', () => {
  const item = (stats: Item['stats'], extra: Partial<Item> = {}): Item => ({
    id: '/lotus/serration',
    gameId: 'warframe',
    categoryId: 'mods',
    name: 'Serration',
    type: 'Primary Mod',
    masteryReq: null,
    maxRank: 10,
    imageUrl: null,
    articleId: null,
    quickFacts: [],
    stats,
    ...extra,
  });

  it('reads the mod fields from the item', () => {
    const info = toModInfo(
      item({
        levelStats: JSON.stringify([['+15% Damage'], ['+30% Damage']]),
        baseDrain: 4,
        fusionLimit: 10,
        polarity: 'madurai',
        compatName: 'Rifle',
        isAugment: false,
      }),
    )!;
    expect(info).toEqual({
      itemId: '/lotus/serration',
      name: 'Serration',
      polarity: 'madurai',
      baseDrain: 4,
      fusionLimit: 10,
      compat: 'Rifle',
      type: 'Primary Mod',
      isAugment: false,
      levels: [['+15% Damage'], ['+30% Damage']],
    });
  });

  it('is null for an item that is not a mod (no levelStats)', () => {
    expect(toModInfo(item({ totalDamage: 30 }))).toBeNull();
  });

  it('is null when levelStats is not valid JSON, and fills defaults for missing fields', () => {
    expect(toModInfo(item({ levelStats: '{oops' }))).toBeNull();
    const info = toModInfo(item({ levelStats: '[]' }, { maxRank: null }))!;
    expect(info).toMatchObject({
      polarity: '',
      baseDrain: 0,
      fusionLimit: 0,
      compat: '',
      levels: [],
    });
  });
});
