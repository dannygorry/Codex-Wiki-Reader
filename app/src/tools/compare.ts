import type { Item } from '@codex/shared';
import { formatStat, type StatUnit } from './statFormat';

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
  unit: StatUnit;
  higherIsBetter: boolean;
}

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
    unit: 'number',
    higherIsBetter,
  });
  return [
    {
      label: 'Mastery rank',
      read: (i) => finite(i.masteryReq),
      unit: 'number',
      higherIsBetter: false,
    },
    plain('Total damage', 'totalDamage'),
    plain(rateLabel, 'fireRate'),
    {
      label: 'Critical chance',
      read: stat('criticalChance'),
      unit: 'percent',
      higherIsBetter: true,
    },
    {
      label: 'Critical multiplier',
      read: stat('criticalMultiplier'),
      unit: 'multiplier',
      higherIsBetter: true,
    },
    { label: 'Status chance', read: stat('procChance'), unit: 'percent', higherIsBetter: true },
    plain('Magazine', 'magazineSize'),
    {
      label: 'Reload',
      read: stat('reloadTime'),
      unit: 'seconds',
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
    unit: 'number',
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
      a: x === null ? null : formatStat(x, spec.unit),
      b: y === null ? null : formatStat(y, spec.unit),
      better,
    });
  }
  return rows;
}
