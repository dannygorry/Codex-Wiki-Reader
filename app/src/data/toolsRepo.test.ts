import { openMemoryDb, openSampleDb } from '../test/sampleDb';
import { findItemsByName } from './toolsRepo';

describe('findItemsByName', () => {
  const db = openSampleDb();
  afterAll(() => db.close());

  it('lists prefix matches first, then names that contain the text', async () => {
    const names = (await findItemsByName(db, 'ton')).map((i) => i.name);
    expect(names).toEqual(['Braton', 'Braton Prime']); // contains "ton", no prefix match
    const prefix = (await findItemsByName(db, 'exc')).map((i) => i.name);
    expect(prefix).toEqual(['Excalibur', 'Excalibur Prime']);
    const mixed = (await findItemsByName(db, 'bra')).map((i) => i.name);
    expect(mixed).toEqual(['Braton', 'Braton Prime', 'Kuva Bramma']);
  });

  it('ignores case and surrounding spaces', async () => {
    expect((await findItemsByName(db, '  MAG ')).map((i) => i.name)).toEqual(['Mag']);
  });

  it('respects the limit and the category filter', async () => {
    expect(await findItemsByName(db, 'a', 2)).toHaveLength(2);
    const warframes = await findItemsByName(db, 'a', 20, ['warframes']);
    expect(warframes.map((i) => i.name).sort()).toEqual(['Excalibur', 'Excalibur Prime', 'Mag']);
    expect(await findItemsByName(db, 'exc', 20, [])).toEqual([]);
  });

  it('returns nothing for empty text', async () => {
    expect(await findItemsByName(db, '')).toEqual([]);
    expect(await findItemsByName(db, '   ')).toEqual([]);
  });

  it('treats % and _ as plain characters', async () => {
    expect(await findItemsByName(db, '%')).toEqual([]);
    expect(await findItemsByName(db, '_')).toEqual([]);
    const mem = openMemoryDb(`
      INSERT INTO games VALUES ('g','G','W','https://w','L','u',0,1);
      INSERT INTO categories VALUES ('c','g','C','gear',0,0);
      INSERT INTO items (id,game_id,category_id,name,type,mastery_req,max_rank,image_url,article_id,quick_facts,stats)
        VALUES ('1','g','c','100% Pure','T',NULL,NULL,NULL,NULL,'[]','{}'),
               ('2','g','c','Other','T',NULL,NULL,NULL,NULL,'[]','{}');`);
    expect((await findItemsByName(mem, '100%')).map((i) => i.name)).toEqual(['100% Pure']);
    mem.close();
  });
});
