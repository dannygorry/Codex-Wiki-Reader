# Warframe companion — design

Date: 2026-12-20. Status: approved by the user and built.

## Intent

Turn the app from a multi-game wiki reader into a dedicated Warframe companion. When the player
opens it during a session they want two things together: the live game state they check while
playing (fissures, Baro Ki'Teer, open-world cycles, the sortie) and their own progress (mastery,
and which relics to open next). The wiki database stays, as reference behind those.

## Goals

- The app opens straight into Warframe. No game picker.
- A new Home shows the live world state the user named: fissures, Baro, cycles and the sortie,
  plus a mastery progress card and the best relic to open.
- Live data ties into progress: fissures of the same era as the user's best relics are pointed out
  ("Meso Y2 is your best relic; 3 Meso fissures are open").
- Mastery becomes a main tab instead of sitting inside Tools.
- Live data still shows without a connection, from the last copy, with its age.

## Non-goals

- No push notifications (that needs a server; see Approaches, option 2).
- No other live sections on Home (invasions, Nightwave, arbitration, archon hunt, Steel Path, events).
  The parser leaves room to add them.
- No removal of the multi-game code in `sync/`, `shared/` or the data layer; the app just stops
  showing the choice. No change to the bundle or the database schema.
- No new app icon or package name. The Android package stays `app.codexreader`, so the installed
  copy updates in place.

## Anti-goals

- Live data that looks current when it is not. Every live section shows its age when it comes from
  the saved copy, and anything past its end time is hidden, never shown as running.
- A Home that breaks or goes blank offline.

## Constraints

- World state source: `https://api.warframestat.us/pc/?language=en` (checked 2026-12-20: 200,
  about 173 KB, CORS `*`). PC, PlayStation, Xbox and Switch share one world state since crossplay, so
  the `pc` feed serves the user's PlayStation account.
- Fields used (as returned on 2026-12-20):
  - `fissures[]`: `id, node, missionType, enemy, tier` (Lith, Meso, Neo, Axi, Requiem, Omnia),
    `isStorm` (Void Storm, Railjack), `isHard` (Steel Path), `expiry`.
  - `voidTrader`: `character, location, activation, expiry, inventory[]` (`item`, `ducats`,
    `credits`); empty `inventory` while Baro is away. The item fields are from the API's docs, not
    seen live (Baro was away on 2026-12-20); the parser treats them as optional.
  - `sortie`: `boss, faction, expiry, variants[]` (`missionType, modifier, modifierDescription, node`).
  - `cetusCycle, vallisCycle, cambionCycle, zarimanCycle, duviriCycle`: `state, expiry`.
- Works on Android and in the web preview (expo-router, expo-sqlite kv-store already in use).

## Approaches

1. **The app calls warframestat.us directly and saves the last answer on the device (chosen by the
   user).** No server; the feed is already readable JSON; offline shows the saved copy. Risk: a
   community API that could change or go down; contained by reading it through one module.
2. A small server of our own that fetches and caches the feed. Would allow push notifications and
   fixes without a new APK; costs hosting, secrets and upkeep, and still depends on warframestat.us.
3. Reading Digital Extremes' raw `worldState.php`. No third party, but internal IDs everywhere and
   mapping tables to maintain after each game update.

## Design

### Navigation

- `/` redirects to the Warframe game (`/game/warframe`). The game picker screen and the Games tab
  are removed; the all-wikis search route is no longer linked.
- Bottom tabs: **Home**, **Mastery**, **Database**, **Tools**, **Saved**.
  - Home: the new companion home (below).
  - Mastery: today's Mastery tracker screen (My items / Relics to open), unchanged.
  - Database: today's Browse screen (categories, search box, popular, continue reading).
  - Tools: today's Tools list (Compare, Relic finder, Farm guide, Mod builder; Mastery stays listed).
  - Saved: unchanged.
- The Search tab leaves the tab bar; search is reached from the Database search box as today.
- App name: "Codex" stays, with "Warframe companion" as the Home subtitle. Using "Warframe" in the
  store name is left out because the app is side-loaded; revisit before any store release.

### Home (top to bottom)

```
Codex                              updated 2:10 pm  ⟳
Warframe companion
┌ Cycles ─────────────────────────────────────────┐
│ Cetus Day 1h 22m · Vallis Cold 18m · Cambion Fass │
│ Zariman Corpus 2h 12m · Duviri Sorrow 1h 11m     │
└──────────────────────────────────────────────────┘
┌ Your best relic ─────────────────────────────────┐
│ (Meso Y2)  1,148 pts per opening                 │
│ 3 Meso fissures open now                  ›      │
└──────────────────────────────────────────────────┘
Fissures                                  See all ›
 [Normal] [Steel Path] [Void Storm]
 Meso  Capture   Ceres       Grineer   23m
 ...
Sortie   Ambulas, Corpus                  4h 10m
 1 Spy, Palus (Pluto), Energy Reduction
 2 Rescue, E Gate (Venus), Enhanced Enemy Shields
 3 Defense, Carme (Jupiter), Eximus Stronghold
Baro Ki'Teer  Arrives at Kronia Relay in 5d 1h
 (when here: his items with ducat and credit prices)
Mastery   2 / 750 mastered  0.4%  ▬▬▬            ›
```

- Cycles: one row per open world, state and a live countdown to `expiry`. When a cycle's end
  passes, Cetus (day 100 min, night 50 min), Orb Vallis (warm 6 min 40 s, cold 20 min) and Cambion
  Drift (follows Cetus) are rolled forward on the device, because the feed was seen lagging
  (Orb Vallis past its end on 2026-12-20). Zariman and Duviri show "changing" until new data.
- Your best relic: the top pick from the Mastery relic ranking (same `rankRelics` result) and how
  many open fissures match its era (Omnia fissures count for every era). Tapping opens the full
  fissure list filtered to that era. Hidden when the ranking is empty.
- Fissures: a short list (6) on Home with Normal / Steel Path / Void Storm chips; "See all" opens a
  full screen with the same chips plus era chips (Lith, Meso, Neo, Axi, Requiem, Omnia); an era
  chip also lists Omnia fissures, where that era's relics can be opened too. Sorted by era order,
  then time left. A fissure whose enemy only repeats an unnamed node code shows no enemy. Fissures of the eras of the user's top 5 relics get a small "Your
  relics" marker.
- Sortie: boss, faction, time left, and the three missions with their modifier; the modifier
  description shows on tap.
- Baro: away, "Arrives at <location> in <countdown>"; here, "At <location>, leaves in <countdown>"
  and his inventory with ducat and credit prices.
- Mastery card: the progress line from the Mastery tab; tapping opens it.

### Live data

- One module, `app/src/live/worldState.ts`: fetches the feed with a 15 second timeout, parses only
  the fields above into its own types, and tolerates missing or extra fields (a missing section
  becomes empty, not a crash). Screens never read the raw JSON.
- Saved copy: the parsed result and its fetch time in the key-value store, key
  `live:worldstate:warframe`.
- Refresh: on app start, when the app returns to the foreground, on pull-to-refresh, and when a
  shown item's end time passes; at most one request per 60 seconds unless the user pulls.
- Countdowns tick every second from `expiry`; items past `expiry` are dropped from lists.
- States: loading with no saved copy shows a spinner in each live section; offline or failed with a
  saved copy shows the saved data and "Offline. Showing data from 2:10 pm"; failed with no saved
  copy shows "Connect to the internet to see fissures, Baro, cycles and the sortie." with Try again.
- Times show in the phone's time zone.

## Left to the builder

Exact styling within the app's theme (the Mastery restyle sets the look: picture tiles, era colours
from `ERA_COLORS`); the count of fissures on Home if 6 looks crowded; where the refresh control sits;
how the redirect is done in expo-router; test fixtures (save a trimmed copy of a real feed).
