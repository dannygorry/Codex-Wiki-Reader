// Downloads a prebuilt full bundle so the app shows every item without running
// the (slow, rate-limited) wiki sync locally.
//
// Usage: pnpm fetch-bundle [game]   (default: warframe)
// Source: CODEX_BUNDLE_BASE_URL, default the repo's "bundles" branch.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const game = process.argv[2] ?? 'warframe';
const base =
  process.env.CODEX_BUNDLE_BASE_URL ??
  'https://raw.githubusercontent.com/dannygorry/Codex-Wiki-Reader/bundles';
const url = `${base}/${game}/latest.db.gz`;
const target = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'assets',
  'bundles',
  `${game}.db`,
);

console.log(`Downloading ${url}`);
const res = await fetch(url);
if (!res.ok) {
  console.error(
    `Download failed: HTTP ${res.status}. Build it yourself with "pnpm sync ${game}" instead.`,
  );
  process.exit(1);
}
const db = gunzipSync(Buffer.from(await res.arrayBuffer()));
if (db.subarray(0, 16).toString('latin1') !== 'SQLite format 3\u0000') {
  console.error('The download is not a SQLite database.');
  process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, db);
console.log(
  `Saved ${(db.length / 1e6).toFixed(1)} MB to app/assets/bundles/${game}.db. Restart the app to use it.`,
);
