import { loadList, saveJson } from './toolStore';

/** A slot of a saved build. Ids, not mods, so a build survives a bundle update. */
export interface SavedSlot {
  modId: string | null;
  rank: number;
  /** The slot's own polarity (what Forma set), not the mod's. */
  polarity: string | null;
}

export interface SavedBuild {
  id: string;
  name: string;
  /** The Warframe or weapon the build is for. */
  itemId: string;
  reactor: boolean;
  slots: SavedSlot[];
  aura: SavedSlot | null;
}

const key = (gameId: string) => `tools:builds:${gameId}`;

/** Newest first. */
export const listBuilds = (gameId: string): Promise<SavedBuild[]> =>
  loadList<SavedBuild>(key(gameId));

/**
 * Saves a build: a new one goes first, one with a known id is replaced where it is.
 * `capacity` is what the build uses and what it can hold; a build over capacity is refused.
 */
export async function saveBuild(
  gameId: string,
  build: SavedBuild,
  capacity: { used: number; available: number },
): Promise<void> {
  if (capacity.used > capacity.available) throw new Error('Over capacity');
  const all = await listBuilds(gameId);
  const at = all.findIndex((b) => b.id === build.id);
  if (at >= 0) all[at] = build;
  else all.unshift(build);
  await saveJson(key(gameId), all);
}

export async function deleteBuild(gameId: string, id: string): Promise<void> {
  const all = await listBuilds(gameId);
  await saveJson(
    key(gameId),
    all.filter((b) => b.id !== id),
  );
}
