import { loadJson, loadList, saveJson } from './toolStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

beforeEach(() => mockStore.clear());

describe('toolStore', () => {
  it('returns the fallback for a missing key', async () => {
    expect(await loadJson('wanted:warframe', [] as string[])).toEqual([]);
  });

  it('round-trips a saved value', async () => {
    await saveJson('builds', { a: [1, 2], b: 'x' });
    expect(await loadJson('builds', null)).toEqual({ a: [1, 2], b: 'x' });
  });

  it('returns the fallback when the stored text is not valid JSON', async () => {
    mockStore.set('broken', '{oops');
    expect(await loadJson('broken', ['fallback'])).toEqual(['fallback']);
  });
});

describe('loadList', () => {
  it('gives an empty list when nothing is stored', async () => {
    expect(await loadList('l')).toEqual([]);
  });

  it('reads a stored array', async () => {
    await saveJson('l', [1, 2]);
    expect(await loadList('l')).toEqual([1, 2]);
  });

  it('keeps unreadable or non-array data under :corrupt and returns an empty list', async () => {
    mockStore.set('l', '{not json');
    expect(await loadList('l')).toEqual([]);
    expect(mockStore.get('l:corrupt')).toBe('{not json');
    mockStore.set('m', '{}');
    expect(await loadList('m')).toEqual([]);
    expect(mockStore.get('m:corrupt')).toBe('{}');
  });
});
