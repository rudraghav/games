import { test, expect } from '@playwright/test';
// Type-check the fixture even when TypeScript uses the parent project.
import type {} from '../graphics-test';

test('graphics tests own a fresh Chrome process and guard every context', async ({
  browser,
  page,
}) => {
  const session = await browser.newBrowserCDPSession();
  const { arguments: args } = await session.send('Browser.getBrowserCommandLine');
  expect(args).toContain('--remote-debugging-pipe');
  expect(args.some((a) => /^--user-data-dir=.*playwright_chromiumdev_profile-/.test(a))).toBe(true);
  expect(args).not.toContain('--ignore-gpu-blocklist');
  // Production renderers deliberately release the WebGL surface on disposal.
  // Confirm that this specific event can finish without aborting the worker.
  const retired = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) return 'unsupported';
    return new Promise<string>((resolve) => {
      canvas.addEventListener('webglcontextlost', () => resolve('retired'), { once: true });
      extension.loseContext();
      setTimeout(() => resolve('timeout'), 1500);
    });
  });
  expect(retired).toBe('retired');
  const other = await browser.newContext();
  try {
    for (const p of [page, await other.newPage()]) {
      await p.goto('data:text/html,<iframe srcdoc="hello"></iframe>');
      for (const frame of p.frames()) {
        expect(await frame.evaluate(() => '__graphicsGuardInstalled' in window)).toBe(true);
      }
    }
  } finally {
    await other.close();
  }
});

// Opt-in negative control. The runner must report the first failure, leave the
// second test unstarted, and return a nonzero status. No actual GPU fault.
if (process.env.GAMES_GRAPHICS_FAULT_TEST === '1') {
  test('injected unexpected loss stops the run', async ({ browser }) => {
    const page = await browser.newPage();
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.getContext('2d');
      canvas.dispatchEvent(new Event('webglcontextlost'));
    });
    await page.waitForTimeout(2000);
    throw new Error('Missed the injected loss');
  });
  test('should stay unstarted', async () => {
    throw new Error('Started another test after the loss');
  });
}
