/** Builds the public URL of a wiki page, MediaWiki style ("/w/Page_Title"). */
export function wikiPageUrl(baseUrl: string, title: string, articlePath = '/w/$1'): string {
  const encoded = encodeURIComponent(title.replace(/ /g, '_'))
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':');
  return baseUrl.replace(/\/$/, '') + articlePath.replace('$1', encoded);
}

/** Credit line shown under every article. */
export function creditLine(wikiName: string, licenseName: string): string {
  return `From the ${wikiName} · ${licenseName}`;
}

/** "https://wiki.x.com/w/Excalibur/Abilities#Passive" -> "Excalibur/Abilities" for links on that wiki. */
export function wikiTitleFromUrl(href: string, wikiBaseUrl: string): string | null {
  const prefix = wikiBaseUrl.replace(/\/$/, '') + '/w/';
  if (!href.startsWith(prefix)) return null;
  const rest = href.slice(prefix.length).split('#')[0]!.split('?')[0]!;
  let title: string;
  try {
    title = decodeURIComponent(rest).replace(/_/g, ' ');
  } catch {
    return null;
  }
  return title && !title.includes(':') ? title : null; // File:, Category:, Module: ...
}
