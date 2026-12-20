// Export › DBML: a view cut down to its tables, and the text dbdiagram.io reads. @dbml/core is the parser dbdiagram.io
// and dbdocs.io use, so every documented database (each driver's recorded catalogue in tests/fixtures/db) and the
// example schema must come out as DBML it accepts, with every ref.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Parser } from '@dbml/core';
import { describe, expect, it } from 'vitest';
import type { CatalogDetail } from '../connect/types';
import { EXAMPLE_DBML } from './example';
import { dbmlFileName, exportDbml, viewSchema } from './exportDbml';
import { schemaFromCatalog } from './fromCatalog';
import { parseDbml } from './parse';

const SHOP = `Enum order_status {
  open
  shipped
}

Enum unused {
  a
}

TablePartial stamped {
  created_at timestamp
}

Table customers {
  id int [pk]
  name text
}

Table orders {
  id int [pk]
  customer_id int [ref: > customers.id]
  status order_status
  ~stamped
}

Table audit {
  id int [pk]
  order_id int
}

Ref: audit.order_id > orders.id

TableGroup shop {
  customers
  orders
  audit
}

records customers(id, name) {
  1, 'Ann'
}

records audit(id, order_id) {
  1, 1
}

DiagramView everything {
  Tables { * }
}
`;

const T = (name: string) => `table:public.${name}`;

/** What @dbml/core makes of the text: the tables and refs it read, or the first mistake it found. */
function dbdiagram(text: string): { tables: string[]; refs: number } {
  try {
    const db = new Parser().parse(text, 'dbmlv2');
    return { tables: db.schemas.flatMap((s) => s.tables.map((t) => `${s.name}.${t.name}`)).sort(), refs: db.schemas.reduce((n, s) => n + s.refs.length, 0) };
  } catch (e) {
    const diags = (e as { diags?: { message: string }[] }).diags;
    throw new Error(diags?.map((d) => d.message).join('; ') ?? String(e));
  }
}

describe('viewSchema', () => {
  const schema = parseDbml(SHOP).schema;

  it('keeps the whole schema when no view is on show', () => {
    expect(viewSchema(schema)).toBe(schema);
  });

  it('keeps the tables shown, the refs between them, the enums and partials they use, their records and groups', () => {
    const s = viewSchema(schema, new Set([T('customers'), T('orders')]));
    expect(s.tables.map((t) => t.name)).toEqual(['customers', 'orders']);
    expect(s.refs.map((r) => `${r.from.table}>${r.to.table}`)).toEqual(['orders>customers']);
    expect(s.enums.map((e) => e.name)).toEqual(['order_status']);
    expect(s.partials.map((p) => p.name)).toEqual(['stamped']);
    expect(s.records.map((r) => r.table)).toEqual(['customers']);
    expect(s.groups).toEqual([expect.objectContaining({ name: 'shop', tables: [{ schema: 'public', name: 'customers' }, { schema: 'public', name: 'orders' }] })]);
    expect(s.views).toEqual([]);
  });

  it('drops a group none of whose tables are shown', () => {
    expect(viewSchema(schema, new Set()).groups).toEqual([]);
  });
});

describe('exportDbml', () => {
  it('writes a view that dbdiagram.io reads, with only its tables and the ref between them', () => {
    const text = exportDbml(parseDbml(SHOP).schema, new Set([T('customers'), T('orders')]));
    expect(dbdiagram(text)).toEqual({ tables: ['public.customers', 'public.orders'], refs: 1 });
    expect(text).not.toContain('audit');
    expect(text).not.toContain('DiagramView');
  });

  it('writes the whole schema, records, partials and diagram views included, as dbdiagram.io reads it', () => {
    expect(dbdiagram(exportDbml(parseDbml(SHOP).schema))).toEqual({ tables: ['public.audit', 'public.customers', 'public.orders'], refs: 2 });
  });

  it('writes the example schema as dbdiagram.io reads it', () => {
    const schema = parseDbml(EXAMPLE_DBML).schema;
    expect(dbdiagram(exportDbml(schema)).refs).toBe(schema.refs.length);
  });

  // Every driver's documented shop: the tables, foreign keys, enums, views and notes it writes, as dbdiagram.io reads them.
  const drivers = readdirSync('tests/fixtures/db').filter((d) => existsSync(`tests/fixtures/db/${d}/catalog.json`));
  it.each(drivers)('writes the documented %s database as dbdiagram.io reads it', (driver) => {
    const recorded = JSON.parse(readFileSync(`tests/fixtures/db/${driver}/catalog.json`, 'utf8')) as CatalogDetail | { detail: CatalogDetail };
    const detail = 'detail' in recorded ? recorded.detail : recorded;
    const schema = schemaFromCatalog(detail, { group: `${driver} shop`, note: `Documented from ${driver} on 2026-12-20` });
    const read = dbdiagram(exportDbml(schema));
    expect(read.tables).toHaveLength(schema.tables.length);
    expect(read.refs).toBe(schema.refs.length);
  });
});

describe('dbmlFileName', () => {
  it('names the file after the view or project', () => {
    expect(dbmlFileName('Shop orders')).toBe('shop-orders.dbml');
    expect(dbmlFileName('  ')).toBe('schema.dbml');
    expect(dbmlFileName('Café — 2026')).toBe('café-2026.dbml');
  });
});
