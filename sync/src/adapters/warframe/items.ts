import type { Item, QuickFact } from '@codex/shared';
import type { SourceItem } from '../types';

/** The subset of a @wfcd/items record that we read. */
export interface WfcdItem {
  uniqueName: string;
  name: string;
  type?: string;
  category?: string;
  productCategory?: string;
  masterable?: boolean;
  masteryReq?: number;
  maxLevelCap?: number;
  wikiaUrl?: string;
  wikiaThumbnail?: string;
  releaseDate?: string;
  [key: string]: unknown;
}

/** The Drifter's Sirocco, which WFCD files as a pistol but the game ranks as an Amp. */
const SIROCCO = '/Lotus/Weapons/Operator/Pistols/DrifterPistol/DrifterPistolPlayerWeapon';

/** Maps a WFCD record to one of our category IDs, or null to leave it out. */
export function categoryFor(raw: WfcdItem): string | null {
  // Each Amp prism earns mastery, though WFCD marks prisms as not masterable.
  if ((raw.type === 'Amp' && raw.name.endsWith(' Prism')) || raw.uniqueName === SIROCCO) {
    return 'amps';
  }
  if (!raw.masterable) return null;
  // Modular items earn mastery once per strike, chamber or board; their other parts do not.
  switch (raw.type) {
    case 'Zaw Component':
      return 'zaws';
    case 'Kitgun Component':
      return 'kitguns';
    case 'K-Drive Component':
      return 'k-drives';
    case 'Necramech':
      return 'necramechs';
  }
  if (raw.type?.includes('Component')) return null;
  if (raw.productCategory === 'SentinelWeapons') return 'companion-weapons';
  switch (raw.category) {
    case 'Warframes':
      return raw.type === 'Warframe' ? 'warframes' : null;
    case 'Pets':
      return 'companions';
    case 'Sentinels':
      return 'sentinels';
    case 'Archwing':
      return 'archwings';
    case 'Primary':
      return 'primary';
    case 'Secondary':
      return 'secondary';
    case 'Melee':
      return 'melee';
    case 'Arch-Gun':
      return 'arch-gun';
    case 'Arch-Melee':
      return 'arch-melee';
    default:
      return null;
  }
}

/** "https://wiki.warframe.com/w/Excalibur%2FPrime" → "Excalibur/Prime" */
export function titleFromWikiUrl(url: string | undefined): string | null {
  if (!url) return null;
  const match = /\/w\/(.+)$/.exec(url);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).replace(/_/g, ' ');
  } catch {
    return null;
  }
}

/** Categories with health, shields and armor rather than weapon stats. */
const FRAME_LIKE = new Set(['warframes', 'companions', 'sentinels', 'archwings', 'necramechs']);

const pct = (n: unknown) => (typeof n === 'number' ? `${Math.round(n * 1000) / 10}%` : null);
const num = (n: unknown, digits = 2) =>
  typeof n === 'number' ? String(Math.round(n * 10 ** digits) / 10 ** digits) : null;

function facts(pairs: [string, string | null][]): QuickFact[] {
  return pairs
    .filter((p): p is [string, string] => p[1] !== null)
    .map(([label, value]) => ({ label, value }));
}

export function quickFactsFor(
  raw: WfcdItem,
  categoryId: string,
  maxRank: number | null,
): QuickFact[] {
  const common: [string, string | null][] = [
    ['Mastery rank', raw.masteryReq !== undefined ? String(raw.masteryReq) : null],
    ['Max rank', maxRank !== null ? String(maxRank) : null],
  ];
  if (FRAME_LIKE.has(categoryId)) {
    return facts([
      ['Health', num(raw.health, 0)],
      ['Shield', num(raw.shield, 0)],
      ['Armor', num(raw.armor, 0)],
      ['Energy', num(raw.power, 0)],
      ['Sprint speed', num(raw.sprintSpeed)],
      ...common,
      ['Released', typeof raw.releaseDate === 'string' ? raw.releaseDate : null],
    ]);
  }
  return facts([
    ['Type', raw.type ?? null],
    ['Total damage', num(raw.totalDamage, 1)],
    ['Critical chance', pct(raw.criticalChance)],
    [
      'Critical multiplier',
      typeof raw.criticalMultiplier === 'number' ? `${num(raw.criticalMultiplier, 1)}x` : null,
    ],
    ['Status chance', pct(raw.procChance)],
    [
      categoryId === 'melee' || categoryId === 'arch-melee' ? 'Attack speed' : 'Fire rate',
      num(raw.fireRate),
    ],
    ['Magazine', num(raw.magazineSize, 0)],
    ['Reload', typeof raw.reloadTime === 'number' ? `${num(raw.reloadTime, 2)} s` : null],
    ['Trigger', typeof raw.trigger === 'string' ? raw.trigger : null],
    ...common,
  ]);
}

/** Keeps only flat values, so stats stay small and JSON-safe. */
function scalarStats(raw: WfcdItem): Item['stats'] {
  const out: Item['stats'] = {};
  for (const [k, v] of Object.entries(raw)) {
    if (['string', 'number', 'boolean'].includes(typeof v) && k !== 'description') {
      out[k] = v as string | number | boolean;
    }
  }
  // WFCD keeps the damage types in a nested object; flatten the non-zero ones for comparing.
  if (raw.damage && typeof raw.damage === 'object') {
    for (const [type, v] of Object.entries(raw.damage)) {
      if (typeof v === 'number' && v !== 0) out[`damage.${type}`] = v;
    }
  }
  return out;
}

const MELEE_TYPES = new Set(['Melee']);

/** Clearer names than WFCD's for the type line ("Pets", "Zaw Component"). */
const TYPE_LABELS: Record<string, string> = {
  companions: 'Companion',
  zaws: 'Zaw strike',
  kitguns: 'Kitgun chamber',
  'k-drives': 'K-Drive board',
  amps: 'Amp',
};

export function toSourceItem(raw: WfcdItem, gameId: string): SourceItem | null {
  const categoryId = categoryFor(raw);
  if (!categoryId) return null;
  // Necramechs rank to 40 with Forma, like Kuva weapons, but WFCD gives them no level cap.
  const maxRank = categoryId === 'necramechs' ? 40 : (raw.maxLevelCap ?? 30);
  let type = TYPE_LABELS[categoryId] ?? raw.type ?? categoryId;
  // WFCD labels a few melee weapons "Rifle"; trust the category instead.
  if (categoryId === 'melee' && !MELEE_TYPES.has(type)) type = 'Melee';
  return {
    item: {
      id: raw.uniqueName,
      gameId,
      categoryId,
      name: raw.name,
      type,
      masteryReq: raw.masteryReq ?? null,
      maxRank,
      imageUrl: raw.wikiaThumbnail ?? null,
      quickFacts: quickFactsFor(raw, categoryId, maxRank),
      stats: scalarStats(raw),
    },
    wikiTitle: titleFromWikiUrl(raw.wikiaUrl) ?? raw.name,
  };
}
