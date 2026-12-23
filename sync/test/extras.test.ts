import { describe, expect, it } from 'vitest';
import type { Item } from '@codex/shared';
import {
  dropSourcesFrom,
  modsByName,
  modToSourceItem,
  relicDropRecords,
  relicsFromWfcd,
  type WfcdMod,
  type WfcdRelic,
} from '../src/adapters/warframe/extras';

const item = (id: string, name: string): Item => ({
  id,
  gameId: 'warframe',
  categoryId: 'primary',
  name,
  type: 'Rifle',
  masteryReq: 0,
  maxRank: 30,
  imageUrl: null,
  articleId: null,
  quickFacts: [],
  stats: {},
});

const items = [
  item('/braton', 'Braton'),
  item('/braton-prime', 'Braton Prime'),
  item('/trinity-prime', 'Trinity Prime'),
];

const reward = (name: string, rarity: string, chance: number) => ({
  chance,
  rarity,
  item: { name },
});

const relic = (name: string, rewards: WfcdRelic['rewards'], vaulted = false): WfcdRelic => ({
  name,
  vaulted,
  rewards,
});

describe('relicsFromWfcd', () => {
  it('merges the refinements of a relic into one relic', () => {
    const out = relicsFromWfcd(
      [
        relic('Axi A1 Intact', [reward('Braton Prime Barrel', 'Uncommon', 11)]),
        relic('Axi A1 Radiant', [reward('Braton Prime Barrel', 'Uncommon', 20)]),
      ],
      items,
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'Axi A1', name: 'Axi A1', era: 'Axi', gameId: 'warframe' });
    expect(out[0]!.rewards.map((r) => [r.refinement, r.chance])).toEqual([
      ['intact', 11],
      ['radiant', 20],
    ]);
  });

  it('takes the rarity from the intact chance, since WFCD calls common parts Uncommon', () => {
    const [r] = relicsFromWfcd(
      [
        relic('Axi A1 Intact', [
          reward('Forma Blueprint', 'Uncommon', 25.33),
          reward('Braton Prime Barrel', 'Uncommon', 11),
          reward('Soma Prime Stock', 'Rare', 2),
        ]),
        relic('Axi A1 Radiant', [
          reward('Forma Blueprint', 'Uncommon', 16.67),
          reward('Braton Prime Barrel', 'Uncommon', 20),
          reward('Soma Prime Stock', 'Rare', 10),
        ]),
      ],
      items,
    );
    const radiant = r!.rewards.filter((w) => w.refinement === 'radiant');
    expect(radiant.map((w) => [w.itemName, w.rarity])).toEqual([
      ['Forma Blueprint', 'Common'],
      ['Braton Prime Barrel', 'Uncommon'],
      ['Soma Prime Stock', 'Rare'],
    ]);
  });

  it('links a part to the longest matching Prime item, and Forma to none', () => {
    const [r] = relicsFromWfcd(
      [
        relic('Lith B2 Intact', [
          reward('Braton Prime Barrel', 'Common', 25.33),
          reward('Trinity Prime Systems Blueprint', 'Uncommon', 11),
          reward('Forma Blueprint', 'Common', 25.33),
        ]),
      ],
      items,
    );
    expect(r!.rewards.map((w) => [w.itemName, w.parentItemId])).toEqual([
      ['Braton Prime Barrel', '/braton-prime'],
      ['Trinity Prime Systems Blueprint', '/trinity-prime'],
      ['Forma Blueprint', null],
    ]);
  });

  it('gives a part with no matching Prime item no parent and does not throw', () => {
    const [r] = relicsFromWfcd(
      [relic('Neo N1 Intact', [reward('Ghost Prime Stock', 'Rare', 2)])],
      items,
    );
    expect(r!.rewards[0]).toMatchObject({ itemName: 'Ghost Prime Stock', parentItemId: null });
  });

  it('does not link a part to a non-Prime item with the same first word', () => {
    const [r] = relicsFromWfcd(
      [relic('Meso M1 Intact', [reward('Braton Handle', 'Common', 25)])],
      items,
    );
    expect(r!.rewards[0]!.parentItemId).toBeNull();
  });

  it('marks a relic vaulted when any of its entries is vaulted', () => {
    const [r] = relicsFromWfcd(
      [
        relic('Meso M2 Intact', [reward('Forma Blueprint', 'Common', 25)], true),
        relic('Meso M2 Radiant', [reward('Forma Blueprint', 'Common', 17)], false),
      ],
      items,
    );
    expect(r!.vaulted).toBe(true);
  });

  it('reads the era from the first word, including Requiem relics', () => {
    const out = relicsFromWfcd(
      [
        relic('Requiem I Intact', [reward('Mutalist Alad V Nav Coordinate', 'Common', 25)]),
        relic('Lith C3 Intact', [reward('Forma Blueprint', 'Common', 25)]),
      ],
      items,
    );
    expect(out.map((r) => [r.id, r.era])).toEqual([
      ['Requiem I', 'Requiem'],
      ['Lith C3', 'Lith'],
    ]);
  });

  it("keeps the Intact record's game ID, which the live feed names relics by", () => {
    const [r] = relicsFromWfcd(
      [
        {
          name: 'Lith S20 Radiant',
          uniqueName: '/P/T1VoidProjectionSevagothHydroidVaultAPlatinum',
        },
        { name: 'Lith S20 Intact', uniqueName: '/P/T1VoidProjectionSevagothHydroidVaultABronze' },
      ],
      items,
    );
    expect(r!.uniqueName).toBe('/P/T1VoidProjectionSevagothHydroidVaultABronze');
  });

  it('skips entries without a refinement suffix or rewards, and repeated parts', () => {
    const out = relicsFromWfcd(
      [
        relic('Mystery Relic', [reward('Forma Blueprint', 'Common', 25)]),
        { name: 'Axi A9 Intact', vaulted: false },
        relic('Axi A10 Intact', [
          reward('Forma Blueprint', 'Common', 25),
          reward('Forma Blueprint', 'Common', 25),
        ]),
      ],
      items,
    );
    expect(out.map((r) => r.id)).toEqual(['Axi A9', 'Axi A10']);
    expect(out[0]!.rewards).toEqual([]);
    expect(out[1]!.rewards).toHaveLength(1);
  });
});

describe('modToSourceItem', () => {
  const serration: WfcdMod = {
    uniqueName: '/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod',
    name: 'Serration',
    type: 'Primary Mod',
    category: 'Mods',
    polarity: 'madurai',
    rarity: 'Uncommon',
    baseDrain: 4,
    fusionLimit: 3,
    compatName: 'Rifle',
    wikiaUrl: 'https://wiki.warframe.com/w/Serration',
    wikiaThumbnail: 'https://wiki.warframe.com/images/Serration.png',
    levelStats: [
      { stats: ['+15% Damage'] },
      { stats: ['+30% Damage'] },
      { stats: ['+45% Damage'] },
      { stats: ['+60% Damage'] },
    ],
  };

  it('turns a mod into an item in the mods category', () => {
    const s = modToSourceItem(serration)!;
    expect(s.item).toMatchObject({
      id: serration.uniqueName,
      gameId: 'warframe',
      categoryId: 'mods',
      name: 'Serration',
      type: 'Primary Mod',
      maxRank: 3,
      masteryReq: null,
      imageUrl: 'https://wiki.warframe.com/images/Serration.png',
    });
    expect(s.wikiTitle).toBe('Serration');
    expect(s.item.quickFacts).toEqual([
      { label: 'Polarity', value: 'Madurai' },
      { label: 'Drain', value: '4' },
      { label: 'Rarity', value: 'Uncommon' },
      { label: 'Compatible with', value: 'Rifle' },
    ]);
  });

  it('keeps the level stats as a JSON string of one line list per rank', () => {
    const { stats } = modToSourceItem(serration)!.item;
    expect(typeof stats.levelStats).toBe('string');
    const levels = JSON.parse(stats.levelStats as string) as string[][];
    expect(levels).toHaveLength(4);
    expect(levels[3]).toEqual(['+60% Damage']);
    expect(stats).toMatchObject({
      baseDrain: 4,
      fusionLimit: 3,
      polarity: 'madurai',
      compatName: 'Rifle',
    });
  });

  it('still makes an item for a mod with no level stats, drops or rank', () => {
    const s = modToSourceItem({
      uniqueName: '/x',
      name: 'Plain Mod',
      type: 'Warframe Mod',
      category: 'Mods',
    })!;
    expect(s.item.maxRank).toBeNull();
    expect(JSON.parse(s.item.stats.levelStats as string)).toEqual([]);
    expect(s.item.quickFacts).toEqual([]);
    expect(s.wikiTitle).toBe('Plain Mod');
  });

  it('skips internal records that are not real mods', () => {
    for (const name of ['Spidersetmod', 'Sampleantiqueupgrade']) {
      expect(
        modToSourceItem({ uniqueName: '/z', name, type: 'Warframe Mod', category: 'Mods' }),
      ).toBeNull();
    }
    expect(
      modToSourceItem({
        uniqueName: '/z',
        name: 'Soaring Strike',
        type: 'Warframe Mod',
        category: 'Mods',
      }),
    ).not.toBeNull();
  });

  it('skips rivens, Peculiar mods and focus ways', () => {
    for (const type of ['Melee Riven Mod', 'Peculiar Mod', 'Focus Way']) {
      expect(modToSourceItem({ uniqueName: '/y', name: 'N', type, category: 'Mods' })).toBeNull();
    }
  });
});

describe('modsByName', () => {
  it('keeps the highest-rank record when WFCD lists a name twice', () => {
    const beginner: WfcdMod = {
      uniqueName: '/b',
      name: 'Serration',
      category: 'Mods',
      fusionLimit: 3,
    };
    const real: WfcdMod = {
      uniqueName: '/r',
      name: 'Serration',
      category: 'Mods',
      fusionLimit: 10,
    };
    const other: WfcdMod = {
      uniqueName: '/o',
      name: 'Vitality',
      category: 'Mods',
      fusionLimit: 10,
    };
    expect(modsByName([beginner, real, other]).map((m) => m.uniqueName)).toEqual(['/r', '/o']);
  });

  it('breaks a tie on rank by the longer level list, then the first listed', () => {
    const a: WfcdMod = { uniqueName: '/a', name: 'Adaptation', category: 'Mods', fusionLimit: 10 };
    const b: WfcdMod = { ...a, uniqueName: '/b', levelStats: [{ stats: ['x'] }] };
    expect(modsByName([a, b])[0]!.uniqueName).toBe('/b');
    expect(modsByName([a, { ...a, uniqueName: '/c' }])[0]!.uniqueName).toBe('/a');
  });
});

describe('relicDropRecords', () => {
  const drop = {
    location: 'Ceres/Seimeni (Defense), Rotation B',
    type: 'Meso K9 Relic',
    chance: 1.47,
    rarity: 'Rare',
  };

  it('gives each relic one drop record named "<relic> Relic", from its Intact record', () => {
    const records = relicDropRecords([
      { name: 'Meso K9 Intact', drops: [drop] },
      { name: 'Meso K9 Radiant', drops: [drop] },
      { name: 'Axi A1 Intact', vaulted: true, drops: [] },
    ]);
    expect(records.map((r) => r.name)).toEqual(['Meso K9 Relic']);
    expect(dropSourcesFrom(records, 'warframe')).toEqual([
      {
        gameId: 'warframe',
        itemName: 'Meso K9 Relic',
        source: 'Ceres/Seimeni (Defense), Rotation B',
        rarity: 'Rare',
        chance: 1.47,
      },
    ]);
  });
});

describe('dropSourcesFrom', () => {
  it('reads location, rarity and chance, and keeps null when the record gives none', () => {
    const out = dropSourcesFrom(
      [
        {
          uniqueName: '/s',
          name: 'Serration',
          category: 'Mods',
          drops: [
            { location: 'Scorpion', type: 'Serration', chance: 0.22, rarity: 'Rare' },
            { location: 'Lephantis', type: 'Serration' },
          ],
        },
      ],
      'warframe',
    );
    expect(out).toEqual([
      {
        gameId: 'warframe',
        itemName: 'Serration',
        source: 'Scorpion',
        rarity: 'Rare',
        chance: 0.22,
      },
      {
        gameId: 'warframe',
        itemName: 'Serration',
        source: 'Lephantis',
        rarity: null,
        chance: null,
      },
    ]);
  });

  it('ignores drops of a different item whose name contains this one', () => {
    const out = dropSourcesFrom(
      [
        {
          uniqueName: '/s',
          name: 'Serration',
          category: 'Mods',
          drops: [
            { location: 'A', type: 'Spectral Serration', chance: 1, rarity: 'Rare' },
            { location: 'B', type: 'Serration (Trinity)', chance: 2, rarity: 'Rare' },
          ],
        },
      ],
      'warframe',
    );
    expect(out.map((d) => d.source)).toEqual(['B']);
  });

  it('keeps a resource amount in the source, drops repeated rows, and handles no drops', () => {
    const ferrite: WfcdMod = {
      uniqueName: '/f',
      name: 'Ferrite',
      category: 'Misc',
      drops: [
        { location: 'Earth/Cervantes', type: '300X Ferrite', chance: 12.18, rarity: 'Uncommon' },
        { location: 'Earth/Cervantes', type: '300X Ferrite', chance: 12.18, rarity: 'Uncommon' },
        { location: 'Mars/Ara', type: 'Ferrite', chance: 5, rarity: 'Common' },
      ],
    };
    const out = dropSourcesFrom(
      [
        ferrite,
        { uniqueName: '/n', name: 'Neurodes', category: 'Misc', drops: [] },
        { uniqueName: '/o', name: 'Orokin Cell', category: 'Misc' },
      ],
      'warframe',
    );
    expect(out.map((d) => [d.itemName, d.source])).toEqual([
      ['Ferrite', 'Earth/Cervantes (300x)'],
      ['Ferrite', 'Mars/Ara'],
    ]);
  });
});
