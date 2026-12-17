import { Asset } from 'expo-asset';
import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import warframeBundle from '../../assets/bundles/warframe.db';
import { assertCompatible, type BundleInfo } from './repo';
import { queued, queuedDb } from './webQueue';

/**
 * The data bundle shipped with the app for each game. `pnpm sync <game>`
 * writes assets/bundles/<game>.db; without it, the committed sample is used.
 * Adding a game means adding a line here.
 */
export const BUNDLE_ASSETS: Record<string, number> = {
  warframe: warframeBundle,
};

export const GAME_IDS = Object.keys(BUNDLE_ASSETS);

export interface OpenBundle {
  db: SQLiteDatabase;
  info: BundleInfo;
}

/**
 * Copies the bundled database into app storage (only when the shipped file
 * changed since last launch) and opens it read-only.
 */
export function openBundle(gameId: string): Promise<OpenBundle> {
  return queued(async () => {
    const assetId = BUNDLE_ASSETS[gameId];
    if (assetId === undefined) throw new Error(`No bundle for game "${gameId}"`);
    const asset = Asset.fromModule(assetId);
    const name = `bundle-${gameId}.db`;
    const hashKey = `bundle-hash:${gameId}`;
    const current = asset.hash ?? asset.uri;
    const previous = await Storage.getItem(hashKey);
    await importDatabaseFromAssetAsync(name, { assetId, forceOverwrite: previous !== current });
    await Storage.setItem(hashKey, current);
    const db = await openDatabaseAsync(name, { useNewConnection: true });
    const info = await assertCompatible(db);
    return { db: queuedDb(db), info };
  });
}
