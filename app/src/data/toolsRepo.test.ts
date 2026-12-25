import type { Item } from '@codex/shared';
import { openMemoryDb, openSampleDb } from '../test/sampleDb';
import {
  findDropSources,
  findItemsByName,
  findModsFor,
  findRelicsForPart,
  getRelic,
  getMasterableItems,
  getPrimePartChances,
  getPrimeRelicParts,
  getRelicHitsForItems,
  searchFarmable,
  getRelicNamesByUniqueNames,
  searchRelics,
} from './toolsRepo';

const LIVE = { includeVaulted: false, varzia: [], owned: [] };
const ALL = { includeVaulted: true, varzia: [], owned: [] };
describe('findItemsByName', () => {
  const db = openSampleDb();
  afterAll(() => db.close());

  it('lists prefix matches first, then names that contain the text', async () => {
    const names = (await findItemsByName(db, 'ton')).map((i) => i.name);
    expect(names).toEqual(['Braton', 'Braton Prime']); // contains "ton", no prefix match
    const prefix = (await findItemsByName(db, 'exc')).map((i) => i.name);
    expect(prefix).toEqual(['Excalibur', 'Excalibur Prime']);
    const mixed = (await findItemsByName(db, 'bra')).map((i) => i.name);
    expect(mixed).toEqual(['Braton', 'Braton Prime', 'Kuva Bramma']);
  });

  it('ignores case and surrounding spaces', async () => {
    expect((await findItemsByName(db, '  MAG ')).map((i) => i.name)).toEqual(['Mag']);
  });

  it('respects the limit and the category filter', async () => {
    expect(await findItemsByName(db, 'a', 2)).toHaveLength(2);
    const warframes = await findItemsByName(db, 'a', 20, ['warframes']);
    expect(warframes.map((i) => i.name).sort()).toEqual(['Excalibur', 'Excalibur Prime', 'Mag']);
    expect(await findItemsByName(db, 'exc', 20, [])).toEqual([]);
  });

  it('can be limited to Prime items', async () => {
    const names = (await findItemsByName(db, 'a', 20, undefined, true)).map((i) => i.name);
    expect(names).toEqual(['Braton Prime', 'Excalibur Prime']);
  });

  it('returns nothing for empty text', async () => {
    expect(await findItemsByName(db, '')).toEqual([]);
    expect(await findItemsByName(db, '   ')).toEqual([]);
  });

  it('treats % and _ as plain characters', async () => {
    expect(await findItemsByName(db, '%')).toEqual([]);
    expect(await findItemsByName(db, '_')).toEqual([]);
    const mem = openMemoryDb(`
      INSERT INTO games VALUES ('g','G','W','https://w','L','u',0,1);
      INSERT INTO categories VALUES ('c','g','C','gear',0,0);
      INSERT INTO items (id,game_id,category_id,name,type,mastery_req,max_rank,image_url,article_id,quick_facts,stats)
        VALUES ('1','g','c','100% Pure','T',NULL,NULL,NULL,NULL,'[]','{}'),
               ('2','g','c','Other','T',NULL,NULL,NULL,NULL,'[]','{}');`);
    expect((await findItemsByName(mem, '100%')).map((i) => i.name)).toEqual(['100% Pure']);
    mem.close();
  });
});

describe('relic queries', () => {
  const db = openMemoryDb(`
    INSERT INTO relics VALUES ('Axi A1','warframe','Axi A1','Axi',1,NULL), ('Lith B2','warframe','Lith B2','Lith',0,NULL);
    INSERT INTO relic_rewards VALUES
      ('Axi A1','intact','Braton Prime Barrel','/bp','Uncommon',11),
      ('Axi A1','radiant','Braton Prime Barrel','/bp','Uncommon',20),
      ('Axi A1','intact','Forma Blueprint','',        'Common',25.33),
      ('Axi A1','radiant','Forma Blueprint','',       'Common',16.67),
      ('Axi A1','intact','Soma Prime Stock','/sp','Rare',2),
      ('Axi A1','radiant','Soma Prime Stock','/sp','Rare',10),
      ('Lith B2','intact','Braton Prime Barrel','/bp','Common',25.33),
      ('Lith B2','radiant','Braton Prime Barrel','/bp','Common',16.67),
      ('Lith B2','intact','Soma Prime Receiver','/sp','Rare',2);
    UPDATE relic_rewards SET parent_item_id = NULL WHERE parent_item_id = '';
  `);
  afterAll(() => db.close());

  it('finds every relic that drops a part, best chance first, with the vaulted flag', async () => {
    const hits = await findRelicsForPart(db, 'Braton Prime Barrel', 'intact');
    expect(hits).toEqual([
      {
        relicId: 'Lith B2',
        name: 'Lith B2',
        era: 'Lith',
        vaulted: false,
        uniqueName: null,
        itemName: 'Braton Prime Barrel',
        rarity: 'Common',
        chance: 25.33,
      },
      {
        relicId: 'Axi A1',
        name: 'Axi A1',
        era: 'Axi',
        vaulted: true,
        uniqueName: null,
        itemName: 'Braton Prime Barrel',
        rarity: 'Uncommon',
        chance: 11,
      },
    ]);
  });

  it('uses the chance of the chosen refinement', async () => {
    const intact = await findRelicsForPart(db, 'Braton Prime Barrel', 'intact');
    const radiant = await findRelicsForPart(db, 'Braton Prime Barrel', 'radiant');
    const axi = (hits: typeof intact) => hits.find((h) => h.relicId === 'Axi A1')!.chance;
    expect([axi(intact), axi(radiant)]).toEqual([11, 20]);
    expect(radiant[0]!.relicId).toBe('Axi A1'); // 20% now beats 16.67%
  });

  it('matches every part whose name contains the text', async () => {
    const hits = await findRelicsForPart(db, 'Soma Prime', 'intact');
    expect(hits.map((h) => h.itemName).sort()).toEqual(['Soma Prime Receiver', 'Soma Prime Stock']);
  });

  it('returns nothing for unknown, empty or wildcard text', async () => {
    expect(await findRelicsForPart(db, 'Nothing Prime', 'intact')).toEqual([]);
    expect(await findRelicsForPart(db, '  ', 'intact')).toEqual([]);
    expect(await findRelicsForPart(db, '%', 'intact')).toEqual([]);
  });

  it('gets the rewards of one relic at one refinement, rarest last', async () => {
    const relic = (await getRelic(db, 'Axi A1', 'radiant'))!;
    expect(relic).toMatchObject({ id: 'Axi A1', era: 'Axi', vaulted: true });
    expect(relic.rewards.map((r) => [r.itemName, r.rarity, r.chance])).toEqual([
      ['Forma Blueprint', 'Common', 16.67],
      ['Braton Prime Barrel', 'Uncommon', 20],
      ['Soma Prime Stock', 'Rare', 10],
    ]);
    expect(relic.rewards.every((r) => r.refinement === 'radiant')).toBe(true);
    expect(relic.rewards[0]!.parentItemId).toBeNull();
    expect(relic.rewards[1]!.parentItemId).toBe('/bp');
  });

  it('returns null for an unknown relic', async () => {
    expect(await getRelic(db, 'Nope', 'intact')).toBeNull();
  });
});

describe('getRelicHitsForItems', () => {
  const db = openMemoryDb(`
    INSERT INTO relics VALUES ('Axi A1','warframe','Axi A1','Axi',1,NULL), ('Lith B2','warframe','Lith B2','Lith',0,NULL);
    INSERT INTO relic_rewards VALUES
      ('Axi A1','intact','Braton Prime Barrel','/bp','Uncommon',11),
      ('Axi A1','radiant','Braton Prime Barrel','/bp','Uncommon',20),
      ('Axi A1','intact','Soma Prime Stock','/sp','Rare',2),
      ('Lith B2','intact','Braton Prime Stock','/bp','Common',25.33),
      ('Lith B2','intact','Ash Prime Systems','/ap','Common',25.33);
  `);
  afterAll(() => db.close());

  it('returns the hits for the parts of the wanted items only', async () => {
    const hits = await getRelicHitsForItems(db, ['/bp', '/sp'], 'intact', true);
    expect(hits.map((h) => [h.relicId, h.itemName]).sort()).toEqual([
      ['Axi A1', 'Braton Prime Barrel'],
      ['Axi A1', 'Soma Prime Stock'],
      ['Lith B2', 'Braton Prime Stock'],
    ]);
  });

  it('hides vaulted relics unless asked', async () => {
    const hits = await getRelicHitsForItems(db, ['/bp', '/sp'], 'intact', false);
    expect(hits.map((h) => h.relicId)).toEqual(['Lith B2']);
  });

  it('uses the chosen refinement', async () => {
    const intact = await getRelicHitsForItems(db, ['/bp'], 'intact', true);
    const radiant = await getRelicHitsForItems(db, ['/bp'], 'radiant', true);
    expect(intact.find((h) => h.itemName === 'Braton Prime Barrel')!.chance).toBe(11);
    expect(radiant.find((h) => h.itemName === 'Braton Prime Barrel')!.chance).toBe(20);
  });

  it('returns nothing for an empty list or an item with no relic data', async () => {
    expect(await getRelicHitsForItems(db, [], 'intact', true)).toEqual([]);
    expect(await getRelicHitsForItems(db, ['/unknown'], 'intact', true)).toEqual([]);
  });
});

describe('farm queries', () => {
  const db = openMemoryDb(`
    INSERT INTO games VALUES ('warframe','Warframe','W','https://w','L','u',0,1);
    INSERT INTO categories VALUES ('mods','warframe','Mods','gear',7,0);
    INSERT INTO items (id,game_id,category_id,name,type,mastery_req,max_rank,image_url,article_id,quick_facts,stats)
      VALUES ('/ser','warframe','mods','Serration','Primary Mod',NULL,10,NULL,NULL,'[]','{}'),
             ('/nodrop','warframe','mods','Primed Continuity','Warframe Mod',NULL,10,NULL,NULL,'[]','{}');
    INSERT INTO drop_sources VALUES
      ('warframe','Serration','Scorpion','Rare',0.22),
      ('warframe','Serration','Lephantis','Rare',NULL),
      ('warframe','Serration','Hyena Pack','Rare',1.5),
      ('warframe','Serration','Ambulas','Rare',1.5),
      ('warframe','Ferrite','Earth/Cervantes (300x)','Uncommon',12.18),
      ('warframe','Ferrite','Mars/Ara','Common',5);
  `);
  afterAll(() => db.close());

  it('lists sources best chance first, then by name, with unknown chances last', async () => {
    const out = await findDropSources(db, 'Serration');
    expect(out.map((d) => d.source)).toEqual(['Ambulas', 'Hyena Pack', 'Scorpion', 'Lephantis']);
    expect(out[0]).toEqual({
      gameId: 'warframe',
      itemName: 'Serration',
      source: 'Ambulas',
      rarity: 'Rare',
      chance: 1.5,
    });
    expect(out[3]!.chance).toBeNull();
  });

  it('matches the item name without regard to case, and returns [] for a name with no rows', async () => {
    expect(await findDropSources(db, 'ferrite')).toHaveLength(2);
    expect(await findDropSources(db, 'Primed Continuity')).toEqual([]);
    expect(await findDropSources(db, 'Nothing')).toEqual([]);
  });

  it('searches mods and resources once each, prefix matches first', async () => {
    expect(await searchFarmable(db, 'serr')).toEqual(['Serration']);
    expect(await searchFarmable(db, 'r')).toEqual(['Ferrite', 'Primed Continuity', 'Serration']);
  });

  it('lists a mod that has no drop rows, so its empty state can be reached', async () => {
    expect(await searchFarmable(db, 'primed')).toEqual(['Primed Continuity']);
  });

  it('respects the limit and ignores empty or wildcard text', async () => {
    expect(await searchFarmable(db, 'r', 1)).toHaveLength(1);
    expect(await searchFarmable(db, ' ')).toEqual([]);
    expect(await searchFarmable(db, '%')).toEqual([]);
  });
});

describe('findModsFor', () => {
  const statsOf = (compat: string) => JSON.stringify({ compatName: compat, levelStats: '[]' });
  const mods = [
    ['/serration', 'Serration', 'Primary Mod', 'Rifle'],
    ['/split', 'Split Chamber', 'Primary Mod', 'Rifle'],
    ['/point', 'Point Strike', 'Secondary Mod', 'Pistol'],
    ['/hornet', 'Hornet Strike', 'Secondary Mod', 'Pistol'],
    ['/shotgun', "Hell's Chamber", 'Shotgun Mod', 'Shotgun'],
    ['/vitality', 'Vitality', 'Warframe Mod', 'WARFRAME'],
    ['/steel', 'Steel Fiber', 'Warframe Mod', 'WARFRAME'],
    ['/pressure', 'Pressure Point', 'Melee Mod', 'Melee'],
    ['/primary', 'Generic Primary', 'Primary Mod', 'PRIMARY'],
    ['/sniper', 'Sniper Mod', 'Primary Mod', 'Sniper'],
    ['/brat', 'Braton Special', 'Primary Mod', 'Braton'],
    ['/aura', 'Steel Charge', 'Aura Mod', 'AURA'],
  ];
  const db = openMemoryDb(`
    INSERT INTO categories VALUES ('mods','warframe','Mods','gear',7,0), ('primary','warframe','Primary','gear',1,1);
    INSERT INTO items (id,game_id,category_id,name,type,mastery_req,max_rank,image_url,article_id,quick_facts,stats)
    VALUES ${mods
      .map(
        ([id, name, type, compat]) =>
          `('${id}','warframe','mods','${name!.replace(/'/g, "''")}','${type}',NULL,10,NULL,NULL,'[]','${statsOf(compat!)}')`,
      )
      .join(',')},
      ('/note','warframe','primary','Not A Mod','Rifle',NULL,30,NULL,NULL,'[]','{"compatName":"Rifle"}');
  `);
  afterAll(() => db.close());

  const item = (name: string, type: string, categoryId: string): Item =>
    ({
      id: `/${name}`,
      gameId: 'warframe',
      categoryId,
      name,
      type,
      quickFacts: [],
      stats: {},
    }) as unknown as Item;
  const names = (items: Item[]) => items.map((i) => i.name).sort();

  it('lists the mods that fit a rifle, and not melee or Warframe mods', async () => {
    const out = await findModsFor(db, item('Braton Prime', 'Rifle', 'primary'), '');
    expect(names(out)).toEqual(['Braton Special', 'Generic Primary', 'Serration', 'Split Chamber']);
  });

  it('lists Warframe mods for a Warframe', async () => {
    const out = await findModsFor(db, item('Excalibur', 'Warframe', 'warframes'), '');
    expect(names(out)).toEqual(['Steel Fiber', 'Vitality']);
  });

  it('lists auras only when asked, and only for a Warframe', async () => {
    const frame = item('Excalibur', 'Warframe', 'warframes');
    expect(names(await findModsFor(db, frame, '', 30, true))).toEqual(['Steel Charge']);
    expect(await findModsFor(db, item('Braton Prime', 'Rifle', 'primary'), '', 30, true)).toEqual(
      [],
    );
  });

  it('lists pistol and melee mods for those weapons', async () => {
    expect(names(await findModsFor(db, item('Lato', 'Pistol', 'secondary'), ''))).toEqual([
      'Hornet Strike',
      'Point Strike',
    ]);
    expect(names(await findModsFor(db, item('Skana', 'Melee', 'melee'), ''))).toEqual([
      'Pressure Point',
    ]);
  });

  it('matches a mod made for one weapon by its name, and a sniper mod by the weapon type', async () => {
    const out = await findModsFor(db, item('Vectis', 'Sniper Rifle', 'primary'), '');
    expect(names(out)).toEqual(['Generic Primary', 'Serration', 'Sniper Mod', 'Split Chamber']);
  });

  it('filters by name and respects the limit', async () => {
    const rifle = item('Braton Prime', 'Rifle', 'primary');
    expect(names(await findModsFor(db, rifle, 'ser'))).toEqual(['Serration']);
    expect(await findModsFor(db, rifle, '', 2)).toHaveLength(2);
  });

  it('returns nothing for a wildcard-only filter', async () => {
    expect(await findModsFor(db, item('Braton Prime', 'Rifle', 'primary'), '%')).toEqual([]);
  });
});

describe('mastery queries', () => {
  const db = openMemoryDb(`
    INSERT INTO games VALUES ('g','G','W','https://w','L','u',0,1);
    INSERT INTO categories VALUES ('c2','g','Second','gear',2,1), ('c1','g','First','gear',1,1), ('mods','g','Mods','gear',3,0);
    INSERT INTO items (id,game_id,category_id,name,type,mastery_req,max_rank,image_url,article_id,quick_facts,stats)
      VALUES ('/z','g','c2','Zed','T',0,30,NULL,NULL,'[]','{}'),
             ('/b','g','c1','Beta','T',0,30,NULL,NULL,'[]','{}'),
             ('/a','g','c1','alpha','T',0,30,NULL,NULL,'[]','{}'),
             ('/m','g','mods','Serration','T',0,10,NULL,NULL,'[]','{}');
    INSERT INTO relics VALUES ('Axi A1','g','Axi A1','Axi',1,'/axi-a1'), ('Lith B2','g','Lith B2','Lith',0,'/lith-b2');
    INSERT INTO relic_rewards VALUES
      ('Axi A1','intact','Beta Prime Barrel','/b','Common',30),
      ('Lith B2','intact','Beta Prime Barrel','/b','Uncommon',11),
      ('Axi A1','intact','Beta Prime Stock','/b','Rare',2),
      ('Axi A1','radiant','Beta Prime Stock','/b','Rare',10),
      ('Axi A1','intact','Forma Blueprint',NULL,'Common',25.33);
  `);
  afterAll(() => db.close());

  it('lists the items of masterable categories only, in category then name order', async () => {
    expect((await getMasterableItems(db)).map((i) => i.name)).toEqual(['alpha', 'Beta', 'Zed']);
  });

  it('gives the best Intact chance among live relics, or among all with the vaulted switch', async () => {
    const live = await getPrimePartChances(db, LIVE);
    expect(live).toContainEqual({ parentItemId: '/b', partName: 'Beta Prime Barrel', chance: 11 });
    const all = await getPrimePartChances(db, ALL);
    expect(all).toContainEqual({ parentItemId: '/b', partName: 'Beta Prime Barrel', chance: 30 });
  });

  it('gives null for a part only vaulted relics drop, ignores other refinements and parentless rewards', async () => {
    const live = await getPrimePartChances(db, LIVE);
    expect(live).toContainEqual({ parentItemId: '/b', partName: 'Beta Prime Stock', chance: null });
    expect(live.filter((p) => p.partName === 'Beta Prime Stock')).toHaveLength(1);
    expect(live.some((p) => p.partName === 'Forma Blueprint')).toBe(false);
  });

  it('lists the Intact Prime parts of live relics, or of all relics with the vaulted switch', async () => {
    const live = await getPrimeRelicParts(db, LIVE);
    expect(live).toEqual([
      {
        relicId: 'Lith B2',
        name: 'Lith B2',
        vaulted: false,
        varzia: false,
        parentItemId: '/b',
        chance: 11,
      },
    ]);
    const all = await getPrimeRelicParts(db, ALL);
    expect(all).toHaveLength(3);
    expect(all).toContainEqual({
      relicId: 'Axi A1',
      name: 'Axi A1',
      vaulted: true,
      varzia: false,
      parentItemId: '/b',
      chance: 2,
    });
  });

  it('counts the vaulted relics Varzia sells, and marks them', async () => {
    const access = { includeVaulted: false, varzia: ['/axi-a1'], owned: [] };
    expect(await getPrimePartChances(db, access)).toContainEqual({
      parentItemId: '/b',
      partName: 'Beta Prime Barrel',
      chance: 30,
    });
    const parts = await getPrimeRelicParts(db, access);
    expect(parts).toHaveLength(3);
    expect(parts.filter((p) => p.varzia).map((p) => p.relicId)).toEqual(['Axi A1', 'Axi A1']);
  });

  it('counts the vaulted relics the player owns', async () => {
    const access = { includeVaulted: false, varzia: [], owned: ['Axi A1'] };
    expect(await getPrimePartChances(db, access)).toContainEqual({
      parentItemId: '/b',
      partName: 'Beta Prime Stock',
      chance: 2,
    });
    const parts = await getPrimeRelicParts(db, access);
    expect(parts.filter((p) => p.relicId === 'Axi A1')).toHaveLength(2);
    expect((await getPrimeRelicParts(db, LIVE)).some((p) => p.relicId === 'Axi A1')).toBe(false);
  });

  it('searches relics by name, prefix matches first', async () => {
    expect(await searchRelics(db, 'axi')).toEqual([
      { id: 'Axi A1', name: 'Axi A1', vaulted: true },
    ]);
    expect((await searchRelics(db, '1')).map((r) => r.id)).toEqual(['Axi A1']);
    expect((await searchRelics(db, 'i')).map((r) => r.id)).toEqual(['Axi A1', 'Lith B2']);
    expect(await searchRelics(db, '%')).toEqual([]);
    expect(await searchRelics(db, '  ')).toEqual([]);
  });

  it('names relics by their game IDs', async () => {
    expect(await getRelicNamesByUniqueNames(db, ['/lith-b2', '/axi-a1', '/none'])).toEqual([
      'Axi A1',
      'Lith B2',
    ]);
    expect(await getRelicNamesByUniqueNames(db, [])).toEqual([]);
  });
});
