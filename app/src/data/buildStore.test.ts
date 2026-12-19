import { deleteBuild, listBuilds, saveBuild, type SavedBuild } from './buildStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

beforeEach(() => mockStore.clear());

const build = (id: string, extra: Partial<SavedBuild> = {}): SavedBuild => ({
  id,
  name: `Build ${id}`,
  itemId: '/braton-prime',
  reactor: true,
  slots: [
    { modId: '/serration', rank: 10, polarity: 'madurai' },
    { modId: null, rank: 0, polarity: null },
  ],
  aura: null,
  ...extra,
});

const fits = { used: 14, available: 30 };

describe('buildStore', () => {
  it('starts empty', async () => {
    expect(await listBuilds('warframe')).toEqual([]);
  });

  it('round-trips a build', async () => {
    await saveBuild('warframe', build('a'), fits);
    expect(await listBuilds('warframe')).toEqual([build('a')]);
  });

  it('lists the newest build first', async () => {
    await saveBuild('warframe', build('a'), fits);
    await saveBuild('warframe', build('b'), fits);
    expect((await listBuilds('warframe')).map((b) => b.id)).toEqual(['b', 'a']);
  });

  it('replaces a build saved again under the same id, in place', async () => {
    await saveBuild('warframe', build('a'), fits);
    await saveBuild('warframe', build('b'), fits);
    await saveBuild('warframe', build('a', { name: 'Renamed' }), fits);
    const out = await listBuilds('warframe');
    expect(out.map((b) => [b.id, b.name])).toEqual([
      ['b', 'Build b'],
      ['a', 'Renamed'],
    ]);
  });

  it('deletes one build and leaves the others', async () => {
    await saveBuild('warframe', build('a'), fits);
    await saveBuild('warframe', build('b'), fits);
    await deleteBuild('warframe', 'a');
    expect((await listBuilds('warframe')).map((b) => b.id)).toEqual(['b']);
    await deleteBuild('warframe', 'missing');
    expect(await listBuilds('warframe')).toHaveLength(1);
  });

  it('refuses a build that is over capacity and stores nothing', async () => {
    await expect(saveBuild('warframe', build('a'), { used: 31, available: 30 })).rejects.toThrow(
      'Over capacity',
    );
    expect(await listBuilds('warframe')).toEqual([]);
  });

  it('keeps each game separate', async () => {
    await saveBuild('warframe', build('a'), fits);
    expect(await listBuilds('other')).toEqual([]);
  });
});
