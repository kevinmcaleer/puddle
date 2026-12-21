import { expect, test } from '@playwright/test';
import { expectRows, openApp } from './helpers/app';
import { tableLayout } from './helpers/layout';

// #312, in the table layout: a column's values listed beside the table, to look at, change and merge.
test.use({ storageState: tableLayout });

const CITIES = ['London', 'London', 'London', 'Londn', 'Leeds', 'Leeds', 'Leeds', 'leeds', 'Paris', 'Paris'];

test('a column’s values are listed with counts; one is looked at and changed everywhere, and similar ones are merged', async ({ page }) => {
  await openApp(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles([{ name: 'cities.csv', mimeType: 'text/csv', buffer: Buffer.from(`id,city\n${CITIES.map((c, i) => `${i},${c}`).join('\n')}\n`) }]);
  await expectRows(page, 10);
  const steps = page.getByTestId('table-rail').getByRole('listbox', { name: 'Applied steps' }).getByRole('option');

  // A click on the quality bar at the foot of the city header lists its values in the steps' place.
  const table = page.getByTestId('results-table');
  const box = (await table.boundingBox())!;
  await page.mouse.click(box.x + 200, box.y + 46);
  const panel = page.getByTestId('values-panel');
  await expect(panel).toHaveAttribute('data-column', 'city');
  const values = panel.getByRole('listbox', { name: 'Values of city' }).getByRole('option');
  await expect(values).toHaveText(['Leeds3', 'London3', 'Paris2', 'Londn1', 'leeds1']);
  await expect(panel.getByTestId('values-merges').getByRole('listitem')).toHaveCount(2);

  // Picking a value shows only its rows; the title says so.
  await values.filter({ hasText: 'Paris' }).click();
  await expectRows(page, 2);
  await expect(page.getByTestId('results-title')).toHaveText('cities.csv · only city “Paris”');
  await panel.getByRole('button', { name: 'Show all rows' }).click();
  await expectRows(page, 10);

  // A new value for it changes every identical cell, as one ordinary step.
  await values.filter({ hasText: 'Paris' }).click();
  await panel.getByLabel('Change Paris to').fill('Lyon');
  await panel.getByRole('button', { name: 'Change 2' }).click();
  await expectRows(page, 10);
  await expect(values).toHaveText(['Leeds3', 'London3', 'Lyon2', 'Londn1', 'leeds1']);

  // The two near-duplicates are merged into their commoner spellings in one undo step.
  await panel.getByRole('button', { name: 'Merge all 2' }).click();
  await expect(values).toHaveText(['Leeds4', 'London4', 'Lyon2']);
  await expect(panel.getByTestId('values-merges')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(values).toHaveText(['Leeds3', 'London3', 'Lyon2', 'Londn1', 'leeds1']);
  await page.getByRole('button', { name: 'Redo' }).click();

  // Back in the steps list, each change is a step like any other.
  await panel.getByRole('button', { name: 'Back to the steps' }).click();
  await expect(steps).toHaveText(['1Opened cities.csv', '2Replaced "Paris" with "Lyon" in city', '3Replaced "leeds" with "Leeds" in city', '4Replaced "Londn" with "London" in city']);
});
