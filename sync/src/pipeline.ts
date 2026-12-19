import type {
  Article,
  ArticleTab,
  Category,
  DropSource,
  Game,
  Item,
  Relic,
  Section,
} from '@codex/shared';
import { wikiPageUrl } from '@codex/shared';
import type { AdapterExtras, GameAdapter, LoadItemsOptions } from './adapters/types';
import { cleanArticleHtml, splitOffSections } from './html/clean';
import { canonicalizeLinks, linkedTitles } from './links';
import type { WikiClient } from './wiki/client';

export interface SearchDoc {
  itemId: string;
  articleId: string | null;
  title: string;
  body: string;
}

export interface SyncReport {
  itemCount: number;
  articleCount: number;
  unmatched: { itemId: string; name: string; triedTitle: string | null }[];
  unmatchedRatio: number;
  networkRequests: number;
  /** Pages synced only because articles link to them (see `followLinks`). */
  linkedPageCount: number;
  /** Linked pages that could not be fetched, so their links still open the wiki. */
  failedLinkedPages: string[];
}

export interface SyncResult {
  game: Game;
  categories: Category[];
  items: Item[];
  articles: Article[];
  searchDocs: SearchDoc[];
  /** Relics and the parts they drop, for the relic tools. */
  relics: Relic[];
  /** Where mods and resources drop, for the farm guide. */
  dropSources: DropSource[];
  /** Items to feature on the hub, in the adapter's order. */
  featuredItemIds: string[];
  /** Highest wiki revision in the result: where change fetching will start. */
  maxRevisionId: number;
  report: SyncReport;
}

export interface RunSyncOptions extends LoadItemsOptions {
  log?: (msg: string) => void;
  /** Also sync every page the articles link to (one hop), so those links open in the app. */
  followLinks?: boolean;
}

/** Linked pages that fail one after another mean the wiki or network is down. */
const MAX_CONSECUTIVE_LINK_FAILURES = 25;

const NO_EXTRAS: AdapterExtras = { relics: [], dropSources: [] };

interface PageContent {
  title: string;
  revisionId: number;
  sections: Section[];
  text: string;
  headerImageUrl: string | null;
}

export async function runSync(
  adapter: GameAdapter,
  wiki: WikiClient,
  opts: RunSyncOptions = {},
): Promise<SyncResult> {
  const log = opts.log ?? (() => {});
  const { game } = adapter;
  const cleanOpts = { ...adapter.clean, baseUrl: game.wikiBaseUrl };

  const sources = await adapter.loadItems({ only: opts.only });
  log(`Loaded ${sources.length} items from ${adapter.itemSource}`);

  // 1. Match items to wiki pages, following redirects.
  const wanted = sources.map((s) => adapter.titleOverrides[s.item.name] ?? s.wikiTitle);
  const lookup = await wiki.resolveTitles(wanted.filter((t): t is string => !!t));
  const canonicalFor = (i: number) => {
    const t = wanted[i];
    return t ? (lookup.get(t) ?? null) : null;
  };
  const articleTitles = [
    ...new Set(sources.map((_, i) => canonicalFor(i)).filter((t): t is string => !!t)),
  ].sort();
  log(`Matched ${articleTitles.length} wiki articles`);

  // 2. Find which tab sub-pages exist, in batches.
  const subTabs = adapter.tabs.filter((t) => t.subpage);
  const candidates = articleTitles.flatMap((title) => subTabs.map((t) => `${title}/${t.subpage}`));
  const subLookup = candidates.length
    ? await wiki.resolveTitles(candidates)
    : new Map<string, string | null>();
  // Only accept a sub-page that exists under its own name, not a redirect elsewhere.
  const subExists = (title: string) => subLookup.get(title) === title;

  const fetchPage = async (title: string, withHeader: boolean): Promise<PageContent | null> => {
    const page = await wiki.parse(title);
    if (!page) return null;
    const cleaned = cleanArticleHtml(page.html, {
      ...cleanOpts,
      headerImageSelector: withHeader ? cleanOpts.headerImageSelector : undefined,
    });
    return { title: page.title, revisionId: page.revisionId, ...cleaned };
  };

  const toTab = (
    id: string,
    label: string,
    sortOrder: number,
    source: { title: string; revisionId: number; sections: Section[] },
  ): ArticleTab => ({
    id,
    label,
    sortOrder,
    sourceTitle: source.title,
    sourceUrl: wikiPageUrl(game.wikiBaseUrl, source.title),
    revisionId: source.revisionId,
    sections: source.sections,
  });
  const toArticle = (id: string, page: PageContent, tabs: ArticleTab[]): Article => ({
    id,
    gameId: game.id,
    title: page.title,
    sourceUrl: wikiPageUrl(game.wikiBaseUrl, page.title),
    headerImageUrl: page.headerImageUrl,
    tabs,
  });

  // 3. Fetch and clean each article and its sub-pages.
  const articles: Article[] = [];
  const articleText = new Map<string, string>();
  let maxRevisionId = 0;
  for (const [n, title] of articleTitles.entries()) {
    log(`[${n + 1}/${articleTitles.length}] ${title}`);
    const main = await fetchPage(title, true);
    if (!main) continue;
    const inline = adapter.tabs.map((t) => t.inlineHeading).filter((h): h is string => !!h);
    const { kept, moved } = splitOffSections(main.sections, inline);

    const tabs: ArticleTab[] = [];
    const texts: string[] = [main.text];
    for (const spec of adapter.tabs) {
      let source: { title: string; revisionId: number; sections: Section[] } | null = null;
      if (!spec.subpage) {
        source = { title: main.title, revisionId: main.revisionId, sections: kept };
      } else if (subExists(`${title}/${spec.subpage}`)) {
        const sub = await fetchPage(`${title}/${spec.subpage}`, false);
        if (sub) {
          source = sub;
          texts.push(sub.text);
          maxRevisionId = Math.max(maxRevisionId, sub.revisionId);
        }
      }
      if (!source && spec.inlineHeading && moved.has(spec.inlineHeading)) {
        source = {
          title: main.title,
          revisionId: main.revisionId,
          sections: moved.get(spec.inlineHeading)!,
        };
      }
      if (!source || source.sections.length === 0) continue;
      tabs.push(toTab(spec.id, spec.label, tabs.length, source));
    }
    maxRevisionId = Math.max(maxRevisionId, main.revisionId);
    articles.push(toArticle(title, main, tabs));
    articleText.set(title, texts.join(' '));
  }

  // 3b. Sync every page the articles link to. They become articles that no item
  // points at, shown on a single tab. Their own links are not followed.
  const linkedArticles: Article[] = [];
  const failedLinkedPages: string[] = [];
  let consecutiveFailures = 0;
  if (opts.followLinks) {
    const lookup = await wiki.resolveTitles(linkedTitles(articles, game.wikiBaseUrl));
    // A sub-page shown as a tab is part of its article, so it is not a page of its own.
    const have = new Set([
      ...articles.map((a) => a.id),
      ...articles.flatMap((a) => a.tabs.map((t) => t.sourceTitle)),
    ]);
    const pending = [...new Set([...lookup.values()].filter((t): t is string => !!t))]
      .filter((t) => !have.has(t))
      .sort();
    log(`Fetching ${pending.length} linked pages`);
    for (const [n, title] of pending.entries()) {
      log(`[link ${n + 1}/${pending.length}] ${title}`);
      try {
        const page = await fetchPage(title, true);
        consecutiveFailures = 0;
        if (!page || page.sections.length === 0) continue;
        maxRevisionId = Math.max(maxRevisionId, page.revisionId);
        linkedArticles.push(toArticle(title, page, [toTab('overview', 'Overview', 0, page)]));
      } catch (err) {
        failedLinkedPages.push(title);
        log(`  failed: ${(err as Error).message}`);
        // A dead network would otherwise retry every remaining page in turn.
        if (++consecutiveFailures >= MAX_CONSECUTIVE_LINK_FAILURES) {
          throw new Error(
            `Stopped after ${consecutiveFailures} linked pages in a row failed. Run again to resume from the cache.`,
            { cause: err },
          );
        }
      }
    }
    canonicalizeLinks([...articles, ...linkedArticles], game.wikiBaseUrl, lookup);
  }

  // 4. Link items to articles and build search documents.
  const articleById = new Map(articles.map((a) => [a.id, a]));
  const items: Item[] = [];
  const unmatched: SyncReport['unmatched'] = [];
  const searchDocs: SearchDoc[] = [];
  sources.forEach((s, i) => {
    const canonical = canonicalFor(i);
    const article = canonical ? articleById.get(canonical) : undefined;
    if (!article)
      unmatched.push({ itemId: s.item.id, name: s.item.name, triedTitle: wanted[i] ?? null });
    const item: Item = {
      ...s.item,
      articleId: article?.id ?? null,
      imageUrl: s.item.imageUrl ?? article?.headerImageUrl ?? null,
    };
    items.push(item);
    searchDocs.push({
      itemId: item.id,
      articleId: item.articleId,
      title: item.name,
      body: article
        ? (articleText.get(article.id) ?? '')
        : item.quickFacts.map((f) => `${f.label} ${f.value}`).join(' '),
    });
  });

  // 4b. Relics and drop tables, from the same item source (not for partial runs).
  const extras = !opts.only && adapter.loadExtras ? await adapter.loadExtras(items) : NO_EXTRAS;

  const report: SyncReport = {
    itemCount: items.length,
    articleCount: articles.length,
    unmatched,
    unmatchedRatio: items.length ? unmatched.length / items.length : 0,
    networkRequests: wiki.networkRequests,
    linkedPageCount: linkedArticles.length,
    failedLinkedPages,
  };
  log(
    `Done: ${items.length} items, ${articles.length} articles, ${unmatched.length} without an article`,
  );

  const byName = new Map(items.map((i) => [i.name, i.id]));
  const featuredItemIds = adapter.featuredItems
    .map((name) => byName.get(name))
    .filter((id): id is string => !!id);

  return {
    game,
    categories: adapter.categories,
    items,
    articles: [...articles, ...linkedArticles],
    searchDocs,
    ...extras,
    featuredItemIds,
    maxRevisionId,
    report,
  };
}
