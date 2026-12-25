import { loadJson, saveJson } from './toolStore';

/** How many of each relic the player owns, by relic id (the relic's name, e.g. "Meso K9"). */
export type OwnedRelics = Readonly<Record<string, number>>;

const MAX = 999;
const key = (gameId: string) => `tools:owned:${gameId}`;

/** A whole count from 0 to 999. */
const clamp = (count: number) => Math.min(MAX, Math.max(0, Math.floor(count)));

/** Keeps only entries with a positive number; anything that is not an object reads as empty. */
function parse(value: unknown): OwnedRelics {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const owned: Record<string, number> = {};
  for (const [id, count] of Object.entries(value)) {
    if (typeof count === 'number' && Number.isFinite(count) && clamp(count) > 0)
      owned[id] = clamp(count);
  }
  return owned;
}

const read = async (gameId: string): Promise<OwnedRelics> =>
  parse(await loadJson<unknown>(key(gameId), {}));

/** Saves run one at a time, so two quick changes cannot overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();

/** The relics the player has entered counts for, once the saves already started are done. */
export async function listOwned(gameId: string): Promise<OwnedRelics> {
  await queue;
  return read(gameId);
}

/** The owned relic ids in name order, so the same counts always give the same list. */
export const ownedIds = (owned: OwnedRelics): string[] =>
  Object.keys(owned).sort((a, b) => a.localeCompare(b));

/** Sets one relic's count (0 removes it), saves the counts and gives them back. */
export function setOwned(gameId: string, relicId: string, count: number): Promise<OwnedRelics> {
  const run = queue.then(async () => {
    const { [relicId]: _old, ...rest } = await read(gameId);
    const next = clamp(count) > 0 ? { ...rest, [relicId]: clamp(count) } : rest;
    await saveJson(key(gameId), next);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
