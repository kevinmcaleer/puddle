// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExamplesEditor, type ReadExampleRows } from './ExamplesEditor';

const columns = [
  { name: 'first', type: 'VARCHAR' },
  { name: 'last', type: 'VARCHAR' },
  { name: 'made', type: 'VARCHAR' },
];
const rows = [
  { first: 'Ada', last: 'Lovelace' },
  { first: 'Grace', last: 'Hopper' },
];

describe('ExamplesEditor', () => {
  afterEach(cleanup);

  it('reads the step’s rows without its own column, and typing a result works the column out for the others', async () => {
    const read = vi.fn<ReadExampleRows>(async () => rows);
    const onChange = vi.fn();
    const params = { name: 'made', show: ['last'], examples: [], parts: [] };
    const { rerender } = render(<ExamplesEditor params={params} columns={columns} read={read} onChange={onChange} />);
    await act(async () => {});
    expect(read).toHaveBeenCalledWith(['first', 'last']);
    // Each row is summed up by the columns that were selected.
    const boxes = screen.getAllByRole<HTMLInputElement>('textbox');
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual(['Value wanted for Lovelace', 'Value wanted for Hopper']);
    expect(screen.getByTestId('examples-status').textContent).toContain('Type the value you want');

    fireEvent.change(boxes[0]!, { target: { value: 'Lovelace, Ada' } });
    fireEvent.keyDown(boxes[0]!, { key: 'Enter' });
    const next = onChange.mock.calls[0]![0];
    expect(next).toMatchObject({ name: 'made', examples: [{ from: rows[0], want: 'Lovelace, Ada' }], parts: [{ column: 'last' }, { text: ', ' }, { column: 'first' }] });

    // With the pieces saved, the row not typed for shows what it would get, and the status says how it is built.
    rerender(<ExamplesEditor params={next} columns={columns} read={read} onChange={onChange} />);
    expect(screen.getAllByRole<HTMLInputElement>('textbox').map((b) => [b.value, b.placeholder])).toEqual([
      ['Lovelace, Ada', 'Lovelace, Ada'],
      ['', 'Hopper, Grace'],
    ]);
    expect(screen.getByTestId('examples-status').textContent).toBe('Built from last, then “, ”, then first.');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('warns when the examples can’t be explained, and says so when the rows can’t be read', async () => {
    const params = { name: 'made', examples: [{ from: rows[0], want: 'Countess' }], parts: [] };
    const { rerender } = render(<ExamplesEditor params={params} columns={columns} read={async () => rows} onChange={() => {}} />);
    await act(async () => {});
    expect(screen.getByText(/can’t see how to get that/)).toBeTruthy();
    rerender(<ExamplesEditor params={params} columns={columns} read={async () => Promise.reject(new Error('The file is missing.'))} onChange={() => {}} />);
    await act(async () => {});
    expect(screen.getByText(/The rows couldn’t be read. The file is missing./)).toBeTruthy();
  });
});
