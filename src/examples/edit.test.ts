import { describe, expect, it } from 'vitest';
import { exampleLines, examplesStatus, rowSummary, sameRow, setExample } from './edit';
import { describePart, runParts, type Row } from './program';

const ada: Row = { first: 'Ada', last: 'Lovelace', city: 'London' };
const grace: Row = { first: 'Grace', last: 'Hopper', city: null };

describe('editing examples', () => {
  it('typing a result for a row works the pieces out, and clearing it takes the example away', () => {
    const one = setExample([], ada, 'Lovelace, Ada');
    expect(one.examples).toEqual([{ from: ada, want: 'Lovelace, Ada' }]);
    expect(runParts(one.parts, grace)).toBe('Hopper, Grace');
    // Typing again for the same row replaces its example.
    const again = setExample(one.examples, ada, 'Ada');
    expect(again.examples).toEqual([{ from: ada, want: 'Ada' }]);
    expect(setExample(again.examples, ada, '')).toEqual({ examples: [], parts: [] });
  });

  it('keeps the examples and leaves the column empty when nothing explains them', () => {
    const r = setExample([{ from: ada, want: 'Ada' }], grace, 'Admiral');
    expect(r.examples).toHaveLength(2);
    expect(r.parts).toEqual([]);
    expect(examplesStatus(r.examples, r.parts).tone).toBe('warn');
  });

  it('lists the first rows with what was typed and what they would get, and before them examples whose rows have gone', () => {
    const { examples, parts } = setExample([], ada, 'A. Lovelace');
    expect(exampleLines(examples, parts, [ada, grace])).toEqual([
      { row: ada, want: 'A. Lovelace', made: 'A. Lovelace', kept: false },
      { row: grace, want: '', made: 'G. Hopper', kept: false },
    ]);
    expect(exampleLines(examples, parts, [grace]).map((l) => [l.kept, l.want])).toEqual([
      [true, 'A. Lovelace'],
      [false, ''],
    ]);
  });

  it('a row is the same row only when every value is', () => {
    expect(sameRow(ada, { ...ada })).toBe(true);
    expect(sameRow(ada, { ...ada, city: 'Leeds' })).toBe(false);
    expect(sameRow(ada, { first: 'Ada', last: 'Lovelace' })).toBe(false);
  });

  it('sums a row up by the columns chosen, or its first three', () => {
    expect(rowSummary(grace, ['last', 'city'])).toBe('Hopper · empty');
    expect(rowSummary({ a: '1', b: '2', c: '3', d: '4' }, [])).toBe('1 · 2 · 3');
    expect(rowSummary(ada, ['gone'])).toBe('Ada · Lovelace · London');
  });

  it('says how the column is built, in words', () => {
    expect(examplesStatus([], []).tone).toBe('hint');
    const { examples, parts } = setExample([], ada, 'A. Lovelace');
    expect(examplesStatus(examples, parts)).toEqual({ tone: 'ok', text: 'Built from first character of first, then “. ”, then last.' });
    expect(describePart({ column: 'name', token: { by: ' ', index: -1 }, chars: { from: 'end', count: 2 }, case: 'upper' })).toBe('last 2 characters of the last word of name, in capitals');
    expect(describePart({ column: 'email', token: { by: '@', index: 2 } })).toBe('second piece around @ of email');
    expect(describePart({ column: 'code', token: { by: '|', index: -2 } })).toBe('piece between “|” 2 from the end of code');
  });
});
