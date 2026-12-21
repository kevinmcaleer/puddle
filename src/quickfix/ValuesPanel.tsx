import { useEffect, useState } from 'react';
import { useEngineStore } from '../app/engine';
import { useSession } from '../app/session';
import { COLUMN_VALUES_LIMIT, compileColumnValues, upstreamKey } from '../compiler';
import { tableRows, toEngineError } from '../engine';
import { useViewProject } from '../flow/sample';
import { useNodeStatus } from '../flow/status';
import { placeStep, useProject, useProjectStore, type Step } from '../model';
import { Banner, Button, Section, TextInput } from '../ui';
import { addStepWhereViewed, detectOnViewed } from './place';
import { readColumnValues, replaceStep, similarValues, type ColumnValues } from './values';

type Read = { key: string; state: 'ok'; data: ColumnValues } | { key: string; state: 'error'; message: string };

/** Add several steps where the viewed data is, one after another, as one undo step; then view the last. */
function addSteps(steps: Step[]) {
  const { batch, apply, setView } = useProjectStore.getState();
  const last = batch(() => {
    let placed: ReturnType<typeof placeStep>;
    for (const step of steps) {
      placed = placeStep(useProjectStore.getState().history.present, step);
      if (!placed) break;
      const next = placed;
      apply(() => next.project);
      setView({ viewedNodeId: next.nodeId, viewedStepIndex: next.stepIndex });
    }
    return placed;
  });
  if (last) useSession.getState().select(last.nodeId);
}

/** How many likely duplicates are listed one by one; Merge all takes the rest too. */
const MERGES_SHOWN = 6;

const shown = (value: string | null) => (value == null ? 'empty' : value);

/**
 * The values of one column, in the step list's place: each distinct value with how many rows have it. Picking a
 * value shows only its rows in the table and offers to change every one of them; likely misspellings are offered as
 * merges into the commoner spelling. Each change is an ordinary Replace values step.
 */
export function ValuesPanel({ column }: { column: string }) {
  const project = useProject();
  const view = useViewProject();
  const engine = useEngineStore((s) => s.engine);
  const nodeId = project.view.viewedNodeId ?? '';
  const stepIndex = project.view.viewedStepIndex;
  const status = useNodeStatus(nodeId);
  const filter = useSession((s) => s.valueFilter);
  const schema = status.state === 'ok' ? status.columns.find((c) => c.name === column) : undefined;
  // Read again whenever the data in view changes.
  const key = nodeId && status.state === 'ok' ? `${upstreamKey(view, { nodeId, stepIndex })}|${column}` : '';
  const [read, setRead] = useState<Read | null>(null);
  const [to, setTo] = useState('');
  useEffect(() => {
    if (!engine || !key) return;
    let stale = false;
    engine
      .query(compileColumnValues(view, { nodeId, stepIndex }, column), { priority: 'background', label: `Reading the values of ${column}`, supersede: 'column-values' })
      .then((r) => !stale && setRead({ key, state: 'ok', data: readColumnValues(tableRows(r.table)) }))
      .catch((e) => {
        const err = toEngineError(e);
        if (!stale && err.code !== 'cancelled') setRead({ key, state: 'error', message: err.message });
      });
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, key]);

  const close = () => useSession.getState().setValuesColumn(null);
  const back = (
    <div className="border-b border-line px-2 py-1">
      <Button variant="ghost" size="sm" icon="arrow-left" onClick={close}>
        Back to the steps
      </Button>
    </div>
  );
  const current = read?.key === key ? read : null;
  const picked = filter && filter.nodeId === nodeId && filter.stepIndex === stepIndex && filter.column === column ? filter : null;
  const ctx = { columns: [column], available: status.state === 'ok' ? status.columns : [], locale: project.settings.locale, detectDates: detectOnViewed(nodeId) };

  if (!schema)
    return (
      <div className="flex h-full min-h-0 flex-col" data-testid="values-panel">
        {back}
        <p className="px-4 py-3 text-ink-muted">{status.state === 'ok' ? `This table has no ${column} column here.` : 'Reading data…'}</p>
      </div>
    );

  const data = current?.state === 'ok' ? current.data : undefined;
  const merges = data ? similarValues(data.values) : [];
  const pick = (value: string | null) => {
    const same = picked && picked.value === value;
    setTo('');
    useSession.getState().setValueFilter(same ? null : { nodeId, stepIndex, column, value });
  };
  const change = () => {
    if (!picked || !data) return;
    const step = replaceStep(ctx, schema, picked.value, to);
    useSession.getState().setValueFilter(null);
    setTo('');
    addStepWhereViewed(step);
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="values-panel" data-column={column}>
      {back}
      <div className="min-h-0 flex-1 overflow-auto">
        {merges.length > 0 && (
          <Section title="Probably the same" count={merges.length}>
            <ul className="flex flex-col gap-2" data-testid="values-merges">
              {merges.slice(0, MERGES_SHOWN).map((m) => (
                <li key={m.from} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-label">
                    <code className="whitespace-pre rounded-sm bg-surface-sunken px-1 font-mono text-ink">{m.from}</code>
                    <span className="text-ink-muted"> ({m.count.toLocaleString('en-GB')}) into </span>
                    <code className="whitespace-pre rounded-sm bg-surface-sunken px-1 font-mono text-ink">{m.into}</code>
                  </span>
                  <Button size="sm" variant="secondary" aria-label={`Merge ${m.from} into ${m.into}`} onClick={() => addStepWhereViewed(replaceStep(ctx, schema, m.from, m.into))}>
                    Merge
                  </Button>
                </li>
              ))}
            </ul>
            {merges.length > MERGES_SHOWN && <p className="pt-2 text-label text-ink-muted">And {merges.length - MERGES_SHOWN} more like these.</p>}
            {merges.length > 1 && (
              <div className="pt-2">
                <Button size="sm" variant="ghost" onClick={() => addSteps(merges.map((m) => replaceStep(ctx, schema, m.from, m.into)))}>
                  Merge all {merges.length}
                </Button>
              </div>
            )}
          </Section>
        )}
        <Section title={`Values of ${column}`} count={data?.distinct}>
          {current?.state === 'error' && <Banner tone="fail" title="The values can’t be read">{current.message}</Banner>}
          {!current && <p className="text-ink-muted">Reading the values…</p>}
          {data && (
            <ul className="flex flex-col" role="listbox" aria-label={`Values of ${column}`} data-testid="values-list">
              {data.values.map((v) => {
                const on = !!picked && picked.value === v.value;
                return (
                  <li key={v.value ?? '\u0000'} role="option" aria-selected={on} tabIndex={0} className={`flex cursor-pointer flex-col gap-2 rounded-sm px-2 py-1 hover:bg-surface-hover ${on ? 'bg-surface-hover' : ''}`}
                    onClick={(e) => (e.target as HTMLElement).closest('[data-keep]') || pick(v.value)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        pick(v.value);
                      }
                    }}
                  >
                    <span className="flex items-baseline gap-2">
                      {v.value == null ? <span className="min-w-0 flex-1 italic text-ink-subtle">empty</span> : <span className="min-w-0 flex-1 truncate"><code className="whitespace-pre rounded-sm bg-surface-sunken px-1 font-mono text-label text-ink">{v.value}</code></span>}
                      <span className="font-mono text-label text-ink-muted">{v.count.toLocaleString('en-GB')}</span>
                    </span>
                    {on && (
                      <span className="flex items-center gap-2 pb-1" data-keep>
                        <TextInput mono aria-label={`Change ${shown(v.value)} to`} placeholder="Change to (blank empties them)" value={to} onChange={(e) => setTo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && change()} />
                        <Button size="sm" variant="primary" disabled={to === (v.value ?? '')} onClick={change}>
                          Change {v.count.toLocaleString('en-GB')}
                        </Button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {data && data.distinct > data.values.length && <p className="pt-2 text-label text-ink-muted">The {COLUMN_VALUES_LIMIT} commonest of {data.distinct.toLocaleString('en-GB')} values.</p>}
          {picked && (
            <div className="flex items-center gap-2 pt-2" data-testid="values-filtered">
              <p className="min-w-0 flex-1 text-label text-ink-muted">The table shows only the rows with this value.</p>
              <Button size="sm" variant="secondary" onClick={() => useSession.getState().setValueFilter(null)}>
                Show all rows
              </Button>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
