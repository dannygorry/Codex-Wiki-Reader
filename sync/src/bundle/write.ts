import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { BUNDLE_SCHEMA_SQL, BUNDLE_SCHEMA_VERSION, META_KEYS } from '@codex/shared';
import type { SyncResult } from '../pipeline';

export interface WriteBundleOptions {
  /** Stored as meta.content_version. Defaults to a UTC timestamp like "20261217T140000Z". */
  contentVersion?: string;
  itemSource: string;
  /** Fixed build time, so test bundles are reproducible. */
  builtAt?: Date;
}

export function contentVersionFor(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
}

/** Writes a complete bundle to `file`, replacing any file already there. */
export function writeBundle(file: string, result: SyncResult, opts: WriteBundleOptions): void {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) rmSync(file);
  // Node's built-in SQLite (has FTS5): no native module to compile on install.
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA journal_mode = DELETE');
    db.exec(BUNDLE_SCHEMA_SQL);
    const builtAt = opts.builtAt ?? new Date();

    db.exec('BEGIN');
    try {
      const meta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
      meta.run(META_KEYS.schemaVersion, String(BUNDLE_SCHEMA_VERSION));
      meta.run(META_KEYS.contentVersion, opts.contentVersion ?? contentVersionFor(builtAt));
      meta.run(META_KEYS.gameId, result.game.id);
      meta.run(META_KEYS.builtAt, builtAt.toISOString());
      meta.run(META_KEYS.maxRevisionId, String(result.maxRevisionId));
      meta.run(META_KEYS.itemSource, opts.itemSource);
      meta.run(META_KEYS.featuredItemIds, JSON.stringify(result.featuredItemIds));

      const g = result.game;
      db.prepare(
        `INSERT INTO games (id, name, wiki_name, wiki_base_url, license_name, license_url, license_commercial, images_enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        g.id,
        g.name,
        g.wikiName,
        g.wikiBaseUrl,
        g.license.name,
        g.license.url,
        g.license.commercialUseAllowed ? 1 : 0,
        g.imagesEnabled ? 1 : 0,
      );

      const cat = db.prepare(
        'INSERT INTO categories (id, game_id, name, group_id, sort_order, masterable) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const c of result.categories)
        cat.run(c.id, c.gameId, c.name, c.group, c.sortOrder, c.masterable ? 1 : 0);

      const art = db.prepare(
        'INSERT INTO articles (id, game_id, title, source_url, header_image_url) VALUES (?, ?, ?, ?, ?)',
      );
      const tab = db.prepare(
        `INSERT INTO article_tabs (article_id, tab_id, label, sort_order, source_title, source_url, revision_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      const sec = db.prepare(
        'INSERT INTO article_sections (article_id, tab_id, idx, heading, level, html) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const a of result.articles) {
        art.run(a.id, a.gameId, a.title, a.sourceUrl, a.headerImageUrl);
        for (const t of a.tabs) {
          tab.run(a.id, t.id, t.label, t.sortOrder, t.sourceTitle, t.sourceUrl, t.revisionId);
          for (const s of t.sections) sec.run(a.id, t.id, s.index, s.heading, s.level, s.html);
        }
      }

      const item = db.prepare(
        `INSERT INTO items (id, game_id, category_id, name, type, mastery_req, max_rank, image_url, article_id, quick_facts, stats)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const i of result.items) {
        item.run(
          i.id,
          i.gameId,
          i.categoryId,
          i.name,
          i.type,
          i.masteryReq,
          i.maxRank,
          i.imageUrl,
          i.articleId,
          JSON.stringify(i.quickFacts),
          JSON.stringify(i.stats),
        );
      }

      const relic = db.prepare(
        'INSERT INTO relics (id, game_id, name, era, vaulted, unique_name) VALUES (?, ?, ?, ?, ?, ?)',
      );
      const reward = db.prepare(
        `INSERT INTO relic_rewards (relic_id, refinement, item_name, parent_item_id, rarity, chance)
         VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const r of result.relics) {
        relic.run(r.id, r.gameId, r.name, r.era, r.vaulted ? 1 : 0, r.uniqueName);
        for (const w of r.rewards)
          reward.run(w.relicId, w.refinement, w.itemName, w.parentItemId, w.rarity, w.chance);
      }

      const drop = db.prepare(
        'INSERT INTO drop_sources (game_id, item_name, source, rarity, chance) VALUES (?, ?, ?, ?, ?)',
      );
      for (const d of result.dropSources)
        drop.run(d.gameId, d.itemName, d.source, d.rarity, d.chance);

      const search = db.prepare(
        'INSERT INTO search (article_id, item_id, title, body) VALUES (?, ?, ?, ?)',
      );
      for (const d of result.searchDocs) search.run(d.articleId, d.itemId, d.title, d.body);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    db.exec("INSERT INTO search(search) VALUES('optimize')");
    db.exec('VACUUM');
  } finally {
    db.close();
  }
}
