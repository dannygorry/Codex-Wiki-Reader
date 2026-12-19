/** How a stat value is written: a plain number, a chance (0.3 → 30%), a multiplier or a time. */
export type StatUnit = 'number' | 'percent' | 'multiplier' | 'seconds';

const round = (n: number, digits = 2) => String(Math.round(n * 10 ** digits) / 10 ** digits);

export function formatStat(n: number, unit: StatUnit): string {
  switch (unit) {
    case 'percent':
      return `${round(n * 100, 1)}%`;
    case 'multiplier':
      return `${round(n, 1)}x`;
    case 'seconds':
      return `${round(n)} s`;
    default:
      return round(n);
  }
}
