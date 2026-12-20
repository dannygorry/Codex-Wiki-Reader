import { openMemoryDb, openSampleDb } from '../test/sampleDb';
import {
  HIGHLIGHT_START,
  assertCompatible,
  findLinkTarget,
  getArticle,
  getCategories,
  getFeaturedItems,
  getGame,
  getItem,
  getItems,
  getItemsByIds,
  searchItems,
  searchPages,
  toMatchQuery,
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
      'patch-history',
      'media',
    ]);
    expect(article!.tabs[0]!.sections[0]!.level).toBe(0);
    expect(article!.sourceUrl).toBe('https://wiki.warframe.com/w/Excalibur');
  });

  it('finds the item for a linked article, or a tab sub-page of it', async () => {
    const mag = { articleId: 'Mag', itemId: '/Lotus/Powersuits/Mag/Mag' };
    expect(await findLinkTarget(db, 'Mag')).toEqual(mag);
    expect(await findLinkTarget(db, 'Mag/Abilities')).toEqual(mag);
    expect(await findLinkTarget(db, 'Not In Bundle')).toBeNull();
  });
});

describe('findLinkTarget for pages without an item', () => {
  const memory = openMemoryDb(`
    INSERT INTO articles VALUES ('Ferrite', 'warframe', 'Ferrite', 'https://wiki/w/Ferrite', NULL);
    INSERT INTO article_tabs VALUES ('Ferrite', 'overview', 'Overview', 0, 'Ferrite', 'https://wiki/w/Ferrite', 1);
  `);
  afterAll(() => memory.close());

  it('opens the page itself', async () => {
    expect(await findLinkTarget(memory, 'Ferrite')).toEqual({ articleId: 'Ferrite', itemId: null });
  });
});

describe('featured and covers', () => {
  it('lists featured items in the adapter order', async () => {
    const items = await getFeaturedItems(db, 3);
    expect(items.map((i) => i.name)).toEqual(['Excalibur', 'Mag', 'Kuva Bramma']);
  });

  it('tops the featured list up when it is short', async () => {
    expect((await getFeaturedItems(db, 9)).length).toBe(9);
  });

  it('gives categories a cover image', async () => {
    const cats = await getCategories(db);
    expect(cats.find((c) => c.id === 'warframes')!.coverImageUrl).toMatch(/^https:\/\//);
  });

  it('returns items by ID in the requested order', async () => {
    const items = await getItemsByIds(db, [
      '/Lotus/Powersuits/Mag/Mag',
      'missing',
      '/Lotus/Powersuits/Excalibur/Excalibur',
    ]);
    expect(items.map((i) => i.name)).toEqual(['Mag', 'Excalibur']);
  });
});

describe('search', () => {
  it('builds prefix queries from user input', () => {
    expect(toMatchQuery('Slash Dash')).toBe('"slash"* "dash"*');
    expect(toMatchQuery('  "*" ')).toBeNull();
  });

  it('ranks a name match first', async () => {
    const hits = await searchItems(db, 'mag');
    expect(hits[0]!.item.name).toBe('Mag');
    expect(hits[0]!.categoryName).toBe('Warframes');
  });

  it('finds items by article text with a highlighted snippet', async () => {
    const hits = await searchItems(db, 'slash dash');
    expect(hits.map((h) => h.item.name)).toContain('Excalibur');
    expect(hits.find((h) => h.item.name === 'Excalibur')!.snippet).toContain(HIGHLIGHT_START);
  });

  it('matches word prefixes and filters by category', async () => {
    expect((await searchItems(db, 'exca')).map((h) => h.item.name)).toContain('Excalibur');
    const melee = await searchItems(db, 'braton', { categoryId: 'melee' });
    expect(melee.every((h) => h.item.categoryId === 'melee')).toBe(true);
  });

  it('falls back to item names where SQLite has no full-text search (web)', async () => {
    const noFts = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop === 'getAllAsync') {
          return (sql: string, params: unknown) =>
            /\bMATCH\b/.test(sql)
              ? Promise.reject(new Error('Error code 1: no such module: fts5'))
              : target.getAllAsync(sql, params as never);
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    const hits = await searchItems(noFts, 'mag');
    expect(hits[0]!.item.name).toBe('Mag');
    expect(hits[0]!.snippet).toBe('');
    expect((await searchItems(noFts, 'excalibur prime')).map((h) => h.item.name)).toEqual([
      'Excalibur Prime',
    ]);
    expect(await searchItems(noFts, 'mag', { categoryId: 'melee' })).toEqual([]);
  });
});

describe('searchPages', () => {
  const memory = openMemoryDb(`
    INSERT INTO articles VALUES ('Ferrite', 'warframe', 'Ferrite', 'https://wiki/w/Ferrite', 'https://img/ferrite.png');
    INSERT INTO articles VALUES ('Ferrite Armor', 'warframe', 'Ferrite Armor', 'https://wiki/w/Ferrite_Armor', NULL);
    INSERT INTO articles VALUES ('Oxium', 'warframe', 'Oxium', 'https://wiki/w/Oxium', NULL);
    INSERT INTO articles VALUES ('100%_Off', 'warframe', '100% Off', 'https://wiki/w/100', NULL);
  `);
  afterAll(() => memory.close());

  it('finds pages by title, exact and starting matches first', async () => {
    expect(await searchPages(memory, 'ferrite')).toEqual([
      { articleId: 'Ferrite', title: 'Ferrite', imageUrl: 'https://img/ferrite.png' },
      { articleId: 'Ferrite Armor', title: 'Ferrite Armor', imageUrl: null },
    ]);
    expect((await searchPages(memory, 'armor fer')).map((p) => p.title)).toEqual(['Ferrite Armor']);
  });

  it('matches words only, so punctuation is not a wildcard, and ignores empty input', async () => {
    expect((await searchPages(memory, '100% off')).map((p) => p.title)).toEqual(['100% Off']);
    expect(await searchPages(memory, '%')).toEqual([]);
    expect(await searchPages(memory, '  ')).toEqual([]);
  });

  it('leaves out pages that belong to an item', async () => {
    expect(await searchPages(db, 'excalibur')).toEqual([]);
  });
});
