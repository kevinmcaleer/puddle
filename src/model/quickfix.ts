// Where a new step lands: on the Transform node it is aimed at, or on a new one placed in line with a Source, Join or Output
// (or after the Transform, when the project adds each step as a node). Quick fixes, the column menu and the Add menu all
// place steps this way.
import { addNode } from './edits';
import { inputEdges, nodeById, outputEdges } from './graph';
import { newId } from './ids';
import type { Project, Step } from './schema';
import { addStep } from './steps';

export interface Placed {
  project: Project;
  nodeId: string;
  stepIndex: number;
}

/** A node and, for a Transform, the step a new step goes after; no step means after its last. */
export interface StepTarget {
  nodeId: string;
  stepIndex?: number;
}

/** Add `step` where the viewed data is (see placeStepAt). Returns undefined when nothing is viewed. */
export function placeStep(project: Project, step: Step, newNodeId = newId('n')): Placed | undefined {
  const { viewedNodeId, viewedStepIndex } = project.view;
  return viewedNodeId ? placeStepAt(project, { nodeId: viewedNodeId, stepIndex: viewedStepIndex }, step, newNodeId) : undefined;
}

/**
 * Add `step` at `at`. On a Transform it goes after the step named (or at the end). On a Source or a Join, a new
 * Transform is put between it and everything it fed; on an Output, between it and its input. With the project's
 * `stepsAsNodes` setting, a Transform aimed at its last step gets a new Transform after it in the same way, so each
 * step is a node of its own; aimed at an earlier step, the step still goes in there, as a node after it would come
 * after the later steps too. Returns undefined when the node doesn't exist.
 */
export function placeStepAt(project: Project, at: StepTarget, step: Step, newNodeId = newId('n')): Placed | undefined {
  const node = nodeById(project, at.nodeId);
  if (!node) return undefined;
  const { stepIndex } = at;

  const last = node.type === 'transform' && (stepIndex == null || stepIndex >= node.steps.length - 1);
  const ownNode = project.settings.stepsAsNodes && node.type === 'transform' && node.steps.length > 0 && last;
  if (node.type === 'transform' && !ownNode) {
    const index = stepIndex == null ? node.steps.length : stepIndex + 1;
    return { project: addStep(project, node.id, step, index), nodeId: node.id, stepIndex: index };
  }

  // A project that stacks its steps keeps one list per table: a step aimed at the node before a Transform is that
  // Transform's first step, and one aimed at an Output is the last step of the Transform feeding it alone.
  if (!project.settings.stepsAsNodes) {
    const next = stackedNeighbour(project, node);
    if (next) {
      const index = node.type === 'output' ? next.steps.length : 0;
      return { project: addStep(project, next.id, step, index), nodeId: next.id, stepIndex: index };
    }
  }

  // The new node goes in line after `node`, like any node added from the Add menu; one squeezed in between `node`
  // and what it already fed, or before an Output, drops below the line so it's seen to be inserted.
  const outs = node.type === 'output' ? [] : outputEdges(project, node.id);
  const below = node.type === 'output' || outs.length > 0;
  const position = { x: node.position.x + (node.type === 'output' ? -296 : 296), y: node.position.y + (below ? 120 : 0) };
  // A Source, a Join or a Transform: Node → new Transform → everything it fed.
  if (node.type !== 'output') {
    const added = addNode(project, 'transform', position, node.id, newNodeId);
    const rewired = { ...added, edges: added.edges.map((e) => (outs.some((o) => o.id === e.id) ? { ...e, from: { nodeId: newNodeId } } : e)) };
    return { project: addStep(rewired, newNodeId, step), nodeId: newNodeId, stepIndex: 0 };
  }

  // Output: upstream → new Transform → Output.
  const [input] = inputEdges(project, node.id);
  const added = addNode(project, 'transform', position, input?.from.nodeId, newNodeId);
  const edges = input ? [...added.edges.filter((e) => e.id !== input.id), { id: newId('e'), from: { nodeId: newNodeId }, to: { nodeId: node.id, port: 0 as const } }] : added.edges;
  return { project: addStep({ ...added, edges }, newNodeId, step), nodeId: newNodeId, stepIndex: 0 };
}

/**
 * The Transform a step aimed at `node` stacks into: the one `node` feeds and nothing else does (so the step lands
 * exactly where a new node would), or for an Output the one feeding it and nothing else.
 */
function stackedNeighbour(project: Project, node: Project['nodes'][number]) {
  if (node.type === 'output') {
    const [input] = inputEdges(project, node.id);
    const up = input ? nodeById(project, input.from.nodeId) : undefined;
    return up?.type === 'transform' && outputEdges(project, up.id).length === 1 ? up : undefined;
  }
  const outs = outputEdges(project, node.id);
  const down = outs.length === 1 ? nodeById(project, outs[0]!.to.nodeId) : undefined;
  return down?.type === 'transform' && inputEdges(project, down.id).length === 1 ? down : undefined;
}
