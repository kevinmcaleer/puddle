import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectRows, fixture, openApp } from './helpers/app';
import { tableLayout } from './helpers/layout';

// A first visit: Puddle opens with the table filling the window and its steps listed beside it (#305). The rest of
// the suite starts in the canvas layout (see helpers/layout.ts).
test.use({ storageState: tableLayout });

const steps = (page: Page) => page.getByTestId('table-rail').getByRole('listbox', { name: 'Applied steps' }).getByRole('option');

/** Pick files in the system file chooser that `open` brings up. */
async function choose(page: Page, files: string[], open: () => Promise<void>) {
  const chooser = page.waitForEvent('filechooser');
  await open();
  await (await chooser).setFiles(files);
}

test('a file is opened, fixed, looked at step by step and exported beside its table, with no canvas', async ({ page }) => {
  await openApp(page);
  // The start screen is the drop zone and its three ways in: no canvas controls, no Add menu, no inspector.
  await expect(page.getByTestId('welcome-actions').getByRole('button')).toHaveText(['Choose a file', 'Paste a table', 'Connect a database']);
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('inspector')).toHaveCount(0);

  await choose(page, [fixture('messy.csv')], () => page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click());
  await expectRows(page, 5);
  // The table has the window; its one line so far is where it was opened. One table needs no map.
  await expect(page.getByTestId('results-title')).toHaveText('messy.csv');
  await expect(steps(page)).toHaveText(['1Opened messy.csv']);
  await expect(page.getByTestId('table-map')).toHaveCount(0);
  await expect(page.locator('.react-flow__node')).toHaveCount(0);

  // Fix all: the fixes are lines of the one list, not nodes; the receipt stands beside the table until it is closed.
  await page.getByTestId('results-panel').getByRole('button', { name: 'Fix 7 issues' }).click();
  await expectRows(page, 4);
  await page.getByTestId('fix-receipt').getByRole('button', { name: 'Close the receipt' }).click();
  await expect(steps(page)).toHaveCount(7);
  await expect(page.getByTestId('table-map')).toHaveCount(0);

  // A click on a line shows the table as it stood there, with that step's settings under the list.
  await steps(page).nth(1).click();
  await expect(page.getByTestId('results-title')).toHaveText('messy.csv · step 2 of 7');
  await expect(page.getByTestId('step-settings')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Split node here' })).toHaveCount(0);

  // Add a step goes on the end of the list, and Undo takes it back.
  await steps(page).last().click();
  await page.getByTestId('rail-add-step').click();
  await page.getByLabel('Search steps').fill('Sort rows');
  await page.getByRole('menuitem', { name: /^Sort rows/ }).click();
  await expect(steps(page)).toHaveCount(8);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(steps(page)).toHaveCount(7);

  // Export is always top right, and exports the table as it ends.
  const download = page.waitForEvent('download');
  await page.getByRole('banner').getByTestId('export-here').getByRole('button', { name: 'Export', exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('messy-clean.csv');
  expect(readFileSync(await file.path(), 'utf8').trim().split('\n')).toHaveLength(5);
  await expect(page.getByTestId('canvas-notice')).toContainText('Exported messy-clean.csv (4 rows).');
});

test('a second table brings the map, and the canvas layout is a choice under More that the device keeps', async ({ page }) => {
  await openApp(page);
  await choose(page, [fixture('messy.csv')], () => page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click());
  await expectRows(page, 5);
  await expect(page.getByTestId('table-map')).toHaveCount(0);

  // Everything that isn't the table, its steps or Export is under More.
  await choose(page, [fixture('shop-orders.csv')], async () => {
    await page.getByTestId('more-menu').click();
    await page.getByRole('menuitem', { name: /^Add a table/ }).click();
  });
  await expectRows(page, 5);
  // The map has one card per table, however many steps a table has taken.
  const map = page.getByTestId('table-map');
  await expect(map.getByTestId('table-cards').getByRole('button')).toHaveCount(2);
  await expect(page.getByTestId('results-title')).toHaveText('shop-orders.csv');
  await expect(map.getByTestId('map-table-shop-orders.csv')).toHaveAttribute('aria-current', 'true');
  // A click on a table's card shows it, with its own steps; steps added to it stay inside its card.
  await map.getByTestId('map-table-messy.csv').click();
  await expect(page.getByTestId('results-title')).toHaveText('messy.csv');
  await expect(steps(page)).toHaveText(['1Opened messy.csv']);
  await page.getByTestId('rail-add-step').click();
  await page.getByLabel('Search steps').fill('Sort rows');
  await page.getByRole('menuitem', { name: /^Sort rows/ }).click();
  await expect(steps(page)).toHaveCount(2);
  await expect(map.getByTestId('table-cards').getByRole('button')).toHaveCount(2);
  await expect(map.getByTestId('map-table-messy.csv')).toContainText('1 step');
  await map.getByRole('button', { name: 'Hide map' }).click();
  await expect(map).toHaveCount(0);

  // The canvas layout is one choice away and is still the layout after a reload.
  await page.getByTestId('more-menu').click();
  await page.getByRole('menuitem', { name: /^Canvas layout/ }).click();
  await expect(page.getByRole('main', { name: 'Canvas' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('engine-ready')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
  await expect(page.getByTestId('more-menu')).toHaveCount(0);
});

test('two tables are joined without the canvas: the other table is picked, and the map says how they matched', async ({ page }) => {
  await openApp(page);
  await choose(page, [fixture('shop-orders.csv')], () => page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click());
  await expectRows(page, 5);
  await choose(page, [fixture('shop-customers.csv')], async () => {
    await page.getByTestId('more-menu').click();
    await page.getByRole('menuitem', { name: /^Add a table/ }).click();
  });
  await expectRows(page, 5);

  // Join from More goes on the end of the table in view, and asks for the table to join it with.
  const map = page.getByTestId('table-map');
  await map.getByTestId('map-table-shop-orders.csv').click();
  await page.getByTestId('more-menu').click();
  await page.getByLabel('Search', { exact: false }).first().fill('Join');
  await page.getByRole('menuitem', { name: /^Join/ }).click();
  await expect(steps(page)).toHaveText(['1Opened shop-orders.csv', '2Join 1']);
  await expect(page.getByTestId('results-panel')).toContainText('Pick the tables this step combines in its settings');
  await page.getByTestId('table-input-right').selectOption({ label: 'shop-customers.csv' });

  // The joined table gets a card of its own, the columns to match on are suggested, and its rows show.
  await expectRows(page, 6);
  await expect(map.getByTestId('table-cards').getByRole('button')).toHaveCount(3);
  await expect(map.getByTestId('map-table-Join 1')).toHaveAttribute('aria-current', 'true');
  await expect(map.getByTestId('map-table-Join 1')).toContainText('From shop-orders.csv and shop-customers.csv');
  await expect(page.getByTestId('join-keys').getByLabel('Left column 1')).toHaveValue('customer_id');
  // One order's customer isn't in the customers table: the card says so.
  await expect(map.getByTestId('map-match')).toHaveText('4 of 5 rows of shop-orders.csv matched');
  await expect(map.getByTestId('map-match')).toHaveAttribute('data-short', 'true');
});
