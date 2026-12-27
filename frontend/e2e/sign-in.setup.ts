import { PASSWORD, ROLES, emailOf, expect, sessionOf, signIn, test as setup } from './app';

const HOMES = { admin: '/dashboard', coach: '/members', client: '/membership' };

for (const role of ROLES) {
  setup(`${role} signs in and lands on their own page`, async ({ page }) => {
    await signIn(page, emailOf(role), PASSWORD);
    await expect(page).toHaveURL(HOMES[role]);
    await page.context().storageState({ path: sessionOf(role) });
  });
}
