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
