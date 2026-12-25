import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { expectNoUnhandledCalls, heading, openApp, seedCatalogue } from './support/app';

test.describe('Authors', () => {
  test('an empty catalogue invites the first author, who then appears in the list', async ({
    page,
  }) => {
    const backend = await openApp(page, '/authors');

    await expect(heading(page, 'Authors')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No authors yet' })).toBeVisible();

    await page.getByRole('button', { name: 'New author' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'New author' })).toBeVisible();
    await dialog.getByLabel('Name').fill('Mara Ellison');
    await dialog.getByLabel('Birth date').fill('1975-03-14');
    await dialog.getByLabel('Short bio').fill('Writes about rivers and tides.');
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Author saved')).toBeVisible();
    const row = page.getByRole('row', { name: /Mara Ellison/ });
    await expect(row).toContainText('Mar 14, 1975');
    await expect(row).toContainText('Writes about rivers and tides.');
    await expectNoUnhandledCalls(backend);
  });

  test('validates the form and tells the user what to fix', async ({ page }) => {
    await openApp(page, '/authors', seedCatalogue);
    await page.getByRole('button', { name: 'New author' }).click();
    const dialog = page.getByRole('dialog');

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByText("Enter the author's name")).toBeVisible();
    await expect(dialog.getByText('Enter the birth date')).toBeVisible();
    await expect(dialog.getByLabel('Name')).toBeFocused();
    await expect(dialog.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
    // the short bio is optional
    await expect(dialog.getByLabel('Short bio')).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('shows the duplicate-name domain error inside the modal and keeps what was typed', async ({
    page,
  }) => {
    const backend = await openApp(page, '/authors', seedCatalogue);
    await page.getByRole('button', { name: 'New author' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Mara Ellison');
    await dialog.getByLabel('Birth date').fill('1980-01-01');

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByRole('alert')).toContainText(
      "The author wasn't saved — There is already an author with the same name: Mara Ellison",
    );
    await expect(dialog.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByText('Choose a different name')).toBeVisible();
    await expect(dialog.getByLabel('Name')).toHaveValue('Mara Ellison');
    await expect(dialog.getByLabel('Birth date')).toHaveValue('1980-01-01');
    // ABP's generic error popup is not used for this error
    await expect(page.locator('.abp-confirm, abp-confirmation')).toHaveCount(0);

    await dialog.getByLabel('Name').fill('Mara Ellison-Reyes');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    expect(backend.authors.some(a => a.name === 'Mara Ellison-Reyes')).toBe(true);
  });

  test('pages 10 per page and sorts by name or birth date, from the mouse and the keyboard', async ({
    page,
  }) => {
    await openApp(page, '/authors', seedCatalogue);
    const rows = page.locator('datatable-body-row');

    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toContainText('Anil Rao'); // sorted by name by default

    await page.locator('datatable-pager').getByRole('button', { name: '2', exact: true }).click();
    await expect(rows).toHaveCount(2);

    const nameHeader = page.getByRole('columnheader', { name: 'Name' });
    await nameHeader.focus();
    await page.keyboard.press('Enter');
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    await page.keyboard.press('Enter');
    await expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(rows.first()).toContainText('Tomas Berg');

    await page.getByRole('columnheader', { name: 'Birth date' }).click();
    await expect(page.getByRole('columnheader', { name: 'Birth date' })).toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await expect(nameHeader).toHaveAttribute('aria-sort', 'none');
  });

  test('edits an author', async ({ page }) => {
    const backend = await openApp(page, '/authors', seedCatalogue);

    await page.getByRole('button', { name: 'Actions for Anil Rao' }).click();
    await page.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Edit author' })).toBeVisible();
    await expect(dialog.getByLabel('Name')).toHaveValue('Anil Rao');
    await dialog.getByLabel('Short bio').fill('Edited bio.');
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /Anil Rao/ })).toContainText('Edited bio.');
    expect(backend.authors.find(a => a.name === 'Anil Rao')?.shortBio).toBe('Edited bio.');
  });

  test('deletes an author who has no books, after a confirmation', async ({ page }) => {
    const backend = await openApp(page, '/authors', seedCatalogue);

    await page.getByRole('button', { name: 'Actions for Anil Rao' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Delete Anil Rao?')).toBeVisible();
    await expect(page.getByText("The author has no books. This can't be undone.")).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Author deleted')).toBeVisible();
    await expect(page.getByRole('row', { name: /Anil Rao/ })).toHaveCount(0);
    expect(backend.authors.some(a => a.name === 'Anil Rao')).toBe(false);
  });

  test('refuses to delete an author who still has books, explains why and links to the books', async ({
    page,
  }) => {
    const backend = await openApp(page, '/authors', seedCatalogue);

    await page.getByRole('button', { name: 'Actions for Mara Ellison' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete' }).click(); // confirm

    await expect(page.getByText("Mara Ellison can't be deleted")).toBeVisible();
    await expect(
      page.getByText(
        '3 books still list this author: Low Tide Atlas, Salt and Signal, Tidewrack. Change their author or delete them first.',
      ),
    ).toBeVisible();
    expect(backend.authors.some(a => a.name === 'Mara Ellison')).toBe(true);

    await page.getByRole('button', { name: 'View books' }).click();
    await expect(page).toHaveURL(/\/books$/);
    await expect(heading(page, 'Books')).toBeVisible();
  });

  test('a read-only user sees no create, edit or delete controls', async ({ page }) => {
    await openApp(page, '/authors', seedCatalogue, 'reader');

    await expect(heading(page, 'Authors')).toBeVisible();
    await expect(page.locator('datatable-body-row').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'New author' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Actions' })).toHaveCount(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`has no accessibility violations (axe), ${theme} theme`, async ({ page }) => {
      await page.addInitScript(t => localStorage.setItem('book-store-front:theme', t), theme);
      await openApp(page, '/authors', seedCatalogue);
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

      await page.getByRole('button', { name: 'New author' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText("Enter the author's name")).toBeVisible();
      const modal = await new AxeBuilder({ page }).analyze();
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
