import { memoryUserDb } from '../test/memoryUserDb';
import {
  getSetting,
  initPins,
  isSaved,
  listPinnedGames,
  listRecent,
  listSaved,
  migrateUserDb,
  recordRead,
  setPinned,
  setSaved,
  setSetting,
} from './userRepo';

async function freshDb() {
  const db = memoryUserDb();
  await migrateUserDb(db);
  return db;
}

const exc = { gameId: 'warframe', itemId: '/Lotus/Powersuits/Excalibur/Excalibur' };
const mag = { gameId: 'warframe', itemId: '/Lotus/Powersuits/Mag/Mag' };

describe('user data', () => {
  it('migrates once and can run again safely', async () => {
    const db = await freshDb();
    await migrateUserDb(db);
    expect(await db.getFirstAsync('PRAGMA user_version', [])).toEqual({ user_version: 1 });
  });

  it('saves and unsaves items, newest first', async () => {
    const db = await freshDb();
    await setSaved(db, exc, true, 1);
    await setSaved(db, mag, true, 2);
    expect(await isSaved(db, exc)).toBe(true);
    expect((await listSaved(db, 'warframe')).map((s) => s.itemId)).toEqual([
      mag.itemId,
      exc.itemId,
    ]);
    await setSaved(db, exc, false);
    expect(await isSaved(db, exc)).toBe(false);
    expect(await listSaved(db)).toHaveLength(1);
  });

  it('keeps one history entry per item, most recent first', async () => {
    const db = await freshDb();
    await recordRead(db, exc, 1);
    await recordRead(db, mag, 2);
    await recordRead(db, exc, 3);
    expect((await listRecent(db)).map((h) => [h.itemId, h.readAt])).toEqual([
      [exc.itemId, 3],
      [mag.itemId, 2],
    ]);
  });

  it('pins every game on first run only', async () => {
    const db = await freshDb();
    await initPins(db, ['warframe', 'other']);
    expect(await listPinnedGames(db)).toEqual(['warframe', 'other']);
    await setPinned(db, 'other', false);
    await initPins(db, ['warframe', 'other']);
    expect(await listPinnedGames(db)).toEqual(['warframe']);
  });

  it('stores settings', async () => {
    const db = await freshDb();
    expect(await getSetting(db, 'text_size')).toBeNull();
    await setSetting(db, 'text_size', '3');
    expect(await getSetting(db, 'text_size')).toBe('3');
  });
});
