import { useState } from 'react';
import { FixReceipt } from '../analysis/FixReceipt';
import { fixReceipt } from '../analysis/receipt';
import { useFlowStore } from '../flow/status';
import { Inspector, NodeInspector } from '../inspector/Inspector';
import { IssuesPanel } from '../inspector/IssuesPanel';
import { StepSettings } from '../inspector/TransformPanel';
import { viewStep } from '../inspector/viewStep';
import { useStepErrors } from '../inspector/useStepColumns';
import { ValuesPanel } from '../quickfix/ValuesPanel';
import { moveStep, nodeById, removeStep, tableEnd, tableSteps, useProject, viewedLine, useProjectStore, type GraphNode, type TableStep, type TransformNode } from '../model';
import { Button, Menu, Section, StepList } from '../ui';
import { addStepFromMenu } from './actions';
import { stepItems } from './addMenu';
import { useSession } from './session';
import { withShortcut } from './shortcuts';

const apply = (edit: Parameters<ReturnType<typeof useProjectStore.getState>['apply']>[0]) => useProjectStore.getState().apply(edit);

/** Show the table as it stands at a line of its step list, and select what the line is so its settings show. */
function viewLine(line: TableStep) {
  const session = useSession.getState();
  if (session.selectedNodeId !== line.nodeId) session.select(line.nodeId);
  if (line.step) return viewStep(line.nodeId, line.stepIndex!, line.step);
  session.selectStep(null);
  const { history, setView } = useProjectStore.getState();
  if (!history.present.view.pinned) setView({ viewedNodeId: line.nodeId, viewedStepIndex: undefined });
}

/**
 * Add a step where the table is being looked at: after the viewed step, or at the end of the table when its start
 * or its last step is in view. One search over every step, opened by the add-step keys too.
 */
function AddStep({ anchor, at }: { anchor: string; at: TableStep | undefined }) {
  const pendingStep = useSession((s) => s.addStepPending);
  const pendingMenu = useSession((s) => s.addMenuPending);
  const [open, setOpen] = useState(false);
  const add = (form: Parameters<typeof addStepFromMenu>[0]) => {
    const { history, setView } = useProjectStore.getState();
    const session = useSession.getState();
    // A step in view takes the new one after it; anything else means the end of the table.
    const target = at?.kind === 'step' ? at.nodeId : tableEnd(history.present, anchor);
    if (!target) return;
    if (session.selectedNodeId !== target) session.select(target);
    if (at?.kind !== 'step' && !history.present.view.pinned) setView({ viewedNodeId: target, viewedStepIndex: undefined });
    void addStepFromMenu(form);
  };
  const items = stepItems({ addNode: () => undefined, addStep: add });
  return (
    <Menu
      label="Add a step"
      button={{ variant: 'secondary', icon: 'plus', title: withShortcut('Add a step to this table', 'add-step'), ...{ 'data-testid': 'rail-add-step' } }}
      align="start"
      items={items}
      collapsed={[...new Set(items.map((i) => i.group!))]}
      search="Search steps"
      scroll
      open={open || pendingStep || pendingMenu}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          useSession.getState().clearAddStep();
          useSession.getState().clearAddMenu();
        }
      }}
    />
  );
}

/** What the selected line needs set: a step's settings, or for the node that starts or combines a table, the node's own. */
function LineDetails({ node, line }: { node: GraphNode; line: TableStep }) {
  const project = useProject();
  const failed = useFlowStore((s) => s.nodes[node.id]?.status.state === 'error');
  const errors = useStepErrors(project, node.id, failed, node.type === 'transform' ? node.steps.length : 0);
  if (line.kind === 'step' && node.type === 'transform') return <StepSettings node={node as TransformNode} index={line.stepIndex!} error={errors[line.stepIndex!]} />;
  if (node.type === 'transform') return <IssuesPanel node={node} />;
  // Where a file was opened, what is wrong with it is what matters; how it is read is a click away.
  if (node.type === 'source')
    return (
      <>
        <IssuesPanel node={node} />
        <div className="px-4 py-3">
          <Button
            size="sm"
            variant="ghost"
            icon="transform"
            data-testid="rail-table-details"
            onClick={() => {
              const session = useSession.getState();
              if (session.selectedNodeId !== node.id) session.select(node.id);
              session.setInspectorTab('node');
              session.setRailInspector(true);
            }}
          >
            Name, columns and how it is read
          </Button>
        </div>
      </>
    );
  return <NodeInspector node={node} />;
}

/**
 * The table layout's side panel: the viewed table's work as one numbered list, from where it was opened through every
 * step, with the selected line's settings under it and Add a step at the foot. A click on a line shows the table as
 * it stood there. After Fix all its receipt stands here; the inspector (node details, settings, notes) does when asked for.
 */
export function TableRail() {
  const project = useProject();
  const selectedNodeId = useSession((s) => s.selectedNodeId);
  const selectedStepId = useSession((s) => s.selectedStepId);
  const railInspector = useSession((s) => s.railInspector);
  const valuesColumn = useSession((s) => s.valuesColumn);
  const receiptId = useSession((s) => s.receiptNodeId);
  const receipt = receiptId && fixReceipt(project, receiptId) ? receiptId : null;
  const { viewedNodeId, viewedStepIndex } = project.view;
  const anchor = (viewedNodeId && nodeById(project, viewedNodeId) ? viewedNodeId : undefined) ?? (selectedNodeId && nodeById(project, selectedNodeId) ? selectedNodeId : undefined) ?? project.nodes[0]?.id;

  if (railInspector)
    return (
      <div className="flex h-full min-h-0 flex-col" data-testid="rail-inspector">
        <div className="border-b border-line px-2 py-1">
          <Button variant="ghost" size="sm" icon="arrow-left" onClick={() => useSession.getState().setRailInspector(false)}>
            Back to the steps
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <Inspector />
        </div>
      </div>
    );
  if (receipt)
    return (
      <div className="flex h-full min-h-0 flex-col">
        <FixReceipt nodeId={receipt} />
      </div>
    );
  if (valuesColumn) return <ValuesPanel key={valuesColumn} column={valuesColumn} />;
  if (!anchor) return null;

  const lines = tableSteps(project, anchor);
  const viewed = viewedLine(lines, viewedNodeId ?? undefined, viewedStepIndex ?? undefined);
  // The line whose settings show: the step picked, else the line in view.
  const picked = selectedStepId ? lines.findIndex((l) => l.step?.id === selectedStepId) : -1;
  const current = lines[picked >= 0 ? picked : viewed];
  const currentNode = current ? nodeById(project, current.nodeId) : undefined;
  const sameNode = (a: number, b: number) => lines[a]?.kind === 'step' && lines[b]?.kind === 'step' && lines[a]!.nodeId === lines[b]!.nodeId;

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="table-rail">
      <div className="min-h-0 flex-1 overflow-auto">
        <Section title="Steps" count={lines.length}>
          <StepList
            steps={lines.map((l) => ({ label: l.label, disabled: l.step ? !l.step.enabled : false, note: l.step && !l.step.enabled ? l.step.disabledReason : undefined }))}
            selected={picked >= 0 ? picked : viewed >= 0 ? viewed : undefined}
            viewed={viewed >= 0 ? viewed : undefined}
            onSelect={(i) => viewLine(lines[i]!)}
            onMove={(from, to) => {
              // A step moves among the steps of its own node; the list's other lines stay where the flow puts them.
              if (!sameNode(from, to)) return;
              apply((p) => moveStep(p, lines[from]!.nodeId, lines[from]!.stepIndex!, lines[to]!.stepIndex!));
              if (viewed === from) useProjectStore.getState().setView({ viewedStepIndex: lines[to]!.stepIndex });
            }}
            onRemove={(i) => {
              const line = lines[i]!;
              if (!line.step) return;
              apply((p) => removeStep(p, line.nodeId, line.step!.id));
              const before = lines[i - 1];
              if (before) viewLine(before);
            }}
            onAdd={false}
          />
        </Section>
        {current && currentNode && <LineDetails key={current.key} node={currentNode} line={current} />}
      </div>
      <div className="flex shrink-0 border-t border-line px-4 py-3">
        <AddStep anchor={anchor} at={lines[viewed]} />
      </div>
    </div>
  );
}
