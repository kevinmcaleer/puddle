import { useSession } from '../app/session';
import { useProjectStore, type Step } from '../model';

/** Select a step: the inspector edits it and, unless the table is pinned, the results table shows the data after it. */
export function viewStep(nodeId: string, index: number, step: Step | undefined) {
  useSession.getState().selectStep(step?.id ?? null);
  const { history, setView } = useProjectStore.getState();
  if (!history.present.view.pinned) setView({ viewedNodeId: nodeId, viewedStepIndex: step ? index : undefined });
}
