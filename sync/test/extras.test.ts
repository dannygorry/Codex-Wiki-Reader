import { describe, expect, it } from 'vitest';
import type { Item } from '@codex/shared';
import { relicsFromWfcd, type WfcdRelic } from '../src/adapters/warframe/extras';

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
