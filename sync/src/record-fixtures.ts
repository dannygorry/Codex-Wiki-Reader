/**
 * Re-records the saved wiki responses used by tests and the sample bundle.
 * Usage: pnpm --filter @codex/sync record-fixtures [game]
 * Needs network access to the wiki. Review the diff before committing.
 */
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { adapters } from './adapters';
import { FIXTURES_DIR, SAMPLE_ITEMS, USER_AGENT } from './config';
import { runSync } from './pipeline';
import { DiskCache } from './wiki/cache';
import { WikiClient } from './wiki/client';

const gameId = process.argv[2] ?? 'warframe';
const adapter = adapters[gameId];
if (!adapter) throw new Error(`Unknown game ${gameId}`);
const dir = join(FIXTURES_DIR, gameId);
rmSync(dir, { recursive: true, force: true });
const wiki = new WikiClient({
  baseUrl: adapter.game.wikiBaseUrl,
  userAgent: USER_AGENT,
  cache: new DiskCache(dir),
});
const result = await runSync(adapter, wiki, { only: SAMPLE_ITEMS[gameId], log: console.log });
console.log(`Recorded ${wiki.networkRequests} responses to ${dir}`);
console.log(JSON.stringify(result.report, null, 2));
