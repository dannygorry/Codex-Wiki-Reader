import type { GameAdapter } from './types';
import { warframeAdapter } from './warframe';

/** Every game the sync knows about, by game ID. Register new adapters here. */
export const adapters: Record<string, GameAdapter> = {
  [warframeAdapter.game.id]: warframeAdapter,
};

export type { GameAdapter } from './types';
