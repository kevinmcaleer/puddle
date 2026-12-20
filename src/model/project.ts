import { DEFAULT_PROJECT_NAME } from './projectName';
import { newId } from './ids';
import { pruneGroups } from './groups';
import { FORMAT_VERSION, ProjectZ, type Project } from './schema';

/** A new, empty project. `settings` overrides the defaults, e.g. how the layout in use adds steps. */
export function createProject(name = DEFAULT_PROJECT_NAME, at: Date = new Date(), settings: Partial<Project['settings']> = {}): Project {
  const iso = at.toISOString();
  return ProjectZ.parse({ id: newId('p'), name, formatVersion: FORMAT_VERSION, createdAt: iso, updatedAt: iso, settings: { queriesInPanel: true, ...settings } });
}

/** Validate and normalise a project from JSON (defaults filled in, groups naming missing nodes tidied). Throws a ZodError when it doesn't fit. */
export function parseProject(data: unknown): Project {
  return pruneGroups(ProjectZ.parse(data));
}
