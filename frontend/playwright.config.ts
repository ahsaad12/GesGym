import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

/** PHP is not on the PATH of every computer. Set PHP to use another one. */
const installed = 'C:/php85/php.exe';
const php = process.env['PHP'] ?? (existsSync(installed) ? installed : 'php');

/**
 * Tests the whole app in Chrome, with its own servers and its own database. The usual
 * development servers can keep running.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/results',
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env['CI'],
  reporter: [['list'], ['html', { outputFolder: 'e2e/report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4202',
    channel: 'chrome',
    locale: 'en-US',
    timezoneId: 'Asia/Beirut',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'sign in', testMatch: 'sign-in.setup.ts' },
    {
      name: 'computer',
      testIgnore: 'phone.spec.ts',
      dependencies: ['sign in'],
      use: { viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'phone',
      testMatch: 'phone.spec.ts',
      dependencies: ['sign in'],
      use: { ...devices['Pixel 7'], channel: 'chrome' },
    },
  ],
  webServer: [
    {
      command: `"${php}" tests/e2e/prepare.php && "${php}" -q -S 127.0.0.1:8091 tests/e2e/server.php`,
      cwd: '../backend',
      url: 'http://127.0.0.1:8091/up',
    },
    {
      command: 'npx ng serve --port 4202 --proxy-config e2e/proxy.conf.json --watch=false',
      url: 'http://localhost:4202',
      timeout: 120_000,
    },
  ],
});
