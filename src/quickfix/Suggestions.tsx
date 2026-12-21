import { useEffect, useMemo, useState } from 'react';
import { nodeIssues, useAnalysisEntry } from '../analysis';
import { applyFixes } from '../analysis/apply';
import { planFixes } from '../analysis/fixes';
import { useEngineStore } from '../app/engine';
import { useSession } from '../app/session';
import { compileChangePreview, compileRowChange } from '../compiler';
import { detectDateFormats } from '../dates';
import { tableRows, toEngineError } from '../engine';
import { useViewProject } from '../flow/sample';
import { useNodeStatus } from '../flow/status';
import { nodeById, useProject, type GraphNode, type Step } from '../model';
import { Banner, Button, columnKind, Menu, type MenuItem } from '../ui';
import { ReplaceValuesDialog } from './ColumnMenu';
import { columnActions, type ColumnAction, type ColumnMenuContext } from './columnMenu';
import { QUICK_FIXES } from './fixes';
import { addStepWhereViewed, detectOnViewed, readOnViewed } from './place';
import { describePreview, previewPlan, readPreview, type PreviewResult } from './preview';
import { appliedTo, columnSuggestions, fitsColumns, type Suggestion } from './suggest';

/** A suggestion that was chosen, with the steps it would add: previewed until it is applied or cancelled. */
interface Pending {
  suggestion: Suggestion;
  steps: Step[];
}

type Look = { state: 'reading' } | { state: 'ok'; result: PreviewResult; more: number } | { state: 'error'; message: string };

/** A value as the preview shows it: spaces kept and visible against a tint, empty said in words. */
function Value({ value }: { value: string | null }) {
  if (value == null) return <span className="text-ink-subtle italic">empty</span>;
  return <code className="whitespace-pre rounded-sm bg-surface-sunken px-1 font-mono text-label text-ink">{value}</code>;
}

/**
 * What the chosen steps would do, read from the data without changing the project: the commonest old and new values,
 * how many cells change and how many rows go. Nothing is added until Apply.
 */
function Preview({ pending, node, onApply, onCancel }: { pending: Pending; node: GraphNode; onApply: () => void; onCancel: () => void }) {
  const view = useViewProject();
  const engine = useEngineStore((s) => s.engine);
  const status = useNodeStatus(node.id);
  const stepIndex = view.view.viewedStepIndex;
  const available = useMemo(() => (status.state === 'ok' ? status.columns.map((c) => c.name) : []), [status]);
  const plan = useMemo(() => previewPlan(view, { nodeId: node.id, stepIndex }, pending.steps, available), [view, node.id, stepIndex, pending.steps, available]);
  // What was read, kept with the plan it was read for: a new plan reads again.
  const [read, setRead] = useState<{ plan: typeof plan; look: Look } | null>(null);
  const look: Look = read && read.plan === plan ? read.look : { state: 'reading' };
  const setLook = (l: Look) => setRead({ plan, look: l });
  useEffect(() => {
    if (!engine || !plan) return;
    let stale = false;
    const opts = { label: 'Previewing a step', supersede: 'step-preview' };
    void (async () => {
      try {
        const rows = tableRows((await engine.query(compileRowChange(plan.project, plan.before, plan.after), { ...opts, supersede: 'step-preview-rows' })).table)[0];
        const changes = plan.pairs.length ? tableRows((await engine.query(compileChangePreview(plan.project, plan.after, plan.pairs), opts)).table) : [];
        if (stale) return;
        const result = readPreview(plan.columns, changes, rows);
        setLook({ state: 'ok', result, more: Math.max(0, result.ways - result.changes.length) });
      } catch (e) {
        const err = toEngineError(e);
        if (!stale && err.code !== 'cancelled') setLook({ state: 'error', message: err.message });
      }
    })();
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, plan]);

  const many = plan ? plan.columns.length > 1 : false;
  const nothing = look.state === 'ok' && look.result.cells === 0 && look.result.rowsBefore === look.result.rowsAfter;
  return (
    <div className="mx-3 mb-2 flex flex-col gap-2 rounded-md border border-line bg-surface-raised p-3" role="region" aria-label="Preview" data-testid="step-preview">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-body-strong text-ink" data-testid="preview-title">{pending.suggestion.label}</div>
          <div className="text-label text-ink-muted" data-testid="preview-summary" aria-live="polite">
            {look.state === 'reading' ? 'Reading what would change…' : look.state === 'ok' ? `${describePreview(look.result)}. Nothing is changed until you apply it.` : 'The preview can’t be read. The step can still be applied.'}
          </div>
        </div>
        <Button size="sm" variant="primary" icon="check" disabled={look.state === 'reading'} onClick={onApply}>
          Apply
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {look.state === 'error' && <Banner tone="warn">{look.message}</Banner>}
      {nothing && <p className="text-label text-ink-muted">These columns are already as this step would leave them.</p>}
      {look.state === 'ok' && look.result.changes.length > 0 && (
        <table className="w-full border-collapse text-label" data-testid="preview-changes">
          <thead>
            <tr className="text-left text-ink-muted">
              {many && <th className="py-1 pr-3 font-medium">Column</th>}
              <th className="py-1 pr-3 font-medium">Now</th>
              <th className="py-1 pr-3 font-medium">After</th>
              <th className="py-1 text-right font-medium">Cells</th>
            </tr>
          </thead>
          <tbody>
            {look.result.changes.map((c, i) => (
              <tr key={i} className="border-t border-line">
                {many && <td className="py-1 pr-3 text-ink-muted">{c.column}</td>}
                <td className="py-1 pr-3"><Value value={c.before} /></td>
                <td className="py-1 pr-3"><Value value={c.after} /></td>
                <td className="py-1 text-right font-mono text-ink-muted">{c.cells.toLocaleString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {look.state === 'ok' && look.more > 0 && <p className="text-label text-ink-muted" data-testid="preview-more">And {look.more.toLocaleString('en-GB')} more {look.more === 1 ? 'change' : 'changes'} like these.</p>}
    </div>
  );
}

/**
 * The table layout's quick fixes: for the selected columns, the few steps that fit what is in them, the fixes for
 * what analysis found first, each with how many cells it touches. Choosing one previews it; Apply adds it. Every
 * other step for the columns is under More steps, by search.
 */
export function Suggestions() {
  const project = useProject();
  const columns = useSession((s) => s.selectedColumns);
  const viewed = project.view.viewedNodeId;
  const stepIndex = project.view.viewedStepIndex;
  const node = viewed ? nodeById(project, viewed) : undefined;
  const status = useNodeStatus(viewed ?? '');
  const entry = useAnalysisEntry(viewed ?? '');
  const [pending, setPending] = useState<{ at: string; chosen: Pending } | null>(null);
  const [replacing, setReplacing] = useState<{ find: string | null } | null>(null);
  if (!node || !columns.length || status.state !== 'ok') return null;

  // Analysis is of the node's whole output, so its issues apply when that is what is in view.
  const atEnd = stepIndex == null || (node.type === 'transform' && stepIndex >= node.steps.length - 1);
  const analysis = entry?.state === 'ok' ? entry.analysis : undefined;
  const issues = atEnd && entry ? nodeIssues(project, node, entry).open : [];
  const kinds = Object.fromEntries(status.columns.map((c) => [c.name, columnKind(c.type)]));
  const done = node.type === 'transform' ? appliedTo(stepIndex == null ? node.steps : node.steps.slice(0, stepIndex + 1), columns) : [];
  const suggestions = columnSuggestions(issues, columns, kinds, undefined, done);
  const ctx: ColumnMenuContext = { columns, available: status.columns, locale: project.settings.locale, detectDates: detectOnViewed(node.id), readPivotValues: readOnViewed(node.id) };
  // A preview is of one selection at one place: anything else in view drops it.
  const here = `${node.id}:${stepIndex ?? ''}:${columns.join('\u0000')}`;
  const chosen = pending?.at === here ? pending.chosen : null;

  const choose = async (s: Suggestion) => {
    const engine = useEngineStore.getState().engine;
    const steps = s.issues
      ? (await planFixes(s.issues, { available: status.columns, locale: project.settings.locale, detectDates: engine ? (column) => detectDateFormats(engine, project, { nodeId: node.id }, column).catch(() => undefined) : undefined })).steps
      : [await QUICK_FIXES.find((f) => f.id === s.quickFix!.id)!.build(ctx, s.quickFix!.option)];
    setPending({ at: here, chosen: { suggestion: s, steps } });
  };
  const apply = async () => {
    if (!chosen) return;
    setPending(null);
    if (chosen.suggestion.issues && analysis) await applyFixes(node, chosen.suggestion.issues, analysis, new Date(), false);
    else for (const step of chosen.steps) addStepWhereViewed(step);
  };

  const run = (a: ColumnAction) => {
    if ('replace' in a) return setReplacing(a.replace);
    void Promise.resolve(a.step(ctx)).then(addStepWhereViewed);
  };
  const more: MenuItem[] = columnActions(ctx)
    .filter((a) => fitsColumns(a.type, columns, kinds))
    .map((a) => ({ label: a.label, hint: a.hint, group: a.submenu ?? a.group, onSelect: () => run(a) }));
  const what = columns.length === 1 ? columns[0]! : `${columns.length} columns`;

  return (
    <div className="min-w-0 flex-1" data-testid="suggestions" data-columns={columns.join(',')}>
      <div className="ui-quickfix" role="toolbar" aria-label="Suggested steps">
        <span className="ui-eyebrow" style={{ marginRight: 'var(--space-1)' }}>For {what}</span>
        {suggestions.map((s) => (
          <button key={s.key} type="button" className="ui-chip" aria-pressed={chosen?.suggestion.key === s.key} data-testid={`suggest-${s.key.split(':')[0]}`} onClick={() => void choose(s)}>
            {s.label}
            {s.count != null && <span className="font-mono text-ink-muted">{s.count.toLocaleString('en-GB')}</span>}
          </button>
        ))}
        {columns.length === 1 && (
          <button type="button" className="ui-chip" data-testid="suggest-values" title="List this column’s values, to change or merge them" onClick={() => useSession.getState().setValuesColumn(columns[0]!)}>
            Values
          </button>
        )}
        <Menu label="More steps" button={{ size: 'sm', variant: 'ghost', ...{ 'data-testid': 'suggest-more' } }} align="start" items={more} collapsed={[...new Set(more.map((m) => m.group!))]} search="Search steps for these columns" scroll />
      </div>
      {chosen && <Preview key={chosen.suggestion.key} pending={chosen} node={node} onApply={() => void apply()} onCancel={() => setPending(null)} />}
      {replacing && <ReplaceValuesDialog ctx={ctx} find={replacing.find} onClose={() => setReplacing(null)} />}
    </div>
  );
}
