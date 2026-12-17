import { openDatabaseAsync } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { GAME_IDS } from './bundles';
import { initPins, migrateUserDb, type UserDb } from './userRepo';
import { queued, queuedDb } from './webQueue';

interface UserData {
  db: UserDb | null;
  /** Bumped after every write, so screens reading user data refresh. */
  version: number;
  /** Runs a write, then refreshes readers. */
  write: (fn: (db: UserDb) => Promise<void>) => Promise<void>;
}

const UserDataContext = createContext<UserData>({ db: null, version: 0, write: async () => {} });

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<UserDb | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const opened = queuedDb(await queued(() => openDatabaseAsync('user.db')));
      await migrateUserDb(opened);
      await initPins(opened, GAME_IDS);
      if (!cancelled) setDb(opened);
    })().catch((err) => console.warn('Could not open user data', err));
    return () => {
      cancelled = true;
    };
  }, []);

  const write = useCallback(
    async (fn: (db: UserDb) => Promise<void>) => {
      if (!db) return;
      await fn(db);
      setVersion((v) => v + 1);
    },
    [db],
  );

  const value = useMemo(() => ({ db, version, write }), [db, version, write]);
  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}

export const useUserData = () => useContext(UserDataContext);
