import { listMastered, setMastered } from './masteryStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

beforeEach(() => mockStore.clear());

describe('masteryStore', () => {
  it('starts empty', async () => {
    expect(await listMastered('warframe')).toEqual([]);
  });

  it('adds ids without duplicates', async () => {
    await setMastered('warframe', ['/a', '/b'], true);
    expect(await setMastered('warframe', ['/b', '/c'], true)).toEqual(['/a', '/b', '/c']);
    expect(await listMastered('warframe')).toEqual(['/a', '/b', '/c']);
  });

  it('removes ids, and ignores ids that were not there', async () => {
    await setMastered('warframe', ['/a', '/b'], true);
    expect(await setMastered('warframe', ['/a', '/zzz'], false)).toEqual(['/b']);
  });

  it('keeps each game separate', async () => {
    await setMastered('warframe', ['/a'], true);
    expect(await listMastered('other')).toEqual([]);
  });

  it('keeps an unreadable stored value instead of overwriting it', async () => {
    mockStore.set('tools:mastered:warframe', '{oops');
    expect(await listMastered('warframe')).toEqual([]);
    expect(mockStore.get('tools:mastered:warframe:corrupt')).toBe('{oops');
  });
});
