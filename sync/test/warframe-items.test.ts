import { describe, expect, it } from 'vitest';
import { warframeAdapter } from '../src/adapters/warframe';
import { categoryFor, titleFromWikiUrl, toSourceItem } from '../src/adapters/warframe/items';

describe('Warframe item mapping', () => {
  it('maps WFCD categories and leaves out non-masterable items', () => {
    expect(categoryFor({ uniqueName: 'a', name: 'A', masterable: true, category: 'Primary' })).toBe(
      'primary',
    );
    expect(
      categoryFor({
        uniqueName: 'a',
        name: 'A',
        masterable: true,
        category: 'Primary',
        productCategory: 'SentinelWeapons',
      }),
    ).toBe('companion-weapons');
    expect(
      categoryFor({
        uniqueName: 'a',
        name: 'A',
        masterable: true,
        category: 'Warframes',
        type: 'Necramech',
      }),
    ).toBe('necramechs');
    expect(
      categoryFor({ uniqueName: 'a', name: 'A', masterable: false, category: 'Primary' }),
    ).toBeNull();
  });

  it('maps companions, vehicles and the parts of modular items that earn mastery', () => {
    const cat = (raw: Partial<Parameters<typeof categoryFor>[0]>) =>
      categoryFor({ uniqueName: '/x', name: 'X', masterable: true, ...raw });
    expect(cat({ category: 'Pets', type: 'Pets' })).toBe('companions');
    expect(cat({ category: 'Sentinels', type: 'Sentinel' })).toBe('sentinels');
    expect(cat({ category: 'Archwing', type: 'Archwing' })).toBe('archwings');
    expect(cat({ category: 'Melee', type: 'Zaw Component' })).toBe('zaws');
    expect(cat({ category: 'Misc', type: 'Kitgun Component' })).toBe('kitguns');
    expect(cat({ category: 'Misc', type: 'K-Drive Component' })).toBe('k-drives');
    // Grips, links and loaders earn nothing: WFCD marks them not masterable.
    expect(cat({ category: 'Melee', type: 'Zaw Component', masterable: false })).toBeNull();
    expect(cat({ category: 'Pets', type: 'Pet Parts', masterable: false })).toBeNull();
  });

  it('counts Amp prisms and the Sirocco as Amps, though WFCD marks prisms not masterable', () => {
    expect(
      categoryFor({
        uniqueName: '/p',
        name: 'Raplak Prism',
        masterable: false,
        category: 'Misc',
        type: 'Amp',
      }),
    ).toBe('amps');
    expect(
      categoryFor({
        uniqueName: '/b',
        name: 'Anspatha Brace',
        masterable: false,
        category: 'Misc',
        type: 'Amp',
      }),
    ).toBeNull();
    expect(
      categoryFor({
        uniqueName: '/Lotus/Weapons/Operator/Pistols/DrifterPistol/DrifterPistolPlayerWeapon',
        name: 'Sirocco',
        masterable: true,
        category: 'Primary',
        type: 'Pistol',
      }),
    ).toBe('amps');
  });

  it('labels companions and modular parts clearly and gives companions frame stats', () => {
    const { item } = toSourceItem(
      {
        uniqueName: '/k',
        name: 'Helminth Charger',
        masterable: true,
        category: 'Pets',
        type: 'Pets',
        health: 75,
      },
      'warframe',
    )!;
    expect(item.type).toBe('Companion');
    expect(item.quickFacts.find((f) => f.label === 'Health')?.value).toBe('75');
    const zaw = toSourceItem(
      {
        uniqueName: '/z',
        name: 'Plague Keewar',
        masterable: true,
        category: 'Melee',
        type: 'Zaw Component',
      },
      'warframe',
    )!;
    expect(zaw.item.type).toBe('Zaw strike');
    const mech = toSourceItem(
      {
        uniqueName: '/m',
        name: 'Voidrig',
        masterable: true,
        category: 'Warframes',
        type: 'Necramech',
      },
      'warframe',
    )!;
    expect(mech.item.maxRank).toBe(40);
  });

  it('keeps each non-zero damage type as damage.<type> in stats', () => {
    const { item } = toSourceItem(
      {
        uniqueName: '/w',
        name: 'Braton',
        masterable: true,
        category: 'Primary',
        totalDamage: 34,
        damage: { slash: 21, puncture: 12.25, impact: 1.75, heat: 0 },
      },
      'warframe',
    )!;
    expect(item.stats).toMatchObject({
      'damage.slash': 21,
      'damage.puncture': 12.25,
      'damage.impact': 1.75,
    });
    expect(item.stats).not.toHaveProperty('damage.heat');
    expect(item.stats).not.toHaveProperty('damage');
  });

  it('ignores a damage object that holds anything but numbers', () => {
    const { item } = toSourceItem(
      {
        uniqueName: '/w',
        name: 'X',
        masterable: true,
        category: 'Primary',
        damage: { slash: 'many', blast: null, cold: 5 },
      },
      'warframe',
    )!;
    expect(Object.keys(item.stats).filter((k) => k.startsWith('damage.'))).toEqual(['damage.cold']);
  });

  it('reads wiki titles from WFCD URLs', () => {
    expect(titleFromWikiUrl('https://wiki.warframe.com/w/Excalibur%2FPrime')).toBe(
      'Excalibur/Prime',
    );
    expect(titleFromWikiUrl('https://wiki.warframe.com/w/Kuva_Bramma')).toBe('Kuva Bramma');
    expect(titleFromWikiUrl(undefined)).toBeNull();
  });

  it('uses rank 40 when WFCD says so, 30 otherwise, and fixes mislabelled melee types', () => {
    const kuva = toSourceItem(
      {
        uniqueName: 'k',
        name: 'Kuva Bramma',
        masterable: true,
        category: 'Primary',
        type: 'Bow',
        maxLevelCap: 40,
      },
      'warframe',
    );
    const melee = toSourceItem(
      { uniqueName: 'm', name: 'Prova', masterable: true, category: 'Melee', type: 'Rifle' },
      'warframe',
    );
    expect(kuva?.item.maxRank).toBe(40);
    expect(melee?.item.maxRank).toBe(30);
    expect(melee?.item.type).toBe('Melee');
  });

  it('loads real sample items from the pinned @wfcd/items', async () => {
    const items = await warframeAdapter.loadItems({ only: ['Excalibur', 'Braton', 'Kuva Bramma'] });
    expect(items.map((i) => i.item.name)).toEqual(['Braton', 'Excalibur', 'Kuva Bramma']);
    const exc = items.find((i) => i.item.name === 'Excalibur')!;
    expect(exc.item.id).toBe('/Lotus/Powersuits/Excalibur/Excalibur');
    expect(exc.item.categoryId).toBe('warframes');
    expect(exc.item.quickFacts.map((f) => f.label)).toContain('Health');
    expect(exc.wikiTitle).toBe('Excalibur');
  });

  it('declares every category it can produce', async () => {
    const items = await warframeAdapter.loadItems();
    const declared = new Set(warframeAdapter.categories.map((c) => c.id));
    for (const s of items) expect(declared).toContain(s.item.categoryId);
    expect(items.length).toBeGreaterThan(500);
  });
});
