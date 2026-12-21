import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectRows, fixture, openApp } from './helpers/app';
import { tableLayout } from './helpers/layout';

// #313, in the table layout: a new column is worked out from a value typed for one row.
test.use({ storageState: tableLayout });

test('a column is made from an example typed for one row, shown for the others and exported', async ({ page }) => {
  await openApp(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles([fixture('contacts.csv')]);
  await expectRows(page, 4);

  // From the steps offered for the selected column: the step is added, and its settings list the first rows.
  const box = (await page.getByTestId('results-table').boundingBox())!;
  await page.mouse.click(box.x + 200, box.y + 20);
  await expect(page.getByTestId('suggestions')).toHaveAttribute('data-columns', 'full_name');
  await page.getByTestId('suggest-more').click();
  await page.getByLabel('Search steps for these columns').fill('examples');
  await page.getByRole('menuitem', { name: /^Column from examples/ }).click();
  const steps = page.getByTestId('table-rail').getByRole('listbox', { name: 'Applied steps' }).getByRole('option');
  await expect(steps).toHaveText(['1Opened contacts.csv', '2Added new_column from examples']);
  const editor = page.getByTestId('examples-editor');
  const wanted = editor.getByTestId('example-row').getByRole('textbox');
  await expect(wanted).toHaveCount(4);
  await expect(editor.getByTestId('examples-status')).toContainText('Type the value you want');

  // One example is enough here: the other rows show what they would get, and the status says how it is built.
  await wanted.first().fill('Lovelace, A.');
  await wanted.first().press('Enter');
  await expect(editor.getByTestId('examples-status')).toHaveText('Built from second word of full_name, then “, ”, then first character of full_name, then “.”.');
  await expect(wanted.nth(1)).toHaveAttribute('placeholder', 'hopper, g.');
  await expect(wanted.nth(2)).toHaveAttribute('placeholder', 'W., E.');

  // The third row shows the rule is wrong for a middle name: a second example puts it right.
  await wanted.nth(2).fill('Dijkstra, E.');
  await wanted.nth(2).press('Enter');
  await expect(editor.getByTestId('examples-status')).toContainText('Built from last word of full_name');
  await expect(wanted.nth(1)).toHaveAttribute('placeholder', 'hopper, g.');

  // The table has the column, and so does the export.
  const download = page.waitForEvent('download');
  await page.getByRole('banner').getByTestId('export-here').getByRole('button', { name: 'Export', exact: true }).click();
  const lines = readFileSync(await (await download).path(), 'utf8').trim().split(/\r?\n/);
  expect(lines[0]).toBe('id,full_name,Email,joined,new_column');
  expect(lines.slice(1, 4).map((l) => l.slice(l.indexOf('"')))).toEqual(['"Lovelace, A."', '"hopper, g."', '"Dijkstra, E."']);
});
