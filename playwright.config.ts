import { defineConfig, devices } from '@playwright/test';
// An explicit runner tsconfig would bypass the tests/browser fixture mapping.
if (process.argv.some((arg) => /^--tsconfig(?:=|$)/.test(arg))) {
  throw new Error('Graphics testing requires the checked-in Playwright fixture mapping.');
}

export default defineConfig({
  testDir: './tests/browser',
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  maxFailures: 1,
  globalSetup: './tests/graphics-test.ts',
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.GAMES_TEST_URL || 'http://127.0.0.1:3217',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
    { name: 'phone', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
});
