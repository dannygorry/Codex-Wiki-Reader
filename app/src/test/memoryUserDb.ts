import { DatabaseSync } from 'node:sqlite';
import type { BindValue } from '../data/db';
import type { UserDb } from '../data/userRepo';

/** An in-memory user database for tests. */
export function memoryUserDb(): UserDb {
  const db = new DatabaseSync(':memory:');
  const plain = (row: unknown) => ({ ...(row as object) });
  return {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, params: BindValue[]) {
      return db.prepare(sql).run(...params);
    },
    async getAllAsync<T>(sql: string, params: BindValue[]) {
      return db
        .prepare(sql)
        .all(...params)
        .map(plain) as T[];
    },
    async getFirstAsync<T>(sql: string, params: BindValue[]) {
      const row = db.prepare(sql).get(...params);
      return row ? (plain(row) as T) : null;
    },
  };
}
