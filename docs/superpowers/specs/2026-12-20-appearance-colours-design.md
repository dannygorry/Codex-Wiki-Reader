# Appearance colours

Date: 2026-12-20. Status: approved by the user and built.

## Intent

Let the player recolour the app the way Warframe's in-game appearance panel recolours a Warframe:
six colour slots, each with a swatch that opens a colour grid and a reset arrow, plus Random Colors
and Default Colors. The user chose "the app theme" over fashion planning.

## Approaches

- **Live colours in every screen (picked).** Colours come from a store; every screen reads them
  through hooks, so a change shows at once everywhere. Touches nearly every screen file once.
- Restart the app on each change. Fewer file changes, but no live preview and a reload per tap.
- A themed mini-preview that applies on restart. Rejected for the same reason: the in-game panel
  applies live.

## Behaviour

- Home has a palette button (top right) that opens **Appearance**.
- Slots and what they colour:

  | Slot      | Colours                       |
  | --------- | ----------------------------- |
  | Primary   | Background                    |
  | Secondary | Cards and bars                |
  | Tertiary  | Borders                       |
  | Accents   | Buttons, links and highlights |
  | Emissive  | Timers                        |
  | Energy    | Progress bars                 |

- Tapping a slot opens a grid of 84 swatches (a grey row, then 6 lightness rows of 12 hues) and
  a hex field for an exact colour; invalid input shows "Use 6 hex digits, like #5EEAD4" and is
  not applied. The reset arrow is greyed out when the slot is already at its default.
- Random colors picks a readable scheme: dark background, cards and borders of one hue, bright
  accent, timer and progress colours. Default colors restores the original look. Neither asks
  for confirmation (cheap to change again, as in game).
- A preview card at the top shows all six slots at once.
- Changes apply at once on every screen and are kept on the device (key `theme:slots` in the
  key-value store). The app waits for the saved colours before its first frame.
- Derived colours: raised surfaces mix Secondary toward Tertiary; text is light or dark,
  whichever reads better on the cards; navigation-bar text and screen titles are light or dark
  for the background; muted text mixes text toward the background; the status bar icons follow
  the background. Danger red and relic era colours stay fixed.

## Structure

- `app/src/theme/palette.ts`: slots, defaults, `paletteFrom`, `swatchRows`, `randomSlots`,
  `normalizeHex`, `parseSlots` (pure, tested).
- `app/src/theme/themeStore.ts`: the store, `useColors`, `useThemeSlots`, `makeStyles`.
- Screens use `const useStyles = makeStyles((colors) => ({ ... }))` and `useStyles()`; no screen
  imports a fixed colour any more.
- `app/src/components/AppearancePanel.tsx`, route `app/src/app/game/[gameId]/appearance.tsx`.
