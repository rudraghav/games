import { expect, test, type Locator, type Page } from '@playwright/test';

// Independent, unranked practice. The launch must not require a lobby, a room or sign-in.
async function choose(control: Locator, touch: boolean) {
  if (touch) await control.tap();
  else await control.click();
}

async function strafeAndFire(page: Page, field: Locator, touch: boolean) {
  const rect = await field.boundingBox();
  if (!rect) throw Error('The playfield did not open.');
  const left = { x: rect.x + rect.width * 0.22, y: rect.y + rect.height * 0.63, id: 1 };
  const right = { x: rect.x + rect.width * 0.76, y: rect.y + rect.height * 0.63, id: 2 };
  const ammo = field.locator('[data-ammo]');
  await expect(ammo).toHaveText('18 / 126');

  // A second finger must steer the gun independently, without cancelling movement
  // or entering the pinch gesture used by the lounge.
  if (touch) {
    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [left, right],
      });
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { ...left, x: left.x - 42 },
          { ...right, x: right.x + 42 },
        ],
      });
      await expect(ammo).toHaveText(/^(?:1[0-7]|[0-9]) \/ 126$/);
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await client.detach();
    }
  } else {
    await page.keyboard.down('a');
    await page.mouse.move(right.x, right.y);
    await page.mouse.down();
    try {
      await expect(ammo).toHaveText(/^(?:1[0-7]|[0-9]) \/ 126$/);
    } finally {
      await page.mouse.up();
      await page.keyboard.up('a');
    }
  }
}

test('the catalogue opens Last Local from Solo and search without creating a room', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  if (touch) await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const tile = page.getByRole('link', { name: /^Open Last Local/ });
  await expect(tile).toHaveCount(1);
  await expect(tile).toHaveAttribute('href', '/games/last-local');
  const solo = page.getByRole('button', { name: 'Solo', exact: true });
  await choose(solo, touch);
  await expect(tile).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search games' }).fill('zombies');
  await choose(tile, touch);
  await expect(page.getByRole('button', { name: 'Play solo' })).toBeVisible();
  await expect(page).toHaveURL(/\/games\/last-local$/);
  await choose(page.getByRole('button', { name: /Map contracts/ }), touch);
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(3);
  await choose(page.getByRole('button', { name: 'Back to loadout' }), touch);
  await choose(page.getByRole('link', { name: 'Back to Games' }), touch);
  await expect(tile).toHaveCount(1);
});

test('Last Local lets a guest choose the final map and a scatter gun, fight, pause and leave', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const action = (name: string) => page.locator(`[data-action="${name}"]:visible`);
  const picker = page.getByRole('button', { name: 'All maps', exact: true });
  const field = page.locator('.ll-field[data-renderer]');
  if (touch) await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/games/last-local');
  await expect(page.locator('[data-mode="modern"]')).toHaveAttribute('aria-pressed', 'true');
  await choose(picker, touch);
  const map = page.locator('.ll-grid [data-map="27"]:visible');
  await expect(map).toContainText('Lantern Trail');
  await choose(map, touch);
  await expect(page.locator('.ll-target')).toContainText('Bellkeeper');
  await choose(action('armory'), touch);
  const gun = page.locator('[data-gun-index="59"]:visible');
  await expect(gun).toContainText('Fireflies');
  await choose(gun, touch);
  const preview = page.getByRole('button', { name: 'Forged', exact: true });
  await choose(preview, touch);
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ll-vs')).toContainText('Fireflies');
  await choose(action('test-fire'), touch);
  await expect(page.locator('.ll-bench canvas')).toBeVisible();
  await choose(action('test-fire'), touch);
  await expect(page.locator('.ll-bench canvas')).toHaveCount(0);
  await expect(action('equip')).toBeInViewport({ ratio: 0.98 });
  if (touch) {
    await choose(action('rack'), true);
    await expect(gun).toBeInViewport();
    await choose(gun, true);
    await choose(page.getByRole('button', { name: 'Next weapon' }), true);
    await expect(page.locator('.ll-file h3')).toHaveText('Switchblade');
    await choose(page.getByRole('button', { name: 'Previous weapon' }), true);
    await page.setViewportSize({ width: 568, height: 320 });
    await expect(gun).toBeInViewport();
    await expect(action('equip')).toBeInViewport({ ratio: 0.98 });
  }
  await choose(action('equip'), touch);
  await expect(action('start')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  if (touch) await page.setViewportSize({ width: 844, height: 390 });
  await choose(action('start'), touch);
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute('data-renderer', /^(?:webgl|canvas)$/);
  await expect(field.locator('.ll-ground')).toBeVisible();
  await expect(field.locator('[data-wave]')).toHaveText('Round 1');
  await expect(field.locator('[data-title]')).toHaveText('Fireflies');
  await strafeAndFire(page, field, touch);
  if (touch) await choose(action('dash'), true);
  else await page.keyboard.press('Shift');
  await expect(action('dash')).toHaveAttribute('aria-disabled', 'true');

  await choose(action('pause'), touch);
  await expect(action('resume')).toBeVisible();
  await choose(action('resume'), touch);
  await expect(action('resume')).toBeHidden();
  if (touch) await action('swap').tap();
  else await page.keyboard.press('q');
  await expect(field.locator('[data-title]')).toHaveText('Keepsake');
  await expect(field.locator('[data-ammo]')).toHaveText('12 / ∞');
  await choose(action('pause'), touch);
  await choose(action('leave'), touch);
  await expect(picker).toBeVisible();
  await expect(field).toBeHidden();
  expect(errors).toEqual([]);
});

test('Arcade uses its own renderer, supports three horde sizes and returns to Modern', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const action = (name: string) => page.locator(`[data-action="${name}"]:visible`);
  if (touch) await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/games/last-local');
  await choose(page.locator('[data-mode="arcade"]'), touch);
  await expect(action('pace')).toContainText('Swarm');
  await expect(page.locator('.ll-intel')).toContainText('Dhol blast');
  await choose(action('settings'), touch);
  const blood = page.locator('[data-opt="blood"]');
  await expect(blood).toBeChecked();
  await choose(blood, touch);
  await expect(blood).not.toBeChecked();
  await choose(page.getByRole('button', { name: 'Done', exact: true }), touch);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  if (touch) await page.setViewportSize({ width: 844, height: 390 });
  await choose(action('start'), touch);
  const field = page.locator('.ll-field');
  await expect(field).toHaveAttribute('data-renderer', 'arcade');
  await expect(field).toHaveAttribute('data-pace', 'swarm');
  await expect(action('special')).toHaveAttribute('aria-label', /Dhol blast/);
  // One 2D map is a run for a score: the clock stands where the rounds count who is left.
  await expect(field.locator('[data-left]')).toHaveText(/^0:\d\d$/);
  await choose(action('pause'), touch);
  await choose(action('leave'), touch);
  await choose(action('pace'), touch);
  await expect(action('pace')).toContainText('Siege');
  await choose(action('maps'), touch);
  await expect(page.locator('.ll-grid [data-map]')).toHaveCount(34);
  await choose(page.locator('[data-view="top"]'), touch);
  await expect(page.locator('.ll-grid [data-map]:visible')).toHaveCount(6);
  await choose(page.locator('.ll-grid [data-map]').filter({ hasText: 'Open Field' }), touch);
  await expect(action('tour')).toHaveCount(0);
  await expect(action('contracts')).toHaveCount(0);
  await choose(action('guide'), touch);
  await expect(page.getByRole('dialog')).toContainText('1.5 seconds');
  await expect(page.getByRole('dialog')).not.toContainText(/Forge|shop|local power/i);
  await choose(page.getByRole('button', { name: 'Got it' }), touch);
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-map', 'field');
  await expect(field).toHaveAttribute('data-renderer', 'arcade');
  await expect(action('special')).toBeHidden();
  await expect(page.locator('.ll-wallet')).toBeHidden();
  await expect(field.locator('[data-perk]')).toHaveText(/\d+ kills?/);
  await choose(action('pause'), touch);
  await expect(page.getByRole('img', { name: 'Open Field floor plan' })).toBeVisible();
  await choose(action('leave'), touch);
  await choose(action('maps'), touch);
  await choose(page.locator('.ll-grid [data-map]').filter({ hasText: 'Signal Yard' }), touch);
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-map', 'yard');
  await expect(field).toHaveAttribute('data-renderer', 'arcade');
  await choose(action('pause'), touch);
  await expect(page.getByRole('img', { name: 'Signal Yard floor plan' })).toBeVisible();
  await choose(action('leave'), touch);
  await choose(action('maps'), touch);
  for (const [name, id, power] of [
    ['Ward Nine', 'ward', 'Defibrillator'],
    ['Fort Kestrel', 'base', 'Breach round'],
    ['Red Harvest', 'farm', 'Reaper'],
    ['Black Hollow', 'hollow', 'Last rites'],
  ]) {
    await choose(page.locator('.ll-grid [data-map]').filter({ hasText: name }), touch);
    await choose(action('start'), touch);
    await expect(field).toHaveAttribute('data-map', id);
    await expect(action('special')).toHaveAttribute('aria-label', new RegExp(power));
    await choose(action('pause'), touch);
    await expect(page.getByRole('img', { name: name + ' floor plan' })).toBeVisible();
    await choose(action('leave'), touch);
    await choose(action('maps'), touch);
  }
  await choose(page.locator('[data-view="shared"]'), touch);
  await expect(page.locator('.ll-grid [data-map]:visible')).toHaveCount(28);
  await choose(page.locator('.ll-grid [data-map]').filter({ hasText: 'Night Bazaar' }), touch);
  await choose(action('tour'), touch);
  await expect(action('tour')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ll-target')).toContainText('Hyderabad → Bangkok → Las Vegas');
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-pace', 'siege');
  await expect(field).toHaveAttribute('data-map', 'charminar');
  await expect(field).toHaveAttribute('data-stage', '1');
  await expect(field.locator('[data-left]')).toHaveText('144 left');
  await expect(field.locator('[data-formation]')).toContainText('Flank rush');
  await choose(action('pause'), touch);
  await choose(action('leave'), touch);
  await choose(action('tour'), touch);
  await choose(action('pace'), touch);
  await expect(action('pace')).toContainText('Classic');
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-renderer', 'arcade');
  await expect(field.locator('[data-left]')).toHaveText(/^0:\d\d$/);
  await choose(action('pause'), touch);
  await choose(action('leave'), touch);
  await choose(page.locator('[data-mode="modern"]'), touch);
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-renderer', /^(?:webgl|canvas)$/);
  await expect(field.locator('[data-left]')).toHaveText('7 left');
  expect(errors).toEqual([]);
});

// A responsive menu or '9 left' cannot establish that a single frame ran.
// Wait on a simulation-owned cooldown, then check the actual match clock.
async function completeDodge(page: Page, touch: boolean) {
  const dodge = page.locator('.ll-field [data-action="dash"]');
  await choose(dodge, touch);
  await expect(dodge).toHaveAttribute('aria-disabled', 'true');
  await expect(dodge).toHaveAttribute('aria-disabled', 'false');
}

async function elapsedSeconds(page: Page) {
  const value = await page
    .locator('.ll-stats div')
    .filter({ hasText: 'Time' })
    .locator('b')
    .innerText();
  const [minutes, seconds] = value.split(':').map(Number);
  return minutes * 60 + seconds;
}

for (const edition of ['modern', 'arcade']) {
  test(
    'match time advances before and after page restoration in ' + edition,
    async ({ page }, info) => {
      const touch = Boolean(info.project.use.hasTouch);
      await page.goto('/games/last-local');
      if (edition === 'arcade') {
        await choose(page.locator('[data-mode="arcade"]'), touch);
        await choose(page.getByRole('button', { name: 'All maps', exact: true }), touch);
        await choose(page.locator('.ll-grid [data-map]').filter({ hasText: 'Open Field' }), touch);
        // Use Classic here to isolate clock behaviour from swarm difficulty.
        const pace = page.locator('[data-action="pace"]');
        await choose(pace, touch);
        await choose(pace, touch);
      }
      await choose(page.getByRole('button', { name: 'Play solo' }), touch);
      const field = page.locator('.ll-field');
      await expect(field).toHaveAttribute('data-pace', 'classic');
      await expect(field).toHaveAttribute('data-map', edition === 'arcade' ? 'field' : 'wedding');
      await completeDodge(page, touch);
      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
      );
      const resume = page.getByRole('button', { name: 'Resume', exact: true });
      await expect(resume).toBeVisible();
      const before = await elapsedSeconds(page);
      expect(before).toBeGreaterThan(0);
      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
      );
      await expect(resume).toBeVisible();
      expect(await elapsedSeconds(page)).toBe(before);
      await choose(resume, touch);
      await completeDodge(page, touch);
      await choose(page.getByRole('button', { name: 'Pause', exact: true }), touch);
      expect(await elapsedSeconds(page)).toBeGreaterThan(before);
    },
  );
}

test('hidden first launch pauses and requires an explicit visible resume', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto('/games/last-local');
  const start = page.getByRole('button', { name: 'Play solo' });
  await expect(start).toBeVisible();
  // Only the visibility flag is simulated. Do not replace the frame clock.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  });
  await choose(start, touch);
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(page.getByText(/paused in the background/)).toBeVisible();
  await choose(resume, touch);
  await expect(resume).toBeVisible();
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await elapsedSeconds(page)).toBe(0);
  await choose(resume, touch);
  await completeDodge(page, touch);
});

test('bot practice pauses on visible window blur', async ({ page }, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto('/games/last-local');
  await choose(page.locator('[data-mode="arcade"]'), touch);
  await choose(page.getByRole('button', { name: 'All maps', exact: true }), touch);
  await choose(page.locator('.ll-grid [data-map]').filter({ hasText: 'Open Field' }), touch);
  await choose(page.locator('[data-action="duo"]:visible'), touch);
  await choose(page.getByRole('button', { name: 'Play with bot' }), touch);
  await expect(page.locator('.ll-field')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await expect(page.getByText(/Both players paused/)).toBeVisible();
});

test('WebGL loss while playing and paused preserves the match through Retry 3D', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto('/games/last-local');
  await choose(page.getByRole('button', { name: 'Play solo' }), touch);
  const field = page.locator('.ll-field');
  await expect(field).toBeVisible();
  const surface = field.locator('.ll-ground');
  const supported = await surface.evaluate(
    (canvas) =>
      !!(canvas as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context'),
  );
  test.skip(!supported, 'Requires a real WebGL 2 context and WEBGL_lose_context');
  await expect(field).toHaveAttribute('data-renderer', 'webgl');
  await page.keyboard.press('Space');
  await expect(field.locator('[data-ammo]')).not.toHaveText('30 / 150');
  const snapshot = () =>
    field.locator('[data-ammo], [data-title], [data-hp], [data-wave]').allTextContents();
  for (const paused of [false, true]) {
    const prior = await snapshot();
    const before = paused ? await elapsedSeconds(page) : undefined;
    await surface.evaluate((canvas) =>
      (canvas as HTMLCanvasElement)
        .getContext('webgl2')!
        .getExtension('WEBGL_lose_context')!
        .loseContext(),
    );
    await expect(field).toHaveAttribute('data-renderer', 'canvas');
    const frozen = await elapsedSeconds(page);
    if (paused) expect(frozen).toBe(before);
    await choose(page.getByRole('button', { name: 'Retry 3D' }), touch);
    await expect(field).toHaveAttribute('data-renderer', 'webgl');
    expect(await snapshot()).toEqual(prior);
    expect(await elapsedSeconds(page)).toBe(frozen);
  }
  await choose(page.getByRole('button', { name: 'Resume', exact: true }), touch);
  await completeDodge(page, touch);
});
