import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import { openGameSetup, openRoomOptions, requestAs, roomAs, type RoomView } from './helpers';

/**
 * 29 at a real table, on both projects. One person with three bots plays a short
 * match (first to ±3) to the end through the table itself: a bid on the stepper, a
 * trump set aside and confirmed, one-tap card play, an ask for the trump when it is
 * offered, the deal summary and the final table. Two friends with two bots play a
 * deal with secrecy checks between them. No hand but the viewer's own, and no
 * concealed trump but the bidder's own, ever reaches a room response, the page or
 * the big screen. Every room is closed again, also from `afterEach`.
 *
 * TWENTY_NINE_SHOTS=<dir> keeps the craft-check screenshots (320 and 390 on the
 * phone project, 1440 on desktop) for bidding, trump, mid-trick before and after
 * the reveal, the deal summary and the final table.
 */
type Card = components['schemas']['CardView'];
type Owned = { id?: string; players: Page[]; contexts: BrowserContext[] };
const owned = new WeakMap<Page, Owned>();

test.use({ trace: 'off', screenshot: 'off' });

test.afterEach(async ({ page }) => {
  test.setTimeout(90000);
  const run = owned.get(page);
  if (!run) return;
  try {
    if (run.id) {
      const response = await requestAs(page, `rooms/${run.id}`);
      if (response.status() !== 404) {
        expect(response.status()).toBe(200);
        if (((await response.json()) as RoomView).status === 'playing')
          expect((await requestAs(page, `rooms/${run.id}/abandon`, 'POST')).status()).toBe(200);
        for (const actor of [...run.players].reverse())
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

/** Craft-check screenshots: 390 and 320 on a phone, 1440 on desktop, carpet in view. */
const taken = new Set<string>();
async function shot(page: Page, name: string) {
  const dir = process.env.TWENTY_NINE_SHOTS;
  const project = test.info().project.name;
  if (taken.has(`${project}:${name}`)) return;
  taken.add(`${project}:${name}`);
  const save = async (width: number) => {
    await page.locator('.trick-game').evaluate((node) => node.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => scrollBy(0, -96));
    const file = `twenty-nine-${name}-${width}.png`;
    await page.screenshot({
      path: dir ? path.join(dir, file) : test.info().outputPath(file),
    });
  };
  if (project === 'phone') {
    const size = page.viewportSize()!;
    await save(size.width);
    await page.setViewportSize({ width: 320, height: 640 });
    await fits(page);
    await save(320);
    await page.setViewportSize(size);
  } else await save(page.viewportSize()!.width);
}

/** No sideways scroll, no interface text under 12px, 44px enabled targets on a phone. */
async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const problems = await page.locator('.trick-game').evaluate((node) => {
    const found: string[] = [];
    for (const element of node.querySelectorAll<HTMLElement>('*')) {
      if (!element.offsetParent || element.closest('svg, .sr-only, .playing-card')) continue;
      const own = [...element.childNodes].some(
        (child) => child.nodeType === 3 && child.textContent!.trim(),
      );
      if (own && parseFloat(getComputedStyle(element).fontSize) < 12)
        found.push(`text ${element.className}: ${element.textContent?.trim().slice(0, 20)}`);
    }
    if (innerWidth >= 768) return found;
    for (const control of node.querySelectorAll<HTMLElement>('button:not(:disabled)')) {
      if (!control.offsetParent || control.closest('.rail-navigation')) continue;
      const box = control.getBoundingClientRect();
      if (box.height < 44 || box.width < 44)
        found.push(`target ${control.getAttribute('aria-label') || control.textContent}`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

/** What this viewer's room response and page hold: only their own hand and trump. */
async function expectPrivate(viewer: Page, roomId: string, hidden: Card[], why: string) {
  const view = await roomAs(viewer, roomId);
  const json = JSON.stringify(view);
  expect(json, `${why}: server-only keys`).not.toMatch(/"(deck|hands|concealed|order)":/);
  for (const player of view.game!.players) expect(player.cards ?? []).toEqual([]);
  const html = await viewer.content();
  for (const card of hidden) {
    expect(json, `${why}: ${card.id} in the room JSON`).not.toContain(`"${card.id}"`);
    expect(html, `${why}: ${card.label} in the page`).not.toContain(`aria-label="${card.label}"`);
  }
  // Seats show counts only, never a face.
  await expect(viewer.locator('.trick-seat .playing-card:not(.playing-card--back)')).toHaveCount(0);
  // The face-up "Your trump (hidden)" card is drawn exactly when this view holds it.
  const concealed = view.game!.detail.concealed_trump as Card | null;
  await expect(viewer.locator('.trick-concealed')).toHaveCount(concealed ? 1 : 0);
  return view;
}

/**
 * During play the whole trick (four slots, played cards and their Led/Won marks) sits
 * above the pinned hand and inside the viewport, at the top of the page: at 320×640 and
 * 390×844 on the phone project, at the project's own size on desktop.
 */
async function expectTrickClear(page: Page, why: string) {
  const original = page.viewportSize()!;
  const sizes =
    test.info().project.name === 'phone'
      ? [
          { width: 320, height: 640 },
          { width: 390, height: 844 },
        ]
      : [original];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.evaluate(() => scrollTo(0, 0));
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const pins = [...document.querySelectorAll('[data-room-pin]')];
            const pinTop = Math.min(innerHeight, ...pins.map((p) => p.getBoundingClientRect().top));
            const parts = [...document.querySelectorAll('.trick-slot, .trick-slot__mark')];
            const problems = parts
              .map((part) => ({ part, box: part.getBoundingClientRect() }))
              .filter(
                ({ box }) =>
                  box.top < 0 || box.left < 0 || box.right > innerWidth || box.bottom > pinTop,
              )
              .map(({ part, box }) => `${part.className} ${Math.round(box.bottom)} > ${pinTop}`);
            if (!pins.length) problems.push('nothing pinned');
            if (document.querySelectorAll('.trick-slot').length !== 4) problems.push('slots');
            return problems;
          }),
        { message: `${why} at ${size.width}×${size.height}`, timeout: 8000 },
      )
      .toEqual([]);
  }
  await page.setViewportSize(original);
}

const handGroup = (page: Page) => page.getByRole('group', { name: 'Your hand', exact: true });
async function tapCard(page: Page, card: Card) {
  await handGroup(page).getByRole('button', { name: card.label, exact: true }).click();
}

async function act(actor: Page, roomId: string, action: components['schemas']['Action']) {
  const view = await roomAs(actor, roomId);
  const response = await requestAs(actor, `rooms/${roomId}/actions`, 'POST', {
    match_id: view.match_id,
    expected_version: view.match_version,
    action_id: crypto.randomUUID(),
    action,
  });
  expect(response.status()).toBeLessThan(300);
}

async function waitMoved(page: Page, roomId: string, version: number | null) {
  await expect
    .poll(async () => (await roomAs(page, roomId)).match_version, { timeout: 20000 })
    .not.toBe(version);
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

test('one player bids, sets a trump, plays tricks and finishes a short match against three bots', async ({
  page,
}) => {
  test.setTimeout(900000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'twenty-nine');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Twenty Nine Solo');
  await dialog
    .getByRole('group', { name: 'Play with', exact: true })
    .getByRole('button', { name: 'Bots', exact: true })
    .click();
  await openRoomOptions(dialog);
  await dialog.getByRole('checkbox', { name: 'Short match: first to 3', exact: true }).check();
  await dialog.getByRole('button', { name: 'Play game', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/, { timeout: 45000 });
  const roomId = new URL(page.url()).pathname.split('/').at(-1)!;
  run.id = roomId;
  await expect(page.locator('.trick-game')).toBeVisible();
  const me = (await (await requestAs(page, 'me')).json()).profile.id as string;

  let snapshot = await roomAs(page, roomId);
  expect(snapshot.game!.detail.match_target).toBe(3);
  const seen = {
    bid: false,
    trump: false,
    plays: 0,
    asked: false,
    summary: 0,
    beforeReveal: false,
    afterReveal: false,
  };
  let version = snapshot.match_version;
  let advanced = Date.now();
  let moves = 0;
  while (snapshot.status === 'playing' && moves < 400) {
    // The page shows the saved version before anything is checked or pressed
    // (bots keep moving, so read the room again until the two agree).
    await expect
      .poll(
        async () => {
          snapshot = await roomAs(page, roomId);
          const shown = await page.locator('.trick-game').getAttribute('data-version');
          return snapshot.status !== 'playing' || shown === String(snapshot.match_version);
        },
        { timeout: 30000 },
      )
      .toBe(true);
    if (snapshot.status !== 'playing') break;
    if (snapshot.match_version !== version) {
      version = snapshot.match_version;
      advanced = Date.now();
    }
    expect(Date.now() - advanced, 'The match keeps moving').toBeLessThan(60000);
    const game = snapshot.game!;
    const detail = game.detail;
    if (game.phase === 'playing' && (detail.trick as unknown[]).length) {
      const key = detail.trump_revealed ? 'afterReveal' : 'beforeReveal';
      if (!seen[key]) {
        seen[key] = true;
        await expectPrivate(page, roomId, [], 'Mid-trick');
        await expectTrickClear(page, 'Mid-trick');
        await shot(page, detail.trump_revealed ? 'after-reveal' : 'before-reveal');
      }
    }
    if (!game.actions.length) {
      await page.waitForTimeout(400);
      continue;
    }
    const of = (type: string) => game.actions.filter((option) => option.action.type === type);
    const hand = game.hand as Card[];
    if (of('bid').length || of('skip').length) {
      // Bid 28 when offered: it ends the auction at once, so this seat sets the trump.
      const [bid] = of('bid');
      await shot(page, 'bidding');
      if (bid) {
        const raise = page.getByRole('button', { name: 'Raise the bid', exact: true });
        for (let amount = bid.minimum!; amount < 28; amount++) await raise.click();
        await expect(page.locator('.trick-bid__amount')).toHaveText('28');
        await expect(raise).toBeDisabled();
        await expect(page.locator('.trick-dock')).toContainText('ends the bidding at once');
        await page.getByRole('button', { name: 'Bid 28', exact: true }).click();
        seen.bid = true;
      } else await page.getByRole('button', { name: 'Pass', exact: true }).click();
    } else if (of('choose_trump').length) {
      const [option] = of('choose_trump');
      const card = hand.find((item) => item.id === option.action.card)!;
      await expect(page.getByRole('button', { name: option.label, exact: true })).toHaveCount(0);
      await tapCard(page, card);
      await shot(page, 'trump');
      await page.getByRole('button', { name: option.label, exact: true }).click();
      await waitMoved(page, roomId, version);
      const after = await roomAs(page, roomId);
      expect((after.game!.detail.concealed_trump as Card).id).toBe(card.id);
      await expect(page.locator('.trick-concealed')).toContainText('Your trump (hidden)');
      await expect(page.locator('.trick-trump')).toContainText('Hidden');
      seen.trump = true;
      moves++;
      continue;
    } else if (of('next_round').length) {
      await expect(page.locator('.trick-summary')).toBeVisible();
      await shot(page, 'deal-summary');
      seen.summary++;
      await page.getByRole('button', { name: 'Deal the next hand', exact: true }).click();
    } else if (of('declare_pair').length) {
      await page.getByRole('button', { name: 'Declare the pair', exact: true }).click();
    } else if (of('ask_trump').length && !seen.asked) {
      const [ask] = of('ask_trump');
      await expect(page.locator('.trick-dock')).toContainText(/trump/);
      await page.getByRole('button', { name: ask.label, exact: true }).click();
      await waitMoved(page, roomId, version);
      const after = await roomAs(page, roomId);
      expect(after.game!.detail.trump_revealed).toBe(true);
      expect(after.game!.detail.must_trump).toBe(me);
      await expect(page.locator('.trick-trump')).toContainText(/Spades|Hearts|Diamonds|Clubs/);
      seen.asked = true;
      moves++;
      continue;
    } else {
      // One tap plays a legal card; a dimmed card says why instead.
      const legal = new Set(of('play').map((option) => option.action.card));
      const illegal = hand.find((card) => !legal.has(card.id));
      if (illegal && seen.plays < 3) {
        await tapCard(page, illegal);
        await expect(page.locator('.trick-rule')).toContainText(`${illegal.label}:`);
        expect((await roomAs(page, roomId)).match_version).toBe(version);
      }
      const card = hand.find((item) => legal.has(item.id))!;
      await tapCard(page, card);
      seen.plays++;
    }
    moves++;
    await waitMoved(page, roomId, version);
  }
  snapshot = await roomAs(page, roomId);
  expect(snapshot.status).toBe('finished');
  expect(snapshot.game!.phase).toBe('finished');
  expect(snapshot.game!.winners).toHaveLength(2);
  const points = snapshot.game!.detail.game_points as number[];
  expect(points.some((value) => Math.abs(value) >= 3)).toBe(true);
  expect(seen.bid && seen.trump && seen.plays > 3).toBe(true);
  expect(seen.beforeReveal).toBe(true);
  await page.reload();
  await expect(page.locator('.table-announcement').first()).toContainText(/win/);
  await expect(page.locator('.trick-summary')).toContainText(/win the match/);
  await shot(page, 'final');
  await fits(page);
  console.log(
    `29 solo (${test.info().project.name}): ${moves} moves, ${seen.plays} card taps, asked ${seen.asked}, ${seen.summary} summaries, final ${points.join(':')}`,
  );
});

test('two friends with two bots play a deal and never see each other’s hand or hidden trump', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(600000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'twenty-nine');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Host Asha');
  const more = dialog.getByRole('button', { name: 'More bots', exact: true });
  for (let bot = 0; bot < 2; bot++) await more.click();
  await dialog.getByRole('button', { name: 'Create room', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
  const roomId = new URL(page.url()).pathname.split('/').at(-1)!;
  run.id = roomId;
  const friend = await join(browser, page, baseURL!, run, 'Friend Ben');
  for (const actor of [page, friend])
    expect((await requestAs(actor, `rooms/${roomId}/ready`, 'PUT', { ready: true })).ok()).toBe(
      true,
    );
  expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).ok()).toBe(true);
  await Promise.all([page.reload(), friend.reload()]);
  await expect(page.locator('.trick-game')).toBeVisible();
  await expect(friend.locator('.trick-game')).toBeVisible();
  const ids = new Map<string, Page>();
  for (const actor of [page, friend])
    ids.set((await (await requestAs(actor, 'me')).json()).profile.id, actor);
  const [hostId, friendId] = [...ids.keys()];
  const teams = (await roomAs(page, roomId)).game!.detail.teams as string[][];
  const partners = teams.some((team) => team.includes(hostId) && team.includes(friendId));
  // Each seat shows the relation in words: partners or opponents.
  await expect(
    page.locator(`.trick-seat[data-player="${friendId}"] .trick-seat__team .trick-long`),
  ).toHaveText(partners ? 'Your team' : 'Opponents');

  const other = (actor: Page) => (actor === page ? friend : page);
  const handOf = async (actor: Page) => (await roomAs(actor, roomId)).game!.hand as Card[];
  async function checkBoth(why: string) {
    // The turned-up trump is public once revealed, even back in the bidder's hand.
    const shown = ((await roomAs(page, roomId)).game!.detail.trump_card as Card | null)?.id;
    const secret = async (actor: Page) => (await handOf(actor)).filter((card) => card.id !== shown);
    for (const viewer of [page, friend])
      await expectPrivate(viewer, roomId, await secret(other(viewer)), why);
    const screen = JSON.stringify(await (await requestAs(page, `rooms/${roomId}/screen`)).json());
    for (const viewer of [page, friend])
      for (const card of await secret(viewer)) expect(screen).not.toContain(`"${card.id}"`);
  }
  await checkBoth('Opening');

  let snapshot = await roomAs(page, roomId);
  let version = snapshot.match_version;
  let advanced = Date.now();
  let hidden: Card | null = null;
  let checks = 0;
  while (snapshot.game!.phase !== 'scored' && snapshot.status === 'playing') {
    snapshot = await roomAs(page, roomId);
    if (snapshot.match_version !== version) {
      version = snapshot.match_version;
      advanced = Date.now();
    }
    expect(Date.now() - advanced, 'The deal keeps moving').toBeLessThan(60000);
    const game = snapshot.game!;
    if (game.phase === 'scored' || game.phase === 'finished') break;
    const actor = ids.get(game.current_player ?? '');
    if (!actor) {
      await page.waitForTimeout(400);
      continue;
    }
    const own = (await roomAs(actor, roomId)).game!;
    const of = (type: string) => own.actions.filter((option) => option.action.type === type);
    if (of('bid').length && actor === page) {
      // The host bids 28 (it ends the auction), so the host sets the trump.
      await act(page, roomId, { ...of('bid')[0].action, amount: 28 });
    } else if (of('skip').length) {
      await act(actor, roomId, of('skip')[0].action);
    } else if (of('choose_trump').length) {
      const [option] = of('choose_trump');
      hidden = (own.hand as Card[]).find((card) => card.id === option.action.card)!;
      await tapCard(actor, hidden);
      await actor.getByRole('button', { name: option.label, exact: true }).click();
      await waitMoved(page, roomId, version);
      // Only the bidder's view and page hold the face-down card.
      expect((await roomAs(actor, roomId)).game!.detail.concealed_trump).toMatchObject({
        id: hidden.id,
      });
      expect((await roomAs(other(actor), roomId)).game!.detail.concealed_trump).toBeNull();
      await expectPrivate(other(actor), roomId, [hidden], 'Concealed trump');
      await expect(other(actor).locator('.trick-seat__trump')).toHaveCount(1);
      await expect(
        other(actor).getByRole('img', { name: 'The trump card, face down', exact: true }),
      ).toBeVisible();
      await checkBoth('After the trump');
      continue;
    } else {
      const [first] = of('declare_pair').length
        ? of('declare_pair')
        : of('ask_trump').length
          ? of('ask_trump')
          : of('play');
      await act(actor, roomId, first.action);
      if (++checks % 6 === 0) {
        await checkBoth(`Trick play ${checks}`);
        for (const viewer of [page, friend]) await expectTrickClear(viewer, `Trick play ${checks}`);
      }
    }
    await waitMoved(page, roomId, version);
  }
  snapshot = await roomAs(page, roomId);
  expect(['scored', 'finished']).toContain(snapshot.game!.phase);
  expect(hidden).not.toBeNull();
  for (const viewer of [page, friend]) {
    await expect(viewer.locator('.trick-summary')).toBeVisible();
    await expect(viewer.locator('.trick-summary')).toContainText(
      /made the bid|missed the bid|does not count/,
    );
  }
  await checkBoth('Deal summary');
});
