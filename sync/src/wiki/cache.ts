import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A response cache on disk, keyed by the request's query parameters.
 *
 * The same format is used for the sync's working cache (sync/.cache) and for
 * the committed test fixtures (sync/test/fixtures), so a fixture is just a
 * cached response.
 */
export class DiskCache {
  constructor(readonly dir: string) {}

  static keyFor(params: Record<string, string>): string {
    const canonical = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join('&');
    // A readable prefix makes fixtures easier to review.
    const label = (params.page ?? params.titles ?? params.action ?? 'req')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .slice(0, 40);
    const hash = createHash('sha1').update(canonical).digest('hex').slice(0, 12);
    return `${params.action ?? 'api'}-${label}-${hash}.json`;
  }

  get(key: string): string | undefined {
    const file = join(this.dir, key);
    return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  }

  set(key: string, body: string): void {
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(join(this.dir, key), body);
  }
}
