/**
 * The SQLite bundle format. Written by /sync, read by /app.
 *
 * Bump BUNDLE_SCHEMA_VERSION whenever the tables below change shape. The
 * content version (meta key "content_version") changes on every sync.
 */
export const BUNDLE_SCHEMA_VERSION = 3;

export const META_KEYS = {
  schemaVersion: 'schema_version',
  contentVersion: 'content_version',
  gameId: 'game_id',
  builtAt: 'built_at',
  /** Highest wiki revision ID in the bundle: the starting point for change fetching. */
  maxRevisionId: 'max_revision_id',
  itemSource: 'item_source',
  /** JSON array of item IDs to feature as "Popular pages", in order. */
  featuredItemIds: 'featured_item_ids',
} as const;

export const BUNDLE_SCHEMA_SQL = `
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE games (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  wiki_name TEXT NOT NULL,
  wiki_base_url TEXT NOT NULL,
  license_name TEXT NOT NULL,
  license_url TEXT NOT NULL,
  license_commercial INTEGER NOT NULL,
  images_enabled INTEGER NOT NULL
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  name TEXT NOT NULL,
  group_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  masterable INTEGER NOT NULL
);

CREATE TABLE items (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  mastery_req INTEGER,
  max_rank INTEGER,
  image_url TEXT,
  article_id TEXT REFERENCES articles(id),
  quick_facts TEXT NOT NULL,
  stats TEXT NOT NULL
);
CREATE INDEX items_category ON items(category_id, name);

CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  header_image_url TEXT
);

CREATE TABLE article_tabs (
  article_id TEXT NOT NULL REFERENCES articles(id),
  tab_id TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  source_title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  revision_id INTEGER NOT NULL,
  PRIMARY KEY (article_id, tab_id)
);

CREATE TABLE article_sections (
  article_id TEXT NOT NULL,
  tab_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  heading TEXT,
  level INTEGER NOT NULL,
  html TEXT NOT NULL,
  PRIMARY KEY (article_id, tab_id, idx)
);

CREATE TABLE relics (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  name TEXT NOT NULL,
  era TEXT NOT NULL,
  vaulted INTEGER NOT NULL,
  -- The game's ID for the Intact relic, which the live feed uses (Varzia's stock).
  unique_name TEXT
);

CREATE TABLE relic_rewards (
  relic_id TEXT NOT NULL REFERENCES relics(id),
  refinement TEXT NOT NULL,
  item_name TEXT NOT NULL,
  parent_item_id TEXT,
  rarity TEXT NOT NULL,
  chance REAL NOT NULL,
  PRIMARY KEY (relic_id, refinement, item_name)
);
CREATE INDEX relic_rewards_item ON relic_rewards(item_name);
CREATE INDEX relic_rewards_parent ON relic_rewards(parent_item_id);

CREATE TABLE drop_sources (
  game_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  source TEXT NOT NULL,
  rarity TEXT,
  chance REAL
);
CREATE INDEX drop_sources_item ON drop_sources(item_name COLLATE NOCASE);

CREATE VIRTUAL TABLE search USING fts5(
  article_id UNINDEXED,
  item_id UNINDEXED,
  title,
  body,
  tokenize = 'unicode61 remove_diacritics 2'
);
`;

/** Row shapes as stored in SQLite (booleans are 0/1, JSON is text). */
export interface ItemRow {
  id: string;
  game_id: string;
  category_id: string;
  name: string;
  type: string;
  mastery_req: number | null;
  max_rank: number | null;
  image_url: string | null;
  article_id: string | null;
  quick_facts: string;
  stats: string;
}

export interface CategoryRow {
  id: string;
  game_id: string;
  name: string;
  group_id: string;
  sort_order: number;
  masterable: number;
}

export interface GameRow {
  id: string;
  name: string;
  wiki_name: string;
  wiki_base_url: string;
  license_name: string;
  license_url: string;
  license_commercial: number;
  images_enabled: number;
}

export interface ArticleRow {
  id: string;
  game_id: string;
  title: string;
  source_url: string;
  header_image_url: string | null;
}

export interface ArticleTabRow {
  article_id: string;
  tab_id: string;
  label: string;
  sort_order: number;
  source_title: string;
  source_url: string;
  revision_id: number;
}

export interface SectionRow {
  article_id: string;
  tab_id: string;
  idx: number;
  heading: string | null;
  level: number;
  html: string;
}

export interface RelicRow {
  id: string;
  game_id: string;
  name: string;
  era: string;
  vaulted: number;
  unique_name: string | null;
}

export interface RelicRewardRow {
  relic_id: string;
  refinement: string;
  item_name: string;
  parent_item_id: string | null;
  rarity: string;
  chance: number;
}

export interface DropSourceRow {
  game_id: string;
  item_name: string;
  source: string;
  rarity: string | null;
  chance: number | null;
}
