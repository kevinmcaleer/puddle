import { expect, test } from '@playwright/test';
import { expectRows, fixture, openApp } from './helpers/app';
import { tableLayout } from './helpers/layout';

// #311, in the table layout: the steps offered follow the selected column, and one is previewed before it is applied.
test.use({ storageState: tableLayout });

test('a selected column is offered the steps that fit it, and one is previewed with old and new values before Apply', async ({ page }) => {
  await openApp(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles([fixture('messy.csv')]);
  await expectRows(page, 5);
  await expect(page.getByTestId('findings-headline')).toBeVisible({ timeout: 20_000 });
  const steps = page.getByTestId('table-rail').getByRole('listbox', { name: 'Applied steps' }).getByRole('option');

  // Select the name column: its own problems come first, each with the cells it touches.
  const table = page.getByTestId('results-table');
  const box = (await table.boundingBox())!;
  await page.mouse.click(box.x + 200, box.y + 20);
  const bar = page.getByTestId('suggestions');
  await expect(bar).toHaveAttribute('data-columns', 'name');
  await expect(bar.getByRole('toolbar', { name: 'Suggested steps' }).locator('.ui-chip')).toHaveText(['Remove non-printing characters2', 'Trim whitespace2', 'Collapse spaces2', 'Empty text to empty value1', 'Values']);

  // Choosing one shows what it would do. Nothing is added yet.
  await bar.getByTestId('suggest-trimWhitespace').click();
  const preview = page.getByTestId('step-preview');
  await expect(preview.getByTestId('preview-summary')).toHaveText('2 cells change. Nothing is changed until you apply it.');
  await expect(preview.getByTestId('preview-changes').locator('tbody tr')).toHaveCount(2);
  await expect(preview.getByTestId('preview-changes')).toContainText('ada   lovelace');
  await expect(steps).toHaveCount(1);

  // Cancel leaves the table as it was; Apply adds the step, and the column stays selected for the next one.
  await preview.getByRole('button', { name: 'Cancel' }).click();
  await expect(preview).toHaveCount(0);
  await expect(steps).toHaveCount(1);
  await bar.getByTestId('suggest-trimWhitespace').click();
  await preview.getByRole('button', { name: 'Apply' }).click();
  await expect(steps).toHaveText(['1Opened messy.csv', '2Trimmed name']);
  await expect(preview).toHaveCount(0);
  await expect(bar).toHaveAttribute('data-columns', 'name');
  await expect(bar.getByTestId('suggest-trimWhitespace')).toHaveCount(0, { timeout: 20_000 });

  // Every other step for the column is a search away.
  await bar.getByTestId('suggest-more').click();
  await page.getByLabel('Search steps for these columns').fill('upper');
  await page.getByRole('menuitem', { name: /^UPPER CASE/ }).click();
  await expect(steps).toHaveCount(3);
});
