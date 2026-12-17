import { groupSections } from './sections';

const s = (index: number, heading: string | null, level: number) => ({
  index,
  heading,
  level,
  html: '',
});

describe('groupSections', () => {
  it('folds level-3 sections into their level-2 parent and keeps the lead apart', () => {
    const groups = groupSections([
      s(0, null, 0),
      s(1, 'Acquisition', 2),
      s(2, 'Historical', 3),
      s(3, 'Trivia', 2),
    ]);
    expect(groups.map((g) => [g.heading, g.sections.map((x) => x.index)])).toEqual([
      [null, [0]],
      ['Acquisition', [1, 2]],
      ['Trivia', [3]],
    ]);
  });

  it('gives an orphan level-3 section its own group', () => {
    expect(groupSections([s(0, null, 0), s(1, 'Overview', 3)]).map((g) => g.heading)).toEqual([
      null,
      'Overview',
    ]);
  });
});
