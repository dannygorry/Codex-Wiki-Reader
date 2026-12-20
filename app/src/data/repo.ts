import {
  BUNDLE_SCHEMA_VERSION,
  META_KEYS,
  type Article,
  type ArticleRow,
  type ArticleTabRow,
  type Category,
  type CategoryGroupId,
  type CategoryRow,
  type Game,
  type GameRow,
  type Item,
  type ItemRow,
  type SectionRow,
} from '@codex/shared';
import type { Db } from './db';

export interface CategorySummary extends Category {
  itemCount: number;
  /** An item image to show on the category tile. */
  coverImageUrl: string | null;
}

export interface BundleInfo {
  schemaVersion: number;
  contentVersion: string;
  builtAt: string;
}

export async function getBundleInfo(db: Db): Promise<BundleInfo> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM meta',
    [],
  );
  const meta = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    schemaVersion: Number(meta[META_KEYS.schemaVersion] ?? 0),
    contentVersion: meta[META_KEYS.contentVersion] ?? 'unknown',
    builtAt: meta[META_KEYS.builtAt] ?? '',
  };
}

/** Throws when the bundle was built for a different app version. */
export async function assertCompatible(db: Db): Promise<BundleInfo> {
  const info = await getBundleInfo(db);
  if (info.schemaVersion !== BUNDLE_SCHEMA_VERSION) {
    throw new Error(
      `Bundle schema ${info.schemaVersion} does not match the app's schema ${BUNDLE_SCHEMA_VERSION}. Rebuild it with "pnpm sync".`,
    );
  }
  return info;
}

export async function getGame(db: Db): Promise<Game> {
  const row = await db.getFirstAsync<GameRow>('SELECT * FROM games LIMIT 1', []);
  if (!row) throw new Error('Bundle has no game');
  return {
    id: row.id,
    name: row.name,
    wikiName: row.wiki_name,
    wikiBaseUrl: row.wiki_base_url,
    license: {
      name: row.license_name,
      url: row.license_url,
      commercialUseAllowed: row.license_commercial === 1,
    },
    imagesEnabled: row.images_enabled === 1,
  };
}

type CategorySummaryRow = CategoryRow & { item_count: number; cover_image_url: string | null };

const CATEGORY_SUMMARY_SQL = `
  SELECT c.*,
    (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id) AS item_count,
    (SELECT image_url FROM items i
      WHERE i.category_id = c.id AND i.image_url IS NOT NULL
      ORDER BY i.mastery_req DESC, i.name LIMIT 1) AS cover_image_url
  FROM categories c`;

const toCategory = (r: CategorySummaryRow): CategorySummary => ({
  id: r.id,
  gameId: r.game_id,
  name: r.name,
  group: r.group_id as CategoryGroupId,
  sortOrder: r.sort_order,
  masterable: r.masterable === 1,
  itemCount: r.item_count,
  coverImageUrl: r.cover_image_url,
});

export async function getCategories(db: Db): Promise<CategorySummary[]> {
  const rows = await db.getAllAsync<CategorySummaryRow>(
    `${CATEGORY_SUMMARY_SQL} ORDER BY c.sort_order`,
    [],
  );
  return rows.map(toCategory);
}

export async function getCategory(db: Db, id: string): Promise<CategorySummary | null> {
  const row = await db.getFirstAsync<CategorySummaryRow>(`${CATEGORY_SUMMARY_SQL} WHERE c.id = ?`, [
    id,
  ]);
  return row ? toCategory(row) : null;
}

export const toItem = (r: ItemRow): Item => ({
  id: r.id,
  gameId: r.game_id,
  categoryId: r.category_id,
  name: r.name,
  type: r.type,
  masteryReq: r.mastery_req,
  maxRank: r.max_rank,
  imageUrl: r.image_url,
  articleId: r.article_id,
  quickFacts: JSON.parse(r.quick_facts) as Item['quickFacts'],
  stats: JSON.parse(r.stats) as Item['stats'],
});

export async function getItems(db: Db, categoryId: string): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(
    'SELECT * FROM items WHERE category_id = ? ORDER BY name COLLATE NOCASE',
    [categoryId],
  );
  return rows.map(toItem);
}

export async function getItem(db: Db, id: string): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>('SELECT * FROM items WHERE id = ?', [id]);
  return row ? toItem(row) : null;
}

export async function getArticle(db: Db, id: string): Promise<Article | null> {
  const row = await db.getFirstAsync<ArticleRow>('SELECT * FROM articles WHERE id = ?', [id]);
  if (!row) return null;
  const tabs = await db.getAllAsync<ArticleTabRow>(
    'SELECT * FROM article_tabs WHERE article_id = ? ORDER BY sort_order',
    [id],
  );
  const sections = await db.getAllAsync<SectionRow>(
    'SELECT * FROM article_sections WHERE article_id = ? ORDER BY tab_id, idx',
    [id],
  );
  return {
    id: row.id,
    gameId: row.game_id,
    title: row.title,
    sourceUrl: row.source_url,
    headerImageUrl: row.header_image_url,
    tabs: tabs.map((t) => ({
      id: t.tab_id,
      label: t.label,
      sortOrder: t.sort_order,
      sourceTitle: t.source_title,
      sourceUrl: t.source_url,
      revisionId: t.revision_id,
      sections: sections
        .filter((s) => s.tab_id === t.tab_id)
        .map((s) => ({ index: s.idx, heading: s.heading, level: s.level, html: s.html })),
    })),
  };
}

/** Where a link to a wiki page goes: its item if it has one, else the page itself. */
export interface LinkTarget {
  articleId: string;
  itemId: string | null;
}

/**
 * Finds the page for a wiki title, so links inside articles stay in the app.
 * A title may also be a tab's sub-page ("Excalibur/Abilities"), which opens its article.
 */
export async function findLinkTarget(db: Db, title: string): Promise<LinkTarget | null> {
  // An article's own title wins over a sub-page title that is shown as a tab of another article.
  const article = await db.getFirstAsync<{ id: string }>(
    `SELECT article_id AS id FROM (
       SELECT id AS article_id, 0 AS rank FROM articles WHERE id = ?
       UNION ALL SELECT article_id, 1 FROM article_tabs WHERE source_title = ?
     ) ORDER BY rank LIMIT 1`,
    [title, title],
  );
  if (!article) return null;
  const item = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM items WHERE article_id = ? ORDER BY name LIMIT 1',
    [article.id],
  );
  return { articleId: article.id, itemId: item?.id ?? null };
}

/** Items in the given order, skipping IDs not in the bundle. */
export async function getItemsByIds(db: Db, ids: string[]): Promise<Item[]> {
  if (!ids.length) return [];
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT * FROM items WHERE id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  const byId = new Map(rows.map((r) => [r.id, toItem(r)]));
  return ids.map((id) => byId.get(id)).filter((i): i is Item => !!i);
}

/**
 * The hub's "Popular pages": the adapter's featured list, topped up with
 * high mastery-rank items that have an article if the list is short.
 */
export async function getFeaturedItems(db: Db, limit = 10): Promise<Item[]> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [
    META_KEYS.featuredItemIds,
  ]);
  const ids = row ? (JSON.parse(row.value) as string[]) : [];
  const featured = (await getItemsByIds(db, ids)).slice(0, limit);
  if (featured.length >= limit) return featured;
  const extra = await db.getAllAsync<ItemRow>(
    `SELECT * FROM items WHERE article_id IS NOT NULL AND image_url IS NOT NULL
     ORDER BY mastery_req DESC, name LIMIT ?`,
    [limit * 2],
  );
  const seen = new Set(featured.map((i) => i.id));
  for (const r of extra) {
    if (featured.length >= limit) break;
    if (!seen.has(r.id)) featured.push(toItem(r));
  }
  return featured;
}

/** Marks the start and end of a highlighted match in search snippets. */
export const HIGHLIGHT_START = '\u0002';
export const HIGHLIGHT_END = '\u0003';

export interface SearchHit {
  item: Item;
  categoryName: string;
  /** Text around the match, with matches wrapped in HIGHLIGHT_START/END. Empty when only the name matched. */
  snippet: string;
}

/**
 * Turns what the user typed into an FTS5 query: every word must appear, and
 * the last word may be a prefix ("exca" finds Excalibur). Returns null for
 * input with no searchable words.
 */
export function toMatchQuery(input: string): string | null {
  const words = input.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!words?.length) return null;
  return words.map((w) => `"${w}"*`).join(' ');
}

/** The words of a search, lower case, for name matching. */
function searchWords(input: string): string[] {
  return input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/**
 * `lower(column) LIKE '%word%'` for every word, with its parameters. Words hold only letters and
 * digits, so they never contain LIKE wildcards.
 */
function everyWordIn(column: string, words: string[]) {
  return {
    sql: words.map(() => `lower(${column}) LIKE ?`).join(' AND '),
    params: words.map((w) => `%${w}%`),
  };
}

function isMissingFts(error: unknown): boolean {
  return error instanceof Error && /no such module: fts5/i.test(error.message);
}

export async function searchItems(
  db: Db,
  input: string,
  opts: { categoryId?: string | null; limit?: number } = {},
): Promise<SearchHit[]> {
  const match = toMatchQuery(input);
  if (!match) return [];
  try {
    return await searchItemsFullText(db, input, match, opts);
  } catch (error) {
    // The web build's SQLite has no full-text search: match item names instead.
    if (isMissingFts(error)) return searchItemNames(db, input, opts);
    throw error;
  }
}

async function searchItemsFullText(
  db: Db,
  input: string,
  match: string,
  opts: { categoryId?: string | null; limit?: number },
): Promise<SearchHit[]> {
  const params: (string | number)[] = [HIGHLIGHT_START, HIGHLIGHT_END, match];
  let where = 'search MATCH ?';
  if (opts.categoryId) {
    where += ' AND i.category_id = ?';
    params.push(opts.categoryId);
  }
  const name = input.trim().toLowerCase();
  params.push(name, `${name}%`, opts.limit ?? 50);
  const rows = await db.getAllAsync<ItemRow & { category_name: string; snippet: string }>(
    `SELECT i.*, c.name AS category_name, snippet(search, 3, ?, ?, '…', 16) AS snippet
     FROM search
     JOIN items i ON i.id = search.item_id
     JOIN categories c ON c.id = i.category_id
     WHERE ${where}
     ORDER BY
       CASE WHEN lower(i.name) = ? THEN 0 WHEN lower(i.name) LIKE ? THEN 1 ELSE 2 END,
       bm25(search, 0, 0, 10.0, 1.0)
     LIMIT ?`,
    params,
  );
  return rows.map((r) => ({
    item: toItem(r),
    categoryName: r.category_name,
    snippet: r.snippet ?? '',
  }));
}

/** Items whose name contains every word, exact and starting matches first. */
async function searchItemNames(
  db: Db,
  input: string,
  opts: { categoryId?: string | null; limit?: number },
): Promise<SearchHit[]> {
  const words = everyWordIn('i.name', searchWords(input));
  const params: (string | number)[] = [...words.params];
  let where = words.sql;
  if (opts.categoryId) {
    where += ' AND i.category_id = ?';
    params.push(opts.categoryId);
  }
  const name = input.trim().toLowerCase();
  params.push(name, `${name}%`, opts.limit ?? 50);
  const rows = await db.getAllAsync<ItemRow & { category_name: string }>(
    `SELECT i.*, c.name AS category_name
     FROM items i JOIN categories c ON c.id = i.category_id
     WHERE ${where}
     ORDER BY
       CASE WHEN lower(i.name) = ? THEN 0 WHEN lower(i.name) LIKE ? THEN 1 ELSE 2 END,
       length(i.name), i.name
     LIMIT ?`,
    params,
  );
  return rows.map((r) => ({ item: toItem(r), categoryName: r.category_name, snippet: '' }));
}

/** A wiki page with no item of its own, such as a resource, mission or enemy. */
export interface PageHit {
  articleId: string;
  title: string;
  imageUrl: string | null;
}

/**
 * Wiki pages without an item whose title contains every word of the search, exact and
 * starting matches first. Items are found by `searchItems`; this covers everything else.
 */
export async function searchPages(db: Db, input: string, limit = 20): Promise<PageHit[]> {
  const words = searchWords(input);
  if (!words.length) return [];
  const where = everyWordIn('a.title', words);
  const title = input.trim().toLowerCase();
  const rows = await db.getAllAsync<{ id: string; title: string; header_image_url: string | null }>(
    `SELECT a.id, a.title, a.header_image_url FROM articles a
     WHERE ${where.sql}
       AND NOT EXISTS (SELECT 1 FROM items i WHERE i.article_id = a.id)
     ORDER BY
       CASE WHEN lower(a.title) = ? THEN 0 WHEN lower(a.title) LIKE ? THEN 1 ELSE 2 END,
       length(a.title), a.title
     LIMIT ?`,
    [...where.params, title, `${title}%`, limit],
  );
  return rows.map((r) => ({ articleId: r.id, title: r.title, imageUrl: r.header_image_url }));
}
