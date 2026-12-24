import { useSyncExternalStore } from 'react';
import { type ImageStyle, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { loadJson, saveJson } from '../data/toolStore';
import {
  DEFAULT_SLOTS,
  type Palette,
  paletteFrom,
  parseSlots,
  randomSlots,
  type Slot,
  type SlotColors,
} from './palette';

const SAVED_KEY = 'theme:slots';

let slots: SlotColors = DEFAULT_SLOTS;
let palette: Palette = paletteFrom(slots);
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function apply(next: SlotColors, save: boolean) {
  slots = next;
  palette = paletteFrom(next);
  listeners.forEach((l) => l());
  if (save) saveJson(SAVED_KEY, next).catch(() => {});
}

/** Reads the saved colours. The root layout waits for this, so the first frame is already themed. */
export async function loadTheme(): Promise<void> {
  const saved = parseSlots(await loadJson<unknown>(SAVED_KEY, null).catch(() => null));
  if (saved) apply(saved, false);
}

export function setSlot(slot: Slot, hex: string) {
  apply({ ...slots, [slot]: hex }, true);
}

export function resetSlot(slot: Slot) {
  setSlot(slot, DEFAULT_SLOTS[slot]);
}

export function applyPreset(next: SlotColors) {
  apply(next, true);
}

export function randomizeTheme() {
  apply(randomSlots(), true);
}

export function resetTheme() {
  apply(DEFAULT_SLOTS, true);
}

/** The current colours. Every screen that reads them redraws when they change. */
export function useColors(): Palette {
  return useSyncExternalStore(subscribe, () => palette);
}

export function useThemeSlots(): SlotColors {
  return useSyncExternalStore(subscribe, () => slots);
}

/**
 * Styles that use the theme's colours: `const useStyles = makeStyles((colors) => ({ ... }))` at
 * module level, then `const styles = useStyles()` in the component. Built once per palette.
 */
// Same typing as StyleSheet.create, so style literals keep their exact types.
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyStyles = NamedStyles<any>;
export function makeStyles<T extends NamedStyles<T> | AnyStyles>(
  make: (colors: Palette) => T & AnyStyles,
): () => T {
  const cache = new WeakMap<Palette, T>();
  return function useStyles(): T {
    const colors = useColors();
    const found = cache.get(colors);
    if (found) return found;
    const styles = StyleSheet.create(make(colors)) as T;
    cache.set(colors, styles);
    return styles;
  };
}
