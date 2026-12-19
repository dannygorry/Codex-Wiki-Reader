import { Platform } from 'react-native';
import { queued, queuedDb } from './webQueue';

const realOS = Platform.OS;

function setOS(os: typeof Platform.OS) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
}

/** A promise with its resolve function, to control when a task finishes. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

afterEach(() => setOS(realOS));

describe('on web', () => {
  beforeEach(() => setOS('web'));

  it('runs tasks one at a time, in order', async () => {
    const log: string[] = [];
    const first = deferred();
    const a = queued(async () => {
      log.push('a start');
      await first.promise;
      log.push('a end');
    });
    const b = queued(async () => {
      log.push('b');
    });
    await Promise.resolve();
    expect(log).toEqual(['a start']);
    first.resolve();
    await Promise.all([a, b]);
    expect(log).toEqual(['a start', 'a end', 'b']);
  });

  it('keeps going after a task fails', async () => {
    const failed = queued(() => Promise.reject(new Error('boom')));
    const next = queued(async () => 'ok');
    await expect(failed).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });

  it('queues only async methods and leaves other properties alone', async () => {
    const db = {
      name: 'x',
      closeSync: () => 'sync',
      getAllAsync: async (sql: string) => [sql],
    };
    const wrapped = queuedDb(db);
    expect(wrapped).not.toBe(db);
    expect(wrapped.name).toBe('x');
    expect(wrapped.closeSync).toBe(db.closeSync);
    await expect(wrapped.getAllAsync('SELECT 1')).resolves.toEqual(['SELECT 1']);
  });

  it('refuses transactions and prepared statements instead of hanging', async () => {
    const run = jest.fn();
    const db = {
      withTransactionAsync: run,
      withExclusiveTransactionAsync: run,
      prepareAsync: run,
    };
    const wrapped = queuedDb(db);
    await expect(wrapped.withTransactionAsync()).rejects.toThrow('not supported on web');
    await expect(wrapped.withExclusiveTransactionAsync()).rejects.toThrow('not supported on web');
    await expect(wrapped.prepareAsync()).rejects.toThrow('not supported on web');
    expect(run).not.toHaveBeenCalled();
  });
});

describe('on native', () => {
  beforeEach(() => setOS('android'));

  it('returns the same database', () => {
    const db = { getAllAsync: async () => [] };
    expect(queuedDb(db)).toBe(db);
  });

  it('runs tasks straight away, without waiting for earlier ones', async () => {
    const log: string[] = [];
    const never = deferred();
    void queued(async () => {
      await never.promise;
    });
    await queued(async () => {
      log.push('ran');
    });
    expect(log).toEqual(['ran']);
  });
});
