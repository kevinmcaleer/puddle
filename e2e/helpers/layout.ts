// Puddle opens in the table layout: the table fills the window with its steps listed beside it. The canvas layout
// (every step a node, inspector beside, results below) is a choice kept on the device, under More. Most of the suite
// is about the canvas layout's flows, so the configs start every test with that choice made; a spec about the table
// layout starts as a new visitor does, with `test.use({ storageState: tableLayout })`.
const KEY = 'puddle.layout';

/** The browser state of a device where the canvas layout was chosen, for the app at `origin`. */
export const canvasLayout = (origin: string) => ({ cookies: [], origins: [{ origin, localStorage: [{ name: KEY, value: 'canvas' }] }] });

/** The browser state of a first visit: nothing kept, so the table layout. */
export const tableLayout = { cookies: [], origins: [] };
