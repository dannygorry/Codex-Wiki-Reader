# Mastery tracker — design

Date: 2026-12-20. Status: approach and scope approved by the user in chat; this records it.

## Intent

The player wants to track which items they have mastered, see what is left to unlock and master,
and plan which Prime relics to open to gain mastery as fast as possible.

## Why not account linking

A test on 2026-12-20 found no usable import. The public profile lookup by name returned an empty body
for the user's PlayStation account (`api-ps4.warframe.com` gives 200 with no body for any name, real or
made up). The documented form needs a 24-character account ID. So version 1 is a manual tracker.
Importing by account ID is a possible later addition and is out of scope here.

## Goals

- Tick items as mastered; the ticks stay on the device.
- Show progress: items mastered, and mastery points earned of the total available.
- List what is left, by category, with each item's mastery points.
- Recommend the relics to open: rank relics by the mastery they are expected to bring per opening, from what is not mastered yet. The player does not pick items first.

## Non-goals

- No import from the game (see above). No account, sign-in or server.
- No tracking of owned relics or owned parts: the plan assumes none are held.
- Not covered because the bundle has no data for them: sentinels, kubrows, kavats, Archwings, Necramechs, K-drives, Amps, Kitguns, Zaws, Moas and Hounds. Mastery totals cover only the 750 items the bundle marks masterable (warframes, primary, secondary, melee, arch-gun, arch-melee, companion weapons).
- No refinement choice: relic chances are Intact, which costs no Void Traces.

## Anti-goals

Showing a mastery total or a ranking that looks complete when part of the game is missing. The screen says what it covers.

## Approaches considered

1. **Manual tracker with a relic plan (chosen).** Works today, needs no new data, no schema change.
2. Import by account ID. Not confirmed to work; deferred.
3. Mastery list only, no plan. Cheaper but skips the part the user most wants.

## Design

- New tool "Mastery" in the Tools tab (`ToolId` `'mastery'`).
- Storage: key-value store, key `tools:mastered:<gameId>`, a list of item ids. No database schema change.
- Mastery points per item: `perRank × max_rank`, where `perRank` is 200 for warframes and 100 for every other masterable category. These two rates are my call from the wiki's mastery rules; the plan's first task checks them against the wiki page text in the bundle.
- Relic plan, for each unmastered Prime item that has relic parts:
  - parts: the distinct part names the item's relic rewards list (`parent_item_id`);
  - for each part, the best Intact chance among the relics that are not vaulted (a "show vaulted" switch includes vaulted ones);
  - cost: the sum over parts of `100 / bestChance`, the expected relics opened;
  - efficiency: points divided by cost; best first. An item with a part that only vaulted relics drop is left out unless the switch is on.
  - The cost assumes each part is farmed from its own best relic; it ignores sharing a relic across parts, so it is conservative.
- Relic ranking (revised 2026-12-20 after the first phone test): the items above that can be completed with the allowed relics are the planned items. Each part of a planned item is worth `points / partCount`. A relic's score is the sum, over its Intact rewards that are parts of planned items, of `chance / 100 × partWorth`: the expected mastery points one opening brings. Best first; the top 15 show, each with the items it helps; tapping a relic shows all its rewards.
- The screen: a progress header, then two tabs. "My items" (default): category chips, a search box, a mastered switch per item, and a two-tap "Mark all in category as mastered". "Relics to open": the "Include vaulted relics" switch and the relic ranking.
- The first version had a "Best Primes to open" list with an "Add to wanted" button. The user found it unclear and wanted relics recommended directly, so it was replaced by the relic ranking.

## Left to the builder

Layout and copy within the app's existing styles; the way the list is windowed so 750 rows stay smooth.
