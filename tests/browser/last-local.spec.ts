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
  await expect(field.locator('[data-left]')).toHaveText('72 left');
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
  await expect(field.locator('[data-left]')).toHaveText('9 left');
  await choose(action('pause'), touch);
  await choose(action('leave'), touch);
  await choose(page.locator('[data-mode="modern"]'), touch);
  await choose(action('start'), touch);
  await expect(field).toHaveAttribute('data-renderer', /^(?:webgl|canvas)$/);
  expect(errors).toEqual([]);
});
