import fixture from './fixture.json';
import {
  activeFissures,
  currentCycle,
  fetchWorldState,
  fissuresForEra,
  formatCountdown,
  parseWorldState,
  varziaRelicIds,
  type Fissure,
} from './worldState';

const NOW = Date.parse('2026-12-20T12:47:06Z');
const MIN = 60_000;

describe('parseWorldState', () => {
  const state = parseWorldState(fixture);

  it('reads fissures with their era, flags and end time', () => {
    expect(state.fissures).toHaveLength(8);
    expect(state.fissures[0]).toEqual({
      id: '6b27b69ac6868725bd524359',
      node: 'Belenus (Void)',
      missionType: 'Defense',
      enemy: 'Orokin',
      era: 'Axi',
      steelPath: true,
      voidStorm: false,
      expiry: Date.parse('2026-12-20T12:56:27.114Z'),
    });
    expect(state.fissures.filter((f) => f.voidStorm)).toHaveLength(1);
  });

  it('reads the five cycles in a fixed order with names', () => {
    expect(state.cycles.map((c) => [c.id, c.name, c.state])).toEqual([
      ['cetus', 'Cetus', 'day'],
      ['vallis', 'Orb Vallis', 'cold'],
      ['cambion', 'Cambion Drift', 'fass'],
      ['zariman', 'Zariman', 'corpus'],
      ['duviri', 'Duviri', 'sorrow'],
    ]);
    expect(state.cycles[0]?.expiry).toBe(Date.parse('2026-12-20T14:11:00Z'));
  });

  it('reads the sortie boss and its three missions', () => {
    expect(state.sortie?.boss).toBe('Ambulas');
    expect(state.sortie?.faction).toBe('Corpus');
    expect(state.sortie?.missions.map((m) => m.missionType)).toEqual(['Spy', 'Rescue', 'Defense']);
    expect(state.sortie?.missions[0]?.modifier).toBe('Energy Reduction');
  });

  it('reads Baro while he is away, with no items', () => {
    expect(state.voidTrader).toEqual({
      location: 'Kronia Relay (Saturn)',
      activation: Date.parse('2026-12-25T14:00:00Z'),
      expiry: Date.parse('2026-12-27T14:00:00Z'),
      inventory: [],
    });
  });

  it('reads Baro items with their prices, skipping unreadable ones', () => {
    const present = parseWorldState({
      voidTrader: {
        location: 'Larunda Relay (Mercury)',
        activation: '2026-12-20T10:00:00Z',
        expiry: '2026-12-22T10:00:00Z',
        inventory: [{ item: 'Primed Flow', ducats: 300, credits: 100000 }, { ducats: 5 }, 'x'],
      },
    });
    expect(present.voidTrader?.inventory).toEqual([
      { item: 'Primed Flow', ducats: 300, credits: 100000 },
    ]);
  });

  it("reads Varzia's stock with the items' own IDs, and lists her relics while she sells them", () => {
    const { varzia } = parseWorldState({
      vaultTrader: {
        location: "Maroo's Bazaar (Mars)",
        expiry: '2027-01-07T19:20:00Z',
        inventory: [
          { uniqueName: '/Lotus/StoreItems/Powersuits/Pirate/HydroidPrime', item: 'Hydroid Prime' },
          {
            uniqueName:
              '/Lotus/StoreItems/Types/Game/Projections/T3VoidProjectionSevagothHydroidVaultBBronze',
            item: 'T3 Void Projection Sevagoth Hydroid Vault B Bronze',
          },
          {
            uniqueName:
              '/Lotus/StoreItems/Types/Game/Projections/T1VoidProjectionSevagothHydroidVaultABronze',
            item: 'T1 Void Projection',
          },
          { item: 'No ID' },
        ],
      },
    });
    expect(varzia?.offers[0]).toEqual({
      uniqueName: '/Lotus/Powersuits/Pirate/HydroidPrime',
      name: 'Hydroid Prime',
    });
    expect(varzia?.offers).toHaveLength(3);
    const before = Date.parse('2027-01-01T00:00:00Z');
    expect(varziaRelicIds(varzia, before)).toEqual([
      '/Lotus/Types/Game/Projections/T1VoidProjectionSevagothHydroidVaultABronze',
      '/Lotus/Types/Game/Projections/T3VoidProjectionSevagothHydroidVaultBBronze',
    ]);
    expect(varziaRelicIds(varzia, Date.parse('2027-01-08T00:00:00Z'))).toEqual([]);
    expect(varziaRelicIds(undefined, before)).toEqual([]);
  });

  it('gives empty sections, not an error, for a missing or broken feed', () => {
    expect(parseWorldState({})).toEqual({
      fissures: [],
      cycles: [],
      sortie: null,
      voidTrader: null,
      varzia: null,
    });
    expect(parseWorldState(null).fissures).toEqual([]);
    expect(parseWorldState({ fissures: 'x', sortie: 3, cetusCycle: [] }).fissures).toEqual([]);
    expect(parseWorldState({ fissures: [{ node: 'X' }] }).fissures).toEqual([]);
  });

  it('drops an enemy that only repeats an unnamed node code', () => {
    const raw = {
      fissures: [
        {
          id: 'a',
          node: 'TauNode155',
          enemy: 'TauNode155',
          tier: 'Omnia',
          missionType: 'Defense',
          expiry: '2026-12-20T14:00:00Z',
        },
      ],
    };
    expect(parseWorldState(raw).fissures[0]?.enemy).toBe('');
  });
});

describe('fissure helpers', () => {
  const f = (
    id: string,
    era: string,
    minutes: number,
    flags: Partial<Pick<Fissure, 'steelPath' | 'voidStorm' | 'missionType'>> = {},
  ): Fissure => ({
    id,
    node: id,
    missionType: 'Capture',
    enemy: 'Grineer',
    era,
    steelPath: false,
    voidStorm: false,
    expiry: NOW + minutes * MIN,
    ...flags,
  });
  const list = [
    f('neo', 'Neo', 30),
    f('lith-late', 'Lith', 40),
    f('lith-soon', 'Lith', 10),
    f('gone', 'Meso', -1),
    f('sp', 'Meso', 20, { steelPath: true }),
    f('storm', 'Axi', 20, { voidStorm: true }),
    f('omnia', 'Omnia', 25),
  ];

  it('drops ended fissures and sorts by era, then time left', () => {
    expect(activeFissures(list, NOW).map((x) => x.id)).toEqual([
      'lith-soon',
      'lith-late',
      'neo',
      'omnia',
    ]);
  });

  it('filters by Steel Path, Void Storm and era', () => {
    expect(activeFissures(list, NOW, { kind: 'steel' }).map((x) => x.id)).toEqual(['sp']);
    expect(activeFissures(list, NOW, { kind: 'storm' }).map((x) => x.id)).toEqual(['storm']);
    expect(activeFissures(list, NOW, { era: 'Lith' }).map((x) => x.id)).toEqual([
      'lith-soon',
      'lith-late',
    ]);
  });

  it('filters by mission type, or by fast missions', () => {
    const missions = [
      f('cap', 'Lith', 10),
      f('def', 'Lith', 20, { missionType: 'Defense' }),
      f('ext', 'Neo', 30, { missionType: 'Extermination' }),
    ];
    expect(activeFissures(missions, NOW, { mission: 'fast' }).map((x) => x.id)).toEqual([
      'cap',
      'ext',
    ]);
    expect(activeFissures(missions, NOW, { mission: 'Defense' }).map((x) => x.id)).toEqual(['def']);
  });

  it('counts Omnia fissures for every era, and only open normal ones', () => {
    expect(fissuresForEra(list, 'Lith', NOW).map((x) => x.id)).toEqual([
      'lith-soon',
      'lith-late',
      'omnia',
    ]);
    expect(fissuresForEra(list, 'Meso', NOW).map((x) => x.id)).toEqual(['omnia']);
  });
});

describe('currentCycle', () => {
  const at = (iso: string) => Date.parse(iso);

  it('keeps a cycle that has not ended', () => {
    const c = { id: 'vallis', name: 'Orb Vallis', state: 'cold', expiry: NOW + MIN } as const;
    expect(currentCycle(c, NOW)).toEqual(c);
  });

  it('rolls Orb Vallis forward: cold 20 min, warm 6 min 40 s', () => {
    const c = {
      id: 'vallis',
      name: 'Orb Vallis',
      state: 'cold',
      expiry: at('2026-12-20T13:06:48Z'),
    } as const;
    expect(currentCycle(c, at('2026-12-20T13:10:00Z'))).toEqual({
      ...c,
      state: 'warm',
      expiry: at('2026-12-20T13:13:28Z'),
    });
    expect(currentCycle(c, at('2026-12-20T13:20:00Z'))).toEqual({
      ...c,
      state: 'cold',
      expiry: at('2026-12-20T13:33:28Z'),
    });
  });

  it('rolls Cetus (day 100 min, night 50 min) and Cambion (fass, vome) together', () => {
    const end = at('2026-12-20T14:11:00Z');
    const after = at('2026-12-20T14:30:00Z');
    expect(currentCycle({ id: 'cetus', name: 'Cetus', state: 'day', expiry: end }, after)).toEqual({
      id: 'cetus',
      name: 'Cetus',
      state: 'night',
      expiry: at('2026-12-20T15:01:00Z'),
    });
    expect(
      currentCycle({ id: 'cambion', name: 'Cambion Drift', state: 'fass', expiry: end }, after)
        .state,
    ).toBe('vome');
  });

  it('leaves other cycles, and unknown states, as they are once ended', () => {
    const z = { id: 'zariman', name: 'Zariman', state: 'corpus', expiry: NOW - MIN } as const;
    expect(currentCycle(z, NOW)).toEqual(z);
    const odd = { id: 'cetus', name: 'Cetus', state: 'dusk', expiry: NOW - MIN } as const;
    expect(currentCycle(odd, NOW)).toEqual(odd);
  });
});

describe('formatCountdown', () => {
  it('shows the two largest units', () => {
    expect(formatCountdown((5 * 24 + 1) * 60 * MIN + 5 * MIN)).toBe('5d 1h');
    expect(formatCountdown(82 * MIN + 59_000)).toBe('1h 22m');
    expect(formatCountdown(23 * MIN + 10_000)).toBe('23m 10s');
    expect(formatCountdown(45_000)).toBe('45s');
    expect(formatCountdown(-5)).toBe('0s');
  });
});

describe('fetchWorldState', () => {
  it('parses a good answer', async () => {
    const fake = jest.fn(() => Promise.resolve({ ok: true, status: 200, json: () => fixture }));
    const state = await fetchWorldState(fake as unknown as typeof fetch);
    expect(state.fissures).toHaveLength(8);
    expect(fake.mock.calls[0]).toEqual([
      'https://api.warframestat.us/pc/?language=en',
      expect.objectContaining({ signal: expect.anything() }),
    ]);
  });

  it('fails on an error status', async () => {
    const fake = () => Promise.resolve({ ok: false, status: 500, json: () => ({}) });
    await expect(fetchWorldState(fake as unknown as typeof fetch)).rejects.toThrow('500');
  });
});
