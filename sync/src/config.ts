import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SYNC_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = join(SYNC_ROOT, '..');
export const CACHE_DIR = join(SYNC_ROOT, '.cache');
export const FIXTURES_DIR = join(SYNC_ROOT, 'test', 'fixtures', 'wiki');
export const BUNDLES_DIR = join(REPO_ROOT, 'bundles');
export const APP_BUNDLES_DIR = join(REPO_ROOT, 'app', 'assets', 'bundles');

/** Identifies the sync to wiki admins. Override the contact with CODEX_SYNC_CONTACT. */
export const USER_AGENT = `CodexWikiReader/0.1 (+${
  process.env.CODEX_SYNC_CONTACT ?? 'https://github.com/dannygorry/Codex-Wiki-Reader'
})`;

/** Items used for test fixtures and the committed sample bundle. */
export const SAMPLE_ITEMS: Record<string, string[]> = {
  warframe: [
    'Excalibur',
    'Excalibur Prime',
    'Mag',
    'Braton',
    'Braton Prime',
    'Lato',
    'Skana',
    'Kuva Bramma',
    'Imperator',
  ],
};
