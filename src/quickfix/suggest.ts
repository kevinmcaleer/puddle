// What to offer for the selected columns: the fixes for what analysis found wrong in them first, each with how much it
// touches, then the everyday steps that fit the columns' type, a handful in all.
import { fixSteps, type Issue, type StepFix } from '../analysis/issues';
import { stepForm } from '../steps';
import type { ColumnKind } from '../ui';

export interface Suggestion {
  /** Names the suggestion: its step type and settings. */
  key: string;
  label: string;
  /** How many values it touches, when analysis counted them. */
  count?: number;
  /** The issues it fixes: applied as Fix all applies them, so they are marked fixed. */
  issues?: Issue[];
  /** Otherwise the quick fix to add (see QUICK_FIXES), with its option. */
  quickFix?: { id: string; option?: string };
}

export const MAX_SUGGESTIONS = 4;

/** Everyday steps by the kind of column, best first; they fill the places the issues leave. */
const USUAL: Record<'text' | 'other', Array<{ id: string; option?: string; label: string }>> = {
  text: [
    { id: 'trimWhitespace', label: 'Trim' },
    { id: 'changeCase', option: 'title', label: 'Title Case' },
    { id: 'emptyToNull', label: 'Empty to null' },
    { id: 'duplicateRows', label: 'Remove duplicates' },
  ],
  other: [{ id: 'duplicateRows', label: 'Remove duplicates' }],
};

const CASES: Record<string, string> = { upper: 'UPPER CASE', lower: 'lower case', title: 'Title Case', sentence: 'Sentence case' };

const labelOf = (fix: StepFix): string => {
  const mode = fix.type === 'changeCase' ? CASES[String(fix.params?.mode)] : undefined;
  return mode ?? stepForm(fix.type)?.title ?? fix.type;
};

/** Counts of values under mixed capitals and likely misspellings are of distinct values, not cells: left unsaid. */
const COUNTS_VALUES = new Set(['mixedCase', 'nearDuplicate', 'inconsistentShapes']);

/**
 * Up to four suggestions for the selected columns. Issues on those columns that a single step fixes come first,
 * the ones Fix all would apply before the ones it only suggests, one suggestion per step however many of the
 * columns need it; the usual steps for the columns' kind fill the rest, without the ones in `done`: step types
 * already applied to these columns, which there is no call to offer again.
 */
export function columnSuggestions(issues: Issue[], columns: string[], kinds: Record<string, ColumnKind | undefined>, max = MAX_SUGGESTIONS, done: string[] = []): Suggestion[] {
  const out: Suggestion[] = [];
  const mine = issues.filter((i) => i.column != null && columns.includes(i.column) && fixSteps(i.fix).length === 1);
  for (const issue of [...mine.filter((i) => i.severity === 'fix'), ...mine.filter((i) => i.severity === 'suggest')]) {
    const fix = fixSteps(issue.fix)[0]!;
    const key = `${fix.type}:${JSON.stringify(fix.params ?? {})}`;
    const known = out.find((s) => s.key === key);
    const count = COUNTS_VALUES.has(issue.kind) ? undefined : issue.count;
    if (known) {
      known.issues!.push(issue);
      known.count = known.count == null || count == null ? undefined : known.count + count;
    } else out.push({ key, label: labelOf(fix), count, issues: [issue] });
  }
  const text = columns.length > 0 && columns.every((c) => kinds[c] === 'text');
  for (const usual of USUAL[text ? 'text' : 'other']) {
    if (done.includes(usual.id) || out.some((s) => s.key.startsWith(`${usual.id}:`))) continue;
    out.push({ key: `${usual.id}:${usual.option ?? ''}`, label: usual.label, quickFix: { id: usual.id, option: usual.option } });
  }
  return out.slice(0, max);
}

/** Steps that only make sense on text. */
const TEXT_ONLY = new Set(['trimWhitespace', 'collapseSpaces', 'removeNonPrinting', 'emptyToNull', 'parseNumbers', 'parseDates', 'changeCase', 'findReplace', 'splitByDelimiter']);

/** Whether a step of this type is worth listing for columns of these kinds: text-only steps need every column to be text. */
export const fitsColumns = (type: string | undefined, columns: string[], kinds: Record<string, ColumnKind | undefined>): boolean =>
  !type || !TEXT_ONLY.has(type) || columns.every((c) => kinds[c] === 'text');

/** The types of the steps that already act on every one of these columns. */
export const appliedTo = (steps: Array<{ type: string; enabled: boolean; params: unknown }>, columns: string[]): string[] =>
  steps
    .filter((s) => {
      const on = (s.params as { columns?: unknown }).columns;
      return s.enabled && Array.isArray(on) && columns.every((c) => on.includes(c));
    })
    .map((s) => s.type);
