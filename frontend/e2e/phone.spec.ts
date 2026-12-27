import { expect, sessionOf, test } from './app';

test.use({ storageState: sessionOf('admin') });

test('opens pages from the menu, and shows cards that fit', async ({ page }) => {
  await page.goto('/dashboard');
  for (const name of ['Members', 'Subscriptions', 'Payments', 'Users']) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('.cards .card').first()).toBeVisible();
    await expect(page.locator('table')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `${name} fits on the screen`,
    ).toBe(true);
  }
});
