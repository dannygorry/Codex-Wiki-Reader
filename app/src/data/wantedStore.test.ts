import { addWanted, listWanted, removeWanted } from './wantedStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

beforeEach(() => mockStore.clear());

describe('wantedStore', () => {
  it('starts empty', async () => {
    expect(await listWanted('warframe')).toEqual([]);
  });

  it('adds in order and ignores a repeat', async () => {
    await addWanted('warframe', '/a');
    await addWanted('warframe', '/b');
    expect(await addWanted('warframe', '/a')).toEqual(['/a', '/b']);
    expect(await listWanted('warframe')).toEqual(['/a', '/b']);
  });

  it('removes one id', async () => {
    await addWanted('warframe', '/a');
    await addWanted('warframe', '/b');
    expect(await removeWanted('warframe', '/a')).toEqual(['/b']);
  });

  it('keeps each game separate', async () => {
    await addWanted('warframe', '/a');
    expect(await listWanted('other')).toEqual([]);
  });

  it('keeps unreadable data aside instead of overwriting it', async () => {
    mockStore.set('tools:wanted:warframe', 'oops');
    await addWanted('warframe', '/a');
    expect(mockStore.get('tools:wanted:warframe:corrupt')).toBe('oops');
    expect(await listWanted('warframe')).toEqual(['/a']);
  });
});
