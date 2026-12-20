import { newProjectSettings } from '../app/layout';
import { useSession } from '../app/session';
import { addSource, createProject, newId, useProjectStore, type Project, type Source } from '../model';
import { openNewProject, useWorkspace } from '../persistence/workspace';
import { knownFormat } from '../sources/detect';
import { useUrlFetches } from '../sources/url';
import { GUIDE_PATH, sampleAddress, sampleById, sampleProjectName, TAXI_TUTORIAL, type Sample, type SampleId } from './catalog';

/** Where the samples are served from in this page. */
const pageBase = () => (typeof document !== 'undefined' ? document.baseURI : 'http://localhost/');

/**
 * A new project for a sample: one URL source per file (marked as a sample, so it is read from wherever Puddle is
 * served), stacked down the canvas, and the sample's note. The first file is the one viewed.
 */
export function sampleProject(sample: Sample, base = pageBase(), at = new Date()): Project {
  let project: Project = { ...createProject(sampleProjectName(sample), at, newProjectSettings()), notes: sample.note };
  sample.files.forEach(({ file }, i) => {
    const source: Source = {
      id: newId('s'),
      name: file,
      kind: 'url',
      format: knownFormat(file) ?? 'csv',
      url: { href: sampleAddress(file, base).href, sample: file },
      parseOptions: {},
      detectedSchema: [],
    };
    project = addSource(project, source, { x: 80, y: 80 + i * 200 });
  });
  const first = project.nodes[0];
  return first ? { ...project, view: { ...project.view, viewedNodeId: first.id } } : project;
}

/** Resolves once none of these sources is still being fetched. */
function fetched(ids: string[]): Promise<void> {
  const done = () => ids.every((id) => {
    const f = useUrlFetches.getState().fetches[id];
    return f != null && f.state !== 'fetching';
  });
  if (done()) return Promise.resolve();
  return new Promise((resolve) => {
    const off = useUrlFetches.subscribe(() => {
      if (!done()) return;
      off();
      resolve();
    });
  });
}

/**
 * Open a sample as a new project, with its files read and its note open beside the canvas. Resolves once the files
 * are fetched (a file that couldn't be read shows its problem on its node, as any URL source does). Called by the
 * sample picker; the guided tour can call it to start on a sample.
 */
export async function openSample(id: SampleId | string, base = pageBase()): Promise<Project> {
  const sample = sampleById(id);
  if (!sample) throw new Error(`There’s no sample called ${id}.`);
  const project = sampleProject(sample, base);
  await openNewProject(project);
  // The note says what's wrong with the data, so it's the first thing to read.
  useSession.getState().setInspectorTab('notes');
  await fetched(project.sources.map((s) => s.id));
  // As it is now: reading a sample's text sets the read options its shape asks for (src/sources/url.ts).
  const now = useProjectStore.getState().history.present;
  return now.id === project.id ? now : project;
}

/** Open a sample, and if it can't be opened, say why on the home screen and in a notice rather than throwing. */
export async function openSampleOrSay(sample: Sample): Promise<void> {
  try {
    await openSample(sample.id);
  } catch (e) {
    const text = `Puddle couldn’t open the ${sample.title.toLowerCase()} sample: ${e instanceof Error ? e.message : String(e)}`;
    useWorkspace.setState({ error: text });
    useSession.getState().notify({ tone: 'fail', text });
  }
}

/** Open the user guide's taxi tutorial as a new project, with both of its files added (Help menu). */
export const startTaxiTutorial = () => openSampleOrSay(TAXI_TUTORIAL);

/** Where the user guide is, beside the app as served now. */
export const guideAddress = (base = pageBase()) => new URL(GUIDE_PATH, base).href;

/** Open the user guide in a new tab (Help menu). */
export const openUserGuide = () => void window.open(guideAddress(), '_blank', 'noopener,noreferrer');
