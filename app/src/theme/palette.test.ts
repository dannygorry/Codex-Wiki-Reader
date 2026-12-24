import {
  DEFAULT_SLOTS,
  luminance,
  mix,
  normalizeHex,
  paletteFrom,
  parseSlots,
  PRESETS,
  randomSlots,
  sameSlots,
  SLOTS,
  swatchRows,
} from './palette';

const HEX = /^#[0-9A-F]{6}$/;

describe('normalizeHex', () => {
  it('accepts 3 and 6 digits, with or without #, and upper-cases', () => {
    expect(normalizeHex('#5eead4')).toBe('#5EEAD4');
    expect(normalizeHex('5EEAD4')).toBe('#5EEAD4');
    expect(normalizeHex(' #abc ')).toBe('#AABBCC');
  });

  it('rejects anything else', () => {
    for (const bad of ['', '#12', '#12345', '#1234567', 'red', '#GGGGGG']) {
      expect(normalizeHex(bad)).toBeNull();
    }
  });
});

describe('paletteFrom', () => {
  it('gives the Orokin gold look for the default colours', () => {
    const p = paletteFrom(DEFAULT_SLOTS);
    expect(p).toMatchObject({
      background: '#0F1320',
      surface: '#171C2B',
      border: '#2E3346',
      text: '#E6EAF0',
      accent: '#CFAE6B',
      accentDim: 'rgba(207, 174, 107, 0.14)',
      timer: '#E3C88A',
      progress: '#CFAE6B',
      statusBar: 'light',
    });
    expect(p.surfaceRaised).toBe(mix('#171C2B', '#2E3346', 0.4));
  });

  it('switches to dark text and status bar icons on a light background and cards', () => {
    const p = paletteFrom({ ...DEFAULT_SLOTS, primary: '#F2F2F2', secondary: '#FFFFFF' });
    expect(p.text).toBe('#12161C');
    expect(p.statusBar).toBe('dark');
  });

  it('keeps text readable on the cards when only the background is light', () => {
    const p = paletteFrom({ ...DEFAULT_SLOTS, primary: '#F2F2F2', secondary: '#122D22' });
    expect(p.statusBar).toBe('dark');
    expect(p.text).toBe('#E6EAF0');
    expect(p.headerText).toBe('#12161C');
  });

  it('maps emissive to timers and energy to progress bars', () => {
    const p = paletteFrom({ ...DEFAULT_SLOTS, emissive: '#FF0000', energy: '#00FF00' });
    expect(p.timer).toBe('#FF0000');
    expect(p.progress).toBe('#00FF00');
    expect(p.accent).toBe('#CFAE6B');
  });
});

describe('PRESETS', () => {
  it('starts with the default colours and holds only valid, distinct sets', () => {
    expect(PRESETS[0]!.slots).toBe(DEFAULT_SLOTS);
    for (const preset of PRESETS) expect(parseSlots(preset.slots)).toEqual(preset.slots);
    expect(sameSlots(PRESETS[0]!.slots, PRESETS[1]!.slots)).toBe(false);
    expect(sameSlots(DEFAULT_SLOTS, { ...DEFAULT_SLOTS })).toBe(true);
  });
});

describe('mix and luminance', () => {
  it('mixes channel by channel', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#102030', '#102030', 0.7)).toBe('#102030');
  });

  it('orders black below white', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
  });
});

describe('parseSlots', () => {
  it('keeps a full, valid set', () => {
    expect(parseSlots({ ...DEFAULT_SLOTS, accents: '#abc' })).toEqual({
      ...DEFAULT_SLOTS,
      accents: '#AABBCC',
    });
  });

  it('drops a missing or bad slot, or a value that is not an object', () => {
    const { energy: _energy, ...missing } = DEFAULT_SLOTS;
    expect(parseSlots(missing)).toBeNull();
    expect(parseSlots({ ...DEFAULT_SLOTS, primary: 'blue' })).toBeNull();
    expect(parseSlots(null)).toBeNull();
    expect(parseSlots('#000000')).toBeNull();
  });
});

describe('swatchRows', () => {
  it('gives 7 rows of 12 valid, distinct colours, greys first', () => {
    const rows = swatchRows();
    expect(rows).toHaveLength(7);
    rows.forEach((r) => expect(r).toHaveLength(12));
    const all = rows.flat();
    all.forEach((hex) => expect(hex).toMatch(HEX));
    expect(new Set(all).size).toBe(all.length);
    expect(rows[0]![0]).toBe('#000000');
    expect(rows[0]![11]).toBe('#FFFFFF');
  });
});

describe('randomSlots', () => {
  it('gives valid colours with a dark background and readable text', () => {
    let seed = 1;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 50; i++) {
      const slots = randomSlots(rand);
      SLOTS.forEach((s) => expect(slots[s]).toMatch(HEX));
      expect(luminance(slots.primary)).toBeLessThan(0.1);
      expect(paletteFrom(slots).statusBar).toBe('light');
    }
  });
});
