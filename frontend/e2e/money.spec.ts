import { choose, day, expect, sentence, sessionOf, test, unique } from './app';

test.use({ storageState: sessionOf('admin') });

test('sells a plan and takes payments in both currencies', async ({ page, api }) => {
  const member = await api.member('Nour');
  await page.goto(`/members/${member.id}`);
  await choose(page.locator('#plan'), 'Monthly');
  await page.getByRole('button', { name: 'Add subscription' }).click();
  await expect(page.getByText(sentence('Total owed: 30.00 USD'))).toBeVisible();

  // The payment form opens by itself, with the full price.
  const form = page.locator('#payment');
  await expect(form.getByLabel('Amount')).toBeInViewport();
  await expect(form.getByLabel('Amount')).toHaveValue('30');
  await form.getByLabel('Amount').fill('31');
  await form.getByLabel('Amount').blur();
  await form.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByText(sentence('Only 30.00 USD is still due.'))).toBeVisible();

  await form.getByLabel('Amount').fill('10');
  await form.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.locator('#receipt')).toContainText('Payment saved.');
  await expect(page.locator('#receipt').getByRole('link')).toHaveAttribute(
    'href',
    /wa\.me\/9613123456/,
  );
  await expect(page.getByText(sentence('Total owed: 20.00 USD'))).toBeVisible();

  // The other 20 USD in pounds.
  await page.getByRole('button', { name: 'Record payment' }).click();
  await form.getByLabel('Currency').selectOption('LBP');
  await form.getByLabel('LBP per 1 USD').fill('90000');
  await expect(form.getByLabel('Amount')).toHaveValue('1800000');
  await form.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByText(sentence('Total owed: 0'))).toBeVisible();
  await expect(page.locator('#payments tbody tr')).toHaveCount(2);
});

test('a renewal can be paid later', async ({ page, api }) => {
  const member = await api.member('Later');
  await page.goto(`/members/${member.id}`);
  await choose(page.locator('#plan'), 'Monthly');
  await page.getByRole('button', { name: 'Add subscription' }).click();
  await page.locator('#payment').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#payment')).toHaveCount(0);
  await expect(page.getByText(sentence('Total owed: 30.00 USD'))).toBeVisible();
  await expect(page.locator('#subscriptions tbody tr')).toHaveCount(1);
});

test('the payment form stays in view when the list above it grows', async ({ page, api }) => {
  const member = await api.member('Scroll');
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto(`/members/${member.id}`);
  // Not every browser keeps the page in place by itself.
  await page.addStyleTag({ content: '* { overflow-anchor: none !important; }' });
  await choose(page.locator('#plan'), 'Monthly');
  // A slow answer, so the form is there before the list.
  await page.route(`**/api/members/${member.id}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Add subscription' }).click();
  const save = page.getByRole('button', { name: 'Save payment' });
  await expect(save).toBeInViewport();
  await expect(page.locator('#subscriptions')).toBeAttached();
  await expect(save).toBeInViewport();
});

test('takes a payment on the payments page', async ({ page, api }) => {
  const member = await api.member('Hadi');
  await api.subscribe(member);
  await page.goto('/payments');
  await page.getByRole('button', { name: 'Add payment' }).click();
  await choose(page.locator('#debtor'), member.name);
  await page.getByLabel('Amount', { exact: true }).fill('30');
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.locator('#receipt')).toContainText(member.name);
  await expect(page.getByRole('row', { name: member.name })).toContainText('30.00 USD');
});

test('changes a subscription, but not below what was paid', async ({ page, api }) => {
  const member = await api.member('Dana');
  await api.pay(await api.subscribe(member), 12);
  await page.goto('/subscriptions');
  await page.getByRole('searchbox').fill(member.name);
  await page.getByRole('link', { name: `Edit Monthly, ${member.name}` }).click();

  await page.getByLabel('Price').fill('11');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText(sentence('The price cannot be less than the 12.00 USD already paid.')),
  ).toBeVisible();

  await page.getByLabel('Price').fill('25');
  await page.getByLabel('Last day').fill(day(60));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).not.toHaveURL(/edit/);
  await page.goto(`/members/${member.id}`);
  await expect(page.getByText(sentence('Total owed: 13.00 USD'))).toBeVisible();
});

test('adds a plan and takes it off sale', async ({ page, api }) => {
  const name = unique('Yoga');
  const member = await api.member('Lara');
  await page.goto('/plans');
  await page.getByLabel('Name').fill(name);
  await page.locator('#plan-price').fill('45.5');
  await page.getByRole('button', { name: 'Add plan' }).click();
  const row = page.getByRole('row', { name });
  await expect(row).toContainText('45.50 USD');

  await row.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('checkbox', { name: 'For sale' }).uncheck();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'New plan' })).toBeVisible();

  await page.goto(`/members/${member.id}`);
  await expect(page.locator('#plan option', { hasText: 'Monthly' })).toHaveCount(1);
  await expect(page.locator('#plan option', { hasText: name })).toHaveCount(0);
});

test('shows today in the dashboard, daily report and follow-up', async ({ page, api }) => {
  const [paid, owing] = [await api.member('Paid'), await api.member('Owing')];
  await api.pay(await api.subscribe(paid), 30);
  await api.subscribe(owing);

  await page.goto('/dashboard');
  await expect(page.getByText('Received today')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.goto('/reports/daily');
  await expect(page.locator('#payments')).toContainText(paid.name);

  await page.goto('/follow-up');
  await page.locator('#unpaid').getByRole('searchbox').fill(owing.name);
  await expect(page.locator('#unpaid tbody tr')).toHaveCount(1);
  await expect(page.locator('#unpaid')).not.toContainText(paid.name);
});
