import type { Category, DropSource, Game, Item, Relic } from '@codex/shared';
import type { CleanOptions } from '../html/clean';

/** One tab on the Article screen, and where its content comes from. */
export interface TabSpec {
  id: string;
  label: string;
  /** Sub-page name below the article ("Abilities" → "Excalibur/Abilities"); null = the article page itself. */
  subpage: string | null;
  /**
   * A level-2 section heading on the main page that holds the same content.
   * Used when there is no sub-page, e.g. weapons have "Patch History" inline.
   */
  inlineHeading?: string;
}

/** An item from the game's data source, plus the wiki page it should link to. */
export interface SourceItem {
  item: Omit<Item, 'articleId'>;
  /** Best guess at the wiki title; null if the source gives none. */
  wikiTitle: string | null;
}

/** Data besides items and articles, read from the game's item source. */
export interface AdapterExtras {
  relics: Relic[];
  dropSources: DropSource[];
}

export interface LoadItemsOptions {
  /** Only load items with these names (used for fixtures and the sample bundle). */
  only?: string[];
}

/**
 * Everything game-specific lives behind this interface. To add a game, write
 * one of these; the pipeline, bundle writer and app stay the same.
 */
export interface GameAdapter {
  game: Game;
  categories: Category[];
  /** Short description of the item data source, stored in the bundle's meta. */
  itemSource: string;
  loadItems(opts?: LoadItemsOptions): Promise<SourceItem[]>;
  /** Relics and drop tables. Called with the finished items; skipped for partial (`only`) runs. */
  loadExtras?(items: Item[]): Promise<AdapterExtras>;
  tabs: TabSpec[];
  /** HTML cleanup rules for this wiki (baseUrl comes from game.wikiBaseUrl). */
  clean: Omit<CleanOptions, 'baseUrl'>;
  /** Item name → wiki title, for names the automatic match gets wrong. */
  titleOverrides: Record<string, string>;
  /** Item names shown as "Popular pages" on the hub, in order. Missing names are skipped. */
  featuredItems: string[];
  /** The sync fails when more than this share of items have no article. */
  maxUnmatchedRatio: number;
}
