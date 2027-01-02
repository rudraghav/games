// tests/browser/tsconfig.json routes every spec through this fixture. Keep
// this module outside that directory so its own import uses the real package.
import { test as base, type Browser, type FullConfig } from '@playwright/test';
import { withGraphicsBrowser } from '../scripts/graphics-browser.cjs';

export * from '@playwright/test';

export default function requireIsolatedRun(config: FullConfig) {
  if (
    config.workers !== 1 ||
    config.maxFailures !== 1 ||
    config.projects.some((p) => p.retries || p.use.connectOptions) ||
    process.env.PW_TEST_CONNECT_WS_ENDPOINT ||
    process.env.SELENIUM_REMOTE_URL ||
    process.env.PW_TEST_REUSE_CONTEXT ||
    ('tsconfig' in config && config.tsconfig)
  ) {
    throw new Error(
      'Use the guarded local Chrome fixture with one worker, no retries and maxFailures=1.',
    );
  }
}

type Session = { browser: Browser; check: () => void };
export const test = base.extend<{ graphicsCheck: void }, { graphicsSession: Session }>({
  graphicsSession: [
    async ({ playwright, headless }, use) => {
      // Playwright bounds every case. Also bound the shared worker.
      await withGraphicsBrowser(
        async (browser, check) => {
          await use({ browser, check });
        },
        { chromium: playwright.chromium, headless, timeout: 3_600_000 },
      );
    },
    { scope: 'worker' },
  ],
  browser: async ({ graphicsSession }, use) => {
    graphicsSession.check();
    await use(graphicsSession.browser);
  },
  graphicsCheck: [
    async ({ graphicsSession }, use) => {
      graphicsSession.check();
      try {
        await use();
      } finally {
        graphicsSession.check();
      }
    },
    { auto: true },
  ],
});
