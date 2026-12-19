import { formatStat } from './statFormat';

describe('formatStat', () => {
  it('rounds plain numbers to two decimals', () => {
    expect(formatStat(30, 'number')).toBe('30');
    expect(formatStat(25.555, 'number')).toBe('25.56');
  });

  it('shows chances as percentages with one decimal', () => {
    expect(formatStat(0.228, 'percent')).toBe('22.8%');
    expect(formatStat(0.3, 'percent')).toBe('30%');
  });

  it('shows multipliers and seconds with their unit', () => {
    expect(formatStat(2.5, 'multiplier')).toBe('2.5x');
    expect(formatStat(1.25, 'seconds')).toBe('1.25 s');
  });
});
