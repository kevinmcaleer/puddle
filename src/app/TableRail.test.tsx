// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flow, src, step } from '../../tests/helpers/projects';
import { useProjectStore } from '../model';
import { useLayout } from './layout';
import { useSession } from './session';
import { TableRail } from './TableRail';

const project = () => useProjectStore.getState().history.present;
const lines = () => within(screen.getByRole('listbox', { name: 'Applied steps' })).getAllByRole('option');
const text = () => lines().map((l) => l.textContent);

describe('the table layout’s step list', () => {
  beforeEach(() => {
    useLayout.setState({ layout: 'table' });
    useSession.setState({ selectedNodeId: null, selectedNodeIds: [], selectedStepId: null, railInspector: false, receiptNodeId: null });
    useProjectStore.getState().load(
      flow({
        sources: [src({ id: 's1', format: 'csv', name: 'customers.csv' })],
        nodes: [
          { id: 'in', type: 'source', sourceId: 's1' },
          { id: 't1', type: 'transform', steps: [step('a', 'trim', { columns: [] }), step('b', 'dedupe', { columns: [] })] },
          { id: 't2', type: 'transform', steps: [step('c', 'trim', { columns: [] })] },
        ],
        wires: [['in', 't1'], ['t1', 't2']],
      }),
    );
    useProjectStore.getState().setView({ viewedNodeId: 'in', viewedStepIndex: undefined });
  });
  afterEach(cleanup);

  it('lists the table’s work as one numbered list across its nodes, from where it was opened', () => {
    render(<TableRail />);
    expect(text().map((t) => t!.replace(/^\d+/, ''))).toEqual(['Opened customers.csv', 'trim a', 'dedupe b', 'trim c']);
    expect(lines()[0]!.getAttribute('aria-selected')).toBe('true');
  });

  it('shows the table as it stood at a clicked line, with that step’s settings and nothing about nodes', () => {
    render(<TableRail />);
    fireEvent.click(lines()[2]!);
    expect(project().view).toMatchObject({ viewedNodeId: 't1', viewedStepIndex: 1 });
    expect(useSession.getState()).toMatchObject({ selectedNodeId: 't1', selectedStepId: 'b' });
    expect(screen.getByTestId('step-settings')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Split node here' })).toBeNull();
    // Back on the first line: the file's issues, with its name, columns and read options a click away.
    fireEvent.click(lines()[0]!);
    expect(project().view).toMatchObject({ viewedNodeId: 'in' });
    expect(project().view.viewedStepIndex).toBeUndefined();
    expect(screen.queryByTestId('step-settings')).toBeNull();
    fireEvent.click(screen.getByTestId('rail-table-details'));
    expect(screen.getByTestId('rail-inspector')).toBeTruthy();
    expect(screen.getByTestId('inspector-name').textContent).toBe('in');
    fireEvent.click(screen.getByRole('button', { name: 'Back to the steps' }));
    expect(lines()).toHaveLength(4);
  });

  it('leaves a pinned table where it is when a line is clicked', () => {
    act(() => useProjectStore.getState().setView({ pinned: true }));
    render(<TableRail />);
    fireEvent.click(lines()[3]!);
    expect(project().view.viewedNodeId).toBe('in');
    expect(useSession.getState().selectedStepId).toBe('c');
  });

  it('removes a step from its line and shows the line before, in one undo step', () => {
    act(() => useProjectStore.getState().setView({ viewedNodeId: 't2', viewedStepIndex: 0 }));
    render(<TableRail />);
    fireEvent.keyDown(lines()[3]!, { key: 'Delete' });
    expect(text()).toHaveLength(3);
    expect(project().view).toMatchObject({ viewedNodeId: 't1', viewedStepIndex: 1 });
    act(() => useProjectStore.getState().undo());
    expect(text()).toHaveLength(4);
  });

  it('shows a file’s issues over the list when they are asked for from a later step, and the list again for Add a step', () => {
    act(() => useProjectStore.getState().setView({ viewedNodeId: 't2', viewedStepIndex: 0 }));
    render(<TableRail />);
    act(() => useSession.getState().showIssues('in'));
    expect(screen.getByTestId('rail-inspector')).toBeTruthy();
    expect(screen.getByTestId('inspector-name').textContent).toBe('in');
    act(() => useSession.getState().requestAddStep());
    expect(screen.queryByTestId('rail-inspector')).toBeNull();
    expect(screen.getByLabelText('Search steps')).toBeTruthy();
  });
});
