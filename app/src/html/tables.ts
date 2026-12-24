import type { HtmlElement, HtmlNode } from './parse';

/** Narrowest a grid column may get before the table is laid out another way. */
export const GRID_COL_MIN = 96;
/** Cell text longer than this gets a whole tile row to itself. */
const WIDE_TEXT = 48;

export interface Cell {
  el: HtmlElement;
  th: boolean;
  span: number;
  text: string;
}

export interface CardField {
  label: string;
  cell: Cell;
}

/** Consecutive rows that share their first cell, shown as one card under that cell. */
export interface CardGroup {
  title: Cell | null;
  entries: CardField[][];
}

export type TileRow =
  { kind: 'title'; cell: Cell } | { kind: 'tiles'; cells: { cell: Cell; wide: boolean }[] };

/**
 * How a wiki table is shown on a narrow screen, so nothing scrolls sideways:
 * - `grid`: it fits, so it stays a table with columns that share the width.
 * - `cards`: a data table with a header row; each row becomes a card of label and value lines.
 * - `tiles`: any other wide table (crafting costs, ability boxes); cells wrap as tiles.
 * - `hidden`: tables with nothing to read in the app (translation lists, empty calculators).
 */
export type TableModel =
  | { kind: 'hidden' }
  | { kind: 'grid'; rows: Cell[][]; cols: number }
  | { kind: 'cards'; groups: CardGroup[] }
  | { kind: 'tiles'; rows: TileRow[] };

export function textOf(node: HtmlNode): string {
  if (node.type === 'text') return node.text;
  if (node.tag === 'br') return '\n';
  return node.children.map(textOf).join('').trim();
}

function rowsOf(table: HtmlElement): HtmlElement[] {
  const rows: HtmlElement[] = [];
  for (const c of table.children) {
    if (c.type !== 'element') continue;
    if (c.tag === 'tr') rows.push(c);
    else if (['thead', 'tbody', 'tfoot'].includes(c.tag)) rows.push(...rowsOf(c));
  }
  return rows;
}

function cellsOf(row: HtmlElement): Cell[] {
  return row.children
    .filter((c): c is HtmlElement => c.type === 'element' && (c.tag === 'td' || c.tag === 'th'))
    .map((el) => ({
      el,
      th: el.tag === 'th',
      span: Math.max(1, Number(el.attrs.colspan) || 1),
      text: textOf(el).replace(/\s+/g, ' ').trim(),
    }));
}

/** Body rows with `rowspan` cells repeated into the rows below, so columns line up. */
function fillRowspans(rows: HtmlElement[]): Cell[][] {
  const pending: { col: number; cell: Cell; left: number }[] = [];
  return rows.map((row) => {
    const out: Cell[] = [];
    const cells = cellsOf(row);
    let col = 0;
    const takePending = () => {
      for (let p = pending.find((x) => x.col === col); p; p = pending.find((x) => x.col === col)) {
        out.push(p.cell);
        col += p.cell.span;
        p.left -= 1;
        if (p.left === 0) pending.splice(pending.indexOf(p), 1);
      }
    };
    for (const cell of cells) {
      takePending();
      const rowspan = Number(cell.el.attrs.rowspan) || 1;
      if (rowspan > 1) pending.push({ col, cell, left: rowspan - 1 });
      out.push(cell);
      col += cell.span;
    }
    takePending();
    return out;
  });
}

const width = (row: Cell[]) => row.reduce((n, c) => n + c.span, 0);

/** Label cells ("Strength:", "Seeking Shuriken?") with no values: a calculator without its inputs. */
function isEmptyForm(rows: Cell[][]): boolean {
  const label = (c: Cell) => /[:?]$/.test(c.text);
  const tds = rows.flat().filter((c) => !c.th);
  return tds.some(label) && tds.every((c) => label(c) || (c.text === '' && !hasImage(c.el)));
}

export function layoutTable(table: HtmlElement, maxWidth: number): TableModel {
  const raw = rowsOf(table).filter((r) => cellsOf(r).length);
  const plain = raw.map(cellsOf);
  if (!plain.length) return { kind: 'hidden' };
  const head = plain[0]!;
  if (head[0]?.text === 'Language' && head.some((c) => c.text === 'Official Translation'))
    return { kind: 'hidden' };
  if (isEmptyForm(plain)) return { kind: 'hidden' };

  const cols = Math.max(1, ...plain.map(width));
  if (cols * GRID_COL_MIN <= maxWidth) return { kind: 'grid', rows: plain, cols };

  const isHeader = head.length >= 2 && head.every((c) => c.th && c.span === 1);
  if (isHeader) {
    const body = fillRowspans(raw.slice(1));
    if (body.every((r) => width(r) === head.length))
      return { kind: 'cards', groups: cards(head, body) };
  }
  return { kind: 'tiles', rows: tiles(plain, cols) };
}

function cards(head: Cell[], body: Cell[][]): CardGroup[] {
  const groups: CardGroup[] = [];
  for (const row of body) {
    const [first, ...rest] = row;
    const fields = rest
      .map((cell, i) => ({ label: head[i + 1]!.text, cell }))
      .filter((f) => f.cell.text !== '');
    const last = groups[groups.length - 1];
    if (last && first && last.title?.text === titleCell(first).text) last.entries.push(fields);
    else groups.push({ title: first && first.text ? titleCell(first) : null, entries: [fields] });
  }
  return groups;
}

/** Icons the sync turned into their names can repeat the next word ("Neuroptics Neuroptics Blueprint"). */
function titleCell(cell: Cell): Cell {
  return { ...cell, text: cell.text.replace(/^(\S+) \1\b/, '$1') };
}

function tiles(rows: Cell[][], cols: number): TileRow[] {
  const out: TileRow[] = [];
  for (const row of rows) {
    const cells = row.filter((c) => c.text !== '' || hasImage(c.el));
    if (!cells.length) continue;
    // A lone cell across the table, or a header cell, reads as a title for the tiles below.
    if (
      cells.length === 1 &&
      (cells[0]!.th || cells[0]!.span >= cols) &&
      cells[0]!.text.length <= WIDE_TEXT
    ) {
      out.push({ kind: 'title', cell: cells[0]! });
      continue;
    }
    out.push({
      kind: 'tiles',
      cells: cells.map((cell) => ({
        cell,
        wide: cells.length === 1 || cell.text.length > WIDE_TEXT,
      })),
    });
  }
  return out;
}

function hasImage(node: HtmlNode): boolean {
  return node.type === 'element' && (node.tag === 'img' || node.children.some(hasImage));
}
