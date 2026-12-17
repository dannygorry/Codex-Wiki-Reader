import { mkdtempSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BUNDLE_SCHEMA_VERSION } from '@codex/shared';
import { warframeAdapter } from '../src/adapters/warframe';
import type { GameAdapter } from '../src/adapters/types';
import { writeBundle } from '../src/bundle/write';
import { FIXTURES_DIR, SAMPLE_ITEMS } from '../src/config';
import { runSync, type SyncResult } from '../src/pipeline';
import { DiskCache } from '../src/wiki/cache';
import { WikiClient } from '../src/wiki/client';

const offlineClient = () =>
  new WikiClient({
    baseUrl: warframeAdapter.game.wikiBaseUrl,
    userAgent: 'test',
    cache: new DiskCache(join(FIXTURES_DIR, 'warframe')),
    offline: true,
  });

describe('Warframe sync from fixtures', () => {
  let result: SyncResult;
  beforeAll(async () => {
    result = await runSync(warframeAdapter, offlineClient(), { only: SAMPLE_ITEMS.warframe });
  });

  it('matches every sample item to an article', () => {
    expect(result.items).toHaveLength(SAMPLE_ITEMS.warframe!.length);
    expect(result.report.unmatched).toEqual([]);
    const prime = result.items.find((i) => i.name === 'Excalibur Prime')!;
    expect(prime.articleId).toBe('Excalibur/Prime');
  });

  it('builds Warframe tabs from sub-pages', () => {
    const exc = result.articles.find((a) => a.id === 'Excalibur')!;
    expect(exc.tabs.map((t) => t.id)).toEqual([
      'overview',
      'abilities',
      'builds',
      'patch-history',
      'media',
    ]);
    const abilities = exc.tabs.find((t) => t.id === 'abilities')!;
    expect(abilities.sourceTitle).toBe('Excalibur/Abilities');
    expect(abilities.sourceUrl).toBe('https://wiki.warframe.com/w/Excalibur/Abilities');
    expect(abilities.revisionId).toBeGreaterThan(0);
    expect(exc.headerImageUrl).toMatch(/^https:\/\/wiki\.warframe\.com\/images\//);
  });

  it('builds weapon tabs from inline sections', () => {
    const braton = result.articles.find((a) => a.id === 'Braton')!;
    expect(braton.tabs.map((t) => t.id)).toEqual(['overview', 'patch-history', 'media']);
    const overview = braton.tabs[0]!.sections.map((s) => s.heading);
    expect(overview).toContain('Characteristics');
    expect(overview).not.toContain('Patch History');
    expect(overview).not.toContain('See Also');
  });

  it('leaves no wiki chrome or unsafe markup in any section', () => {
    for (const a of result.articles) {
      for (const t of a.tabs) {
        for (const s of t.sections) {
          expect(s.html).not.toMatch(/<(script|style|span|iframe)\b/);
          expect(s.html).not.toMatch(/\s(class|style|on\w+)=/);
          expect(s.html).not.toContain('action=edit');
          expect(s.html).not.toContain('Edit Tab');
          for (const m of s.html.matchAll(/(?:src|href)="([^"]+)"/g))
            expect(m[1]).toMatch(/^https:\/\//);
        }
      }
    }
  });

  it('shrinks articles to a phone-friendly size', () => {
    for (const a of result.articles) {
      const overview = a.tabs.find((t) => t.id === 'overview')!;
      const size = overview.sections.reduce((n, s) => n + s.html.length, 0);
      expect(size, a.id).toBeLessThan(100_000);
    }
  });

  it('writes a bundle with the schema, meta and a working search index', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'codex-bundle-')), 'warframe.db');
    writeBundle(file, result, {
      contentVersion: 'test-1',
      itemSource: warframeAdapter.itemSource,
      builtAt: new Date(0),
    });
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const meta = Object.fromEntries(
        (
          db.prepare('SELECT key, value FROM meta').all() as unknown as {
            key: string;
            value: string;
          }[]
        ).map((r) => [r.key, r.value]),
      );
      expect(meta.schema_version).toBe(String(BUNDLE_SCHEMA_VERSION));
      expect(meta.content_version).toBe('test-1');
      expect(JSON.parse(meta.featured_item_ids!)).toEqual(result.featuredItemIds);
      expect(result.featuredItemIds[0]).toBe('/Lotus/Powersuits/Excalibur/Excalibur');
      expect(Number(meta.max_revision_id)).toBeGreaterThan(0);
      expect(db.prepare('SELECT COUNT(*) AS n FROM items').get()).toEqual({
        n: result.items.length,
      });
      expect(db.prepare('SELECT license_name FROM games').get()).toEqual({
        license_name: 'CC BY-NC-SA 3.0',
      });
      const hits = db
        .prepare('SELECT title FROM search WHERE search MATCH ? ORDER BY rank LIMIT 3')
        .all('"slash dash"') as unknown as { title: string }[];
      expect(hits.map((h) => h.title)).toContain('Excalibur');
      const kuva = db.prepare("SELECT max_rank FROM items WHERE name = 'Kuva Bramma'").get();
      expect(kuva).toEqual({ max_rank: 40 });
    } finally {
      db.close();
    }
  });
});

describe('unmatched items', () => {
  it('keeps items without an article and reports them', async () => {
    const adapter: GameAdapter = {
      ...warframeAdapter,
      loadItems: async () => [
        {
          item: {
            id: 'x',
            gameId: 'warframe',
            categoryId: 'primary',
            name: 'Ghost Gun',
            type: 'Rifle',
            masteryReq: 0,
            maxRank: 30,
            imageUrl: null,
            quickFacts: [{ label: 'Type', value: 'Rifle' }],
            stats: {},
          },
          wikiTitle: 'Ghost Gun',
        },
      ],
    };
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ query: { pages: [{ title: 'Ghost Gun', missing: true }] } })),
    );
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 't',
      minIntervalMs: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const res = await runSync(adapter, client);
    expect(res.items[0]!.articleId).toBeNull();
    expect(res.report.unmatched).toEqual([
      { itemId: 'x', name: 'Ghost Gun', triedTitle: 'Ghost Gun' },
    ]);
    expect(res.report.unmatchedRatio).toBe(1);
    expect(res.searchDocs[0]!.body).toContain('Rifle');
  });
});
