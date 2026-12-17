/**
 * The user's own data, kept on the phone in user.db: saved articles, reading
 * history, pinned games and settings. Separate from the game bundles, which
 * are replaced whenever new data ships.
 */
import type { BindValue } from './db';

export interface UserDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: BindValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: BindValue[]): Promise<T | null>;
}

/** Each entry upgrades the schema by one version (PRAGMA user_version). */
const MIGRATIONS = [
  `CREATE TABLE saved (
     game_id TEXT NOT NULL,
     item_id TEXT NOT NULL,
     saved_at INTEGER NOT NULL,
     PRIMARY KEY (game_id, item_id)
   );
   CREATE TABLE history (
     game_id TEXT NOT NULL,
     item_id TEXT NOT NULL,
     read_at INTEGER NOT NULL,
     PRIMARY KEY (game_id, item_id)
   );
   CREATE INDEX history_read_at ON history(read_at DESC);
   CREATE TABLE pinned_games (
     game_id TEXT PRIMARY KEY,
     pinned_at INTEGER NOT NULL
   );
   CREATE TABLE settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );`,
];

/** How many history entries to keep. */
const HISTORY_LIMIT = 200;

export async function migrateUserDb(db: UserDb): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.execAsync(
      `BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`,
    );
    version++;
  }
}

export interface ItemRef {
  gameId: string;
  itemId: string;
}

export interface SavedEntry extends ItemRef {
  savedAt: number;
}

export interface HistoryEntry extends ItemRef {
  readAt: number;
}

export async function isSaved(db: UserDb, ref: ItemRef): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM saved WHERE game_id = ? AND item_id = ?',
    [ref.gameId, ref.itemId],
  );
  return (row?.n ?? 0) > 0;
}

export async function setSaved(
  db: UserDb,
  ref: ItemRef,
  saved: boolean,
  now = Date.now(),
): Promise<void> {
  if (saved) {
    await db.runAsync(
      'INSERT OR REPLACE INTO saved (game_id, item_id, saved_at) VALUES (?, ?, ?)',
      [ref.gameId, ref.itemId, now],
    );
  } else {
    await db.runAsync('DELETE FROM saved WHERE game_id = ? AND item_id = ?', [
      ref.gameId,
      ref.itemId,
    ]);
  }
}

export async function listSaved(db: UserDb, gameId?: string): Promise<SavedEntry[]> {
  const rows = await db.getAllAsync<{ game_id: string; item_id: string; saved_at: number }>(
    gameId
      ? 'SELECT * FROM saved WHERE game_id = ? ORDER BY saved_at DESC'
      : 'SELECT * FROM saved ORDER BY saved_at DESC',
    gameId ? [gameId] : [],
  );
  return rows.map((r) => ({ gameId: r.game_id, itemId: r.item_id, savedAt: r.saved_at }));
}

export async function recordRead(db: UserDb, ref: ItemRef, now = Date.now()): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO history (game_id, item_id, read_at) VALUES (?, ?, ?)', [
    ref.gameId,
    ref.itemId,
    now,
  ]);
  await db.runAsync(
    `DELETE FROM history WHERE rowid NOT IN (SELECT rowid FROM history ORDER BY read_at DESC LIMIT ?)`,
    [HISTORY_LIMIT],
  );
}

export async function listRecent(db: UserDb, limit = 10, gameId?: string): Promise<HistoryEntry[]> {
  const rows = await db.getAllAsync<{ game_id: string; item_id: string; read_at: number }>(
    gameId
      ? 'SELECT * FROM history WHERE game_id = ? ORDER BY read_at DESC LIMIT ?'
      : 'SELECT * FROM history ORDER BY read_at DESC LIMIT ?',
    gameId ? [gameId, limit] : [limit],
  );
  return rows.map((r) => ({ gameId: r.game_id, itemId: r.item_id, readAt: r.read_at }));
}

export async function clearHistory(db: UserDb): Promise<void> {
  await db.runAsync('DELETE FROM history', []);
}

export async function listPinnedGames(db: UserDb): Promise<string[]> {
  const rows = await db.getAllAsync<{ game_id: string }>(
    'SELECT game_id FROM pinned_games ORDER BY pinned_at',
    [],
  );
  return rows.map((r) => r.game_id);
}

export async function setPinned(
  db: UserDb,
  gameId: string,
  pinned: boolean,
  now = Date.now(),
): Promise<void> {
  if (pinned) {
    await db.runAsync('INSERT OR IGNORE INTO pinned_games (game_id, pinned_at) VALUES (?, ?)', [
      gameId,
      now,
    ]);
  } else {
    await db.runAsync('DELETE FROM pinned_games WHERE game_id = ?', [gameId]);
  }
}

export async function getSetting(db: UserDb, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(db: UserDb, key: string, value: string): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

/** Pins every game the first time the app runs, so Home starts with them. */
export async function initPins(db: UserDb, gameIds: string[]): Promise<void> {
  if ((await getSetting(db, 'pins_initialized')) !== null) return;
  for (const [i, id] of gameIds.entries()) await setPinned(db, id, true, i);
  await setSetting(db, 'pins_initialized', '1');
}
