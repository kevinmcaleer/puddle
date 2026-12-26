// The settings side of a column from examples: which rows are offered, and what typing a result for one does.
import type { Example, ExamplePart } from '../compiler';
import { describeParts, runParts, type Row } from './program';
import { synthesise } from './synthesise';

export const sameRow = (a: Row, b: Row) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && a[k] === b[k]);
};

export interface ExampleLine {
  row: Row;
  /** What the user typed for the row, if anything. */
  want: string;
  /** What the pieces worked out so far give the row. */
  made: string | null;
  /** The row is no longer among the first rows of the data: its example is kept until it is cleared. */
  kept: boolean;
}

/** The rows to show: the first rows of the data, and before them any example whose row is not among those now. */
export function exampleLines(examples: Example[], parts: ExamplePart[], rows: Row[]): ExampleLine[] {
  const line = (row: Row, kept: boolean): ExampleLine => ({ row, want: examples.find((e) => sameRow(e.from, row))?.want ?? '', made: runParts(parts, row), kept });
  const gone = examples.filter((e) => !rows.some((r) => sameRow(r, e.from)));
  return [...gone.map((e) => line(e.from, true)), ...rows.map((r) => line(r, false))];
}

/** The examples with the result for `row` set (cleared when blank), and the pieces they come to: none when nothing explains them. */
export function setExample(examples: Example[], row: Row, want: string): { examples: Example[]; parts: ExamplePart[] } {
  const others = examples.filter((e) => !sameRow(e.from, row));
  const next = want === '' ? others : [...others, { from: row, want }];
  return { examples: next, parts: synthesise(next) ?? [] };
}

/** A row in a few words: the values of the columns to show, or of its first columns. */
export function rowSummary(row: Row, show: string[]): string {
  const columns = show.filter((c) => c in row);
  const from = columns.length ? columns : Object.keys(row).slice(0, 3);
  return from.map((c) => row[c] ?? 'empty').join(' · ');
}

/** What the settings say under the examples. */
export function examplesStatus(examples: Example[], parts: ExamplePart[]): { tone: 'hint' | 'ok' | 'warn'; text: string } {
  if (!examples.length) return { tone: 'hint', text: 'Type the value you want for a row or two. Puddle works out the rest, and the new column fills in the table.' };
  if (!parts.length) return { tone: 'warn', text: 'Puddle can’t see how to get that from the row. Check the examples, or type one for another row.' };
  return { tone: 'ok', text: `Built from ${describeParts(parts).join(', then ')}.` };
}
