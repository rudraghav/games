import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openGameSetup, requestAs, roomAs, type RoomView, roomTool } from './helpers';

/**
 * Big-screen host mode: a host opens the room's big screen in a second tab
 * (for a TV), friends play on their phones, and the screen follows the table
 * live with no controls and none of the host's own answer. Also: a 20-seat
 * lobby stays a compact list on a 320px phone. Every room is closed again.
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
        if (((await response.json()) as RoomView).status === 'playing')
          expect((await requestAs(page, `rooms/${run.id}/abandon`, 'POST')).status()).toBe(200);
        for (const actor of run.players)
          expect([200, 404]).toContain(
            (await requestAs(actor, `rooms/${run.id}/leave`, 'POST')).status(),
          );
      }
    }
  } finally {
    for (const context of run.contexts) await context.close();
  }
});

const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });

/** No sideways scroll and nothing under 16px on the screen at this width. */
async function readable(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const small = await page.locator('.big-screen').evaluate((node) => {
    const found: string[] = [];
    for (const element of node.querySelectorAll<HTMLElement>('*')) {
      if (!element.offsetParent || element.closest('svg, .sr-only, .screen-table')) continue;
      const own = [...element.childNodes].some(
        (child) => child.nodeType === 3 && child.textContent!.trim(),
      );
      if (own && parseFloat(getComputedStyle(element).fontSize) < 16)
        found.push(`${element.className}: ${element.textContent?.trim().slice(0, 30)}`);
    }
    return found;
  });
  expect(small).toEqual([]);
}

async function createQuiz(
  page: Page,
  name: string,
  seats: number,
  bots: number,
  game = 'quiz-night',
) {
  await page.goto('/');
  const dialog = await openGameSetup(page, game);
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill(name);
  await dialog.getByRole('combobox', { name: 'Seats', exact: true }).selectOption(String(seats));
  const more = dialog.getByRole('button', { name: 'More bots', exact: true });
  for (let bot = 0; bot < bots; bot++) await more.click();
  // With every other seat a bot the dialog starts the game at once ("Play game").
  await dialog.getByRole('button', { name: /^(Create room|Play game)$/ }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
  return new URL(page.url()).pathname.split('/').at(-1)!;
}

async function joinFriend(page: Page, run: Owned, name: string) {
  const code = await page.locator('.room-code').innerText();
  const context = await page
    .context()
    .browser()!
    .newContext({
      baseURL: test.info().project.use.baseURL,
      viewport: { width: 390, height: 844 },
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

async function openBigScreen(page: Page) {
  // The big screen is a link in the room's toolbar.
  const link = await roomTool(page, 'Open big screen', 'link');
  await expect(link).toHaveAttribute('target', '_blank');
  const [screen] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await screen.waitForLoadState();
  await expect(screen).toHaveURL(/\/games\/quiz-night\/rooms\/[\da-f-]+\/screen$/);
  return screen;
}

test('the big screen follows a Quiz night table live and shows no private answer', async ({
  page,
}) => {
  test.setTimeout(240000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  const roomId = await createQuiz(page, 'Host Asha', 3, 1);
  run.id = roomId;
  const friend = await joinFriend(page, run, 'Friend Ben');
  const view = await roomAs(page, roomId);
  const grouped = `${view.code.slice(0, 3)} ${view.code.slice(3)}`;

  // The lobby: how to join, very large, and the seats filling up.
  const screen = await openBigScreen(page);
  await expect(screen.locator('.screen-join__link')).toHaveText(new RegExp(`/r/${view.code}$`));
  await expect(screen.locator('.screen-join__code')).toContainText(grouped);
  // The same short link as a QR code to scan from the sofa (never the host's secret link).
  const host = new URL(screen.url()).host;
  const qr = screen.getByRole('img', { name: `QR code for ${host}/r/${view.code}` });
  await expect(qr).toBeVisible();
  await expect(screen.locator('.screen-seat')).toHaveCount(3);
  await expect(screen.getByText('Friend Ben', { exact: true })).toBeVisible();
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
    [768, 1024],
    [390, 844],
  ] as const) {
    await readable(screen, width, height);
    expect((await qr.boundingBox())!.width).toBeGreaterThanOrEqual(176);
    await shot(screen, `screen-lobby-${width}-${test.info().project.name}`);
  }
  await screen.setViewportSize({ width: 1280, height: 800 });

  // Start; the screen moves to the question on its own (no reload).
  for (const actor of [page, friend])
    expect((await requestAs(actor, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status()).toBe(
      200,
    );
  expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).status()).toBe(200);
  await page.reload();
  const question = (await roomAs(page, roomId)).game!.detail.question as {
    text: string;
    options: string[];
  };
  await expect(screen.locator('.screen-question')).toHaveText(question.text, { timeout: 20000 });
  await expect(screen.locator('.screen-options li')).toHaveCount(4);
  // No game controls on the screen; only full screen and exit.
  await expect(screen.locator('.big-screen__body button')).toHaveCount(0);
  await expect(screen.getByRole('link', { name: 'Exit big screen', exact: true })).toBeVisible();
  await expect(screen.locator('.big-screen__corner')).toContainText(grouped);

  // The host answers on their own page; the screen shows a tick, never the pick.
  const hostId = (await (await requestAs(page, 'me')).json()).profile.id as string;
  await page.getByRole('button', { name: `A. ${question.options[0]}`, exact: true }).click();
  const hostSeat = screen.locator('.screen-seat').filter({ hasText: 'Host Asha' });
  await expect(hostSeat).toContainText('Answered', { timeout: 20000 });
  await expect(screen.locator('.screen-progress')).toHaveText(/^[12] of 3 answered$/);
  // The count on the screen catches up with the server's.
  await expect
    .poll(
      async () => {
        const answered = ((await roomAs(page, roomId)).game!.detail.answered as string[]).length;
        return (
          (await screen.locator('.screen-progress').innerText()) === `${answered} of 3 answered`
        );
      },
      { timeout: 20000 },
    )
    .toBe(true);
  // The host's own view holds their pick; the screen's payload and page do not.
  expect((await roomAs(page, roomId)).game!.detail.my_answer).toBe(0);
  const payload = await (await requestAs(page, `rooms/${roomId}/screen`)).json();
  expect(payload.game.detail.my_answer).toBeNull();
  expect(payload.game.detail.reveal).toBeNull();
  expect(payload.game.actions).toEqual([]);
  expect(JSON.stringify(payload)).not.toMatch(/"(picks|correct|invite_token|messages|seed)":/);
  await expect(screen.getByText('Your answer')).toHaveCount(0);
  await expect(screen.locator('.screen-options li[data-right]')).toHaveCount(0);
  expect(payload.game.detail.answered).toContain(hostId);
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
    [768, 1024],
  ] as const) {
    await readable(screen, width, height);
    await shot(screen, `screen-quiz-question-${width}-${test.info().project.name}`);
  }

  // The friend's answer is the last one: the screen reveals with tallies and the answer in words.
  await friend.reload();
  await friend.getByRole('button', { name: `B. ${question.options[1]}`, exact: true }).click();
  await expect(screen.locator('.screen-answer')).toContainText('The answer is', {
    timeout: 30000,
  });
  await expect(screen.locator('.screen-options li[data-right="true"]')).toContainText(
    'Right answer',
  );
  await expect(screen.locator('.screen-scores li')).toHaveCount(3);
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
    [768, 1024],
  ] as const) {
    await readable(screen, width, height);
    await shot(screen, `screen-quiz-reveal-${width}-${test.info().project.name}`);
  }
  await screen.close();
});

test('a 20-seat lobby is a compact list on a 320px phone', async ({ page }) => {
  test.setTimeout(240000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.setViewportSize({ width: 320, height: 720 });
  run.id = await createQuiz(page, 'Host Priya', 20, 18);
  const seats = page.locator('.lobby-seats');
  await expect(seats.locator(':scope > *')).toHaveCount(20);
  await expect(seats).toHaveAttribute('data-dense', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const height = await seats.evaluate((node) => Math.round(node.getBoundingClientRect().height));
  test.info().annotations.push({ type: 'lobby seats height at 320px', description: `${height}px` });
  console.log(`20-seat lobby seat list at 320px: ${height}px`);
  await shot(page, `lobby-20-320-collapsed-${test.info().project.name}`);
  // Was about 2,000px as one card per seat; now one 44px row each.
  expect(height).toBeLessThan(1100);
  // Every name stays whole and visible, each bot says Bot and its level.
  const names = (await roomAs(page, run.id)).members.map((member) => member.name);
  for (const name of names)
    await expect(seats.getByText(name.replace(/^Bot /, ''), { exact: true })).toBeVisible();
  await expect(seats.locator('.seat-kind')).toHaveCount(18);
  await expect(seats.getByText('Hard', { exact: false })).toHaveCount(18);
  // 44px targets: each bot's controls are one tap away, and the level can still change.
  const first = names.find((name) => name !== 'Host Priya')!;
  const change = page.getByRole('button', { name: `Change ${first}`, exact: true });
  const box = (await change.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await change.click();
  const level = page.getByRole('combobox', { name: `${first} difficulty`, exact: true });
  await expect(level).toBeVisible();
  expect((await level.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await level.selectOption('easy');
  await expect
    .poll(
      async () =>
        (await roomAs(page, run.id!)).members.find((member) => member.name === first)?.bot_level,
    )
    .toBe('easy');
  await page.getByRole('button', { name: `Done changing ${first}`, exact: true }).click();
  await expect(change).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(page, `lobby-20-320-${test.info().project.name}`);
  await page.setViewportSize({ width: 390, height: 844 });
  const wider = await seats.evaluate((node) => Math.round(node.getBoundingClientRect().height));
  console.log(`20-seat lobby seat list at 390px: ${wider}px`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(page, `lobby-20-390-${test.info().project.name}`);
});

const layouts = [
  { game: 'housie', seats: 3, layout: 'housie', marker: '.screen-board li' },
  { game: 'most-likely', seats: 3, layout: 'party', marker: '.screen-question' },
  { game: 'truth-or-dare', seats: 3, layout: 'truth-or-dare', marker: '.screen-question' },
  // The icebreakers are family party but drawn by their own layouts, chosen by game id.
  { game: 'would-you-rather', seats: 3, layout: 'would-you-rather', marker: '.screen-question' },
  { game: 'two-truths', seats: 3, layout: 'two-truths', marker: '.screen-question' },
  { game: 'uno', seats: 3, layout: 'generic', marker: '.screen-table' },
  { game: 'four-in-a-row', seats: 2, layout: 'generic', marker: '.screen-table' },
  // 29: the generic layout draws its carpet (bids, trick, trump state, scores), never a hand.
  { game: 'twenty-nine', seats: 4, layout: 'generic', marker: '.screen-table .trick-carpet' },
];

test('each layout draws a live table with no controls and no sideways scroll', async ({ page }) => {
  test.setTimeout(300000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  const screen = await page.context().newPage();
  for (const { game, seats, layout, marker } of layouts) {
    const roomId = await createQuiz(page, 'Host Mira', seats, seats - 1, game);
    run.id = roomId;
    if ((await roomAs(page, roomId)).status !== 'playing') {
      expect(
        (await requestAs(page, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status(),
      ).toBe(200);
      expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).status()).toBe(200);
    }
    // The host's own page stays open and drives the bots; the screen only watches.
    await page.reload();
    await screen.goto(`/games/${game}/rooms/${roomId}/screen`);
    await expect(screen.locator('.big-screen')).toHaveAttribute('data-layout', layout);
    await expect(screen.locator(marker).first()).toBeVisible();
    // Nothing on the screen can be pressed: a drawn table sits in an inert frame.
    expect(
      await screen
        .locator('.big-screen__body')
        .evaluate(
          (body) =>
            [...body.querySelectorAll('button, select, input, a[href]')].filter(
              (control) => !control.closest('[inert]'),
            ).length,
        ),
    ).toBe(0);
    if (layout === 'generic')
      await expect(screen.locator('.screen-table')).toHaveAttribute('inert', '');
    const payload = await (await requestAs(page, `rooms/${roomId}/screen`)).json();
    expect(payload.game.hand).toEqual([]);
    expect(payload.game.actions).toEqual([]);
    if (game === 'twenty-nine') {
      expect(payload.game.detail.concealed_trump).toBeNull();
      await expect(screen.locator('.trick-workspace, .trick-concealed')).toHaveCount(0);
    }
    for (const [width, height] of [
      [1280, 800],
      [1920, 1080],
      [768, 1024],
    ] as const) {
      await screen.setViewportSize({ width, height });
      expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await screen.setViewportSize({ width: 1280, height: 800 });
    await shot(screen, `screen-${game}-1280-${test.info().project.name}`);
    expect((await requestAs(page, `rooms/${roomId}/abandon`, 'POST')).status()).toBe(200);
    expect((await requestAs(page, `rooms/${roomId}/leave`, 'POST')).status()).toBe(200);
    run.id = undefined;
  }
});
