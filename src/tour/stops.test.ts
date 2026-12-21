import { describe, expect, it } from 'vitest';
import { createProject } from '../model';
import { TABLE_TOUR_STOPS, TOUR_STOPS, tourStops } from './stops';

describe('tourStops', () => {
  it('is the table layout’s tour or the canvas layout’s', () => {
    expect(tourStops('table')).toBe(TABLE_TOUR_STOPS);
    expect(tourStops('canvas')).toBe(TOUR_STOPS);
  });

  it('starts both tours the same way, and keeps the canvas out of the table layout’s', () => {
    expect(TABLE_TOUR_STOPS.slice(0, 2)).toEqual(TOUR_STOPS.slice(0, 2));
    expect(TABLE_TOUR_STOPS.map((s) => s.id)).toEqual(['found', 'fixall', 'receipt', 'steps', 'column', 'export', 'more']);
    for (const stop of TABLE_TOUR_STOPS.slice(2)) expect(`${stop.title} ${stop.body}`).not.toMatch(/canvas|node|inspector/i);
  });

  it('moves on from the column stop once a column is selected that wasn’t before', () => {
    const column = TABLE_TOUR_STOPS.find((s) => s.id === 'column')!;
    const project = createProject('Tour');
    const at = (selectedColumns: string[]) => ({ project, selectedColumns });
    expect(column.done!(at([]), at([]))).toBe(false);
    expect(column.done!(at(['name']), at([]))).toBe(true);
    expect(column.done!(at(['name']), at(['name']))).toBe(false);
    expect(column.done!(at(['city']), at(['name']))).toBe(true);
  });
});
