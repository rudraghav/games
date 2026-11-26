import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openGameSetup, openRoomOptions, requestAs, roomAs, type RoomView } from './helpers';

/**
 * Quiz night at a real table: two friends answer at once and see each other's
 * tick but never the pick; a 20-seat room (one person and 19 bots) holds on a
 * 320px phone in the lobby and at the table; and one person plays a whole quiz
 * against bots. Every room created here is closed again, also when a step fails.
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
  'answered',
  'categories',
  'correct_counts',
  'my_answer',
  'question',
  'reveal',
  'scores',
  'scoring',
].sort();

const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });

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
    }
    // 44px targets are the phone rule; desktop buttons keep their 40px size.
    if (innerWidth >= 768) return found;
    for (const control of node.querySelectorAll<HTMLElement>(
      'button:not(:disabled), select, input:not([type="checkbox"])',
    )) {
      if (!control.offsetParent || control.closest('.horizontal-rail')) continue;
      const box = control.getBoundingClientRect();
      if (box.height < 44) found.push(`target ${control.textContent?.trim()} ${box.height}`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

async function join(
  browser: import('@playwright/test').Browser,
  page: Page,
  baseURL: string,
  run: Owned,
  name: string,
) {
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

test('two friends answer at once, see who answered but not what, then reveal together', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(240000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'quiz-night');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Quizmaster Ada');
  await openRoomOptions(dialog);
  // Length is one choice; categories are a list that always keeps one on.
  await dialog
    .getByRole('group', { name: 'Questions', exact: true })
    .getByRole('button', { name: '15', exact: true })
    .click();
  for (const name of ['India', 'Sports', 'Music', 'Movies & TV', 'Geography', 'Food & drink'])
    await dialog.getByRole('checkbox', { name, exact: true }).uncheck();
  await dialog.getByRole('checkbox', { name: 'General knowledge', exact: true }).uncheck();
  const last = dialog.getByRole('checkbox', { name: 'Science & nature', exact: true });
  await expect(last).toBeChecked();
  await expect(last).toBeDisabled();
  await dialog.getByRole('checkbox', { name: 'General knowledge', exact: true }).check();
  await dialog.getByRole('button', { name: 'Create room', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
  run.id = new URL(page.url()).pathname.split('/').at(-1)!;
  const roomId = run.id;
  await expect(page.locator('.lobby-rules')).toContainText(
    '15 questions · General knowledge, Science & nature',
  );
  const friend = await join(browser, page, baseURL!, run, 'Friend Ben');
  const players = [page, friend];
  for (const actor of players)
    expect((await requestAs(actor, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status()).toBe(
      200,
    );
  expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).status()).toBe(200);
  await Promise.all(players.map((actor) => actor.reload()));
  const ids = await Promise.all(
    players.map(async (actor) => (await (await requestAs(actor, 'me')).json()).profile.id),
  );
  let view = await roomAs(page, roomId);
  expect(view.settings).toMatchObject({
    questions_15: true,
    india: false,
    general_knowledge: true,
  });
  expect((view.game!.detail.question as { total: number }).total).toBe(15);
  expect(view.game!.detail.categories).toEqual(['general_knowledge', 'science_nature']);
  await fits(page, '.quiz-game');
  await shot(page, `quiz-question-${test.info().project.name}`);

  // The host answers through the table.
  const options = (view.game!.detail.question as { options: string[] }).options;
  await page.getByRole('button', { name: `A. ${options[0]}`, exact: true }).click();
  await expect
    .poll(async () => (await roomAs(page, roomId)).game!.detail.answered)
    .toEqual([ids[0]]);

  // Before the reveal: each view holds only its own pick, never the right option.
  for (const [index, actor] of players.entries()) {
    const own = await roomAs(actor, roomId);
    const json = JSON.stringify(own);
    expect(Object.keys(own.game!.detail).sort()).toEqual(detailKeys);
    expect(json).not.toMatch(/"(picks|correct|questions|seed)":/);
    expect(own.game!.detail.my_answer).toBe(index === 0 ? 0 : null);
  }
  await friend.reload();
  const hostSeat = friend.locator(`[data-player="${ids[0]}"]`);
  await expect(hostSeat).toContainText('Answered');
  await expect(friend.locator('.quiz-option[data-state="chosen"]')).toHaveCount(0);
  await expect(friend.getByText('1 of 2 answered')).toBeVisible();
  await expect(friend.getByRole('button', { name: 'Reveal now', exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.locator('.table-announcement')).toContainText('Your choice is locked');
  await expect(page.locator('.quiz-option[data-state="chosen"]')).toContainText('Your answer');
  await shot(page, `quiz-answered-${test.info().project.name}`);

  // The friend's answer is the last one: the reveal comes at once, for both.
  await friend.getByRole('button', { name: `B. ${options[1]}`, exact: true }).click();
  await expect.poll(async () => (await roomAs(page, roomId)).game!.phase).toBe('reveal');
  view = await roomAs(page, roomId);
  const reveal = view.game!.detail.reveal as {
    correct: number;
    picks: Record<string, number | null>;
    points: Record<string, number>;
  };
  expect(reveal.picks).toEqual({ [ids[0]]: 0, [ids[1]]: 1 });
  for (const actor of players) {
    await actor.reload();
    await expect(actor.locator('.quiz-option[data-state="correct"]')).toContainText('Right answer');
    const board = actor.locator('.quiz-board tbody');
    await expect(board.locator('tr')).toHaveCount(2);
    await expect(board).toContainText(reveal.correct === 0 ? 'A, right' : 'A, wrong');
    await expect(board).toContainText(reveal.correct === 1 ? 'B, right' : 'B, wrong');
    await fits(actor, '.quiz-game');
  }
  await shot(page, `quiz-reveal-${test.info().project.name}`);
  // Anyone moves the table on, and it is the one filled button.
  await expect(friend.locator('.quiz-game .button--primary')).toHaveCount(1);
  await friend.getByRole('button', { name: 'Next question', exact: true }).click();
  await expect.poll(async () => (await roomAs(page, roomId)).game!.phase).toBe('question');
  expect(((await roomAs(page, roomId)).game!.detail.question as { number: number }).number).toBe(2);
});

test('a 20-seat room holds on a 320px phone, in the lobby and at the table', async ({ page }) => {
  test.setTimeout(240000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  const dialog = await openGameSetup(page, 'quiz-night');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Host Priya');
  await dialog.getByRole('combobox', { name: 'Seats', exact: true }).selectOption('20');
  const more = dialog.getByRole('button', { name: 'More bots', exact: true });
  for (let bot = 0; bot < 18; bot++) await more.click();
  await expect(
    dialog.getByRole('group', { name: 'Bots', exact: true }).locator('output'),
  ).toHaveText('18');
  await expect(dialog.getByRole('textbox', { name: /^Bot \d+ name$/ })).toHaveCount(18);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await dialog.getByRole('button', { name: 'Create room', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
  run.id = new URL(page.url()).pathname.split('/').at(-1)!;
  const roomId = run.id;

  // The lobby: twenty seats, one still open, every name readable, no sideways scroll.
  const lobby = page.locator('.lobby');
  // (The seat count line is hidden on a phone; the seats themselves say it.)
  await expect(lobby.getByText('19 of 20 seats', { exact: true })).toHaveCount(1);
  await expect(lobby.locator('.lobby-seats > *')).toHaveCount(20);
  const names = (await roomAs(page, roomId)).members.map((member) => member.name);
  expect(new Set(names).size).toBe(19);
  for (const name of names.filter((name) => name !== 'Host Priya'))
    await expect(
      lobby.locator('.lobby-seats').getByText(name.replace(/^Bot /, ''), { exact: false }).first(),
    ).toBeVisible();
  await fits(page, '.lobby');
  await shot(page, 'quiz-lobby-20-320');
  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page, '.lobby');
  await shot(page, 'quiz-lobby-20-390');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await fits(page, '.lobby');
  await shot(page, 'quiz-lobby-20-1440');
  await page.setViewportSize({ width: 320, height: 720 });

  // Fill the last seat with a bot and start: a full twenty-seat table.
  await page.getByRole('button', { name: 'Add bot', exact: true }).click();
  await expect(lobby.getByText('20 of 20 seats', { exact: true })).toHaveCount(1);
  expect((await requestAs(page, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status()).toBe(
    200,
  );
  expect((await requestAs(page, `rooms/${roomId}/start`, 'POST')).status()).toBe(200);
  await page.reload();
  await expect(page.locator('.quiz-game')).toBeVisible();
  const view = await roomAs(page, roomId);
  expect(view.game!.players).toHaveLength(20);
  await expect(page.locator('.player-strip-seat')).toHaveCount(20);
  // Every seat keeps a visible name; the strip scrolls inside itself, not the page.
  for (const seat of await page.locator('.player-strip-seat').all())
    expect((await seat.innerText()).trim().length).toBeGreaterThan(0);
  await fits(page, '.quiz-game');
  await shot(page, 'quiz-table-20-question-320');

  // Answer, and let the nineteen bots answer and reveal.
  const options = (view.game!.detail.question as { options: string[] }).options;
  await page.getByRole('button', { name: `C. ${options[2]}`, exact: true }).click();
  await expect
    .poll(async () => (await roomAs(page, roomId)).game!.phase, { timeout: 60000 })
    .toBe('reveal');
  await page.reload();
  await expect(page.locator('.quiz-board tbody tr')).toHaveCount(20);
  await fits(page, '.quiz-game');
  await shot(page, 'quiz-table-20-reveal-320');
  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page, '.quiz-game');
  await shot(page, 'quiz-table-20-reveal-390');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await fits(page, '.quiz-game');
  await shot(page, 'quiz-table-20-reveal-1440');
});

test('one person plays Quiz night against bots to the final result', async ({ page }) => {
  test.setTimeout(480000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'quiz-night');
  await dialog.getByRole('textbox', { name: 'Your name', exact: true }).fill('Solo Quizzer');
  await dialog
    .getByRole('group', { name: 'Play with', exact: true })
    .getByRole('button', { name: 'Bots', exact: true })
    .click();
  await dialog.getByRole('combobox', { name: 'Seats', exact: true }).selectOption('4');
  await dialog.getByRole('button', { name: 'Play game', exact: true }).click();
  await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/, { timeout: 45000 });
  run.id = new URL(page.url()).pathname.split('/').at(-1)!;
  const roomId = run.id;
  let snapshot = await roomAs(page, roomId);
  expect(snapshot.members.filter((member) => member.is_bot)).toHaveLength(3);
  let answered = 0;
  let sawDouble = false;
  const started = Date.now();
  while (snapshot.status === 'playing') {
    expect(Date.now() - started, 'The quiz keeps moving').toBeLessThan(420000);
    snapshot = await roomAs(page, roomId);
    if (snapshot.status !== 'playing') break;
    const game = snapshot.game!;
    const question = game.detail.question as { options: string[]; double: boolean; number: number };
    const answer = game.actions.find((option) => option.action.type === 'answer');
    const next = game.actions.find((option) => option.action.type === 'next');
    if (answer) {
      if (question.double && !sawDouble) {
        await page.reload();
        await expect(page.getByText('Final question · double points')).toBeVisible();
        await shot(page, `quiz-final-question-${test.info().project.name}`);
        sawDouble = true;
      }
      const letter = 'ABCD'[Number(answer.action.choice)];
      const button = page.getByRole('button', { name: `${letter}. ${answer.label}`, exact: true });
      try {
        await expect(button).toBeEnabled({ timeout: 4000 });
      } catch {
        await page.reload();
        continue;
      }
      await button.click();
      answered++;
      await expect
        .poll(async () => (await roomAs(page, roomId)).game!.detail.my_answer, { timeout: 20000 })
        .not.toBeNull();
    } else if (next && answered % 3 === 0) {
      // Sometimes the person moves on, sometimes a bot does after its review.
      const button = page.getByRole('button', { name: 'Next question', exact: true });
      try {
        await expect(button).toBeEnabled({ timeout: 4000 });
        await button.click();
      } catch {
        await page.reload();
      }
      await page.waitForTimeout(500);
    } else {
      await page.waitForTimeout(500);
    }
  }
  expect(answered).toBe(10);
  expect(sawDouble).toBe(true);
  const final = await roomAs(page, roomId);
  expect(final.status).toBe('finished');
  expect(final.game!.phase).toBe('finished');
  expect(final.game!.winners.length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('.quiz-game[data-phase="finished"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Final scores', exact: true })).toBeVisible();
  // Final scores are the server's own totals, highest first.
  const totals = (await page.locator('.quiz-board tbody .quiz-board__total').allInnerTexts()).map(
    Number,
  );
  expect(totals).toEqual(final.game!.players.map((player) => player.score).sort((a, b) => b - a));
  await expect(page.locator('.quiz-board tbody').getByText('Winner')).toHaveCount(
    final.game!.winners.length,
  );
  await fits(page, '.quiz-game');
  await shot(page, `quiz-final-${test.info().project.name}`);
  await page.setViewportSize({ width: 320, height: 720 });
  await fits(page, '.quiz-game');
  await shot(page, `quiz-final-320-${test.info().project.name}`);
});
