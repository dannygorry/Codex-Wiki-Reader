# Warframe companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open straight into Warframe with a Home that shows fissures, Baro, cycles, the sortie, the best relic to open and mastery progress.

**Architecture:** One module (`app/src/live/worldState.ts`) fetches and parses the warframestat.us feed and keeps the last copy in the key-value store; a hook drives refresh and countdowns. Home and a Fissures screen read only the parsed types. The tab layout changes; the multi-game data layer stays.

**Tech Stack:** Expo SDK 58, expo-router, React Native, expo-sqlite kv-store, Jest.

**Spec:** `docs/superpowers/specs/2026-12-20-warframe-companion-design.md`

## Global Constraints

- Feed URL: `https://api.warframestat.us/pc/?language=en`; timeout 15 s; at most one automatic request per 60 s.
- Saved copy key: `live:worldstate:warframe`, value `{ fetchedAt: number, data: WorldState }`.
- Era order: Lith, Meso, Neo, Axi, Requiem, Omnia. Omnia fissures match every era.
- Offline copy line: "Offline. Showing data from <time>". No copy: "Connect to the internet to see fissures, Baro, cycles and the sortie."
- Tabs: Home, Mastery, Database, Tools, Saved. Android package unchanged. No schema change.

## Review Focus

- A feed with a section missing or a field of the wrong type: that section is empty, the rest shows (Task 1 test).
- Items whose `expiry` has passed while the app sat open: hidden from lists (Task 1 test on `activeFissures`).
- Baro away vs. present: away has empty inventory and future `activation` (Task 1 tests).
- Offline at first launch: message plus Try again, no spinner forever (Task 2, checked in the browser with the network blocked).
- Mastery ticks changed in the Mastery tab: Home's best relic updates on return (Task 3, browser check).

---

### Task 1: World state parsing and helpers

**Files:** Create `app/src/live/worldState.ts`, `app/src/live/worldState.test.ts`, `app/src/live/fixture.json` (trimmed real feed: 6 fissures, sortie, voidTrader, the five cycles).

**Produces:**

- Types `Fissure { id, node, missionType, enemy, era, steelPath, voidStorm, expiry: number }`, `Cycle { id: 'cetus'|'vallis'|'cambion'|'zariman'|'duviri', name, state, expiry }`, `Sortie { boss, faction, expiry, missions: { missionType, node, modifier, modifierDescription }[] }`, `VoidTrader { location, activation, expiry, inventory: { item, ducats, credits }[] }`, `WorldState { fissures, cycles, sortie: Sortie|null, voidTrader: VoidTrader|null }`.
- `parseWorldState(raw: unknown): WorldState` — tolerant: bad or missing sections become empty/null.
- `fetchWorldState(fetchImpl = fetch): Promise<WorldState>` — 15 s abort timeout, throws on non-2xx.
- `loadSavedWorldState(): Promise<SavedWorldState|null>`, `saveWorldState(s: SavedWorldState)`.
- `ERAS`, `activeFissures(list, now, filter?: { kind?: 'normal'|'steel'|'storm', era?: string })` sorted by era order then expiry; `fissuresForEra(list, era, now)` counts Omnia.
- `formatCountdown(ms): string` — `"5d 1h"`, `"1h 22m"`, `"23m"`, `"45s"`, `"0s"` for ≤0.

Tests: parse fixture (counts, field mapping, Steel Path flag), parse `{}` and `{ fissures: 'x' }` without throwing, Baro inventory mapping with a hand-written present Baro, `activeFissures` drops expired and filters by kind and era, Omnia counted for every era, `formatCountdown` values above, `fetchWorldState` rejects on 500 with a fake fetch.

### Task 2: `useWorldState` and `useNow`

**Files:** Create `app/src/live/useWorldState.ts`, `app/src/live/useNow.ts`.

**Produces:** `useNow(intervalMs = 1000): number`; `useWorldState(): { state: WorldState|null, fetchedAt: number|null, status: 'loading'|'ready'|'offline'|'error', refreshing: boolean, refresh: (force?: boolean) => void }`. Loads the saved copy first, then fetches; refreshes on AppState `active`, on `refresh(true)`, and when the earliest shown expiry passes, throttled to 60 s unless forced. `status` is `offline` when a fetch failed and a saved copy exists, `error` when none exists.

### Task 3: Shared relic picks

**Files:** Create `app/src/tools/useRelicPicks.ts`; modify `RelicPlans.tsx` to use it.

**Produces:** `useRelicPicks(db, items, mastered, includeVaulted): QueryState<RelicPick[]>` (the query + `rankRelics(rankPrimes(...))` now inside `RelicPlans`); `useMasteryState(gameId): { items, mastered, ready }` reloading `listMastered` on screen focus (`useFocusEffect`).

### Task 4: Home and Fissures screens

**Files:** Create `app/src/live/LiveSections.tsx` (CyclesCard, FissureList, SortieCard, BaroCard, BestRelicCard), `app/src/app/game/[gameId]/fissures.tsx`; replace `app/src/app/game/[gameId]/(tabs)/index.tsx` with Home.

Home order and copy follow the spec's sketch. Fissure list on Home: 6 rows, chips Normal / Steel Path / Void Storm. Fissures screen: same chips plus era chips, param `era` preselects. "Your relics" marker on eras of the top 5 picks. Era colours reuse `ERA_COLORS` (move it to `app/src/tools/eras.ts`). Pull-to-refresh on Home.

### Task 5: Navigation

**Files:** Move the old hub to `(tabs)/database.tsx`; create `(tabs)/mastery.tsx` (SafeAreaView + title + `MasteryScreen`); edit `(tabs)/_layout.tsx` (tabs Home `home-outline`, Mastery `ribbon-outline`, Database `library-outline`, Tools, Saved; `search` with `href: null`); delete `(tabs)/games.tsx`; `app/src/app/index.tsx` becomes `<Redirect href="/game/warframe" />`.

### Task 6: Verify and document

Typecheck, lint, all tests; web preview: Home with live data, offline copy (block the request), fissure filters, Mastery tab, Database search; README and spec status updated.
