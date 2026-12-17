import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Game } from '@codex/shared';
import { GAME_IDS, openBundle } from './bundles';
import type { Db } from './db';
import { getGame } from './repo';

export interface LoadedGame {
  game: Game;
  db: Db;
  contentVersion: string;
}

type State =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; games: Record<string, LoadedGame> };

const BundleContext = createContext<State>({ status: 'loading' });

/** Opens every shipped game bundle once at startup. */
export function BundleProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const games: Record<string, LoadedGame> = {};
        for (const id of GAME_IDS) {
          const { db, info } = await openBundle(id);
          games[id] = { game: await getGame(db), db, contentVersion: info.contentVersion };
        }
        if (!cancelled) setState({ status: 'ready', games });
      } catch (error) {
        if (!cancelled) setState({ status: 'error', error: error as Error });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return <BundleContext.Provider value={state}>{children}</BundleContext.Provider>;
}

export function useBundles(): State {
  return useContext(BundleContext);
}

/** The loaded game, or null while bundles are still opening. */
export function useGame(gameId: string): LoadedGame | null {
  const state = useBundles();
  if (state.status !== 'ready') return null;
  return state.games[gameId] ?? null;
}
