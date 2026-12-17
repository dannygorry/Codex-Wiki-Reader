import Database from 'better-sqlite3';
import path from 'node:path';
import type { BindValue, Db } from '../data/db';

/** Opens the committed sample bundle with better-sqlite3, behind the app's Db interface. */
export function openSampleDb(): Db & { close: () => void } {
  const file = path.join(__dirname, '..', '..', 'assets', 'bundles', 'warframe.sample.db');
  const db = new Database(file, { readonly: true });
  return {
    async getAllAsync<T>(sql: string, params: BindValue[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async getFirstAsync<T>(sql: string, params: BindValue[] = []) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    close: () => db.close(),
  };
}
