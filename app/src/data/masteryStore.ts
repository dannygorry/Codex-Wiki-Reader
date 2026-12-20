import { loadList, saveJson } from './toolStore';

const key = (gameId: string) => `tools:mastered:${gameId}`;

/** Item ids the player has marked as mastered, in the order they were marked. */
export const listMastered = (gameId: string): Promise<string[]> => loadList<string>(key(gameId));

/**
 * Marks (or unmarks) every id, saves the list and gives it back. An id already marked
 * is not added twice; an id that was not marked is ignored when unmarking.
 */
export async function setMastered(
  gameId: string,
  ids: string[],
  mastered: boolean,
): Promise<string[]> {
  const current = await listMastered(gameId);
  const next = mastered
    ? [...current, ...ids.filter((id, i) => !current.includes(id) && ids.indexOf(id) === i)]
    : current.filter((id) => !ids.includes(id));
  await saveJson(key(gameId), next);
  return next;
}
