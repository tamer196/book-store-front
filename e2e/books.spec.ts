import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { expectNoUnhandledCalls, heading, openApp, seedCatalogue } from './support/app';

test.describe('Books', () => {
  test('an empty catalogue explains what to do first', async ({ page }) => {
    await openApp(page, '/books');

    await expect(page.getByRole('heading', { name: 'No books yet' })).toBeVisible();
    await expect(
      page.getByText('Add an author first, then create a book and pick its author.'),
    ).toBeVisible();
  });

  test('creates a book by picking its author from the searchable list; the list shows the author name', async ({
    page,
  }) => {
    const backend = await openApp(page, '/books', seedCatalogue);
    await page.getByRole('button', { name: 'New book' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'New book' })).toBeVisible();

    const author = dialog.getByRole('combobox', { name: /Author/ });
    await expect(dialog.getByText('Type to search authors, then pick one.')).toBeVisible();
    await author.fill('sam');
    await expect(page.locator('ngb-typeahead-window').getByRole('option')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(author).toHaveValue('Samir Okoye');

    await dialog.locator('#book-name').fill('Harbour Lights');
    await dialog.getByLabel('Type').selectOption({ label: 'Poetry' });
    await dialog.getByLabel('Publish date').fill('2022-09-01');
    await dialog.getByLabel('Price').fill('14.99');
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Book saved')).toBeVisible();
    const row = page.getByRole('row', { name: /Harbour Lights/ });
    await expect(row).toContainText('Samir Okoye');
    await expect(row).toContainText('Poetry');
    await expect(row).toContainText('Sep 1, 2022');
    await expect(row).toContainText('$14.99');
    expect(backend.books.find(b => b.name === 'Harbour Lights')?.authorId).toBe(
      backend.authors[1].id,
    );
    await expectNoUnhandledCalls(backend);
  });

  test('lists at most 8 suggestions and says when no author matches; free text is not accepted', async ({
    page,
  }) => {
    await openApp(page, '/books', seedCatalogue);
    await page.getByRole('button', { name: 'New book' }).click();
    const dialog = page.getByRole('dialog');
    const author = dialog.getByRole('combobox', { name: /Author/ });

    await author.click();
    await expect(page.locator('ngb-typeahead-window').getByRole('option')).toHaveCount(8);

    await author.fill('Zed');
    await expect(
      dialog.getByText('No author matches “Zed”. Add the author on the Authors page first.'),
    ).toBeVisible();

    await dialog.locator('#book-name').fill('Orphan');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog.getByText("Choose the book's author")).toBeVisible();
    await expect(author).toHaveAttribute('aria-invalid', 'true');
  });

  test('validates type, publish date and price', async ({ page }) => {
    const backend = await openApp(page, '/books', seedCatalogue);
    await page.getByRole('button', { name: 'New book' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Price').fill('0');

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByText("Enter the book's name")).toBeVisible();
    await expect(dialog.locator('#book-type-error')).toHaveText('Choose a type');
    await expect(dialog.getByText('Enter the publish date')).toBeVisible();
    await expect(dialog.getByText('Price must be more than $0')).toBeVisible();
    expect(backend.books.length).toBe(4);
  });

  test('edits a book and keeps its author selected', async ({ page }) => {
    const backend = await openApp(page, '/books', seedCatalogue);

    await page.getByRole('button', { name: 'Actions for Salt and Signal' }).click();
    await page.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Edit book' })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: /Author/ })).toHaveValue('Mara Ellison');
    await dialog.getByLabel('Price').fill('13.5');
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /Salt and Signal/ })).toContainText('$13.50');
    expect(backend.books.find(b => b.name === 'Salt and Signal')?.price).toBe(13.5);
  });

  test('deletes a book after a confirmation that names it', async ({ page }) => {
    const backend = await openApp(page, '/books', seedCatalogue);

    await page.getByRole('button', { name: 'Actions for Tidewrack' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Delete “Tidewrack”?')).toBeVisible();
    await expect(page.getByText("This can't be undone.")).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Book deleted')).toBeVisible();
    await expect(page.getByRole('row', { name: /Tidewrack/ })).toHaveCount(0);
    expect(backend.books.some(b => b.name === 'Tidewrack')).toBe(false);
  });

  test('a read-only user sees no create, edit or delete controls', async ({ page }) => {
    await openApp(page, '/books', seedCatalogue, 'reader');

    await expect(heading(page, 'Books')).toBeVisible();
    await expect(page.locator('datatable-body-row').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'New book' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Actions' })).toHaveCount(0);
  });

  test('shows cards instead of a table on a small screen @mobile', async ({ page }) => {
    await openApp(page, '/books', seedCatalogue);

    await expect(page.getByRole('heading', { name: 'Books', level: 1 })).toBeVisible();
    const cards = page.locator('.record-card');
    await expect(cards.first()).toBeVisible();
    await expect(cards.first()).toContainText('Mara Ellison');
    await expect(cards.first()).toContainText('Type');
    await expect(cards.first()).toContainText('Published');
    await expect(cards.first()).toContainText('Price');
    await expect(page.locator('ngx-datatable')).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'no horizontal scrolling at 360 px').toBeLessThanOrEqual(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`has no accessibility violations (axe), ${theme} theme`, async ({ page }) => {
      await page.addInitScript(t => localStorage.setItem('book-store-front:theme', t), theme);
      await openApp(page, '/books', seedCatalogue);
      await expect(page.locator('datatable-body-row').first()).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      const list = await new AxeBuilder({ page }).analyze();
      expect(
        list.violations,
        JSON.stringify(
          list.violations.map(v => [v.id, v.nodes.map(n => n.target)]),
          null,
          1,
        ),
      ).toEqual([]);

      await page.getByRole('button', { name: 'New book' }).click();
      await page
        .getByRole('dialog')
        .getByRole('combobox', { name: /Author/ })
        .click();
      await expect(page.locator('ngb-typeahead-window').getByRole('option').first()).toBeVisible();
      // NgbTypeahead's suggestion list is rendered outside the page landmarks (axe "region", best practice only).
      const modal = await new AxeBuilder({ page }).disableRules(['region']).analyze();
      expect(
        modal.violations,
        JSON.stringify(
          modal.violations.map(v => [v.id, v.nodes.map(n => n.target)]),
          null,
          1,
        ),
      ).toEqual([]);
    });
  }
});
