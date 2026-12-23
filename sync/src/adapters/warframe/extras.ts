import type { DropSource, Item, QuickFact, Refinement, Relic, RelicReward } from '@codex/shared';
import type { SourceItem } from '../types';
import { titleFromWikiUrl } from './items';

/** The subset of a @wfcd/items relic record that we read. One record per refinement level. */
export interface WfcdRelic {
  /** "Axi A1 Intact", "Axi A1 Radiant", ... */
  name: string;
  uniqueName?: string;
  vaulted?: boolean;
  rewards?: { chance: number; rarity: string; item: { name: string } }[];
  /** Where the relic drops; every refinement record repeats the same list. */
  drops?: { location: string; type: string; chance?: number; rarity?: string }[];
}

const REFINEMENT_SUFFIX = / (Intact|Exceptional|Flawless|Radiant)$/;

/** Prime items own relic parts ("Braton Prime" owns "Braton Prime Barrel"). */
function primeParentFinder(items: Item[]): (partName: string) => string | null {
  const primes = items
    .filter((i) => /\bPrime\b/.test(i.name))
    .sort((a, b) => b.name.length - a.name.length);
  const cache = new Map<string, string | null>();
  return (partName) => {
    if (!cache.has(partName)) {
      cache.set(partName, primes.find((p) => partName.startsWith(`${p.name} `))?.id ?? null);
    }
    return cache.get(partName)!;
  };
}

/**
 * WFCD labels the common rewards "Uncommon". A relic always has three common parts (25.33% intact),
 * two uncommon (11%) and one rare (2%), so the rarity comes from the intact chance.
 */
const intactRarity = (chance: number): RelicReward['rarity'] =>
  chance >= 20 ? 'Common' : chance >= 5 ? 'Uncommon' : 'Rare';

/**
 * Turns WFCD's one-record-per-refinement relics into one relic each, with its
 * rewards at every refinement. Records that are not relics of a known refinement are skipped.
 */
export function relicsFromWfcd(raw: WfcdRelic[], items: Item[]): Relic[] {
  const parentOf = primeParentFinder(items);
  const byId = new Map<string, Relic>();
  const rarityOf = new Map<string, RelicReward['rarity']>();
  for (const entry of raw) {
    if (!entry.name.endsWith(' Intact')) continue;
    for (const r of entry.rewards ?? [])
      rarityOf.set(
        `${entry.name.slice(0, -' Intact'.length)}|${r.item.name}`,
        intactRarity(r.chance),
      );
  }
  for (const entry of raw) {
    const suffix = REFINEMENT_SUFFIX.exec(entry.name);
    if (!suffix) continue;
    const id = entry.name.slice(0, suffix.index);
    const refinement = suffix[1]!.toLowerCase() as Refinement;
    let relic = byId.get(id);
    if (!relic) {
      relic = {
        id,
        gameId: 'warframe',
        name: id,
        era: id.split(' ')[0]!,
        vaulted: false,
        uniqueName: null,
        rewards: [],
      };
      byId.set(id, relic);
    }
    relic.vaulted ||= entry.vaulted === true;
    if (refinement === 'intact') relic.uniqueName = entry.uniqueName ?? null;
    const seen = new Set(
      relic.rewards.filter((r) => r.refinement === refinement).map((r) => r.itemName),
    );
    for (const r of entry.rewards ?? []) {
      if (seen.has(r.item.name)) continue;
      seen.add(r.item.name);
      const reward: RelicReward = {
        relicId: id,
        refinement,
        itemName: r.item.name,
        parentItemId: parentOf(r.item.name),
        rarity: rarityOf.get(`${id}|${r.item.name}`) ?? (r.rarity as RelicReward['rarity']),
        chance: r.chance,
      };
      relic.rewards.push(reward);
    }
  }
  return [...byId.values()];
}

/** The subset of a @wfcd/items mod, or of a resource with a drop list, that we read. */
export interface WfcdMod {
  uniqueName: string;
  name: string;
  type?: string;
  category?: string;
  polarity?: string;
  rarity?: string;
  baseDrain?: number;
  fusionLimit?: number;
  compatName?: string;
  isAugment?: boolean;
  wikiaUrl?: string;
  wikiaThumbnail?: string;
  levelStats?: { stats?: string[] }[];
  drops?: { location: string; type: string; chance?: number; rarity?: string }[];
}

/** Rivens are rolled per player, Peculiar mods are cosmetic, Focus Ways are not mods. */
const SKIPPED_MOD_TYPES = /Riven|Peculiar|Focus Way/;

/** Internal records with no wiki page and no use in a build ("Spidersetmod", "Sampleantiqueupgrade"). */
const INTERNAL_MOD_NAME = /^[A-Za-z]+(setmod|upgrade)$/;

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function modToSourceItem(raw: WfcdMod): SourceItem | null {
  if (SKIPPED_MOD_TYPES.test(raw.type ?? '') || INTERNAL_MOD_NAME.test(raw.name)) return null;
  const levels = (raw.levelStats ?? []).map((l) => l.stats ?? []);
  const facts: [string, string | undefined][] = [
    ['Polarity', raw.polarity ? capitalized(raw.polarity) : undefined],
    ['Drain', raw.baseDrain !== undefined ? String(raw.baseDrain) : undefined],
    ['Rarity', raw.rarity],
    ['Compatible with', raw.compatName],
  ];
  const quickFacts: QuickFact[] = facts
    .filter((f): f is [string, string] => f[1] !== undefined)
    .map(([label, value]) => ({ label, value }));
  const stats: Item['stats'] = {
    levelStats: JSON.stringify(levels),
    isAugment: raw.isAugment === true,
  };
  if (raw.baseDrain !== undefined) stats.baseDrain = raw.baseDrain;
  if (raw.fusionLimit !== undefined) stats.fusionLimit = raw.fusionLimit;
  if (raw.polarity) stats.polarity = raw.polarity;
  if (raw.compatName) stats.compatName = raw.compatName;
  return {
    item: {
      id: raw.uniqueName,
      gameId: 'warframe',
      categoryId: 'mods',
      name: raw.name,
      type: raw.type ?? 'Mod',
      masteryReq: null,
      maxRank: raw.fusionLimit ?? null,
      imageUrl: raw.wikiaThumbnail ?? null,
      quickFacts,
      stats,
    },
    wikiTitle: titleFromWikiUrl(raw.wikiaUrl) ?? raw.name,
  };
}

/**
 * WFCD lists some mods twice (a Flawed or Beginner version under the same name).
 * Keeps the record with the highest rank, then the most level lines, then the first listed.
 */
export function modsByName(mods: WfcdMod[]): WfcdMod[] {
  const best = new Map<string, WfcdMod>();
  const score = (m: WfcdMod): [number, number] => [m.fusionLimit ?? -1, m.levelStats?.length ?? 0];
  for (const m of mods) {
    const cur = best.get(m.name);
    if (!cur) {
      best.set(m.name, m);
      continue;
    }
    const [a, b] = [score(m), score(cur)];
    if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) best.set(m.name, m);
  }
  return [...best.values()];
}

/**
 * One drop record per relic, named as its drops name it ("Meso K9 Relic"), for
 * `dropSourcesFrom`. Only the Intact record is used: the others repeat its drops.
 */
export function relicDropRecords(raw: WfcdRelic[]): WfcdMod[] {
  return raw
    .filter((r) => r.name.endsWith(' Intact') && r.drops?.length)
    .map((r) => {
      const name = `${r.name.slice(0, -' Intact'.length)} Relic`;
      return { uniqueName: name, name, drops: r.drops };
    });
}

/** "300X Ferrite" → 300. */
const amountOf = (dropType: string) => /^(\d+)X /i.exec(dropType)?.[1];

/**
 * Where each record drops. WFCD's drop list also holds drops of other items whose
 * name contains this one ("Spectral Serration" under "Serration"), so only exact
 * matches are kept: the name itself, "Name (Warframe)", or "300X Name" for resources.
 */
export function dropSourcesFrom(raw: WfcdMod[], gameId: string): DropSource[] {
  const out: DropSource[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    for (const d of r.drops ?? []) {
      const amount = amountOf(d.type);
      const type = amount ? d.type.replace(/^\d+X /i, '') : d.type;
      if (type !== r.name && !type.startsWith(`${r.name} (`)) continue;
      const source = amount ? `${d.location} (${amount}x)` : d.location;
      const key = `${r.name}|${source}|${d.rarity ?? ''}|${d.chance ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        gameId,
        itemName: r.name,
        source,
        rarity: d.rarity ?? null,
        chance: d.chance ?? null,
      });
    }
  }
  return out;
}
