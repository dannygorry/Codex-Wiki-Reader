# Codex

An easy-to-read, offline-first mobile reader for game wikis. Warframe is the first game; the code is
built so that adding another game means writing one adapter.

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
- **Tabs follow the wiki's sub-pages.** A Warframe gets Overview, Abilities, Builds
  (`/Maximization`), Patch History and Media. Weapons keep Patch History and Media inline on their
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
`article_tabs`, `article_sections` and an FTS5 table `search`.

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
pnpm --filter @codex/app android
```

This starts Expo and opens the app on a connected Android device or emulator (Expo Go works). With
no full bundle built yet, the app uses the committed **sample bundle** (9 items: Excalibur,
Excalibur Prime, Mag, Braton, Braton Prime, Lato, Skana, Kuva Bramma, Imperator).

To check the app builds without a device:

```bash
pnpm --filter @codex/app export:android
```

### Run the sync

```bash
pnpm sync warframe
```

- Fetches about 1,100 wiki pages at most 1 request per second (around 20 minutes the first time).
  Responses are cached in `sync/.cache/`, so re-runs are fast; delete that folder to refetch.
- Writes `bundles/warframe/<version>.db` and `<version>.report.json` (items without an article),
  then copies the bundle to `app/assets/bundles/warframe.db`, which the app picks up on its next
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

Done in phase 1:

- Monorepo with strict TypeScript, ESLint, Prettier, Vitest (shared, sync) and Jest (app).
- Warframe sync: 750 masterable Warframes and weapons, matched to wiki articles.
- App: Hub, Category list (filter chips shown; Mastered/To master wait for phase 2) and Article
  (header image, quick facts, tabs, folding sections, text size control, credit and source link).

Not in phase 1 yet: downloading bundles and fetching only changes, Supabase (bundle hosting and the
profile lookup), mastery tracking, Home, All sections, Search (the FTS5 index is already in the
bundle), Saved, Connect profile, iOS, Necramechs, Zaw/Kitgun parts and Amps.

Phase 2 plan for the backend: run the sync on a schedule (e.g. GitHub Actions) and upload bundles to
Supabase Storage; use a Supabase Edge Function for the profile lookup only. Edge Functions run Deno
with short time limits, which suits a profile lookup but not a long crawl that writes SQLite.
