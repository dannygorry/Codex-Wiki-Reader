# Codex

A Warframe companion app: live world state (fissures, Baro Ki'Teer, Varzia's Prime Resurgence, open-world cycles, the sortie)
next to your own progress (mastery, and the best relics to open), with an offline database of
items and wiki articles behind them. The data layer and sync still support other games through
adapters, but the app shows Warframe only.

Phase 1 (this repo today): monorepo, the Warframe sync job, and an Android app that shows
**Hub → Category list → Article** from a local data bundle.

## Architecture

```mermaid
flowchart LR
  subgraph sources [Sources]
    WFCD["@wfcd/items<br/>(items, stats, internal IDs)"]
    Wiki["wiki.warframe.com<br/>api.php (parse, query)"]
  end
  subgraph sync ["/sync (Node job)"]
    Adapter["Game adapter<br/>(warframe)"]
    Pipeline["Pipeline<br/>match items → pages,<br/>fetch, clean HTML"]
    Writer["Bundle writer<br/>(SQLite + FTS5)"]
  end
  Bundle[("bundles/warframe/&lt;version&gt;.db")]
  subgraph app ["/app (Expo, Android)"]
    Asset["assets/bundles/warframe.db"]
    Screens["Hub → Category → Article"]
  end
  WFCD --> Adapter
  Wiki --> Pipeline
  Adapter --> Pipeline --> Writer --> Bundle --> Asset --> Screens
```

- **The app never reads the wiki live.** The sync job builds a SQLite bundle; the app ships it and
  reads it offline. Images are the one exception: they load from the wiki's URLs and are cached on
  the device after the first view (we never rehost them).
- **Items come from WFCD, articles from the wiki.** `@wfcd/items` gives each item's internal game
  ID (`uniqueName`), mastery requirement and rank cap (30, or 40), which mastery tracking will need
  in phase 2. The wiki gives the article text. The wiki's own Lua data modules were not used: they
  are Lua code split across sub-pages and would need a Lua runtime to read.
- **Articles are cleaned at sync time**, not in the app: navboxes, infoboxes, edit links, scripts,
  styles and the Localization section are removed, and the rest is reduced to a small set of
  allowed tags and split into sections. Excalibur's main page goes from about 2.8 MB of HTML to
  about 12 KB.
- **Tabs follow the wiki's sub-pages.** A Warframe gets Overview, Abilities, Patch History
  and Media. Its `/Maximization` sub-page is a calculator that needs the wiki's JavaScript, so it is
  not synced. Weapons keep Patch History and Media inline on their
  main page; the sync moves those sections into their own tabs.

### Repository layout

```
shared/   Types shared by sync and app: data model, bundle schema, wiki URL helpers
sync/     The sync job: wiki client, HTML cleanup, game adapters, bundle writer, tests
app/      Expo (React Native) app, Android only for now
bundles/  Full bundles built locally by the sync (git-ignored)
```

### Data model (`shared/src/types.ts`)

| Type       | What it is                                                                     |
| ---------- | ------------------------------------------------------------------------------ |
| `Game`     | Name, source wiki, license, whether images may load                            |
| `Category` | e.g. Primary; belongs to a group on "All sections" (Gear, Upgrades, …)         |
| `Item`     | Internal game ID, type, mastery rank, max rank, quick facts, raw stats         |
| `Article`  | One wiki page with its tabs; each tab has sanitized HTML sections and a source |

### Bundle format (`shared/src/bundle.ts`)

One SQLite file per game with tables `meta`, `games`, `categories`, `items`, `articles`,
`article_tabs`, `article_sections`, an FTS5 table `search`, and, for the tools, `relics`,
`relic_rewards` (the chance of each part at each refinement, with the Prime item it belongs to) and
`drop_sources` (where mods, resources and relics drop).

- `meta.schema_version`: bump `BUNDLE_SCHEMA_VERSION` whenever the tables change shape. The app
  refuses a bundle with a different schema version.
- `meta.content_version`: changes on every sync (a UTC timestamp).
- `meta.max_revision_id` and `article_tabs.revision_id`: the wiki revision of every page, so phase 2
  can fetch only pages changed since (`list=recentchanges`).

## Getting started

Requires Node 22.13+ and pnpm 10. No native modules are compiled on install: the sync and tests use the
SQLite built into Node (`node:sqlite`), so Visual Studio is not needed on Windows. If `pnpm` is not
installed, `npx pnpm@10.28.0 <command>` works in its place.

```bash
pnpm install
```

```bash
pnpm test
```

```bash
pnpm lint
```

```bash
pnpm typecheck
```

### Run the app (Android)

```bash
pnpm app
```

This starts Expo. Scan the QR code with **Expo Go** on an Android phone (same Wi-Fi as the
computer; add `--tunnel` if they can't see each other), or press `a` for a running emulator.

Without a full bundle the app uses the committed **sample bundle** (9 items: Excalibur, Excalibur
Prime, Mag, Braton, Braton Prime, Lato, Skana, Kuva Bramma, Imperator). To get every item, either
download the prebuilt full bundle:

```bash
pnpm fetch-bundle
```

or build it yourself with `pnpm sync warframe` (below). Restart the app after either.

To check the app builds without a device:

```bash
pnpm --filter @codex/app export:android
```

### What's in the app

| Screen        | What it does                                                                                |
| ------------- | ------------------------------------------------------------------------------------------- |
| Home tab      | Live world state and progress: best relic to open, fissures, cycles, sortie, Baro, Varzia (her Prime items marked mastered or not, and her relics), mastery |
| Fissures      | Every open fissure by Normal / Steel Path / Void Storm, era and mission type (or Fast missions: Capture, Extermination, Rescue, Sabotage); your relics' eras marked |
| Mastery tab   | The Mastery tracker (see Tools below)                                                       |
| Database tab  | Search, Continue reading, Popular pages, category tiles with artwork                        |
| All sections  | Every category, grouped (Gear, Upgrades, Items & crafting, World, …)                        |
| Category list | Items with rank badges; Mastered / To master filters arrive with mastery tracking           |
| Article       | Header image, quick facts, tabs, folding sections, text size, save, credit and source links |
| Search        | Full-text search (SQLite FTS5), from the Home and Database search boxes; not on web preview |
| Saved tab     | Saved pages and reading history                                                             |
| Tools tab     | Compare items, Relic finder, Farm guide, Mod builder, Mastery tracker (see below)           |
| Appearance    | Six colour slots like the in-game panel (palette button on Home); applies live everywhere   |

### Live world state

The app reads `https://api.warframestat.us/pc/?language=en` (one feed serves every platform since
crossplay) through `app/src/live/worldState.ts` only; screens use its parsed types. The last copy
is kept in the key-value store (`live:worldstate:warframe`), so Home still shows data offline, with
its age. It refreshes on start, on return to the app, on pull-to-refresh and when a shown timer
ends, at most once a minute unless pulled. Cetus, Orb Vallis and Cambion Drift are rolled forward
on the device when the feed lags behind their end time.

### Tools

Every tool reads the bundle, so it works offline. The Tools tab lists them from
`app/src/tools/registry.ts`; a new tool adds itself there.

| Tool            | What it does                                                                                                                                                                             | Not covered                                                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Compare items   | Two items side by side, the better stat marked; also opened from the compare button on an item page                                                                                      | Stats an item does not have show a dash                                                                                               |
| Relic finder    | Which relics drop a Prime part, at Intact to Radiant, with a Vaulted badge (Varzia when she sells it) and where each relic drops; a wanted list ranks relics to run                                                 | Drop rates come from the WFCD data, not the live game                                                                                 |
| Farm guide      | Where a mod or resource drops, best chance first, or "No drop data" with a link to its wiki page                                                                                         | Mods and resources only; no enemy or mission pages                                                                                    |
| Mod builder     | Slots with polarity, ranks, capacity (Reactor switch), base against modded stats, saved builds                                                                                           | Conditional effects, element combining, Rivens, Arcanes, Shards, Stances                                                              |
| Mastery tracker | Tick what you have mastered by category (press and hold an item to open its page, Back to top on long lists), see points earned, and get the relics to open ranked by expected mastery per opening (Intact chances, counting the vaulted relics Varzia sells now), with where each relic drops | Gear, companions, sentinels, Archwings, Necramechs, K-Drives, Amps, Zaws and Kitguns; ranks 31–40 count; WFCD lacks a few companions and Kitgun chambers; no Star Chart or Intrinsics; no import from the game; assumes no relics held |

The app colours, the wanted list, mastered items and saved builds live in the key-value store (`expo-sqlite/kv-store`), not in
`user.db`. The mod builder assumes a rank 30 item (capacity 30, or 60 with a Reactor); its polarity
and aura rules come from the wiki's Polarity, Aura and Orokin Reactor pages.

Bundle schema 2 added the relic and drop tables; schema 3 added `relics.unique_name`, the game ID the live feed uses for Varzia's relics. An app of this version refuses an older bundle:
rebuild it with `pnpm sync warframe`, or download the current `latest.db.gz`.

Saved pages, history, pinned games and the text size live in a separate on-phone database
(`user.db`, see `app/src/data/userRepo.ts`), so they survive bundle updates.

### Run the sync

```bash
pnpm sync warframe
```

- Fetches about 1,100 wiki pages at most 1 request per second (around 20 minutes the first time).
  Responses are cached in `sync/.cache/`, so re-runs are fast; delete that folder to refetch.
- Writes `bundles/warframe/<version>.db`, `<version>.report.json` (items without an article) and a
  compressed `latest.db.gz` for publishing (what `pnpm fetch-bundle` downloads), then copies the bundle to `app/assets/bundles/warframe.db`, which the app picks up on its next
  build.
- Fails if more than 5% of items have no wiki article. Fix those with `titleOverrides` in the
  adapter.

Options:

| Option              | Effect                                                 |
| ------------------- | ------------------------------------------------------ |
| `--only "Mag,Lato"` | Sync only these items (handy while working on cleanup) |
| `--offline`         | Use only cached responses; a cache miss is an error    |
| `--no-app`          | Don't copy the bundle into the app                     |

The sync identifies itself as `CodexWikiReader/0.1 (+<contact>)`. Set `CODEX_SYNC_CONTACT` to a URL
or email address the wiki admins can reach you at.

### Test fixtures

Sync tests run **offline** against recorded wiki responses in `sync/test/fixtures/wiki/`. A fixture
is simply a cached API response, in the same format as `sync/.cache/`.

```bash
pnpm --filter @codex/sync record-fixtures warframe
```

```bash
pnpm sample-bundle
```

The first command re-records the responses for the sample items (needs network access, about 20
requests). The second rebuilds `app/assets/bundles/warframe.sample.db` from those fixtures. Review
the diff before committing either.

## Adding a new game

1. **Write an adapter** in `sync/src/adapters/<game>/` implementing `GameAdapter`
   (`sync/src/adapters/types.ts`):
   - `game`: name, wiki base URL, **license** (read it from the wiki's
     `api.php?action=query&meta=siteinfo&siprop=rightsinfo`) and `imagesEnabled`.
   - `categories`: the game's categories, each in one of the shared groups.
   - `loadItems()`: return the game's items in the shared `Item` shape, each with a guess at its
     wiki page title. Use the game's internal IDs as item IDs.
   - `tabs`: which sub-pages or inline sections become article tabs.
   - `clean`: CSS selectors for that wiki's navboxes, infoboxes and notices, sections to drop, and
     where the header image is.
   - `titleOverrides` for items whose names don't match their wiki page.
2. **Register it** in `sync/src/adapters/index.ts` and add sample item names to `SAMPLE_ITEMS` in
   `sync/src/config.ts`.
3. **Record fixtures and write tests**: `pnpm --filter @codex/sync record-fixtures <game>`, then
   copy `sync/test/pipeline.test.ts` as a starting point.
4. **Build bundles**: `pnpm sample-bundle <game>` (committed) and `pnpm sync <game>` (local).
5. **Ship it in the app**: add one line to `BUNDLE_ASSETS` in `app/src/data/bundles.ts`.

Nothing else in the pipeline, the bundle format or the app screens is game-specific.

## Licensing and credit

- **Wiki text**: the WARFRAME Wiki declares **CC BY-NC-SA 3.0** (NonCommercial). Each game's license
  is set in its adapter and stored in the bundle. Every article shows a credit line, a link to the
  exact source page and a link to the license. **Check the license before any monetization**:
  NonCommercial content can't be used in a paid or ad-supported product without permission.
- **Artwork**: game images belong to Digital Extremes. The bundle stores image URLs only; images are
  never copied or rehosted. A game's `imagesEnabled` switch turns image loading off.
- **Item data**: `@wfcd/items` (MIT), pinned to an exact version in `sync/package.json`.

## Status and next phases

Done:

- **Phase 1**: monorepo with strict TypeScript, ESLint, Prettier, Vitest (shared, sync) and Jest
  (app); the Warframe sync (750 masterable Warframes and weapons matched to wiki articles); Hub,
  Category list and Article screens.
- **Phase 2**: Home, bottom tabs (Browse / Search / Saved / Games), All sections, full-text Search,
  Saved and reading history, pinned games, remembered text size, Popular pages, category artwork,
  and `pnpm fetch-bundle` for the full data.

Next:

- **Phase 3, mastery tracking**: a Supabase Edge Function for the profile lookup (cached), the
  Connect profile screen, mastered/rank marks and filters, mastery progress on tiles, and ticking
  items off by hand when the unofficial endpoint fails.
- **Phase 4, live data**: run the sync on a schedule (e.g. GitHub Actions) and upload bundles to
  Supabase Storage; the app downloads a bundle once, then fetches only changed pages using the
  stored revision IDs. More categories: arcanes, resources,
  missions, lore. (Edge Functions run Deno with short time limits: right for the profile lookup,
  not for the crawl.)
- **Phase 5**: iOS, and a second game to prove the adapter design.
