import type { Item, ItemRow } from '@codex/shared';
import type { BindValue, Db } from './db';
import { toItem } from './repo';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Items whose name starts with, then merely contains, `text` (case-insensitive).
 * `%` and `_` in the text are plain characters. `categoryIds` limits the search;
 * an empty list matches nothing.
 */
export async function findItemsByName(
  db: Db,
  text: string,
  limit = 20,
  categoryIds?: string[],
): Promise<Item[]> {
  const needle = text.trim();
  if (!needle || categoryIds?.length === 0) return [];
  const like = escapeLike(needle);
  const params: BindValue[] = [`%${like}%`];
  let where = "name LIKE ? ESCAPE '\\'";
  if (categoryIds) {
    where += ` AND category_id IN (${categoryIds.map(() => '?').join(', ')})`;
    params.push(...categoryIds);
  }
  params.push(`${like}%`, limit);
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT * FROM items WHERE ${where}
     ORDER BY CASE WHEN name LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, name COLLATE NOCASE
     LIMIT ?`,
    params,
  );
  return rows.map(toItem);
}
