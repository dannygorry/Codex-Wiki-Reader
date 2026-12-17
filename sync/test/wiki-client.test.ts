import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DiskCache } from '../src/wiki/cache';
import { WikiClient } from '../src/wiki/client';

function fakeFetch(body: unknown, status = 200) {
  return vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(body), { status }),
  );
}

const tmpCache = () => new DiskCache(mkdtempSync(join(tmpdir(), 'codex-cache-')));

describe('WikiClient', () => {
  it('sends the User-Agent and caches responses', async () => {
    const fetchImpl = fakeFetch({ parse: { title: 'Mag', revid: 7, text: '<p>x</p>' } });
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 'TestAgent/1.0 (+contact)',
      minIntervalMs: 0,
      cache: tmpCache(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const first = await client.parse('Mag');
    const second = await client.parse('Mag');
    expect(first).toEqual({ title: 'Mag', revisionId: 7, html: '<p>x</p>' });
    expect(second).toEqual(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toContain('https://wiki.example.com/api.php?');
    expect(String(url)).toContain('action=parse');
    expect((init!.headers as Record<string, string>)['User-Agent']).toBe(
      'TestAgent/1.0 (+contact)',
    );
  });

  it('spaces requests out by minIntervalMs', async () => {
    const fetchImpl = fakeFetch({ query: { pages: [] } });
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 'T',
      minIntervalMs: 60,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const start = Date.now();
    await client.api({ action: 'query', titles: 'A' });
    await client.api({ action: 'query', titles: 'B' });
    await client.api({ action: 'query', titles: 'C' });
    expect(Date.now() - start).toBeGreaterThanOrEqual(110);
  });

  it('retries server errors, then gives up', async () => {
    const fetchImpl = fakeFetch({}, 503);
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 'T',
      minIntervalMs: 1,
      retries: 2,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.api({ action: 'query', titles: 'A' })).rejects.toThrow('HTTP 503');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('refuses to use the network when offline', async () => {
    const fetchImpl = fakeFetch({});
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 'T',
      offline: true,
      cache: tmpCache(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.parse('Mag')).rejects.toThrow(/Offline/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('resolves titles through normalization and redirects, marking missing pages', async () => {
    const fetchImpl = fakeFetch({
      query: {
        normalized: [{ from: 'mag', to: 'Mag' }],
        redirects: [{ from: 'Old Name', to: 'New Name' }],
        pages: [{ title: 'Mag' }, { title: 'New Name' }, { title: 'Nope', missing: true }],
      },
    });
    const client = new WikiClient({
      baseUrl: 'https://wiki.example.com',
      userAgent: 'T',
      minIntervalMs: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const res = await client.resolveTitles(['mag', 'Old Name', 'Nope']);
    expect(res.get('mag')).toBe('Mag');
    expect(res.get('Old Name')).toBe('New Name');
    expect(res.get('Nope')).toBeNull();
  });
});
