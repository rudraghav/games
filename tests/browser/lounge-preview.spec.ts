import { expect, test, type Page } from '@playwright/test';
import { hideDevIndicator } from './helpers';

/**
 * The lounge prototype at /lounge-preview (docs/LOUNGE.md): walking, a table panel, the list
 * view and its fallback, presence and chat between two tabs. Runs on both projects (1440 and 390).
 * Needs a server that serves the preview (dev, or a build with NEXT_PUBLIC_LOUNGE_PREVIEW=1).
 */

type Probe = {
  self: { id: string; x: number; z: number };
  peers: string[];
  peerAt: Record<string, { x: number; z: number } | null>;
  bubbles: Record<string, string>;
};

async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    const world = (window as unknown as { __lounge: { world: LoungeLike } }).__lounge.world;
    type LoungeLike = {
      self: { id: string; x: number; z: number };
      peers: Map<string, { track: { latest: { x: number; z: number } | null } }>;
      bubbles: Map<string, { text: string }>;
    };
    return {
      self: { id: world.self.id, x: world.self.x, z: world.self.z },
      peers: [...world.peers.keys()],
      peerAt: Object.fromEntries([...world.peers].map(([id, peer]) => [id, peer.track.latest])),
      bubbles: Object.fromEntries([...world.bubbles].map(([id, bubble]) => [id, bubble.text])),
    };
  });
}

async function openPreview(page: Page, query = '') {
  await hideDevIndicator(page);
  // Headless Chromium may draw WebGL in software; keep the map instead of the slow-device fallback.
  await page.goto(`/lounge-preview${query ? `${query}&` : '?'}fallback=off`);
  await expect(page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
}

async function walk(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

async function noSidewaysScroll(page: Page) {
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(width);
}

test('walks with the keyboard, opens a table and switches to the list view', async ({ page }) => {
  await openPreview(page);
  const map = page.getByRole('application', { name: /Salon map/ });
  await expect(map.locator('canvas')).toBeVisible();
  await expect(page.locator('.lounge-tag[data-self="true"]')).toHaveAttribute('data-shown', 'true', { timeout: 20000 });
  await noSidewaysScroll(page);
  const fontSize = await page.locator('.lounge-tag').first().evaluate((tag) => parseFloat(getComputedStyle(tag).fontSize));
  expect(fontSize).toBeGreaterThanOrEqual(12);

  await map.focus();
  const before = await probe(page);
  await walk(page, 'ArrowLeft', 700);
  await walk(page, 'w', 300);
  const after = await probe(page);
  expect(after.self.x).toBeLessThan(before.self.x - 1);
  expect(after.self.z).toBeLessThan(before.self.z - 0.3);

  // Tapping a table's rug (where its label sits) walks you there and opens its panel. Someone
  // may be walking over the label at that moment, so tap again if a person opens instead.
  // Use a label well inside the map, clear of the bar and the chat dock.
  const viewport = page.viewportSize()!;
  const labels = page.locator('.lounge-table-label[data-shown="true"]');
  await expect(labels.first()).toBeVisible();
  let label = labels.first();
  for (const candidate of await labels.all()) {
    const box = await candidate.boundingBox();
    if (box && box.x > 0 && box.x + box.width < viewport.width && box.y > 80 && box.y + box.height < viewport.height - 160) {
      label = candidate;
      break;
    }
  }
  const name = (await label.textContent())!.split(' · ')[0];
  const panel = page.getByRole('dialog', { name });
  for (let attempt = 0; attempt < 5 && !(await panel.isVisible()); attempt += 1) {
    const close = page.getByRole('button', { name: 'Close', exact: true });
    if (await close.isVisible()) await close.click();
    const box = (await label.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(300);
  }
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(/\d of \d seats taken/);
  await expect(panel.getByRole('link', { name: 'Join', exact: true })).toHaveAttribute('href', /^\/games\/[a-z-]+$/);
  await expect(panel.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', /\?mode=bots$/);
  await noSidewaysScroll(page);
  await panel.getByRole('button', { name: 'Close table' }).click();

  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.getByRole('button', { name: 'Map view' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tables' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /People here \(50\)/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join Uno table' })).toHaveAttribute('href', '/games/uno');
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: /Options for / }).first().click();
  await page.getByRole('button', { name: 'Block' }).click();
  await expect(page.getByRole('heading', { name: /People here \(49\)/ })).toBeVisible();

  await page.getByRole('button', { name: 'Quick join' }).click();
  const quick = page.getByRole('dialog', { name: 'Quick join' });
  await expect(quick.getByRole('link', { name: 'Open Uno', exact: true })).toHaveAttribute('href', '/games/uno');
});

test('falls back to the list when WebGL is unavailable', async ({ page }) => {
  await openPreview(page, '?webgl=0');
  await expect(page.getByRole('status').filter({ hasText: 'cannot draw the map' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tables' })).toBeVisible();
  await noSidewaysScroll(page);
});

test('two tabs see each other move, and chat reaches only nearby tabs', async ({ context, page }) => {
  test.skip(test.info().project.name !== 'desktop', 'One run is enough: this checks the transport.');
  const other = await context.newPage();
  await openPreview(page, '?crowd=0');
  await openPreview(other, '?crowd=0');
  const a = await probe(page);
  const b = await probe(other);
  await expect.poll(async () => (await probe(other)).peers).toContain(a.self.id);
  await expect.poll(async () => (await probe(page)).peers).toContain(b.self.id);

  // Both start at the doorway, within earshot.
  await page.getByLabel('Say something to people near you').fill('Hello salon');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect.poll(async () => (await probe(other)).bubbles[a.self.id]).toBe('Hello salon');

  // Walk the first tab far along the runner; the second tab sees it move.
  await page.bringToFront();
  await page.getByRole('application', { name: /Salon map/ }).focus();
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await probe(page)).self.x, { timeout: 20000 }).toBeLessThan(a.self.x - 9);
  await page.keyboard.up('ArrowLeft');
  await expect.poll(async () => (await probe(other)).peerAt[a.self.id]?.x ?? 99).toBeLessThan(a.self.x - 9);

  await page.getByLabel('Say something to people near you').fill('Too far away');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect.poll(async () => (await probe(page)).bubbles[a.self.id]).toBe('Too far away');
  await other.waitForTimeout(800);
  expect((await probe(other)).bubbles[a.self.id]).not.toBe('Too far away');
});
