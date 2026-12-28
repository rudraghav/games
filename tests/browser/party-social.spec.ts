import { expect, test, type Page } from '@playwright/test';
import { requestAs, roomAs, type RoomView } from './helpers';

// All invitations live only in the isolated test contexts.
test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  permissions: [],
  reducedMotion: 'reduce',
});
test.skip(!process.env.GAMES_SOCIAL_QA, 'Run on the isolated Games development stack.');

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
// The wrapping label also contains the <option> text. Match the select's accessible name.
const combo = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
test.beforeEach(({ baseURL }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw Error('Local preview required.');
});

test('first-time visitors discover all seven spaces without an account', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    if (path === '/api/dev-session' || path.startsWith('/api/backend/')) asked.push(path);
  });
  await page.goto('/');
  await button(page, 'Explore lounges').click();
  const choices = page.getByRole('navigation', { name: 'Public lounges' });
  await expect(choices.getByRole('link')).toHaveCount(7);
  await expect(choices.getByRole('link', { name: /Dune Palace/ })).toHaveAttribute(
    'href',
    '/lounge?zone=dunes',
  );
  await expect(choices.getByRole('link', { name: /Frat House/ })).toHaveAttribute(
    'href',
    '/lounge?zone=frat',
  );
  await expect(choices.getByRole('link', { name: /Moonlit garden/ })).toHaveAttribute(
    'href',
    '/lounge?zone=garden',
  );
  expect(asked).toEqual([]);
  await button(page, 'Close dialog').click();
  await button(page, 'Host a party').click();
  await expect(page.getByRole('link', { name: 'Sign in to host a party' })).toBeVisible();
});

test('an empty party lets a host approve one guest, fill the limit, play and return', async ({
  page: host,
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const guest = await browser.newPage({ ...test.info().project.use, baseURL, permissions: [] });
  const third = await browser.newPage({ baseURL, permissions: [] });
  try {
    expect((await host.request.post('/api/dev-session?linked=1')).ok()).toBe(true);
    await host.goto('/');
    await button(host, 'Host a party').click();
    await host.getByRole('radio', { name: 'Dune Palace' }).check();
    await field(host, 'Party name').fill('Palace night');
    await field(host, 'Your name').fill('Mira');
    await combo(host, 'Who can join').selectOption('approval');
    await combo(host, 'People limit').selectOption('2');
    await expect(combo(host, 'First game')).toHaveValue('');
    const created = host.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/v1/rooms'),
    );
    await button(host, 'Start party').click();
    const response = await created;
    expect(response.status()).toBe(201);
    const room: RoomView = await response.json();
    expect(room.party_hangout).toBe(true);
    expect(room.party_access).toBe('approval');
    expect(room.party_limit).toBe(2);
    await expect(button(host, 'Game tables')).toBeEnabled();
    await expect(host.getByRole('heading', { name: 'Dune Palace' })).toBeVisible();
    await expect(host.getByRole('link', { name: 'Go to game' })).toHaveCount(0);
    await button(host, 'Invite friends').click();
    await button(host, 'QR code').click();
    await expect(host.getByLabel('Scan to open this party invitation')).toBeVisible();
    await button(host, 'Close dialog').click();

    await guest.goto('/');
    await button(guest, 'Join by code').click();
    await field(guest, 'Room code').fill(room.code);
    await field(guest, 'Your name').fill('Nila');
    await button(guest, 'Join the room').click();
    await button(guest, 'Ask to join').click();
    await expect(button(guest, 'Check approval')).toBeVisible();
    await expect(host.getByLabel('1 waiting to join')).toBeVisible();
    await button(host, 'Party controls').click();
    await button(host, 'Admit').click();
    await expect(button(host, 'Admit')).toHaveCount(0);
    await button(guest, 'Check approval').click();
    await expect(button(guest, 'Game tables')).toBeEnabled();
    await expect(host.getByText('Palace night · 2 of 2 people')).toBeVisible();
    await host.getByRole('checkbox', { name: 'Play inside the party' }).check();
    await button(host, 'Close dialog').click();

    expect((await third.request.post('/api/dev-session')).ok()).toBe(true);
    const denied = await requestAs(third, 'rooms/party/requests', 'POST', {
      invite: room.code,
      name: 'Ravi',
      avatar: 4,
    });
    expect(denied.status()).toBe(409);
    await button(guest, 'Game tables').click();
    await expect(button(guest, 'Table 1, Reserved for the host')).toBeVisible();
    await button(guest, 'Close dialog').click();
    await button(host, 'Game tables').click();
    await button(host, 'Table 1, Open a game').click();
    const game = combo(host, 'Game');
    await expect(game.locator('option')).toHaveCount(34);
    await game.selectOption('azul');
    await expect(combo(host, 'Seats')).toHaveValue('2');
    await button(host, 'Open table').click();
    await expect(button(host, 'Back to floor')).toBeVisible();
    await expect(host).toHaveURL(/\/party\//);
    await expect(button(host, 'Game tables')).toHaveCount(0);
    await host.getByRole('link', { name: 'Go to party', exact: true }).click();
    await expect(button(host, 'Game tables')).toBeEnabled();
    await host.getByRole('link', { name: 'Go to game' }).click();
    await button(host, 'Back to floor').click();
    await expect(button(host, 'Game tables')).toBeEnabled();
    const updated = await roomAs(host, room.id);
    expect(updated.party_limit).toBe(2);
    expect(updated.party_access).toBe('approval');
    expect(updated.game_id).toBe('azul');
    await expect(
      button(guest, 'Go to game').or(guest.getByRole('link', { name: 'Go to game' })),
    ).toBeVisible();
  } finally {
    await Promise.all([guest.close(), third.close()]);
  }
});

test('a side table preserves both moves across an in-party visit to the floor', async ({
  page,
}) => {
  test.setTimeout(100_000);
  expect((await page.request.post('/api/dev-session?linked=1')).ok()).toBe(true);
  await page.goto('/');
  const response = await requestAs(page, 'rooms', 'POST', {
    name: 'Mira',
    party_zone: 'garden',
    party_hangout: true,
    party_limit: 6,
    room_name: 'Game night',
  });
  expect(response.status()).toBe(201);
  const party: RoomView = await response.json();
  await page.goto('/party/' + party.id);
  await button(page, 'Party controls').click();
  const stay = page.getByRole('checkbox', { name: 'Play inside the party' });
  await expect(stay).not.toBeChecked();
  await stay.check();
  await button(page, 'Close dialog').click();
  await button(page, 'Game tables').click();
  await button(page, 'Table 2, Open a game').click();
  await combo(page, 'Game').selectOption('four-in-a-row');
  await button(page, 'Open table').click();
  await button(page, 'Add bot').click();
  await button(page, 'Start game').click();
  const drop = button(page, 'Drop in column 4');
  await expect(drop).toBeEnabled({ timeout: 30000 });
  await drop.click();
  const humanDisc = page.getByRole('img', { name: 'Row 6, column 4: Mira', exact: true });
  const botDisc = page.getByRole('img', { name: /^Row [1-6], column [1-7]: Bot / });
  await expect(humanDisc).toHaveCount(1);
  await expect(botDisc).toHaveCount(1, { timeout: 30000 });
  await button(page, 'Back to floor').click();
  await expect(page.getByRole('heading', { name: 'Moonlit garden' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to game', exact: true }).click();
  await expect(button(page, 'Back to floor')).toBeVisible();
  await expect(humanDisc).toHaveCount(1);
  await expect(botDisc).toHaveCount(1);
  await expect(drop).toBeEnabled();
  await expect(page).toHaveURL(new RegExp('/party/' + party.id + '$'));
});

test('main-table bots count toward the party limit even with spare game seats', async ({
  page,
}) => {
  expect((await page.request.post('/api/dev-session?linked=1')).ok()).toBe(true);
  await page.goto('/');
  const response = await requestAs(page, 'rooms', 'POST', {
    name: 'Mira',
    game_id: 'uno',
    capacity: 4,
    room_name: 'Garden game',
    party_zone: 'garden',
    party_limit: 2,
  });
  expect(response.status()).toBe(201);
  const party: RoomView = await response.json();
  const bots = 'rooms/' + party.id + '/bots';
  expect((await requestAs(page, bots, 'POST', { count: 1 })).status()).toBe(200);
  expect((await requestAs(page, bots, 'POST', { count: 1 })).status()).toBe(422);
  await page.goto('/party/' + party.id);
  await button(page, 'Party controls').click();
  await expect(page.getByText('Garden game · 2 of 2 people (including bots)')).toBeVisible();
});
