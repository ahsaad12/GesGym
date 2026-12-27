import { readFile } from 'node:fs/promises';

import { expect, sessionOf, test } from './app';

test.use({ storageState: sessionOf('admin') });

test('groups a list by dragging a column, across all pages', async ({ page, api }) => {
  // More than one page of 10, and more than the 20 that a group shows at first.
  const member = await api.member('Often');
  const subscription = await api.subscribe(member);
  for (let i = 0; i < 22; i++) await api.pay(subscription, 1);

  await page.goto('/payments');
  await page.getByRole('searchbox').fill(member.name);
  await expect(page.getByText('1 – 10 of 22')).toBeVisible();
  const handle = page.getByRole('columnheader', { name: 'Method' }).locator('.handle');
  await handle.hover();
  await page.mouse.down();
  const bar = (await page.getByRole('list', { name: 'Group by' }).boundingBox())!;
  await page.mouse.move(bar.x + 60, bar.y + bar.height / 2, { steps: 15 });
  await page.mouse.up();

  const group = page.getByRole('row', { name: /Method: \W*Cash\W* \(22\)/ });
  await expect(group).toContainText('22.00 USD');
  await group.getByRole('button').click();
  await expect(page.getByRole('row', { name: member.name })).toHaveCount(20);
  await page.getByRole('button', { name: 'Show more (2 left)' }).click();
  await expect(page.getByRole('row', { name: member.name })).toHaveCount(22);

  await page.getByRole('button', { name: 'Stop grouping by Method' }).click();
  await expect(page.getByText('1 – 10 of 22')).toBeVisible();
});

test('groups from the menu, without a mouse', async ({ page }) => {
  await page.goto('/users');
  await page.getByRole('button', { name: 'Add group' }).press('Enter');
  await page.getByRole('menuitem', { name: 'Role' }).press('Enter');
  await expect(page.getByRole('button', { name: /Role: \W*Client/ })).toBeVisible();
});

test('downloads every match as CSV', async ({ page, api }) => {
  const member = await api.member('سارة');
  await api.subscribe(member);
  await page.goto('/subscriptions');
  await page.getByRole('searchbox').fill(member.name);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Export CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('subscriptions.csv');
  const lines = (await readFile(await download.path(), 'utf8')).trim().split('\r\n');
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain(`"${member.name}",Monthly,`);
});
