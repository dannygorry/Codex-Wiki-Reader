import { openSampleDb } from '../test/sampleDb';
import {
  assertCompatible,
  findItemIdForArticle,
  getArticle,
  getCategories,
  getGame,
  getItem,
  getItems,
} from './repo';

const db = openSampleDb();
afterAll(() => db.close());

describe('repo on the sample bundle', () => {
  it('accepts the bundle schema', async () => {
    const info = await assertCompatible(db);
    expect(info.contentVersion).toMatch(/^sample-/);
  });

  it('reads the game with its license', async () => {
    const game = await getGame(db);
    expect(game.name).toBe('Warframe');
    expect(game.license.name).toBe('CC BY-NC-SA 3.0');
    expect(game.license.commercialUseAllowed).toBe(false);
  });

  it('lists categories in order with item counts', async () => {
    const cats = await getCategories(db);
    expect(cats[0]!.id).toBe('warframes');
    expect(cats.find((c) => c.id === 'warframes')!.itemCount).toBe(3);
    expect(cats.every((c) => c.group === 'gear')).toBe(true);
  });

  it('lists items alphabetically and decodes JSON fields', async () => {
    const items = await getItems(db, 'warframes');
    expect(items.map((i) => i.name)).toEqual(['Excalibur', 'Excalibur Prime', 'Mag']);
    expect(items[0]!.quickFacts.find((f) => f.label === 'Health')).toBeDefined();
    const kuva = await getItem(db, '/Lotus/Weapons/Grineer/Bows/GrnBow/GrnBowWeapon');
    expect(kuva?.maxRank).toBe(40);
  });

  it('loads an article with its tabs and sections', async () => {
    const article = await getArticle(db, 'Excalibur');
    expect(article!.tabs.map((t) => t.id)).toEqual([
      'overview',
      'abilities',
      'builds',
      'patch-history',
      'media',
    ]);
    expect(article!.tabs[0]!.sections[0]!.level).toBe(0);
    expect(article!.sourceUrl).toBe('https://wiki.warframe.com/w/Excalibur');
  });

  it('finds the item for a linked article', async () => {
    expect(await findItemIdForArticle(db, 'Mag')).toBe('/Lotus/Powersuits/Mag/Mag');
    expect(await findItemIdForArticle(db, 'Not In Bundle')).toBeNull();
  });
});
