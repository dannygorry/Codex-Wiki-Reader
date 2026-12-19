import type { Item } from '@codex/shared';
import { compareItems } from './compare';

const item = (name: string, stats: Item['stats'], extra: Partial<Item> = {}): Item => ({
  id: `/${name}`,
  gameId: 'warframe',
  categoryId: 'primary',
  name,
  type: 'Rifle',
  masteryReq: 0,
  maxRank: 30,
  imageUrl: null,
  articleId: null,
  quickFacts: [],
  stats,
  ...extra,
});

const row = (rows: ReturnType<typeof compareItems>, label: string) =>
  rows.find((r) => r.label === label);

describe('compareItems', () => {
  it('marks the higher damage as better and shows both values', () => {
    const rows = compareItems(item('A', { totalDamage: 30 }), item('B', { totalDamage: 25.5 }));
    expect(row(rows, 'Total damage')).toEqual({
      label: 'Total damage',
      a: '30',
      b: '25.5',
      better: 'a',
    });
  });

  it('marks lower reload time and lower mastery rank as better', () => {
    const rows = compareItems(
      item('A', { reloadTime: 2.4 }, { masteryReq: 8 }),
      item('B', { reloadTime: 1.6 }, { masteryReq: 12 }),
    );
    expect(row(rows, 'Reload')).toMatchObject({ a: '2.4 s', b: '1.6 s', better: 'b' });
    expect(row(rows, 'Mastery rank')).toMatchObject({ a: '8', b: '12', better: 'a' });
  });

  it('shows percentages and multipliers the way the item pages do', () => {
    const rows = compareItems(
      item('A', { criticalChance: 0.3, criticalMultiplier: 2.5, procChance: 0.25 }),
      item('B', { criticalChance: 0.22, criticalMultiplier: 2, procChance: 0.25 }),
    );
    expect(row(rows, 'Critical chance')).toMatchObject({ a: '30%', b: '22%', better: 'a' });
    expect(row(rows, 'Critical multiplier')).toMatchObject({ a: '2.5x', b: '2x', better: 'a' });
    expect(row(rows, 'Status chance')).toMatchObject({ a: '25%', b: '25%', better: null });
  });

  it('gives no better side when the values are equal', () => {
    const rows = compareItems(item('A', { magazineSize: 45 }), item('B', { magazineSize: 45 }));
    expect(row(rows, 'Magazine')).toMatchObject({ better: null });
  });

  it('shows a dash side and no winner when a stat exists on one item only', () => {
    const gun = item('Gun', { totalDamage: 30, fireRate: 8 });
    const frame = item(
      'Frame',
      { health: 300, armor: 245 },
      { categoryId: 'warframes', type: 'Warframe' },
    );
    const rows = compareItems(gun, frame);
    expect(row(rows, 'Total damage')).toEqual({
      label: 'Total damage',
      a: '30',
      b: null,
      better: null,
    });
    expect(row(rows, 'Health')).toEqual({ label: 'Health', a: null, b: '300', better: null });
    expect(rows.every((r) => !JSON.stringify(r).includes('NaN'))).toBe(true);
  });

  it('drops rows that neither item has', () => {
    const rows = compareItems(item('A', { totalDamage: 1 }), item('B', { totalDamage: 2 }));
    expect(row(rows, 'Health')).toBeUndefined();
    expect(row(rows, 'Reload')).toBeUndefined();
  });

  it('ignores stat values that are not finite numbers', () => {
    const rows = compareItems(
      item('A', { totalDamage: 'lots', reloadTime: Number.NaN, accuracy: Infinity }),
      item('B', { totalDamage: 10 }),
    );
    expect(row(rows, 'Total damage')).toEqual({
      label: 'Total damage',
      a: null,
      b: '10',
      better: null,
    });
    expect(row(rows, 'Reload')).toBeUndefined();
    expect(row(rows, 'Accuracy')).toBeUndefined();
  });

  it('adds one row per damage type either item has, largest first within the type list', () => {
    const rows = compareItems(
      item('A', { 'damage.slash': 21, 'damage.puncture': 12.25 }),
      item('B', { 'damage.slash': 10, 'damage.impact': 4 }),
    );
    expect(rows.filter((r) => r.label.startsWith('Damage: ')).map((r) => r.label)).toEqual([
      'Damage: Impact',
      'Damage: Puncture',
      'Damage: Slash',
    ]);
    expect(row(rows, 'Damage: Slash')).toMatchObject({ a: '21', b: '10', better: 'a' });
    expect(row(rows, 'Damage: Impact')).toMatchObject({ a: null, b: '4', better: null });
  });

  it('calls the rate "Attack speed" when both items are melee', () => {
    const melee = (n: string, v: number) =>
      item(n, { fireRate: v }, { categoryId: 'melee', type: 'Melee' });
    const rows = compareItems(melee('A', 1.1), melee('B', 0.9));
    expect(row(rows, 'Attack speed')).toMatchObject({ better: 'a' });
    expect(row(rows, 'Fire rate')).toBeUndefined();
  });
});
