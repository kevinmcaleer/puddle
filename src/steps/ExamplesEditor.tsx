import { useEffect, useState } from 'react';
import { Example, ExamplePart } from '../compiler';
import { exampleLines, examplesStatus, rowSummary, setExample } from '../examples/edit';
import type { Row } from '../examples/program';
import type { ColumnSchema } from '../model';
import { Banner } from '../ui';
import { CommitInput } from './CommitInput';

/** Reads the first rows arriving at the step, every column as text. */
export type ReadExampleRows = (columns: string[]) => Promise<Row[]>;

const list = <T,>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }, value: unknown): T[] =>
  Array.isArray(value) ? value.flatMap((v) => { const p = schema.safeParse(v); return p.success ? [p.data as T] : []; }) : [];

/**
 * The examples a new column is worked out from: the first rows of the data, each with a box for the value wanted.
 * Typing one works the column out again; the rows not typed for show what they would get.
 */
export function ExamplesEditor({ params, columns, read, onChange }: { params: Record<string, unknown>; columns: ColumnSchema[]; read?: ReadExampleRows; onChange: (params: Record<string, unknown>) => void }) {
  const [rows, setRows] = useState<{ of: ReadExampleRows; rows: Row[] } | { of: ReadExampleRows; error: string } | null>(null);
  // The new column is not one of the step's own inputs.
  const names = columns.map((c) => c.name).filter((c) => c !== params.name).join('\u0000');
  useEffect(() => {
    if (!read || !names) return;
    let stale = false;
    read(names.split('\u0000'))
      .then((got) => !stale && setRows({ of: read, rows: got }))
      .catch((e) => !stale && setRows({ of: read, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      stale = true;
    };
  }, [read, names]);

  const examples = list<Example>(Example, params.examples);
  const parts = list<ExamplePart>(ExamplePart, params.parts);
  const show = Array.isArray(params.show) ? params.show.filter((c): c is string => typeof c === 'string') : [];
  const current = rows?.of === read ? rows : null;
  const lines = exampleLines(examples, parts, current && 'rows' in current ? current.rows : []);
  const status = examplesStatus(examples, parts);

  return (
    <div className="flex flex-col gap-2" data-testid="examples-editor">
      {current && 'error' in current && <Banner tone="fail">The rows couldn’t be read. {current.error}</Banner>}
      {!current && !lines.length && <p className="text-ink-muted">Reading the rows…</p>}
      <ol className="flex flex-col gap-2">
        {lines.map((l, i) => {
          const summary = rowSummary(l.row, show);
          return (
            <li key={`${i}:${JSON.stringify(l.row)}`} className="flex flex-col gap-1" data-testid="example-row">
              <span className="truncate font-mono text-label text-ink-muted" title={summary}>
                {l.kept ? 'Earlier row: ' : ''}
                {summary}
              </span>
              <CommitInput key={l.want} mono value={l.want} placeholder={l.made ?? ''} aria-label={`Value wanted for ${summary}`} onCommit={(v) => onChange({ ...params, ...setExample(examples, l.row, v) })} />
            </li>
          );
        })}
      </ol>
      {status.tone === 'warn' ? (
        <Banner tone="warn">{status.text}</Banner>
      ) : (
        <p className={status.tone === 'hint' ? 'text-ink-muted' : undefined} role="status" data-testid="examples-status">
          {status.text}
        </p>
      )}
    </div>
  );
}
