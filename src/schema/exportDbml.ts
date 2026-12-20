// Export › DBML on the Schema view: the view on show as DBML text, to paste into dbdiagram.io or any other DBML
// viewer, or keep beside a database. A view that shows only some tables keeps what belongs to them: their refs (both
// ends shown), the enums and partials their columns use, their records, and their groups cut down to them.
import type { DbmlSchema, Table } from './model';
import { writeDbml } from './write';

/** dbdiagram.io's editor, where pasted DBML is drawn; it has no way to be handed text in its address. */
export const DBDIAGRAM_URL = 'https://dbdiagram.io/d';

const key = (schema: string, name: string) => `table:${schema}.${name}`;

/** The schema cut down to the tables `only` names (diagram ids, `table:schema.name`); all of it when absent. */
export function viewSchema(schema: DbmlSchema, only?: Set<string>): DbmlSchema {
  if (!only) return schema;
  const shown = (t: Pick<Table, 'schema' | 'name'>) => only.has(key(t.schema, t.name));
  const tables = schema.tables.filter(shown);
  const types = new Set(tables.flatMap((t) => t.columns.map((c) => c.type)));
  const partials = new Set(tables.flatMap((t) => t.partials.map((p) => p.name)));
  return {
    ...schema,
    tables,
    refs: schema.refs.filter((r) => shown({ schema: r.from.schema, name: r.from.table }) && shown({ schema: r.to.schema, name: r.to.table })),
    enums: schema.enums.filter((e) => types.has(e.name) || types.has(`${e.schema}.${e.name}`)),
    partials: schema.partials.filter((p) => partials.has(p.name)),
    groups: schema.groups.map((g) => ({ ...g, tables: g.tables.filter(shown) })).filter((g) => g.tables.length),
    records: schema.records.filter((r) => shown({ schema: r.schema, name: r.table })),
    // Diagram views name tables that may not be here; the export is itself one view.
    views: [],
  };
}

/** The DBML for the tables shown: the whole schema written out again, or the part one view shows. */
export function exportDbml(schema: DbmlSchema, only?: Set<string>): string {
  return writeDbml(viewSchema(schema, only));
}

/** A file name from the project or view name: `Shop orders` → `shop-orders.dbml`. */
export function dbmlFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'schema'}.dbml`;
}
