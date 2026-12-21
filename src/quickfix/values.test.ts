import { describe, expect, it } from 'vitest';
import type { FixContext } from './fixes';
import { readColumnValues, replaceStep, similarValues } from './values';

const ctx: FixContext = { columns: [], available: [{ name: 'city', type: 'VARCHAR' }, { name: 'n', type: 'BIGINT' }], locale: 'en-GB', detectDates: async () => undefined };

describe('readColumnValues', () => {
  it('reads values as text with their counts, empty as null, and how many distinct values there are', () => {
    expect(readColumnValues([{ v: 'Leeds', n: 3n, ways: 250n }, { v: null, n: 1n, ways: 250n }])).toEqual({ values: [{ value: 'Leeds', count: 3 }, { value: null, count: 1 }], distinct: 250 });
    expect(readColumnValues([])).toEqual({ values: [], distinct: 0 });
  });
});

describe('similarValues', () => {
  const values = [
    { value: 'London', count: 3 },
    { value: 'Leeds', count: 3 },
    { value: 'Londn', count: 1 },
    { value: 'leeds', count: 1 },
    { value: 'Leeds ', count: 1 },
    { value: 'Paris', count: 1 },
    { value: null, count: 2 },
    { value: '  ', count: 1 },
  ];

  it('offers spellings that differ in capitals or spaces into the commonest of them, then likely misspellings', () => {
    expect(similarValues(values)).toEqual([
      { from: 'Leeds ', count: 1, into: 'Leeds' },
      { from: 'leeds', count: 1, into: 'Leeds' },
      { from: 'Londn', count: 1, into: 'London' },
    ]);
  });

  it('merges into the commonest spelling without its stray spaces, that spelling included', () => {
    expect(similarValues([{ value: ' cardiff', count: 2 }, { value: 'CARDIFF', count: 1 }])).toEqual([
      { from: ' cardiff', count: 2, into: 'cardiff' },
      { from: 'CARDIFF', count: 1, into: 'cardiff' },
    ]);
  });

  it('offers nothing when every value stands apart', () => {
    expect(similarValues([{ value: 'London', count: 2 }, { value: 'Paris', count: 1 }, { value: 'A1', count: 1 }, { value: 'A2', count: 1 }])).toEqual([]);
  });
});

describe('replaceStep', () => {
  const city = ctx.available[0]!;
  it('changes every cell holding exactly the value, on that column alone', () => {
    const step = replaceStep(ctx, city, 'Londn', 'London');
    expect(step.type).toBe('replaceValues');
    expect(step.params).toMatchObject({ columns: ['city'], match: 'value', find: 'Londn', replace: 'London', replaceWithNull: false, matchCase: true, toText: false });
    expect(step.label).toBe('Replaced "Londn" with "London" in city');
  });

  it('fills empty cells, and empties cells when the new value is blank', () => {
    expect(replaceStep(ctx, city, null, 'Unknown').params).toMatchObject({ match: 'null', replace: 'Unknown', replaceWithNull: false });
    expect(replaceStep(ctx, city, 'n/a', '').params).toMatchObject({ match: 'value', find: 'n/a', replaceWithNull: true });
  });

  it('turns a number column into text only when the new value isn’t a number', () => {
    const n = ctx.available[1]!;
    expect(replaceStep(ctx, n, '7', '8').params).toMatchObject({ toText: false });
    expect(replaceStep(ctx, n, '7', 'seven').params).toMatchObject({ toText: true });
  });
});
