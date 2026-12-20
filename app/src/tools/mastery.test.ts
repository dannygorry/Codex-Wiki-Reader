import type { Item } from '@codex/shared';
import { masteryPoints, progress, rankPrimes, type PartChance } from './mastery';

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
  it('gives 200 points per rank to warframes and 100 to other gear', () => {
    expect(masteryPoints('warframes', 30)).toBe(6000);
    expect(masteryPoints('primary', 30)).toBe(3000);
    expect(masteryPoints('melee', null)).toBe(0);
  });

  it('counts no rank above 30, so a rank 40 weapon is worth the same as a rank 30 one', () => {
    expect(masteryPoints('primary', 40)).toBe(3000);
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
