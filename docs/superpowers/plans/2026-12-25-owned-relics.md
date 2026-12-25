# Relics You Own Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the player enter relic counts and show owned relics that help mastery first.

**Architecture:** Counts are a JSON map in the device key-value store (`toolStore`). The relic
queries treat owned relics as obtainable, like Varzia's. A pure function splits the ranked picks
into an owned group and a farm group. `RelicPlans` and Home render the two groups.

**Tech Stack:** Expo SDK 58, React Native, expo-sqlite (kv-store), Jest.

**Spec:** `docs/superpowers/specs/2026-12-25-owned-relics-design.md`

## Global Constraints

- Storage key `tools:owned:<gameId>`; value: a JSON object of relic id to count.
- Counts are whole numbers from 0 to 999; 0 removes the entry.
- Scores do not change with ownership.
- No bundle or user database schema change.
- Group titles: "Open from your relics" and "Farm next". Save error copy: "Couldn't save. Try again."
- "My relics" is a folding section, collapsed by default.
- Commit only when the user asks. Run checks from `app/`.

## Review Focus

- A stored value that is not an object (corrupt or an array) loads as `{}`. Test in Task 1.
- Negative, fractional or over-999 counts are clamped. Test in Task 1.
- An owned vaulted relic counts with "Include vaulted relics" off. Test in Task 2.
- An owned relic that drops no needed part goes in neither group, but it stays in My relics. Test in Task 3.
- Lowering a count to 0 moves the relic out of the owned group. Test in Task 3.

---

### Task 1: Owned relic store

**Files:**
- Create: `app/src/data/ownedStore.ts`
- Test: `app/src/data/ownedStore.test.ts`

**Interfaces:**
- Produces: `type OwnedRelics = Readonly<Record<string, number>>`,
  `listOwned(gameId: string): Promise<OwnedRelics>`,
  `setOwned(gameId: string, relicId: string, count: number): Promise<OwnedRelics>`.

- [ ] **Step 1: Write tests.** Follow the mock pattern in `masteryStore.test.ts`.
  - `listOwned` on an empty store gives `{}`.
  - `setOwned('warframe','Meso K9',3)` gives `{ 'Meso K9': 3 }`, and so does a following `listOwned`.
  - Setting 0 removes the key.
  - Setting -2 removes the key. 2.7 stores 2. 5000 stores 999.
  - A stored `[1,2]` or `"x"` loads as `{}`.
  - Entries with non-number or non-positive values are dropped on load.
- [ ] **Step 2:** Run `npx jest src/data/ownedStore` and expect a FAIL (module missing).
- [ ] **Step 3: Implement.**
  - Use `loadJson<unknown>(key, {})` and validate the result into a plain object.
  - Clamp counts with `Math.min(999, Math.max(0, Math.floor(count)))`.
- [ ] **Step 4:** Run the tests and expect a PASS.

### Task 2: Owned relics count as obtainable

**Files:**
- Modify: `app/src/data/toolsRepo.ts` (`RelicAccess`, `accessSql`); add `searchRelics`.
- Modify: `app/src/tools/useRelicPicks.ts` and `app/src/live/useYourRelics.ts`, which are the callers.
- Test: `app/src/data/toolsRepo.test.ts` (the `mastery queries` describe block).

**Interfaces:**
- Produces:
  - `RelicAccess` gains `owned: readonly string[]` (relic ids).
  - `available` becomes `(r.vaulted = 0 OR <includeVaulted> OR <varzia> OR r.id IN (<owned>))`.
    Use `'0'` when `owned` is empty, and append the owned ids to `params`.
  - `searchRelics(db: Db, text: string, limit = 20): Promise<{ id: string; name: string; vaulted: boolean }[]>`
    returns name prefix matches first, then names that contain the text. It uses `escapeLike`.
    Empty or wildcard-only text returns `[]`.
  - `useRelicPicks(db, items, mastered, includeVaulted, varzia, owned: readonly string[])`.
    `owned` goes into the query key.

- [ ] **Step 1: Write tests.**
  - With `includeVaulted: false, varzia: [], owned: ['Axi A1']`, `getPrimeRelicParts` includes `Axi A1` (a vaulted relic).
  - With `owned: []`, it does not.
  - `getPrimePartChances` gives the Axi part a non-null chance with `owned: ['Axi A1']`.
  - `searchRelics(db,'axi')` gives `[{id:'Axi A1',name:'Axi A1',vaulted:true}]`.
  - `searchRelics(db,'%')` gives `[]`.
  - Add `owned: []` to every existing `RelicAccess` in the tests.
- [ ] **Step 2:** Run `npx jest src/data/toolsRepo` and expect a FAIL.
- [ ] **Step 3: Implement.**
  - Write the SQL in `toolsRepo.ts`.
  - Thread `owned` through `useRelicPicks`.
  - In `useYourRelics`, use `useOwnedRelics` (Task 4) and pass the keys of its `owned` map.
  - Until then, `npx tsc --noEmit` must still pass, so pass `[]` here.
- [ ] **Step 4:** Run jest and `npx tsc --noEmit` and expect a PASS.

### Task 3: Split picks into owned and farm groups

**Files:**
- Modify: `app/src/tools/mastery.ts`
- Test: `app/src/tools/mastery.test.ts`

**Interfaces:**
- Consumes: `RelicPick`, `OwnedRelics`.
- Produces: `splitByOwned(picks: RelicPick[], owned: OwnedRelics): { fromOwned: RelicPick[]; farmNext: RelicPick[] }`.
  - Both groups keep the input order.
  - A pick is in `fromOwned` when `owned[pick.relicId] > 0`.

- [ ] **Step 1: Write tests.**
  - Three picks A > B > C with B owned give `fromOwned [B]` and `farmNext [A, C]`.
  - No owned picks give `fromOwned []` and `farmNext` with all picks.
  - An owned id with no pick is ignored.
  - A count of 0 counts as not owned.
- [ ] **Step 2:** Run `npx jest src/tools/mastery` and expect a FAIL.
- [ ] **Step 3:** Implement with a single pass over `picks`.
- [ ] **Step 4:** Run the tests and expect a PASS.

### Task 4: Owned relics hook and stepper

**Files:**
- Create: `app/src/tools/useOwnedRelics.ts`
- Create: `app/src/tools/OwnedStepper.tsx`

**Interfaces:**
- Consumes: `listOwned` and `setOwned` (Task 1).
- Produces:
  - `useOwnedRelics(gameId: string): { owned: OwnedRelics | null; set(relicId: string, count: number): void; failed: boolean }`.
    - It reloads on screen focus with `useFocusEffect`, as `useMasteryState` does.
    - `set` updates the screen at once, then saves. If the save fails, it restores the previous map and sets `failed`.
    - A successful save clears `failed`.
  - `OwnedStepper({ name, count, onChange }: { name: string; count: number; onChange(next: number): void })`:
    - − is disabled at 0, + is disabled at 999.
    - Accessibility labels: `Fewer ${name}` and `More ${name}`.
    - The count text reads `${count} owned`.
    - Each target is at least 44×44.
    - Use theme tokens (`makeStyles`).

- [ ] **Step 1:** Implement both. No unit tests: the logic is in Tasks 1 and 3. Task 6 covers this in the browser.
- [ ] **Step 2:** In `useYourRelics`, replace Task 2's `[]` with `Object.keys(owned ?? {})`.
- [ ] **Step 3:** Run `npx tsc --noEmit` and `npx eslint src`. Both must be clean.

### Task 5: Screens

**Files:**
- Modify: `app/src/tools/RelicPlans.tsx`, `app/src/tools/MasteryScreen.tsx` (pass `gameId`).
- Create: `app/src/tools/MyRelics.tsx`.
- Modify: `app/src/live/useYourRelics.ts` and `app/src/app/game/[gameId]/(tabs)/index.tsx`.

**Interfaces:**
- Consumes: Tasks 2–4.
- `useYourRelics` returns `picks` ordered `[...fromOwned, ...farmNext]`, plus `owned: OwnedRelics`.
  Eras come from the first five of that order.

- [ ] **Step 1: Update `RelicPlans`.**
  - Under a "Open from your relics" `SectionHeader`, show every `fromOwned` pick.
  - Under "Farm next", show the first 15 `farmNext` picks.
  - When `fromOwned` is empty, show only "Farm next", with the note: "Add relics you own to see them here first."
  - Each `PickCard` shows an `OwnedStepper` below its pressable body, outside the `Pressable`.
  - On `failed`, show the save error.
  - Update the intro note to say that relics you own count even when vaulted.
- [ ] **Step 2: Build `MyRelics({ db, gameId, owned, set })`.**
  - A `FoldingSection` titled `My relics (${n})`, collapsed by default.
  - It lists the owned relics by name, each with `EraEmblem`, the name and an `OwnedStepper`.
  - It has a `SearchInput` ("Add a relic") that lists `searchRelics` results, each with a + button that sets the count to 1.
  - When nothing is owned, the empty state reads: "No relics added yet. Search to add one."
  - Render it at the end of `RelicPlans`.
- [ ] **Step 3: Update Home.**
  - When the best pick is owned, add the line `You have ${n}` to the meta.
  - When no pick is owned, keep today's behaviour.
- [ ] **Step 4:** Run prettier, `npx tsc --noEmit`, `npx eslint src` and `npx jest`. All must be clean or pass.

### Task 6: Web preview check

- [ ] **Step 1:** At 390×844 on `http://localhost:8200/game/warframe/mastery`, open Relics to open.
  - Raise a Farm next relic to 1. It moves to "Open from your relics".
  - Lower it to 0. It moves back.
- [ ] **Step 2:** In My relics, search "Axi", add a vaulted relic and set its count.
  - With vaulted off, it shows in the owned group if it helps mastery.
- [ ] **Step 3:** Reload. The counts persist.
  - Home shows the owned best relic with "You have N".
- [ ] **Step 4:** Undo the test counts.
  - Reset the viewport to desktop.
