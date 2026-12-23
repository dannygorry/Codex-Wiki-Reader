import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import {
  fetchWorldState,
  loadSavedWorldState,
  saveWorldState,
  varziaRelicIds,
  type SavedWorldState,
  type WorldState,
} from './worldState';

/** Automatic refreshes are at least this far apart; a pull to refresh is not limited. */
const MIN_GAP_MS = 60_000;

export interface WorldStateView {
  state: WorldState | null;
  fetchedAt: number | null;
  /** loading: nothing yet. ready: fresh. offline: last fetch failed, saved copy shown. error: failed, no copy. */
  status: 'loading' | 'ready' | 'offline' | 'error';
  refreshing: boolean;
}

// One copy for the whole app, so Home and the Fissures screen share a fetch.
let view: WorldStateView = { state: null, fetchedAt: null, status: 'loading', refreshing: false };
let lastAttempt = 0;
let started = false;
let deferred: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<WorldStateView>) {
  view = { ...view, ...next };
  listeners.forEach((l) => l());
}

/** Fetches the feed unless one ran in the last minute; `force` skips that limit. */
export async function refreshWorldState(force = false): Promise<void> {
  const now = Date.now();
  if (view.refreshing) return;
  if (!force && now - lastAttempt < MIN_GAP_MS) {
    // Too soon: run once when the minute is up, so an ended timer still gets new data.
    deferred ??= setTimeout(
      () => {
        deferred = null;
        void refreshWorldState();
      },
      MIN_GAP_MS - (now - lastAttempt),
    );
    return;
  }
  lastAttempt = now;
  set({ refreshing: true });
  try {
    const data = await fetchWorldState();
    const saved: SavedWorldState = { fetchedAt: Date.now(), data };
    set({ state: data, fetchedAt: saved.fetchedAt, status: 'ready', refreshing: false });
    await saveWorldState(saved).catch(() => undefined);
  } catch {
    set({ status: view.state ? 'offline' : 'error', refreshing: false });
  }
}

function start() {
  if (started) return;
  started = true;
  void loadSavedWorldState()
    .then((saved) => {
      if (saved && !view.fetchedAt) {
        set({ state: saved.data, fetchedAt: saved.fetchedAt });
      }
    })
    .catch(() => undefined)
    .finally(() => void refreshWorldState(true));
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void refreshWorldState();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The earliest end or start time still ahead in the feed, when something on screen changes. */
function nextChange(state: WorldState, now: number): number | null {
  const times = [
    ...state.cycles.map((c) => c.expiry),
    ...state.fissures.map((f) => f.expiry),
    state.sortie?.expiry,
    state.voidTrader?.activation,
    state.voidTrader?.expiry,
    state.varzia?.expiry,
  ].filter((t): t is number => typeof t === 'number' && t > now);
  return times.length ? Math.min(...times) : null;
}

/** The game IDs of the relics Varzia sells now, the same array until they change. */
export function useVarziaRelics(): readonly string[] {
  const { state } = useWorldState();
  const key = varziaRelicIds(state?.varzia, Date.now()).join('|');
  return useMemo(() => (key ? key.split('|') : []), [key]);
}

/** The live world state, loaded once for the app and refreshed as described in the spec. */
export function useWorldState(): WorldStateView & { refresh: () => void } {
  const current = useSyncExternalStore(subscribe, () => view);
  useEffect(start, []);
  // When a shown item ends, fetch again (the one-minute limit still applies).
  useEffect(() => {
    if (!current.state) return;
    const at = nextChange(current.state, Date.now());
    if (at === null) return;
    const id = setTimeout(
      () => void refreshWorldState(),
      Math.min(at - Date.now() + 2000, 2 ** 31 - 1),
    );
    return () => clearTimeout(id);
  }, [current.state]);
  return { ...current, refresh: () => void refreshWorldState(true) };
}
