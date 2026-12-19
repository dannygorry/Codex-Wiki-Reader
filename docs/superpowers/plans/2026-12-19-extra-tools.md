# Extra Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Tools tab to the app with four offline features inspired by Overframe: Compare items, Relic finder with relic suggestions, Farm guide, and Mod builder.

**Architecture:** The sync reads relics, mods, resources and drop tables from `@wfcd/items` (already a dependency) and writes them into the bundle: mods become ordinary items in a new `mods` category, relics and drop sources get three new tables (bundle schema v2). Each tool has a pure, unit-tested logic module in `app/src/tools/`, query functions in `app/src/data/toolsRepo.ts`, and one screen under `app/src/app/game/[gameId]/tools/`. Wanted-relic lists and saved mod builds live in the existing key-value store, so the user database does not change.

**Tech Stack:** TypeScript, Expo SDK 58 / expo-router, expo-sqlite (+ `expo-sqlite/kv-store`), `@wfcd/items` 1.1276.63, vitest (sync, shared), jest-expo (app), Node `node:sqlite` for tests.

**Spec:** This document, section "Requirements". There is no separate spec file.

## Requirements

Done means all of these hold on the web preview and in the tests:

1. **Compare:** pick two items (any category), see a stat table with the better value marked per row. Missing stats show "—". Reachable from the Tools tab and from an item page.
2. **Relic finder:** search a Prime item or part, see every relic that drops it with rarity and chance at the chosen refinement (Intact, Exceptional, Flawless, Radiant), and whether the relic is vaulted. Open a relic to see all six rewards.
3. **Relic suggestions:** the user keeps a "Wanted" list of Prime items; the app ranks relics by how many wanted parts they hold and the combined chance, for the chosen refinement. Vaulted relics are hidden unless the user turns them on.
4. **Farm guide:** search a mod or resource, see where it drops (source, rarity, chance), best chance first. Items with no drop data say so and link to the item's wiki page in the bundle when there is one.
5. **Mod builder:** pick a Warframe or weapon, fill mod slots, set each mod's rank, see capacity used against capacity available (Orokin reactor/catalyst toggle), and the modded stats next to the base stats. Builds can be saved, loaded and deleted.
6. Everything works offline from the bundle. No new network calls at runtime.

## Global Constraints

- **Database schema changes need explicit user approval before any schema code is written** (Task 1). The proposal in Task 1 is the only schema change allowed; revisions need renewed approval.
- Do not touch `user.db` (the user data schema). Wanted lists and builds go in `expo-sqlite/kv-store`.
- Web has no FTS5: tool pickers use `LIKE`, never the `search` table.
- On web, database calls go through `queuedDb` (already applied to the bundle db). Do not use `withTransactionAsync` or `prepareAsync` (they throw on web).
- Run `pnpm`, `npx` and `node` through the PowerShell tool; Git Bash has no node on PATH. Files use CRLF; run prettier with `--end-of-line auto`.
- DRY: reuse `ArticleView`, `PressableLink`, `Chips`, `StateView`, `useQuery`, `openMemoryDb` (`app/src/test/sampleDb.ts`) and `findLinkTarget`. Do not copy them.
- Item data is MIT (`@wfcd/items`); keep the credits shown on item pages. Wiki text stays CC BY-NC-SA 3.0.
- Rules whose numbers are not pinned here (mod polarity effects, capacity) must be checked against the wiki pages already in the bundle, and the value found is written into the test. Do not guess them.
- Commit after each task. Never commit `app/.gitignore`.

## Review Focus

Each line has a test in the task named in brackets.

1. A Prime part found only in vaulted relics (3,221 of 3,368 relic entries are vaulted): finder shows "Vaulted" and suggestions hide it by default. [Task 7, 8]
2. The same part has different chances at different refinements: results must change with the refinement, and suggestions must use the selected one. [Task 7, 8]
3. Mods with no drop data (409 of 1,839) and resources with none (144 of 257): farm guide shows an explicit empty state, never an empty list or a crash. [Task 9]
4. Mod effect text that is not a plain "+N% Stat" (conditionals, augments): builder shows the text, never `NaN` or a wrong number. [Task 10]
5. Capacity edge cases: rank above the mod's `fusionLimit`, negative-drain (aura) mods, mismatched polarity rounding, and exceeding capacity must warn and be refused on save. [Task 11]
6. Comparing a gun with a melee weapon or a Warframe (stats that exist on only one side). [Task 6]

---

## File Structure

| File | Responsibility |
|---|---|
| `shared/src/bundle.ts` | schema v2 SQL and row types |
| `shared/src/types.ts` | `Relic`, `RelicReward`, `Refinement`, `DropSource` |
| `sync/src/adapters/warframe/extras.ts` | read relics, mods and drop tables from `@wfcd/items` |
| `sync/src/adapters/types.ts` | optional `loadExtras()` on `GameAdapter` |
| `sync/src/pipeline.ts`, `sync/src/bundle/write.ts` | carry and write the extras |
| `app/src/data/toolsRepo.ts` | queries for the four tools |
| `app/src/data/toolStore.ts` | JSON load/save in the key-value store |
| `app/src/tools/compare.ts` | `compareItems` |
| `app/src/tools/relics.ts` | refinement helpers and relic ranking math |
| `app/src/tools/modStats.ts` | parse mod effect lines |
| `app/src/tools/modBuild.ts` | drain, capacity and modded stats |
| `app/src/components/ItemPicker.tsx` | name search box and result list, used by Compare, Relics, Mods |
| `app/src/app/game/[gameId]/(tabs)/tools.tsx` | Tools tab |
| `app/src/app/game/[gameId]/tools/{compare,relics,farm,mods}.tsx` | the four screens |

Parts can ship separately: Tasks 1–5 are the foundation; each of Parts B–E (Tasks 6, 7–8, 9, 10–12) then works on its own. Task 13 closes out.

---

## Part A: Foundation

### Task 1: Schema approval (no code)

**Files:** none.

- [x] **Step 1: Ask the user to approve these bundle schema objects, with the reason for each.** Wait for a clear yes. Do not write schema code before it.
  - `relics (id TEXT PK, game_id TEXT, name TEXT, era TEXT, vaulted INTEGER)`: one row per relic (846), so the finder can list and show relics. `id` is the name without refinement, e.g. "Axi A1".
  - `relic_rewards (relic_id TEXT REFERENCES relics(id), refinement TEXT, item_name TEXT, parent_item_id TEXT NULL, rarity TEXT, chance REAL, PK(relic_id, refinement, item_name))` plus indexes on `item_name` and `parent_item_id`: which relics drop a part and at what chance, which differs per refinement. `parent_item_id` is the Prime item the part belongs to (e.g. Braton Prime for "Braton Prime Barrel"), null for Forma.
  - `drop_sources (game_id TEXT, item_name TEXT, source TEXT, rarity TEXT NULL, chance REAL NULL)` plus an index on `item_name COLLATE NOCASE`: where mods and resources drop, for the farm guide.
  - `BUNDLE_SCHEMA_VERSION` 1 → 2. A bundle downloaded for the old app would be refused with the existing "does not match" message; `latest.db.gz` must be republished (Task 13).
  - No change to `items`, `articles` or `user.db`: mods are rows in `items` under a new `mods` category.
- [x] **Step 2: Approval recorded.** The user approved all three tables and the version bump to 2 on 2026-12-19, with no changes. Execution method: native, in one session.

### Task 2: Bundle schema v2 and writer

**Files:**
- Modify: `shared/src/bundle.ts`, `shared/src/types.ts`, `sync/src/bundle/write.ts`, `sync/src/pipeline.ts`
- Test: `shared/test/bundle.test.ts` (create), `sync/test/pipeline.test.ts`

**Interfaces:**
- Produces (`shared/src/types.ts`):
  ```ts
  export type Refinement = 'intact' | 'exceptional' | 'flawless' | 'radiant';
  export interface RelicReward { relicId: string; refinement: Refinement; itemName: string;
    parentItemId: string | null; rarity: 'Common' | 'Uncommon' | 'Rare'; chance: number }
  export interface Relic { id: string; gameId: string; name: string; era: string; vaulted: boolean;
    rewards: RelicReward[] }
  export interface DropSource { gameId: string; itemName: string; source: string;
    rarity: string | null; chance: number | null }
  ```
- Produces (`SyncResult`): `relics: Relic[]`, `dropSources: DropSource[]` (empty arrays when the adapter has no extras).
- Produces (`shared/src/bundle.ts`): `RelicRow`, `RelicRewardRow`, `DropSourceRow`; `BUNDLE_SCHEMA_VERSION = 2`.

- [ ] **Step 1: Write failing tests.** `bundle.test.ts`: `BUNDLE_SCHEMA_VERSION` is 2 and `BUNDLE_SCHEMA_SQL` creates tables `relics`, `relic_rewards`, `drop_sources` in an in-memory `node:sqlite` db. `pipeline.test.ts`: a result with one relic (two rewards, one refinement) and one drop source, passed to `writeBundle`, reads back with the same counts and `vaulted` stored as 0/1.
- [ ] **Step 2: Run** `pnpm --filter @codex/shared test; pnpm --filter @codex/sync test` — expect FAIL (missing tables / types).
- [ ] **Step 3: Implement** the SQL from Task 1, the types above, `writeBundle` inserts (in the existing transaction), and `runSync` returning `relics: []`, `dropSources: []` for now.
- [ ] **Step 4: Run** the same commands plus `pnpm -r typecheck` — expect PASS. The app's `assertCompatible` test must still pass against a rebuilt sample bundle (`pnpm sample-bundle`).
- [ ] **Step 5: Commit** "Bundle schema v2: relics, relic rewards, drop sources".

### Task 3: Relic data in sync

**Files:**
- Create: `sync/src/adapters/warframe/extras.ts`, `sync/test/extras.test.ts`
- Modify: `sync/src/adapters/types.ts`, `sync/src/adapters/warframe/index.ts`, `sync/src/pipeline.ts`

**Interfaces:**
- Produces: `GameAdapter.loadExtras?(items: Item[]): Promise<{ relics: Relic[]; dropSources: DropSource[]; modItems: SourceItem[] }>` (mods are added in Task 4; return `modItems: []` here).
- Produces (`extras.ts`): `relicsFromWfcd(raw: WfcdRelic[], items: Item[]): Relic[]` where `WfcdRelic` is the minimal shape `{ name: string; vaulted?: boolean; rewards?: { chance: number; rarity: string; item: { name: string } }[] }`.

- [ ] **Step 1: Write failing tests** in `extras.test.ts` with hand-written `WfcdRelic` records (not the real package):
  - "Axi A1 Intact" and "Axi A1 Radiant" become one `Relic` with `id` "Axi A1", `era` "Axi", rewards for both refinements (refinement from the name suffix, lowercased).
  - A reward named "Braton Prime Barrel" gets `parentItemId` of the item named "Braton Prime"; "Forma Blueprint" gets `null`.
  - A part whose name has no matching Prime item (e.g. a removed weapon) gets `null` and does not throw.
  - `vaulted` is true when any entry of the relic is vaulted.
- [ ] **Step 2: Run** `pnpm --filter @codex/sync test` — expect FAIL.
- [ ] **Step 3: Implement** `relicsFromWfcd`. Match a part to its parent by the longest item name that is a prefix of the part name followed by a space (so "Braton Prime Barrel" maps to "Braton Prime", not "Braton"). Wire it into `warframeAdapter.loadExtras` using `new Items({ category: ['Relics'] })`, and call `loadExtras` in `runSync` (skipped when `only` is set).
- [ ] **Step 4: Run** tests and typecheck — expect PASS. Then check the real data once: run `relicsFromWfcd` over the real package in a scratch script (delete it afterwards) and confirm 846 relics, and that at least 95% of rewards named "* Prime *" have a parent. Record the numbers in the commit message.
- [ ] **Step 5: Commit** "Sync relics and relic rewards".

### Task 4: Mods and drop sources in sync

**Files:**
- Modify: `sync/src/adapters/warframe/extras.ts`, `sync/src/adapters/warframe/categories.ts`, `sync/src/adapters/warframe/items.ts`, `sync/src/adapters/warframe/index.ts`, `sync/src/pipeline.ts`
- Test: `sync/test/extras.test.ts`

**Interfaces:**
- Produces: `modToSourceItem(raw: WfcdMod): SourceItem | null` and `dropSourcesFrom(raw: WfcdMod[] | WfcdResource[], gameId: string): DropSource[]`.
- Mod items: `categoryId: 'mods'`, `type` = WFCD `type` (e.g. "Primary Mod"), `maxRank` = `fusionLimit`, `quickFacts` = Polarity, Drain, Rarity, Compatible with, `stats` includes `levelStats` as a JSON **string** (so `Item['stats']` keeps its scalar-only type), plus `baseDrain`, `fusionLimit`, `polarity`, `compatName`, `isAugment`.
- Produces: a `mods` category (name "Mods", group `gear`, not masterable) after the existing seven.

- [ ] **Step 1: Write failing tests:** a "Serration"-shaped record becomes an item with `categoryId` 'mods', `maxRank` 3, `stats.levelStats` parsing back to four levels; a mod with no `levelStats` or `drops` still becomes an item and yields no drop sources; riven and "Peculiar" mods are skipped (`null`); drop sources carry `rarity` and `chance` from the record and keep `null` when absent; resources with an empty `drops` array yield nothing.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.** Mods use their name as the wiki title (the existing matcher resolves redirects). Ferrite and Orokin Cell did not appear under WFCD's `Resources` category in the check made while planning (113 of 257 resources have drops); verify where basic resources live (try the `Misc` category) and read drops from there too.
- [ ] **Step 4: Run** tests and typecheck — expect PASS. Mod pages are not in the sync cache, so the next full `pnpm sync warframe` fetches about 1,800 more pages (about 30 minutes, once). Run it and report the added bundle size and the share of items without an article. If mods push that share over `maxUnmatchedRatio`, ask before raising the limit.
- [ ] **Step 5: Commit** "Sync mods as items and drop sources for mods and resources".

### Task 5: Tools tab, item picker, tool storage

**Files:**
- Create: `app/src/data/toolsRepo.ts`, `app/src/data/toolStore.ts`, `app/src/components/ItemPicker.tsx`, `app/src/app/game/[gameId]/(tabs)/tools.tsx`, `app/src/data/toolsRepo.test.ts`, `app/src/data/toolStore.test.ts`
- Modify: `app/src/app/game/[gameId]/(tabs)/_layout.tsx`, `app/src/navigation.ts`

**Interfaces:**
- Produces: `findItemsByName(db: Db, text: string, limit?: number, categoryIds?: string[]): Promise<Item[]>` (prefix matches first, then contains; case-insensitive; `LIKE` with escaped `%`/`_`).
- Produces: `loadJson<T>(key: string, fallback: T): Promise<T>` and `saveJson(key: string, value: unknown): Promise<void>` in `toolStore.ts`, backed by `expo-sqlite/kv-store`.
- Produces: `<ItemPicker db gameId categoryIds? onPick(item: Item) />`.
- Produces (`navigation.ts`): `toolHref(gameId: string, tool: 'compare' | 'relics' | 'farm' | 'mods', params?: Record<string, string>): Href`.

- [ ] **Step 1: Write failing tests:** `findItemsByName(sample db, 'exc')` returns Excalibur before Excalibur Prime and respects `limit` and `categoryIds`; a search for `%` returns nothing instead of everything; `loadJson` returns the fallback for a missing key and round-trips a saved object (mock `expo-sqlite/kv-store` with a Map).
- [ ] **Step 2: Run** `pnpm --filter app test` — expect FAIL.
- [ ] **Step 3: Implement** the three modules, the Tools tab (four cards: icon, title, one line each, using `PressableLink`), and the tab entry in the layout. The four screens do not exist yet: link only to screens that exist, adding a card in each later task.
- [ ] **Step 4: Run** tests, typecheck, eslint. Check the Tools tab in the web preview (screenshot).
- [ ] **Step 5: Commit** "Tools tab with item picker and tool storage".

---

## Part B: Compare

### Task 6: Compare items

**Files:**
- Create: `app/src/tools/compare.ts`, `app/src/tools/compare.test.ts`, `app/src/app/game/[gameId]/tools/compare.tsx`
- Modify: `sync/src/adapters/warframe/items.ts` (damage types in `stats`), `app/src/components/ArticleView.tsx` ("Compare" button when `item` is set), `app/src/app/game/[gameId]/(tabs)/tools.tsx`
- Test: `sync/test/extras.test.ts` (or `items.test.ts`)

**Interfaces:**
- Produces: `compareItems(a: Item, b: Item): CompareRow[]` with `CompareRow = { label: string; a: string | null; b: string | null; better: 'a' | 'b' | null }`.
- Produces (sync): `scalarStats` also stores each non-zero damage type from the raw `damage` object as `damage.<type>` (e.g. `damage.slash`).

- [ ] **Step 1: Write failing tests** (`compare.test.ts`) with hand-made items: higher `totalDamage` marks `better`; lower `reloadTime` and lower `masteryReq` mark `better`; equal values give `better: null`; a gun vs a Warframe produces rows with `null` on one side and `better: null`; no row contains the string "NaN"; rows with `null` on both sides are dropped. Sync test: a raw weapon with `damage: { slash: 21, puncture: 12.25, impact: 1.75, heat: 0 }` yields `stats['damage.slash'] === 21` and no `damage.heat`.
- [ ] **Step 2: Run** both suites — expect FAIL.
- [ ] **Step 3: Implement** a table of `{ key, label, format, higherIsBetter }` for the stats listed in Requirement 1 and loop over it; damage-type rows come from keys starting with `damage.`. The screen: two `ItemPicker` slots (A, B), a table below, and a "Swap" button. The item page button opens the screen with `a` preset (`toolHref(gameId, 'compare', { a: itemId })`).
- [ ] **Step 4: Run** tests, typecheck, eslint; compare Braton Prime with Soma Prime in the web preview (screenshot). Sync change needs a bundle rebuild to show damage rows; until then the table shows the other rows.
- [ ] **Step 5: Commit** "Compare items".

---

## Part C: Relics

### Task 7: Relic finder

**Files:**
- Create: `app/src/tools/relics.ts`, `app/src/tools/relics.test.ts`, `app/src/app/game/[gameId]/tools/relics.tsx`
- Modify: `app/src/data/toolsRepo.ts`, `app/src/data/toolsRepo.test.ts`, `app/src/app/game/[gameId]/(tabs)/tools.tsx`

**Interfaces:**
- Produces (`relics.ts`): `REFINEMENTS: Refinement[]` (in order), `refinementLabel(r: Refinement): string`.
- Produces (`toolsRepo.ts`): `findRelicsForPart(db: Db, text: string, refinement: Refinement): Promise<RelicHit[]>` with `RelicHit = { relicId: string; name: string; era: string; vaulted: boolean; itemName: string; rarity: string; chance: number }`, sorted by chance descending then name; `getRelic(db: Db, relicId: string, refinement: Refinement): Promise<Relic | null>` with its six rewards ordered rarest last.
- Test data: `openMemoryDb` with two relics (one vaulted), the same part in both at different chances per refinement.

- [ ] **Step 1: Write failing tests:** searching "Braton Prime Barrel" returns both relics; the radiant chance differs from the intact chance for the same relic; vaulted flag is returned; searching a text matching two parts returns hits for both; unknown text returns `[]`; `getRelic` returns six rewards for the chosen refinement only.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the queries (`LIKE` on `item_name`, escaped) and the screen: search box, refinement chips, result rows (relic name, "Vaulted" badge, rarity, chance), tap a row to expand the six rewards. Empty state: "No relic drops this part."
- [ ] **Step 4: Run** tests, typecheck, eslint; check in the web preview with a rebuilt bundle.
- [ ] **Step 5: Commit** "Relic finder".

### Task 8: Relic suggestions and wanted list

**Files:**
- Modify: `app/src/tools/relics.ts`, `app/src/tools/relics.test.ts`, `app/src/data/toolsRepo.ts`, `app/src/data/toolsRepo.test.ts`, `app/src/app/game/[gameId]/tools/relics.tsx`

**Interfaces:**
- Produces (`relics.ts`): `rankSuggestions(hits: RelicHit[]): RelicSuggestion[]` where `RelicSuggestion = { relicId: string; name: string; vaulted: boolean; parts: { itemName: string; rarity: string; chance: number }[]; score: number }`, `score` = sum of chances (percent). Order: more parts first, then higher `score`, then name.
- Produces (`toolsRepo.ts`): `getRelicHitsForItems(db: Db, itemIds: string[], refinement: Refinement, includeVaulted: boolean): Promise<RelicHit[]>` (hits for all parts whose `parent_item_id` is in `itemIds`).
- Wanted list: `loadJson<string[]>('tools:wanted:<gameId>', [])` of item IDs, edited with `ItemPicker` (only Prime items: `name` ends with " Prime" or contains " Prime ").

- [ ] **Step 1: Write failing tests:** a relic holding two wanted parts ranks above one holding one part even when the single part has a higher chance; `score` adds chances; vaulted relics are excluded unless `includeVaulted`; switching refinement changes `score`; an empty wanted list returns `[]`; a wanted item with no relic data returns `[]` without error.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the pure ranking and the query; add a "Wanted" section above the finder with the list, add/remove, and a "Suggested relics" list below it, with a "Show vaulted relics" switch (off by default).
- [ ] **Step 4: Run** tests, typecheck, eslint; web preview: add Braton Prime and Soma Prime to Wanted and check the order.
- [ ] **Step 5: Commit** "Relic suggestions from a wanted list".

---

## Part D: Farm guide

### Task 9: Farm guide

**Files:**
- Create: `app/src/app/game/[gameId]/tools/farm.tsx`
- Modify: `app/src/data/toolsRepo.ts`, `app/src/data/toolsRepo.test.ts`, `app/src/app/game/[gameId]/(tabs)/tools.tsx`

**Interfaces:**
- Produces: `searchFarmable(db: Db, text: string, limit?: number): Promise<string[]>` (distinct `item_name`s from `drop_sources` and from mod items, prefix matches first) and `findDropSources(db: Db, itemName: string): Promise<DropSource[]>` (exact name, case-insensitive; `chance` descending, `null` chances last).
- Uses: `findLinkTarget(db, itemName)` for the "wiki page" fallback link.

- [ ] **Step 1: Write failing tests:** sources come back best chance first with null chances last; a name with no rows returns `[]`; `searchFarmable('serr')` includes "Serration" once even with many source rows; a mod item with no `drop_sources` rows still appears in `searchFarmable` (so its empty state is reachable).
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the queries and screen: search box, result list; picking a name shows its sources (source, rarity, chance). Empty state: "No drop data for this item." plus a link to its page when `findLinkTarget` finds one.
- [ ] **Step 4: Run** tests, typecheck, eslint; web preview with a rebuilt bundle: Serration (has drops) and a mod without drops.
- [ ] **Step 5: Commit** "Farm guide".

---

## Part E: Mod builder

### Task 10: Parse mod effects

**Files:**
- Create: `app/src/tools/modStats.ts`, `app/src/tools/modStats.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type StatKey = 'damage' | 'criticalChance' | 'criticalMultiplier' | 'statusChance' | 'fireRate'
    | 'multishot' | 'magazine' | 'reload' | 'heat' | 'cold' | 'electricity' | 'toxin'
    | 'health' | 'shield' | 'armor' | 'energy' | 'abilityStrength' | 'abilityDuration'
    | 'abilityEfficiency' | 'abilityRange' | 'sprintSpeed';
  export interface ModInfo { itemId: string; name: string; polarity: string; baseDrain: number;
    fusionLimit: number; compat: string; type: string; isAugment: boolean; levels: string[][] }
  export interface ModEffects { percent: Partial<Record<StatKey, number>>; text: string[] }
  export function toModInfo(item: Item): ModInfo | null;
  export function parseModLine(line: string): { key: StatKey; percent: number } | null;
  export function modEffects(mod: ModInfo, rank: number): ModEffects;
  ```
  `levels[r]` is the list of effect lines at rank `r`.

- [ ] **Step 1: Write failing tests:** `parseModLine('+30% Damage')` → `{ key: 'damage', percent: 30 }`; `'+90% Critical Chance'`, `'+60% Multishot'`, `'-10% Reload Speed'` (negative percent stays negative); `'+165% Heat Damage'` → `heat`; a conditional line ("On Kill: +30% Damage for 10s"), an empty string, and a line with no percent return `null`; `modEffects` of a two-line mod puts the plain line in `percent` and the conditional line in `text`; a rank above the last level clamps to the last level; `toModInfo` returns `null` for an item without `levelStats`.
- [ ] **Step 2: Run** `pnpm --filter app test` — expect FAIL.
- [ ] **Step 3: Implement** with one regex `^([+-]\d+(?:\.\d+)?)%\s+(.+)$` and a label → `StatKey` map; check the labels against the real strings: list the distinct stat labels from the bundle's mod rows and map every label with more than 5 occurrences. Unmapped lines go to `text`.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** "Parse mod effect lines".

### Task 11: Mod build calculator

**Files:**
- Create: `app/src/tools/modBuild.ts`, `app/src/tools/modBuild.test.ts`

**Interfaces:**
- Consumes: `ModInfo`, `modEffects`, `StatKey` (Task 10).
- Produces:
  ```ts
  export interface BuildSlot { mod: ModInfo | null; rank: number; slotPolarity: string | null }
  export interface Build { slots: BuildSlot[]; aura: BuildSlot | null; reactor: boolean }
  export function slotDrain(mod: ModInfo, rank: number, slotPolarity: string | null): number;
  export function capacity(build: Build): { used: number; available: number; over: boolean };
  export function moddedStats(base: Item['stats'], build: Build): { rows: { label: string; base: number; modded: number }[]; text: string[] };
  ```

- [ ] **Step 1: Check the rules in the bundle's wiki pages before writing tests.** Read the "Polarity" and "Mod Configuration" pages from `app/assets/bundles/warframe.db` (linked pages) and write down: drain change for a matching polarity, for a mismatched polarity, the rounding, base capacity (30) and the reactor/catalyst multiplier, and how aura mods change capacity. Put these values in the tests as literals with the page name in a comment.
- [ ] **Step 2: Write failing tests:** drain at rank 0 equals `baseDrain`, rises by 1 per rank, and is clamped at `fusionLimit`; matching slot polarity gives the halved, rounded-up drain found in Step 1; mismatched gives the increased, rounded-up value; `slotPolarity: null` leaves drain unchanged; `capacity` doubles `available` with `reactor: true` and adds the aura's bonus; `over` is true when `used > available`; `moddedStats` applies `+60% Damage` to `totalDamage`, `+90% Critical Chance` to a 0.12 crit chance as `0.12 * 1.9`, divides `reloadTime` by `1 + percent/100` for reload speed, and lists conditional text without changing any number; an empty build returns each row with `modded === base`; a stat missing from `base` is left out of `rows`.
- [ ] **Step 3: Run** — expect FAIL.
- [ ] **Step 4: Implement** the three functions. Elemental mods (`heat`, `cold`, `electricity`, `toxin`) add `percent` of base `totalDamage` as separate rows; element combination is out of scope.
- [ ] **Step 5: Run** — expect PASS. **Commit** "Mod build capacity and stats".

### Task 12: Mod builder screen and saved builds

**Files:**
- Create: `app/src/app/game/[gameId]/tools/mods.tsx`, `app/src/data/buildStore.ts`, `app/src/data/buildStore.test.ts`
- Modify: `app/src/data/toolsRepo.ts`, `app/src/data/toolsRepo.test.ts`, `app/src/app/game/[gameId]/(tabs)/tools.tsx`

**Interfaces:**
- Produces (`toolsRepo.ts`): `findModsFor(db: Db, item: Item, text: string, limit?: number): Promise<Item[]>` — mod items in category `mods` whose `compatName` (case-insensitive) equals the item's own name, its `type` (e.g. "Rifle", "Shotgun", "Pistol", "Melee"), "PRIMARY"/"SECONDARY" for guns of that slot, or "WARFRAME" for Warframes; filtered by name containing `text`.
- Produces (`buildStore.ts`): `SavedBuild = { id: string; name: string; itemId: string; reactor: boolean; slots: { modId: string | null; rank: number }[]; auraModId: string | null }`; `listBuilds(gameId)`, `saveBuild(gameId, build)`, `deleteBuild(gameId, id)`. `saveBuild` throws `Error('Over capacity')` when the build's drain exceeds capacity.

- [ ] **Step 1: Write failing tests:** `findModsFor` for a rifle returns "Serration" and not a melee mod or a Warframe mod; for a Warframe it returns Warframe mods; `buildStore` round-trips a build, lists newest first, deletes one, and refuses an over-capacity build.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the screen: item picker (guns, melee, Warframes), eight mod slots plus an aura slot, per-slot mod picker (`findModsFor`) and rank stepper (0 to `fusionLimit`), reactor switch, a capacity bar that turns red when over with the message "Over capacity by N", a stats table (base vs modded, `moddedStats`), conditional effects listed below it, and Save / Load / Delete. Save shows a spinner on the button and blocks double taps; Save is disabled with a reason when over capacity.
- [ ] **Step 4: Run** tests, typecheck, eslint; web preview: build a Braton Prime with Serration and Split Chamber, check numbers against the wiki, save, reload the page, load it.
- [ ] **Step 5: Commit** "Mod builder".

---

## Part F: Close out

### Task 13: Rebuild, document, publish

**Files:**
- Modify: `README.md`, `bundles` branch (worktree `..\Codex-Wiki-Reader-worktrees\bundles`), `app/assets/bundles/warframe.sample.db`

- [ ] **Step 1: Rebuild** the sample bundle and the full bundle (`pnpm sample-bundle`; `pnpm sync warframe`). Report the bundle size before and after.
- [ ] **Step 2: README:** a "Tools" section (what each tool does and its limits: no element combination, no conditionals, no Rivens/Arcanes/Shards in the builder) and the schema v2 note.
- [ ] **Step 3: Run** the full check: `pnpm -r typecheck`, `pnpm -r test`, eslint, prettier. Walk each tool in the web preview.
- [ ] **Step 4: Independent review** by a fresh reviewer agent (with the user's agreement), then fix confirmed findings.
- [ ] **Step 5: Open the PR.** After merge, publish `latest.db.gz` and `latest.report.json` to the `bundles` branch from its worktree and confirm the download hash matches.

---

## Self-Review Notes

- **Requirement coverage:** 1 → Task 6; 2 → Task 7; 3 → Task 8; 4 → Task 9; 5 → Tasks 10–12; 6 → no task needed, all data is in the bundle (Task 13 checks it on web).
- **Types:** `RelicHit`, `ModInfo`, `ModEffects`, `Build` and `BuildSlot` are defined once (Tasks 7, 10, 11) and reused; `SavedBuild` (Task 12) stores IDs, not `ModInfo`, so saved builds survive bundle updates as long as item IDs are stable.
- **Open risks:** where basic resources (Ferrite, Orokin Cell) live in the WFCD data (Task 4 Step 3); mods adding about 1,800 pages to the next sync (about 30 minutes, once); polarity and capacity numbers (Task 11 Step 1).
- **Estimate** (experienced developer using AI throughout, including review, testing and merge): foundation about 1.5 days, Compare 0.5, relics 1, farm guide 0.5, mod builder 2, close-out 0.5: about 6 days.
