// A column worked out from examples is a list of pieces: text written out, or part of a column's value. This runs the
// pieces on one row in the browser, as src/compiler/steps/examples.ts runs them in DuckDB, and says them in words.
import type { ExamplePart, ExamplePick } from '../compiler';

export type Row = Record<string, string | null>;

const chars = (s: string) => Array.from(s);
const title = (s: string) =>
  s
    .split(' ')
    .map((w) => {
      const [first = '', ...rest] = chars(w);
      return first.toUpperCase() + rest.join('').toLowerCase();
    })
    .join(' ');

/** A value cut at a separator. Words are cut at runs of spaces, so two spaces between names don't make an empty word. */
export const splitBy = (value: string, by: string): string[] => (by === ' ' ? value.split(/ +/) : value.split(by));

/** What a pick takes from a row; empty when the row has nothing there. */
export function runPick(p: ExamplePick, row: Row): string {
  const raw = row[p.column];
  if (raw == null) return '';
  let v: string | undefined = raw.replace(/^ +| +$/g, '');
  if (p.token) {
    const pieces: string[] = splitBy(v, p.token.by);
    v = p.token.index > 0 ? pieces[p.token.index - 1] : pieces[pieces.length + p.token.index];
    if (v == null) return '';
  }
  if (p.chars) {
    const c = chars(v);
    v = (p.chars.from === 'start' ? c.slice(0, p.chars.count) : c.slice(Math.max(0, c.length - p.chars.count))).join('');
  }
  if (p.case === 'upper') v = v.toUpperCase();
  if (p.case === 'lower') v = v.toLowerCase();
  if (p.case === 'title') v = title(v);
  return v;
}

/** The new column's value for a row: null (empty) when nothing came of the pieces. */
export function runParts(parts: ExamplePart[], row: Row): string | null {
  const out = parts.map((p) => ('text' in p ? p.text : runPick(p, row))).join('');
  return out === '' ? null : out;
}

const SEPARATORS: Record<string, string> = { ' ': 'word', ',': 'piece between commas', '-': 'piece between hyphens', '/': 'piece between slashes', '.': 'piece between full stops', '@': 'piece around @', _: 'piece between underscores', ':': 'piece between colons', ';': 'piece between semicolons' };
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];

function tokenWords(by: string, index: number): string {
  const what = SEPARATORS[by] ?? `piece between “${by}”`;
  if (index === -1) return `last ${what}`;
  if (index < 0) return `${what} ${-index} from the end`;
  return `${ORDINALS[index - 1] ?? `${index}th`} ${what}`;
}

/** One piece in words: “first word of name, in capitals”. */
export function describePart(p: ExamplePart): string {
  if ('text' in p) return p.text === ' ' ? 'a space' : `“${p.text}”`;
  const n = p.chars?.count ?? 0;
  const few = p.chars ? `${p.chars.from === 'start' ? 'first' : 'last'} ${n === 1 ? 'character' : `${n} characters`} of ` : '';
  const where = p.token ? `${few ? 'the ' : ''}${tokenWords(p.token.by, p.token.index)} of ${p.column}` : p.column;
  const cased = p.case === 'upper' ? ', in capitals' : p.case === 'lower' ? ', in lower case' : p.case === 'title' ? ', with a capital on each word' : '';
  return `${few}${where}${cased}`;
}

/** The pieces in the order they are joined. */
export const describeParts = (parts: ExamplePart[]): string[] => parts.map(describePart);
