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

const toCategory = (r: CategoryRow & { item_count: number }): CategorySummary => ({
  id: r.id,
  gameId: r.game_id,
  name: r.name,
  group: r.group_id as CategoryGroupId,
  sortOrder: r.sort_order,
  masterable: r.masterable === 1,
  itemCount: r.item_count,
});

export async function getCategories(db: Db): Promise<CategorySummary[]> {
  const rows = await db.getAllAsync<CategoryRow & { item_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id) AS item_count
     FROM categories c ORDER BY c.sort_order`,
    [],
  );
  return rows.map(toCategory);
}

export async function getCategory(db: Db, id: string): Promise<CategorySummary | null> {
  const row = await db.getFirstAsync<CategoryRow & { item_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id) AS item_count
     FROM categories c WHERE c.id = ?`,
    [id],
  );
  return row ? toCategory(row) : null;
}

const toItem = (r: ItemRow): Item => ({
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

/** The item to open for a wiki page title, so links inside articles stay in the app. */
export async function findItemIdForArticle(db: Db, articleId: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM items WHERE article_id = ? ORDER BY name LIMIT 1',
    [articleId],
  );
  return row?.id ?? null;
}
