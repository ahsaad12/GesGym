import { expect, sessionOf, test, unique } from './app';

test.use({ storageState: sessionOf('admin') });

test('adds, finds, changes and deletes a member', async ({ page }) => {
  const name = unique('Rami');
  await page.goto('/members');
  await page.getByRole('link', { name: 'Add member' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter a name of up to 100 characters.')).toBeVisible();

  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Phone').fill('03 111 222');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();

  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Phone').fill('70 333 444');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('70 333 444')).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Members' }).click();
  await page.getByRole('searchbox').fill(name);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name, exact: true }).click();

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/members');
  await page.getByRole('searchbox').fill(name);
  await expect(page.getByText('Nothing matches your search and filters.')).toBeVisible();
});

test('shows the errors of the server at the field', async ({ page }) => {
  await page.goto('/members/new');
  await page.getByLabel('Name').fill(unique('Rami'));
  await page.getByLabel('Phone').fill('03 111 222');
  await page.getByLabel('Birth date').fill('2999-01-01');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#birth_date + app-field-error')).not.toBeEmpty();
  await expect(page).toHaveURL('/members/new');
});

test('Arabic turns the page around and is remembered', async ({ page, api }) => {
  const member = await api.member('أحمد');
  await page.goto('/members');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'الأعضاء' })).toBeVisible();

  // Without the hamza, as people type it.
  await page.getByRole('searchbox').fill(member.name.replace('أ', 'ا'));
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByRole('link', { name: member.name, exact: true })).toBeVisible();
});
