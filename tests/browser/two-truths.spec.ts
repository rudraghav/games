import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { openGameSetup, requestAs, roomAs, type RoomView } from './helpers';

/**
 * Two truths and a lie at a real table: three friends write at once (the form
 * shows each rule's problem at its field before anything is sent), nobody sees
 * another player's statements before that player's round or the lie before the
 * reveal (in the page or in any room response), the spotlight watches their own
 * round, and an early reveal scores the unvoted seat nothing; and one person
 * plays a whole match against bots. Every room created here is closed again.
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
  'correct_counts',
  'limits',
  'my_lie',
  'my_vote',
  'own',
  'ready',
  'reveal',
  'reveals',
  'round',
  'scores',
  'voted',
].sort();

const shot = (page: Page, name: string) =>
  page.screenshot({
    path: process.env.ICEBREAKER_SHOTS
      ? path.join(process.env.ICEBREAKER_SHOTS, `${name}.png`)
      : test.info().outputPath(`${name}.png`),
    fullPage: true,
  });

/** No sideways page scroll, nothing under 12px, four weights, enabled controls 44px on a phone. */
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
    for (const control of node.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled)',
    )) {
      if (!control.offsetParent || control.closest('.horizontal-rail')) continue;
      const box = control.getBoundingClientRect();
      if (box.height < 44) found.push(`target ${control.textContent?.trim()} ${box.height}`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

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
    await shot(page, `two-truths-${name}-${width}`);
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

/** Types a field the way a person does: fill it, then leave it. */
async function type(page: Page, slot: number, text: string) {
  const field = page.getByRole('textbox', { name: `Statement ${slot + 1}`, exact: true });
  await field.fill(text);
  await field.blur();
  return field;
}

/** Three statements, the lie and Lock in, all through the form. */
async function writeSet(page: Page, roomId: string, lines: string[], lie: number) {
  for (const [slot, text] of lines.entries()) await type(page, slot, text);
  await page.getByRole('radio', { name: `Statement ${lie + 1} is the lie`, exact: true }).check();
  await page.getByRole('button', { name: 'Lock in', exact: true }).click();
  await expect
    .poll(
      async () => ((await roomAs(page, roomId)).game!.detail.own as { locked: boolean }).locked,
      {
        timeout: 30000,
      },
    )
    .toBe(true);
}

/** The same set sent as moves (for the third friend), retrying a stale version. */
async function writeByMoves(page: Page, roomId: string, lines: string[], lie: number) {
  const send = async (pickAction: (view: RoomView) => Record<string, unknown> | undefined) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const view = await roomAs(page, roomId);
      const action = pickAction(view);
      if (!action) throw new Error('The move is not offered.');
      const response = await requestAs(page, `rooms/${roomId}/actions`, 'POST', {
        match_id: view.match_id,
        action_id: randomUUID(),
        expected_version: view.match_version,
        action,
      });
      if (response.status() === 200) return;
      expect(response.status()).toBe(409);
    }
    throw new Error('The move kept going stale.');
  };
  const offered = (view: RoomView, type: string, slot?: number) =>
    view.game!.actions.find(
      (option) =>
        option.action.type === type && (slot === undefined || option.action.slot === slot),
    )?.action;
  for (const [slot, text] of lines.entries())
    await send((view) => {
      const action = offered(view, 'write', slot);
      return action && { ...action, choice: text };
    });
  await send((view) => offered(view, 'mark_lie', lie));
  await send((view) => offered(view, 'lock'));
}

const hostLines = [
  'I have sung on a stage in Pune.',
  'I once met a tiger on a train.',
  'I can fold a paper crane.',
];
const benLines = [
  'I learnt to cycle at thirty.',
  'I have two cats called Rasam and Rice.',
  'I ran a marathon in Goa.',
];
const cyLines = [
  'I grew up near the sea.',
  'I can whistle with two fingers.',
  'I have never tasted coffee.',
];

test('three friends write at once, then each round hides the lie until it is revealed', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(360000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'two-truths');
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
  expect((await roomAs(page, roomId)).game!.phase).toBe('writing');

  // The form: three labelled fields with counters, a lie choice each, one filled button.
  const form = page.locator('.tt-form');
  await expect(form.getByRole('textbox')).toHaveCount(3);
  await expect(form.getByRole('radio')).toHaveCount(3);
  await expect(page.locator('.tt-game .button--primary')).toHaveCount(1);
  await expect(form.locator('.tt-field__count').first()).toHaveText('Characters: 0 / 100');

  // Each rule shows at its field before anything is sent.
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/actions'))
      writes.push(request.postData() ?? '');
  });
  const first = await type(page, 0, 'Hi');
  await expect(form.getByText('Write at least 3 characters.')).toBeVisible();
  await expect(first).toHaveAttribute('aria-invalid', 'true');
  await type(page, 0, 'My blog is example.com');
  await expect(form.getByText('A statement can’t contain a link.')).toBeVisible();
  await type(page, 0, 'x'.repeat(104));
  await expect(form.getByText('Keep it to 100 characters.')).toBeVisible();
  await expect(form.locator('.tt-field__count').first()).toHaveText('Characters: 104 / 100');
  expect(writes).toEqual([]);
  await type(page, 0, hostLines[0]);
  await type(page, 1, hostLines[0].toUpperCase());
  await expect(form.getByText('Each statement needs to be different.')).toHaveCount(2);
  await type(page, 1, hostLines[1]);
  await type(page, 2, hostLines[2]);
  // Lock in without a lie says what is missing.
  await page.getByRole('button', { name: 'Lock in', exact: true }).click();
  await expect(form.getByText('Choose which statement is the lie.')).toBeVisible();
  await page.getByRole('radio', { name: 'Statement 2 is the lie', exact: true }).check();
  await expect
    .poll(async () => (await roomAs(page, roomId)).game!.detail.own, { timeout: 20000 })
    .toEqual({ statements: hostLines, lie: 1, locked: false });
  await expect(form.locator('.tt-field__saved')).toHaveCount(3);
  // Nothing typed is ever a move label in history.
  for (const event of (await roomAs(page, roomId)).activity ?? [])
    for (const line of hostLines) expect(event.label).not.toContain(line);
  await atWidths(page, '.tt-game', 'writing');

  // Before the host locks in, the friends and the big screen know nothing of it.
  for (const actor of [ben, cy]) {
    const view = await roomAs(actor, roomId);
    expect(Object.keys(view.game!.detail).sort()).toEqual(detailKeys);
    const json = JSON.stringify(view);
    for (const line of hostLines) expect(json).not.toContain(line);
    await actor.reload();
    const html = await actor.content();
    for (const line of hostLines) expect(html).not.toContain(line);
  }
  const screenBefore = JSON.stringify(
    await (await requestAs(page, `rooms/${roomId}/screen`)).json(),
  );
  for (const line of hostLines) expect(screenBefore).not.toContain(line);

  await page.getByRole('button', { name: 'Lock in', exact: true }).click();
  await expect
    .poll(async () => ((await roomAs(page, roomId)).game!.detail.own as { locked: boolean }).locked)
    .toBe(true);
  await page.reload();
  await expect(page.locator('.tt-locked')).toContainText('Your lie');
  await expect(page.locator('.table-announcement')).toContainText('Your choice is locked');
  await ben.reload();
  await expect(ben.locator(`[data-player="${ids[0]}"]`)).toContainText('Ready');
  await shot(page, `two-truths-ready-${test.info().project.name}`);

  // Ben writes through his form; Cy's set goes in as moves.
  await writeSet(ben, roomId, benLines, 0);
  await writeByMoves(cy, roomId, cyLines, 2);
  await expect.poll(async () => (await roomAs(page, roomId)).game!.phase).toBe('voting');

  // Round 1 is the host's. The other sets are nowhere yet, and the host's lie is not either.
  const round = (await roomAs(ben, roomId)).game!.detail.round as {
    spotlight: string;
    statements: string[];
    number: number;
  };
  expect(round.spotlight).toBe(ids[0]);
  expect([...round.statements].sort()).toEqual([...hostLines].sort());
  for (const actor of players) {
    const view = await roomAs(actor, roomId);
    const json = JSON.stringify(view.game!.detail);
    for (const line of [...benLines, ...cyLines].filter(
      (text) => !(actor === ben ? benLines : actor === cy ? cyLines : []).includes(text),
    ))
      expect(json).not.toContain(line);
    expect(view.game!.detail.my_lie).toBe(
      actor === page ? round.statements.indexOf(hostLines[1]) : null,
    );
    expect(view.game!.detail.reveal).toBeNull();
    expect(json).not.toMatch(/"(lie_position|shuffles|drafts|votes)":/);
  }
  const tv = await page.context().newPage();
  await tv.setViewportSize({ width: 1280, height: 800 });
  await tv.goto(`/games/two-truths/rooms/${roomId}/screen`);
  await expect(tv.locator('.big-screen')).toHaveAttribute('data-layout', 'two-truths');
  await expect(tv.locator('.screen-statements li')).toHaveCount(3);
  await expect(tv.locator('.screen-statements li[data-lie]')).toHaveCount(0);
  expect(await tv.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(tv, `two-truths-screen-voting-1280-${test.info().project.name}`);
  const screen = JSON.stringify(await (await requestAs(page, `rooms/${roomId}/screen`)).json());
  for (const line of [...benLines, ...cyLines]) expect(screen).not.toContain(line);
  expect(screen).not.toContain('"my_lie":0');

  // The spotlight watches their own round: their lie marked, no vote buttons.
  await page.reload();
  await expect(page.locator('.table-announcement')).toContainText('Your round');
  await expect(page.locator('.tt-statement[data-state="own-lie"]')).toContainText('Your lie');
  await expect(page.locator('button.tt-statement__body')).toHaveCount(0);
  await shot(page, `two-truths-spotlight-${test.info().project.name}`);

  // Ben votes by tapping a statement; Cy then sees one tick and Reveal now.
  await ben.reload();
  await expect(ben.locator('button.tt-statement__body')).toHaveCount(3);
  await atWidths(ben, '.tt-game', 'voting');
  await ben
    .getByRole('button', { name: `I think this is the lie: ${round.statements[0]}`, exact: true })
    .click();
  await expect.poll(async () => (await roomAs(page, roomId)).game!.detail.voted).toEqual([ids[1]]);
  await cy.reload();
  await expect(cy.locator(`[data-player="${ids[1]}"]`)).toContainText('Voted');
  await expect(cy.getByText('1 of 2 voted')).toBeVisible();
  expect((await roomAs(cy, roomId)).game!.detail.my_vote).toBeNull();
  expect(JSON.stringify((await roomAs(cy, roomId)).game!.detail)).not.toContain('"votes"');
  await ben.reload();
  await expect(ben.locator('.tt-statement[data-state="chosen"]')).toContainText('Your guess');

  // The host reveals early: Cy has not voted and scores nothing this round.
  await page.reload();
  await page.getByRole('button', { name: 'Reveal now', exact: true }).click();
  await expect.poll(async () => (await roomAs(page, roomId)).game!.phase).toBe('reveal');
  const reveal = (await roomAs(page, roomId)).game!.detail.reveal as {
    lie: number;
    votes: Record<string, number | null>;
  };
  expect(round.statements[reveal.lie]).toBe(hostLines[1]);
  expect(reveal.votes).toEqual({ [ids[1]]: 0, [ids[2]]: null });
  for (const actor of players) {
    await actor.reload();
    const lie = actor.locator('.tt-statement[data-state="lie"]');
    await expect(lie).toContainText(hostLines[1]);
    await expect(lie).toContainText('The lie');
    await expect(actor.locator('.tt-reveal-line')).toContainText('No vote: ');
    await expect(actor.locator('.tt-board tbody tr')).toHaveCount(3);
  }
  await expect(cy.locator('.tt-reveal-line')).toContainText('No vote: You');
  await tv.reload();
  await expect(tv.locator('.screen-statements li[data-lie="true"]')).toContainText(hostLines[1]);
  await shot(tv, `two-truths-screen-reveal-1280-${test.info().project.name}`);
  await tv.close();
  await atWidths(cy, '.tt-game', 'reveal');

  // Anyone moves on: round 2 is Ben's, and Cy's set is still nowhere.
  await expect(cy.locator('.tt-game .button--primary')).toHaveCount(1);
  await cy.getByRole('button', { name: 'Next player', exact: true }).click();
  await expect
    .poll(
      async () => ((await roomAs(page, roomId)).game!.detail.round as { number: number })?.number,
    )
    .toBe(2);
  const second = JSON.stringify((await roomAs(page, roomId)).game!.detail);
  for (const line of cyLines) expect(second).not.toContain(line);
  await page.reload();
  for (const line of cyLines) expect(await page.content()).not.toContain(line);
});

test('one person plays Two truths and a lie against bots to the final result', async ({ page }) => {
  test.setTimeout(480000);
  const run: Owned = { players: [page], contexts: [] };
  owned.set(page, run);
  await page.goto('/');
  const dialog = await openGameSetup(page, 'two-truths');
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
  await writeSet(page, roomId, hostLines, 2);
  let votes = 0;
  const started = Date.now();
  while (snapshot.status === 'playing') {
    expect(Date.now() - started, 'The match keeps moving').toBeLessThan(420000);
    snapshot = await roomAs(page, roomId);
    if (snapshot.status !== 'playing') break;
    const types = snapshot.game!.actions.map((option) => option.action.type);
    const button = types.includes('vote')
      ? page.locator('button.tt-statement__body').first()
      : types.includes('next')
        ? page.getByRole('button', { name: 'Next player', exact: true })
        : // The spotlight waits for the bots' votes rather than revealing early.
          null;
    if (!button) {
      await page.waitForTimeout(500);
      continue;
    }
    try {
      await expect(button).toBeEnabled({ timeout: 4000 });
      await button.click();
      if (types.includes('vote')) votes++;
    } catch {
      await page.reload();
    }
    await page.waitForTimeout(700);
  }
  expect(votes).toBe(2);
  const final = await roomAs(page, roomId);
  expect(final.status).toBe('finished');
  expect(final.game!.phase).toBe('finished');
  expect((final.game!.detail.reveals as unknown[]).length).toBe(3);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Final scores', exact: true })).toBeVisible();
  const totals = (await page.locator('.tt-board tbody .tt-board__total').allInnerTexts()).map(
    Number,
  );
  expect(totals).toEqual(final.game!.players.map((player) => player.score).sort((a, b) => b - a));
  await expect(page.locator('.tt-board tbody').getByText('Winner')).toHaveCount(
    final.game!.winners.length,
  );
  await fits(page, '.tt-game');
  await shot(page, `two-truths-final-${test.info().project.name}`);
});
