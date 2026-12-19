import { formatChance, REFINEMENTS, refinementLabel } from './relics';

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
