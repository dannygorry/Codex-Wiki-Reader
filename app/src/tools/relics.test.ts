import {
  formatChance,
  rankSuggestions,
  REFINEMENTS,
  refinementLabel,
  type RelicHit,
} from './relics';

describe('relic helpers', () => {
  it('lists the refinements from the weakest to the strongest', () => {
    expect(REFINEMENTS).toEqual(['intact', 'exceptional', 'flawless', 'radiant']);
  });

  it('labels each refinement', () => {
    expect(REFINEMENTS.map(refinementLabel)).toEqual([
      'Intact',
      'Exceptional',
      'Flawless',
      'Radiant',
    ]);
  });

  it('shows a chance as a percentage with at most two decimals', () => {
    expect(formatChance(25.33)).toBe('25.33%');
    expect(formatChance(11)).toBe('11%');
    expect(formatChance(2)).toBe('2%');
    expect(formatChance(0.1 + 0.2)).toBe('0.3%');
  });
});

const hit = (relicId: string, itemName: string, chance: number, vaulted = false): RelicHit => ({
  relicId,
  name: relicId,
  era: relicId.split(' ')[0]!,
  vaulted,
  uniqueName: null,
  itemName,
  rarity: chance < 5 ? 'Rare' : chance < 15 ? 'Uncommon' : 'Common',
  chance,
});

describe('rankSuggestions', () => {
  it('ranks a relic with two wanted parts above one with a single, likelier part', () => {
    const out = rankSuggestions([
      hit('Lith A1', 'Braton Prime Barrel', 25.33),
      hit('Meso B2', 'Braton Prime Stock', 2),
      hit('Meso B2', 'Soma Prime Barrel', 11),
    ]);
    expect(out.map((s) => s.relicId)).toEqual(['Meso B2', 'Lith A1']);
    expect(out[0]!.parts.map((p) => p.itemName)).toEqual([
      'Soma Prime Barrel',
      'Braton Prime Stock',
    ]);
  });

  it('adds the chances of the parts into the score', () => {
    const [s] = rankSuggestions([
      hit('Axi C3', 'A Prime X', 25.33),
      hit('Axi C3', 'B Prime Y', 11),
    ]);
    expect(s!.score).toBe(36.33);
  });

  it('breaks ties on the part count by score, then by name', () => {
    const out = rankSuggestions([
      hit('Neo B', 'P Prime 1', 10),
      hit('Neo A', 'P Prime 2', 10),
      hit('Neo C', 'P Prime 3', 20),
    ]);
    expect(out.map((s) => s.relicId)).toEqual(['Neo C', 'Neo A', 'Neo B']);
  });

  it('carries the vaulted flag and returns nothing for no hits', () => {
    expect(rankSuggestions([hit('Axi V', 'P Prime 1', 10, true)])[0]!.vaulted).toBe(true);
    expect(rankSuggestions([])).toEqual([]);
  });
});
