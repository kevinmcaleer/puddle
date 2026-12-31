// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flow, src } from '../../tests/helpers/projects';
import { useLayout } from '../app/layout';
import { useFlowStore } from '../flow/status';
import { nodeById, useProjectStore } from '../model';
import { TableInput } from './TableInput';

const project = () => useProjectStore.getState().history.present;
const ok = (columns: string[]) => ({ key: 'k', status: { state: 'ok' as const, columns: columns.map((name) => ({ name, type: 'BIGINT' })), rows: 5 } });

describe('picking a table for an input', () => {
  beforeEach(() => {
    useLayout.setState({ layout: 'table' });
    useProjectStore.getState().load(
      flow({
        sources: [src({ id: 's1', format: 'csv' }), src({ id: 's2', format: 'csv' })],
        nodes: [
          { id: 'a', type: 'source', sourceId: 's1', name: 'orders' },
          { id: 'j', type: 'join' },
          { id: 'b', type: 'source', sourceId: 's2', name: 'customers' },
        ],
        wires: [['a', 'j', 'left']],
      }),
    );
    useFlowStore.setState({ nodes: { a: ok(['order_id', 'customer_id']), b: ok(['customer_id', 'name']) } });
  });
  afterEach(() => {
    cleanup();
    useFlowStore.setState({ nodes: {} });
    useLayout.setState({ layout: 'canvas' });
  });

  it('offers the other tables, wires the one picked, and gives a join with nothing to match on its likely key', () => {
    render(<TableInput nodeId="j" port="right" label="Right" />);
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Right table' });
    expect([...select.options].map((o) => o.text)).toEqual(['Pick a table', 'customers']);
    fireEvent.change(select, { target: { value: 'b' } });
    expect(project().edges.at(-1)).toMatchObject({ from: { nodeId: 'b' }, to: { nodeId: 'j', port: 'right' } });
    const join = nodeById(project(), 'j');
    expect(join?.type === 'join' && join.joinSpec.keys).toEqual([{ left: 'customer_id', right: 'customer_id' }]);
    // One undo takes back the wire and the key together.
    useProjectStore.getState().undo();
    expect(project().edges).toHaveLength(1);
  });

  it('says so when there is no other table, and in the canvas layout only that nothing is connected', () => {
    useProjectStore.getState().apply((p) => ({ ...p, nodes: p.nodes.filter((n) => n.id !== 'b') }));
    const { rerender } = render(<TableInput nodeId="j" port="right" label="Right" />);
    expect(screen.getByText('No other table yet. Add one from More.')).toBeTruthy();
    useLayout.setState({ layout: 'canvas' });
    rerender(<TableInput nodeId="j" port="right" label="Right" />);
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
