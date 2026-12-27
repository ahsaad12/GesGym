import { PASSWORD, emailOf, expect, signIn, test } from './app';

test('refuses a wrong password', async ({ page }) => {
  await signIn(page, 'nobody@example.com', 'wrong password');
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');
  await expect(page).toHaveURL('/login');
});

test('asks for a login before any page opens', async ({ page }) => {
  await page.goto('/payments');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Payments' })).toHaveCount(0);
});

test('signs out', async ({ page }) => {
  await signIn(page, emailOf('admin'), PASSWORD);
  await expect(page).toHaveURL('/dashboard');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/members');
  await expect(page).toHaveURL(/\/login/);
});
