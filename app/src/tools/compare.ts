import type { Item } from '@codex/shared';

/** One line of the comparison table. A side is null when the item has no value for it. */
export interface CompareRow {
  label: string;
  a: string | null;
  b: string | null;
  /** Which side wins; null for a tie, or when only one side has a value. */
  better: 'a' | 'b' | null;
}

interface Spec {
  label: string;
  read: (item: Item) => number | null;
  format: (n: number) => string;
  higherIsBetter: boolean;
}

const round = (n: number, digits = 2) => String(Math.round(n * 10 ** digits) / 10 ** digits);
const percent = (n: number) => `${round(n * 100, 1)}%`;

const finite = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const stat =
  (key: string) =>
  (item: Item): number | null =>
    finite(item.stats[key]);

const MELEE = new Set(['melee', 'arch-melee']);

function specs(a: Item, b: Item): Spec[] {
  const rateLabel =
    MELEE.has(a.categoryId) && MELEE.has(b.categoryId) ? 'Attack speed' : 'Fire rate';
  const plain = (label: string, key: string, higherIsBetter = true): Spec => ({
    label,
    read: stat(key),
    format: round,
    higherIsBetter,
  });
  return [
    {
      label: 'Mastery rank',
      read: (i) => finite(i.masteryReq),
      format: round,
      higherIsBetter: false,
    },
    plain('Total damage', 'totalDamage'),
    plain(rateLabel, 'fireRate'),
    {
      label: 'Critical chance',
      read: stat('criticalChance'),
      format: percent,
      higherIsBetter: true,
    },
    {
      label: 'Critical multiplier',
      read: stat('criticalMultiplier'),
      format: (n) => `${round(n, 1)}x`,
      higherIsBetter: true,
    },
    { label: 'Status chance', read: stat('procChance'), format: percent, higherIsBetter: true },
    plain('Magazine', 'magazineSize'),
    {
      label: 'Reload',
      read: stat('reloadTime'),
      format: (n) => `${round(n)} s`,
      higherIsBetter: false,
    },
    plain('Accuracy', 'accuracy'),
    plain('Multishot', 'multishot'),
    plain('Health', 'health'),
    plain('Shield', 'shield'),
    plain('Armor', 'armor'),
    plain('Energy', 'power'),
    plain('Sprint speed', 'sprintSpeed'),
  ];
}

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One spec per damage type ("damage.slash") that either item has. */
function damageSpecs(a: Item, b: Item): Spec[] {
  const types = new Set(
    [...Object.keys(a.stats), ...Object.keys(b.stats)]
      .filter((k) => k.startsWith('damage.'))
      .map((k) => k.slice('damage.'.length)),
  );
  return [...types].sort().map((type) => ({
    label: `Damage: ${capitalized(type)}`,
    read: stat(`damage.${type}`),
    format: round,
    higherIsBetter: true,
  }));
}

/** The stats of two items side by side, with the better value marked. Rows neither item has are left out. */
export function compareItems(a: Item, b: Item): CompareRow[] {
  const rows: CompareRow[] = [];
  for (const spec of [...specs(a, b), ...damageSpecs(a, b)]) {
    const [x, y] = [spec.read(a), spec.read(b)];
    if (x === null && y === null) continue;
    let better: CompareRow['better'] = null;
    if (x !== null && y !== null && x !== y) {
      better = x > y === spec.higherIsBetter ? 'a' : 'b';
    }
    rows.push({
      label: spec.label,
      a: x === null ? null : spec.format(x),
      b: y === null ? null : spec.format(y),
      better,
    });
  }
  return rows;
}
