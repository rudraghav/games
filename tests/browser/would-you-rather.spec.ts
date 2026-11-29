import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import path from 'node:path';
import { openGameSetup, requestAs, roomAs, type RoomView } from './helpers';

/**
 * Would you rather at a real table: three friends decide at once and see who
 * has decided but never what (in the page and in every room response, the big
 * screen's included), then the split is revealed with every name; and one
 * person plays a whole match against bots. Every room created here is closed
 * again, also when a step fails.
 */
type Owned = { id?: string; players: Page[]; contexts: BrowserContext[] };
const owned = new WeakMap<Page, Owned>();

test.use({ trace: 'off', screenshot: 'off' });

test.afterEach(async ({ page }) => {
  test.setTimeout(60000);
  const run = owned.get(page);
  if (!run) return;
  try {
    if (run.id) {
      const response = await requestAs(page, `rooms/${run.id}`);
      if (response.status() !== 404) {
        expect(response.status()).toBe(200);
        if (((await response.json()) as RoomView).status === 'playing')
          expect((await requestAs(page, `rooms/${run.id}/abandon`, 'POST')).status()).toBe(200);
        for (const actor of run.players)
          expect([200, 404]).toContain(
            (await requestAs(actor, `rooms/${run.id}/leave`, 'POST')).status(),
          );
        expect((await requestAs(page, `rooms/${run.id}`)).status()).toBe(404);
      }
    }
  } finally {
    for (const context of run.contexts) await context.close();
  }
});

const detailKeys = [
  'mode',
  'options',
  'own_choice',
  'prompt',
  'result',
  'round',
  'rounds',
  'sip_prompts',
  'spotlight',
  'submitted',
].sort();

/** Screenshots go to ICEBREAKER_SHOTS when it is set (the craft check), else the test's output. */
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: process.env.ICEBREAKER_SHOTS
      ? path.join(process.env.ICEBREAKER_SHOTS, `${name}.png`)
      : test.info().outputPath(`${name}.png`),
    fullPage: true,
  });

/** No sideways page scroll, nothing outside art under 12px, enabled controls 44px on a phone. */
async function fits(page: Page, root: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const problems = await page.locator(root).evaluate((node) => {
    const found: string[] = [];
    for (const element of node.querySelectorAll<HTMLElement>('*')) {
      if (!element.offsetParent || element.closest('svg, .sr-only')) continue;
      const own = [...element.childNodes].some(
        (child) => child.nodeType === 3 && child.textContent!.trim(),
      );
      if (own && parseFloat(getComputedStyle(element).fontSize) < 12)
        found.push(`text ${element.className}`);
      const weight = Number(getComputedStyle(element).fontWeight);
      if (own && ![400, 500, 600, 700].includes(weight)) found.push(`weight ${weight}`);
    }
    if (innerWidth >= 768) return found;
    for (const control of node.querySelectorAll<HTMLElement>('button:not(:disabled), select')) {
      if (!control.offsetParent || control.closest('.horizontal-rail')) continue;
      const box = control.getBoundingClientRect();
      if (box.height < 44) found.push(`target ${control.textContent?.trim()} ${box.height}`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

/** The table at each width the craft check reads, with a screenshot of each. */
async function atWidths(page: Page, root: string, name: string) {
  const phone = test.info().project.name === 'phone';
  for (const [width, height] of phone
    ? ([
        [320, 720],
        [390, 844],
      ] as const)
    : ([[1440, 1000]] as const)) {
    await page.setViewportSize({ width, height });
    await fits(page, root);
    await shot(page, `wyr-${name}-${width}`);
  }
}

async function join(browser: Browser, page: Page, baseURL: string, run: Owned, name: string) {
  const code = await page.locator('.room-code').innerText();
  const use = test.info().project.use;
  const context = await browser.newContext({
    baseURL,
    viewport: page.viewportSize()!,
    userAgent: use.userAgent,
    deviceScaleFactor: use.deviceScaleFactor,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
  });
  run.contexts.push(context);
  const friend = await context.newPage();
  run.players.push(friend);
  await friend.goto('/');
  await friend.getByRole('button', { name: 'Join a room', exact: true }).click();
  await friend.getByRole('textbox', { name: 'Your name', exact: true }).fill(name);
  await friend.getByRole('textbox', { name: 'Room code', exact: true }).fill(code);
  await friend.getByRole('button', { name: 'Join the room', exact: true }).click();
  await expect(friend).toHaveURL(page.url());
  return friend;
}

/** The majority side's column in a reveal. */
const majority0 = (reveal: import('@playwright/test').Locator) =>
  reveal.locator('.wyr-side-result[data-majority]');

/** A side, then a guess, then Lock in: the two-step pick through the table. */
async function decide(page: Page, side: 'A' | 'B', guess: 'A' | 'B') {
  const table = page.locator('.wyr-table');
  await table.getByRole('button', { name: new RegExp(`^${side}: `) }).click();
  await expect(table.getByRole('button', { name: new RegExp(`^${side}: `) })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await table.getByRole('button', { name: `Most pick ${guess}`, exact: true }).click();
  await expect(table.getByText(`You pick ${side} and guess most pick ${guess}.`)).toBeVisible();
  await table.getByRole('button', { name: 'Lock in', exact: true }).click();
}

test('three friends decide at once, see who has decided but not what, then see the split', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(300000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'would-you-rather');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Host Asha');
  await dialog.getByRole('button', { name: 'Create room', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
  run.id = new URL(page.url()).pathname.split('/').at(-1)!;
  const roomId = run.id;
  const ben = await join(browser, page, baseURL!, run, 'Friend Ben');
  const cy = await join(browser, page, baseURL!, run, 'Friend Cy');
  const players = [page, ben, cy];
  for (const actor of players)
    expect((await requestAs(actor, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status()).toBe(
      200,
    );
  expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).status()).toBe(200);
  await Promise.all(players.map((actor) => actor.reload()));
  const ids = await Promise.all(
    players.map(async (actor) => (await (await requestAs(actor, 'me')).json()).profile.id),
  );
  const view = await roomAs(page, roomId);
  expect(view.game!.phase).toBe('pick');
  const options = view.game!.detail.options as string[];

  // Choosing: two equal side buttons, a guess step, Pass and one filled button.
  const table = page.locator('.wyr-table');
  await expect(table.getByRole('group', { name: 'Your pick' })).toBeVisible();
  await expect(table.getByRole('group', { name: 'Which will most people pick?' })).toBeVisible();
  await expect(table.getByRole('button', { name: `A: ${options[0]}`, exact: true })).toBeVisible();
  await expect(table.getByRole('button', { name: `B: ${options[1]}`, exact: true })).toBeVisible();
  await expect(table.locator('.button--primary')).toHaveCount(1);
  await expect(table.getByRole('button', { name: 'Lock in', exact: true })).toBeDisabled();
  const sides = await table.locator('.wyr-side').evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { width: Math.round(box.width), height: Math.round(box.height) };
    }),
  );
  expect(sides[0].width).toBe(sides[1].width);
  await atWidths(page, '.stable-game-table', 'choosing');

  // The host locks A and guesses most pick B.
  await decide(page, 'A', 'B');
  await expect
    .poll(async () => (await roomAs(page, roomId)).game!.detail.submitted)
    .toEqual([ids[0]]);
  await expect(table.getByText('You picked A and guessed most pick B.')).toBeVisible();

  // Before the reveal: each view holds only its own decision; the screen holds none.
  for (const [index, actor] of players.entries()) {
    const own = await roomAs(actor, roomId);
    expect(Object.keys(own.game!.detail).sort()).toEqual(detailKeys);
    expect(own.game!.detail.result).toBeNull();
    expect(own.game!.detail.own_choice).toBe(index === 0 ? 'a:b' : null);
    expect(JSON.stringify(own)).not.toMatch(/"(choices|predictions|picks)":/);
    // Others are offered all five decisions, but nothing in their detail says the host's.
    if (index) expect(JSON.stringify(own.game!.detail)).not.toContain('a:b');
  }
  const screen = await (await requestAs(page, `rooms/${roomId}/screen`)).json();
  expect(screen.game.detail.own_choice).toBeNull();
  expect(screen.game.detail.result).toBeNull();
  await ben.reload();
  await expect(ben.locator(`[data-player="${ids[0]}"]`)).toContainText('Decided');
  await expect(ben.getByText('1 of 3 decided')).toBeVisible();
  const benText = await ben.locator('.wyr-table').innerText();
  expect(benText).not.toMatch(/picked A|guessed most pick/);
  await expect(ben.locator('.wyr-side[aria-pressed="true"]')).toHaveCount(0);
  // The big screen shows who has decided, never what.
  const tv = await page.context().newPage();
  await tv.setViewportSize({ width: 1280, height: 800 });
  await tv.goto(`/games/would-you-rather/rooms/${roomId}/screen`);
  await expect(tv.locator('.big-screen')).toHaveAttribute('data-layout', 'would-you-rather');
  await expect(tv.getByText('1 of 3 decided')).toBeVisible();
  await expect(tv.locator('.screen-options li[data-right]')).toHaveCount(0);
  expect(await tv.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(tv, `wyr-screen-choosing-1280-${test.info().project.name}`);
  await page.reload();
  await expect(page.locator('.table-announcement')).toContainText('Your choice is locked');
  await shot(page, `wyr-locked-${test.info().project.name}`);

  // Ben passes; Cy's lock is the last decision, so the reveal comes at once.
  await ben.locator('.wyr-table').getByRole('button', { name: 'Pass', exact: true }).click();
  await ben
    .locator('.wyr-table')
    .getByRole('button', { name: 'Confirm pass', exact: true })
    .click();
  await expect
    .poll(async () => (await roomAs(page, roomId)).game!.detail.submitted)
    .toHaveLength(2);
  // Cy's page shows the table as it is now (a stale lock is refused and asks again).
  await cy.reload();
  await decide(cy, 'A', 'A');
  await expect.poll(async () => (await roomAs(page, roomId)).game!.phase).toBe('reveal');
  const revealed = await roomAs(page, roomId);
  const result = revealed.game!.detail.result as {
    choices: Record<string, string>;
    answer: string | null;
    points: Record<string, number>;
  };
  expect(result.choices).toEqual({ [ids[0]]: 'a', [ids[1]]: 'pass', [ids[2]]: 'a' });
  expect(result.answer).toBe('a');
  expect(result.points).toEqual({ [ids[0]]: 0, [ids[1]]: 0, [ids[2]]: 1 });
  for (const actor of players) {
    await actor.reload();
    const reveal = actor.locator('.wyr-reveal');
    await expect(reveal.locator('h3')).toHaveText('Most picked A (2 to 0)');
    await expect(majority0(reveal)).toContainText(options[0]);
    await expect(reveal).toContainText('Passed: ');
    const majority = reveal.locator('.wyr-side-result[data-majority]');
    await expect(majority).toContainText('2 picks · majority');
    await expect(majority).toContainText('guessed most pick A · right, +1');
  }
  await expect(page.locator('.wyr-right')).toHaveText('Guessed right: Friend Cy (+1)');
  await expect(cy.locator('.wyr-right')).toHaveText('Guessed right: You (+1)');
  await atWidths(page, '.stable-game-table', 'reveal');
  await tv.reload();
  await expect(tv.locator('.screen-options li[data-right="true"]')).toContainText('Most picked');
  await expect(tv.locator('.screen-answer')).toContainText('Most picked A');
  await shot(tv, `wyr-screen-reveal-1280-${test.info().project.name}`);
  await tv.close();

  // The round host brings up the next prompt; it is that view's one filled button.
  const spotlight = players[ids.indexOf(revealed.game!.detail.spotlight as string)];
  await spotlight.reload();
  await expect(spotlight.locator('.wyr-table .button--primary')).toHaveCount(1);
  await spotlight.getByRole('button', { name: 'Next prompt', exact: true }).click();
  await expect.poll(async () => (await roomAs(page, roomId)).game!.detail.round).toBe(2);
  expect((await roomAs(page, roomId)).game!.detail.result).toBeNull();
});

test('one person plays Would you rather against bots to the final result', async ({ page }) => {
  test.setTimeout(480000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'would-you-rather');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Solo Ira');
  await dialog
    .getByRole('group', { name: 'Play with', exact: true })
    .getByRole('button', { name: 'Bots', exact: true })
    .click();
  await dialog.getByRole('combobox', { name: 'Seats', exact: true }).selectOption('3');
  await dialog.getByRole('button', { name: 'Play game', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/, { timeout: 45000 });
  run.id = new URL(page.url()).pathname.split('/').at(-1)!;
  const roomId = run.id;
  let snapshot = await roomAs(page, roomId);
  expect(snapshot.members.filter((member) => member.is_bot)).toHaveLength(2);
  const rounds = snapshot.game!.detail.rounds as number;
  let decided = 0;
  const started = Date.now();
  while (snapshot.status === 'playing') {
    expect(Date.now() - started, 'The match keeps moving').toBeLessThan(420000);
    snapshot = await roomAs(page, roomId);
    if (snapshot.status !== 'playing') break;
    const game = snapshot.game!;
    const round = game.detail.round as number;
    if (game.actions.some((option) => option.action.type === 'pick')) {
      const side = round % 2 ? 'A' : 'B';
      try {
        await expect(
          page.locator('.wyr-table').getByRole('button', { name: new RegExp(`^${side}: `) }),
        ).toBeEnabled({ timeout: 4000 });
      } catch {
        await page.reload();
        continue;
      }
      if (round === 3) {
        await page.locator('.wyr-table').getByRole('button', { name: 'Pass', exact: true }).click();
        await page.getByRole('button', { name: 'Confirm pass', exact: true }).click();
      } else await decide(page, side, round % 3 ? side : side === 'A' ? 'B' : 'A');
      decided++;
      await expect
        .poll(async () => (await roomAs(page, roomId)).game?.detail.own_choice ?? 'done', {
          timeout: 20000,
        })
        .not.toBeNull();
    } else if (game.actions.some((option) => option.action.type === 'next_prompt')) {
      const button = page.getByRole('button', { name: 'Next prompt', exact: true });
      try {
        await expect(button).toBeEnabled({ timeout: 4000 });
        await button.click();
      } catch {
        await page.reload();
      }
      await page.waitForTimeout(500);
    } else await page.waitForTimeout(500);
  }
  expect(decided).toBe(rounds);
  const final = await roomAs(page, roomId);
  expect(final.status).toBe('finished');
  expect(final.game!.phase).toBe('finished');
  expect(final.game!.winners.length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('.wyr-reveal h3')).toBeVisible();
  await expect(page.locator('.wyr-table')).toContainText(`Round ${rounds} of ${rounds}`);
  // The scores beside each seat are the server's own totals.
  for (const player of final.game!.players)
    await expect(page.locator(`[data-player="${player.id}"]`)).toContainText(
      `${player.score} point`,
    );
  await fits(page, '.stable-game-table');
  await shot(page, `wyr-final-${test.info().project.name}`);
});
