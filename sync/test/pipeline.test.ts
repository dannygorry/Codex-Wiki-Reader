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
    expect(exc.tabs.map((t) => t.id)).toEqual(['overview', 'abilities', 'patch-history', 'media']);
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

describe('relics and drop sources in the bundle', () => {
  it('writes them and reads them back', async () => {
    const base = await runSync(warframeAdapter, offlineClient(), { only: SAMPLE_ITEMS.warframe });
    const reward = (refinement: 'intact' | 'radiant', chance: number) => ({
      relicId: 'Axi A1',
      refinement,
      itemName: 'Braton Prime Barrel',
      parentItemId: '/Lotus/Weapons/Tenno/Rifle/PrimeBraton',
      rarity: 'Uncommon' as const,
      chance,
    });
    const result: SyncResult = {
      ...base,
      relics: [
        {
          id: 'Axi A1',
          gameId: 'warframe',
          name: 'Axi A1',
          era: 'Axi',
          vaulted: true,
          uniqueName: '/Lotus/Types/Game/Projections/T4VoidProjectionABronze',
          rewards: [reward('intact', 11), reward('radiant', 20)],
        },
      ],
      dropSources: [
        {
          gameId: 'warframe',
          itemName: 'Serration',
          source: 'Scorpion',
          rarity: 'Rare',
          chance: 0.22,
        },
        { gameId: 'warframe', itemName: 'Ferrite', source: 'Mercury', rarity: null, chance: null },
      ],
    };
    const file = join(mkdtempSync(join(tmpdir(), 'codex-bundle-')), 'warframe.db');
    writeBundle(file, result, { itemSource: 'test', builtAt: new Date(0) });
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      expect(db.prepare('SELECT id, era, vaulted, unique_name FROM relics').all()).toEqual([
        {
          id: 'Axi A1',
          era: 'Axi',
          vaulted: 1,
          unique_name: '/Lotus/Types/Game/Projections/T4VoidProjectionABronze',
        },
      ]);
      expect(
        db.prepare('SELECT refinement, chance FROM relic_rewards ORDER BY chance').all(),
      ).toEqual([
        { refinement: 'intact', chance: 11 },
        { refinement: 'radiant', chance: 20 },
      ]);
      expect(
        db.prepare('SELECT item_name, rarity, chance FROM drop_sources ORDER BY item_name').all(),
      ).toEqual([
        { item_name: 'Ferrite', rarity: null, chance: null },
        { item_name: 'Serration', rarity: 'Rare', chance: 0.22 },
      ]);
    } finally {
      db.close();
    }
  });

  it('is empty when the sync found none', async () => {
    const res = await runSync(warframeAdapter, offlineClient(), { only: SAMPLE_ITEMS.warframe });
    expect(res.relics).toEqual([]);
    expect(res.dropSources).toEqual([]);
  });
});

describe('unmatched items', () => {
  it('keeps items without an article and reports them', async () => {
    const adapter: GameAdapter = {
      ...warframeAdapter,
      loadExtras: undefined,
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

describe('followLinks', () => {
  // A tiny wiki: Foo links to Bar (via the redirect "Baz") and to Foo/Extra, a tab sub-page.
  const bodies: Record<string, string> = {
    Foo: `<div class="mw-parser-output"><p>Foo uses <a href="/w/Baz">Baz</a> and <a href="/w/Foo/Extra">more</a>.</p></div>`,
    'Foo/Extra': `<div class="mw-parser-output"><p>Extra tab text.</p></div>`,
    Bar: `<div class="mw-parser-output"><p>Bar page. See <a href="/w/Baz">Baz</a>.</p></div>`,
  };
  const redirects: Record<string, string> = { Baz: 'Bar' };

  const adapter: GameAdapter = {
    ...warframeAdapter,
    loadExtras: undefined,
    tabs: [
      { id: 'overview', label: 'Overview', subpage: null },
      { id: 'extra', label: 'Extra', subpage: 'Extra' },
    ],
    loadItems: async () => [
      {
        item: {
          id: 'foo',
          gameId: 'warframe',
          categoryId: 'primary',
          name: 'Foo',
          type: 'Rifle',
          masteryReq: 0,
          maxRank: 30,
          imageUrl: null,
          quickFacts: [],
          stats: {},
        },
        wikiTitle: 'Foo',
      },
    ],
  };

  const serveWiki = async (url: string) => {
    {
      const q = new URL(url).searchParams;
      if (q.get('action') === 'parse') {
        const title = redirects[q.get('page')!] ?? q.get('page')!;
        const text = bodies[title];
        return new Response(
          JSON.stringify(
            text
              ? { parse: { title, revid: 5, text } }
              : { error: { code: 'missingtitle', info: '' } },
          ),
        );
      }
      const normalized: { from: string; to: string }[] = [];
      const redirectList: { from: string; to: string }[] = [];
      const pages = q
        .get('titles')!
        .split('|')
        .map((from) => {
          const to = redirects[from];
          if (to) redirectList.push({ from, to });
          const title = to ?? from;
          return { title, missing: bodies[title] === undefined };
        });
      return new Response(
        JSON.stringify({ query: { normalized, redirects: redirectList, pages } }),
      );
    }
  };

  const wikiClient = (handle: (url: string) => Promise<Response> = serveWiki) => {
    const fetchImpl = vi.fn(handle);
    return new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 't',
      minIntervalMs: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
  };

  it('adds linked pages as article-only pages and points redirect links at them', async () => {
    const res = await runSync(adapter, wikiClient(), { followLinks: true });
    expect(res.articles.map((a) => a.id)).toEqual(['Foo', 'Bar']);
    expect(res.items.map((i) => i.articleId)).toEqual(['Foo']);
    expect(res.report.linkedPageCount).toBe(1);
    expect(res.report.failedLinkedPages).toEqual([]);
    const bar = res.articles.find((a) => a.id === 'Bar')!;
    expect(bar.tabs.map((t) => t.id)).toEqual(['overview']);
    const html = (id: string) => res.articles.find((a) => a.id === id)!.tabs[0]!.sections[0]!.html;
    expect(html('Foo')).toContain(`href="${warframeAdapter.game.wikiBaseUrl}/w/Bar"`);
    expect(html('Bar')).toContain(`href="${warframeAdapter.game.wikiBaseUrl}/w/Bar"`);
  });

  it('does not make a page of a tab sub-page', async () => {
    const res = await runSync(adapter, wikiClient(), { followLinks: true });
    expect(res.articles.some((a) => a.id === 'Foo/Extra')).toBe(false);
  });

  it('reports a linked page that fails to download and keeps going', async () => {
    const fail = vi.fn(async (url: string) => {
      const q = new URL(url).searchParams;
      if (q.get('action') === 'parse' && q.get('page') === 'Bar')
        return new Response('', { status: 500 });
      return serveWiki(url);
    });
    const res = await runSync(adapter, wikiClient(fail), { followLinks: true });
    expect(res.report.failedLinkedPages).toEqual(['Bar']);
    expect(res.report.linkedPageCount).toBe(0);
    expect(res.articles.map((a) => a.id)).toEqual(['Foo']);
  });

  it('stops when many linked pages fail in a row', async () => {
    const many = Array.from({ length: 30 }, (_, i) => `P${i}`);
    bodies.Foo = `<div class="mw-parser-output"><p>${many.map((p) => `<a href="/w/${p}">${p}</a>`).join(' ')}</p></div>`;
    for (const p of many) bodies[p] = `<div class="mw-parser-output"><p>${p}</p></div>`;
    const fail = vi.fn(async (url: string) => {
      const q = new URL(url).searchParams;
      if (q.get('action') === 'parse' && q.get('page')!.startsWith('P'))
        return new Response('', { status: 500 });
      return serveWiki(url);
    });
    await expect(runSync(adapter, wikiClient(fail), { followLinks: true })).rejects.toThrow(
      'Stopped after 25 linked pages',
    );
  });

  it('syncs no linked pages by default', async () => {
    const res = await runSync(adapter, wikiClient());
    expect(res.articles.map((a) => a.id)).toEqual(['Foo']);
    expect(res.report.linkedPageCount).toBe(0);
  });
});
