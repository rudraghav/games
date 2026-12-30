import { expect, test, type Browser, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import { requestAs, roomAs, showActions, type RoomView } from './helpers';

// Local API with LOUNGE_ACCESS=everyone. The lobby and its responses contain
// live invitation credentials, so keep them out of screenshots and traces.
test.use({ trace: 'off', screenshot: 'off', reducedMotion: 'reduce' });

type Wire = components['schemas'];
type RoomKey = Pick<RoomView, 'id' | 'code'>;
const pulse = { zone: 'garden', x: 2, z: 1 } satisfies Wire['PartyPulse'];

async function named(page: Page, name: string) {
  expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
  const response = await requestAs(page, 'profile', 'PUT', { name, avatar: 1 });
  expect(response.status()).toBe(200);
  const profile: Wire['OwnProfileView'] = await response.json();
  return profile.id;
}

async function friends(
  browser: Browser,
  run: (host: Page, guest: Page, visitor: Page, room: RoomKey, guestId: string) => Promise<void>,
) {
  const contexts = await Promise.all(
    ['Mira', 'Ravi', 'Nila'].map(() =>
      browser.newContext({ ...test.info().project.use, reducedMotion: 'reduce' }),
    ),
  );
  try {
    const [host, guest, visitor] = await Promise.all(contexts.map((context) => context.newPage()));
    const [, guestId] = await Promise.all([
      named(host, 'Mira'),
      named(guest, 'Ravi'),
      named(visitor, 'Nila'),
    ]);
    const created = await requestAs(host, 'rooms', 'POST', {
      name: 'Mira',
      game_id: 'uno',
      capacity: 4,
      room_name: 'Friday night',
    });
    expect(created.status()).toBe(201);
    const { id, code }: RoomView = await created.json();
    try {
      await run(host, guest, visitor, { id, code }, guestId);
    } finally {
      // Close only this fresh room, even if a test failed part-way through.
      await Promise.all(
        [guest, visitor].map((page) => requestAs(page, 'rooms/' + id + '/leave', 'POST')),
      );
      await requestAs(host, 'rooms/' + id + '/leave', 'POST');
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
}

async function join(page: Page, room: RoomKey, name: string) {
  return (await requestAs(page, 'rooms/join', 'POST', { name, invite: room.code })).status();
}

async function doorway(host: Page, room: RoomKey, locked: boolean) {
  const action = host.getByRole('button', {
    name: locked ? 'Lock door' : 'Unlock door',
    exact: true,
  });
  if (!(await action.isVisible()))
    await host.getByRole('button', { name: 'Party controls', exact: true }).click();
  await action.click();
  await expect.poll(async () => Boolean((await roomAs(host, room.id)).party_locked)).toBe(locked);
  await host.keyboard.press('Escape');
}

async function privateOnly(host: Page, visitor: Page, room: RoomKey) {
  expect(
    (await requestAs(host, 'rooms/' + room.id + '/listing', 'POST', { listed: true })).status(),
  ).toBe(409);
  // Uno belongs to the salon. A private garden should appear in neither directory.
  for (const zone of ['salon', 'garden']) {
    const response = await requestAs(visitor, 'lounge/zones/' + zone + '/tables');
    expect(response.status()).toBe(200);
    const body: Wire['TableList'] = await response.json();
    expect(body.tables.some((table) => table.code === room.code)).toBe(false);
  }
}

test('friends can gather, visit the game and return through a locked door', async ({ browser }) => {
  await friends(browser, async (host, guest, visitor, room) => {
    const lobby = '/games/uno/rooms/' + room.id;
    const party = '/party/' + room.id;
    const endpoint = 'rooms/' + room.id + '/party/pulse';
    await host.goto(lobby);
    await host.getByRole('button', { name: 'Host a house party', exact: true }).click();
    const setup = host.getByRole('dialog', { name: 'Host a house party' });
    await setup.getByRole('radio', { name: 'Moonlit garden', exact: true }).check();
    await setup.getByRole('button', { name: 'Start party', exact: true }).click();
    await expect(host).toHaveURL((url) => url.pathname === party);
    expect((await roomAs(host, room.id)).party_zone).toBe('garden');
    expect(await join(guest, room, 'Ravi')).toBe(200);

    await Promise.all([host, guest].map((page) => page.goto(party + '?view=list')));
    await showActions(host);
    await showActions(guest);
    const gather = host.getByRole('button', { name: 'Gather everyone', exact: true });
    const walk = guest.getByRole('button', { name: 'Walk to host', exact: true });
    await expect(gather).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Find host', exact: true })).toBeEnabled();
    await expect(host.getByRole('listitem').filter({ hasText: 'Ravi' })).toBeVisible();
    await expect(walk).toHaveCount(0);
    await expect(guest.getByRole('button', { name: 'Gather everyone' })).toHaveCount(0);
    const sent = host.waitForResponse(
      (response) =>
        response.url().endsWith('/' + endpoint) &&
        response.request().postDataJSON()?.cue === 'gather',
    );
    await gather.click();
    expect((await sent).status()).toBe(200);
    const status = guest.locator('.house-announcement');
    await expect(status).toContainText('Mira calls everyone over');
    await walk.click();
    await expect(status).toContainText('Beside Mira');
    await expect(walk).toHaveCount(0);
    // Everyone comes in by the door, so the pond is a walk away.
    await host.getByRole('button', { name: 'Go to the pond', exact: true }).click();
    const feed = host.getByRole('button', { name: 'Feed the koi', exact: true });
    const fed = host.waitForResponse(
      (response) =>
        response.url().endsWith('/' + endpoint) &&
        response.request().postDataJSON()?.cue === 'landmark',
    );
    await feed.click();
    expect((await fed).status()).toBe(200);
    await expect(status).toContainText('Mira feeds the koi');

    for (const width of [320, 390]) {
      await guest.setViewportSize({ width, height: 780 });
      await expect(guest.getByRole('link', { name: 'Go to game', exact: true })).toBeVisible();
      await expect
        .poll(() => guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
    }
    await doorway(host, room, true);
    expect(await join(visitor, room, 'Nila')).toBe(409);
    expect((await requestAs(visitor, endpoint, 'POST', pulse)).status()).toBe(404);
    await privateOnly(host, visitor, room);

    await guest.getByRole('link', { name: 'Go to game', exact: true }).click();
    await expect(guest).toHaveURL((url) => url.pathname === lobby);
    await guest.getByRole('link', { name: 'Go to party', exact: true }).click();
    await expect(guest).toHaveURL((url) => url.pathname === party);
    await expect(guest.getByRole('link', { name: 'Go to game', exact: true })).toBeVisible();
    expect((await requestAs(guest, endpoint, 'POST', pulse)).status()).toBe(200);
    await doorway(host, room, false);
    expect(await join(visitor, room, 'Nila')).toBe(200);
  });
});

test('the same guests can return mid-match after an invite is replaced, until removed', async ({
  browser,
}) => {
  await friends(browser, async (host, guest, visitor, room, guestId) => {
    const path = 'rooms/' + room.id;
    const endpoint = path + '/party/pulse';
    const settings = { zone: 'garden', locked: false } satisfies Wire['PartySettings'];
    expect((await requestAs(host, path + '/party', 'PUT', settings)).status()).toBe(200);
    expect(await join(guest, room, 'Ravi')).toBe(200);
    expect(
      (await requestAs(guest, path + '/party', 'PUT', { ...settings, locked: true })).status(),
    ).toBe(403);
    expect((await requestAs(host, endpoint, 'POST', pulse)).status()).toBe(200);
    const revision = (await roomAs(host, room.id)).revision;
    const response = await requestAs(guest, endpoint, 'POST', pulse);
    expect(response.status()).toBe(200);
    const scene: Wire['PartyView'] = await response.json();
    expect(scene.people.map((person) => person.name).sort()).toEqual(['Mira', 'Ravi']);
    expect(scene.revision).toBe(revision);
    expect((await requestAs(host, path + '/invite', 'POST')).status()).toBe(200);
    expect(await join(visitor, room, 'Nila')).toBe(404);
    expect((await requestAs(guest, endpoint, 'POST', pulse)).status()).toBe(200);
    for (const member of [host, guest]) {
      expect((await requestAs(member, path + '/ready', 'PUT', { ready: true })).status()).toBe(200);
    }
    expect((await requestAs(host, path + '/start', 'POST')).status()).toBe(200);
    const started = await roomAs(host, room.id);
    expect(started.status).toBe('playing');
    await guest.goto('/games/uno/rooms/' + room.id);
    const tools = guest.getByRole('toolbar', { name: 'Room tools' });
    const toggle = guest.getByRole('button', { name: 'Room tools', exact: true });
    await expect(tools.or(toggle).first()).toBeVisible({ timeout: 20000 });
    if (!(await tools.isVisible())) await toggle.click();
    await tools.getByRole('link', { name: 'Go to party', exact: true }).click();
    await expect(guest).toHaveURL((url) => url.pathname === '/party/' + room.id);
    await expect(guest.getByRole('link', { name: 'Go to game', exact: true })).toBeVisible();
    const current = await requestAs(guest, endpoint, 'POST', pulse);
    expect(current.status()).toBe(200);
    const inParty: Wire['PartyView'] = await current.json();
    expect(Object.keys(inParty).sort()).toEqual([
      'beat_ms',
      'circle',
      'circles',
      'deck',
      'elsewhere',
      'house',
      'house_table',
      'owner_id',
      'people',
      'question',
      'revision',
      'runs',
      'runs_available',
      'spaces',
      'tables',
      'voice_available',
      'voice_peers',
      'zone',
    ]);
    expect(inParty.voice_peers).toBeNull();
    const allowed = new Set([
      'id',
      'name',
      'avatar',
      'frame',
      'photo',
      'x',
      'z',
      'held',
      'cue',
      'cue_id',
      'cue_for_you',
      'dance',
    ]);
    expect(
      inParty.people.every((person) => Object.keys(person).every((field) => allowed.has(field))),
    ).toBe(true);
    const stillPlaying = await roomAs(host, room.id);
    expect(stillPlaying.status).toBe('playing');
    expect(stillPlaying.match_id === started.match_id).toBe(true);

    expect((await requestAs(host, path + '/members/' + guestId, 'DELETE')).status()).toBe(200);
    expect((await requestAs(guest, endpoint, 'POST', pulse)).status()).toBe(404);
    const remaining: Wire['PartyView'] = await (
      await requestAs(host, endpoint, 'POST', pulse)
    ).json();
    expect(remaining.people.map((person) => person.name)).toEqual(['Mira']);
    await privateOnly(host, visitor, room);
  });
});

test('a private party shares a step, never another guest’s sound choice', async ({ browser }) => {
  await friends(browser, async (host, guest, visitor, room) => {
    const path = 'rooms/' + room.id + '/party';
    expect((await requestAs(host, path, 'PUT', { zone: 'garden', locked: false })).status()).toBe(
      200,
    );
    expect(await join(guest, room, 'Ravi')).toBe(200);
    await Promise.all([host, guest].map((page) => page.goto('/party/' + room.id + '?view=list')));
    const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
    await expect(button(guest, 'Dance')).toBeEnabled();
    await button(host, 'Dance').click();
    await button(host, 'Bounce').click();
    await host.keyboard.press('Escape');
    const mira = guest.getByRole('listitem').filter({ hasText: 'Mira' });
    await expect(mira).toContainText('Bouncing', { timeout: 10000 });
    await expect(button(guest, 'Dance')).toHaveAttribute('aria-pressed', 'false');
    await button(guest, 'Dance').click();
    await button(guest, 'Dance with Mira').click();
    await expect(button(guest, 'Party sounds')).toHaveAttribute('aria-pressed', 'false');
    const ravi = host.getByRole('listitem').filter({ hasText: 'Ravi' });
    await expect(ravi).toContainText('Bouncing', { timeout: 10000 });
    expect(
      (await requestAs(visitor, path + '/pulse', 'POST', { ...pulse, dance: 'spin' })).status(),
    ).toBe(404);
    await button(host, 'Dance').click();
    await button(host, 'Stop dancing').click();
    await host.keyboard.press('Escape');
    await expect(mira).not.toContainText('Bouncing', { timeout: 10000 });
    await expect(ravi).toContainText('Bouncing');
  });
});

test('only the accepted guest sees the conversation, even with others nearby', async ({
  browser,
}) => {
  await friends(browser, async (host, guest, visitor, room) => {
    const path = 'rooms/' + room.id + '/party';
    expect((await requestAs(host, path, 'PUT', { zone: 'garden', locked: false })).status()).toBe(
      200,
    );
    expect(await join(guest, room, 'Ravi')).toBe(200);
    expect(await join(visitor, room, 'Nila')).toBe(200);
    await Promise.all([host, guest].map((page) => page.goto('/party/' + room.id + '?view=list')));
    const open = (page: Page) => page.getByRole('button', { name: 'Conversation circle' });
    await open(host).click();
    await host.getByRole('button', { name: 'Invite Ravi' }).click();
    await expect(open(guest)).toContainText('Circle invite');
    await open(guest).click();
    await guest.getByRole('button', { name: 'Accept invitation' }).click();
    await host.getByRole('textbox', { name: 'Message your circle' }).fill('Meet at the lilies');
    await host.getByRole('button', { name: 'Send', exact: true }).click();
    const notes = guest.getByRole('log', { name: 'Circle notes' });
    await expect(notes).toContainText('Meet at the lilies');
    const other = await requestAs(visitor, path + '/pulse', 'POST', pulse);
    expect(other.status()).toBe(200);
    expect((await other.json()).circle.notes).toEqual([]);
    await host.getByRole('button', { name: 'Leave circle' }).click();
    await expect(notes).toHaveCount(0);
  });
});

test('friends meet at the door, walk their answers and take a picture home', async ({
  browser,
}) => {
  await friends(browser, async (host, guest, _visitor, room) => {
    const path = 'rooms/' + room.id + '/party';
    expect((await requestAs(host, path, 'PUT', { zone: 'garden', locked: false })).status()).toBe(
      200,
    );
    const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
    await host.goto('/party/' + room.id + '?view=list');
    await showActions(host);
    await expect(button(host, 'Walk your answer')).toBeEnabled();
    expect(await join(guest, room, 'Ravi')).toBe(200);
    await guest.goto('/party/' + room.id + '?view=list');
    await showActions(guest);
    await button(host, 'Welcome them').click();
    await button(guest, 'Wave back').click();
    await expect(host.locator('.house-announcement')).toContainText('Ravi waves back');
    // The host asks. A guest may not, until the host says so.
    await expect(button(guest, 'Walk your answer')).toHaveCount(0);
    await button(host, 'Walk your answer').click();
    const card = (page: Page) => page.getByRole('region', { name: 'Walk your answer' });
    await expect(card(guest)).toContainText('Question 1 of 6');
    const question = await card(guest).locator('h2').textContent();
    await expect(card(host).locator('h2')).toHaveText(question!);
    for (const page of [host, guest]) await page.keyboard.press('2');
    for (const page of [host, guest])
      await expect(card(page).locator('.party-question-sides strong')).toHaveText(['0', '2'], {
        timeout: 20000,
      });
    await button(host, 'Stop the questions').click();
    await expect(card(guest)).toHaveCount(0);

    await button(host, 'Party controls').click();
    await button(host, 'End party').click();
    await host.getByRole('button', { name: 'End party', exact: true }).last().click();
    for (const page of [host, guest]) {
      const save = page.getByRole('link', { name: 'Save picture' });
      await expect(save).toBeVisible({ timeout: 20000 });
      await expect(save).toHaveAttribute('download', /^garden-party-\d{4}-\d\d-\d\d\.png$/);
      await expect(page.getByRole('img', { name: /^Moonlit garden/ })).toBeVisible();
    }
  });
});
