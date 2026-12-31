import { expect, test } from '@playwright/test';
import { expectRows, fixture } from '../../e2e/helpers/app';
import { tableLayout } from '../../e2e/helpers/layout';
import { shot, start } from './helpers';

// The pictures for the page about the table layout, taken as a first visit sees Puddle (the other captures start in
// the canvas layout: see e2e/helpers/layout.ts).
test.use({ storageState: tableLayout });

test('the table layout', async ({ page }) => {
  await start(page);
  await shot(page, 'table-start');

  await page.getByTestId('welcome-samples').getByTestId('sample-contacts').click();
  await expectRows(page, 53);
  await expect(page.getByTestId('findings-headline')).toBeVisible({ timeout: 20_000 });
  await shot(page, 'table-open');

  await page.getByTestId('findings-headline').getByRole('button', { name: /^Fix/ }).click();
  await expect(page.getByTestId('fix-receipt')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('fix-receipt').getByRole('button', { name: 'Close the receipt' }).click();
  const steps = page.getByTestId('table-rail').getByRole('listbox', { name: 'Applied steps' }).getByRole('option');
  await steps.nth(2).click();
  await expect(page.getByTestId('step-settings')).toBeVisible();
  await shot(page, 'table-steps');

  await page.getByTestId('more-menu').click();
  await expect(page.getByRole('menuitem', { name: /^Canvas layout/ })).toBeVisible();
  await shot(page, 'table-more');
  await page.keyboard.press('Escape');

  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('more-menu').click();
  await page.getByRole('menuitem', { name: /^Add a table/ }).click();
  await (await chooser).setFiles([fixture('shop-orders.csv')]);
  await expect(page.getByTestId('table-cards').getByRole('button')).toHaveCount(2);
  await expectRows(page, 5);
  await shot(page, 'table-map');
});

test('steps for a column and its values', async ({ page }) => {
  await start(page);
  await page.getByTestId('welcome-samples').getByTestId('sample-contacts').click();
  await expectRows(page, 53);
  await expect(page.getByTestId('findings-headline')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('findings-headline').getByRole('button', { name: 'Dismiss' }).click();

  // The city column: its header is the fourth.
  const box = (await page.getByTestId('results-table').boundingBox())!;
  await page.mouse.click(box.x + 440, box.y + 20);
  await expect(page.getByTestId('suggestions')).toHaveAttribute('data-columns', 'city');
  await shot(page, 'table-suggest');

  await page.getByTestId('suggestions').locator('.ui-chip').first().click();
  await expect(page.getByTestId('preview-summary')).toContainText('Nothing is changed until you apply it.', { timeout: 20_000 });
  await shot(page, 'table-preview');
  await page.getByTestId('step-preview').getByRole('button', { name: 'Cancel' }).click();

  await page.getByTestId('suggest-values').click();
  await expect(page.getByTestId('values-list')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('values-list').getByRole('option').first().click();
  await shot(page, 'table-values');
});

test('the tour of the table layout', async ({ page }) => {
  await start(page, { tourOffer: true });
  await page.getByTestId('tour-offer').getByRole('button', { name: 'Take the tour' }).click();
  await expectRows(page, 53);
  const tour = page.getByTestId('tour');
  await tour.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByTestId('findings-headline').getByRole('button', { name: /^Fix/ }).click();
  await expect(tour).toHaveAttribute('data-stop', 'receipt');
  await tour.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(tour).toHaveAttribute('data-stop', 'steps');
  await shot(page, 'table-tour');
});

test('a column from examples', async ({ page }) => {
  await start(page);
  await page.getByTestId('welcome-samples').getByTestId('sample-contacts').click();
  await expectRows(page, 53);
  await expect(page.getByTestId('findings-headline')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('findings-headline').getByRole('button', { name: 'Dismiss' }).click();

  const box = (await page.getByTestId('results-table').boundingBox())!;
  await page.mouse.click(box.x + 80, box.y + 20);
  await page.getByTestId('suggest-more').click();
  await page.getByLabel('Search steps for these columns').fill('examples');
  await page.getByRole('menuitem', { name: /^Column from examples/ }).click();
  const wanted = page.getByTestId('examples-editor').getByTestId('example-row').getByRole('textbox');
  await wanted.first().fill('Patel, A.');
  await wanted.first().press('Enter');
  await expect(page.getByTestId('examples-status')).toContainText('Built from');
  await expect(wanted.nth(1)).toHaveAttribute('placeholder', 'Nguyen, B.');
  await page.getByTestId('examples-status').scrollIntoViewIfNeeded();
  await shot(page, 'table-examples');
});

test('two tables joined', async ({ page }) => {
  await start(page);
  let chooser = page.waitForEvent('filechooser');
  await page.getByTestId('welcome-actions').getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles([fixture('shop-orders.csv')]);
  await expectRows(page, 5);
  chooser = page.waitForEvent('filechooser');
  await page.getByTestId('more-menu').click();
  await page.getByRole('menuitem', { name: /^Add a table/ }).click();
  await (await chooser).setFiles([fixture('shop-customers.csv')]);
  await expectRows(page, 5);
  await page.getByTestId('map-table-shop-orders.csv').click();
  await page.getByTestId('more-menu').click();
  await page.getByLabel('Search', { exact: false }).first().fill('Join');
  await page.getByRole('menuitem', { name: /^Join/ }).click();
  await page.getByTestId('table-input-right').selectOption({ label: 'shop-customers.csv' });
  await expectRows(page, 6);
  await expect(page.getByTestId('map-match')).toBeVisible();
  await shot(page, 'table-join');
});
