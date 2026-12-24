/**
 * The app's colours, chosen the way Warframe's appearance panel chooses them: six slots, from
 * which every colour the screens use is worked out. Pure functions only; the store that keeps the
 * user's choice is themeStore.ts.
 */

export const SLOTS = ['primary', 'secondary', 'tertiary', 'accents', 'emissive', 'energy'] as const;
export type Slot = (typeof SLOTS)[number];
export type SlotColors = Record<Slot, string>;

export const SLOT_LABELS: Record<Slot, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  tertiary: 'Tertiary',
  accents: 'Accents',
  emissive: 'Emissive',
  energy: 'Energy',
};

/** What each slot colours, shown under its name in the appearance panel. */
export const SLOT_HINTS: Record<Slot, string> = {
  primary: 'Background',
  secondary: 'Cards and bars',
  tertiary: 'Borders',
  accents: 'Buttons, links and highlights',
  emissive: 'Timers',
  energy: 'Progress bars',
};

/** Orokin gold: deep navy with gold. The app's default colours. */
export const DEFAULT_SLOTS: SlotColors = {
  primary: '#0F1320',
  secondary: '#171C2B',
  tertiary: '#2E3346',
  accents: '#CFAE6B',
  emissive: '#E3C88A',
  energy: '#CFAE6B',
};

/** Ready-made colour sets in the appearance panel. The first is the default. */
export const PRESETS: readonly { name: string; slots: SlotColors }[] = [
  { name: 'Orokin gold', slots: DEFAULT_SLOTS },
  {
    name: 'Teal',
    slots: {
      primary: '#0B0E13',
      secondary: '#131821',
      tertiary: '#252C38',
      accents: '#5EEAD4',
      emissive: '#5EEAD4',
      energy: '#5EEAD4',
    },
  },
];

export function sameSlots(a: SlotColors, b: SlotColors): boolean {
  return SLOTS.every((slot) => a[slot] === b[slot]);
}

export interface Palette {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  /** Text in the navigation bar, which sits on the background rather than on a card. */
  headerText: string;
  textMuted: string;
  accent: string;
  accentDim: string;
  danger: string;
  /** Countdowns: fissures, cycles, sortie, Baro. */
  timer: string;
  /** Filled part of progress bars. */
  progress: string;
  /** Status bar icons: dark on a light background, light on a dark one. */
  statusBar: 'light' | 'dark';
}

const LIGHT_TEXT = '#E6EAF0';
const DARK_TEXT = '#12161C';
const DANGER = '#F87171';

type Rgb = [number, number, number];

/** `#RRGGBB` in upper case, or null for anything else. Accepts `RGB`, `#RGB`, `RRGGBB`. */
export function normalizeHex(input: string): string | null {
  let h = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = [...h].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(h) ? `#${h.toUpperCase()}` : null;
}

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** `a` moved toward `b` by `t` (0 to 1). */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as Rgb);
}

/** Relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Every colour the screens use, from the six slots. Nearly all text sits on cards, so text is
 * light or dark, whichever reads better on the cards; the status bar follows the background.
 */
export function paletteFrom(slots: SlotColors): Palette {
  const light = luminance(slots.primary) > 0.4;
  const readableOn = (bg: string) =>
    contrast(DARK_TEXT, bg) > contrast(LIGHT_TEXT, bg) ? DARK_TEXT : LIGHT_TEXT;
  const text = readableOn(slots.secondary);
  return {
    background: slots.primary,
    surface: slots.secondary,
    surfaceRaised: mix(slots.secondary, slots.tertiary, 0.4),
    border: slots.tertiary,
    text,
    headerText: readableOn(slots.primary),
    textMuted: mix(text, slots.primary, 0.4),
    accent: slots.accents,
    accentDim: withAlpha(slots.accents, 0.14),
    danger: DANGER,
    timer: slots.emissive,
    progress: slots.energy,
    statusBar: light ? 'dark' : 'light',
  };
}

/** Keeps a saved value only if it is a full set of valid colours. */
export function parseSlots(value: unknown): SlotColors | null {
  if (!value || typeof value !== 'object') return null;
  const out = {} as SlotColors;
  for (const slot of SLOTS) {
    const hex = normalizeHex(String((value as Record<string, unknown>)[slot] ?? ''));
    if (!hex) return null;
    out[slot] = hex;
  }
  return out;
}

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([f(0), f(8), f(4)]);
}

const GRID_HUES = 12;
const GRID_LIGHTNESS = [0.08, 0.16, 0.3, 0.45, 0.6, 0.75];

/** The picker's swatches, row by row: a grey row, then one row per lightness, 12 hues each. */
export function swatchRows(): string[][] {
  const greys = Array.from({ length: GRID_HUES }, (_, i) => hsl(0, 0, i / (GRID_HUES - 1)));
  const rows = GRID_LIGHTNESS.map((l) =>
    Array.from({ length: GRID_HUES }, (_, i) => hsl((i * 360) / GRID_HUES, 0.7, l)),
  );
  return [greys, ...rows];
}

/**
 * A random scheme that stays readable: a dark background with cards and borders of the same hue,
 * and bright accent, timer and progress colours.
 */
export function randomSlots(rand: () => number = Math.random): SlotColors {
  const base = rand() * 360;
  const sat = 0.15 + rand() * 0.3;
  const bright = () => hsl(rand() * 360, 0.6 + rand() * 0.3, 0.55 + rand() * 0.15);
  return {
    primary: hsl(base, sat, 0.05 + rand() * 0.05),
    secondary: hsl(base, sat, 0.11 + rand() * 0.04),
    tertiary: hsl(base, sat, 0.2 + rand() * 0.06),
    accents: bright(),
    emissive: bright(),
    energy: bright(),
  };
}
