import { expect, test, type Page } from '@playwright/test';
import { hideDevIndicator } from './helpers';

// Faces and voice use Chromium's fake camera and microphone, granted without a prompt, and let
// audio play without a tap. BroadcastChannel only reaches pages of one browser context, so the
// two people are two tabs of one context.
test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  },
  permissions: ['camera', 'microphone'],
});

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

type MediaProbe = {
  status: { camera: string; mic: string };
  tracks: { camera: string | null; mic: string | null };
  shown: string[];
  /** `volume` is the voice's own <audio> element's volume (null while detached beyond earshot). */
  feeds: Record<string, { gain: number; volume: number | null; playing: boolean; video: boolean }>;
  links: Record<string, { state: string }>;
};

async function mediaProbe(page: Page): Promise<MediaProbe> {
  return page.evaluate(() => (window as unknown as { __lounge: { media: { debug(): MediaProbe } } }).__lounge.media.debug());
}

async function videoCircles(page: Page) {
  return page.evaluate(() => (window as unknown as { __lounge: { stats: { videos?: number } } }).__lounge.stats.videos ?? 0);
}

/** The same curve as `gainForDistance`: full within 2 units, silent from 7. */
function expectedGain(distance: number) {
  if (distance <= 2) return 1;
  if (distance >= 7) return 0;
  const t = (distance - 2) / 5;
  return 1 - t * t * (3 - 2 * t);
}

async function turnOn(page: Page, device: 'Camera' | 'Microphone') {
  await page.getByRole('button', { name: device, exact: true }).click();
  const ask = page.getByRole('dialog', { name: device === 'Camera' ? 'Turn on your camera?' : 'Turn on your microphone?' });
  await expect(ask).toContainText('nothing is recorded or stored');
  await expect(ask).toContainText('People near you');
  await ask.getByRole('button', { name: device === 'Camera' ? 'Turn on camera' : 'Turn on microphone' }).click();
  await expect(page.getByRole('button', { name: device, exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 30000 });
}

test('faces and voice: a neighbour sees your face, hears you by distance, block detaches, camera off ends the track', async ({ context, page }) => {
  test.skip(test.info().project.name !== 'desktop', 'One run is enough: this checks the media path.');
  test.setTimeout(150000);
  const other = await context.newPage();
  await openPreview(page, '?crowd=0');
  await openPreview(other, '?crowd=0');
  const a = await probe(page);
  await expect.poll(async () => (await probe(other)).peers).toContain(a.self.id);

  // Nothing is live until asked.
  await expect(page.getByTestId('live-indicator')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Camera', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await turnOn(page, 'Camera');
  await turnOn(page, 'Microphone');
  await expect(page.getByTestId('live-indicator')).toContainText('Live');
  await expect(page.locator('.lounge-tag[data-self="true"] .lounge-tag-mark')).toHaveCount(2);

  // The other tab receives the face and draws it in the circle, at full volume up close.
  await expect.poll(async () => (await mediaProbe(other)).shown, { timeout: 30000 }).toContain(a.self.id);
  await expect.poll(async () => (await mediaProbe(other)).feeds[a.self.id]?.video).toBe(true);
  await expect.poll(() => videoCircles(other), { timeout: 15000 }).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await mediaProbe(other)).feeds[a.self.id]?.volume ?? 0, { timeout: 15000 }).toBe(1);

  // Walk away: the volume follows the distance, then stops beyond earshot, then the video goes.
  await other.bringToFront();
  const map = other.getByRole('application', { name: /Salon map/ });
  await map.focus();
  const distance = async () => {
    const self = (await probe(other)).self;
    return Math.hypot(self.x - a.self.x, self.z - a.self.z);
  };
  await other.keyboard.down('ArrowLeft');
  await expect.poll(distance, { timeout: 10000, intervals: [50] }).toBeGreaterThan(4);
  await other.keyboard.up('ArrowLeft');
  await other.waitForTimeout(400);
  const middle = await distance();
  const heard = (await mediaProbe(other)).feeds[a.self.id];
  expect(heard.volume!).toBeCloseTo(expectedGain(middle), 2);
  expect(heard.volume!).toBeGreaterThan(0.05);
  expect(heard.volume!).toBeLessThan(0.95);
  expect(heard.playing).toBe(true);

  await other.keyboard.down('ArrowLeft');
  await expect.poll(distance, { timeout: 10000, intervals: [50] }).toBeGreaterThan(7.5);
  await other.keyboard.up('ArrowLeft');
  await expect.poll(async () => (await mediaProbe(other)).feeds[a.self.id]).toMatchObject({ gain: 0, volume: null, playing: false, video: true });

  await other.keyboard.down('ArrowLeft');
  await expect.poll(distance, { timeout: 10000, intervals: [50] }).toBeGreaterThan(10.5);
  await other.keyboard.up('ArrowLeft');
  await expect.poll(async () => (await mediaProbe(other)).feeds[a.self.id]?.video).toBe(false);
  await expect.poll(() => videoCircles(other)).toBe(0);

  // Back within reach, then block: both tracks detach at once on this side, and the other side drops the link.
  await other.keyboard.down('ArrowRight');
  await expect.poll(distance, { timeout: 15000, intervals: [50] }).toBeLessThan(2);
  await other.keyboard.up('ArrowRight');
  await expect.poll(async () => (await mediaProbe(other)).feeds[a.self.id]?.video, { timeout: 15000 }).toBe(true);
  await other.getByRole('button', { name: 'List view' }).click();
  await other.getByRole('button', { name: `Options for ${(await page.evaluate(() => (window as unknown as { __lounge: { world: { self: { name: string } } } }).__lounge.world.self.name))}` }).click();
  await other.getByRole('button', { name: 'Block' }).click();
  const blocked = await mediaProbe(other);
  expect(blocked.feeds[a.self.id]).toBeUndefined();
  expect(blocked.shown).not.toContain(a.self.id);
  expect(Object.keys(blocked.links)).toHaveLength(0);
  await expect.poll(async () => Object.keys((await mediaProbe(page)).links)).toHaveLength(0);

  // Camera off frees the device: the track has ended; the mic stays live until it is turned off too.
  await page.bringToFront();
  await page.evaluate(() => {
    const lounge = (window as unknown as { __lounge: { media: { track(device: string): unknown } }; __camera?: unknown }).__lounge;
    (window as unknown as { __camera?: unknown }).__camera = lounge.media.track('camera');
  });
  await page.getByRole('button', { name: 'Camera', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Camera', exact: true })).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => ((window as unknown as { __camera: MediaStreamTrack }).__camera).readyState)).toBe('ended');
  expect((await mediaProbe(page)).tracks.camera).toBeNull();
  await expect(page.getByTestId('live-indicator')).toBeVisible();
  await page.getByRole('button', { name: 'Microphone', exact: true }).click();
  await expect(page.getByTestId('live-indicator')).toHaveCount(0);
  await noSidewaysScroll(page);
});

test('camera and mic controls fit, explain themselves and leave no sideways scroll', async ({ page }) => {
  await openPreview(page, '?crowd=8&synthetic=2');
  const camera = page.getByRole('button', { name: 'Camera', exact: true });
  const mic = page.getByRole('button', { name: 'Microphone', exact: true });
  for (const control of [camera, mic]) {
    const box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await noSidewaysScroll(page);
  await camera.click();
  await expect(page.getByRole('dialog', { name: 'Turn on your camera?' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(camera).toHaveAttribute('aria-pressed', 'false');
  // The two labelled test guests show their synthetic video.
  await expect.poll(() => videoCircles(page), { timeout: 30000 }).toBe(2);
  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.getByText('Synthetic test video and tone (measuring only)')).toHaveCount(2);
  await expect(page.locator('.lounge-live-marks').first()).toContainText('camera and mic on');
  await noSidewaysScroll(page);
});

test('without WebRTC the camera and mic controls hide and say why', async ({ page }) => {
  await openPreview(page, '?crowd=0&media=0');
  await expect(page.getByRole('button', { name: 'Camera', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Microphone', exact: true })).toHaveCount(0);
  await expect(page.getByRole('note')).toContainText('Camera and voice need a browser with WebRTC');
  await noSidewaysScroll(page);
});

test('decodes and draws only the nearest N faces', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'One run is enough: this checks the selection.');
  // Six test guests stand around the doorway; allow only three faces.
  await openPreview(page, '?crowd=0&synthetic=6&videos=3');
  await expect.poll(() => videoCircles(page), { timeout: 30000 }).toBe(3);
  const probeNow = await mediaProbe(page);
  const attached = Object.entries(probeNow.feeds).filter(([, feed]) => feed.video).map(([id]) => id);
  expect(attached).toHaveLength(3);
  expect(probeNow.shown.sort()).toEqual(attached.sort());
  // Everyone else shows their avatar picture and is not sent at all.
  const notShown = Object.keys(probeNow.feeds).filter((id) => !attached.includes(id));
  expect(notShown).toHaveLength(3);
  for (const id of notShown) expect(probeNow.feeds[id].video).toBe(false);
});
