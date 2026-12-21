import { describe, expect, it } from 'vitest';
import type { Issue } from '../analysis/issues';
import { appliedTo, columnSuggestions, fitsColumns } from './suggest';

const issue = (kind: Issue['kind'], column: string, count: number, fix: Issue['fix'], severity: Issue['severity'] = 'fix'): Issue => ({ key: `${kind}:${column}`, kind, column, count, examples: [], severity, fix });
const kinds = { name: 'text', city: 'text', price: 'decimal' } as const;

describe('columnSuggestions', () => {
  const issues = [
    issue('mixedCase', 'city', 3, { type: 'changeCase', params: { mode: 'title' } }, 'suggest'),
    issue('edgeSpaces', 'name', 2, { type: 'trimWhitespace' }),
    issue('edgeSpaces', 'city', 1, { type: 'trimWhitespace' }),
    issue('doubleSpaces', 'name', 2, { type: 'collapseSpaces' }),
    issue('placeholders', 'name', 4, { steps: [{ type: 'replaceValues' }, { type: 'replaceValues' }], label: 'Replace values' }),
    issue('duplicateRows', undefined as unknown as string, 1, { type: 'duplicateRows' }),
  ];

  it('offers the fixes for the selected column’s issues first, with how many cells each touches, then the usual steps', () => {
    expect(columnSuggestions(issues, ['name'], kinds).map((s) => [s.label, s.count, !!s.issues])).toEqual([
      ['Trim whitespace', 2, true],
      ['Collapse spaces', 2, true],
      ['Title Case', undefined, false],
      ['Empty to null', undefined, false],
    ]);
  });

  it('makes one suggestion of a step several selected columns need, adding their counts, and puts what Fix all applies before what it only suggests', () => {
    const s = columnSuggestions(issues, ['name', 'city'], kinds);
    expect(s.map((x) => [x.label, x.count])).toEqual([
      ['Trim whitespace', 3],
      ['Collapse spaces', 2],
      ['Title Case', undefined],
      ['Empty to null', undefined],
    ]);
    expect(s[0]!.issues!.map((i) => i.key)).toEqual(['edgeSpaces:name', 'edgeSpaces:city']);
    // Mixed capitals are counted in distinct values, not cells, so the suggestion gives no number; it still fixes the issue.
    expect(s[2]!.issues!.map((i) => i.key)).toEqual(['mixedCase:city']);
  });

  it('leaves text steps out for a column that isn’t text, and never offers more than four', () => {
    expect(columnSuggestions(issues, ['price'], kinds).map((s) => s.label)).toEqual(['Remove duplicates']);
    expect(columnSuggestions(issues, ['name', 'price'], kinds).map((s) => s.label)).toEqual(['Trim whitespace', 'Collapse spaces', 'Remove duplicates']);
    expect(columnSuggestions(issues, ['name', 'city'], kinds, 2)).toHaveLength(2);
  });

  it('skips an issue that takes several steps or a change to how the file is read', () => {
    expect(columnSuggestions(issues, ['name'], kinds).some((s) => s.key.startsWith('replaceValues'))).toBe(false);
  });
});

describe('appliedTo', () => {
  it('names the steps already on every selected column, so the usual steps aren’t offered twice', () => {
    const steps = [
      { type: 'trimWhitespace', enabled: true, params: { columns: ['name', 'city'] } },
      { type: 'changeCase', enabled: true, params: { columns: ['city'] } },
      { type: 'emptyToNull', enabled: false, params: { columns: ['name'] } },
      { type: 'sortRows', enabled: true, params: { keys: [] } },
    ];
    expect(appliedTo(steps, ['name'])).toEqual(['trimWhitespace']);
    expect(appliedTo(steps, ['name', 'city'])).toEqual(['trimWhitespace']);
    expect(columnSuggestions([], ['name'], kinds, undefined, appliedTo(steps, ['name'])).map((s) => s.label)).toEqual(['Title Case', 'Empty to null', 'Remove duplicates']);
  });
});

describe('fitsColumns', () => {
  it('keeps text-only steps for text columns', () => {
    expect(fitsColumns('trimWhitespace', ['name'], kinds)).toBe(true);
    expect(fitsColumns('trimWhitespace', ['name', 'price'], kinds)).toBe(false);
    expect(fitsColumns('sortRows', ['price'], kinds)).toBe(true);
    expect(fitsColumns(undefined, ['price'], kinds)).toBe(true);
  });
});
