/**
 * Builds the small sample bundle committed to the app, from fixtures only
 * (no network). Usage: pnpm sample-bundle [game]
 */
import { join } from 'node:path';
import { adapters } from './adapters';
import { writeBundle } from './bundle/write';
import { APP_BUNDLES_DIR, FIXTURES_DIR, SAMPLE_ITEMS, USER_AGENT } from './config';
import { runSync } from './pipeline';
import { DiskCache } from './wiki/cache';
import { WikiClient } from './wiki/client';

const gameId = process.argv[2] ?? 'warframe';
const adapter = adapters[gameId];
if (!adapter) throw new Error(`Unknown game ${gameId}`);
const wiki = new WikiClient({
  baseUrl: adapter.game.wikiBaseUrl,
  userAgent: USER_AGENT,
  cache: new DiskCache(join(FIXTURES_DIR, gameId)),
  offline: true,
});
const result = await runSync(adapter, wiki, { only: SAMPLE_ITEMS[gameId] });
const file = join(APP_BUNDLES_DIR, `${gameId}.sample.db`);
writeBundle(file, result, {
  contentVersion: `sample-${result.maxRevisionId}`,
  itemSource: adapter.itemSource,
  builtAt: new Date('2026-01-01T00:00:00Z'),
});
console.log(`Wrote ${file}: ${result.items.length} items, ${result.articles.length} articles`);
