import { create } from 'zustand';

/**
 * How the editor is laid out, on this device. Table: the table fills the window with its steps listed beside it, and a
 * map of the tables shows once there is more than one. Canvas: the canvas takes the top of the window, every step a
 * node on it, with the inspector beside it and the results below.
 */
export type Layout = 'table' | 'canvas';

const KEY = 'puddle.layout';

export function readLayout(storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage === 'undefined' ? undefined : localStorage): Layout {
  try {
    return storage?.getItem(KEY) === 'canvas' ? 'canvas' : 'table';
  } catch {
    return 'table';
  }
}

interface LayoutState {
  layout: Layout;
  setLayout: (layout: Layout) => void;
}

export const useLayout = create<LayoutState>((set) => ({
  layout: readLayout(),
  setLayout: (layout) => {
    try {
      if (layout === 'table') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, layout);
    } catch {
      // Storage is blocked (private window); the choice lasts for this tab only.
    }
    set({ layout });
  },
}));

/** A new project's steps: stacked into one list in the table layout, a node each on the canvas. */
export const newProjectSettings = (layout: Layout = useLayout.getState().layout) => ({ stepsAsNodes: layout === 'canvas' });
