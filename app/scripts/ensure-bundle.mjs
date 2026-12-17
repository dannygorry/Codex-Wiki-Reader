// The app always loads assets/bundles/<game>.db. A full bundle is copied there
// by `pnpm sync <game>`; when there is none yet, fall back to the committed
// sample so the app runs straight after cloning.
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'bundles');
for (const file of readdirSync(dir)) {
  if (!file.endsWith('.sample.db')) continue;
  const target = join(dir, file.replace('.sample.db', '.db'));
  if (!existsSync(target)) {
    copyFileSync(join(dir, file), target);
    console.log(
      `Using sample bundle for ${file.replace('.sample.db', '')} (run "pnpm sync" for the full one)`,
    );
  }
}
