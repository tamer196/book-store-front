import { expect, test } from '@playwright/test';
import { heading, openApp } from './support/app';

test.describe('Theme', () => {
  test('the toolbar toggle sets data-theme and data-bs-theme and remembers the choice', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/books');
    await expect(heading(page, 'Books')).toBeVisible();
    const html = page.locator('html');
    const toggle = page.getByRole('button', { name: 'Dark theme' });

    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await toggle.click();

    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-bs-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('book-store-front:theme'))).toBe('dark');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-bs-theme', 'dark');
  });

  test('follows the operating system until the user chooses', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page, '/books');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('makes no request to another site (self-hosted fonts, no CDN)', async ({ page }) => {
    const external: string[] = [];
    page.on('request', request => {
      const { hostname, protocol } = new URL(request.url());
      if (protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(hostname))
        external.push(request.url());
    });
    const errors: string[] = [];
    page.on('console', message => message.type() === 'error' && errors.push(message.text()));

    await openApp(page, '/authors');
    await expect(heading(page, 'Authors')).toBeVisible();

    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });
});
