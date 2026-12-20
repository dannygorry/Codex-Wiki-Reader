import { loadJson, saveJson } from '../data/toolStore';

/**
 * Live Warframe world state from warframestat.us. This module is the only place that knows the
 * feed's shape: screens use the types below, so a change of source means changing this file only.
 * PC, PlayStation, Xbox and Switch share one world state, so the PC feed serves every platform.
 */
export const WORLD_STATE_URL = 'https://api.warframestat.us/pc/?language=en';
const TIMEOUT_MS = 15_000;
const SAVED_KEY = 'live:worldstate:warframe';

/** Relic eras in the game's order. Omnia fissures accept a relic of any era. */
export const ERAS = ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia'] as const;

export interface Fissure {
  id: string;
  node: string;
  missionType: string;
  enemy: string;
  era: string;
  steelPath: boolean;
  voidStorm: boolean;
  /** End time, in ms since the epoch. */
  expiry: number;
}

export type CycleId = 'cetus' | 'vallis' | 'cambion' | 'zariman' | 'duviri';

export interface Cycle {
  id: CycleId;
  name: string;
  /** The current state as the feed names it: day, night, warm, cold, fass, vome, ... */
  state: string;
  expiry: number;
}

export interface SortieMission {
  missionType: string;
  node: string;
  modifier: string;
  modifierDescription: string;
}

export interface Sortie {
  boss: string;
  faction: string;
  expiry: number;
  missions: SortieMission[];
}

export interface BaroItem {
  item: string;
  ducats: number;
  credits: number;
}

export interface VoidTrader {
  location: string;
  /** When he arrives (in the future while he is away). */
  activation: number;
  /** When he leaves. */
  expiry: number;
  inventory: BaroItem[];
}

export interface WorldState {
  fissures: Fissure[];
  cycles: Cycle[];
  sortie: Sortie | null;
  voidTrader: VoidTrader | null;
}

export interface SavedWorldState {
  fetchedAt: number;
  data: WorldState;
}

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null;
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const time = (v: unknown): number | null => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : t;
};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function fissure(v: unknown): Fissure | null {
  const o = obj(v);
  const id = str(o?.id);
  const node = str(o?.node);
  const era = str(o?.tier);
  const expiry = time(o?.expiry);
  if (!o || !id || !node || !era || expiry === null) return null;
  return {
    id,
    node,
    missionType: str(o.missionType) ?? 'Mission',
    // For nodes the feed cannot name yet it repeats the node code as the enemy.
    enemy: str(o.enemy) === node ? '' : (str(o.enemy) ?? ''),
    era,
    steelPath: o.isHard === true,
    voidStorm: o.isStorm === true,
    expiry,
  };
}

const CYCLES: { id: CycleId; key: string; name: string }[] = [
  { id: 'cetus', key: 'cetusCycle', name: 'Cetus' },
  { id: 'vallis', key: 'vallisCycle', name: 'Orb Vallis' },
  { id: 'cambion', key: 'cambionCycle', name: 'Cambion Drift' },
  { id: 'zariman', key: 'zarimanCycle', name: 'Zariman' },
  { id: 'duviri', key: 'duviriCycle', name: 'Duviri' },
];

function cycle(raw: Obj, c: (typeof CYCLES)[number]): Cycle | null {
  const o = obj(raw[c.key]);
  const state = str(o?.state);
  const expiry = time(o?.expiry);
  return state && expiry !== null ? { id: c.id, name: c.name, state, expiry } : null;
}

function sortie(v: unknown): Sortie | null {
  const o = obj(v);
  const expiry = time(o?.expiry);
  if (!o || expiry === null) return null;
  const missions = list(o.variants).flatMap((m): SortieMission[] => {
    const mo = obj(m);
    const missionType = str(mo?.missionType);
    if (!mo || !missionType) return [];
    return [
      {
        missionType,
        node: str(mo.node) ?? '',
        modifier: str(mo.modifier) ?? '',
        modifierDescription: str(mo.modifierDescription) ?? '',
      },
    ];
  });
  return { boss: str(o.boss) ?? '', faction: str(o.faction) ?? '', expiry, missions };
}

function voidTrader(v: unknown): VoidTrader | null {
  const o = obj(v);
  const activation = time(o?.activation);
  const expiry = time(o?.expiry);
  if (!o || activation === null || expiry === null) return null;
  const inventory = list(o.inventory).flatMap((i): BaroItem[] => {
    const io = obj(i);
    const item = str(io?.item);
    return io && item ? [{ item, ducats: num(io.ducats), credits: num(io.credits) }] : [];
  });
  return { location: str(o.location) ?? 'a relay', activation, expiry, inventory };
}

/** The parts of the feed the app uses. A missing or unreadable section is empty, never an error. */
export function parseWorldState(raw: unknown): WorldState {
  const o = obj(raw) ?? {};
  return {
    fissures: list(o.fissures).flatMap((f) => fissure(f) ?? []),
    cycles: CYCLES.flatMap((c) => cycle(o, c) ?? []),
    sortie: sortie(o.sortie),
    voidTrader: voidTrader(o.voidTrader),
  };
}

/** Fetches and parses the feed. Rejects on a network error, a timeout or an error status. */
export async function fetchWorldState(fetchImpl: typeof fetch = fetch): Promise<WorldState> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(WORLD_STATE_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`World state request failed with status ${res.status}`);
    return parseWorldState(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

export async function loadSavedWorldState(): Promise<SavedWorldState | null> {
  const saved = await loadJson<SavedWorldState | null>(SAVED_KEY, null);
  return saved && typeof saved.fetchedAt === 'number' && obj(saved.data) ? saved : null;
}

export function saveWorldState(saved: SavedWorldState): Promise<void> {
  return saveJson(SAVED_KEY, saved);
}

/**
 * Cycles with fixed lengths, as [state, seconds] in order. Cambion Drift follows Cetus (Fass by
 * day, Vome by night). Used only when the feed's end time has passed and it has not caught up.
 */
const FIXED_CYCLES: Partial<Record<CycleId, [string, number][]>> = {
  cetus: [
    ['day', 6000],
    ['night', 3000],
  ],
  cambion: [
    ['fass', 6000],
    ['vome', 3000],
  ],
  vallis: [
    ['warm', 400],
    ['cold', 1200],
  ],
};

/**
 * The cycle as it is at `now`. Cetus, Orb Vallis and Cambion Drift are rolled forward from the
 * feed's last end time when the feed lags; any other ended cycle is returned unchanged (the
 * screen shows it as changing until new data arrives).
 */
export function currentCycle(cycle: Cycle, now: number): Cycle {
  const phases = FIXED_CYCLES[cycle.id];
  if (cycle.expiry > now || !phases) return cycle;
  let i = phases.findIndex(([state]) => state === cycle.state);
  if (i === -1) return cycle;
  let expiry = cycle.expiry;
  while (expiry <= now) {
    i = (i + 1) % phases.length;
    expiry += phases[i]![1] * 1000;
  }
  return { ...cycle, state: phases[i]![0], expiry };
}

const eraRank = (era: string): number => {
  const i = (ERAS as readonly string[]).indexOf(era);
  return i === -1 ? ERAS.length : i;
};

export type FissureKind = 'normal' | 'steel' | 'storm';

/** Open fissures of one kind (normal by default), optionally of one era, by era then time left. */
export function activeFissures(
  fissures: Fissure[],
  now: number,
  filter: { kind?: FissureKind; era?: string } = {},
): Fissure[] {
  const kind = filter.kind ?? 'normal';
  return fissures
    .filter(
      (f) =>
        f.expiry > now &&
        (kind === 'storm' ? f.voidStorm : !f.voidStorm && f.steelPath === (kind === 'steel')) &&
        (!filter.era || f.era === filter.era),
    )
    .sort((a, b) => eraRank(a.era) - eraRank(b.era) || a.expiry - b.expiry);
}

/** Open normal fissures where a relic of `era` can be opened: that era's, plus Omnia. */
export function fissuresForEra(fissures: Fissure[], era: string, now: number): Fissure[] {
  return activeFissures(fissures, now).filter((f) => f.era === era || f.era === 'Omnia');
}

/** 5d 1h, 1h 22m, 23m 10s, 45s: the two largest units of the time left. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}
