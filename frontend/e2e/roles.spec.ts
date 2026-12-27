import { Page } from '@playwright/test';

import { PASSWORD, expect, sessionOf, signIn, test, unique } from './app';

/** What the API answers when someone asks it directly, past the pages. */
async function statusOf(page: Page, path: string): Promise<number> {
  await page.waitForLoadState();
  return page.evaluate(async (url) => (await fetch(url)).status, path);
}

test.describe('a coach', () => {
  test.use({ storageState: sessionOf('coach') });

  test('sees members without money, and cannot change them', async ({ page, api }) => {
    const member = await api.member('Secret');
    await api.pay(await api.subscribe(member), 12);
    await page.goto(`/members/${member.id}`);
    await expect(page.locator('#subscriptions')).toContainText('Monthly');
    await expect(page.locator('main')).not.toContainText(/USD|LBP/);
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);

    for (const path of ['/payments', '/users', '/plans', `/members/${member.id}/edit`]) {
      await page.goto(path);
      await expect(page).toHaveURL('/members');
    }
    for (const path of ['/api/users', '/api/plans', '/api/members/export', '/api/dashboard']) {
      expect(await statusOf(page, path), path).toBe(403);
    }
  });

  test('records a private class of their own client', async ({ page, api }) => {
    const member = await api.member('Fit');
    await api.subscribe(member, { plan: '10 private classes', coach: 'Demo Coach' });
    await page.goto('/private-classes');
    await page.getByRole('searchbox').fill(member.name);
    await page.getByRole('link', { name: member.name }).click();
    await expect(page.locator('#left')).toHaveText('10 of 10 classes left');
    await page.getByRole('button', { name: 'Record class' }).click();
    await expect(page.locator('#left')).toHaveText('9 of 10 classes left');
    await expect(page.locator('#classes tbody tr')).toHaveCount(1);
  });
});

test.describe('a client', () => {
  test.use({ storageState: sessionOf('client') });

  test('sees only their own membership', async ({ page }) => {
    await page.goto('/membership');
    await expect(page.locator('#owed')).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link')).toHaveText([
      'My membership',
      'Account',
    ]);
    for (const path of ['/members', '/payments', '/private-classes']) {
      await page.goto(path);
      await expect(page).toHaveURL('/membership');
    }
    for (const path of ['/api/members', '/api/members/1', '/api/packages']) {
      expect(await statusOf(page, path), path).toBe(403);
    }
  });
});

test('an admin adds a user, who first chooses their own password', async ({ browser }) => {
  const admin = await (await browser.newContext({ storageState: sessionOf('admin') })).newPage();
  const email = `${unique('new').replace(' ', '-')}@example.com`;
  await admin.goto('/users/new');
  await admin.getByLabel('Role').selectOption('coach');
  await admin.getByLabel('Name').fill('New Coach');
  await admin.getByLabel('Email').fill(email);
  await admin.getByLabel('First password').fill(PASSWORD);
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin).toHaveURL('/users');

  const page = await (await browser.newContext()).newPage();
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL('/account');
  await page.goto('/members');
  await expect(page).toHaveURL('/account');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill('my own secret');
  await page.getByLabel('New password again').fill('my own secret');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL('/members');

  // Blocked users are signed out at once.
  await admin.getByRole('searchbox').fill(email);
  await expect(admin.locator('tbody tr')).toHaveCount(1);
  await admin.getByRole('link', { name: 'Edit New Coach' }).click();
  await admin.getByRole('checkbox', { name: 'Can sign in' }).uncheck();
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin).toHaveURL('/users');
  await page.goto('/members');
  await expect(page).toHaveURL(/\/login/);
});
