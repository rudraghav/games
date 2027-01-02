import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { expectPageFits } from './helpers';

type Readable = {
  /** The enabled controls that must be 44px high on a phone. */
  controls: string;
  /** Also allow only the four font weights the design uses. */
  weights?: boolean;
};

/** No sideways page scroll, no text outside art under 12px, controls 44px high on a phone. */
export async function expectReadable(
  page: Page,
  root: string,
  { controls, weights = false }: Readable,
): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await expectPageFits(page);
  const problems = await page.locator(root).evaluate(
    (node, { controls, weights }) => {
      const found: string[] = [];
      for (const element of node.querySelectorAll<HTMLElement>('*')) {
        if (!element.offsetParent || element.closest('svg, .sr-only')) continue;
        const own = [...element.childNodes].some(
          (child) => child.nodeType === 3 && child.textContent!.trim(),
        );
        if (own && parseFloat(getComputedStyle(element).fontSize) < 12)
          found.push(`text ${element.className}`);
        const weight = Number(getComputedStyle(element).fontWeight);
        if (weights && own && ![400, 500, 600, 700].includes(weight))
          found.push(`weight ${weight}`);
      }
      // 44px targets are the phone rule; desktop buttons keep their 40px size.
      if (innerWidth >= 768) return found;
      for (const control of node.querySelectorAll<HTMLElement>(controls)) {
        if (!control.offsetParent || control.closest('.horizontal-rail')) continue;
        const box = control.getBoundingClientRect();
        if (box.height < 44) found.push(`target ${control.textContent?.trim()} ${box.height}`);
      }
      return found;
    },
    { controls, weights },
  );
  expect(problems).toEqual([]);
}

/** Screenshots go to ICEBREAKER_SHOTS when it is set (the craft check), else the test's output. */
export const shot = (page: Page, name: string) =>
  page.screenshot({
    path: process.env.ICEBREAKER_SHOTS
      ? path.join(process.env.ICEBREAKER_SHOTS, `${name}.png`)
      : test.info().outputPath(`${name}.png`),
    fullPage: true,
  });

/** The table at each width the craft check reads, with a screenshot of each. */
export async function atWidths(
  page: Page,
  root: string,
  name: string,
  readable: Readable,
): Promise<void> {
  const phone = test.info().project.name === 'phone';
  for (const [width, height] of phone
    ? ([
        [320, 720],
        [390, 844],
      ] as const)
    : ([[1440, 1000]] as const)) {
    await page.setViewportSize({ width, height });
    await expectReadable(page, root, readable);
    await shot(page, `${name}-${width}`);
  }
}
