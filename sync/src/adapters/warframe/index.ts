import Items from '@wfcd/items';
import { createRequire } from 'node:module';
import type { GameAdapter, LoadItemsOptions, SourceItem } from '../types';
import { warframeCategories } from './categories';
import {
  dropSourcesFrom,
  modsByName,
  relicDropRecords,
  modToSourceItem,
  relicsFromWfcd,
  type WfcdMod,
  type WfcdRelic,
} from './extras';
import { toSourceItem, type WfcdItem } from './items';

const require = createRequire(import.meta.url);
// @wfcd/items does not export its package.json, so read the pinned version from ours.
const WFCD_VERSION: string = (
  require('../../../package.json') as { dependencies: Record<string, string> }
).dependencies['@wfcd/items']!;

export const warframeAdapter: GameAdapter = {
  game: {
    id: 'warframe',
    name: 'Warframe',
    wikiName: 'WARFRAME Wiki',
    wikiBaseUrl: 'https://wiki.warframe.com',
    // As declared by the wiki's siteinfo (rightsinfo). NonCommercial: check before monetizing.
    license: {
      name: 'CC BY-NC-SA 3.0',
      url: 'https://creativecommons.org/licenses/by-nc-sa/3.0/',
      commercialUseAllowed: false,
    },
    // Artwork belongs to Digital Extremes: we store links only and never rehost.
    imagesEnabled: true,
  },
  categories: warframeCategories,
  itemSource: `@wfcd/items@${WFCD_VERSION}`,

  async loadItems(opts: LoadItemsOptions = {}): Promise<SourceItem[]> {
    const raw = new Items({
      category: [
        'Warframes',
        'Primary',
        'Secondary',
        'Melee',
        'Arch-Gun',
        'Arch-Melee',
        'SentinelWeapons',
        'Pets',
        'Sentinels',
        'Archwing',
        // K-Drive boards, Kitgun chambers and Amp prisms are filed under "Misc".
        'Misc',
      ],
    }) as unknown as WfcdItem[];
    const mods = modsByName([...new Items({ category: ['Mods'] })] as unknown as WfcdMod[]);
    const only = opts.only ? new Set(opts.only) : null;
    const seen = new Set<string>();
    const out: SourceItem[] = [];
    for (const r of [...raw, ...mods]) {
      if (only && !only.has(r.name)) continue;
      if (seen.has(r.uniqueName)) continue;
      const s =
        r.category === 'Mods'
          ? modToSourceItem(r as WfcdMod)
          : toSourceItem(r as WfcdItem, 'warframe');
      if (!s) continue;
      seen.add(r.uniqueName);
      out.push(s);
    }
    return out.sort((a, b) => a.item.name.localeCompare(b.item.name));
  },

  async loadExtras(items) {
    const relics = new Items({ category: ['Relics'] }) as unknown as WfcdRelic[];
    // Resources are in "Resources" and, for the basic ones (Ferrite), "Misc".
    const farmable = [
      ...new Items({ category: ['Mods', 'Resources', 'Misc'] }),
    ] as unknown as WfcdMod[];
    const dropSources = dropSourcesFrom(
      [
        ...modsByName(farmable.filter((r) => r.category === 'Mods')),
        ...farmable.filter((r) => r.category !== 'Mods'),
        ...relicDropRecords(relics),
      ],
      'warframe',
    );
    return { relics: relicsFromWfcd(relics, items), dropSources };
  },

  // No Builds tab: the wiki's /Maximization pages are calculators that need its JavaScript.
  tabs: [
    { id: 'overview', label: 'Overview', subpage: null },
    { id: 'abilities', label: 'Abilities', subpage: 'Abilities' },
    {
      id: 'patch-history',
      label: 'Patch History',
      subpage: 'Patch History',
      inlineHeading: 'Patch History',
    },
    { id: 'media', label: 'Media', subpage: 'Media', inlineHeading: 'Media' },
  ],

  clean: {
    headerImageSelector: '.infobox img',
    iconLabels: { selector: '.tooltip[data-param-name]', attr: 'data-param-name' },
    removeSelectors: [
      '.infobox',
      '.navbox',
      'table.navbox',
      '.article-tabs',
      '.button-c',
      '.button-c-pre',
      '[class*="mw-customtoggle"]',
      '[class*="-vnav"]',
      '.PageContentTop',
      '.mbox',
      '.hidden',
      '.noexcerpt',
      '.codex-box',
      '.tooltip-metadata',
      '.video-gallery-wrapper',
      // Inline damage/currency icons: decorative, and too small to read on a phone.
      '.icon',
      // "Edit data" links into Lua modules.
      '.foundrytable .button',
      // Gallery pages open with the wiki's upload guidelines for editors.
      // Innermost table only: an outer layout table can hold the whole page.
      'table:not(:has(table)):has(a[href="/w/Category:Gallery"])',
      // Sound clips: the app has no audio player, so only "(download, history)" links would remain.
      'li:has(.audio-button)',
    ],
    dropSections: ['Localization', 'See Also', 'References'],
    minImageWidth: 40,
  },

  titleOverrides: {
    // WFCD links "Corvas Prime (Atmosphere)", which does not exist.
    'Corvas Prime': 'Corvas Prime',
  },
  featuredItems: [
    'Excalibur',
    'Mag',
    'Kuva Bramma',
    'Excalibur Prime',
    'Braton Prime',
    'Volt',
    'Rhino',
    'Saryn',
    'Mesa',
    'Wisp',
    'Revenant',
    'Acceltra',
    'Ignis Wraith',
    'Nikana Prime',
    'Torid',
    'Lato',
  ],
  maxUnmatchedRatio: 0.05,
};
