// Reading the rows a column from examples is worked out from: the first rows arriving at the step, as text.
import { compileExampleRows, type Target } from '../compiler';
import { tableRows, type EngineClient } from '../engine';
import type { Project } from '../model';

export type ExampleRow = Record<string, string | null>;

export async function readExampleRows(engine: EngineClient, project: Project, target: Target, columns: string[]): Promise<ExampleRow[]> {
  if (!columns.length) return [];
  const rows = tableRows((await engine.query(compileExampleRows(project, target, columns), { priority: 'background', label: 'Reading rows for examples' })).table);
  return rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] == null ? null : String(r[c])])));
}
