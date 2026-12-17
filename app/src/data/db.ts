/**
 * The few database calls the app needs. expo-sqlite's SQLiteDatabase fits
 * this shape, and tests wrap better-sqlite3 in it to query real bundles.
 */
export type BindValue = string | number | null;

export interface Db {
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: BindValue[]): Promise<T | null>;
}
