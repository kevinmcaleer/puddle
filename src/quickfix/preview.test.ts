import { describe, expect, it } from 'vitest';
import { flow, src, step } from '../../tests/helpers/projects';
import { beforeName, describePreview, previewPlan, readPreview } from './preview';

const stacked = (p: ReturnType<typeof flow>) => ({ ...p, settings: { ...p.settings, stepsAsNodes: false } });
const base = stacked(
  flow({
    sources: [src({ id: 's1', format: 'csv' })],
    nodes: [
      { id: 'in', type: 'source', sourceId: 's1' },
      { id: 't', type: 'transform', steps: [step('a', 'sortRows', { keys: [] })] },
    ],
    wires: [['in', 't']],
  }),
);
const trim = step('x', 'trimWhitespace', { columns: ['name', 'gone'] });

describe('previewPlan', () => {
  it('places the steps as applying would, after a copy of each column they change, and leaves the project alone', () => {
    const plan = previewPlan(base, { nodeId: 't' }, [trim], ['id', 'name'])!;
    expect(plan.pairs).toEqual([{ before: 'name (before)', after: 'name' }]);
    expect(plan.columns).toEqual(['name']);
    expect(plan.before).toEqual({ nodeId: 't', stepIndex: undefined });
    const t = plan.project.nodes.find((n) => n.id === 't')!;
    expect(t.type === 'transform' && t.steps.map((s) => s.type)).toEqual(['sortRows', 'duplicateColumn', 'trimWhitespace']);
    expect(plan.after).toEqual({ nodeId: 't', stepIndex: 2 });
    expect(base.nodes.find((n) => n.id === 't')).toMatchObject({ steps: [{ id: 'a' }] });
  });

  it('previews from the step in view, not the end of the node', () => {
    const two = { ...base, nodes: base.nodes.map((n) => (n.id === 't' ? { ...n, steps: [step('a', 'sortRows', { keys: [] }), step('b', 'sortRows', { keys: [] })] } : n)) } as typeof base;
    const plan = previewPlan(two, { nodeId: 't', stepIndex: 0 }, [trim], ['name'])!;
    expect(plan.before).toEqual({ nodeId: 't', stepIndex: 0 });
    expect(plan.after).toEqual({ nodeId: 't', stepIndex: 2 });
  });

  it('copies nothing for a step that doesn’t change cells in place: only the rows are compared', () => {
    const plan = previewPlan(base, { nodeId: 't' }, [step('d', 'duplicateRows', { columns: ['name'], keep: 'first' })], ['name'])!;
    expect(plan.pairs).toEqual([]);
    expect(plan.after).toEqual({ nodeId: 't', stepIndex: 1 });
  });

  it('is nothing without steps or for a node that isn’t there', () => {
    expect(previewPlan(base, { nodeId: 't' }, [], ['name'])).toBeUndefined();
    expect(previewPlan(base, { nodeId: 'nope' }, [trim], ['name'])).toBeUndefined();
  });
});

describe('beforeName', () => {
  it('avoids the names the data already has', () => {
    expect(beforeName('name', ['name'])).toBe('name (before)');
    expect(beforeName('name', ['name', 'name (before)'])).toBe('name (before 2)');
  });
});

describe('readPreview and describePreview', () => {
  it('reads the changes with their columns, and says what happens in a sentence', () => {
    const r = readPreview(['name', 'city'], [{ col: 1, before: ' x', after: 'x', n: 3n, cells: 4n, ways: 2n }, { col: 0, before: 'y ', after: null, n: 1n, cells: 4n, ways: 2n }], { before: 5n, after: 5n });
    expect(r.changes).toEqual([{ column: 'city', before: ' x', after: 'x', cells: 3 }, { column: 'name', before: 'y ', after: null, cells: 1 }]);
    expect(describePreview(r)).toBe('4 cells change');
  });

  it('counts rows removed, and says when nothing changes', () => {
    expect(describePreview(readPreview([], [], { before: 5, after: 4 }))).toBe('1 row removed');
    expect(describePreview({ cells: 1, rowsBefore: 1200, rowsAfter: 200 })).toBe('1 cell changes, 1,000 rows removed');
    expect(describePreview(readPreview([], [], { before: 5, after: 5 }))).toBe('Nothing changes');
  });
});
