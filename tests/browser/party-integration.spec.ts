import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import { requestAs, roomAs, type RoomView } from './helpers';

// Run against the unseeded local app. Each context owns one development
// identity. Never capture room responses, invitation links or conversations.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
  permissions: [],
});

type Floor = components['schemas']['PartyView'];
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const game = (page: Page) => page.getByRole('link', { name: 'Go to game', exact: true });
const circle = (page: Page) => button(page, 'Conversation circle');

async function identify(page: Page, name: string) {
  expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
  const profile = await requestAs(page, 'profile', 'PUT', { name, avatar: 1 });
  expect(profile.status()).toBe(200);
  const body: components['schemas']['OwnProfileView'] = await profile.json();
  return body.id;
}

// The floor may reuse table counts for four seconds. Verify privacy on the
// first pulse and every subsequent one, then check seats on the first full directory.
async function nextDirectory(
  page: Page,
  roomId: string,
  checkPulse: (floor: Floor) => void,
): Promise<Floor> {
  const deadline = Date.now() + 12_000;
  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('The party did not refresh its table directory.');
    const response = await page.waitForResponse(
      (r) => r.url().endsWith('/rooms/' + roomId + '/party/pulse') && r.status() === 200,
      { timeout: remaining },
    );
    const floor: Floor = await response.json();
    checkPulse(floor);
    const sent = response.request().postDataJSON() as components['schemas']['PartyPulse'];
    expect(Boolean(floor.tables_omitted)).toBe(sent.tables_revision === floor.revision);
    if (!floor.tables_omitted) return floor;
    expect(floor.tables).toEqual([]);
  }
}

async function returnToParty(page: Page, party: string) {
  await page.getByRole('link', { name: 'Go to party', exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === party);
  await expect(button(page, 'Game tables')).toBeEnabled();
}

async function send(from: Page, to: Page, text: string) {
  await from.getByRole('textbox', { name: 'Message your circle' }).fill(text);
  await button(from, 'Send').click();
  await expect(to.getByRole('log', { name: 'Circle notes' })).toContainText(text);
}

test('three friends move their party, keeping side seats and clearing the old conversation', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  if (!baseURL || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(baseURL).hostname)) {
    throw new Error('Use the local Games preview with linked development sessions.');
  }
  const names = ['Mira', 'Ravi', 'Nila'];
  const contexts = await Promise.all(
    names.map(() =>
      browser.newContext({
        ...test.info().project.use,
        baseURL,
        permissions: [],
        reducedMotion: 'reduce',
      }),
    ),
  );
  try {
    // Leave time for the owned contexts to clean up even if an action cannot complete.
    for (const context of contexts) context.setDefaultTimeout(20_000);
    const pages = await Promise.all(contexts.map((context) => context.newPage()));
    const [host, ravi, nila] = pages;
    const ids = await Promise.all(pages.map((page, i) => identify(page, names[i])));
    expect(new Set(ids).size).toBe(3);
    const created = await requestAs(host, 'rooms', 'POST', {
      game_id: 'uno',
      capacity: 4,
      name: names[0],
      room_name: 'Garden party',
    });
    expect(created.status()).toBe(201);
    const { id, code }: RoomView = await created.json();
    const party = '/party/' + id;
    const endpoint = 'rooms/' + id;
    try {
      await host.goto('/games/uno/rooms/' + id);
      await button(host, 'Host a house party').click();
      const setup = host.getByRole('dialog', { name: 'Host a house party' });
      await setup.getByRole('radio', { name: 'Moonlit garden', exact: true }).check();
      await button(host, 'Start party').click();
      await expect(host).toHaveURL((url) => url.pathname === party);
      for (const i of [1, 2]) {
        const joined = await requestAs(pages[i], 'rooms/join', 'POST', {
          invite: code,
          name: names[i],
        });
        expect(joined.status()).toBe(200);
      }
      await Promise.all(pages.map((page) => page.goto(party + '?view=list')));
      await expect(host.getByText('3 here', { exact: true })).toBeVisible();

      // The host stays at the main game. The two guests share a second rug.
      await button(ravi, 'Game tables').click();
      await ravi.getByRole('button', { name: /^Table 2, Open a game/ }).click();
      const choice = ravi.getByRole('combobox', { name: 'Game', exact: true });
      await expect(choice).toBeEnabled();
      await choice.selectOption('four-in-a-row');
      await expect(choice).toHaveValue('four-in-a-row');
      await button(ravi, 'Open table').click();
      await expect(ravi).toHaveURL(/\/games\/four-in-a-row\/rooms\/[\da-f-]{36}$/);
      const sidePath = new URL(ravi.url()).pathname;
      const sideId = sidePath.split('/').at(-1)!;
      expect((await roomAs(ravi, sideId)).parent_party_id).toBe(id);
      await returnToParty(ravi, party);
      await button(nila, 'Game tables').click();
      await nila.getByRole('button', { name: /^Table 2, Four in a Row/ }).click();
      await button(nila, 'Join table').click();
      await expect(nila).toHaveURL((url) => url.pathname === sidePath);
      await returnToParty(nila, party);

      await button(ravi, 'Dance').click();
      await button(ravi, 'Bounce').click();
      await ravi.keyboard.press('Escape');
      await button(nila, 'Dance').click();
      await button(nila, 'Dance with Ravi').click();
      for (const name of ['Ravi', 'Nila']) {
        await expect(host.getByRole('listitem').filter({ hasText: name })).toContainText(
          'Bouncing',
        );
      }
      await expect(button(nila, 'Party sounds')).toHaveAttribute('aria-pressed', 'false');

      await circle(ravi).click();
      await button(ravi, 'Invite Nila').click();
      await expect(circle(nila)).toContainText('Circle invite');
      await circle(nila).click();
      await button(nila, 'Accept invitation').click();
      await send(ravi, nila, 'Meet back at the rug?');
      await send(nila, ravi, 'After the next dance.');
      // Inspect the actual third browser's next response, without sending a
      // synthetic position or assuming a hidden panel means a private reply.
      const outside = await nextDirectory(host, id, (pulse) => {
        expect(pulse.people).toHaveLength(3);
        expect(pulse.circle?.notes).toEqual([]);
        expect(pulse.circle?.member_ids).toEqual([]);
        expect(pulse.circle?.offer).toBeNull();
      });
      expect(outside.tables?.find((table) => table.id === sideId)).toMatchObject({
        joined: false,
        my_seat: false,
        seated: 2,
      });

      // A destination change must reach both guests while the panel is open.
      await button(host, 'Party controls').click();
      const destination = host.getByRole('combobox', { name: 'Bring the group to' });
      await expect(destination.locator('option[value="stars"]')).toBeEnabled();
      await destination.selectOption('stars');
      await button(host, 'Move party').click();
      await Promise.all(
        pages.map(async (page) => {
          await expect(
            page.getByRole('heading', { name: 'Starlight observatory', exact: true }),
          ).toBeVisible();
          await expect(circle(page)).toBeEnabled();
          await expect(page.getByRole('dialog', { name: 'Conversation circle' })).toHaveCount(0);
          const floor = await nextDirectory(page, id, (pulse) => {
            expect(pulse.zone).toBe('stars');
            expect(pulse.circle?.id).toBeNull();
            expect(pulse.circle?.notes).toEqual([]);
          });
          const current = floor.tables?.filter((table) => table.joined);
          expect(current).toHaveLength(1);
          expect(current?.[0].my_seat).toBe(true);
          expect(current?.[0].id).toBe(page === host ? id : sideId);
          await expect(game(page)).toHaveAttribute(
            'href',
            page === host ? '/games/uno/rooms/' + id : sidePath,
          );
        }),
      );
      await game(nila).click();
      await expect(nila).toHaveURL((url) => url.pathname === sidePath);
      await returnToParty(nila, party);
      await expect(game(nila)).toHaveAttribute('href', sidePath);
    } finally {
      // Ending the newly-created party also retires any side lobbies.
      await requestAs(host, endpoint + '/party', 'PUT', { zone: null, locked: false });
      for (const page of [nila, ravi, host]) await requestAs(page, endpoint + '/leave', 'POST');
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test('shared preview keeps distinct players and a common puzzle on one device', async ({
  page,
}) => {
  const body = execFileSync(
    process.execPath,
    ['docs/evidence/destinations/shared-preview/render.cjs', '--stdout'],
    { maxBuffer: 4000000 },
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({
          body,
          contentType: 'text/html',
          headers: { 'Permissions-Policy': 'camera=(), microphone=()' },
        })
      : route.abort(),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/house-party.html');
  const player = (name: string) => page.frameLocator('iframe[title="' + name + '’s party"]');
  const mira = player('Mira'),
    ravi = player('Ravi');
  const seatButton = (who: ReturnType<typeof player>, name: string) =>
    who.getByRole('button', { name, exact: true });
  await seatButton(mira, 'Conversation circle').click();
  await seatButton(mira, 'Invite Ravi').click();
  await expect(seatButton(ravi, 'Conversation circle')).toContainText('Circle invite');
  await seatButton(ravi, 'Conversation circle').click();
  await seatButton(ravi, 'Accept invitation').click();
  await ravi.getByRole('textbox', { name: 'Message your circle' }).fill('Share a puzzle?');
  await seatButton(ravi, 'Send').click();
  await expect(mira.getByRole('log', { name: 'Circle notes' })).toContainText('Share a puzzle?');
  await seatButton(mira, 'Leave circle').click();
  await expect(ravi.getByRole('log', { name: 'Circle notes' })).toHaveCount(0);
  if (await ravi.getByRole('dialog').isVisible()) {
    await ravi.getByRole('dialog').press('Escape');
  }
  for (const who of [mira, ravi]) {
    await who.getByRole('link', { name: 'Go to game' }).click();
    await expect(who.getByRole('group', { name: 'Match the lounges' })).toBeVisible();
  }
  await seatButton(mira, 'Tile 1').click();
  await expect(ravi.getByRole('button', { name: /^Tile 1, / })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await button(page, 'Play as Ravi').click();
  await expect(ravi.getByRole('button', { name: /^Tile 1, / })).toBeVisible();
  await seatButton(ravi, 'Go to party').click();
  await expect(seatButton(ravi, 'Game tables')).toBeEnabled();
  await button(page, 'Play as Nila').click();
  await expect(seatButton(player('Nila'), 'Conversation circle')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(errors).toEqual([]);
});
