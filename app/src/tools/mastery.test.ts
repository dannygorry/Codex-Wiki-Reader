import type { Item } from '@codex/shared';
import {
  masteryPoints,
  progress,
  rankPrimes,
  rankRelics,
  splitByOwned,
  type PartChance,
  type RelicPart,
  type RelicPick,
} from './mastery';

const item = (id: string, categoryId: string, name: string, maxRank: number | null = 30): Item => ({
  id,
  gameId: 'warframe',
  categoryId,
  name,
  type: 'Rifle',
  masteryReq: 0,
  maxRank,
  imageUrl: null,
  articleId: null,
  quickFacts: [],
  stats: {},
});

describe('masteryPoints', () => {
  it('gives 200 points per rank to frames, companions and vehicles and 100 to the rest', () => {
    expect(masteryPoints('warframes', 30)).toBe(6000);
    for (const id of ['companions', 'sentinels', 'archwings', 'k-drives']) {
      expect(masteryPoints(id, 30)).toBe(6000);
    }
    for (const id of ['primary', 'amps', 'zaws', 'kitguns', 'companion-weapons']) {
      expect(masteryPoints(id, 30)).toBe(3000);
    }
    expect(masteryPoints('melee', null)).toBe(0);
  });

  it('counts ranks 31 to 40 of Kuva weapons and Necramechs', () => {
    expect(masteryPoints('primary', 40)).toBe(4000);
    expect(masteryPoints('necramechs', 40)).toBe(8000);
  });
});

describe('progress', () => {
  const items = [
    item('/a', 'warframes', 'A'),
    item('/b', 'primary', 'B'),
    item('/c', 'secondary', 'C'),
  ];

  it('counts mastered items and their points', () => {
    expect(progress(items, new Set(['/b']))).toEqual({
      done: 1,
      total: 3,
      points: 3000,
      totalPoints: 12000,
    });
  });

  it('ignores a mastered id that is no longer in the data', () => {
    expect(progress(items, new Set(['/gone', '/a'])).done).toBe(1);
  });
});

describe('rankPrimes', () => {
  const a = item('/a', 'primary', 'Alpha Prime');
  const b = item('/b', 'primary', 'Beta Prime');
  const plain = item('/p', 'primary', 'Plain');
  const part = (parentItemId: string, partName: string, chance: number | null): PartChance => ({
    parentItemId,
    partName,
    chance,
  });
  const alphaParts = [
    part('/a', 'Alpha Prime Barrel', 25.33),
    part('/a', 'Alpha Prime Receiver', 25.33),
    part('/a', 'Alpha Prime Stock', 25.33),
    part('/a', 'Alpha Prime Blueprint', 11),
  ];
  const betaParts = [part('/b', 'Beta Prime Barrel', 2)];

  it('ranks by points per expected relic, best first', () => {
    const plans = rankPrimes([b, a], [...betaParts, ...alphaParts], new Set());
    expect(plans.map((p) => p.item.name)).toEqual(['Alpha Prime', 'Beta Prime']);
    expect(plans[0]?.points).toBe(3000);
    expect(plans[0]?.parts).toHaveLength(4);
    expect(plans[0]?.cost).toBeCloseTo((100 / 25.33) * 3 + 100 / 11, 5);
    expect(plans[0]?.efficiency).toBeCloseTo(3000 / (plans[0]?.cost ?? NaN), 5);
  });

  it('leaves out mastered items and items that are not Prime', () => {
    const plans = rankPrimes(
      [a, b, plain],
      [...alphaParts, ...betaParts, part('/p', 'Plain Barrel', 20)],
      new Set(['/a']),
    );
    expect(plans.map((p) => p.item.name)).toEqual(['Beta Prime']);
  });

  it('leaves out an item with a part no allowed relic drops', () => {
    const plans = rankPrimes(
      [a],
      [...alphaParts.slice(0, 3), part('/a', 'Blueprint', null)],
      new Set(),
    );
    expect(plans).toEqual([]);
  });

  it('leaves out an item with a zero chance part, with no NaN or Infinity', () => {
    const plans = rankPrimes(
      [a, b],
      [...alphaParts.slice(0, 3), part('/a', 'Blueprint', 0), ...betaParts],
      new Set(),
    );
    expect(plans.map((p) => p.item.name)).toEqual(['Beta Prime']);
    expect(Number.isFinite(plans[0]?.cost)).toBe(true);
    expect(Number.isFinite(plans[0]?.efficiency)).toBe(true);
  });

  it('leaves out a Prime item that has no parts in the data', () => {
    expect(rankPrimes([a], [], new Set())).toEqual([]);
  });
});

describe('rankRelics', () => {
  const a = item('/a', 'primary', 'Alpha Prime');
  const w = item('/w', 'warframes', 'Wisp Prime');
  const plans = rankPrimes(
    [a, w],
    [
      { parentItemId: '/a', partName: 'Alpha Prime Barrel', chance: 25 },
      { parentItemId: '/a', partName: 'Alpha Prime Stock', chance: 10 },
      { parentItemId: '/w', partName: 'Wisp Prime Systems', chance: 2 },
    ],
    new Set(),
  );
  const drop = (
    relicId: string,
    parentItemId: string,
    chance: number,
    vaulted = false,
  ): RelicPart => ({
    relicId,
    name: relicId,
    vaulted,
    varzia: false,
    parentItemId,
    chance,
  });

  it('scores a relic by the mastery points its parts are worth, times their chance', () => {
    // Alpha Prime: 3000 points over 2 parts, so 1500 a part. Wisp Prime: 6000 over 1 part.
    const picks = rankRelics(plans, [
      drop('Lith A1', '/a', 25),
      drop('Lith A1', '/a', 10),
      drop('Axi W1', '/w', 2),
    ]);
    expect(picks.map((p) => p.name)).toEqual(['Lith A1', 'Axi W1']);
    expect(picks[0]?.score).toBeCloseTo(0.25 * 1500 + 0.1 * 1500, 5);
    expect(picks[0]?.items.map((i) => i.name)).toEqual(['Alpha Prime']);
    expect(picks[1]?.score).toBeCloseTo(0.02 * 6000, 5);
  });

  it('lists every item a relic helps, once each, by name', () => {
    const picks = rankRelics(plans, [
      drop('Meso M1', '/w', 2),
      drop('Meso M1', '/a', 25),
      drop('Meso M1', '/a', 10),
    ]);
    expect(picks[0]?.items.map((i) => i.name)).toEqual(['Alpha Prime', 'Wisp Prime']);
  });

  it('ignores parts of items that are not in the plan, and relics that help nothing', () => {
    const picks = rankRelics(plans, [drop('Neo N1', '/mastered', 25), drop('Lith A1', '/a', 25)]);
    expect(picks.map((p) => p.name)).toEqual(['Lith A1']);
  });

  it('breaks a tie by name and keeps the vaulted flag', () => {
    const picks = rankRelics(plans, [drop('Lith B1', '/a', 25, true), drop('Lith A1', '/a', 25)]);
    expect(picks.map((p) => [p.name, p.vaulted])).toEqual([
      ['Lith A1', false],
      ['Lith B1', true],
    ]);
  });
});

describe('splitByOwned', () => {
  const pick = (relicId: string, score: number): RelicPick => ({
    relicId,
    name: relicId,
    vaulted: false,
    varzia: false,
    score,
    items: [],
  });
  const picks = [pick('A', 30), pick('B', 20), pick('C', 10)];

  it('puts owned relics first, each group in the given order', () => {
    expect(splitByOwned(picks, { B: 2 })).toEqual({
      fromOwned: [picks[1]],
      farmNext: [picks[0], picks[2]],
    });
  });

  it('keeps every pick in Farm next when nothing is owned', () => {
    expect(splitByOwned(picks, {})).toEqual({ fromOwned: [], farmNext: picks });
  });

  it('ignores owned relics with no pick and counts of 0', () => {
    expect(splitByOwned(picks, { Z: 4, C: 0, A: 1 })).toEqual({
      fromOwned: [picks[0]],
      farmNext: [picks[1], picks[2]],
    });
  });
});
