import { useEffect, useState } from 'react';
import { nodeIssues, useAnalysisStore } from '../analysis';
import { cardKind } from '../canvas/kind';
import { upstreamKey } from '../compiler';
import { checkJoin, joinMatchLine, type JoinCounts } from '../flow/join';
import { useFlowStore, useNodeStatus } from '../flow/status';
import { inputEdge, nodeById, tableCards, tableChain, useProject, useProjectStore, type JoinNode, type TableCard } from '../model';
import { Icon, NodeCard } from '../ui';
import { useEngineStore } from './engine';
import { useSession } from './session';

/**
 * Under a joined table's card: how many rows of the table it keeps found a match, counted in the background once
 * the join runs. The inspector's join settings say the rest (see JoinPanel).
 */
function MatchLine({ join, nameOf }: { join: JoinNode; nameOf: (nodeId: string | undefined) => string }) {
  const project = useProject();
  const engine = useEngineStore((s) => s.engine);
  const ok = useNodeStatus(join.id).state === 'ok';
  const key = ok ? upstreamKey(project, { nodeId: join.id }) : '';
  const [found, setFound] = useState<{ key: string; counts: JoinCounts } | null>(null);
  useEffect(() => {
    if (!engine || !key) return;
    let live = true;
    checkJoin(engine, useProjectStore.getState().history.present, join.id)
      .then((counts) => live && setFound({ key, counts }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // `key` covers the join's settings and everything upstream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, key]);
  if (found?.key !== key) return null;
  const line = joinMatchLine(join.joinSpec.kind, found.counts, { left: nameOf(inputEdge(project, join.id, 'left')?.from.nodeId), right: nameOf(inputEdge(project, join.id, 'right')?.from.nodeId) });
  return (
    <p className={`flex items-center gap-1 text-label ${line.short ? 'text-warn' : 'text-ink-muted'}`} data-testid="map-match" data-short={line.short}>
      {line.short && <Icon name="alert" size={12} />}
      {line.text}
    </p>
  );
}

/** Show a table: its end, as its steps leave it. */
function viewTable(card: TableCard) {
  const { history, setView } = useProjectStore.getState();
  useSession.getState().select(card.endId);
  if (!history.present.view.pinned) setView({ viewedNodeId: card.endId, viewedStepIndex: undefined });
}

/** A list of names as a sentence reads them: "orders and customers". */
const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * The map of the tables, in the table layout: one card for each table however many steps it has taken, in the
 * project's order, each saying what it is made from. A click on a card shows that table and its steps. The canvas
 * layout has every node and wire.
 */
export function TableMap() {
  const project = useProject();
  const statuses = useFlowStore((s) => s.nodes);
  const analyses = useAnalysisStore((s) => s.nodes);
  const cards = tableCards(project);
  const viewedId = project.view.viewedNodeId;
  // An Output in view shows its table's card as the one in view.
  const viewedHead = viewedId ? tableChain(project, viewedId)[0] : undefined;
  const nameOf = (headId: string) => cards.find((c) => c.headId === headId)?.name ?? headId;
  // A join's input is the end of another table's steps: name it by its table.
  const tableOf = (nodeId: string | undefined) => (nodeId ? nameOf(tableChain(project, nodeId)[0] ?? nodeId) : 'the other table');
  return (
    <ul className="flex h-full items-start gap-4 overflow-auto p-4" aria-label="Tables" data-testid="table-cards">
      {cards.map((card) => {
        const head = nodeById(project, card.headId)!;
        const end = statuses[card.endId]?.status;
        const broken = card.nodeIds.map((id) => statuses[id]?.status).find((s) => s?.state === 'error');
        const open = card.nodeIds.reduce((n, id) => {
          const node = nodeById(project, id)!;
          return n + (node.type === 'source' ? nodeIssues(project, node, analyses[id]).open.length : 0);
        }, 0);
        const kind = cardKind(head.type);
        const steps = `${card.steps} ${card.steps === 1 ? 'step' : 'steps'}`;
        const viewed = card.headId === viewedHead;
        return (
          <li key={card.headId} className="flex shrink-0 items-center gap-4">
           <div className="flex flex-col gap-1">
            <div
              role="button"
              tabIndex={0}
              aria-current={viewed ? 'true' : undefined}
              aria-label={`${card.name}, ${steps}${card.from.length ? `, from ${listed(card.from.map(nameOf))}` : ''}`}
              data-testid={`map-table-${card.name}`}
              className="cursor-pointer rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              onClick={() => viewTable(card)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  viewTable(card);
                }
              }}
            >
              <NodeCard
                kind={kind}
                name={card.name}
                detail={card.from.length ? `From ${listed(card.from.map(nameOf))} · ${steps}` : steps}
                rows={end?.state === 'ok' ? end.rows : undefined}
                cols={end?.state === 'ok' ? end.columns.length : undefined}
                issues={open || undefined}
                viewed={viewed}
                error={broken?.state === 'error' ? broken.message : undefined}
                renderPorts={() => null}
              />
            </div>
            {head.type === 'join' && <MatchLine join={head} nameOf={tableOf} />}
           </div>
            {/* An arrow after a table another one is made from: the flow reads left to right. */}
            {cards.some((c) => c.from.includes(card.headId)) && <Icon name="arrow-right" size={14} className="text-ink-subtle" />}
          </li>
        );
      })}
    </ul>
  );
}
