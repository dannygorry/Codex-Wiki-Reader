/**
 * Usage: pnpm sync <game> [--only "Name,Name"] [--offline] [--no-app] [--no-links]
 *
 * Builds bundles/<game>/<version>.db and copies it to app/assets/bundles/<game>.db
 * so the app picks it up on its next build.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { adapters } from './adapters';
import { contentVersionFor, writeBundle } from './bundle/write';
import { APP_BUNDLES_DIR, BUNDLES_DIR, CACHE_DIR, USER_AGENT } from './config';
import { runSync } from './pipeline';
import { DiskCache } from './wiki/cache';
import { WikiClient } from './wiki/client';

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' },
      offline: { type: 'boolean', default: false },
      'no-app': { type: 'boolean', default: false },
      'no-links': { type: 'boolean', default: false },
    },
  });
  const gameId = positionals[0];
  const adapter = gameId ? adapters[gameId] : undefined;
  if (!adapter) {
    console.error(`Usage: pnpm sync <game>. Known games: ${Object.keys(adapters).join(', ')}`);
    process.exit(1);
  }

  const wiki = new WikiClient({
    baseUrl: adapter.game.wikiBaseUrl,
    userAgent: USER_AGENT,
    cache: new DiskCache(join(CACHE_DIR, adapter.game.id)),
    offline: values.offline,
  });
  const only = values.only
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Linked pages are left out of partial (--only) runs, which are for quick checks.
  const followLinks = !only && !values['no-links'];
  const result = await runSync(adapter, wiki, { only, followLinks, log: (m) => console.log(m) });

  const dir = join(BUNDLES_DIR, adapter.game.id);
  mkdirSync(dir, { recursive: true });
  const builtAt = new Date();
  const version = contentVersionFor(builtAt);
  const file = join(dir, `${version}.db`);
  writeBundle(file, result, { contentVersion: version, itemSource: adapter.itemSource, builtAt });
  writeFileSync(join(dir, `${version}.report.json`), JSON.stringify(result.report, null, 2));
  // A compressed copy under a fixed name, for publishing (see "pnpm fetch-bundle").
  writeFileSync(join(dir, 'latest.db.gz'), gzipSync(readFileSync(file), { level: 9 }));
  console.log(`Wrote ${file} and latest.db.gz`);

  if (result.report.failedLinkedPages.length) {
    console.warn(
      `${result.report.failedLinkedPages.length} linked pages could not be fetched, so their links open the wiki. Run again to retry them:`,
    );
    for (const t of result.report.failedLinkedPages) console.warn(`  - ${t}`);
  }
  if (result.report.unmatched.length) {
    console.log(`Items without an article (${result.report.unmatched.length}):`);
    for (const u of result.report.unmatched) console.log(`  - ${u.name} (tried "${u.triedTitle}")`);
  }
  if (!only && result.report.unmatchedRatio > adapter.maxUnmatchedRatio) {
    console.error(
      `Too many items without an article: ${(result.report.unmatchedRatio * 100).toFixed(1)}% ` +
        `(limit ${adapter.maxUnmatchedRatio * 100}%). Add titleOverrides to the adapter.`,
    );
    process.exit(2);
  }

  if (!values['no-app']) {
    mkdirSync(APP_BUNDLES_DIR, { recursive: true });
    copyFileSync(file, join(APP_BUNDLES_DIR, `${adapter.game.id}.db`));
    console.log(`Copied to app/assets/bundles/${adapter.game.id}.db`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
