import { z } from 'zod';
import { ident, num, str } from '../sql';
import { defineStep } from './registry';

/** Where a piece of a column's text is cut out: the n-th piece between separators (negative counts from the end). */
const Token = z.object({ by: z.string().min(1), index: z.number().int().refine((n) => n !== 0, 'count pieces from 1, or from -1 at the end') });
/** The first or last few characters. */
const Chars = z.object({ from: z.enum(['start', 'end']), count: z.number().int().min(1) });

/** A piece of the new value taken from a column: all of it, or one piece of it, or a few characters of either. */
const Pick = z.object({ column: z.string().min(1), token: Token.optional(), chars: Chars.optional(), case: z.enum(['upper', 'lower', 'title']).optional() });
/** Text written out as it is, such as the space between two names. */
const Text = z.object({ text: z.string().min(1) });

export const ExamplePart = z.union([Text, Pick]);
export type ExamplePart = z.infer<typeof ExamplePart>;
export type ExamplePick = z.infer<typeof Pick>;

/** A row the user gave a result for: the row's values as text when they did, and what they typed. */
export const Example = z.object({ from: z.record(z.string(), z.string().nullable()), want: z.string() });
export type Example = z.infer<typeof Example>;

// The pieces as src/examples/program.ts runs them on a row in the browser: the two must agree.
const TITLE = (c: string) => `list_aggr(list_transform(string_split(${c}, ' '), w -> upper(left(w, 1)) || lower(substr(w, 2))), 'string_agg', ' ')`;

function pickSql(p: ExamplePick): string {
  let v = `trim(CAST(${ident(p.column)} AS VARCHAR))`;
  // Words are cut at runs of spaces, so two spaces between names don't make an empty word.
  if (p.token) v = `list_extract(${p.token.by === ' ' ? `string_split_regex(${v}, ' +')` : `string_split(${v}, ${str(p.token.by)})`}, ${num(p.token.index)})`;
  if (p.chars) v = `${p.chars.from === 'start' ? 'left' : 'right'}(${v}, ${num(p.chars.count)})`;
  if (p.case === 'upper' || p.case === 'lower') v = `${p.case}(${v})`;
  if (p.case === 'title') v = TITLE(v);
  return `coalesce(${v}, '')`;
}

/** The new column's value as a DuckDB expression: the pieces joined, empty when nothing came of them. */
export function examplePartsSql(parts: ExamplePart[]): string {
  if (!parts.length) return 'CAST(NULL AS VARCHAR)';
  return `nullif(concat(${parts.map((p) => ('text' in p ? str(p.text) : pickSql(p))).join(', ')}), '')`;
}

export const columnFromExamples = defineStep({
  type: 'columnFromExamples',
  params: z.object({
    name: z.string().trim().min(1, 'name the column'),
    /** The columns shown beside each row in the settings: the ones selected when the step was added. */
    show: z.array(z.string()).default([]),
    /** What the user typed, kept so the examples can be changed later. */
    examples: z.array(Example).default([]),
    /** What Puddle worked out from them; none yet leaves the column empty. */
    parts: z.array(ExamplePart).default([]),
  }),
  label: (p) => `Added ${p.name} from examples`,
  compile: (p, { input }) => `SELECT *, ${examplePartsSql(p.parts)} AS ${ident(p.name)} FROM ${input}`,
});
