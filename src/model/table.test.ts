import { describe, expect, it } from 'vitest';
import { flow, src, step } from '../../tests/helpers/projects';
import { needsMap, tableCards, tableChain, tableEnd, tableHeads, tableSteps, viewedLine } from './table';

const one = flow({
  sources: [src({ id: 's1', format: 'csv', name: 'customers.csv' })],
  nodes: [
    { id: 'in', type: 'source', sourceId: 's1' },
    { id: 't1', type: 'transform', steps: [step('a', 'trim', {}), step('b', 'dedupe', {})] },
    { id: 't2', type: 'transform', steps: [step('c', 'sort', {})] },
    { id: 'out', type: 'output' },
  ],
  wires: [['in', 't1'], ['t1', 't2'], ['t2', 'out']],
});

const two = flow({
  sources: [src({ id: 's1', format: 'csv' }), src({ id: 's2', format: 'csv' })],
  nodes: [
    { id: 'a', type: 'source', sourceId: 's1' },
    { id: 'ta', type: 'transform', steps: [step('x', 'trim', {})] },
    { id: 'b', type: 'source', sourceId: 's2' },
    { id: 'j', type: 'join', name: 'Orders with customers' },
    { id: 'tj', type: 'transform', steps: [step('y', 'sort', {})] },
  ],
  wires: [['a', 'ta'], ['ta', 'j', 'left'], ['b', 'j', 'right'], ['j', 'tj']],
});

describe('tableChain', () => {
  it('is the whole line whichever of its nodes is asked for, without the Output', () => {
    for (const id of ['in', 't1', 't2', 'out']) expect(tableChain(one, id)).toEqual(['in', 't1', 't2']);
  });

  it('stops where tables are combined: the combine starts a table of its own', () => {
    expect(tableChain(two, 'ta')).toEqual(['a', 'ta']);
    expect(tableChain(two, 'b')).toEqual(['b']);
    expect(tableChain(two, 'tj')).toEqual(['j', 'tj']);
  });

  it('starts a new table where one node feeds two', () => {
    const p = flow({
      sources: [src({ id: 's1', format: 'csv' })],
      nodes: [{ id: 'in', type: 'source', sourceId: 's1' }, { id: 't1', type: 'transform' }, { id: 't2', type: 'transform' }],
      wires: [['in', 't1'], ['in', 't2']],
    });
    expect(tableChain(p, 't1')).toEqual(['t1']);
    expect(tableChain(p, 'in')).toEqual(['in']);
    expect(tableHeads(p)).toEqual(['in', 't1', 't2']);
  });

  it('is empty for a node that is not there', () => {
    expect(tableChain(one, 'nope')).toEqual([]);
  });
});

describe('needsMap', () => {
  it('is false for one table, however many steps and nodes it has', () => {
    expect(needsMap(one)).toBe(false);
    expect(needsMap(flow({ nodes: [] }))).toBe(false);
  });

  it('is true from the second table', () => {
    expect(needsMap(two)).toBe(true);
    expect(tableHeads(two)).toEqual(['a', 'b', 'j']);
  });
});

describe('tableSteps', () => {
  it('reads the line as one list: where it starts, then each step of each Transform in order', () => {
    expect(tableSteps(one, 't2').map((s) => [s.kind, s.label, s.nodeId, s.stepIndex])).toEqual([
      ['start', 'Opened customers.csv', 'in', undefined],
      ['step', 'trim a', 't1', 0],
      ['step', 'dedupe b', 't1', 1],
      ['step', 'sort c', 't2', 0],
    ]);
  });

  it('starts a combined table with the combine, by its name', () => {
    expect(tableSteps(two, 'tj').map((s) => s.label)).toEqual(['Orders with customers', 'sort y']);
  });
});

describe('tableEnd', () => {
  it('is the last node of the line', () => {
    expect(tableEnd(one, 'in')).toBe('t2');
    expect(tableEnd(two, 'a')).toBe('ta');
  });
});

describe('viewedLine', () => {
  const lines = tableSteps(one, 't2');

  it('is the step in view', () => {
    expect(viewedLine(lines, 't1', 1)).toBe(2);
  });

  it('is the last line of a node viewed whole, so a Transform reads as its last step', () => {
    expect(viewedLine(lines, 't1', undefined)).toBe(2);
    expect(viewedLine(lines, 'in', undefined)).toBe(0);
  });

  it('is no line when nothing of this table is in view', () => {
    expect(viewedLine(lines, undefined, undefined)).toBe(-1);
    expect(viewedLine(lines, 'elsewhere', undefined)).toBe(-1);
    expect(viewedLine(lines, 't1', 9)).toBe(-1);
  });
});

describe('tableCards', () => {
  it('is one card per table, however many nodes and steps it has, ending where its work ends', () => {
    expect(tableCards(one)).toEqual([{ headId: 'in', endId: 't2', name: 'in', nodeIds: ['in', 't1', 't2'], steps: 3, from: [] }]);
  });

  it('says which tables a combined table is made from, by the nodes they start at', () => {
    expect(tableCards(two).map((c) => [c.headId, c.endId, c.steps, c.from])).toEqual([
      ['a', 'ta', 1, []],
      ['b', 'b', 0, []],
      ['j', 'tj', 1, ['a', 'b']],
    ]);
  });
});
