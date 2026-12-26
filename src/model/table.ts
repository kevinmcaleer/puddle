// The table-first layout's reading of a project: a table is a node that starts a line of work (a source, or a node
// that combines others) with the single-input nodes that follow it, and its steps are that line read as one list.
import { canConnect, connect, inputEdges, nodeById, outputEdges } from './graph';
import { newId } from './ids';
import type { GraphNode, Port, Project, Step } from './schema';

/** A node that carries a table's work on: fed by one node which feeds nothing else. Outputs end a table and aren't part of it. */
function continues(project: Project, node: GraphNode): GraphNode | undefined {
  if (node.type === 'output') return undefined;
  const ins = inputEdges(project, node.id);
  if (ins.length !== 1) return undefined;
  const up = nodeById(project, ins[0]!.from.nodeId);
  if (!up || up.type === 'output') return undefined;
  return outputEdges(project, up.id).filter((e) => nodeById(project, e.to.nodeId)?.type !== 'output').length === 1 ? up : undefined;
}

/**
 * The nodes of the table a node belongs to, first to last: up to the node that starts it (a source, a combine, or a
 * branch off another table) and down through the single-input nodes that follow. An Output belongs to the table it exports.
 */
export function tableChain(project: Project, nodeId: string): string[] {
  let node = nodeById(project, nodeId);
  if (!node) return [];
  if (node.type === 'output') {
    const up = inputEdges(project, node.id)[0];
    node = up ? nodeById(project, up.from.nodeId) : undefined;
    if (!node) return [];
  }
  const chain = [node.id];
  for (let up = continues(project, node); up && !chain.includes(up.id); up = continues(project, up)) chain.unshift(up.id);
  for (;;) {
    const last = nodeById(project, chain[chain.length - 1]!)!;
    const next = outputEdges(project, last.id)
      .map((e) => nodeById(project, e.to.nodeId))
      .filter((n): n is GraphNode => !!n && n.type !== 'output');
    if (next.length !== 1 || chain.includes(next[0]!.id) || continues(project, next[0]!)?.id !== last.id) break;
    chain.push(next[0]!.id);
  }
  return chain;
}

/** The node each table starts at, in the project's order. */
export function tableHeads(project: Project): string[] {
  return project.nodes.filter((n) => n.type !== 'output' && !continues(project, n)).map((n) => n.id);
}

/** Whether the project has more than one table, so a map of them is worth its room. */
export const needsMap = (project: Project): boolean => tableHeads(project).length > 1;

/** One line of a table's step list: the node that starts it, a step of a Transform, or another node in the line. */
export interface TableStep {
  key: string;
  nodeId: string;
  /** The step's place in its Transform; undefined for a line that is a whole node. */
  stepIndex?: number;
  step?: Step;
  label: string;
  /** What kind of line it is, for its wording and icon. */
  kind: 'start' | 'step' | 'node';
}

const startLabel = (project: Project, node: GraphNode): string => {
  if (node.type === 'source') return `Opened ${project.sources.find((s) => s.id === node.sourceId)?.name ?? node.name}`;
  return node.name;
};

/** A table's work as one numbered list: where it starts, then every step of every Transform along it, in order. */
export function tableSteps(project: Project, nodeId: string): TableStep[] {
  return tableChain(project, nodeId).flatMap((id, i): TableStep[] => {
    const node = nodeById(project, id)!;
    if (i === 0 && node.type !== 'transform') return [{ key: id, nodeId: id, label: startLabel(project, node), kind: 'start' }];
    if (node.type === 'transform') return node.steps.map((step, stepIndex) => ({ key: step.id, nodeId: id, stepIndex, step, label: step.label, kind: 'step' as const }));
    return [{ key: id, nodeId: id, label: node.name, kind: 'node' }];
  });
}

/** The last place in a table: where a new step goes, and what Export exports. */
export function tableEnd(project: Project, nodeId: string): string | undefined {
  return tableChain(project, nodeId).at(-1);
}

/** The line of the list the table is showing: the viewed step, or the last line of the viewed node. */
export function viewedLine(lines: TableStep[], viewedNodeId: string | undefined, viewedStepIndex: number | undefined): number {
  if (!viewedNodeId) return -1;
  const exact = lines.findIndex((l) => l.nodeId === viewedNodeId && l.stepIndex === viewedStepIndex);
  if (exact >= 0 || viewedStepIndex != null) return exact;
  return lines.findLastIndex((l) => l.nodeId === viewedNodeId);
}

/** A table as the map of the tables shows it: one card for the whole line of work. */
export interface TableCard {
  /** The node the table starts at, which names it. */
  headId: string;
  /** The node it ends at: what a click on the card shows, and whose rows the card counts. */
  endId: string;
  name: string;
  /** Every node along it. */
  nodeIds: string[];
  /** The steps taken after it was opened or combined. */
  steps: number;
  /** The tables it is made from, by the node each starts at: the two sides of a join, the tables a query reads. */
  from: string[];
}

/** The project as tables: one card each, in the project's order, with the tables each is made from. */
export function tableCards(project: Project): TableCard[] {
  const heads = tableHeads(project);
  const headOf = new Map<string, string>();
  const chains = heads.map((h) => {
    const chain = tableChain(project, h);
    for (const id of chain) headOf.set(id, h);
    return chain;
  });
  return heads.map((headId, i) => {
    const chain = chains[i]!;
    const from = [...new Set(inputEdges(project, headId).flatMap((e) => headOf.get(e.from.nodeId) ?? []))].filter((h) => h !== headId);
    return { headId, endId: chain.at(-1)!, name: nodeById(project, headId)!.name, nodeIds: chain, steps: tableSteps(project, headId).length - 1, from };
  });
}

/**
 * The tables that could feed an input of a node that combines tables: every other table whose end can be wired
 * there. The table the node itself belongs to isn't offered, nor one it already reads or that reads it.
 */
export function tablesFor(project: Project, nodeId: string, port: Port): TableCard[] {
  return tableCards(project).filter((c) => !c.nodeIds.includes(nodeId) && canConnect(project, c.endId, nodeId, port).ok);
}

/** Wire a table, as its steps leave it, into an input of a node that combines tables: the table layout's way to connect. */
export function wireTable(project: Project, nodeId: string, port: Port, headId: string, edgeId = newId('e')): Project {
  const card = tableCards(project).find((c) => c.headId === headId);
  if (!card) return project;
  return connect(project, { id: edgeId, from: { nodeId: card.endId }, to: { nodeId, port } });
}
