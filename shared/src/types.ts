/**
 * The shared data model. Every game adapter converts its source data into
 * these shapes, the sync job writes them to a bundle, and the app reads them.
 */

/** How the wiki text may be reused. Set per game, because wikis differ. */
export interface LicenseInfo {
  /** Short name shown in the credit line, e.g. "CC BY-NC-SA 3.0". */
  name: string;
  url: string;
  /** False for NonCommercial licenses: a reminder before any monetization. */
  commercialUseAllowed: boolean;
}

export interface Game {
  /** Stable slug, e.g. "warframe". */
  id: string;
  name: string;
  /** Name of the source wiki, used in the credit line. */
  wikiName: string;
  /** e.g. "https://wiki.warframe.com" */
  wikiBaseUrl: string;
  license: LicenseInfo;
  /** Whether the app may load remote images for this game. */
  imagesEnabled: boolean;
}

/** Groups on the "All sections" screen, in display order. */
export const CATEGORY_GROUPS = [
  { id: 'gear', label: 'Gear' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'items-crafting', label: 'Items & crafting' },
  { id: 'world', label: 'World' },
  { id: 'progression', label: 'Progression' },
  { id: 'mechanics', label: 'Mechanics' },
  { id: 'lore', label: 'Lore' },
] as const;

export type CategoryGroupId = (typeof CATEGORY_GROUPS)[number]['id'];

export interface Category {
  /** Unique within a game, e.g. "primary". */
  id: string;
  gameId: string;
  name: string;
  group: CategoryGroupId;
  sortOrder: number;
  /** Whether items in this category count towards mastery. */
  masterable: boolean;
}

export interface QuickFact {
  label: string;
  value: string;
}

export interface Item {
  /** The game's internal ID, e.g. "/Lotus/Powersuits/Excalibur/Excalibur". */
  id: string;
  gameId: string;
  categoryId: string;
  name: string;
  /** Source type label, e.g. "Rifle", "Warframe". */
  type: string;
  /** Mastery rank needed to use the item, if the game has one. */
  masteryReq: number | null;
  /** Highest rank the item can reach (30, or 40 for some items). Null if not rankable. */
  maxRank: number | null;
  /** Remote image URL. Never rehosted. */
  imageUrl: string | null;
  /** The wiki article for this item, or null when none was matched. */
  articleId: string | null;
  quickFacts: QuickFact[];
  /** Raw stats kept for later features (filters, comparisons). */
  stats: Record<string, string | number | boolean | null>;
}

export interface Section {
  /** Order within the tab, from 0. */
  index: number;
  /** Null for the lead text before the first heading. */
  heading: string | null;
  /** Heading level (2 or 3); 0 for the lead. */
  level: number;
  /** Sanitized HTML: a small allow-list of tags only. */
  html: string;
}

export interface ArticleTab {
  /** e.g. "overview", "abilities". */
  id: string;
  label: string;
  sortOrder: number;
  /** The wiki page this tab came from, e.g. "Excalibur/Abilities". */
  sourceTitle: string;
  sourceUrl: string;
  /** Wiki revision ID, used later to fetch only changes. */
  revisionId: number;
  sections: Section[];
}

export interface Article {
  /** Unique within a game: the canonical wiki page title. */
  id: string;
  gameId: string;
  title: string;
  sourceUrl: string;
  headerImageUrl: string | null;
  tabs: ArticleTab[];
}

export type Refinement = 'intact' | 'exceptional' | 'flawless' | 'radiant';

/** One reward of a relic at one refinement level. */
export interface RelicReward {
  relicId: string;
  refinement: Refinement;
  /** As the game names the part, e.g. "Braton Prime Barrel". */
  itemName: string;
  /** The Prime item the part belongs to (e.g. Braton Prime), or null for Forma and unknown parts. */
  parentItemId: string | null;
  rarity: 'Common' | 'Uncommon' | 'Rare';
  /** Percent, 0 to 100. Differs per refinement. */
  chance: number;
}

export interface Relic {
  /** The name without refinement, e.g. "Axi A1". */
  id: string;
  gameId: string;
  name: string;
  /** "Lith", "Meso", "Neo", "Axi" or "Requiem". */
  era: string;
  vaulted: boolean;
  /** The game's ID for the Intact relic ("/Lotus/Types/Game/Projections/T1VoidProjection…Bronze"). */
  uniqueName: string | null;
  rewards: RelicReward[];
}

/** Where an item (a mod or a resource) drops. */
export interface DropSource {
  gameId: string;
  itemName: string;
  source: string;
  rarity: string | null;
  /** Percent, or null when the data gives none. */
  chance: number | null;
}
