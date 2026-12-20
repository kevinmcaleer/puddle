// A look at what steps would do before they are applied: the project with the steps in (never saved), each column
// they act on copied first so its old values can be set beside its new ones.
import type { ChangePair, Target } from '../compiler';
import { nodeById, placeStepAt, type Project, type Step, type StepTarget } from '../model';

/** Steps that change cells in place, row for row: only these have old and new values to show. */
const CELL_STEPS = new Set(['trimWhitespace', 'collapseSpaces', 'removeNonPrinting', 'fixMojibake', 'emptyToNull', 'changeCase', 'replaceValues', 'findReplace', 'parseNumbers', 'parseDates', 'changeType', 'standardise', 'padText', 'roundNumbers']);

export interface PreviewPlan {
  /** The project with the steps placed: for reading only. */
  project: Project;
  /** The data as it is now, and as it would be. */
  before: Target;
  after: Target;
  /** Each column whose cells change, with the copy of its old values; none when the steps don't change cells in place. */
  pairs: ChangePair[];
  /** The columns the pairs are about, in their order. */
  columns: string[];
}

/** A name for the copy of a column that no column of the data has. */
export function beforeName(column: string, taken: string[]): string {
  let name = `${column} (before)`;
  for (let k = 2; taken.includes(name); k++) name = `${column} (before ${k})`;
  return name;
}

const columnsOf = (step: Step): string[] => {
  const c = (step.params as { columns?: unknown }).columns;
  return Array.isArray(c) ? c.filter((x): x is string => typeof x === 'string') : [];
};

/**
 * Place `steps` at `at` in a copy of the project, as applying them would (see placeStepAt). When every step changes
 * cells in place, each column they name that the data has is copied first, so the two can be compared.
 */
export function previewPlan(project: Project, at: StepTarget, steps: Step[], available: string[]): PreviewPlan | undefined {
  if (!steps.length || !nodeById(project, at.nodeId)) return undefined;
  const inPlace = steps.every((s) => CELL_STEPS.has(s.type));
  const columns = inPlace ? [...new Set(steps.flatMap(columnsOf))].filter((c) => available.includes(c)) : [];
  const taken = [...available];
  const pairs: ChangePair[] = columns.map((after) => {
    const before = beforeName(after, taken);
    taken.push(before);
    return { before, after };
  });
  const copies: Step[] = pairs.map((p, i) => ({ id: `preview-copy-${i}`, type: 'duplicateColumn', label: `Copy of ${p.after}`, enabled: true, params: { column: p.after, into: p.before } }));
  let p = project;
  let where: StepTarget = at;
  [...copies, ...steps].forEach((step, i) => {
    const placed = placeStepAt(p, where, step, `preview-node-${i}`);
    if (!placed) return;
    p = placed.project;
    where = { nodeId: placed.nodeId, stepIndex: placed.stepIndex };
  });
  if (where === at) return undefined;
  return { project: p, before: { nodeId: at.nodeId, stepIndex: at.stepIndex }, after: { nodeId: where.nodeId, stepIndex: where.stepIndex }, pairs, columns };
}

/** One way cells change: the old value, the new one (null is empty) and how many cells change that way. */
export interface Change {
  column: string;
  before: string | null;
  after: string | null;
  cells: number;
}

export interface PreviewResult {
  /** The commonest changes. */
  changes: Change[];
  /** Every cell that changes, and in how many distinct ways. */
  cells: number;
  ways: number;
  /** Rows before and after. */
  rowsBefore: number;
  rowsAfter: number;
}

/** Read the preview queries' rows (compileChangePreview, compileRowChange). */
export function readPreview(columns: string[], changeRows: Record<string, unknown>[], rowChange: Record<string, unknown> | undefined): PreviewResult {
  const n = (v: unknown) => Number(v ?? 0);
  const text = (v: unknown) => (v == null ? null : String(v));
  return {
    changes: changeRows.map((r) => ({ column: columns[n(r.col)] ?? '', before: text(r.before), after: text(r.after), cells: n(r.n) })),
    cells: n(changeRows[0]?.cells),
    ways: n(changeRows[0]?.ways),
    rowsBefore: n(rowChange?.before),
    rowsAfter: n(rowChange?.after),
  };
}

/** The preview in a sentence: "5 cells change", "1 row removed", "Nothing changes". */
export function describePreview(r: Pick<PreviewResult, 'cells' | 'rowsBefore' | 'rowsAfter'>): string {
  const count = (k: number, one: string, many: string) => `${k.toLocaleString('en-GB')} ${k === 1 ? one : many}`;
  const parts: string[] = [];
  if (r.cells) parts.push(count(r.cells, 'cell changes', 'cells change'));
  const rows = r.rowsBefore - r.rowsAfter;
  if (rows > 0) parts.push(count(rows, 'row removed', 'rows removed'));
  if (rows < 0) parts.push(count(-rows, 'row added', 'rows added'));
  return parts.length ? parts.join(', ') : 'Nothing changes';
}
