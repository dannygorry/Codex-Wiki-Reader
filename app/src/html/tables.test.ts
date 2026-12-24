import { parseHtml, type HtmlElement } from './parse';
import { layoutTable } from './tables';

const table = (html: string) => parseHtml(html)[0] as HtmlElement;
const PHONE = 334;

describe('layoutTable', () => {
  it('keeps a table that fits as a grid', () => {
    const model = layoutTable(
      table('<table><tr><th>Health</th></tr><tr><td>270</td></tr></table>'),
      PHONE,
    );
    expect(model).toMatchObject({ kind: 'grid', cols: 1 });
  });

  it('turns a wide data table into cards grouped by their first cell', () => {
    const model = layoutTable(
      table(
        '<table><tr><th>Item</th><th>Source</th><th>Chance</th><th>Expected</th></tr>' +
          '<tr><td>Neuroptics</td><td>Neptune Defense</td><td>12.50%</td><td>~ 8</td></tr>' +
          '<tr><td>Neuroptics</td><td>Neptune Volatile</td><td>4.71%</td><td></td></tr>' +
          '<tr><td>Chassis</td><td>Pluto Defense</td><td>13.33%</td><td>~ 7</td></tr></table>',
      ),
      PHONE,
    );
    expect(model.kind).toBe('cards');
    if (model.kind !== 'cards') return;
    expect(model.groups.map((g) => g.title?.text)).toEqual(['Neuroptics', 'Chassis']);
    expect(model.groups[0]!.entries).toHaveLength(2);
    // Empty cells are left out.
    expect(model.groups[0]!.entries[1]!.map((f) => f.label)).toEqual(['Source', 'Chance']);
  });

  it('repeats rowspan cells so card fields line up', () => {
    const model = layoutTable(
      table(
        '<table><tr><th>A</th><th>B</th><th>C</th><th>D</th></tr>' +
          '<tr><td rowspan="2">x</td><td>1</td><td>2</td><td>3</td></tr>' +
          '<tr><td>4</td><td>5</td><td>6</td></tr></table>',
      ),
      PHONE,
    );
    expect(model.kind).toBe('cards');
    if (model.kind !== 'cards') return;
    expect(model.groups).toHaveLength(1);
    expect(model.groups[0]!.entries[1]!.map((f) => f.cell.text)).toEqual(['4', '5', '6']);
  });

  it('turns other wide tables into tiles under their titles', () => {
    const model = layoutTable(
      table(
        '<table><tr><th colspan="5">Manufacturing Requirements</th></tr>' +
          '<tr><td><b>Credits</b><br>25,000</td><td>Neuroptics 1</td><td>Chassis 1</td><td>Systems 1</td><td>Time: 3 Day(s)</td></tr></table>',
      ),
      PHONE,
    );
    expect(model.kind).toBe('tiles');
    if (model.kind !== 'tiles') return;
    expect(model.rows[0]).toMatchObject({ kind: 'title' });
    expect(model.rows[1]).toMatchObject({ kind: 'tiles' });
  });

  it('hides translation lists and calculators without inputs', () => {
    expect(
      layoutTable(
        table(
          '<table><tr><th>Language</th><th>Official Translation</th></tr><tr><td>German</td><td>Klinge</td></tr></table>',
        ),
        PHONE,
      ).kind,
    ).toBe('hidden');
    expect(
      layoutTable(
        table(
          '<table><tr><th colspan="2">Shuriken</th></tr><tr><td>Slash damage:</td><td></td></tr></table>',
        ),
        PHONE,
      ).kind,
    ).toBe('hidden');
  });
});
