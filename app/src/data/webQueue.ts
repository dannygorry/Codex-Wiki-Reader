import { Platform } from 'react-native';

/**
 * On web, expo-sqlite runs SQLite in a worker that does not cope with calls
 * overlapping: databases opened at the same moment share a connection, and
 * queries started together can hang. So on web every database call waits for
 * the one before it. Native platforms run calls as before.
 */
let tail: Promise<unknown> = Promise.resolve();

/** Runs `task` after every earlier queued task has finished (web only). */
export function queued<T>(task: () => Promise<T>): Promise<T> {
  if (Platform.OS !== 'web') return task();
  const run = tail.then(task, task);
  tail = run.catch(() => undefined);
  return run;
}

/**
 * Calls the queue cannot support. A transaction callback runs queries that
 * would wait behind the transaction itself, so it never finishes; prepared
 * statements run outside the wrapper, so they would skip the queue.
 */
const UNSUPPORTED = /^(with\w*TransactionAsync|prepareAsync)$/;

/** Wraps a database so each of its async calls goes through `queued`. */
export function queuedDb<T extends object>(db: T): T {
  if (Platform.OS !== 'web') return db;
  return new Proxy(db, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function' || typeof prop !== 'string' || !prop.endsWith('Async')) {
        return value;
      }
      if (UNSUPPORTED.test(prop)) {
        return () =>
          Promise.reject(
            new Error(
              `${prop} is not supported on web: the database queue would hang or be skipped`,
            ),
          );
      }
      return (...args: unknown[]) =>
        queued(() => (value as (...a: unknown[]) => Promise<unknown>).apply(target, args));
    },
  });
}
