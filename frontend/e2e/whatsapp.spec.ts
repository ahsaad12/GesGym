import { expect, sessionOf, test } from './app';

test.use({
  storageState: sessionOf('admin'),
  permissions: ['clipboard-read', 'clipboard-write'],
});

/** Half see-through and larger than needed. */
const LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400"><rect width="800" height="400" fill="red"/></svg>';

test('copies the logo of the gym for the WhatsApp message', async ({ page, api }) => {
  // Only in this page, because other tests change the settings at the same time.
  await page.route('**/api/settings', (route) =>
    route.fulfill({ json: { data: { name: 'Iron House', logo_url: '/api/settings/logo?v=1' } } }),
  );
  await page.route('**/api/settings/logo*', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: LOGO }),
  );
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));

  const member = await api.member('Logo');
  await api.subscribe(member);
  await page.goto('/follow-up');
  await expect(page.locator('.logo-hint')).toContainText('Ctrl+V');
  await page.locator('#unpaid').getByRole('searchbox').fill(member.name);

  const opening = page.waitForEvent('popup');
  await page.locator('#unpaid').getByRole('link', { name: 'Remind' }).click();
  const whatsApp = await opening;
  await whatsApp.waitForURL(/wa\.me/);
  const text = new URL(whatsApp.url()).searchParams.get('text');
  expect(text).toContain(member.name);
  expect(text).toContain('Iron House');

  await page.bringToFront();
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const image = await createImageBitmap(await item.getType('image/png'));
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    context.drawImage(image, 0, 0);
    const color = (x: number) => [...context.getImageData(x, 100, 1, 1).data];
    return { size: [image.width, image.height], left: color(100), right: color(700) };
  });
  expect(copied).toEqual({ size: [800, 200], left: [255, 0, 0, 255], right: [255, 255, 255, 255] });
});
