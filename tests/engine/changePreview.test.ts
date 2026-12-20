// Previewing a step on real DuckDB-WASM (Node build): the old and new values of the cells a step would change, read
// from the project with the step placed but never saved.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileChangePreview, compileRowChange, sourceFileName } from '../../src/compiler';
import { EngineClient } from '../../src/engine/client';
import { tableRows } from '../../src/engine';
import { describePreview, previewPlan, readPreview } from '../../src/quickfix/preview';
import { createNodeBackend } from '../helpers/nodeBackend';
import { flow, src, step } from '../helpers/projects';

const messy = src({ id: 'messy', format: 'csv' });
const project = flow({ sources: [messy], nodes: [{ id: 'in', type: 'source', sourceId: 'messy' }] });
const COLUMNS = ['id', 'name', 'city', 'price', 'joined'];

let engine: EngineClient;
beforeAll(async () => {
  engine = new EngineClient(await createNodeBackend());
  await engine.registerBuffer(sourceFileName(messy), new Uint8Array(readFileSync(join(__dirname, '../fixtures/messy.csv'))));
});
afterAll(() => engine.close());

async function preview(steps: ReturnType<typeof step>[]) {
  const plan = previewPlan(project, { nodeId: 'in' }, steps, COLUMNS)!;
  const rows = tableRows((await engine.query(compileRowChange(plan.project, plan.before, plan.after))).table)[0];
  const changes = plan.pairs.length ? tableRows((await engine.query(compileChangePreview(plan.project, plan.after, plan.pairs))).table) : [];
  return readPreview(plan.columns, changes, rows);
}

describe('previewing a step', () => {
  it('lists each cell Trim would change with its old and new value, and changes nothing else', async () => {
    const r = await preview([step('t', 'trimWhitespace', { columns: ['name', 'city'] })]);
    expect(r.changes).toEqual([
      { column: 'name', before: '  ', after: '', cells: 1 },
      { column: 'name', before: '  ada   lovelace ', after: 'ada   lovelace', cells: 1 },
      { column: 'city', before: '  new york', after: 'new york', cells: 1 },
    ]);
    expect(r).toMatchObject({ cells: 3, ways: 3, rowsBefore: 5, rowsAfter: 5 });
    expect(describePreview(r)).toBe('3 cells change');
  });

  it('counts identical changes together, commonest first, and says how many ways there are beyond the ones read', async () => {
    const plan = previewPlan(project, { nodeId: 'in' }, [step('c', 'changeCase', { columns: ['city'], mode: 'upper' })], COLUMNS)!;
    const all = readPreview(plan.columns, tableRows((await engine.query(compileChangePreview(plan.project, plan.after, plan.pairs))).table), undefined);
    expect(all.changes[0]).toEqual({ column: 'city', before: 'Paris', after: 'PARIS', cells: 2 });
    expect(all).toMatchObject({ cells: 3, ways: 2 });
    const one = readPreview(plan.columns, tableRows((await engine.query(compileChangePreview(plan.project, plan.after, plan.pairs, 1))).table), undefined);
    expect(one.changes).toHaveLength(1);
    expect(one).toMatchObject({ cells: 3, ways: 2 });
  });

  it('shows a value a type change can’t read becoming empty', async () => {
    const r = await preview([step('n', 'changeType', { columns: ['city'], to: 'integer' })]);
    expect(r.changes.every((c) => c.after === null)).toBe(true);
    expect(r.cells).toBe(4);
  });

  it('counts the rows a step removes, with no cells to compare', async () => {
    const r = await preview([step('d', 'duplicateRows', { columns: COLUMNS, keep: 'first' })]);
    expect(r).toMatchObject({ changes: [], cells: 0, rowsBefore: 5, rowsAfter: 4 });
    expect(describePreview(r)).toBe('1 row removed');
  });

  it('reads no changes when the step leaves the column as it is', async () => {
    const r = await preview([step('t', 'trimWhitespace', { columns: ['price'] })]);
    expect(describePreview(r)).toBe('Nothing changes');
  });
});
