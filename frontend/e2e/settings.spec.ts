import { expect, sessionOf, test } from './app';

/** A small red image. */
const LOGO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test.use({ storageState: sessionOf('admin') });

test('gives the app the name and logo of the gym, and back', async ({ page, browser }) => {
  await page.goto('/dashboard');
  await page.getByRole('navigation').getByRole('link', { name: 'Name and logo' }).click();
  await page.getByLabel('Name of the gym').fill('Iron House');
  await page
    .locator('#logo')
    .setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: LOGO });
  await expect(page.getByRole('alert')).toContainText('Choose a PNG, JPG or WebP');
  await page.locator('#logo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: LOGO });
  await page.getByRole('button', { name: 'Save' }).click();

  const menu = page.getByRole('banner').locator('app-brand');
  await expect(menu).toContainText('Iron House');
  await expect(page).toHaveTitle('Name and logo | Iron House');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', /settings\/logo/);

  // Someone who is not signed in sees both on the login page.
  const visitor = await browser.newPage({ storageState: undefined });
  await visitor.goto('/login');
  await expect(visitor.locator('app-brand')).toContainText('Iron House');
  const image = visitor.locator('app-brand img');
  await expect(image).toHaveJSProperty('complete', true);
  await expect(image).toHaveJSProperty('naturalWidth', 1);
  await visitor.close();

  await page.getByLabel('Name of the gym').fill('GesGym');
  await page.getByRole('button', { name: 'Remove logo' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(menu).toContainText('GesGym');
  await page.reload();
  await expect(menu.locator('svg')).toBeVisible();
  await expect(menu.locator('img')).toHaveCount(0);
});

test.describe('a coach', () => {
  test.use({ storageState: sessionOf('coach') });

  test('cannot open the settings', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL('/members');
    await expect(page.getByRole('link', { name: 'Name and logo' })).toHaveCount(0);
  });
});
