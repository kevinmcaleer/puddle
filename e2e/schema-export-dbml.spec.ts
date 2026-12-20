import { expect, test } from '@playwright/test';
import { addFiles, fixture, openApp } from './helpers/app';

// A database mapped as an ER diagram: a SQLite file documented from the database browser, its diagram shown on its own
// in a view named after it, and that view exported as DBML for dbdiagram.io.
test('a documented database shows its ER diagram in a view of its own, which exports as DBML', async ({ page }) => {
  await openApp(page);
  await addFiles(page, [fixture('db/shop.sqlite')]);
  const picker = page.getByRole('dialog', { name: 'Read from shop' });
  await expect(picker.getByTestId('table-picker')).toContainText('customers', { timeout: 20_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Add source from a database' }).getByTestId('connection-shop').getByRole('button', { name: 'Browse' }).click();
  const browser = page.getByTestId('database-browser');
  await expect(browser).toContainText('2 tables, 1 view');
  await expect(browser.getByRole('button', { name: 'Show the diagram' })).toHaveCount(0);

  await browser.getByRole('button', { name: 'Document the schema' }).click();
  const documenting = page.getByRole('dialog', { name: 'Document the schema' });
  await expect(documenting.getByTestId('document-plan')).toContainText('3 tables, 1 ref', { timeout: 20_000 });
  await documenting.getByRole('button', { name: 'Document', exact: true }).click();
  await browser.getByRole('button', { name: 'Show the diagram' }).click();

  const schema = page.getByTestId('schema-view');
  await expect(schema.getByRole('tab', { name: 'shop' })).toHaveAttribute('aria-selected', 'true');
  await expect(schema.getByTestId('schema-table-orders')).toContainText('customer_id');
  await expect(schema.getByTestId('schema-ref-orders-customers')).toBeAttached();

  await schema.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: /DBML/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Export as DBML' });
  await expect(dialog.getByTestId('export-dbml-preview')).toContainText('TableGroup shop');
  await expect(dialog.getByRole('link', { name: 'dbdiagram.io' })).toHaveAttribute('href', 'https://dbdiagram.io/d');

  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /^Download .*shop\.dbml$/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/shop\.dbml$/);
  const dbml = Buffer.concat(await (await file.createReadStream()).toArray()).toString('utf8');
  expect(dbml).toContain('Table orders');
  expect(dbml).toMatch(/customer_id .*ref: > customers\.id|Ref: orders\.customer_id > customers\.id/);
});
