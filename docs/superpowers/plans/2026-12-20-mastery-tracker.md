# Mastery Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Mastery tool in the Tools tab: tick items as mastered, see progress and what is left, and rank unmastered Prime items by mastery points per expected relic opened.

**Architecture:** Pure functions in `app/src/tools/mastery.ts` (points, progress, ranking), a small key-value store (`masteryStore.ts`, same pattern as `wantedStore.ts`), two read queries in `toolsRepo.ts`, and one screen registered in the tool registry. No database schema change, no new bundle data.

**Tech Stack:** TypeScript, React Native (Expo SDK 58, expo-router), expo-sqlite key-value store, jest.

**Spec:** `docs/superpowers/specs/2026-12-20-mastery-tracker-design.md`

## Global Constraints

- No bundle schema change (`BUNDLE_SCHEMA_VERSION` stays 2).
- Storage key: `tools:mastered:<gameId>`, a list of item ids, read with `loadList`.
- Web build constraints: no `withTransactionAsync`, no `prepareAsync`, no FTS5; use `LIKE`.
- Mastery points per item: `perRank × max_rank`; `perRank` is 200 for category `warframes`, 100 for every other masterable category.
- Relic chances are Intact only. Vaulted relics are excluded unless the "show vaulted" switch is on.
- Scope text on screen: totals cover only the 750 masterable items in the bundle.
- Files use CRLF; run prettier with `--end-of-line auto`.

## Review Focus

1. A Prime item with a part that only vaulted relics drop must not rank as cheaper because that part is missing (switch off): it is left out.
2. Saved ids for items no longer in the bundle (after a bundle update) must not inflate counts.
3. An unreadable stored list must not be overwritten silently (reuse `loadList`'s `:corrupt` copy).
4. Marking a category twice, or unmarking, leaves no duplicate ids.
5. A part with chance 0 must not produce an infinite or NaN cost.

---

### Task 1: Mastery math and store

**Files:**
- Create: `app/src/tools/mastery.ts`, `app/src/tools/mastery.test.ts`, `app/src/data/masteryStore.ts`, `app/src/data/masteryStore.test.ts`

**Interfaces:**
- Consumes: `Item` from `@codex/shared`; `loadList`, `saveJson` from `app/src/data/toolStore.ts`.
- Produces:
  - `masteryPoints(categoryId: string, maxRank: number | null): number`
  - `interface PartChance { parentItemId: string; partName: string; chance: number | null }` (percentage; `null` = no allowed relic drops it)
  - `interface PrimePlan { item: Item; points: number; parts: { name: string; chance: number }[]; cost: number; efficiency: number }`
  - `rankPrimes(items: Item[], parts: PartChance[], mastered: ReadonlySet<string>): PrimePlan[]`
  - `progress(items: Item[], mastered: ReadonlySet<string>): { done: number; total: number; points: number; totalPoints: number }`
  - `listMastered(gameId: string): Promise<string[]>`
  - `setMastered(gameId: string, ids: string[], mastered: boolean): Promise<string[]>`

- [ ] **Step 1: Confirm the per-rank rates.** Search the bundle's article text for the mastery rules (`SELECT heading, html FROM article_sections WHERE html LIKE '%mastery%' AND html LIKE '%per rank%' LIMIT 5` on `app/assets/bundles/warframe.db`). If the page says anything other than 200 per rank for Warframes and 100 per rank for weapons, stop and report; do not guess.
- [ ] **Step 2: Write failing tests** in `mastery.test.ts`:
  - `masteryPoints('warframes', 30)` is `6000`; `masteryPoints('primary', 30)` is `3000`; `masteryPoints('melee', null)` is `0`.
  - `progress`: three items (6000, 3000, 3000 points), `mastered = {id of the 3000 one}` gives `{ done: 1, total: 3, points: 3000, totalPoints: 12000 }`. A mastered id not in `items` is ignored (Review Focus 2).
  - `rankPrimes`: two unmastered Prime items. A (3000 points; parts Barrel 25.33, Receiver 25.33, Stock 25.33, Blueprint 11) and B (3000 points; parts Barrel 2). Expect A before B and `A.cost` close to `100/25.33*3 + 100/11` (assert with `toBeCloseTo`). A mastered item is absent. An item with any `chance: null` part is absent (Review Focus 1). An item with a `chance: 0` part is absent and no result is `NaN` or `Infinity` (Review Focus 5). A non-Prime item (name does not match `/ Prime( |$)/`) is absent.
- [ ] **Step 3: Write failing tests** in `masteryStore.test.ts` (copy the `expo-sqlite/kv-store` mock from `toolStore.test.ts`): `setMastered('warframe', ['a','b'], true)` then `listMastered` gives `['a','b']`; calling it again with `['b','c']` gives `['a','b','c']` (no duplicate, Review Focus 4); `setMastered(..., ['a'], false)` removes `a`; a stored non-array value reads as `[]` and is kept at `tools:mastered:warframe:corrupt` (Review Focus 3).
- [ ] **Step 4: Run** `pnpm --filter app test -- mastery` and see them fail.
- [ ] **Step 5: Implement** the functions above. `rankPrimes` groups `parts` by `parentItemId`; `cost` is the sum of `100 / chance` over the item's parts; `efficiency` is `points / cost`; sort by `efficiency` descending, then name. `masteryStore.ts` follows `wantedStore.ts`.
- [ ] **Step 6: Run** the same command; all pass. Run `pnpm --filter app typecheck`.
- [ ] **Step 7: Commit** `add mastery points, ranking and store`.

### Task 2: Queries

**Files:**
- Modify: `app/src/data/toolsRepo.ts`, `app/src/data/toolsRepo.test.ts`

**Interfaces:**
- Consumes: `PartChance` from `app/src/tools/mastery.ts`; `Db`, `toItem` as the file already does.
- Produces:
  - `getMasterableItems(db: Db): Promise<Item[]>` — every item whose category has `masterable = 1`, ordered by category `sort_order`, then name (case-insensitive).
  - `getPrimePartChances(db: Db, includeVaulted: boolean): Promise<PartChance[]>` — one row per `(parent_item_id, item_name)` among Intact rewards with a parent; `chance` is the highest Intact chance among relics allowed by `includeVaulted`, or `null` when none is allowed.

- [ ] **Step 1: Write failing tests** against `openMemoryDb` seed SQL (follow the style already in `toolsRepo.test.ts`): `getMasterableItems` returns the masterable category's items and none from `mods`; `getPrimePartChances` with a part dropped by one vaulted relic (30%) and one live relic (11%): `includeVaulted=false` gives `11`, `true` gives `30`; a part only a vaulted relic drops gives `null` when `false`; rewards at other refinements are ignored; a reward with no parent is absent.
- [ ] **Step 2: Run** `pnpm --filter app test -- toolsRepo`; see them fail.
- [ ] **Step 3: Implement** both. For the second: `SELECT w.parent_item_id, w.item_name, MAX(CASE WHEN r.vaulted = 0 OR ? THEN w.chance END) FROM relic_rewards w JOIN relics r ON r.id = w.relic_id WHERE w.refinement = 'intact' AND w.parent_item_id IS NOT NULL GROUP BY w.parent_item_id, w.item_name`.
- [ ] **Step 4: Run** the tests; all pass. Run typecheck.
- [ ] **Step 5: Real-data check.** With a throwaway node script or jest-free query on `app/assets/bundles/warframe.db`, run the same SQL and confirm: Braton Prime has four parts, each with a non-null chance when `includeVaulted` is true. Report the numbers; do not commit the script.
- [ ] **Step 6: Commit** `add mastery queries`.

### Task 3: Screen and registration

**Files:**
- Create: `app/src/tools/MasteryScreen.tsx`
- Modify: `app/src/tools/registry.ts`, `app/src/navigation.ts`

**Interfaces:**
- Consumes: everything from Tasks 1 and 2; `addWanted` from `app/src/data/wantedStore.ts`; `useGame`, `useQuery`, `LoadingView`, `ToolButton`, theme tokens as `FarmScreen.tsx` and `WantedRelics.tsx` use them.
- Produces: `MasteryScreen({ gameId }: { gameId: string })`; `ToolId` gains `'mastery'`; registry entry `{ id: 'mastery', title: 'Mastery tracker', blurb: 'Tick what you have mastered and plan the best relics to open.', icon: 'ribbon-outline' }`.

- [ ] **Step 1: Implement `MasteryScreen`** in the existing styles:
  - Header: "N of 750 mastered" (use `total`), points earned of total, a progress bar, and one line: "Covers warframes, weapons and Archwing weapons only. Companions, Archwings, Necramechs and similar are not in the data."
  - Section "Best Primes to open": top 10 of `rankPrimes`, a "Show vaulted" switch, each row showing name, points, part count, expected relics (`Math.round(cost)`), and a button "Add to wanted" that calls `addWanted` and then shows "Added" (disabled, with a failure message if the save throws). Empty state when none rank.
  - Section "Items": search box, category chips, rows with a name, points and a `Switch` for mastered; a "Mark all in category as mastered" button that needs a second tap to confirm (same pattern as `SavedBuilds` delete). The list must be virtualized (`FlatList`).
  - Saves show failure text and never leave a switch in a state that disagrees with storage.
- [ ] **Step 2: Register** the tool (`registry.ts`, `ToolId` in `navigation.ts`).
- [ ] **Step 3: Run** `pnpm --filter app typecheck`, `pnpm -r lint` (or the repo's eslint command) and prettier with `--end-of-line auto`; fix anything reported.
- [ ] **Step 4: Commit** `add mastery tracker tool`.

### Task 4: Browser check and docs

**Files:**
- Modify: `README.md` (Tools section: one line for the Mastery tracker)

- [ ] **Step 1: Check in the web preview** (port 8200, one tab only; see the earlier notes about the database lock). Verify: the Tools tab lists five tools; Mastery opens; toggling Braton Prime changes the count and survives a reload; "Mark all in category" needs two taps; the best-Primes list ranks and "Add to wanted" makes the item appear in the Relic finder's wanted list; the vaulted switch changes the list.
- [ ] **Step 2: Update the README**, run the full tests (`pnpm -r test`) and typecheck; record the results.
- [ ] **Step 3: Commit** `document mastery tracker`.
