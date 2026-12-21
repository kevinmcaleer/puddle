import { expect, test, type Page } from '@playwright/test';
import { expectRows, openApp } from './helpers/app';
import { tableLayout } from './helpers/layout';

// #316: the table layout has its own tour, about the table, its steps and the two menus, not the canvas.
test.use({ storageState: tableLayout });

const tour = (page: Page) => page.getByTestId('tour');
const next = (page: Page) => tour(page).getByRole('button', { name: 'Next', exact: true }).click();

test('the start screen offers the tour, which walks the table layout: found, fixed, the steps, a column, Export and More', async ({ page }) => {
  await openApp(page);
  await page.getByTestId('tour-offer').getByRole('button', { name: 'Take the tour' }).click();

  // The sample opens as a table, with no canvas.
  await expect(page.getByTestId('project-name')).toHaveText('Sample: contact list');
  await expectRows(page, 53);
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
  await expect(tour(page)).toHaveAttribute('data-stop', 'found');
  await expect(page.getByTestId('tour-announcer')).toHaveText('Tour, stop 1 of 7: What Puddle found');

  // Fix all carries the tour on to the receipt, and from there to the list of steps the fixes became.
  await next(page);
  await expect(tour(page)).toHaveAttribute('data-stop', 'fixall');
  await page.getByTestId('findings-headline').getByRole('button', { name: /^Fix \d+ (of \d+ )?issues?$/ }).click();
  await expect(tour(page)).toHaveAttribute('data-stop', 'receipt');
  await expect(page.getByTestId('fix-receipt')).toBeVisible();
  await next(page);
  await expect(tour(page)).toHaveAttribute('data-stop', 'steps');
  await expect(page.getByTestId('fix-receipt')).toHaveCount(0);
  const rail = page.getByTestId('table-rail');
  await expect(rail.getByRole('listbox', { name: 'Applied steps' }).getByRole('option').first()).toContainText('Opened contacts.csv');
  const ring = page.getByTestId('tour-highlight');
  await expect.poll(async () => Math.abs((await ring.boundingBox())!.x - (await rail.boundingBox())!.x)).toBeLessThan(2);

  // The column stop waits for a column to be selected, then points at the steps offered for it.
  await next(page);
  await expect(tour(page)).toHaveAttribute('data-stop', 'column');
  await expect(page.getByTestId('tour-action')).toHaveText('Select a column to carry on.');
  const box = (await page.getByTestId('results-table').boundingBox())!;
  await page.mouse.click(box.x + 200, box.y + 20);
  await expect(page.getByTestId('suggestions')).toBeVisible();
  await expect(tour(page)).toHaveAttribute('data-stop', 'export');

  // Export and More are in the toolbar, and that is where the last two stops point.
  const exportHere = page.getByRole('banner').getByTestId('export-here');
  await expect.poll(async () => Math.abs((await ring.boundingBox())!.x - (await exportHere.boundingBox())!.x)).toBeLessThan(2);
  await next(page);
  await expect(tour(page)).toHaveAttribute('data-stop', 'more');
  await expect(page.getByTestId('tour-announcer')).toHaveText('Tour, stop 7 of 7: Everything else');
  await tour(page).getByRole('button', { name: 'Finish' }).click();
  await expect(tour(page)).toHaveCount(0);

  // More starts it again on the open project.
  await page.getByTestId('more-menu').click();
  await page.getByRole('menuitem', { name: 'Take the tour' }).click();
  await expect(tour(page)).toHaveAttribute('data-stop', 'found');
  await page.keyboard.press('Escape');
  await expect(tour(page)).toHaveCount(0);
});
