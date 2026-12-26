import { useLayout } from '../app/layout';
import { suggestJoinKey } from '../compiler';
import { useFlowStore } from '../flow/status';
import { inputEdge, nodeById, setJoinSpec, tablesFor, useProject, useProjectStore, wireTable, type Port, type Project } from '../model';
import { Select } from '../ui';

/**
 * Wire a table into an input. A join that then has both its tables and nothing to match on yet gets the pair of
 * columns that look like its key, as joining two selected nodes on the canvas does.
 */
function pick(project: Project, nodeId: string, port: Port, headId: string): Project {
  const wired = wireTable(project, nodeId, port, headId);
  const node = nodeById(wired, nodeId);
  if (node?.type !== 'join' || node.joinSpec.keys.length) return wired;
  const columns = (side: 'left' | 'right') => {
    const from = inputEdge(wired, nodeId, side)?.from.nodeId;
    const status = from ? useFlowStore.getState().nodes[from]?.status : undefined;
    return status?.state === 'ok' ? status.columns : undefined;
  };
  const [left, right] = [columns('left'), columns('right')];
  const key = left && right ? suggestJoinKey(left, right) : undefined;
  return key ? setJoinSpec(wired, nodeId, { keys: [key] }) : wired;
}

/**
 * An input of a node that combines tables, where nothing is connected yet. The canvas layout wires it by dragging;
 * the table layout has no wires to drag, so it offers the other tables to pick from.
 */
export function TableInput({ nodeId, port, label }: { nodeId: string; port: Port; label: string }) {
  const project = useProject();
  const table = useLayout((s) => s.layout === 'table');
  const tables = table ? tablesFor(project, nodeId, port) : [];
  if (!table) return <>Not connected</>;
  if (!tables.length) return <span className="text-ink-muted">No other table yet. Add one from More.</span>;
  return (
    <Select
      aria-label={`${label} table`}
      data-testid={`table-input-${String(port)}`}
      value=""
      options={[{ value: '', label: 'Pick a table' }, ...tables.map((t) => ({ value: t.headId, label: t.name }))]}
      onChange={(e) => e.target.value && useProjectStore.getState().apply((p) => pick(p, nodeId, port, e.target.value))}
    />
  );
}
