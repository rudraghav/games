import type { Browser, BrowserType } from '@playwright/test';

export function withGraphicsBrowser<T>(
  run: (browser: Browser, assertHealthy: () => void) => Promise<T>,
  options?: { chromium?: BrowserType; headless?: boolean; timeout?: number },
): Promise<T>;
