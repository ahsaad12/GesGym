import { Page } from '@playwright/test';

import { Member, choose, day, expect, sentence, sessionOf, test } from './app';

test.use({ storageState: sessionOf('admin') });

/** Goes there through the menu, as a person does, so the app is not loaded again. */
async function open(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** The line of a member in one of the lists. */
const line = (page: Page, list: 'expiring' | 'expired' | 'unpaid', { name }: Member) =>
  page.locator(`#${list}`).getByRole('row', { name });

async function find(page: Page, list: 'expiring' | 'expired' | 'unpaid', { name }: Member) {
  await page.locator(`#${list}`).getByRole('searchbox').fill(name);
}

async function pay(page: Page, member: Member, amount: string): Promise<void> {
  await open(page, 'Payments');
  await page.getByRole('button', { name: 'Add payment' }).click();
  await choose(page.locator('#debtor'), member.name);
  await page.getByLabel('Amount', { exact: true }).fill(amount);
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.locator('#receipt')).toContainText(member.name);
}

test('payments lower the unpaid balance, and the last one removes it', async ({ page, api }) => {
  const [member, other] = [await api.member('Karim'), await api.member('Other')];
  await api.subscribe(member);
  await api.subscribe(other);
  await page.goto('/follow-up');
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toContainText('30.00');

  await pay(page, member, '10');
  await open(page, 'Follow-up');
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toContainText('20.00');

  await pay(page, member, '20');
  await open(page, 'Follow-up');
  await find(page, 'unpaid', other);
  await expect(line(page, 'unpaid', other)).toBeVisible();
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toHaveCount(0);
});

test('an ended membership stays listed after a payment, until it is renewed', async ({
  page,
  api,
}) => {
  const member = await api.member('Ended');
  await api.subscribe(member, { startsOn: day(-40) });
  await page.goto('/follow-up');
  await find(page, 'expired', member);
  await expect(line(page, 'expired', member)).toBeVisible();
  await pay(page, member, '30');
  await open(page, 'Follow-up');
  await find(page, 'expired', member);
  await expect(line(page, 'expired', member)).toBeVisible();
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toHaveCount(0);

  await page.getByRole('link', { name: `Add subscription, ${member.name}` }).click();
  await choose(page.locator('#plan'), 'Monthly');
  await page.getByRole('button', { name: 'Add subscription' }).click();
  await expect(page.getByText(sentence('Total owed: 30.00 USD'))).toBeVisible();
  // The new month is a debt until it is paid, and the membership no longer counts as ended.
  await open(page, 'Follow-up');
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toBeVisible();
  await expect(line(page, 'expired', member)).toHaveCount(0);
});

test('a page left open in another tab shows a new payment', async ({ page, api, context }) => {
  const member = await api.member('Tab');
  await api.subscribe(member);
  await page.goto('/follow-up');
  await find(page, 'unpaid', member);
  await expect(line(page, 'unpaid', member)).toContainText('30.00');
  const second = await context.newPage();
  await second.goto('/payments');
  await pay(second, member, '30');
  await page.bringToFront();
  // Playwright keeps every tab visible, so the browser does not report the return by itself.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(line(page, 'unpaid', member)).toHaveCount(0);
});

test('takes a payment in the unpaid balances', async ({ page, api }) => {
  const member = await api.member('Here');
  await api.subscribe(member);
  await page.goto('/follow-up');
  for (const [amount, left] of [
    ['10', '20.00'],
    ['20', null],
  ]) {
    await find(page, 'unpaid', member);
    await page.getByRole('button', { name: `Add payment, ${member.name}` }).click();
    const amountBox = page.getByLabel('Amount', { exact: true });
    await expect(amountBox).toBeInViewport();
    await amountBox.fill(amount!);
    await page.getByRole('button', { name: 'Save payment' }).click();
    await expect(page.locator('#receipt')).toContainText(member.name);
    if (left) await expect(line(page, 'unpaid', member)).toContainText(left);
    else await expect(line(page, 'unpaid', member)).toHaveCount(0);
  }
});
