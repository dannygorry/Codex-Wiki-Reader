import type { Article, Section } from '@codex/shared';
import { wikiPageUrl, wikiTitleFromUrl } from '@codex/shared';

// Sanitized sections only carry href on <a>, always double-quoted and entity-escaped.
const HREF = /(<a href=")([^"]*)(")/g;

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const encode = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Calls `rename` with the page title of every link to an article on this wiki.
 * A different title it returns replaces the link's target (its #fragment stays).
 */
function mapLinks(
  html: string,
  baseUrl: string,
  rename: (title: string) => string | null | undefined,
): string {
  return html.replace(HREF, (whole, open: string, href: string, close: string) => {
    const url = decode(href);
    const title = wikiTitleFromUrl(url, baseUrl);
    const next = title === null ? null : rename(title);
    if (!title || !next || next === title) return whole;
    const fragment = url.includes('#') ? url.slice(url.indexOf('#')) : '';
    return open + encode(wikiPageUrl(baseUrl, next) + fragment) + close;
  });
}

const sectionsOf = (articles: Article[]): Section[] =>
  articles.flatMap((a) => a.tabs.flatMap((t) => t.sections));

/** Titles of all wiki pages the articles link to, as written in the links. */
export function linkedTitles(articles: Article[], baseUrl: string): string[] {
  const titles = new Set<string>();
  for (const s of sectionsOf(articles)) {
    mapLinks(s.html, baseUrl, (title) => {
      titles.add(title);
      return null;
    });
  }
  return [...titles].sort();
}

/**
 * Points links at the canonical title of their page (a link to a redirect
 * becomes a link to the page it redirects to), so the app can match links to
 * article IDs exactly. Titles missing from `canonical` stay as they are.
 */
export function canonicalizeLinks(
  articles: Article[],
  baseUrl: string,
  canonical: Map<string, string | null>,
): void {
  for (const s of sectionsOf(articles)) s.html = mapLinks(s.html, baseUrl, (t) => canonical.get(t));
}
