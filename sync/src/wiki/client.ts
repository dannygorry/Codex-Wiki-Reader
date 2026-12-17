import { DiskCache } from './cache';

export interface WikiClientOptions {
  /** e.g. "https://wiki.warframe.com" */
  baseUrl: string;
  /** Path of api.php below baseUrl. */
  apiPath?: string;
  /** Sent on every request so wiki admins can see who we are. */
  userAgent: string;
  /** Minimum gap between network requests. Default 1000 ms (1 request/second). */
  minIntervalMs?: number;
  cache?: DiskCache;
  /** Never touch the network: a cache miss is an error. Used by tests. */
  offline?: boolean;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  /** Extra attempts on 429/5xx or network errors. */
  retries?: number;
}

export interface ParsedPage {
  /** Canonical title after redirects. */
  title: string;
  revisionId: number;
  html: string;
}

/** Result of looking a title up: its canonical form, or null if the page does not exist. */
export type TitleLookup = Map<string, string | null>;

/** Max titles per query request (MediaWiki's limit for normal clients). */
const TITLES_PER_QUERY = 50;

export class WikiClient {
  private lastRequestAt = 0;
  private readonly minIntervalMs: number;
  private readonly fetchImpl: typeof fetch;
  networkRequests = 0;

  constructor(private readonly opts: WikiClientOptions) {
    this.minIntervalMs = opts.minIntervalMs ?? 1000;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  /** Calls api.php and returns the parsed JSON, using the cache when it can. */
  async api(params: Record<string, string>): Promise<unknown> {
    const full = { ...params, format: 'json', formatversion: '2' };
    const key = DiskCache.keyFor(full);
    const cached = this.opts.cache?.get(key);
    if (cached !== undefined) return JSON.parse(cached);
    if (this.opts.offline) {
      throw new Error(`Offline and no cached response for ${JSON.stringify(full)} (${key})`);
    }
    const body = await this.fetchWithRetry(full);
    const json = JSON.parse(body) as { error?: { code: string; info: string } };
    // Cache "missing page" errors too, so repeat runs stay quiet.
    if (json.error && json.error.code !== 'missingtitle') {
      throw new Error(`Wiki API error ${json.error.code}: ${json.error.info}`);
    }
    this.opts.cache?.set(key, body);
    return json;
  }

  /** Fetches a page's rendered HTML. Returns null if the page does not exist. */
  async parse(title: string): Promise<ParsedPage | null> {
    const res = (await this.api({
      action: 'parse',
      page: title,
      prop: 'text|revid',
      redirects: '1',
      disableeditsection: '1',
      disabletoc: '1',
    })) as { error?: unknown; parse?: { title: string; revid: number; text: string } };
    if (!res.parse) return null;
    return { title: res.parse.title, revisionId: res.parse.revid, html: res.parse.text };
  }

  /**
   * Resolves many titles at once, following redirects. Each input title maps
   * to its canonical title, or to null when no such page exists.
   */
  async resolveTitles(titles: string[]): Promise<TitleLookup> {
    const out: TitleLookup = new Map();
    const unique = [...new Set(titles)].sort();
    for (let i = 0; i < unique.length; i += TITLES_PER_QUERY) {
      const batch = unique.slice(i, i + TITLES_PER_QUERY);
      const res = (await this.api({
        action: 'query',
        titles: batch.join('|'),
        redirects: '1',
      })) as {
        query?: {
          normalized?: { from: string; to: string }[];
          redirects?: { from: string; to: string }[];
          pages?: { title: string; missing?: boolean; invalid?: boolean }[];
        };
      };
      const q = res.query ?? {};
      const normalized = new Map((q.normalized ?? []).map((n) => [n.from, n.to]));
      const redirects = new Map((q.redirects ?? []).map((r) => [r.from, r.to]));
      const existing = new Set(
        (q.pages ?? []).filter((p) => !p.missing && !p.invalid).map((p) => p.title),
      );
      for (const title of batch) {
        let t = normalized.get(title) ?? title;
        t = redirects.get(t) ?? t;
        out.set(title, existing.has(t) ? t : null);
      }
    }
    return out;
  }

  private async fetchWithRetry(params: Record<string, string>): Promise<string> {
    const url = `${this.opts.baseUrl.replace(/\/$/, '')}${this.opts.apiPath ?? '/api.php'}?${new URLSearchParams(params)}`;
    const attempts = 1 + (this.opts.retries ?? 3);
    let lastError: unknown;
    for (let attempt = 0; attempt < attempts; attempt++) {
      await this.throttle(attempt);
      try {
        this.networkRequests++;
        const res = await this.fetchImpl(url, {
          headers: { 'User-Agent': this.opts.userAgent, 'Accept-Encoding': 'gzip' },
        });
        if (res.ok) return await res.text();
        lastError = new Error(`HTTP ${res.status} for ${url}`);
        if (res.status !== 429 && res.status < 500) break;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  }

  /** Waits so requests are at least minIntervalMs apart, backing off on retries. */
  private async throttle(attempt: number): Promise<void> {
    const gap = this.minIntervalMs * 2 ** attempt;
    const wait = this.lastRequestAt + gap - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.lastRequestAt = Date.now();
  }
}
