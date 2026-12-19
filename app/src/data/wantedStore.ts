import { loadList, saveJson } from './toolStore';

const key = (gameId: string) => `tools:wanted:${gameId}`;

/** Item ids of the Prime items the player wants, in the order added. */
export const listWanted = (gameId: string): Promise<string[]> => loadList<string>(key(gameId));

/** Saves the list and gives it back. Adding an id already there changes nothing. */
export async function addWanted(gameId: string, id: string): Promise<string[]> {
  const all = await listWanted(gameId);
  if (all.includes(id)) return all;
  const next = [...all, id];
  await saveJson(key(gameId), next);
  return next;
}

export async function removeWanted(gameId: string, id: string): Promise<string[]> {
  const next = (await listWanted(gameId)).filter((w) => w !== id);
  await saveJson(key(gameId), next);
  return next;
}
