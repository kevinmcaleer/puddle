// The values list: a column's distinct values with their counts, the likely misspellings among them, and the steps
// that change every cell holding a value or fold one spelling into another.
import { nearDuplicates } from '../analysis/similar';
import type { ColumnSchema, Step } from '../model';
import { holdsReplacement } from '../steps';
import { make, type FixContext } from './fixes';

export interface ColumnValue {
  /** The value as text; null is empty. */
  value: string | null;
  count: number;
}

export interface ColumnValues {
  values: ColumnValue[];
  /** How many distinct values the column has, which can be more than were read. */
  distinct: number;
}

/** Read compileColumnValues' rows. */
export function readColumnValues(rows: Record<string, unknown>[]): ColumnValues {
  return { values: rows.map((r) => ({ value: r.v == null ? null : String(r.v), count: Number(r.n) })), distinct: Number(rows[0]?.ways ?? 0) };
}

export interface Merge {
  /** The rarer spelling, the cells that have it, and the commoner value it was probably meant to be. */
  from: string;
  count: number;
  into: string;
}

/** How a value reads once capitals and stray spaces are set aside. */
const plain = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Values that are probably one value written more than one way, each a rarer spelling to fold into a commoner one:
 * first the spellings that differ only in capitals or spaces (into the commonest of them, tidied), then likely misspellings
 * (see nearDuplicates).
 */
export function similarValues(values: ColumnValue[]): Merge[] {
  const counts = values.flatMap((v) => (v.value == null || v.value.trim() === '' ? [] : [{ value: v.value, count: v.count }]));
  const groups = new Map<string, typeof counts>();
  for (const c of counts) groups.set(plain(c.value), [...(groups.get(plain(c.value)) ?? []), c]);
  const variants: Merge[] = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));
    // Into the commonest spelling, without its stray spaces: a tidy value, even when no cell has it yet.
    const into = sorted[0]!.value.trim().replace(/\s+/g, ' ');
    if (sorted.length < 2) continue;
    for (const r of sorted) if (r.value !== into) variants.push({ from: r.value, count: r.count, into });
  }
  return [...variants, ...nearDuplicates(counts).map((d) => ({ from: d.value, count: d.count, into: d.target }))];
}

/**
 * The step that changes every cell of `column` holding exactly `from` (null: every empty cell) to `to`; an empty
 * `to` empties the cells. The column becomes text when it can't hold the new value as it is.
 */
export function replaceStep(ctx: FixContext, column: ColumnSchema, from: string | null, to: string): Step {
  return make('replaceValues', { ...ctx, columns: [column.name] }, {
    columns: [column.name],
    match: from == null ? 'null' : 'value',
    find: from ?? '',
    replace: to,
    replaceWithNull: to === '',
    matchCase: true,
    toText: to !== '' && !holdsReplacement(column.type, to),
  });
}
