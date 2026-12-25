# Relics you own: short design

## Intent

The player tells the app how many of each relic they own. The relic picks then show the owned
relics worth opening first, so the player cracks what is already in their inventory before
farming more. This is Phase 3, item 5 of the relic and fissure plan.

## Goals

- Enter and change a count per relic, from the relic pick cards and from a "My relics" list.
- Relics to open shows two groups: "Open from your relics" (owned relics that help mastery,
  ranked by points per opening), then "Farm next" (the rest, as today).
- An owned relic always counts, vaulted or not, as relics Varzia sells do now.
- Home "Best relic to open" shows the best owned relic with "You have N". With no owned relic
  that helps, it shows the best one to farm, as today.

## Non-goals

- No Intact/Radiant split: one count per relic. Refinement advice is a separate Phase 3 item.
- No automatic decrease: the app cannot see the inventory, so the player lowers counts.
- No import from the game account.

## Anti-goals

- The points per opening must stay honest: owning a relic does not change its score.
- No change to the bundle or user database schema.

## Approaches

- **A. Two groups (chosen by the user).** Owned relics in their own group first, each group
  ranked by the unchanged score. Clear why a relic is where it is.
- **B. One list with a boost.** Owned relics get extra score. Rejected: the ranking stops being
  explainable and the points shown would be wrong.

## Decided

- Counts live on the device in the key-value store, key `tools:owned:<gameId>`, as a JSON
  object of relic id (the relic's name, for example "Meso K9", which is stable across bundles)
  to count. A count of 0 removes the entry. Counts are whole numbers from 0 to 999.
- Each pick card gets a − / count / + stepper, outside the card's tap area.
- "My relics" is a folding section on the Relics to open tab, collapsed by default. It lists every
  owned relic with its stepper, including ones that no longer help mastery, and has a search to
  add any relic by name.
- A save failure undoes the change on screen and shows "Couldn't save. Try again."
- Fissure eras marked "yours" on Home come from the top five relics, owned group first.

## Left to the builder

- Exact layout of the stepper and the search results within the existing Orokin gold styles.
