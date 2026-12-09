import { expect, test, type Browser, type Page } from '@playwright/test';
import { hideDevIndicator, roomTool } from './helpers';

/**
 * Game sounds (house-party plan C12): off by default and offered once at a first game; no
 * sound file is fetched before someone turns them on; then each moment plays its cue. The
 * page records each cue it plays in `window.__soundLog` when a test provides one.
 */

type Played = { page: Page; sounds: string[]; close: () => Promise<void> };

async function guest(browser: Browser, name: string, settings?: { sounds?: 'on' | 'off' }): Promise<Played> {
  const context = await browser.newContext({ ...test.info().project.use });
  await context.addInitScript((choice) => {
    (window as unknown as { __soundLog: string[] }).__soundLog = [];
    if (choice) window.localStorage.setItem('games.sounds', choice);
  }, settings?.sounds ?? null);
  const page = await context.newPage();
  const sounds: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/sounds/')) sounds.push(new URL(request.url()).pathname);
  });
  await page.request.post('/api/dev-session');
  const named = await page.request.fetch('/api/backend/v1/profile', { method: 'PUT', data: { name, avatar: name.length % 4 } });
  expect(named.status()).toBe(200);
  await hideDevIndicator(page);
  return { page, sounds, close: () => context.close() };
}

const log = (page: Page) => page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog);
const offer = (page: Page) => page.getByRole('region', { name: 'Turn on game sounds?' });

/** A solo slots session played to its end through the API: five spins of one chip each. */
async function spinToTheEnd(page: Page, roomId: string) {
  for (let spin = 0; spin < 5; spin++) {
    const view = await (await page.request.fetch(`/api/backend/v1/rooms/${roomId}`)).json();
    const spun = await page.request.fetch(`/api/backend/v1/rooms/${roomId}/actions`, {
      method: 'POST',
      data: {
        match_id: view.match_id,
        expected_version: view.match_version,
        action_id: crypto.randomUUID(),
        action: { type: 'spin', amount: 1 },
      },
    });
    expect(spun.status()).toBeLessThan(300);
  }
  expect((await (await page.request.fetch(`/api/backend/v1/rooms/${roomId}`)).json()).status).toBe('finished');
}

test('nothing loads before the choice; a first finished game offers sounds once, never mid-game', async ({ browser }) => {
  for (const answer of ['Not now', 'Turn on'] as const) {
    const player = await guest(browser, answer === 'Turn on' ? 'Sound Yes' : 'Sound No');
    let roomId: string | null = null;
    try {
      const created = await player.page.request.fetch('/api/backend/v1/rooms', {
        method: 'POST',
        data: { name: 'Sound check', game_id: 'slots', capacity: 1, room_name: 'Sound check' },
      });
      expect(created.status()).toBe(201);
      roomId = (await created.json()).id as string;
      await player.page.goto(`/rooms/${roomId}`);
      await player.page.getByRole('button', { name: 'Start game', exact: true }).click();
      // Mid-game nothing is offered, so the table never moves, and nothing has loaded.
      await expect(player.page.getByRole('button', { name: 'Spin', exact: true })).toBeVisible();
      await expect(offer(player.page)).toHaveCount(0);
      await spinToTheEnd(player.page, roomId);
      // The results ask once, under the rematch and above the final table.
      const finalTable = player.page.getByRole('heading', { name: 'Final table', exact: true });
      await expect(offer(player.page)).toBeVisible();
      expect((await offer(player.page).boundingBox())!.y).toBeLessThan((await finalTable.boundingBox())!.y);
      expect(player.sounds).toEqual([]);
      await offer(player.page).getByRole('button', { name: answer, exact: true }).click();
      await expect(offer(player.page)).toHaveCount(0);
      if (answer === 'Turn on') {
        // Turning on fetches the kit and plays a soft confirmation.
        await expect.poll(() => player.sounds.length).toBeGreaterThan(10);
        await expect.poll(() => log(player.page)).toContain('ready');
      } else {
        expect(player.sounds).toEqual([]);
        expect(await log(player.page)).toEqual([]);
      }
      // Answered once: a reload asks no more, and the answer is kept on this device.
      await player.page.reload();
      await expect(finalTable).toBeVisible();
      await expect(offer(player.page)).toHaveCount(0);
      expect(await player.page.evaluate(() => window.localStorage.getItem('games.sounds'))).toBe(
        answer === 'Turn on' ? 'on' : 'off',
      );
    } finally {
      if (roomId) {
        await player.page.request.fetch(`/api/backend/v1/rooms/${roomId}/abandon`, { method: 'POST' }).catch(() => undefined);
        await player.page.request.fetch(`/api/backend/v1/rooms/${roomId}/leave`, { method: 'POST' }).catch(() => undefined);
      }
      await player.close();
    }
  }
});

test('with sounds on, a room’s moments play; with them off, nothing loads or plays', async ({ browser }) => {
  const host = await guest(browser, 'Sound Host', { sounds: 'on' });
  const friend = await guest(browser, 'Sound Friend', { sounds: 'off' });
  let roomId: string | null = null;
  try {
    const created = await host.page.request.fetch('/api/backend/v1/rooms', {
      method: 'POST',
      data: { name: 'Sound Host', game_id: 'uno', capacity: 2, room_name: 'Sound check' },
    });
    expect(created.status()).toBe(201);
    const room = await created.json();
    roomId = room.id;
    expect((await friend.page.request.fetch('/api/backend/v1/rooms/join', { method: 'POST', data: { invite: room.code, name: 'Sound Friend' } })).status()).toBe(200);
    await host.page.goto(`/rooms/${room.id}`);
    await friend.page.goto(`/rooms/${room.id}`);
    await expect(host.page.getByRole('button', { name: 'Start game', exact: true })).toBeEnabled();
    await host.page.getByRole('button', { name: 'Start game', exact: true }).click();
    await expect(host.page.getByRole('group', { name: 'Your hand', exact: true })).toBeVisible();
    await expect.poll(() => log(host.page)).toContain('deal');
    // Nobody is asked mid-game.
    await expect(offer(host.page)).toHaveCount(0);
    await expect(offer(friend.page)).toHaveCount(0);
    // A new match: back in the lobby everyone says they're ready (the host hears their own),
    // then the shared 3-2-1 knocks, rises at zero and deals.
    await (await roomTool(host.page, 'Room options')).click();
    await host.page.getByRole('button', { name: 'End this match', exact: true }).click();
    await host.page.getByRole('button', { name: 'Yes, end this match', exact: true }).click();
    for (const page of [friend.page, host.page]) await page.getByRole('button', { name: 'I’m ready', exact: true }).click();
    await expect.poll(() => log(host.page)).toEqual(expect.arrayContaining(['ready']));
    await expect(host.page.getByRole('button', { name: /^Start game/ })).toBeEnabled();
    await host.page.getByRole('button', { name: /^Start game/ }).click();
    await expect(host.page.getByRole('group', { name: 'Your hand', exact: true })).toBeVisible();
    await expect.poll(() => log(host.page), { timeout: 15000 }).toEqual(expect.arrayContaining(['tick', 'go']));
    expect((await log(host.page)).filter((cue) => cue === 'tick').length).toBeGreaterThanOrEqual(2);
    await expect.poll(async () => (await log(host.page)).filter((cue) => cue === 'deal').length).toBeGreaterThanOrEqual(2);
    // Sounds off: no file was ever fetched and nothing played.
    expect(friend.sounds).toEqual([]);
    expect(await log(friend.page)).toEqual([]);
    // Options shows the choice and changes it.
    await (await roomTool(host.page, 'Room options')).click();
    const toggle = host.page.getByRole('switch', { name: /Game sounds/ });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(await host.page.evaluate(() => window.localStorage.getItem('games.sounds'))).toBe('off');
  } finally {
    if (roomId) {
      await host.page.request.fetch(`/api/backend/v1/rooms/${roomId}/abandon`, { method: 'POST' }).catch(() => undefined);
      await friend.page.request.fetch(`/api/backend/v1/rooms/${roomId}/leave`, { method: 'POST' }).catch(() => undefined);
      await host.page.request.fetch(`/api/backend/v1/rooms/${roomId}/leave`, { method: 'POST' }).catch(() => undefined);
    }
    await host.close();
    await friend.close();
  }
});

test('in the lounge, sitting down plays its sound only for someone who turned sounds on', async ({ browser }) => {
  for (const choice of ['off', 'on'] as const) {
    const person = await guest(browser, `Lounge ${choice}`, { sounds: choice });
    try {
      await person.page.goto('/lounge?fallback=off&dpr=1');
      await expect(person.page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible({ timeout: 30000 });
      await expect.poll(() => person.page.evaluate(() => Boolean((window as unknown as { __lounge?: { world?: { selfId?: string } } }).__lounge?.world?.selfId))).toBe(true);
      // Walk to the nearest free cushion of a table and settle there.
      await person.page.evaluate(() => (window as unknown as { __lounge: { world: { approach: (spot: string, instant: boolean) => boolean } } }).__lounge.world.approach('t3', true));
      await expect.poll(() => person.page.evaluate(() => (window as unknown as { __lounge: { world: { magnet: { mode: string } } } }).__lounge.world.magnet.mode), { timeout: 20000 }).toBe('seated');
      // Your circle sits in its cushion: no stand, the cushion's painted front over it.
      await expect.poll(() => person.page.evaluate(() => (window as unknown as { __lounge: { cushionFronts: number } }).__lounge.cushionFronts)).toBeGreaterThanOrEqual(1);
      if (choice === 'on') await expect.poll(() => log(person.page)).toContain('sit');
      else {
        await person.page.waitForTimeout(800);
        expect(await log(person.page)).toEqual([]);
        expect(person.sounds).toEqual([]);
      }
    } finally {
      await person.close();
    }
  }
});
