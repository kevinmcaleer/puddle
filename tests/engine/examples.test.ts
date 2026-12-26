// A column from examples on real DuckDB-WASM (Node build): the step gives every row what the browser-side runner
// (src/examples/program.ts) gives it, since the examples editor shows the one and the table the other.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, compileExampleRows, examplePartsSql, sourceFileName, type ExamplePart } from '../../src/compiler';
import { EngineClient } from '../../src/engine/client';
import { tableRows } from '../../src/engine';
import { runParts, type Row } from '../../src/examples/program';
import { synthesise } from '../../src/examples/synthesise';
import { createNodeBackend } from '../helpers/nodeBackend';
import { flow, src, step } from '../helpers/projects';

const contacts = src({ id: 'contacts', format: 'csv' });
const COLUMNS = ['id', 'full_name', 'Email', 'joined'];
const withParts = (parts: ExamplePart[]) =>
  flow({ sources: [contacts], nodes: [{ id: 'in', type: 'source', sourceId: 'contacts' }, { id: 't', type: 'transform', steps: [step('x', 'columnFromExamples', { name: 'made', examples: [], parts })] }], wires: [['in', 't']] });

let engine: EngineClient;
let rows: Row[];
beforeAll(async () => {
  engine = new EngineClient(await createNodeBackend());
  await engine.registerBuffer(sourceFileName(contacts), new Uint8Array(readFileSync(join(__dirname, '../fixtures/contacts.csv'))));
  rows = tableRows((await engine.query(compileExampleRows(withParts([]), { nodeId: 'in' }, COLUMNS, 100))).table) as Row[];
});
afterAll(() => engine.close());

const made = async (parts: ExamplePart[]) => tableRows((await engine.query(compile(withParts(parts), { nodeId: 't' }).sql)).table).map((r) => (r.made == null ? null : String(r.made)));

describe('column from examples', () => {
  it('reads the rows as text, dates and numbers included', () => {
    expect(rows[0]).toEqual({ id: '1', full_name: '  Ada Lovelace ', Email: 'ADA@example.com', joined: '2024-01-31' });
    expect(rows.length).toBeGreaterThan(3);
  });

  it('with nothing worked out yet, adds the column empty', async () => {
    expect(new Set(await made([]))).toEqual(new Set([null]));
  });

  const cases: [string, ExamplePart[]][] = [
    ['a whole column, spaces around it dropped', [{ column: 'full_name' }]],
    ['pieces from the start and the end, with text between', [{ column: 'full_name', token: { by: ' ', index: -1 } }, { text: ', ' }, { column: 'full_name', token: { by: ' ', index: 1 } }]],
    ['a piece that only some rows have', [{ column: 'full_name', token: { by: ' ', index: 3 } }]],
    ['first and last characters', [{ column: 'full_name', chars: { from: 'start', count: 1 } }, { column: 'joined', chars: { from: 'end', count: 2 } }]],
    ['more characters than a value has', [{ column: 'id', chars: { from: 'end', count: 5 } }, { column: 'Email', chars: { from: 'start', count: 40 } }]],
    ['each case', [{ column: 'Email', case: 'lower' }, { text: ' ' }, { column: 'full_name', case: 'upper' }, { text: ' ' }, { column: 'full_name', case: 'title' }]],
    ['an initial of a piece, in capitals', [{ column: 'full_name', token: { by: ' ', index: 1 }, chars: { from: 'start', count: 1 }, case: 'upper' }, { text: '.' }]],
    ['a piece of a date and of an email', [{ column: 'joined', token: { by: '-', index: 1 } }, { text: '/' }, { column: 'Email', token: { by: '@', index: -1 } }]],
  ];
  it('counts words across runs of spaces, as the browser does', async () => {
    // The fourth row's name is only spaces; none has two words apart by more than one, so check the SQL directly.
    const r = tableRows((await engine.query(`SELECT ${examplePartsSql([{ column: 'n', token: { by: ' ', index: 2 } }])} AS made FROM (SELECT 'Grace   Hopper ' AS n)`)).table);
    expect(r[0]!.made).toBe(runParts([{ column: 'n', token: { by: ' ', index: 2 } }], { n: 'Grace   Hopper ' }));
    expect(r[0]!.made).toBe('Hopper');
  });

  it.each(cases)('the step and the browser agree on %s', async (_, parts) => {
    expect(await made(parts)).toEqual(rows.map((r) => runParts(parts, r)));
  });

  it('what is worked out from the first row gives the other rows the same in DuckDB', async () => {
    const parts = synthesise([{ from: rows[0]!, want: 'A. Lovelace <ada@example.com>' }])!;
    const out = await made(parts);
    expect(out[0]).toBe('A. Lovelace <ada@example.com>');
    expect(out[1]).toBe('g. hopper <grace@example.com>');
  });
});
