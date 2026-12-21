import { ReactFlowProvider } from '@xyflow/react';
import { useEffect, useRef, useState } from 'react';
import { Canvas } from '../canvas/Canvas';
import { useFlowEvaluation } from '../flow/useFlowEvaluation';
import { Inspector } from '../inspector/Inspector';
import { needsMap, nodeById, offCanvasIds, tableEnd, tableSteps, useProject, viewedLine, useProjectStore, type AddableNodeType } from '../model';
import { FileBanners } from '../sources/ReconnectBanner';
import { openProjectDialog } from '../home/dialogs';
import { exportProject, goHome, importProject } from '../persistence/workspace';
import { QuickFixes } from '../quickfix/QuickFixes';
import { Suggestions } from '../quickfix/Suggestions';
import { showFailing } from '../rules';
import { useKeptTotal } from '../flow/kept';
import { nodeIssues, useAnalysisEntry, useAnalysisEvaluation } from '../analysis';
import { BarFixAll, FindingsHeadline } from '../analysis/FindingsHeadline';
import { ruleTally, useRuleStore } from '../flow/rules';
import { sampledUpstream, useSample, useViewProject } from '../flow/sample';
import { SampleBanner } from '../results/SampleBanner';
import { describeProfile } from '../results/profile';
import { exportAll, ExportBlockedBanner, ExportButton, ExportHereButton, exportViewed } from '../export';
import { QueryDesigner } from '../query/QueryDesigner';
import { SchemaView } from '../schema/SchemaView';
import { Relationships } from '../relationships/Relationships';
import { compareWith, offeredNode, togglePin, viewHere } from '../results/pin';
import { ResultsTable } from '../results/ResultsTable';
import { useResultsStore } from '../results/state';
import { ACCEPT } from '../sources/detect';
import { useAccessSources } from '../sources/access';
import { useArrowSources } from '../sources/arrow';
import { useConnectionSources } from '../sources/connection';
import { useExcelSources } from '../sources/excel';
import { useSchemaTableSync } from '../schemaTables/state';
import { LOAD_FAILURES, projectSchema } from '../compiler';
import { useRewrittenSources } from '../sources/rewrite';
import { useXmlSources } from '../sources/xml';
import { openUserGuide, startTaxiTutorial } from '../samples/open';
import { Tour } from '../tour/Tour';
import { tourStops } from '../tour/stops';
import { canResume, readProgress, startTourSafely, useTour } from '../tour/tour';
import { FormatDialog } from '../sources/FormatDialog';
import { UrlDialog } from '../sources/UrlDialog';
import { openUrlDialog } from '../sources/urlDialog';
import { WebPageDialog } from '../sources/WebPageDialog';
import { openWebPageDialog } from '../sources/webPageDialog';
import { ODataDialog } from '../sources/ODataDialog';
import { ConnectionDialog } from '../connections/ConnectionDialog';
import { DatabaseBrowser } from '../connections/DatabaseBrowser';
import { DocumentSchemaDialog } from '../connections/DocumentSchemaDialog';
import { openConnectionDialog } from '../connections/dialog';
import { openODataDialog } from '../sources/odataDialog';
import { cardKind } from '../canvas/kind';
import { AppSwitcher } from '../powertools/AppSwitcher';
import { Banner, Button, Menu, ResultsBar, StatusBadge, StatusStrip, Toolbar, useDisplayFormat, type MenuItem, type NodeKind } from '../ui';
import { ActivityControl } from './ActivityControl';
import { FileSetInputs } from '../sources/FileSetInputs';
import { ADD_AFTER_SELECTION, addFiles, addFileSet, addNodeAfterSelection, addSchemaTable, addTableFromSql, cancelWiring, chooseFiles as pickSourceFiles, addPastedText, groupSelection, layoutFlow, openSelected, pasteFromClipboard, searchAddStep, selectNeighbour, startWiring, viewSelected } from './actions';
import { useEngineStore, type EngineStatus } from './engine';
import { ResultsPanel } from './ResultsPanel';
import { isSmallFlow } from './resultsHeight';
import { Console } from '../console/Console';
import { SqlDockPane } from './SqlDock';
import { ShortcutsDialog } from './ShortcutsDialog';
import { openTemplates } from '../templates/actions';
import { TemplateDialogs } from '../templates/TemplateDialogs';
import { openExportRecipe, openRecipeFile } from '../recipes/actions';
import { RecipeAttachBanner, RecipeDialogs } from '../recipes/RecipeDialogs';
import { shortcutText, withShortcut, type GlobalShortcutId } from './shortcuts';
import { useShortcuts } from './useShortcuts';
import { PROVIDER_IDS, PROVIDERS, useSync } from '../sync';
import { openSyncDialog } from '../sync/dialogs';
import { SyncConflictBanner } from '../sync/SyncDialogs';
import { inspectorShown, useSession } from './session';
import { afterSelection, nodeItems } from './addMenu';
import { useLayout } from './layout';
import { TableMap } from './TableMap';
import { TableRail } from './TableRail';
import { droppedFiles } from '../sources/handles';
import { showView } from './views';
import { ProjectPanel } from './ProjectPanel';
import { ViewSwitcher } from './ViewSwitcher';

function EngineBadge({ status }: { status: EngineStatus }) {
  if (status.state === 'loading') return <StatusBadge status="pending">Starting DuckDB</StatusBadge>;
  if (status.state === 'failed') return <StatusBadge status="fail" title={status.message}>DuckDB didn't start</StatusBadge>;
  const { bundle, version } = status.info;
  return (
    <span data-testid="engine-ready" data-bundle={bundle} title={`DuckDB ${version}, ${bundle} bundle`}>
      DuckDB {version}
    </span>
  );
}

/** Pinned, a node selected elsewhere can take the table's place or sit beside it. */
function PinOffer() {
  const project = useProject();
  const selected = useSession((s) => s.selectedNodeId);
  const node = offeredNode(project, selected);
  if (!node) return null;
  return (
    <div className="flex items-center gap-2 px-3 pb-2" data-testid="pin-offer">
      <span className="text-label text-ink-muted">{node.name} is selected.</span>
      <Button size="sm" variant="secondary" icon="eye" onClick={() => viewHere(node.id)}>
        View here
      </Button>
      <Button size="sm" variant="secondary" icon="compare" onClick={() => compareWith(node.id)}>
        Compare
      </Button>
    </div>
  );
}

function ResultsTitle({ table = false }: { table?: boolean }) {
  const project = useProject();
  const node = project.view.viewedNodeId ? nodeById(project, project.view.viewedNodeId) : undefined;
  const consoleOpen = useSession((s) => s.consoleOpen);
  const valueFilter = useSession((s) => s.valueFilter);
  if (!node) return <ResultsBar title="Nothing to view yet" kind="output" />;
  const step = project.view.viewedStepIndex;
  const kind: NodeKind = cardKind(node.type);
  const pinned = project.view.pinned;
  const loadFailures = project.view.failingRuleId === LOAD_FAILURES ? { label: 'rows that can’t load' } : undefined;
  const failing = loadFailures ?? (project.view.failingRuleId ? node.rules.find((r) => r.id === project.view.failingRuleId) : undefined);
  // The table layout names the table, not the node along it, and counts steps as its list beside the table does.
  const lines = table ? tableSteps(project, node.id) : [];
  const head = lines[0] ? nodeById(project, lines[0].nodeId) : undefined;
  const name = table && node.type !== 'output' ? (head?.name ?? node.name) : node.name;
  const line = viewedLine(lines, node.id, step);
  const at = table ? (line >= 0 && line < lines.length - 1 ? `step ${line + 1} of ${lines.length}` : undefined) : step == null ? undefined : `step ${step + 1}`;
  // One value picked in the values list: the table shows only its rows, and says so.
  const only = !failing && valueFilter && valueFilter.nodeId === node.id && valueFilter.stepIndex === step ? ` · only ${valueFilter.column} ${valueFilter.value == null ? 'empty' : `“${valueFilter.value}”`}` : '';
  const title = (loadFailures ? `${name} · ${loadFailures.label}` : failing ? `${name} · failing ${failing.label}` : at ? `${name} · ${at}` : name) + only;
  const pin = (
    <Button
      variant="ghost"
      size="sm"
      icon="pin"
      iconOnly
      aria-label={pinned ? 'Unpin results' : 'Pin results'}
      title={withShortcut(pinned ? 'Unpin results' : 'Pin results', 'pin')}
      aria-pressed={pinned}
      className={pinned ? 'text-accent-ink' : undefined}
      data-testid="pin-toggle"
      onClick={togglePin}
    />
  );
  return (
    <ResultsBar
      title={<span data-testid="results-title">{title}</span>}
      kind={kind}
      pinned={pinned}
      action={table ? undefined : (
        <>
          <Button
            variant="ghost"
            size="sm"
            icon="code"
            iconOnly
            aria-label={consoleOpen ? 'Hide the SQL console' : 'Show the SQL console'}
            title={consoleOpen ? 'Hide the SQL console' : 'Show the SQL console'}
            aria-pressed={consoleOpen}
            className={consoleOpen ? 'text-accent-ink' : undefined}
            data-testid="console-toggle"
            onClick={() => useSession.getState().setConsoleOpen(!consoleOpen)}
          />
          {pin}
          {node.type === 'output' && !failing && <ExportButton node={node} formats />}
          {/* Not at a step part way through a Transform: an export is of the node's rows, which aren't the ones shown there. */}
          {node.type !== 'output' && !failing && (step == null || (node.type === 'transform' && step === node.steps.length - 1)) && <ExportHereButton node={node} />}
        </>
      )}
    >
      <PinOffer />
      <SampleBanner />
      {!failing && step == null && <FindingsHeadline node={node} />}
      {node.type === 'output' && !failing && <ExportBlockedBanner node={node} className="px-3 pb-2" />}
      {failing ? (
        <div className="px-3 pb-2">
          <Button size="sm" variant="secondary" onClick={() => showFailing(node.id, undefined)}>
            Show all rows
          </Button>
        </div>
      ) : (
        <div className="flex items-start gap-2">
          {/* The table layout offers the few steps that fit the selected columns, previewed before they are applied. */}
          {table ? <Suggestions /> : <QuickFixes />}
          {/* The headline, while it shows, carries Fix all. */}
          <div className="ml-auto px-3 pb-2 empty:hidden">
            <BarFixAll node={node} headlineShown={step == null} />
          </div>
        </div>
      )}
    </ResultsBar>
  );
}

/** Help: the user guide, its taxi tutorial, the guided tour (from the start, or from where it was left) and the keyboard shortcuts. */
function HelpMenu() {
  // Read when the menu opens, so it knows how far the tour got.
  const [progress, setProgress] = useState(readProgress);
  const running = useTour((s) => s.projectId != null);
  const resume = !running && canResume(progress) ? progress.stop : undefined;
  return (
    <Menu
      label={<span className="sr-only">Help</span>}
      button={{ variant: 'ghost', icon: 'help', iconOnly: true, 'aria-label': 'Help', title: 'Help', ...{ 'data-testid': 'help-menu' } }}
      onOpenChange={(open) => open && setProgress(readProgress())}
      items={[
        { label: 'User guide', icon: 'notes', onSelect: openUserGuide },
        { label: 'Start the taxi tutorial', icon: 'source', onSelect: () => void startTaxiTutorial() },
        ...(resume != null ? [{ label: 'Resume the tour', icon: 'info' as const, hint: `Stop ${resume + 1} of ${tourStops().length}`, onSelect: () => startTourSafely(resume) }] : []),
        { label: 'Take the tour', icon: 'info', onSelect: () => startTourSafely() },
        { label: 'Keyboard shortcuts', icon: 'keyboard', shortcut: shortcutText('help'), onSelect: () => useSession.getState().setShortcutsOpen(true) },
      ]}
    />
  );
}


/** The strip's sync badge: nothing for a project that doesn't sync. */
function useSyncBadge() {
  const status = useSync((s) => s.status);
  const provider = useSync((s) => s.provider);
  const error = useSync((s) => s.error);
  const label = provider && PROVIDERS[provider]?.label;
  if (status === 'off' || !label) return {};
  const title = {
    synced: `Saved to ${label}`,
    pending: `Changes are on their way to ${label}`,
    offline: `Offline: changes sync to ${label} when you’re back online`,
    conflict: `The ${label} copy changed too: choose which version to keep`,
    error: error ?? `Couldn’t sync to ${label}`,
  }[status];
  return { sync: status, syncTitle: title };
}

function Strip() {
  const engine = useEngineStore((s) => s.status);
  const syncBadge = useSyncBadge();
  const project = useProject();
  const viewed = project.view.viewedNodeId;
  const { rows, cols, ms, profile } = useResultsStore();
  const selected = useSession((s) => s.selectedColumns);
  const kept = useKeptTotal();
  const node = viewed ? nodeById(project, viewed) : undefined;
  const results = useRuleStore((s) => (viewed ? s.nodes[viewed]?.results : undefined));
  const analysis = useAnalysisEntry(viewed ?? '');
  const sample = useSample(project);
  const display = useDisplayFormat();
  const end = (
    <>
      <ActivityControl />
      <EngineBadge status={engine} />
    </>
  );
  if (!node) return <StatusStrip kept={kept} end={end} {...syncBadge} />;
  const one = selected.length === 1 ? selected[0]! : undefined;
  const p = one ? profile?.[one] : undefined;
  const sampled = sampledUpstream(project, node.id, sample).length > 0;
  const rules = ruleTally(node.rules, results);
  const issues = analysis?.state === 'ok' ? nodeIssues(project, node, analysis).open.length : undefined;
  const detail = (
    <>
      {rules && sampled && <span data-testid="rules-on-sample">Rules checked on the sample</span>}
      {one && p && <span data-testid="column-profile">{one} · {describeProfile(p, display)}</span>}
    </>
  );
  return <StatusStrip rows={rows} cols={cols} ms={ms} rules={rules} issues={issues} onIssues={() => useSession.getState().showIssues(node.id)} kept={kept} sample={sampled && sample ? sample.rows : undefined} detail={(rules && sampled) || (one && p) ? detail : undefined} end={end} {...syncBadge} />;
}

/** The table layout's Export, top right: the table in view leaves through the Output after its last step, added on the first export. */
function ToolbarExport() {
  const project = useProject();
  const viewed = project.view.viewedNodeId ? nodeById(project, project.view.viewedNodeId) : undefined;
  if (!viewed) return null;
  if (viewed.type === 'output') return <ExportButton node={viewed} size="md" formats />;
  const end = nodeById(project, tableEnd(project, viewed.id) ?? viewed.id) ?? viewed;
  return <ExportHereButton node={end} size="md" primary />;
}

/** A message for the person (why something was refused, what an export did), where the canvas would show it. */
function Notice() {
  const notice = useSession((s) => s.notice);
  if (!notice) return null;
  return (
    <div className="mx-auto w-full max-w-[560px] px-4 pt-2" data-testid="canvas-notice">
      <Banner tone={notice.tone} action={<Button variant="ghost" size="sm" onClick={() => useSession.getState().notify(null)}>Dismiss</Button>}>
        {notice.text}
      </Banner>
    </div>
  );
}

/**
 * The fixed layout every feature lives in: toolbar on top, canvas in the centre, inspector docked right,
 * results docked below the canvas, status strip underneath. The toolbar keeps to eight controls: the app switcher, the
 * wordmark (the way back to every project), the project menu, Add, undo, redo, Help and the inspector toggle; the rest
 * lives in menus or on the canvas.
 */
export function AppShell() {
  const project = useProject();
  const viewProject = useViewProject();
  const { undo, redo } = useProjectStore();
  const canUndo = useProjectStore((s) => s.history.past.length > 0);
  const canRedo = useProjectStore((s) => s.history.future.length > 0);
  const layout = useLayout((s) => s.layout);
  const tableLayout = layout === 'table';
  const mapChoice = useSession((s) => s.mapOpen);
  const inspectorOpen = inspectorShown(useSession((s) => s.inspectorOpen), project.nodes.length);
  // The project panel shows itself once a query is listed in it only; after that it is as the person left it.
  const outlineChoice = useSession((s) => s.outlineOpen);
  const outlineOpen = outlineChoice ?? offCanvasIds(project).size > 0;
  const browsing = useSession((s) => s.browsingConnectionId);
  const consoleOpen = useSession((s) => s.consoleOpen);
  const designerId = useSession((s) => s.designerNodeId);
  const selectedId = useSession((s) => s.selectedNodeId);
  const hasSelection = !!selectedId && !!nodeById(project, selectedId);
  const designing = designerId ? nodeById(project, designerId) : undefined;
  const schemaOpen = useSession((s) => s.schemaOpen);
  // The Schema view belongs to the project it was opened on.
  useEffect(() => () => useSession.getState().setSchemaOpen(false), [project.id]);
  const relationshipsOpen = useSession((s) => s.relationshipsOpen);
  /** The view shown in place of the canvas, if one is open. */
  const covering = schemaOpen ? <SchemaView /> : relationshipsOpen ? <Relationships /> : designing?.type === 'query' ? <QueryDesigner node={designing} /> : null;
  // The relationships view belongs to the project it was opened on.
  useEffect(() => () => useSession.getState().setRelationshipsOpen(false), [project.id]);
  const fileInput = useRef<HTMLInputElement>(null);
  const setInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLElement>(null);
  const inspector = useRef<HTMLElement>(null);
  // The inspector may only be drawn on the next render (it was hidden, or the notes were showing).
  const focusInspector = () => requestAnimationFrame(() => inspector.current?.focus());
  const hasOutput = project.nodes.some((n) => n.type === 'output');
  const schemaTables = projectSchema(project.schema.dbml).tables;
  useExcelSources();
  useAccessSources();
  useArrowSources();
  useConnectionSources();
  useXmlSources();
  useRewrittenSources();
  useSchemaTableSync();
  useFlowEvaluation();
  useAnalysisEvaluation();

  const importInput = useRef<HTMLInputElement>(null);
  const recipeInput = useRef<HTMLInputElement>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuPending = useSession((s) => s.addMenuPending);
  const chooseFiles = () => void pickSourceFiles(() => fileInput.current?.click());

  const session = useSession.getState;
  /** A canvas key does nothing while the Schema view covers the canvas, and the key goes on to the view. */
  const onCanvas = (run: () => void | boolean) => () => (session().schemaOpen || session().relationshipsOpen ? false : run());
  const actions: Record<GlobalShortcutId, () => void | boolean> = {
    help: () => session().setShortcutsOpen(true),
    undo,
    redo,
    'toggle-inspector': () => session().setInspectorOpen(!inspectorShown(session().inspectorOpen, useProjectStore.getState().history.present.nodes.length)),
    'add-source': chooseFiles,
    'add-database': () => openConnectionDialog('add'),
    'add-transform': onCanvas(() => (useLayout.getState().layout === 'table' && !project.nodes.length ? false : session().requestAddMenu())),
    'add-output': onCanvas(() => addNodeAfterSelection('output')),
    layout: onCanvas(() => project.nodes.length > 0 && layoutFlow()),
    group: onCanvas(groupSelection),
    rename: onCanvas(() => (session().selectedNodeIds.length === 1 ? session().askRename(session().selectedNodeIds[0]!) : false)),
    'focus-canvas': () => canvas.current?.focus(),
    'select-upstream': onCanvas(() => selectNeighbour('upstream')),
    'select-downstream': onCanvas(() => selectNeighbour('downstream')),
    'select-above': onCanvas(() => selectNeighbour('above')),
    'select-below': onCanvas(() => selectNeighbour('below')),
    view: viewSelected,
    export: () => void exportViewed(),
    'export-all': () => void exportAll(),
    'toggle-results': () => session().setResultsOpen(!session().resultsOpen),
    pin: togglePin,
    'add-step': searchAddStep,
    'open-node': () => (session().schemaOpen || session().relationshipsOpen ? false : openSelected(focusInspector)),
    connect: onCanvas(startWiring),
    cancel: onCanvas(cancelWiring),
    'show-canvas': () => showView(project, 'canvas'),
    'show-relationships': () => showView(project, 'relationships'),
    'show-designer': () => showView(project, 'designer'),
    'show-schema': () => showView(project, 'schema'),
  };
  useShortcuts(actions, (text) => void addPastedText(text));

  // Nodes and steps go after the selected node, so with nothing selected the Add menu leaves them out (principle 2).
  const after = afterSelection(ADD_AFTER_SELECTION, hasSelection);

  // The results take most of the window while the canvas shows a small flow; the other views, and the SQL console on
  // an empty project, need their usual room.
  const resultsFlow = !project.nodes.length && !consoleOpen ? 'empty' : !covering && isSmallFlow(project.nodes) ? 'small' : 'grown';

  // The table layout: the table and its steps fill the window; a view opened from More takes the canvas layout's body.
  const tableBody = tableLayout && !covering;
  const hasNodes = project.nodes.length > 0;
  const mapShown = tableBody && hasNodes && (mapChoice ?? needsMap(project));
  /** Show the inspector in the step list's place, on one of its tabs. */
  const openRail = (tab: 'node' | 'project' | 'notes') => {
    const viewed = project.view.viewedNodeId;
    if (tab === 'node' && viewed && session().selectedNodeId !== viewed) session().select(viewed);
    session().setInspectorTab(tab);
    session().setRailInspector(true);
  };
  /** A node from More goes after the table in view, as one from the Add menu goes after the selected node. */
  const addAfterTable = (type: AddableNodeType) => {
    const end = tableEnd(project, session().selectedNodeId ?? project.view.viewedNodeId ?? '');
    if (end && session().selectedNodeId !== end) session().select(end);
    addNodeAfterSelection(type);
  };
  const more: MenuItem[] = [
    { label: 'Add a table', icon: 'source', hint: 'Any data file', shortcut: shortcutText('add-source'), group: 'Bring in', onSelect: chooseFiles },
    { label: 'Paste a table', icon: 'paste', group: 'Bring in', onSelect: () => void pasteFromClipboard() },
    { label: 'Connect a database', icon: 'database', shortcut: shortcutText('add-database'), group: 'Bring in', onSelect: () => openConnectionDialog('add') },
    { label: 'Files as one table', icon: 'source', hint: 'Many files', group: 'More ways in', onSelect: () => setInput.current?.click() },
    { label: 'Folder as one table', icon: 'source', hint: 'Its files', group: 'More ways in', onSelect: () => folderInput.current?.click() },
    { label: 'From URL', icon: 'link', hint: 'https address', group: 'More ways in', onSelect: () => openUrlDialog() },
    { label: 'From web page', icon: 'web', hint: 'Its tables', group: 'More ways in', onSelect: () => openWebPageDialog() },
    { label: 'From OData feed', icon: 'database', hint: 'Its entity sets', group: 'More ways in', onSelect: () => openODataDialog() },
    ...(hasNodes
      ? nodeItems({ addNode: addAfterTable, addStep: () => undefined })
          .filter((i) => i.label !== 'Output')
          .map((i) => ({ ...i, shortcut: undefined, group: 'Combine and query' }))
      : []),
    { label: 'Rules', icon: 'check', hint: 'Keep it tidy next time', group: 'Check', disabled: !hasNodes, onSelect: () => openRail('node') },
    { label: 'Relationships', icon: 'relationships', hint: 'Tables and keys', group: 'Check', onSelect: () => session().setRelationshipsOpen(true) },
    { label: 'Schema', icon: 'schema', hint: 'Design tables in DBML', group: 'Check', onSelect: () => session().setSchemaOpen(true) },
    { label: 'SQL shell', icon: 'code', group: 'Work in SQL', checked: consoleOpen, toggle: true, onSelect: () => session().setConsoleOpen(!consoleOpen) },
    { label: 'Table from SQL', icon: 'code', hint: 'CREATE TABLE', group: 'Work in SQL', onSelect: addTableFromSql },
    ...(hasNodes ? [{ label: 'Map of the tables', icon: 'layout' as const, group: 'Project', checked: !!mapShown, toggle: true, onSelect: () => session().setMapOpen(!mapShown) }] : []),
    { label: 'Table details', icon: 'transform', hint: 'Name, columns, how it is read', group: 'Project', disabled: !hasNodes, onSelect: () => openRail('node') },
    { label: 'Notes', icon: 'notes', group: 'Project', onSelect: () => openRail('notes') },
    { label: 'Templates', icon: 'template', hint: 'Saved steps', group: 'Project', onSelect: openTemplates },
    { label: 'Settings', icon: 'transform', group: 'Project', onSelect: () => openRail('project') },
    { label: 'Canvas layout', icon: 'layout', hint: 'Every step a node', group: 'Project', onSelect: () => useLayout.getState().setLayout('canvas') },
    { label: 'Take the tour', icon: 'info', group: 'Help', onSelect: () => startTourSafely() },
    { label: 'User guide', icon: 'notes', group: 'Help', onSelect: openUserGuide },
    { label: 'Start the taxi tutorial', icon: 'source', group: 'Help', onSelect: () => void startTaxiTutorial() },
    { label: 'Keyboard shortcuts', icon: 'keyboard', shortcut: shortcutText('help'), group: 'Help', onSelect: () => session().setShortcutsOpen(true) },
  ];

  return (
    <ReactFlowProvider>
      <div className={`grid h-full min-w-[960px] bg-surface-panel text-body text-ink ${tableBody ? 'grid-rows-[auto_auto_minmax(0,1fr)_auto]' : 'grid-rows-[auto_auto_minmax(0,1fr)_auto_auto]'}`} data-layout={layout}>
        <h1 className="sr-only">{project.name}</h1>
        <Toolbar
          onHome={() => void goHome()}
          switcher={<AppSwitcher />}
          project={project.name}
          projectMenu={[
            { label: 'Rename', icon: 'text', onSelect: () => openProjectDialog({ kind: 'rename', id: project.id, name: project.name }) },
            { label: 'Relationships', icon: 'relationships', hint: 'Tables and keys, DBML', onSelect: () => session().setRelationshipsOpen(true) },
            { label: 'Schema', icon: 'schema', hint: 'Design tables in DBML', onSelect: () => session().setSchemaOpen(true) },
            { label: 'Databases', icon: 'database', hint: 'Connections', onSelect: () => openConnectionDialog('manage') },
            { label: 'Save project file', icon: 'export', hint: '.puddle.json', onSelect: exportProject },
            { label: 'Open project file', icon: 'source', onSelect: () => importInput.current?.click() },
            { label: 'Share as recipe', icon: 'template', hint: 'Steps, no data', onSelect: () => openExportRecipe() },
            { label: 'Open recipe', icon: 'template', hint: '.puddle-recipe.json', onSelect: () => recipeInput.current?.click() },
            ...PROVIDER_IDS.map((id) => ({ label: `Sync to ${PROVIDERS[id]!.label}`, icon: 'refresh' as const, onSelect: () => openSyncDialog({ kind: 'project', provider: id }) })),
            { label: 'Export all', icon: 'export', hint: hasOutput ? 'Every Output node' : 'No Output node yet', shortcut: shortcutText('export-all'), disabled: !hasOutput, onSelect: () => void exportAll() },
            ...(tableLayout ? [] : [{ label: 'Table layout', icon: 'table' as const, hint: 'The table first, steps as a list', onSelect: () => useLayout.getState().setLayout('table') }]),
            { label: 'All projects', icon: 'layout', onSelect: () => void goHome() },
          ]}
        >
          {tableLayout ? (
            <>
              {hasNodes && (
                <>
                  <Button variant="ghost" icon="undo" iconOnly aria-label="Undo" title={withShortcut('Undo', 'undo')} disabled={!canUndo} onClick={undo} />
                  <Button variant="ghost" icon="redo" iconOnly aria-label="Redo" title={withShortcut('Redo', 'redo')} disabled={!canRedo} onClick={redo} />
                </>
              )}
              <Menu label="More" button={{ variant: 'ghost', icon: 'more', ...{ 'data-testid': 'more-menu' } }} items={more} collapsed={['More ways in', 'Combine and query']} search="Search More" scroll />
              <ToolbarExport />
            </>
          ) : (
            <>
              <Menu
                label="Add"
                button={{ variant: 'primary', icon: 'plus', ...{ 'data-tour': 'add-node' } }}
                search="Search steps and nodes"
                scroll
                open={addMenuOpen || addMenuPending}
                onOpenChange={(next) => {
                  setAddMenuOpen(next);
                  if (!next) session().clearAddMenu();
                }}
                items={[
                  { label: 'Choose files', icon: 'source', hint: 'Any data file', shortcut: shortcutText('add-source'), group: 'Sources', onSelect: chooseFiles },
                  { label: 'Files as one table', icon: 'source', hint: 'Many files', group: 'Sources', onSelect: () => setInput.current?.click() },
                  { label: 'Folder as one table', icon: 'source', hint: 'Its files', group: 'Sources', onSelect: () => folderInput.current?.click() },
                  { label: 'From URL', icon: 'link', hint: 'https address', group: 'Sources', onSelect: () => openUrlDialog() },
                  { label: 'From web page', icon: 'web', hint: 'Its tables', group: 'Sources', onSelect: () => openWebPageDialog() },
                  { label: 'From OData feed', icon: 'database', hint: 'Its entity sets', group: 'Sources', onSelect: () => openODataDialog() },
                  { label: 'From database', icon: 'database', hint: 'A connection', shortcut: shortcutText('add-database'), group: 'Sources', onSelect: () => openConnectionDialog('add') },
                  { label: 'Paste from clipboard', icon: 'paste', group: 'Sources', onSelect: () => void pasteFromClipboard() },
                  { label: 'From template', icon: 'template', hint: 'Saved steps', group: 'Nodes', onSelect: openTemplates },
                  // A table made by a query: after the selected nodes, or standing alone with rows of its own.
                  { label: 'Table from SQL', icon: 'code', hint: 'CREATE TABLE', group: 'Nodes', onSelect: addTableFromSql },
                  // Every table designed in the Schema view, as a node holding its rows (the selected node, if any, loads into it).
                  ...schemaTables.map((t) => ({ label: t.name, icon: 'schema' as const, hint: t.schema === 'public' ? 'Schema table' : `Schema table in ${t.schema}`, group: 'Schema tables', onSelect: () => addSchemaTable(t.schema, t.name) })),
                  ...after.items,
                ]}
                collapsed={after.collapsed}
                note={after.note}
              />
              <Button variant="ghost" icon="undo" iconOnly aria-label="Undo" title={withShortcut('Undo', 'undo')} disabled={!canUndo} onClick={undo} />
              <Button variant="ghost" icon="redo" iconOnly aria-label="Redo" title={withShortcut('Redo', 'redo')} disabled={!canRedo} onClick={redo} />
              <HelpMenu />
              <Button
                variant="ghost"
                icon={inspectorOpen ? 'sidebar-close' : 'sidebar-open'}
                iconOnly
                aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
                title={withShortcut(inspectorOpen ? 'Hide inspector' : 'Show inspector', 'toggle-inspector')}
                aria-expanded={inspectorOpen}
                data-testid="inspector-toggle"
                onClick={() => session().setInspectorOpen(!inspectorOpen)}
              />
            </>
          )}
        </Toolbar>
        <div>
          <SyncConflictBanner />
          <RecipeAttachBanner />
        </div>
        <input
          ref={importInput}
          type="file"
          accept=".json,application/json"
          hidden
          data-testid="import-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void importProject(file);
          }}
        />
        <input
          ref={recipeInput}
          type="file"
          accept=".json,application/json"
          hidden
          data-testid="recipe-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void openRecipeFile(file);
          }}
        />
        <FileSetInputs files={setInput} folder={folderInput} onFiles={(files) => void addFileSet(files)} testId="file-set-input" />
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPT}
          hidden
          data-testid="file-input"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            void addFiles(files);
          }}
        />

        {tableBody ? (
          hasNodes ? (
            <div className="grid min-h-0" style={{ gridTemplateRows: mapShown ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
              {mapShown && (
                <div className="relative min-h-0 border-b border-line" data-testid="table-map" aria-label="Map of the tables">
                  <TableMap />
                  <div className="absolute right-3 top-3 z-panel">
                    <Button size="sm" variant="secondary" onClick={() => session().setMapOpen(false)}>Hide map</Button>
                  </div>
                </div>
              )}
              <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_var(--size-inspector)]">
                <main
                  ref={canvas}
                  tabIndex={-1}
                  className="flex min-h-0 min-w-0 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                  aria-label="Table"
                  onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
                  onDrop={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return;
                    e.preventDefault();
                    // Handles (Chromium) must be asked for before anything is awaited, while the drop's data is still readable.
                    void droppedFiles(e.dataTransfer).then((files) => addFiles(files));
                  }}
                >
                  {!mapShown && (
                    <>
                      <FileBanners />
                      <Notice />
                    </>
                  )}
                  <section className="flex min-h-0 flex-1 flex-col" aria-label="Results" data-testid="results-panel">
                    <div className="border-b border-line has-[.is-pinned]:bg-accent-tint [&_.ui-resultsbar]:border-b-0">
                      <ResultsTitle table />
                    </div>
                    <div className="flex min-h-0 flex-1">
                      <SqlDockPane />
                      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
                        <div className="min-h-0 flex-1">
                          <ResultsTable project={viewProject} />
                        </div>
                        {consoleOpen && <Console project={viewProject} />}
                      </div>
                    </div>
                  </section>
                </main>
                <aside ref={inspector} tabIndex={-1} className="min-h-0 overflow-hidden border-l border-line bg-surface-panel focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand" aria-label="Steps" data-testid="inspector">
                  {browsing ? <DatabaseBrowser connectionId={browsing} /> : <TableRail />}
                </aside>
              </div>
            </div>
          ) : (
            <main ref={canvas} tabIndex={-1} className="min-h-0" aria-label="Start">
              <Canvas onAddSource={chooseFiles} onLayout={layoutFlow} />
            </main>
          )
        ) : (
          <>
            <div className="grid min-h-0" style={{ gridTemplateColumns: [outlineOpen && 'calc(var(--size-inspector) * 0.7)', 'minmax(0, 1fr)', inspectorOpen && 'var(--size-inspector)'].filter(Boolean).join(' ') }}>
              {outlineOpen && <ProjectPanel />}
              <main ref={canvas} tabIndex={-1} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand" aria-label="Canvas">
                <ViewSwitcher outlineOpen={outlineOpen} />
                {covering ? (
                  // The canvas shows the banners about files to reconnect itself; the views that cover it show them above.
                  <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)]">
                    <FileBanners />
                    <div className="min-h-0">{covering}</div>
                  </div>
                ) : (
                  <div className="min-h-0">
                    <Canvas onAddSource={chooseFiles} onLayout={layoutFlow} />
                  </div>
                )}
              </main>

              {inspectorOpen && (
                <aside ref={inspector} tabIndex={-1} className="min-h-0 overflow-hidden border-l border-line bg-surface-panel focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand" aria-label="Inspector" data-testid="inspector">
                  {browsing ? <DatabaseBrowser connectionId={browsing} /> : <Inspector />}
                </aside>
              )}
            </div>

            <ResultsPanel bar={<ResultsTitle />} flow={resultsFlow}>
              <div className="flex h-full min-h-0">
                <SqlDockPane />
                <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
                  <div className="min-h-0 flex-1">
                    <ResultsTable project={viewProject} />
                  </div>
                  {consoleOpen && <Console project={viewProject} />}
                </div>
              </div>
            </ResultsPanel>

          </>
        )}

        <Strip />
      </div>
      <UrlDialog onChooseFile={chooseFiles} />
      <FormatDialog />
      <WebPageDialog />
      <ODataDialog />
      <ConnectionDialog />
      <DocumentSchemaDialog />
      <ShortcutsDialog />
      <TemplateDialogs />
      <RecipeDialogs />
      <Tour />
    </ReactFlowProvider>
  );
}
