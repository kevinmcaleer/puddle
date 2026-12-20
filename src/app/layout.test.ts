import { describe, expect, it } from 'vitest';
import { newProjectSettings, readLayout } from './layout';

const storage = (value: string | null) => ({ getItem: () => value });

describe('readLayout', () => {
  it('is the table layout unless the canvas was chosen on this device', () => {
    expect(readLayout(storage(null))).toBe('table');
    expect(readLayout(storage('canvas'))).toBe('canvas');
    expect(readLayout(storage('something else'))).toBe('table');
  });

  it('is the table layout when storage is blocked', () => {
    expect(readLayout({ getItem: () => { throw new Error('blocked'); } })).toBe('table');
    expect(readLayout(undefined)).toBe('table');
  });
});

describe('newProjectSettings', () => {
  it('stacks steps into one list in the table layout and gives each a node on the canvas', () => {
    expect(newProjectSettings('table')).toEqual({ stepsAsNodes: false });
    expect(newProjectSettings('canvas')).toEqual({ stepsAsNodes: true });
  });
});
