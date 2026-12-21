// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flow, src, step } from '../../tests/helpers/projects';
import { useFlowStore } from '../flow/status';
import { useProjectStore } from '../model';
import { useSession } from './session';
import { TableMap } from './TableMap';

const project = () => useProjectStore.getState().history.present;

describe('the map of the tables', () => {
  beforeEach(() => {
    useSession.setState({ selectedNodeId: null, selectedNodeIds: [], selectedStepId: null });
    useProjectStore.getState().load(
      flow({
        sources: [src({ id: 's1', format: 'csv' }), src({ id: 's2', format: 'csv' })],
        nodes: [
          { id: 'a', type: 'source', sourceId: 's1', name: 'orders' },
          { id: 'ta', type: 'transform', steps: [step('x', 'trimWhitespace', { columns: [] }), step('y', 'trimWhitespace', { columns: [] })] },
          { id: 'b', type: 'source', sourceId: 's2', name: 'customers' },
          { id: 'j', type: 'join', name: 'Orders with customers' },
        ],
        wires: [['a', 'ta'], ['ta', 'j', 'left'], ['b', 'j', 'right']],
      }),
    );
    useProjectStore.getState().setView({ viewedNodeId: 'ta', viewedStepIndex: 0 });
    useFlowStore.setState({ nodes: { ta: { key: 'k', status: { state: 'ok', columns: [{ name: 'id', type: 'BIGINT' }, { name: 'total', type: 'DOUBLE' }], rows: 12 } } } });
  });
  afterEach(() => {
    cleanup();
    useFlowStore.setState({ nodes: {} });
  });

  it('draws one card per table with its steps counted, the rows it ends with, and what a combined table is made from', () => {
    render(<TableMap />);
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['orders, 2 steps', 'customers, 0 steps', 'Orders with customers, 0 steps, from orders and customers']);
    expect(screen.getByTestId('map-table-orders').textContent).toContain('12');
    expect(screen.getByTestId('map-table-Orders with customers').textContent).toContain('From orders and customers');
  });

  it('marks the table in view, whichever of its steps is showing, and shows a table at its end when its card is chosen', () => {
    render(<TableMap />);
    expect(screen.getByTestId('map-table-orders').getAttribute('aria-current')).toBe('true');
    expect(screen.getByTestId('map-table-customers').getAttribute('aria-current')).toBeNull();
    fireEvent.click(screen.getByTestId('map-table-customers'));
    expect(project().view).toMatchObject({ viewedNodeId: 'b' });
    expect(useSession.getState().selectedNodeId).toBe('b');
    fireEvent.keyDown(screen.getByTestId('map-table-orders'), { key: 'Enter' });
    expect(project().view.viewedNodeId).toBe('ta');
    expect(project().view.viewedStepIndex).toBeUndefined();
  });
});
