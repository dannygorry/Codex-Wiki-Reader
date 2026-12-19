import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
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

/** Bundles opened or being opened, so a second caller shares the first open. */
const opening = new Map<string, Promise<OpenBundle>>();

/**
 * Copies the bundled database into app storage (only when the shipped file
 * changed since last launch) and opens it read-only. Each game is opened once:
 * later calls, such as React running an effect twice in development, get the
 * same database. A failed open is forgotten, so the next call tries again.
 */
export function openBundle(gameId: string): Promise<OpenBundle> {
  let open = opening.get(gameId);
  if (!open) {
    open = load(gameId);
    opening.set(gameId, open);
    open.catch(() => opening.delete(gameId));
  }
  return open;
}

function load(gameId: string): Promise<OpenBundle> {
  return queued(async () => {
    const assetId = BUNDLE_ASSETS[gameId];
    if (assetId === undefined) throw new Error(`No bundle for game "${gameId}"`);
    const asset = Asset.fromModule(assetId);
    const name = `bundle-${gameId}.db`;
    const hashKey = `bundle-hash:${gameId}`;
    const current = await fingerprint(asset);
    const previous = await Storage.getItem(hashKey);
    await importDatabaseFromAssetAsync(name, { assetId, forceOverwrite: previous !== current });
    await Storage.setItem(hashKey, current);
    const db = await openDatabaseAsync(name, { useNewConnection: true });
    const info = await assertCompatible(db);
    return { db: queuedDb(db), info };
  });
}

/** Identifies the shipped file, so a changed bundle replaces the stored copy. */
async function fingerprint(asset: Asset): Promise<string> {
  if (asset.hash) return asset.hash;
  if (Platform.OS === 'web') {
    // On web the asset URL has no hash and stays the same when the file changes.
    // A static host's ETag or Last-Modified header identifies the file cheaply.
    const head = await fetch(asset.uri, { method: 'HEAD' });
    const tag = head.headers.get('etag') ?? head.headers.get('last-modified');
    if (tag) return `${tag}|${head.headers.get('content-length') ?? ''}`;
    // The development server sends neither, so hash the file itself (about a
    // second for the full bundle).
    const bytes = await (await fetch(asset.uri)).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return asset.uri;
}
