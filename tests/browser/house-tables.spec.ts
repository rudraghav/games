import { expect, test, type Page, type Request } from '@playwright/test';
import { requestAs, type RoomView } from './helpers';

// Run against the unseeded local app. Rules and turns are checked in backend/tests/test_house_tables.py.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

// The rooms seen from above need the map drawn.
test.use({
  launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] },
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const scores = (page: Page) => page.locator('.hg-seat b');

type Spot = { x: number; z: number };
/** The position a request reports, if it is by the darts stall. */
function atDarts(request: Request): Spot | undefined {
  if (request.method() === 'GET' || !request.url().includes('/party')) return;
  const { x, z } = (request.postDataJSON() ?? {}) as Partial<Spot>;
  return x !== undefined && z !== undefined && Math.hypot(x - 11, z + 12) < 2.4
    ? { x, z }
    : undefined;
}

/** Mira's private party in one space, with Ravi in it. Returns its id. */
async function party(mira: Page, ravi: Page, zone: 'frat' | 'fair') {
  for (const [page, name] of [
    [mira, 'Mira'],
    [ravi, 'Ravi'],
  ] as const) {
    expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
    expect((await requestAs(page, 'profile', 'PUT', { name, avatar: 1 })).status()).toBe(200);
  }
  const created = await requestAs(mira, 'rooms', 'POST', {
    game_id: 'uno',
    capacity: 4,
    name: 'Mira',
    room_name: 'House games',
  });
  const { id, code }: RoomView = await created.json();
  await requestAs(mira, `rooms/${id}/party`, 'PUT', { zone, locked: false });
  await requestAs(ravi, 'rooms/join', 'POST', { invite: code, name: 'Ravi', avatar: 1 });
  return id;
}

test('two friends play a game of pool and see the same table', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const contexts = await Promise.all(
    [1, 2].map(() => browser.newContext({ ...test.info().project.use, baseURL })),
  );
  try {
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const [mira, ravi] = await Promise.all(contexts.map((c) => c.newPage()));
    const id = await party(mira, ravi, 'frat');
    await Promise.all([mira, ravi].map((page) => page.goto(`/party/${id}?view=list`)));
    await expect(mira.getByText('2 here')).toBeVisible();

    await button(mira, /House games/)
      .first()
      .click();
    await button(mira, /play pool/i).click();
    await button(mira, 'Play a friend').click();
    await expect(mira.getByText('Waiting for a friend.')).toBeVisible();
    await expect(ravi.getByText('Mira wants a game of pool.')).toBeVisible();
    await button(ravi, 'Play').click();
    await expect(mira.getByText('Ravi is here. You start.')).toBeVisible();
    await expect(button(ravi, 'Shoot')).toBeDisabled();

    // The break, on both screens: the balls stop in the same places.
    await button(mira, 'Shoot').click();
    await expect(ravi.getByText('Your turn')).toBeVisible();
    await expect(mira.getByText('Ravi to play')).toBeVisible();
    const balls = (page: Page) =>
      page
        .locator('.hg-stage svg > g[transform]', { has: page.locator('text') })
        .evaluateAll((all) => all.map((ball) => ball.getAttribute('transform')));
    const [hers, his] = await Promise.all([balls(mira), balls(ravi)]);
    expect(hers).toHaveLength(7);
    expect(his).toEqual(hers);
    await expect(scores(mira)).toHaveText(await scores(ravi).allTextContents());

    // Walking away in the middle asks first, and tells the friend who stayed.
    await ravi.keyboard.press('Escape');
    const leaving = ravi.getByRole('dialog', { name: 'Leave this game' });
    await leaving.getByRole('button', { name: 'Leave game' }).click();
    await expect(ravi.locator('.hg')).toHaveCount(0);
    await expect(mira.getByText('Your friend left. You still have the table.')).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test('at the night fair two friends meet at the darts stall and play there', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(60_000);
  const contexts = await Promise.all(
    [1, 2].map(() => browser.newContext({ ...test.info().project.use, baseURL })),
  );
  try {
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const [mira, ravi] = await Promise.all(contexts.map((c) => c.newPage()));
    const errors: string[] = [];
    for (const page of [mira, ravi]) page.on('pageerror', (error) => errors.push(String(error)));
    const id = await party(mira, ravi, 'fair');
    // Where each phone says its person stands, once they are at the stall.
    let mine: Spot | undefined;
    let his: Spot | undefined;
    mira.on('request', (request) => (mine = atDarts(request) ?? mine));
    ravi.on('request', (request) => (his = atDarts(request) ?? his));
    await Promise.all([mira, ravi].map((page) => page.goto(`/party/${id}?fallback=off`)));
    for (const page of [mira, ravi]) {
      await expect(page.locator('.lounge-canvas')).toBeVisible();
      await button(page, 'Places').first().click();
      const places = page.getByRole('dialog', { name: 'Places' });
      // This room has no pool table, so nothing offers one.
      await expect(places.getByRole('button', { name: /pool/i })).toHaveCount(0);
      await places.getByRole('button', { name: 'Walk to Darts', exact: true }).click();
      await expect(places).toHaveCount(0);
    }
    // They walked to the very same point, and make room for each other.
    await expect
      .poll(() => (mine && his ? Math.hypot(mine.x - his.x, mine.z - his.z) : 0), {
        timeout: 25_000,
      })
      .toBeGreaterThan(0.6);
    // One button for the stall you stand at, wherever this screen size puts it.
    await button(mira, 'Play darts').filter({ visible: true }).click();
    await button(mira, 'Play a friend').click();
    await expect(ravi.getByText('Mira wants a game of darts.')).toBeVisible();
    await button(ravi, 'Play').click();
    await expect(mira.getByText('Ravi is here. You start.')).toBeVisible();
    await expect(button(mira, 'Throw')).toBeEnabled();
    await expect(button(ravi, 'Throw')).toBeDisabled();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
