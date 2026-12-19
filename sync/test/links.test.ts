import { describe, expect, it } from 'vitest';
import type { Article } from '@codex/shared';
import { canonicalizeLinks, linkedTitles } from '../src/links';

const base = 'https://wiki.warframe.com';

const articleWith = (html: string): Article => ({
  id: 'A',
  gameId: 'warframe',
  title: 'A',
  sourceUrl: `${base}/w/A`,
  headerImageUrl: null,
  tabs: [
    {
      id: 'overview',
      label: 'Overview',
      sortOrder: 0,
      sourceTitle: 'A',
      sourceUrl: `${base}/w/A`,
      revisionId: 1,
      sections: [{ index: 0, heading: null, level: 0, html }],
    },
  ],
});

describe('linkedTitles', () => {
  it('lists each wiki page once, skipping other sites and special namespaces', () => {
    const article = articleWith(
      `<p><a href="${base}/w/Ferrite">Ferrite</a> <a href="${base}/w/Ferrite#Drops">again</a>
       <a href="${base}/w/Damage/Toxin_Damage">Toxin</a> <a href="${base}/w/File:X.png">file</a>
       <a href="https://en.wikipedia.org/wiki/Iron">Iron</a></p>`,
    );
    expect(linkedTitles([article], base)).toEqual(['Damage/Toxin Damage', 'Ferrite']);
  });
});

describe('canonicalizeLinks', () => {
  it('points redirect links at the page they redirect to and keeps the fragment', () => {
    const article = articleWith(`<p><a href="${base}/w/Status_chance#Procs">Status</a></p>`);
    canonicalizeLinks([article], base, new Map([['Status chance', 'Status']]));
    expect(article.tabs[0]!.sections[0]!.html).toBe(
      `<p><a href="${base}/w/Status#Procs">Status</a></p>`,
    );
  });

  it('keeps escaped characters intact and leaves unknown or missing pages alone', () => {
    const html = `<p><a href="${base}/w/Q?a=1&amp;b=2">q</a> <a href="${base}/w/Gone">gone</a> <a href="${base}/w/Other">o</a></p>`;
    const article = articleWith(html);
    canonicalizeLinks([article], base, new Map([['Gone', null]]));
    expect(article.tabs[0]!.sections[0]!.html).toBe(html);
  });

  it('writes a changed title with & and quotes escaped for the attribute', () => {
    const article = articleWith(`<p><a href="${base}/w/Old">x</a></p>`);
    canonicalizeLinks([article], base, new Map([['Old', 'Tom & "Jerry"']]));
    expect(article.tabs[0]!.sections[0]!.html).toContain('%26');
    expect(article.tabs[0]!.sections[0]!.html).not.toMatch(/href="[^"]*"[^>]*"/);
  });
});
