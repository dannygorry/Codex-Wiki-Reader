import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useOwnedRelics } from './useOwnedRelics';

const mockStore = new Map<string, string>();
let mockFailNext = 0;
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      if (mockFailNext > 0) {
        mockFailNext -= 1;
        throw new Error('disk full');
      }
      mockStore.set(k, v);
    },
  },
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (run: () => void | (() => void)) => useEffect(run, [run]) };
});

beforeEach(() => {
  mockStore.clear();
  mockFailNext = 0;
});

describe('useOwnedRelics', () => {
  it('shows a change at once and saves it', async () => {
    const { result } = await renderHook(() => useOwnedRelics('warframe'));
    await waitFor(() => expect(result.current.owned).toEqual({}));
    await act(async () => result.current.set('Meso K9', 2));
    expect(result.current.owned).toEqual({ 'Meso K9': 2 });
    await waitFor(() => expect(mockStore.get('tools:owned:warframe')).toBe('{"Meso K9":2}'));
    expect(result.current.failed).toBe(false);
  });

  it('after a failed save, shows what was saved and keeps later changes', async () => {
    const { result } = await renderHook(() => useOwnedRelics('warframe'));
    await waitFor(() => expect(result.current.owned).toEqual({}));
    mockFailNext = 1;
    await act(async () => {
      result.current.set('A', 1);
      result.current.set('B', 1);
    });
    await waitFor(() => expect(mockStore.get('tools:owned:warframe')).toBe('{"B":1}'));
    await waitFor(() => expect(result.current.owned).toEqual({ B: 1 }));
    expect(result.current.failed).toBe(true);
  });
});
