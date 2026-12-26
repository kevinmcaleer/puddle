// What a step that hasn't been applied yet would change: the old and new value of each cell it alters, most common
// first, and how many rows it leaves. The caller builds a project with the step in, keeping each column's old values
// in a copy beside it (see src/quickfix/preview.ts); this compares the two.
import type { Project } from '../model';
import { compile, type Target } from './compile';
import { ident, list, num } from './sql';

/** How many of a column's distinct values the values list reads. */
export const COLUMN_VALUES_LIMIT = 200;

/** A column after the step, and the copy of it taken before. */
export interface ChangePair {
  before: string;
  after: string;
}

/** How many of the commonest changes are read for the preview. */
export const CHANGE_SAMPLE = 8;

/**
 * One row per distinct change, commonest first: `col` (the pair's position), `before`, `after` (as text, null for
 * empty), `n` cells changed that way, and on every row `cells`, all the cells that change, and `ways`, the number of
 * distinct changes. No rows when nothing changes.
 */
export function compileChangePreview(project: Project, target: Target, pairs: ChangePair[], limit = CHANGE_SAMPLE): string {
  if (!pairs.length) throw new RangeError('No columns to compare.');
  const text = (c: string) => `CAST(${ident(c)} AS VARCHAR)`;
  const each = pairs.map(
    (p, i) => `SELECT ${num(i)} AS col, ${text(p.before)} AS before, ${text(p.after)} AS after, count(*) AS n FROM __puddle_preview WHERE ${text(p.before)} IS DISTINCT FROM ${text(p.after)} GROUP BY ALL`,
  );
  return `WITH __puddle_preview AS (SELECT * FROM (${compile(project, target).sql}))
SELECT col, before, after, CAST(n AS BIGINT) AS n, CAST(sum(n) OVER () AS BIGINT) AS cells, CAST(count(*) OVER () AS BIGINT) AS ways
FROM (${each.join(' UNION ALL ')})
ORDER BY n DESC, col, before NULLS FIRST
LIMIT ${num(limit)}`;
}

/** The rows before a step and after it, as `before` and `after`. */
export function compileRowChange(project: Project, before: Target, after: Target): string {
  return `SELECT (SELECT count(*) FROM (${compile(project, before).sql})) AS before, (SELECT count(*) FROM (${compile(project, after).sql})) AS after`;
}

/**
 * A column's distinct values exactly as they are, as text (`v`, null for empty), with how many rows have each (`n`),
 * the commonest first, and on every row `ways`, the number of distinct values. Unlike the analysis's value counts
 * nothing is trimmed: these are the values a Replace values step has to match.
 */
export function compileColumnValues(project: Project, target: Target, column: string, limit = COLUMN_VALUES_LIMIT): string {
  const v = `CAST(${ident(column)} AS VARCHAR)`;
  return `SELECT v, CAST(n AS BIGINT) AS n, CAST(count(*) OVER () AS BIGINT) AS ways FROM (SELECT ${v} AS v, count(*) AS n FROM (${compile(project, target).sql}) GROUP BY 1) ORDER BY n DESC, v NULLS FIRST LIMIT ${num(limit)}`;
}

/** How many rows the examples editor reads to offer for an example. */
export const EXAMPLE_ROWS = 8;

/** The first rows of the data at `target` with every column as text: what a column from examples is worked out from. */
export function compileExampleRows(project: Project, target: Target, columns: string[], limit = EXAMPLE_ROWS): string {
  return `SELECT ${list(columns.map((c) => `CAST(${ident(c)} AS VARCHAR) AS ${ident(c)}`))} FROM (${compile(project, target).sql}) LIMIT ${num(limit)}`;
}
