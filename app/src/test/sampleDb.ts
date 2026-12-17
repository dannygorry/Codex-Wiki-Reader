import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { BindValue, Db } from '../data/db';

/** Opens the committed sample bundle with Node's built-in SQLite, behind the app's Db interface. */
export function openSampleDb(): Db & { close: () => void } {
  const file = path.join(__dirname, '..', '..', 'assets', 'bundles', 'warframe.sample.db');
  const db = new DatabaseSync(file, { readOnly: true });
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
