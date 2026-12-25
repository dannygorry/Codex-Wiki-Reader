import { listOwned, ownedIds, setOwned } from './ownedStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

beforeEach(() => mockStore.clear());

describe('ownedStore', () => {
  it('starts empty', async () => {
    expect(await listOwned('warframe')).toEqual({});
  });

  it('saves a count and reads it back', async () => {
    expect(await setOwned('warframe', 'Meso K9', 3)).toEqual({ 'Meso K9': 3 });
    expect(await listOwned('warframe')).toEqual({ 'Meso K9': 3 });
  });

  it('removes a relic set to 0 or below', async () => {
    await setOwned('warframe', 'Meso K9', 3);
    await setOwned('warframe', 'Lith B2', 1);
    expect(await setOwned('warframe', 'Meso K9', 0)).toEqual({ 'Lith B2': 1 });
    expect(await setOwned('warframe', 'Lith B2', -2)).toEqual({});
  });

  it('keeps counts whole and at most 999', async () => {
    expect(await setOwned('warframe', 'Axi A1', 2.7)).toEqual({ 'Axi A1': 2 });
    expect(await setOwned('warframe', 'Axi A1', 5000)).toEqual({ 'Axi A1': 999 });
  });

  it('reads a stored value that is not an object as empty', async () => {
    mockStore.set('tools:owned:warframe', '[1,2]');
    expect(await listOwned('warframe')).toEqual({});
    mockStore.set('tools:owned:warframe', '"x"');
    expect(await listOwned('warframe')).toEqual({});
  });

  it('drops entries that are not positive numbers', async () => {
    mockStore.set('tools:owned:warframe', '{"A":2,"B":"3","C":0,"D":-1}');
    expect(await listOwned('warframe')).toEqual({ A: 2 });
  });

  it('keeps both changes when two are made at once', async () => {
    await Promise.all([setOwned('warframe', 'A', 1), setOwned('warframe', 'B', 2)]);
    expect(await listOwned('warframe')).toEqual({ A: 1, B: 2 });
  });

  it('gives the owned ids in name order, whatever order they were added in', () => {
    expect(ownedIds({ 'Meso K9': 2, 'Axi A1': 1 })).toEqual(['Axi A1', 'Meso K9']);
    expect(ownedIds({ 'Axi A1': 1, 'Meso K9': 2 })).toEqual(['Axi A1', 'Meso K9']);
  });

  it('reads the counts after saves that are still running', async () => {
    const saving = setOwned('warframe', 'A', 1);
    expect(await listOwned('warframe')).toEqual({ A: 1 });
    await saving;
  });

  it('keeps each game separate', async () => {
    await setOwned('warframe', 'Meso K9', 3);
    expect(await listOwned('other')).toEqual({});
  });
});
