import { Page } from '@playwright/test';

import { expect, sessionOf, test } from './app';

test.use({ storageState: sessionOf('admin') });

/** Playwright keeps every tab visible, so the return to one has to be reported by hand. */
const comeBack = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

for (const [path, api] of [
  ['/dashboard', '/api/dashboard'],
  ['/reports/daily', '/api/reports/daily'],
  ['/payments', '/api/payments'],
  ['/subscriptions', '/api/subscriptions'],
  ['/members', '/api/members'],
  ['/plans', '/api/plans'],
  ['/users', '/api/users'],
  ['/private-classes', '/api/packages'],
]) {
  test(`${path} loads again on return`, async ({ page }) => {
    const answer = () =>
      page.waitForResponse((response) => new URL(response.url()).pathname === api && response.ok());
    await Promise.all([answer(), page.goto(path)]);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Loading…')).toHaveCount(0);
    await Promise.all([answer(), comeBack(page)]);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('the daily report shows a payment made in another tab', async ({ page, api }) => {
  const member = await api.member('Report');
  const subscription = await api.subscribe(member);
  await page.goto('/reports/daily');
  await expect(page.locator('#subscriptions')).toBeVisible();
  await expect(page.locator('#payments')).not.toContainText(member.name);
  await api.pay(subscription, 30);
  await comeBack(page);
  const search = page.locator('#payments').getByRole('searchbox');
  if (await search.count()) await search.fill(member.name);
  await expect(page.locator('#payments')).toContainText(member.name);
});

test('coming back keeps what was typed in the plan form', async ({ page }) => {
  await page.goto('/plans');
  await page.getByLabel('Name').fill('Half a name');
  await Promise.all([page.waitForResponse(/\/api\/plans/), comeBack(page)]);
  await expect(page.getByLabel('Name')).toHaveValue('Half a name');
});

test.describe('a client', () => {
  test.use({ storageState: sessionOf('client') });

  test('sees a payment that the gym just recorded', async ({ page, api }) => {
    interface Debt {
      id: number;
      currency: string;
      price: number;
      paid: number;
    }
    const [answer] = await Promise.all([
      page.waitForResponse(/\/api\/membership$/),
      page.goto('/membership'),
    ]);
    const { data } = (await answer.json()) as { data: { subscriptions: Debt[] } };
    const debt = data.subscriptions.find((s) => s.currency === 'USD' && s.price - s.paid > 1.5)!;
    await expect(page.locator('#owed')).toContainText('You still owe:');
    const before = await page.locator('#owed').innerText();

    await api.pay(debt.id, 1.5);
    await expect(page.locator('#owed')).toHaveText(before);
    await comeBack(page);
    await expect(page.locator('#owed')).not.toHaveText(before);
    await expect(page.locator('#payments')).toContainText('1.50');
  });
});
