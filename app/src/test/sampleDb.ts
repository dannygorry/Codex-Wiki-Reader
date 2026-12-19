import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BUNDLE_SCHEMA_SQL } from '@codex/shared';
import type { BindValue, Db } from '../data/db';

type TestDb = Db & { close: () => void };

/** Wraps Node's built-in SQLite in the app's Db interface. */
function asDb(db: DatabaseSync): TestDb {
  // node:sqlite returns null-prototype rows; copy them into plain objects for test assertions.
  const plain = (row: unknown) => ({ ...(row as object) });
  return {
    async getAllAsync<T>(sql: string, params: BindValue[] = []) {
      return db
        .prepare(sql)
        .all(...params)
        .map(plain) as T[];
    },
    async getFirstAsync<T>(sql: string, params: BindValue[] = []) {
      const row = db.prepare(sql).get(...params);
      return row ? (plain(row) as T) : null;
    },
    close: () => db.close(),
  };
}

/** Opens the committed sample bundle, read-only. */
export function openSampleDb(): TestDb {
  const file = path.join(__dirname, '..', '..', 'assets', 'bundles', 'warframe.sample.db');
  return asDb(new DatabaseSync(file, { readOnly: true }));
}

/** An empty in-memory bundle with the real schema; `seedSql` adds the rows a test needs. */
export function openMemoryDb(seedSql: string): TestDb {
  const db = new DatabaseSync(':memory:');
  db.exec(BUNDLE_SCHEMA_SQL);
  db.exec(seedSql);
  return asDb(db);
}
