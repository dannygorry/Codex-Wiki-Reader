import type {
  DropSource,
  DropSourceRow,
  Item,
  ItemRow,
  Refinement,
  Relic,
  RelicRewardRow,
  RelicRow,
} from '@codex/shared';
import type { BindValue, Db } from './db';
import type { PartChance, RelicPart } from '../tools/mastery';
import type { RelicHit } from '../tools/relics';
import { toItem } from './repo';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Items whose name starts with, then merely contains, `text` (case-insensitive).
 * `%` and `_` in the text are plain characters. `categoryIds` limits the search;
 * an empty list matches nothing. `primeOnly` keeps Prime items.
 */
export async function findItemsByName(
  db: Db,
  text: string,
  limit = 20,
  categoryIds?: string[],
  primeOnly = false,
): Promise<Item[]> {
  const needle = text.trim();
  if (!needle || categoryIds?.length === 0) return [];
  const like = escapeLike(needle);
  const params: BindValue[] = [`%${like}%`];
  let where = "name LIKE ? ESCAPE '\\'";
  if (categoryIds) {
    where += ` AND category_id IN (${categoryIds.map(() => '?').join(', ')})`;
    params.push(...categoryIds);
  }
  if (primeOnly) where += " AND (name LIKE '% Prime' OR name LIKE '% Prime %')";
  params.push(`${like}%`, limit);
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT * FROM items WHERE ${where}
     ORDER BY CASE WHEN name LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, name COLLATE NOCASE
     LIMIT ?`,
    params,
  );
  return rows.map(toItem);
}

const RARITY_ORDER_SQL = "CASE w.rarity WHEN 'Common' THEN 0 WHEN 'Uncommon' THEN 1 ELSE 2 END";

type RelicHitRow = Omit<RelicHit, 'vaulted'> & { vaulted: number };

const HIT_SELECT = `SELECT r.id AS relicId, r.name AS name, r.era AS era, r.vaulted AS vaulted,
            r.unique_name AS uniqueName, w.item_name AS itemName, w.rarity AS rarity, w.chance AS chance
     FROM relic_rewards w JOIN relics r ON r.id = w.relic_id`;
const HIT_ORDER = 'ORDER BY w.chance DESC, r.name COLLATE NOCASE, w.item_name';

const toHit = (r: RelicHitRow): RelicHit => ({ ...r, vaulted: r.vaulted === 1 });

/**
 * Every relic that drops a part whose name contains `text`, with the chance at one
 * refinement, best chance first. A search such as "Braton Prime" lists all its parts.
 */
export async function findRelicsForPart(
  db: Db,
  text: string,
  refinement: Refinement,
  limit = 200,
): Promise<RelicHit[]> {
  const needle = text.trim();
  if (!needle) return [];
  const rows = await db.getAllAsync<RelicHitRow>(
    `${HIT_SELECT}
     WHERE w.refinement = ? AND w.item_name LIKE ? ESCAPE '\\'
     ${HIT_ORDER} LIMIT ?`,
    [refinement, `%${escapeLike(needle)}%`, limit],
  );
  return rows.map(toHit);
}

/** One relic with its rewards at a refinement, the commonest first and the rarest last. */
export async function getRelic(
  db: Db,
  relicId: string,
  refinement: Refinement,
): Promise<Relic | null> {
  const relic = await db.getFirstAsync<RelicRow>('SELECT * FROM relics WHERE id = ?', [relicId]);
  if (!relic) return null;
  const rewards = await db.getAllAsync<RelicRewardRow>(
    `SELECT w.* FROM relic_rewards w WHERE w.relic_id = ? AND w.refinement = ?
     ORDER BY ${RARITY_ORDER_SQL}, w.chance DESC, w.item_name`,
    [relicId, refinement],
  );
  return {
    id: relic.id,
    gameId: relic.game_id,
    name: relic.name,
    era: relic.era,
    vaulted: relic.vaulted === 1,
    uniqueName: relic.unique_name,
    rewards: rewards.map((w) => ({
      relicId: w.relic_id,
      refinement: w.refinement as Refinement,
      itemName: w.item_name,
      parentItemId: w.parent_item_id,
      rarity: w.rarity as Relic['rewards'][number]['rarity'],
      chance: w.chance,
    })),
  };
}

/** Every relic that drops a part of one of the given Prime items, at one refinement. */
export async function getRelicHitsForItems(
  db: Db,
  itemIds: string[],
  refinement: Refinement,
  includeVaulted: boolean,
): Promise<RelicHit[]> {
  if (!itemIds.length) return [];
  const rows = await db.getAllAsync<RelicHitRow>(
    `${HIT_SELECT}
     WHERE w.refinement = ? AND w.parent_item_id IN (${itemIds.map(() => '?').join(', ')})
       ${includeVaulted ? '' : 'AND r.vaulted = 0'}
     ${HIT_ORDER}`,
    [refinement, ...itemIds],
  );
  return rows.map(toHit);
}

/**
 * Names of the mods and resources that can be farmed: every item with drop rows, and every
 * mod (so a mod with no drop data can still be opened and say so). Prefix matches first.
 */
export async function searchFarmable(db: Db, text: string, limit = 20): Promise<string[]> {
  const needle = text.trim();
  if (!needle) return [];
  const like = escapeLike(needle);
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM (
       SELECT item_name AS name FROM drop_sources
       UNION SELECT name FROM items WHERE category_id = 'mods'
     ) WHERE name LIKE ? ESCAPE '\\'
     ORDER BY CASE WHEN name LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, name COLLATE NOCASE
     LIMIT ?`,
    [`%${like}%`, `${like}%`, limit],
  );
  return rows.map((r) => r.name);
}

/** Where an item drops, best chance first; sources with an unknown chance come last. */
export async function findDropSources(db: Db, itemName: string): Promise<DropSource[]> {
  const rows = await db.getAllAsync<DropSourceRow>(
    `SELECT * FROM drop_sources WHERE item_name = ? COLLATE NOCASE
     ORDER BY chance IS NULL, chance DESC, source COLLATE NOCASE`,
    [itemName],
  );
  return rows.map((r) => ({
    gameId: r.game_id,
    itemName: r.item_name,
    source: r.source,
    rarity: r.rarity,
    chance: r.chance,
  }));
}

const words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean);

/** Whether a mod's `compatName` ("Rifle", "WARFRAME", "Braton", ...) fits an item. */
function fits(compat: string, item: Item, aura: boolean): boolean {
  const c = compat.trim().toLowerCase();
  if (!c) return false;
  // Auras have their own slot, on Warframes only.
  if (c === 'aura') return aura && item.categoryId === 'warframes';
  if (aura) return false;
  if (c === 'warframe') return item.categoryId === 'warframes';
  if (c === 'primary') return item.categoryId === 'primary';
  if (c === 'secondary') return item.categoryId === 'secondary';
  // "Braton" fits Braton Prime; "Rifle" fits an Assault Rifle and a Sniper Rifle.
  const own = [...words(item.name), ...words(item.type)];
  return words(c).every((w) => own.includes(w));
}

/**
 * Mods (category "mods") that fit an item, optionally with `text` in the name.
 * A mod fits when its `compatName` is in the item's name ("Braton" fits Braton Prime), its type
 * ("Rifle", "Pistol", "Melee"), or its slot ("PRIMARY", "SECONDARY", "WARFRAME").
 * `aura` asks for the aura mods of a Warframe instead of the normal ones.
 */
export async function findModsFor(
  db: Db,
  item: Item,
  text: string,
  limit = 30,
  aura = false,
): Promise<Item[]> {
  const needle = text.trim();
  if (text && !needle) return [];
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT * FROM items WHERE category_id = 'mods' AND name LIKE ? ESCAPE '\\'
     ORDER BY name COLLATE NOCASE`,
    [`%${escapeLike(needle)}%`],
  );
  const out: Item[] = [];
  for (const row of rows) {
    const mod = toItem(row);
    if (fits(String(mod.stats.compatName ?? ''), item, aura)) out.push(mod);
    if (out.length >= limit) break;
  }
  return out;
}

/** Every item in a masterable category, in category order, then by name. */
export async function getMasterableItems(db: Db): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT i.* FROM items i JOIN categories c ON c.id = i.category_id
     WHERE c.masterable = 1
     ORDER BY c.sort_order, i.name COLLATE NOCASE`,
    [],
  );
  return rows.map(toItem);
}

/**
 * Which relics can be had: those not vaulted, all of them with `includeVaulted`, the vaulted
 * ones Varzia sells now (`varzia`: their game IDs) and the ones the player owns (`owned`).
 */
export interface RelicAccess {
  includeVaulted: boolean;
  varzia: readonly string[];
  /** Relic ids the player owns: these count even when vaulted. */
  owned: readonly string[];
}

/** SQL for "Varzia sells relic r" and for "relic r can be had", with the parameters of each. */
function accessSql(access: RelicAccess) {
  const varzia = access.varzia.length
    ? `r.unique_name IN (${access.varzia.map(() => '?').join(', ')})`
    : '0';
  const owned = access.owned.length ? `r.id IN (${access.owned.map(() => '?').join(', ')})` : '0';
  return {
    varzia,
    available: `(r.vaulted = 0 OR ${access.includeVaulted ? 1 : 0} OR ${varzia} OR ${owned})`,
    /** For `available`. */
    params: [...access.varzia, ...access.owned],
    varziaParams: [...access.varzia],
  };
}

/**
 * Relics whose name contains `text`, prefix matches first, then by name. `%` and `_` are
 * plain characters.
 */
export async function searchRelics(
  db: Db,
  text: string,
  limit = 20,
): Promise<{ id: string; name: string; vaulted: boolean }[]> {
  const needle = text.trim();
  if (!needle) return [];
  const like = escapeLike(needle);
  const rows = await db.getAllAsync<{ id: string; name: string; vaulted: number }>(
    `SELECT id, name, vaulted FROM relics WHERE name LIKE ? ESCAPE '\\'
     ORDER BY CASE WHEN name LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, name COLLATE NOCASE
     LIMIT ?`,
    [`%${like}%`, `${like}%`, limit],
  );
  return rows.map((r) => ({ ...r, vaulted: r.vaulted === 1 }));
}

/** The names of the relics with these game IDs, in name order. */
export async function getRelicNamesByUniqueNames(
  db: Db,
  uniqueNames: readonly string[],
): Promise<string[]> {
  if (!uniqueNames.length) return [];
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM relics WHERE unique_name IN (${uniqueNames.map(() => '?').join(', ')})
     ORDER BY name`,
    [...uniqueNames],
  );
  return rows.map((r) => r.name);
}

/**
 * Each part of each Prime item with the best Intact chance (a percentage) among the relics
 * that can be had (see `RelicAccess`). A part no such relic drops has chance null, so the part
 * still counts when judging the item.
 */
export async function getPrimePartChances(db: Db, access: RelicAccess): Promise<PartChance[]> {
  const sql = accessSql(access);
  const rows = await db.getAllAsync<{
    parentItemId: string;
    partName: string;
    chance: number | null;
  }>(
    `SELECT w.parent_item_id AS parentItemId, w.item_name AS partName,
            MAX(CASE WHEN ${sql.available} THEN w.chance END) AS chance
     FROM relic_rewards w JOIN relics r ON r.id = w.relic_id
     WHERE w.refinement = 'intact' AND w.parent_item_id IS NOT NULL
     GROUP BY w.parent_item_id, w.item_name`,
    sql.params,
  );
  return rows;
}

/** Every Intact reward of a Prime item part, by relic, from the relics that can be had. */
export async function getPrimeRelicParts(db: Db, access: RelicAccess): Promise<RelicPart[]> {
  const sql = accessSql(access);
  const rows = await db.getAllAsync<
    Omit<RelicPart, 'vaulted' | 'varzia'> & { vaulted: number; varzia: number }
  >(
    `SELECT r.id AS relicId, r.name AS name, r.vaulted AS vaulted, ${sql.varzia} AS varzia,
            w.parent_item_id AS parentItemId, w.chance AS chance
     FROM relic_rewards w JOIN relics r ON r.id = w.relic_id
     WHERE w.refinement = 'intact' AND w.parent_item_id IS NOT NULL AND ${sql.available}`,
    [...sql.varziaParams, ...sql.params],
  );
  return rows.map((r) => ({ ...r, vaulted: r.vaulted === 1, varzia: r.varzia === 1 }));
}
