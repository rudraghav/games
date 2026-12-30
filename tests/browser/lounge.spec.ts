import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Route } from '@playwright/test';
import { resetView, zoomStep } from './helpers';

/**
 * The live lounge, locally: two or more signed-in people in separate browser contexts, the
 * local BroadcastChannel transport (bridged between contexts by this spec, since contexts
 * share no storage), and the worktree's API with LOUNGE_ACCESS=everyone. Run against a dev or
 * production web build on GAMES_TEST_URL. The flag-off page is checked with the zones answer
 * replaced in the browser; the server's flag modes are covered by backend tests.
 */

// Draw with the machine's GPU where there is one; software WebGL is too slow to walk with.
test.use({ launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } });
test.setTimeout(150000);

type Point = { x: number; z: number };
type Projected = { x: number; y: number; visible: boolean };
const MAP = '/lounge?fallback=off&dpr=1';

async function api(page: Page, path: string, method = 'GET', data?: unknown) {
  const response = await page.request.fetch(`/api/backend/v1/${path}`, { method, data });
  const body = response.status() === 204 ? null : await response.json().catch(() => null);
  return { status: response.status(), body };
}

/** A fresh signed-in person with a name, in their own browser context. */
async function person(browser: Browser, name: string, options: { linked?: boolean; reduced?: boolean; settings?: object } = {}) {
  const project = test.info().project.use;
  const context = await browser.newContext({
    ...project,
    reducedMotion: options.reduced ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(() => {
    // Bridge BroadcastChannel between contexts: what one page posts, the spec delivers to
    // the others; nothing changes for the app.
    const Original = window.BroadcastChannel;
    const open = new Map<string, Set<BroadcastChannel>>();
    class Bridged extends Original {
      constructor(name: string) {
        super(name);
        if (!open.has(name)) open.set(name, new Set());
        open.get(name)!.add(this);
      }
      postMessage(data: unknown) {
        super.postMessage(data);
        (window as unknown as { __bridgeOut?: (name: string, data: unknown) => void }).__bridgeOut?.(this.name, data);
      }
      close() {
        open.get(this.name)?.delete(this);
        super.close();
      }
    }
    window.BroadcastChannel = Bridged as typeof BroadcastChannel;
    (window as unknown as { __bridgeIn: (name: string, data: unknown) => void }).__bridgeIn = (name, data) => {
      for (const channel of open.get(name) ?? []) channel.dispatchEvent(new MessageEvent('message', { data }));
    };
    const counter = window as unknown as { __vibrations: unknown[] };
    counter.__vibrations = [];
    // Count vibrations (and give browsers without the API one), so pulses can be checked.
    Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: (pattern: unknown) => {
          counter.__vibrations.push(pattern);
          return true;
        },
      });
  });
  if (options.settings)
    await context.addInitScript((value) => window.localStorage.setItem('games.lounge.settings', JSON.stringify(value)), options.settings);
  const page = await context.newPage();
  await page.request.post(`/api/dev-session${options.linked ? '?linked=1' : ''}`);
  const named = await api(page, 'profile', 'PUT', { name, avatar: name.length % 4 });
  expect(named.status).toBe(200);
  const id = (await api(page, 'me')).body.profile.id as string;
  return { context, page, id, name };
}

type Person = Awaited<ReturnType<typeof person>>;

/** Deliver each page's local broadcasts to the others. */
async function bridge(people: Person[]) {
  for (const from of people) {
    await from.page.exposeFunction('__bridgeOut', async (name: string, data: unknown) => {
      for (const to of people) {
        if (to === from || to.page.isClosed()) continue;
        await to.page.evaluate(([n, d]) => (window as unknown as { __bridgeIn: (n: string, d: unknown) => void }).__bridgeIn(n, d), [name, data] as const).catch(() => undefined);
      }
    });
  }
}

async function enter(who: Person, path = MAP) {
  await who.page.goto(path);
  await expect(who.page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  await expect.poll(() => who.page.evaluate(() => Boolean((window as unknown as { __lounge?: { world?: { selfId?: string } } }).__lounge?.world?.selfId))).toBe(true);
}

/** Read from the page's lounge world (a test-only window handle the app sets). */
function world<T>(who: Person, read: string): Promise<T> {
  return who.page.evaluate((code) => new Function('lounge', `return (${code})`)((window as unknown as { __lounge: unknown }).__lounge), read) as Promise<T>;
}

async function selfAt(who: Person) {
  return world<Point>(who, '({ x: lounge.world.position.x, z: lounge.world.position.z })');
}

async function project(who: Person, point: Point, y = 0) {
  return who.page.evaluate(([x, height, z]) => (window as unknown as { __lounge: { project: (x: number, y: number, z: number) => Projected } }).__lounge.project(x, height, z), [point.x, y, point.z] as const);
}

/** Where a world point is on the page, once it is clear of the controls. */
async function aim(who: Person, point: Point) {
  const map = await who.page.locator('.lounge-map').boundingBox();
  let at = await project(who, point, 0.15);
  // Zoom out a step or two if the spot is off screen or near an edge's controls.
  for (let step = 0; step < 2 && !(at.visible && at.y > 90 && at.y < map!.height - 200 && at.x > 70 && at.x < map!.width - 80); step += 1) {
    await zoomStep(who.page, 'out');
    await who.page.waitForTimeout(600);
    at = await project(who, point, 0.15);
  }
  return { x: map!.x + at.x, y: map!.y + at.y };
}

/** Tap a world point on the map (a cushion, the floor). */
async function tapWorld(who: Person, point: Point) {
  await tapAt(who, await aim(who, point));
}

async function tapAt(who: Person, { x, y }: { x: number; y: number }) {
  if (test.info().project.use.hasTouch) await who.page.touchscreen.tap(x, y);
  else await who.page.mouse.click(x, y);
}

async function walk(who: Person, key: string, ms: number) {
  await who.page.locator('.lounge-map').focus();
  await who.page.keyboard.down(key);
  await who.page.waitForTimeout(ms);
  await who.page.keyboard.up(key);
}

async function listRoom(host: Person, game = 'uno', capacity = 4) {
  const created = await api(host.page, 'rooms', 'POST', { name: host.name, game_id: game, capacity, room_name: `${host.name}’s table` });
  expect(created.status).toBe(201);
  const listed = await api(host.page, `rooms/${created.body.id}/listing`, 'POST', { listed: true });
  expect(listed.status, JSON.stringify(listed.body)).toBe(200);
  return created.body as { id: string; code: string };
}

/** Open the room's Options from its toolbar (on a phone, the Room tools sheet first). */
async function roomOptions(page: Page) {
  const tools = page.getByRole('toolbar', { name: 'Room tools' });
  const toggle = page.getByRole('button', { name: 'Room tools', exact: true });
  await expect(tools.or(toggle).first()).toBeVisible({ timeout: 20000 });
  if (!(await tools.isVisible())) await toggle.click();
  await tools.getByRole('button', { name: 'Room options' }).click();
  return tools;
}

async function close(...people: Person[]) {
  for (const who of people) await who.context.close().catch(() => undefined);
}

/**
 * The sheet a painted sprite (or a bubble's leading one, `::before`) is cut from, and the
 * top-left of its 120 px cell in the sheet's pixels, read back from its drawn size and offset.
 */
function paintedCell(locator: Locator, pseudo: '::before' | null = null) {
  return locator.evaluate((element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    const scale = 120 / parseFloat(style.width);
    const [x, y] = style.backgroundPosition.split(' ').map((value) => Math.round(-parseFloat(value) * scale));
    return { sheet: style.backgroundImage, x, y };
  }, pseudo);
}

test('with the flag off, /lounge says it is not open yet and the lounge is not offered', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  await ada.page.route('**/api/backend/v1/lounge/zones', (route) =>
    route.fulfill({ json: { zones: [{ id: 'salon', name: 'Salon', capacity: 50, people: 0, may_enter: false }] } }),
  );
  await ada.page.goto('/lounge');
  await expect(ada.page.getByRole('heading', { name: 'The lounge isn’t open yet' })).toBeVisible();
  await expect(ada.page.locator('canvas')).toHaveCount(0);
  await expect(ada.page.getByRole('link', { name: 'Back to games' })).toBeVisible();
  // A guest may have been invited under an account: the page offers sign-in, back to here.
  await expect(ada.page.getByRole('link', { name: 'Sign in', exact: true }).last()).toHaveAttribute('href', '/sign-in?next=%2Flounge');
  expect(await ada.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  // A known player's home page offers no Lounge either.
  await ada.page.evaluate(() => localStorage.setItem('games:player:v1', JSON.stringify({ name: 'Ada', avatar: 1 })));
  await ada.page.goto('/');
  await ada.page.getByRole('button', { name: 'More' }).click();
  await expect(ada.page.getByRole('menuitem', { name: 'Create room' })).toBeVisible();
  await expect(ada.page.getByRole('menuitem', { name: 'Lounge' })).toHaveCount(0);
  await ada.page.unroute('**/api/backend/v1/lounge/zones');
  await ada.page.keyboard.press('Escape');
  await ada.page.reload();
  await ada.page.getByRole('button', { name: 'More' }).click();
  await expect(ada.page.getByRole('menuitem', { name: 'Lounge' })).toBeVisible();
  await close(ada);
});

test('two people see each other move; bubbles reach only those near; a block hides them both ways', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  const ben = await person(browser, 'Ben');
  await bridge([ada, ben]);
  await enter(ada);
  await enter(ben);
  // Ada was here first: she sees Ben arrive, with a one-tap wave.
  const arrived = ada.page.locator('.lounge-arrival').filter({ hasText: 'Ben arrived' });
  await expect(arrived).toBeVisible({ timeout: 30000 });
  await expect(arrived.getByRole('button', { name: 'Wave' })).toBeVisible();
  await expect(ben.page.locator('.lounge-arrival').filter({ hasText: 'Ada arrived' })).toHaveCount(0);
  // Each draws the other, with the server's name.
  await expect.poll(() => world<boolean>(ada, `lounge.world.shown(${JSON.stringify(ben.id)})`), { timeout: 20000 }).toBe(true);
  await expect.poll(() => world<boolean>(ben, `lounge.world.shown(${JSON.stringify(ada.id)})`), { timeout: 20000 }).toBe(true);
  const before = await world<Point>(ada, `lounge.world.peers.get(${JSON.stringify(ben.id)}).track.latest`);
  if (test.info().project.use.hasTouch) {
    const map = (await ben.page.locator('.lounge-map').boundingBox())!;
    const start = { x: map.x + map.width * 0.3, y: map.y + map.height * 0.25 };
    await ben.page.mouse.move(start.x, start.y);
    // A touch drag: the joystick appears under the thumb and walks.
    const client = await ben.context.newCDPSession(ben.page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start.x, y: start.y }] });
    for (let step = 1; step <= 8; step += 1)
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x - step * 8, y: start.y }] });
    await expect(ben.page.locator('.lounge-joystick')).toBeVisible();
    await ben.page.waitForTimeout(900);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(ben.page.locator('.lounge-joystick')).toHaveCount(0);
  } else {
    await walk(ben, 'ArrowLeft', 900);
  }
  // (On a portrait phone the view is turned a quarter, so screen-left is not west: measure
  // how far Ben went, not which way.)
  await expect
    .poll(async () => {
      const now = await world<Point>(ada, `lounge.world.peers.get(${JSON.stringify(ben.id)}).track.latest`);
      return Math.hypot(before.x - now.x, before.z - now.z);
    }, { timeout: 15000 })
    .toBeGreaterThan(0.8);
  // Near: Ben's bubble reaches Ada (it went through the server's say, relayed locally).
  await ben.page.getByLabel('Say something to people near you').fill('Anyone for Uno?');
  await ben.page.getByRole('button', { name: 'Say it' }).click();
  await expect.poll(() => world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)})?.text ?? null`)).toBe('Anyone for Uno?');
  // Near someone the chips are friendly: say hi, wave, and their options (mute, block and
  // report live there, one tap away), never a row of Mute and Block.
  const adaAt = await selfAt(ada);
  await ben.page.evaluate((p) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo(p, true), { x: adaAt.x - 1.5, z: adaAt.z + 0.3 });
  const nearby = ada.page.getByRole('group', { name: 'Nearby actions' });
  await expect(nearby.getByRole('button', { name: 'Wave to Ben' })).toBeVisible({ timeout: 20000 });
  await expect(nearby.getByRole('button', { name: 'Say hi' })).toBeVisible();
  await expect(nearby.getByRole('button', { name: /Mute|Block/ })).toHaveCount(0);
  await nearby.getByRole('button', { name: 'Options for Ben' }).click();
  const benPanel = ada.page.getByRole('dialog', { name: 'Ben' });
  await expect(benPanel.getByRole('button', { name: 'Block' })).toBeVisible();
  if (test.info().project.use.hasTouch) {
    // On a phone the panel is a sheet: a quick drag down on its heading closes it.
    const heading = (await benPanel.locator('.lounge-panel-heading h2').boundingBox())!;
    await ada.page.mouse.move(heading.x + 20, heading.y + 8);
    await ada.page.mouse.down();
    await ada.page.mouse.move(heading.x + 20, heading.y + 20, { steps: 2 });
    await ada.page.mouse.move(heading.x + 20, heading.y + 160, { steps: 4 });
    await ada.page.mouse.up();
    await expect(benPanel).toHaveCount(0);
    // A small slow drag does not: the sheet settles back.
    await nearby.getByRole('button', { name: 'Options for Ben' }).click();
    const again = (await benPanel.locator('.lounge-panel-heading h2').boundingBox())!;
    await ada.page.mouse.move(again.x + 20, again.y + 8);
    await ada.page.mouse.down();
    await ada.page.mouse.move(again.x + 20, again.y + 28, { steps: 4 });
    await ada.page.waitForTimeout(400);
    await ada.page.mouse.up();
    await expect(benPanel).toBeVisible();
    await benPanel.getByRole('button', { name: /^Close/ }).click();
  } else {
    // On a wide screen the panel sits at the side, clear of the chat box.
    const panelBox = (await benPanel.boundingBox())!;
    const chatBox = (await ada.page.locator('.lounge-chat').boundingBox())!;
    expect(panelBox.x).toBeGreaterThanOrEqual(chatBox.x + chatBox.width);
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(ada.page.viewportSize()!.height);
    await benPanel.getByRole('button', { name: /^Close/ }).click();
  }
  await expect(benPanel).toHaveCount(0);
  // One tap waves, and it shows over Ada at once, before the server has answered.
  await ada.page.route('**/v1/lounge/zones/salon/say', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await nearby.getByRole('button', { name: 'Wave to Ben' }).click();
  await expect.poll(() => world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`), { timeout: 1000, intervals: [50] }).toBe('waves');
  await expect.poll(() => world<string | null>(ben, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`), { timeout: 15000 }).toBe('waves');
  // Over someone else an action leads with their name, and the bubble has a tail.
  await expect(ben.page.locator('.lounge-bubble[data-shown="true"] .lounge-bubble-text').filter({ hasText: 'Ada waves' })).toHaveCount(1);
  await expect(ben.page.locator('.lounge-bubble[data-shown="true"] .lounge-bubble-tail').first()).toBeVisible();
  await ada.page.unroute('**/v1/lounge/zones/salon/say');
  // The tray is a light popover: Escape or a tap elsewhere closes it, and it hides the chips.
  await ada.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await expect(ada.page.getByRole('group', { name: 'Reactions, toys and quick lines' })).toBeVisible();
  await expect(nearby).toHaveCount(0);
  await ada.page.keyboard.press('Escape');
  await expect(ada.page.getByRole('group', { name: 'Reactions, toys and quick lines' })).toHaveCount(0);
  await ada.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await ada.page.getByRole('heading', { name: 'Persian salon', level: 1 }).click();
  await expect(ada.page.getByRole('group', { name: 'Reactions, toys and quick lines' })).toHaveCount(0);
  await expect(nearby).toBeVisible();
  // The reactions tray: Ben waves twice (an emote may repeat) and Ada sees "waves" with a hop.
  for (let wave = 0; wave < 2; wave++) {
    await ben.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
    await ben.page.getByRole('group', { name: 'Reactions, toys and quick lines' }).getByRole('button', { name: 'Wave' }).click();
    await expect(ben.page.getByRole('group', { name: 'Reactions, toys and quick lines' })).toHaveCount(0);
  }
  await expect.poll(() => world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)})?.text ?? null`)).toBe('waves');
  expect(await world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)}).emote`)).toBe('wave');
  await expect(ben.page.locator('.lounge-chat-error')).toHaveCount(0);
  // A quick line is ordinary chat in one tap.
  await ben.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await ben.page.getByRole('button', { name: 'Deal me in' }).click();
  await expect.poll(() => world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)})?.text ?? null`)).toBe('Deal me in');
  // The toast: Ben raises a glass; Ada gets a moment to clink back, in one tap; it sparkles.
  await ben.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await expect(ben.page.getByRole('group', { name: 'Reactions, toys and quick lines' }).getByRole('button', { name: 'Clink' })).toHaveCount(0);
  await ben.page.getByRole('button', { name: 'Raise a glass' }).click();
  await ada.page.getByRole('button', { name: 'Clink with Ben' }).click();
  await expect(ada.page.getByRole('button', { name: 'Clink with Ben' })).toHaveCount(0);
  await expect.poll(() => world<string | null>(ben, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`), { timeout: 15000 }).toBe('clinks a glass');
  await expect(ben.page.getByRole('status').filter({ hasText: 'Ada clinked your glass' })).toBeVisible();
  await expect(ada.page.locator('.lounge-bubble[data-emote="clink"]')).toHaveCount(1);
  await expect(ada.page.locator('.lounge-chat-error')).toHaveCount(0);
  // Toys: Ada rolls a die; the server picks the number, and Ben sees the same one she does.
  await ada.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await ada.page.getByRole('group', { name: 'Play something' }).getByRole('button', { name: 'Roll a die' }).click();
  // The die is in the air first: "rolls a die…" at once, the server's number after a beat.
  await expect(ada.page.locator('.lounge-bubble[data-shown="true"] .lounge-bubble-text').filter({ hasText: /^rolls a die…$/ })).toHaveCount(1);
  await expect(ada.page.locator('.lounge-bubble[data-revealed="true"] .lounge-bubble-text')).toHaveText(/^rolls a die: [1-6]$/, { timeout: 15000 });
  await expect.poll(() => world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`)).toMatch(/^rolls a die: [1-6]$/);
  const rolled = await world<string>(ada, `lounge.world.bubbles.get(${JSON.stringify(ada.id)}).text`);
  await expect.poll(() => world<string | null>(ben, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`), { timeout: 15000 }).toBe(rolled);
  await expect(ada.page.locator('.lounge-bubble[data-toy="roll"]')).toHaveCount(1);
  // The high-card duel: Ben draws, Ada draws against him in one tap, and both read who won.
  await expect(ben.page.getByRole('status').filter({ hasText: 'clinked your glass' })).toHaveCount(0, { timeout: 10000 });
  await ben.page.getByRole('button', { name: 'Reactions, toys and quick lines' }).click();
  await ben.page.getByRole('button', { name: 'Draw a card' }).click();
  await ada.page.getByRole('button', { name: 'Draw against Ben' }).click({ timeout: 15000 });
  await expect(ada.page.getByRole('button', { name: 'Draw against Ben' })).toHaveCount(0);
  const line = /^(Your (\S+) beats (\w+)’s (\S+)|(\w+)’s (\S+) beats your (\S+)|A tie: your (\S+) and (\w+)’s (\S+))$/;
  const adaLine = ada.page.locator('p.lounge-arrival[role="status"]');
  const benLine = ben.page.locator('p.lounge-arrival[role="status"]');
  await expect(adaLine).toHaveText(line, { timeout: 15000 });
  await expect(benLine).toHaveText(line, { timeout: 15000 });
  const [adaSays, benSays] = [await adaLine.textContent(), await benLine.textContent()];
  // The two lines are the same duel from each side.
  if (adaSays!.startsWith('Your ')) expect(benSays).toMatch(/^Ada’s \S+ beats your \S+$/);
  else if (adaSays!.startsWith('A tie')) expect(benSays).toMatch(/^A tie: your \S+ and Ada’s \S+$/);
  else expect(benSays).toMatch(/^Your \S+ beats Ada’s \S+$/);
  await expect(ada.page.locator('.lounge-chat-error')).toHaveCount(0);
  await expect(ben.page.locator('.lounge-chat-error')).toHaveCount(0);
  // Far: Ben walks across the room and says something else; Ada never shows it.
  await ben.page.evaluate(() => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo({ x: -15.5, z: 9 }, true));
  await expect.poll(async () => (await world<Point>(ada, `lounge.world.peers.get(${JSON.stringify(ben.id)}).track.latest`)).x, { timeout: 15000 }).toBeLessThan(-10);
  await ben.page.getByLabel('Say something to people near you').fill('Too far to hear');
  await ben.page.getByRole('button', { name: 'Say it' }).click();
  await expect(ben.page.getByLabel('Say something to people near you')).toHaveValue('');
  await ada.page.waitForTimeout(800);
  expect(await world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)})?.text ?? null`)).not.toBe('Too far to hear');
  // Who's here: Ben is across the salon, out of earshot, so Ada gets Go to, not Wave.
  await ada.page.getByRole('button', { name: /2 here/ }).click();
  const here = ada.page.getByRole('dialog', { name: 'Who’s here' });
  await expect(here.getByRole('heading', { name: 'In the salon' })).toBeVisible();
  await expect(here.getByRole('button', { name: 'Wave to Ben' })).toHaveCount(0);
  await here.getByRole('button', { name: 'Go to Ben' }).click();
  await expect(here).toHaveCount(0);
  // She walks over; now he is near, and one tap waves to him.
  await expect
    .poll(async () => {
      const [me, him] = await Promise.all([
        world<Point>(ada, 'lounge.world.position'),
        world<Point>(ada, `lounge.world.peers.get(${JSON.stringify(ben.id)}).track.latest`),
      ]);
      return Math.hypot(me.x - him.x, me.z - him.z);
    }, { timeout: 30000 })
    .toBeLessThan(3);
  await ada.page.getByRole('button', { name: /2 here/ }).click();
  await expect(here.getByRole('heading', { name: 'Near you' })).toBeVisible();
  await here.getByRole('button', { name: 'Wave to Ben' }).click();
  await expect(here.getByRole('button', { name: 'Waved' })).toBeDisabled();
  await expect.poll(() => world<string | null>(ben, `lounge.world.bubbles.get(${JSON.stringify(ada.id)})?.text ?? null`), { timeout: 15000 }).toBe('waves');
  await here.getByRole('button', { name: 'Close' }).click();
  // Block, from the list view: Ben is gone from Ada's salon, and Ada from Ben's.
  await ada.page.getByRole('button', { name: 'List view' }).click();
  await ada.page.getByRole('button', { name: 'Options for Ben' }).click();
  await ada.page.getByRole('button', { name: 'Block' }).click();
  await expect(ada.page.getByRole('button', { name: 'Options for Ben' })).toHaveCount(0);
  await expect.poll(() => world<boolean>(ben, `lounge.world.server.has(${JSON.stringify(ada.id)})`), { timeout: 40000 }).toBe(false);
  // And Ben's words never reach Ada again, near or far.
  await ben.page.evaluate(() => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo({ x: 14, z: 0.5 }, true));
  await ben.page.getByLabel('Say something to people near you').fill('Can you hear me?');
  await ben.page.getByRole('button', { name: 'Say it' }).click();
  await ada.page.waitForTimeout(800);
  expect(await world<string | null>(ada, `lounge.world.bubbles.get(${JSON.stringify(ben.id)})?.text ?? null`)).toBeNull();
  // The way back: Lounge settings lists the people you blocked, with Unblock.
  await ada.page.getByRole('button', { name: 'Lounge settings' }).click();
  const settings = ada.page.getByRole('dialog', { name: 'Lounge settings' });
  await expect(settings.getByRole('heading', { name: 'Blocked people' })).toBeVisible();
  await settings.getByRole('button', { name: 'Unblock Ben' }).click();
  await expect(settings.getByText('You haven’t blocked anyone.', { exact: false })).toBeVisible();
  await settings.getByRole('button', { name: 'Done' }).click();
  // Both see each other again, without a reload.
  await expect.poll(() => world<boolean>(ada, `lounge.world.blocked.has(${JSON.stringify(ben.id)})`)).toBe(false);
  await expect.poll(() => world<boolean>(ben, `lounge.world.server.has(${JSON.stringify(ada.id)})`), { timeout: 40000 }).toBe(true);
  await close(ada, ben);
});

test('arriving: a welcome card with a name ready, a room that fills the screen, and a first step when alone', async ({ browser }) => {
  const context = await browser.newContext({ ...test.info().project.use });
  const page = await context.newPage();
  await page.request.post('/api/dev-session');
  await page.goto(MAP);
  // No empty box: the card arrives with a two-word name, and offers another.
  await expect(page.getByRole('heading', { name: 'Welcome to the salon', level: 1 })).toBeVisible({ timeout: 20000 });
  const name = page.getByLabel('Your name');
  await expect(name).toHaveValue(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  const first = await name.inputValue();
  await expect
    .poll(async () => {
      await page.getByRole('button', { name: 'Another' }).click();
      return name.inputValue();
    })
    .not.toBe(first);
  await name.fill('Noor');
  await page.getByRole('button', { name: 'Enter the salon' }).click();
  await expect(page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible({ timeout: 20000 });
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { __lounge?: { world?: { selfId?: string } } }).__lounge?.world?.selfId))).toBe(true);
  const noor = { context, page, id: '', name: 'Noor' };
  // The camera stops at the walls: standing by the door, the east wall is at the screen's far
  // edge (the right on a wide screen), not a third of the way in. On a turned phone it is the
  // painted wall at the top, with the carved doorway: it shows whole, its top at the map's top
  // edge and its foot well above a third of the way down.
  await page.waitForTimeout(1500);
  const map = (await page.locator('.lounge-map').boundingBox())!;
  const z = await world<number>(noor, 'lounge.world.position.z');
  const wall = await project(noor, { x: 18, z }, 0);
  if (test.info().project.use.hasTouch) {
    const top = await project(noor, { x: 18, z }, 4.39);
    expect(top.y).toBeGreaterThan(-24);
    expect(top.y).toBeLessThan(wall.y);
    expect(wall.y).toBeGreaterThan(map.height * 0.08);
    expect(wall.y).toBeLessThan(map.height * 0.33);
  } else expect(wall.x).toBeGreaterThan(map.width * 0.85);
  // Alone on the floor there is still a next step: a free table, then a game to start.
  const chips = page.getByRole('group', { name: 'Nearby actions' });
  await chips.getByRole('button', { name: 'Take a table' }).click();
  await expect.poll(() => world<string>(noor, 'lounge.world.magnet.mode'), { timeout: 30000 }).toBe('seated');
  expect(await world<string | null>(noor, 'lounge.world.seatedTable()')).not.toBeNull();
  await expect(chips.getByRole('button', { name: /start a game here/i })).toBeVisible();
  await expect(chips.getByRole('button', { name: 'Take a table' })).toHaveCount(0);
  await context.close();
});

test('a listed room appears with its seat count; sitting is magnetic and never joins; Join is explicit', async ({ browser }) => {
  const host = await person(browser, 'Hana', { linked: true });
  const visitor = await person(browser, 'Vik', { settings: { vibration: true, sound: false } });
  await bridge([host, visitor]);
  // The host lists the room from its Options, like a person would.
  const created = await api(host.page, 'rooms', 'POST', { name: 'Hana', game_id: 'uno', capacity: 4, room_name: 'Hana’s table' });
  await host.page.goto(`/games/uno/rooms/${created.body.id}`);
  const tools = await roomOptions(host.page);
  await host.page.getByRole('switch', { name: /List this room in the lounge/ }).click();
  await expect(host.page.getByRole('switch', { name: /List this room in the lounge/ })).toHaveAttribute('aria-checked', 'true');
  await expect(host.page.getByText('· Listed in lounge')).toBeVisible();
  await expect(tools.getByRole('link', { name: 'Open the lounge' })).toBeVisible();
  await host.page.getByRole('link', { name: 'Open the lounge' }).click();
  await expect(host.page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  await enter(visitor);
  // The room takes the table by the doorway, with its real seats.
  // Newest listing first, so this room takes the table by the doorway.
  await expect.poll(() => world<string | null>(visitor, 'lounge.world.rooms[0]?.code ?? null'), { timeout: 20000 }).toBe(created.body.code);
  const label = visitor.page.locator('.lounge-table-label[data-spot="t3"]');
  await expect(label).toHaveAttribute('data-shown', 'true');
  await expect(label).toHaveText('Uno · 1 of 4');
  // Tap a cushion at that table: walk there along the path, settle, face the table.
  const seat = await world<{ id: string; x: number; z: number }>(visitor, "lounge.world.zone.anchors.find((a) => a.id === 'seat:t3:2')");
  await tapWorld(visitor, seat);
  await expect.poll(() => world<string>(visitor, 'lounge.world.magnet.mode'), { timeout: 20000 }).toBe('seated');
  expect(await world<string>(visitor, 'lounge.world.magnet.anchor')).toBe('seat:t3:2');
  // Others see the seat through presence.
  await expect.poll(() => world<string | null>(host, `lounge.world.peers.get(${JSON.stringify(visitor.id)})?.seat?.anchor ?? null`), { timeout: 15000 }).toBe('seat:t3:2');
  // One pulse for the snap, then a double for the Join chip, never repeated while still.
  await visitor.page.waitForTimeout(700);
  const pulses = await visitor.page.evaluate(() => (window as unknown as { __vibrations: unknown[] }).__vibrations);
  expect(pulses).toEqual([12, [10, 60, 10]]);
  // Seated at a listed table: the Join chip, and sitting has not joined anything.
  const join = visitor.page.getByRole('button', { name: 'Join this table · 1 of 4' });
  await expect(join).toBeVisible();
  await expect(visitor.page).toHaveURL(/\/lounge/);
  expect((await api(host.page, `rooms/${created.body.id}`)).body.members).toHaveLength(1);
  // A table that just finished says who won, on its label and its card, until the next round.
  // (The server's rule is tested in test_lounge_rooms.py; here the directory reports a result.)
  const finished = async (route: Route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const table of body.tables) if (table.code === created.body.code) table.result = { winners: ['Hana'] };
    await route.fulfill({ response, json: body });
  };
  await visitor.page.route('**/v1/lounge/zones/salon/tables', finished);
  await expect(label).toHaveText('Uno · Hana won', { timeout: 20000 });
  await visitor.page.keyboard.press('Enter');
  const tablePanel = visitor.page.getByRole('dialog', { name: 'Hana’s table' });
  await expect(tablePanel.locator('.lounge-table-result')).toHaveText(/^Hana wonJust finished\. The next round starts when the table is ready\.$/);
  await expect(tablePanel).toContainText('1 of 4 seats taken · Just finished');
  await tablePanel.getByRole('button', { name: 'Close table' }).click();
  await visitor.page.unroute('**/v1/lounge/zones/salon/tables', finished);
  await expect(label).toHaveText('Uno · 1 of 4', { timeout: 20000 });
  // Pushing away lets go (a lighter pulse): still near the table, Sit comes back beside Join.
  if (test.info().project.use.hasTouch) await visitor.page.getByRole('button', { name: 'Stand up' }).click();
  else await walk(visitor, 'ArrowDown', 450);
  await expect.poll(() => world<string>(visitor, 'lounge.world.magnet.mode')).not.toBe('seated');
  await expect(visitor.page.getByRole('button', { name: 'Stand up' })).toHaveCount(0);
  await expect(visitor.page.getByRole('button', { name: 'Sit', exact: true })).toBeVisible();
  await expect.poll(() => visitor.page.evaluate(() => (window as unknown as { __vibrations: unknown[] }).__vibrations.at(-1))).toBe(8);
  // A spot on a diwan (never a table) seats you with no Join chip.
  const plain = await world<Point>(visitor, "lounge.world.zone.anchors.find((a) => a.id === 'diwan:1:1')");
  await visitor.page.evaluate((p) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo(p, true), plain);
  await expect.poll(() => world<string>(visitor, 'lounge.world.magnet.mode')).toBe('seated');
  await expect(visitor.page.getByRole('button', { name: 'Stand up' })).toBeVisible();
  await expect(visitor.page.getByRole('button', { name: /Join this table/ })).toHaveCount(0);
  // Standing up away from the tables offers Quick seat: it walks you to an open seat at a
  // table calling for players, where Join is one tap away.
  await visitor.page.getByRole('button', { name: 'Stand up' }).click();
  const quick = visitor.page.getByRole('button', { name: /^Quick seat · / });
  await expect(quick).toBeVisible();
  await quick.click();
  await expect.poll(() => world<string | null>(visitor, 'lounge.world.seatedSpot()'), { timeout: 20000 }).not.toBeNull();
  await expect(visitor.page.getByRole('button', { name: /^Join this table · / })).toBeVisible();
  await expect(quick).toHaveCount(0);
  // Join from the list: one tap, with the name you entered the salon with (no dialog).
  await visitor.page.getByRole('button', { name: 'List view' }).click();
  const joined = visitor.page.waitForResponse((response) => response.url().endsWith('/v1/rooms/join'));
  // Newest listing first: this test's room.
  await visitor.page.getByRole('button', { name: 'Join Hana’s table' }).first().click();
  expect((await joined).status()).toBe(200);
  await expect(visitor.page.getByRole('dialog', { name: 'Join room' })).toHaveCount(0);
  await expect(visitor.page).toHaveURL(new RegExp(`/rooms/${created.body.id}`), { timeout: 20000 });
  await expect.poll(async () => (await api(host.page, `rooms/${created.body.id}`)).body.members.length).toBe(2);
  await api(host.page, `rooms/${created.body.id}/listing`, 'POST', { listed: false });
  await close(host, visitor);
});

test('wave B: the painted tray, a drink others see, the fire’s hearth seats, and one house cat for everyone', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  const ben = await person(browser, 'Ben');
  await bridge([ada, ben]);
  await enter(ada);
  await enter(ben);
  // Codex's painted badges (the six emotes and the group photo's camera), toy props and drinks,
  // each cut from its sheet.
  await ada.page.locator('[aria-controls="lounge-tray"]').click();
  const tray = ada.page.locator('#lounge-tray');
  await expect(tray.locator('.lounge-sprite')).toHaveCount(6 + 1 + 3 + 4);
  const sheet = (selector: string) => tray.locator(selector).evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(await sheet('[data-badge="wave"]')).toContain('emote-badges.webp');
  // The camera is the badge sheet's last cell: fourth column, second row.
  expect(await paintedCell(tray.locator('[data-badge="photo"]'))).toEqual({ sheet: expect.stringContaining('emote-badges.webp'), x: 388, y: 132 });
  expect(await sheet('[data-prop="flip"]')).toContain('toy-props.webp');
  expect(await sheet('[data-drink="chai"]')).toContain('drinks.webp');
  // A chai in hand: Ben's salon draws it at Ada's side and says so in words; one tap puts it down.
  const chai = tray.getByRole('button', { name: 'Chai' });
  await chai.click();
  await expect(chai).toHaveAttribute('aria-pressed', 'true');
  const held = () => world<string | null>(ben, `lounge.world.peers.get(${JSON.stringify(ada.id)})?.held ?? null`);
  await expect.poll(held, { timeout: 15000 }).toBe('chai');
  await expect.poll(() => world<number>(ben, 'lounge.drinksHeld')).toBe(1);
  await ben.page.getByRole('button', { name: /2 here/ }).click();
  const here = ben.page.getByRole('dialog', { name: 'Who’s here' });
  await expect(here.getByText(/Holding a chai/)).toBeVisible();
  await here.getByRole('button', { name: 'Close' }).click();
  await chai.click();
  await expect(chai).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(held, { timeout: 15000 }).toBeNull();
  await ada.page.keyboard.press('Escape');
  // The fireplace's cushion seats Ada low, with no stand; Ben reads it as "By the fire".
  const hearth = await world<Point>(ada, "lounge.world.zone.anchors.find((a) => a.id === 'hearth:0')");
  await ada.page.evaluate((p) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo(p, true), hearth);
  await expect.poll(() => world<string | null>(ada, 'lounge.world.magnet.anchor')).toBe('hearth:0');
  await expect.poll(() => world<string | null>(ben, `lounge.world.peers.get(${JSON.stringify(ada.id)})?.seat?.anchor ?? null`), { timeout: 15000 }).toBe('hearth:0');
  await ben.page.getByRole('button', { name: /2 here/ }).click();
  await expect(here.getByText('By the fire')).toBeVisible();
  await here.getByRole('button', { name: 'Close' }).click();
  // The cat comes from the clock alone: both browsers put it in the same place, now and later.
  type Cat = { x: number; z: number; mode: string; frame: number; spot: string };
  const catAt = (who: Person, time: number) =>
    who.page.evaluate((t) => (window as unknown as { __lounge: { catAt: (t: number) => Cat } }).__lounge.catAt(t), time);
  const moment = Date.now();
  for (const offset of [0, 20_000, 61_000]) expect(await catAt(ada, moment + offset)).toEqual(await catAt(ben, moment + offset));
  const [mine, theirs] = await Promise.all([world<Cat>(ada, 'lounge.cat'), world<Cat>(ben, 'lounge.cat')]);
  expect(Math.hypot(mine.x - theirs.x, mine.z - theirs.z)).toBeLessThan(1.5);
  await close(ada, ben);
});

test('reduced motion: the cat stays asleep in its bed, breathing still', async ({ browser }) => {
  const calm = await person(browser, 'Calm', { reduced: true });
  await enter(calm);
  await expect.poll(() => world<{ spot: string; frame: number; mode: string } | null>(calm, 'lounge.cat')).toMatchObject({ spot: 'bed', frame: 0, mode: 'sleep' });
  await calm.page.waitForTimeout(1200);
  expect(await world<{ frame: number }>(calm, 'lounge.cat')).toMatchObject({ frame: 0 });
  await close(calm);
});

test('two people race to one cushion: one keeps it, the other walks to the next free one at that table', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  const ben = await person(browser, 'Ben');
  await bridge([ada, ben]);
  await enter(ada);
  await enter(ben);
  await expect.poll(() => world<boolean>(ada, `lounge.world.shown(${JSON.stringify(ben.id)})`), { timeout: 20000 }).toBe(true);
  await expect.poll(() => world<boolean>(ben, `lounge.world.shown(${JSON.stringify(ada.id)})`), { timeout: 20000 }).toBe(true);
  // Both start the same distance from a free cushion, on its open side (setup only).
  const target = 'seat:t6:0';
  const spot = await world<{ x: number; z: number; tx: number; tz: number }>(ada, `(() => { const a = lounge.world.zone.anchors.find((a) => a.id === ${JSON.stringify(target)}); const t = lounge.world.zone.spots.find((s) => s.id === a.spot); return { x: a.x, z: a.z, tx: t.x, tz: t.z } })()`);
  const length = Math.hypot(spot.x - spot.tx, spot.z - spot.tz) || 1;
  const [ux, uz] = [(spot.x - spot.tx) / length, (spot.z - spot.tz) / length];
  const start = (side: number) => ({ x: spot.x + ux * 2.2 - side * uz * 1.6, z: spot.z + uz * 2.2 + side * ux * 1.6 });
  for (const [who, side] of [[ada, 1], [ben, -1]] as const)
    await who.page.evaluate((point) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo(point, true), start(side));
  await ada.page.waitForTimeout(1500);
  // Both click it at once: whoever has to zoom out to see it does so first.
  const point = { x: spot.x, z: spot.z };
  const [forAda, forBen] = [await aim(ada, point), await aim(ben, point)];
  await Promise.all([tapAt(ada, forAda), tapAt(ben, forBen)]);
  const seat = (who: Person) => world<{ mode: string; anchor: string | null }>(who, '({ mode: lounge.world.magnet.mode, anchor: lounge.world.magnet.anchor ?? null })');
  await expect.poll(async () => [(await seat(ada)).mode, (await seat(ben)).mode].join(), { timeout: 20000 }).toBe('seated,seated');
  const [a, b] = [await seat(ada), await seat(ben)];
  expect([a.anchor, b.anchor]).toContain(target);
  expect(a.anchor).not.toBe(b.anchor);
  expect(a.anchor!.split(':')[1]).toBe(b.anchor!.split(':')[1]);
  // Each sees the other where they really sit.
  await expect.poll(() => world<string | null>(ada, `lounge.world.peers.get(${JSON.stringify(ben.id)})?.seat?.anchor ?? null`), { timeout: 15000 }).toBe(b.anchor);
  await expect.poll(() => world<string | null>(ben, `lounge.world.peers.get(${JSON.stringify(ada.id)})?.seat?.anchor ?? null`), { timeout: 15000 }).toBe(a.anchor);
  await close(ada, ben);
});

test('the host removes and bans a member mid-match; they are refused until unbanned', async ({ browser }) => {
  const host = await person(browser, 'Hana');
  const member = await person(browser, 'Mo');
  const created = await api(host.page, 'rooms', 'POST', { name: 'Hana', game_id: 'uno', capacity: 3, bots: 1, room_name: 'Bot table' });
  const room = created.body as { id: string; code: string };
  expect((await api(member.page, 'rooms/join', 'POST', { invite: room.code, name: 'Mo' })).status).toBe(200);
  for (const who of [host, member]) expect((await api(who.page, `rooms/${room.id}/ready`, 'PUT', { ready: true })).status).toBe(200);
  expect((await api(host.page, `rooms/${room.id}/start`, 'POST')).status).toBe(200);
  await host.page.goto(`/games/uno/rooms/${room.id}`);
  const tools = await roomOptions(host.page);
  await host.page.getByRole('button', { name: 'Remove Mo' }).click();
  const confirm = host.page.getByRole('dialog', { name: 'Remove Mo?' });
  await expect(confirm).toContainText('A bot takes their seat');
  await confirm.getByLabel(/Ban from this room/).check();
  await confirm.getByRole('button', { name: 'Remove and ban Mo' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(host.page.getByRole('button', { name: 'Unban Mo' })).toBeVisible();
  // The match carries on with a bot in Mo's seat; Mo is out and refused by the code.
  const after = (await api(host.page, `rooms/${room.id}`)).body;
  expect(after.status).toBe('playing');
  expect(after.members.some((m: { id: string }) => m.id === member.id)).toBe(false);
  expect((await api(member.page, `rooms/${room.id}`)).status).toBe(404);
  const refused = await api(member.page, 'rooms/join', 'POST', { invite: room.code, name: 'Mo' });
  expect(refused.status).toBe(403);
  expect(refused.body.detail).toContain('join this room');
  // Unban lets them back in with the code.
  await host.page.getByRole('button', { name: 'Unban Mo' }).click();
  await expect(host.page.getByRole('button', { name: 'Unban Mo' })).toHaveCount(0);
  expect((await api(member.page, 'rooms/join', 'POST', { invite: room.code, name: 'Mo' })).status).toBe(200);
  await close(host, member);
});

test('the list view does everything the map does', async ({ browser }) => {
  const ada = await person(browser, 'Ada', { linked: true });
  const ben = await person(browser, 'Ben');
  await bridge([ada, ben]);
  const listed = await listRoom(ada);
  await enter(ada, '/lounge?view=list');
  await enter(ben);
  const list = ada.page.getByRole('main', { name: 'Persian salon as a list' });
  const row = list.getByRole('listitem').filter({ has: ada.page.getByRole('button', { name: 'Join Ada’s table' }) }).first();
  await expect(row).toContainText('Uno · 1 of 4 seats taken · Waiting');
  await expect(row.getByRole('link', { name: 'Play Uno now with bots' })).toHaveAttribute('href', '/games/uno?mode=bots');
  // Sit and stand, from the list.
  await row.getByRole('button', { name: 'Sit at Ada’s table' }).click();
  await expect(list.getByRole('button', { name: 'Stand up' })).toBeVisible({ timeout: 10000 });
  await list.getByRole('button', { name: 'Stand up' }).click();
  // A person's options: mute, block, report (Google-linked).
  await expect(list.getByRole('button', { name: 'Options for Ben' })).toBeVisible({ timeout: 20000 });
  await list.getByRole('button', { name: 'Options for Ben' }).click();
  const panel = ada.page.getByRole('dialog', { name: 'Ben' });
  await panel.getByRole('button', { name: 'Mute' }).click();
  await expect(panel.getByRole('button', { name: 'Unmute' })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Report' }).click();
  const report = ada.page.getByRole('dialog', { name: 'Report Ben' });
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(report.getByRole('alert')).toHaveText('Choose what happened.');
  await report.getByLabel('Spam or scams').check();
  await report.getByLabel('Anything else? (optional)').fill('Testing the report path');
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(report.getByRole('status')).toContainText('Your report about Ben was sent');
  await report.getByRole('button', { name: 'Close', exact: true }).last().click();
  // Quick join and chat are here too.
  await ada.page.getByRole('button', { name: 'Quick join' }).click();
  await expect(ada.page.getByRole('dialog', { name: 'Quick join' })).toBeVisible();
  await ada.page.keyboard.press('Escape');
  await expect(ada.page.getByLabel('Say something to people near you')).toBeVisible();
  // A guest can't report, and is told why.
  await ben.page.getByRole('button', { name: 'List view' }).click();
  await ben.page.getByRole('button', { name: 'Options for Ada' }).click();
  await ben.page.getByRole('button', { name: 'Report' }).click();
  await expect(ben.page.getByRole('dialog', { name: 'Report Ada' })).toContainText('Google-linked account');
  expect(await ada.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await api(ada.page, `rooms/${listed.id}/listing`, 'POST', { listed: false });
  await close(ada, ben);
});

test('zoom levels: buttons and keys change the level and its words; far shows counts, close shows names', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  await enter(ada, `${MAP}&demo=40`);
  const level = ada.page.locator('#lounge-zoom-level');
  await expect(level).toHaveText('Room view');
  // Gather five of the measuring crowd in the middle of the runner: a crowd to count.
  await ada.page.evaluate(() => {
    const demo = (window as unknown as { __lounge: { world: { demo: { walkers: { x: number; z: number; state: string; path: unknown[]; timer: number }[] } } } }).__lounge.world.demo;
    for (const walker of demo.walkers.slice(0, 5)) Object.assign(walker, { x: -2 + Math.random() * 0.4, z: 0.5, state: 'idle', path: [], timer: 600 });
  });
  for (let press = 0; press < 10; press += 1) await zoomStep(ada.page, 'out');
  await expect(level).toHaveText('Zoomed out: whole salon');
  // Far: nobody named but you, crowds as counts, no minimap.
  await ada.page.waitForTimeout(600);
  await expect(ada.page.locator('.lounge-tag[data-shown="true"] .lounge-tag-name')).toHaveText(['You']);
  await expect(ada.page.locator('.lounge-minimap, .lounge-minimap-toggle')).toHaveCount(0);
  const counts = await ada.page.locator('.lounge-cluster[data-shown="true"]').allTextContents();
  expect(counts.length).toBeGreaterThan(0);
  for (const count of counts) expect(Number(count)).toBeGreaterThanOrEqual(4);
  // Fit (and the 0 key) come back to the default.
  await resetView(ada.page);
  await expect(level).toHaveText('Room view');
  // Two people beside you, so that there are names to read close up on a narrow screen too.
  const here = await selfAt(ada);
  await ada.page.evaluate(({ x, z }) => {
    const demo = (window as unknown as { __lounge: { world: { demo: { walkers: { x: number; z: number; state: string; path: unknown[]; timer: number }[] } } } }).__lounge.world.demo;
    for (const [index, side] of [-1, 1].entries()) Object.assign(demo.walkers[index + 5], { x: x - 0.6, z: z + side, state: 'idle', path: [], timer: 600 });
  }, here);
  await ada.page.locator('.lounge-map').focus();
  for (let press = 0; press < 4; press += 1) await ada.page.keyboard.press('+');
  await expect(level).toHaveText('Zoomed in: close up');
  await ada.page.waitForTimeout(600);
  // Close: names for everyone in view, never overlapping.
  const boxes = await ada.page.locator('.lounge-tag[data-shown="true"], .lounge-table-label[data-shown="true"]').evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect()).map((box) => ({ left: box.left, right: box.right, top: box.top, bottom: box.bottom })),
  );
  expect(boxes.length).toBeGreaterThan(1);
  for (let a = 0; a < boxes.length; a += 1)
    for (let b = a + 1; b < boxes.length; b += 1) {
      const overlap = boxes[a].left < boxes[b].right && boxes[b].left < boxes[a].right && boxes[a].top < boxes[b].bottom && boxes[b].top < boxes[a].bottom;
      expect(overlap, JSON.stringify([boxes[a], boxes[b]])).toBe(false);
    }
  await ada.page.keyboard.press('0');
  await expect(level).toHaveText('Room view');
  await ada.page.keyboard.press('-');
  await ada.page.keyboard.press('-');
  await ada.page.keyboard.press('-');
  await ada.page.keyboard.press('-');
  await expect(level).not.toHaveText('Zoomed in: close up');
  await close(ada);
});

test('reduced motion: no bob, no look-ahead, and tap-to-walk arrives without an animated path', async ({ browser }) => {
  const ada = await person(browser, 'Ada', { reduced: true });
  await enter(ada);
  const start = await selfAt(ada);
  await tapWorld(ada, { x: start.x - 3, z: start.z - 1.5 });
  await expect.poll(async () => (await selfAt(ada)).x).toBeLessThan(start.x - 2);
  expect(await world<number>(ada, 'lounge.world.path.length')).toBe(0);
  await ada.page.locator('.lounge-map').focus();
  await ada.page.keyboard.down('ArrowLeft');
  await ada.page.waitForTimeout(500);
  const moving = await world<{ look: Point; bob: number; lean: number }>(ada, '({ look: lounge.world.look, bob: lounge.spec.people.find((p) => p.self).bob, lean: lounge.spec.people.find((p) => p.self).lean })');
  await ada.page.keyboard.up('ArrowLeft');
  expect(moving).toEqual({ look: { x: 0, z: 0 }, bob: 0, lean: 0 });
  await close(ada);
});

const sizes = [
  { width: 320, height: 568, phone: true },
  { width: 390, height: 844, phone: true },
  { width: 844, height: 390, phone: true },
  { width: 768, height: 1024, phone: false },
  { width: 1280, height: 800, phone: false },
  { width: 1440, height: 900, phone: false },
];

test('the default view keeps you clear of every control, at every size, with medallions big enough', async ({ browser }) => {
  test.skip(test.info().project.name !== 'desktop', 'Sizes are set explicitly; one project covers them.');
  for (const size of sizes) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.phone, isMobile: size.phone, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.request.post('/api/dev-session');
    await page.request.fetch('/api/backend/v1/profile', { method: 'PUT', data: { name: 'Sizer', avatar: 1 } });
    const who = { context, page, id: '', name: 'Sizer' } as Person;
    await enter(who);
    await page.waitForTimeout(1500);
    const self = await selfAt(who);
    const ppu = await world<number>(who, 'lounge.ppu');
    const centre = await project(who, self, 0.55);
    const map = (await page.locator('.lounge-map').boundingBox())!;
    const circle = { left: map.x + centre.x - ppu / 2, right: map.x + centre.x + ppu / 2, top: map.y + centre.y - ppu / 2, bottom: map.y + centre.y + ppu / 2 };
    const label = `${size.width}×${size.height}`;
    if (size.width === 390) expect(ppu, label).toBeGreaterThanOrEqual(48);
    if (size.width === 1440) expect(ppu, label).toBeGreaterThanOrEqual(56);
    expect(circle.left, label).toBeGreaterThanOrEqual(map.x);
    expect(circle.right, label).toBeLessThanOrEqual(map.x + map.width);
    expect(circle.top, label).toBeGreaterThanOrEqual(map.y);
    for (const selector of ['.lounge-dock', '.lounge-zoom', '.lounge-minimap', '.lounge-minimap-toggle']) {
      for (const box of await page.locator(selector).evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()))) {
        const overlap = circle.left < box.right && box.left < circle.right && circle.top < box.bottom && box.top < circle.bottom;
        expect(overlap, `${label} ${selector}`).toBe(false);
      }
    }
    // The zoom controls are 44px and keep 16px from the edge.
    const zoom = (await page
      .getByRole('button', { name: size.phone && size.height > size.width ? 'See the whole room' : 'Zoom in' })
      .boundingBox())!;
    expect(zoom.width, label).toBeGreaterThanOrEqual(44);
    expect(size.width - (zoom.x + zoom.width), label).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), label).toBe(true);
    await context.close();
  }
});

type Box = { left: number; top: number; right: number; bottom: number };
const overlap = (a: Box, b: Box, slack = 1) =>
  a.left < b.right - slack && b.left < a.right - slack && a.top < b.bottom - slack && b.top < a.bottom - slack;

/** Everything the layout checks need from one frame: labels, circles, insets and controls. */
async function layout(page: Page) {
  return page.evaluate(() => {
    const lounge = (window as unknown as { __lounge: { circles: (Box & { id: string })[]; insets: { top: number; right: number; bottom: number; left: number }; world: { selfId: string } } }).__lounge;
    const map = document.querySelector('.lounge-map')!.getBoundingClientRect();
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    };
    const shown = (selector: string) =>
      [...document.querySelectorAll(selector)]
        .filter((element) => (element as HTMLElement).dataset.shown === 'true' && getComputedStyle(element).visibility !== 'hidden')
        .map((element) => ({ kind: selector, person: (element as HTMLElement).dataset.person ?? null, ...rect(element) }));
    const controls = ['.lounge-dock', '.lounge-zoom', '.lounge-minimap', '.lounge-minimap-toggle']
      .flatMap((selector) => [...document.querySelectorAll(selector)].map(rect));
    return {
      map: { left: map.left, top: map.top, right: map.right, bottom: map.bottom },
      insets: lounge.insets,
      selfId: lounge.world.selfId,
      circles: lounge.circles.map((circle) => ({ id: circle.id, left: circle.left + map.left, right: circle.right + map.left, top: circle.top + map.top, bottom: circle.bottom + map.top })),
      labels: [...shown('.lounge-tag'), ...shown('.lounge-table-label'), ...shown('.lounge-cluster')],
      controls,
    };
  });
}

async function level(page: Page) {
  return page.locator('#lounge-zoom-level').textContent();
}

/** Zoom out to the floor (the whole salon), or in to the close level. */
async function zoomTo(page: Page, where: 'far' | 'close') {
  const way = where === 'far' ? 'out' : 'in';
  const words = where === 'far' ? 'Zoomed out: whole salon' : 'Zoomed in: close up';
  for (let press = 0; press < 12 && (await level(page)) !== words; press += 1) await zoomStep(page, way);
  if (where === 'far') for (let press = 0; press < 4; press += 1) await zoomStep(page, way);
  await expect(page.locator('#lounge-zoom-level')).toHaveText(words);
  await page.waitForTimeout(1300);
}

test('your circle stays inside the safe area at every level, after zooming and Fit', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  await enter(ada, `${MAP}&demo=20`);
  const check = async (label: string) => {
    const frame = await layout(ada.page);
    const self = frame.circles.find((circle) => circle.id === frame.selfId)!;
    expect(self, label).toBeTruthy();
    expect(self.left, label).toBeGreaterThanOrEqual(frame.map.left + frame.insets.left - 1);
    expect(self.right, label).toBeLessThanOrEqual(frame.map.right - frame.insets.right + 1);
    expect(self.top, label).toBeGreaterThanOrEqual(frame.map.top + frame.insets.top - 1);
    expect(self.bottom, label).toBeLessThanOrEqual(frame.map.bottom - frame.insets.bottom + 1);
    for (const control of frame.controls) expect(overlap(self, control), `${label}: under a control`).toBe(false);
  };
  await ada.page.waitForTimeout(1200);
  await check('room, after entering');
  await zoomTo(ada.page, 'far');
  await check('far');
  await resetView(ada.page);
  await ada.page.waitForTimeout(1300);
  await check('room, after Fit');
  await zoomTo(ada.page, 'close');
  await check('close');
  await close(ada);
});

test('toasts and the edge chip never overlap', async ({ browser }) => {
  const ada = await person(browser, 'Ada');
  await enter(ada, `${MAP}&demo=40`);
  for (let press = 0; press < 5; press += 1) {
    await zoomStep(ada.page, 'in');
    const both = await ada.page.evaluate(() => {
      const toast = document.querySelector('.lounge-toast');
      const edge = document.querySelector('.lounge-edge');
      const visible = (element: Element | null) => Boolean(element && getComputedStyle(element).visibility !== 'hidden' && (element as HTMLElement).dataset.shown !== 'false');
      const box = (element: Element) => element.getBoundingClientRect().toJSON();
      return visible(toast) && visible(edge) ? [box(toast!), box(edge!)] : null;
    });
    if (both) expect(overlap(both[0], both[1], 0)).toBe(false);
  }
  await close(ada);
});

test('labels and crowd counts never cover a person or each other, in the room and far out', async ({ browser }) => {
  const host = await person(browser, 'Hana', { linked: true });
  const listed = await listRoom(host);
  const ada = await person(browser, 'Ada');
  await enter(ada, `${MAP}&demo=40`);
  const check = async (label: string) => {
    for (let sample = 0; sample < 3; sample += 1) {
      await ada.page.waitForTimeout(400);
      const frame = await layout(ada.page);
      for (const [index, one] of frame.labels.entries()) {
        for (const other of frame.labels.slice(index + 1)) expect(overlap(one, other), `${label}: two labels overlap`).toBe(false);
        for (const circle of frame.circles) {
          if (one.person && one.person === circle.id) continue;
          expect(overlap(one, circle), `${label}: ${one.kind} covers ${circle.id}`).toBe(false);
        }
      }
    }
  };
  await expect.poll(() => world<number>(ada, 'lounge.world.rooms.length'), { timeout: 20000 }).toBeGreaterThan(0);
  await ada.page.waitForTimeout(1000);
  await check('room');
  await zoomTo(ada.page, 'far');
  await check('far');
  await api(host.page, `rooms/${listed.id}/listing`, 'POST', { listed: false });
  await close(ada, host);
});

test('zoomed out on a portrait phone, the salon fills most of the safe area’s height', async ({ browser }) => {
  test.skip(test.info().project.name !== 'desktop', 'The size is set explicitly; one project covers it.');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.request.post('/api/dev-session');
  await page.request.fetch('/api/backend/v1/profile', { method: 'PUT', data: { name: 'Tall', avatar: 1 } });
  const who = { context, page, id: '', name: 'Tall' } as Person;
  await enter(who);
  await zoomTo(page, 'far');
  const span = await page.evaluate(() => {
    const lounge = (window as unknown as { __lounge: { project: (x: number, y: number, z: number) => { x: number; y: number }; insets: { top: number; bottom: number; left: number; right: number }; world: { zone: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } } } } }).__lounge;
    const { bounds } = lounge.world.zone;
    const corners = [
      [bounds.minX, bounds.minZ],
      [bounds.minX, bounds.maxZ],
      [bounds.maxX, bounds.minZ],
      [bounds.maxX, bounds.maxZ],
    ].map(([x, z]) => lounge.project(x, 0, z));
    const map = document.querySelector('.lounge-map')!.getBoundingClientRect();
    const ys = corners.map((corner) => corner.y);
    const xs = corners.map((corner) => corner.x);
    return {
      height: Math.max(...ys) - Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      left: Math.min(...xs),
      right: Math.max(...xs),
      safeHeight: map.height - lounge.insets.top - lounge.insets.bottom,
      mapWidth: map.width,
    };
  });
  expect(span.height / span.safeHeight).toBeGreaterThanOrEqual(0.7);
  expect(span.left).toBeGreaterThanOrEqual(0);
  expect(span.right).toBeLessThanOrEqual(span.mapWidth);
  await context.close();
});

/** The lounge on another page: its card, or its small button in the page's top bar. */
const lounge = (page: Page) => page.locator('.lounge-pip, .lounge-dock-anchor .lounge-pip-button').first();
const cleanups: (() => Promise<void>)[] = [];
test.afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

test('start a game at an empty table, play with the lounge docked, watch it, and come back to your seat', async ({ browser }) => {
  const host = await person(browser, 'Hosta', { linked: true });
  const friend = await person(browser, 'Frida');
  const watcher = await person(browser, 'Wanda');
  await bridge([host, friend, watcher]);
  for (const who of [host, friend, watcher]) await enter(who);
  const sitAt = async (who: Person, anchor: string) => {
    const seat = await world<Point>(who, `lounge.world.zone.anchors.find((a) => a.id === '${anchor}')`);
    await who.page.evaluate((p) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, i: boolean) => void } } }).__lounge.world.walkTo(p, true), seat);
    await expect.poll(() => world<string | null>(who, 'lounge.world.magnet.anchor'), { timeout: 20000 }).toBe(anchor);
  };
  // An empty table (earlier runs may have left listed rooms on the others).
  await expect.poll(() => host.page.evaluate(() => typeof (window as unknown as { __lounge: { world: { rooms: unknown[] } } }).__lounge.world.rooms.length)).toBe('number');
  await host.page.waitForTimeout(1500);
  const free = await world<string>(host, "lounge.world.zone.spots.map((s) => s.id).find((id) => !lounge.world.roomAt(id))");
  // A guest at an empty table is asked to sign in first.
  await sitAt(watcher, `seat:${free}:3`);
  await expect(watcher.page.getByRole('button', { name: 'Sign in to start a game here' })).toBeVisible();
  // The host starts Uno at the empty table: Start, choose the game, Start Uno.
  await sitAt(host, `seat:${free}:0`);
  await host.page.getByRole('button', { name: 'Start a game here' }).click();
  const dialog = host.page.getByRole('dialog', { name: 'Start a game at this table' });
  // The picture picker: every game here is a card game, so there is no kind filter; try
  // Surprise us, then choose Uno by its card.
  const picks = dialog.getByRole('group', { name: 'The game' });
  await expect(dialog.getByRole('group', { name: 'Kind of game' })).toHaveCount(0);
  await expect(picks.getByRole('radio', { name: /^Uno,/ })).toBeChecked();
  await dialog.getByRole('button', { name: 'Surprise us' }).click();
  await expect(picks.getByRole('radio', { name: /^Uno,/ })).not.toBeChecked();
  await expect(picks.getByRole('radio', { checked: true })).toHaveCount(1);
  await picks.getByRole('radio', { name: /^Uno,/ }).check();
  await dialog.getByRole('group', { name: 'Seats for Uno' }).getByRole('radio', { name: '2', exact: true }).check();
  await dialog.getByRole('button', { name: 'Start Uno' }).click();
  await expect(host.page).toHaveURL(/\/games\/uno\/rooms\//, { timeout: 20000 });
  const roomUrl = host.page.url();
  const roomId = new URL(roomUrl).pathname.split('/').at(-1)!;
  // Leave the table free for the next test even if a step below fails.
  cleanups.push(async () => {
    // A room in play stays open when people leave, so unlist it first.
    await api(host.page, `rooms/${roomId}/listing`, 'POST', { listed: false }).catch(() => undefined);
    for (const who of [friend, host]) await api(who.page, `rooms/${roomId}/leave`, 'POST').catch(() => undefined);
  });
  // In the room, the lounge stays: the mini map (or its button on a phone).
  await expect(lounge(host.page)).toBeVisible();
  // Everyone in the salon sees the table at that spot, and a friend joins in two taps.
  const label = friend.page.locator(`.lounge-table-label[data-spot="${free}"]`);
  await expect(label).toHaveText('Uno · 1 of 2', { timeout: 20000 });
  // The watcher gets up and stays standing by the table.
  await watcher.page.evaluate(() => (window as unknown as { __lounge: { world: { standUp: () => void } } }).__lounge.world.standUp());
  await sitAt(friend, `seat:${free}:1`);
  // One tap from the cushion joins: the salon already knows your name.
  await friend.page.getByRole('button', { name: 'Join this table · 1 of 2' }).click();
  await expect(friend.page).toHaveURL(roomUrl, { timeout: 20000 });
  // The host is still seated at the table for everyone in the salon while they play.
  await expect.poll(() => world<string | null>(watcher, `lounge.world.peers.get(${JSON.stringify(host.id)})?.seat?.anchor ?? null`), { timeout: 15000 }).toBe(`seat:${free}:0`);
  for (const who of [host, friend]) expect((await api(who.page, `rooms/${roomId}/ready`, 'PUT', { ready: true })).status).toBe(200);
  expect((await api(host.page, `rooms/${roomId}/start`, 'POST')).status).toBe(200);
  // A watcher standing by the table watches the public view; nobody's cards, no controls.
  await expect(watcher.page.locator(`.lounge-table-label[data-spot="${free}"]`)).toHaveText('Uno · 2 of 2', { timeout: 20000 });
  await expect(watcher.page.getByRole('button', { name: 'Watch' })).toBeVisible({ timeout: 20000 });
  await watcher.page.getByRole('button', { name: 'Watch' }).click();
  await expect(watcher.page).toHaveURL(new RegExp(`/lounge/watch/${free}$`));
  await expect(watcher.page.getByText(/Watching · /)).toBeVisible({ timeout: 20000 });
  await expect(lounge(watcher.page)).toBeVisible();
  await expect(watcher.page.getByRole('button', { name: /Play|Draw/ })).toHaveCount(0);
  // The host goes back to the lounge from the mini map: the same seat, and Back to your game.
  const small = host.page.getByRole('button', { name: /Show the lounge/ });
  if (await small.isVisible()) await small.click();
  await host.page.locator('.lounge-pip').getByRole('link', { name: 'Back to the lounge' }).first().click();
  await expect(host.page).toHaveURL(/\/lounge$/);
  await expect(host.page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  await expect.poll(() => world<string | null>(host, 'lounge.world.magnet.anchor')).toBe(`seat:${free}:0`);
  // At your own table the button takes you back to your game rather than offering to join.
  await expect(host.page.getByRole('button', { name: /Join this table/ })).toHaveCount(0);
  await host.page.getByRole('button', { name: 'Back to your game' }).click();
  await expect(host.page).toHaveURL(roomUrl);
  await expect(host.page.locator('.room-table-frame')).toBeVisible({ timeout: 20000 });
  // Cheers from the rail: the watcher taps one, and the players see it rise, with no name.
  const cheers = watcher.page.getByRole('group', { name: 'Cheer the players on' });
  await expect(watcher.page.getByText('The players see your cheer, not your name.')).toBeVisible();
  // A cheer is on screen for under three seconds and each page refreshes on its own clock,
  // so every page is watched at once. The watcher's own cheer rises on the watch page too.
  const rises = [host, friend, watcher].map((who) =>
    who.page.waitForFunction(
      () => {
        const layer = document.querySelector('.rail-cheers');
        return (
          layer?.querySelector('.rail-cheer')?.textContent === '🎉' &&
          layer.querySelector('.rail-cheers__label')?.textContent === 'From the rail' &&
          layer.querySelector('[role="status"]')?.textContent === 'Cheer from the rail: 🎉' &&
          !layer.textContent?.includes('Wanda')
        );
      },
      undefined,
      { timeout: 20000, polling: 100 },
    ),
  );
  await cheers.getByRole('button', { name: 'Cheer with 🎉' }).click();
  await Promise.all(rises);
  // Each cheer flies once and fades; the next refresh does not replay it.
  await expect(host.page.locator('.rail-cheer')).toHaveCount(0, { timeout: 10000 });
  await host.page.waitForTimeout(4500);
  await expect(host.page.locator('.rail-cheer')).toHaveCount(0);
  // The host turns watching off: the watcher is told, without seeing anything more.
  await host.page.request.post(`/api/backend/v1/rooms/${roomId}/watching`, { data: { allowed: false } });
  await expect(watcher.page.getByText(/The host doesn.t allow watching this table/)).toBeVisible({ timeout: 20000 });
  for (const cleanup of cleanups.splice(0)) await cleanup();
  await close(host, friend, watcher);
});

test('the guestbook: sign at the doorway, read it in the list, and leaving asks once a day', async ({ browser }) => {
  const ada = await person(browser, 'Guestbook Ada');
  const ben = await person(browser, 'Guestbook Ben');
  await bridge([ada, ben]);
  await enter(ada);
  await enter(ben);
  // Earlier runs share this database's day, so the line is new and the counts are at least ours.
  const line = `What a night ${Math.random().toString(36).slice(2, 7)}`;
  // Ada taps the floor inside the east door: the doorway's panel holds the guestbook.
  await tapWorld(ada, { x: 17, z: 0.5 });
  const door = ada.page.getByRole('dialog', { name: 'Doorway' });
  await expect(door).toBeVisible();
  await expect(door.getByRole('listitem').filter({ hasText: /people came today/ }).first()).toBeVisible();
  await door.getByLabel('Sign the guestbook').fill(`  ${line}  `);
  await door.getByRole('button', { name: 'Sign', exact: true }).click();
  await expect(door).toContainText(`You signed today: ${line}`);
  await expect(door.getByRole('button', { name: 'Remove your line' }).first()).toBeVisible();
  // Ben reads it in the list view, with Ada's name; he may not remove it.
  await ben.page.getByRole('button', { name: 'List view' }).click();
  const book = ben.page.getByRole('main', { name: 'Persian salon as a list' }).getByRole('region', { name: 'Guestbook' });
  const ours = book.getByRole('listitem').filter({ hasText: line });
  await expect(ours).toContainText('Guestbook Ada');
  await expect(ours).toContainText('Today');
  await expect(ours.getByRole('button')).toHaveCount(0);
  const visitors = Number((await book.getByRole('listitem').filter({ hasText: /came today$/ }).first().innerText()).split(' ')[0]);
  expect(visitors).toBeGreaterThanOrEqual(2);
  expect(await ben.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  // Ben leaves: asked once, and "Just leave" leaves in one tap.
  await ben.page.getByRole('link', { name: 'Back to games' }).click();
  const offer = ben.page.getByRole('dialog', { name: 'Sign the guestbook before you go?' });
  await expect(offer).toBeVisible();
  await offer.getByRole('button', { name: 'Just leave' }).click();
  await expect(ben.page).toHaveURL(/:\d+\/$/);
  // Back the same day and leaving again: no second offer.
  await enter(ben);
  await ben.page.getByRole('link', { name: 'Back to games' }).click();
  await expect(ben.page).toHaveURL(/:\d+\/$/);
  await expect(offer).toBeHidden();
  // Ada signed today, so leaving never asks her.
  await ada.page.keyboard.press('Escape');
  await ada.page.getByRole('link', { name: 'Back to games' }).click();
  await expect(ada.page).toHaveURL(/:\d+\/$/);
  await expect(ada.page.getByRole('dialog', { name: 'Sign the guestbook before you go?' })).toBeHidden();
  await close(ada, ben);
});

test('the stand by the door opens the guestbook and lights up; the fire crackles by the hearth with sounds on', async ({ browser }) => {
  const ada = await person(browser, 'Stand Ada');
  await ada.context.addInitScript(() => {
    window.localStorage.setItem('games.sounds', 'on');
    (window as unknown as { __fireLog: number[] }).__fireLog = [];
  });
  await enter(ada);
  const fireLog = () => ada.page.evaluate(() => (window as unknown as { __fireLog: number[] }).__fireLog);
  // By the door the fire is too far to hear: nothing is sent, and no sound file loads for it.
  expect(await fireLog()).toEqual([]);
  // On a hearth cushion it crackles; back by the door it stops. (The level follows only where
  // you stand, so the walk uses the world's own instant walk: a turned phone's camera faces the
  // doorway, with the hearth off to one side.)
  const walk = (to: Point) =>
    ada.page.evaluate((point) => (window as unknown as { __lounge: { world: { walkTo: (p: Point, instant: boolean) => boolean } } }).__lounge.world.walkTo(point, true), to);
  const hearth = await world<Point[]>(ada, "lounge.world.zone.anchors.filter((a) => a.kind === 'hearth').map((a) => ({ x: a.x, z: a.z }))");
  expect(await walk(hearth[0])).toBe(true);
  await expect.poll(async () => Math.max(0, ...(await fireLog())), { timeout: 30000 }).toBeGreaterThan(0.6);
  expect(await walk({ x: 14.6, z: 0.5 })).toBe(true);
  await expect.poll(async () => (await fireLog()).at(-1), { timeout: 30000 }).toBe(0);
  // The stand just south of the door opens the guestbook in its own panel.
  await tapWorld(ada, { x: 17, z: 3.4 });
  const panel = ada.page.getByRole('dialog', { name: 'Guestbook' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('region', { name: 'Guestbook' })).toBeVisible();
  await panel.getByLabel('Sign the guestbook').fill(`Stand check ${Math.random().toString(36).slice(2, 7)}`);
  await panel.getByRole('button', { name: 'Sign', exact: true }).click();
  await expect(panel).toContainText('You signed today');
  // Someone signed today, so its page is lit.
  await expect.poll(() => world<boolean | null>(ada, 'lounge.guestbookLit'), { timeout: 15000 }).toBe(true);
  await close(ada);
});

test('the photo booth: only those who get in are in it, each device draws its own picture, and stepping out or cancelling counts', async ({ browser }) => {
  // Ada prefers reduced motion: her shutter has no flash; Ben's does.
  const ada = await person(browser, 'Photo Ada', { reduced: true });
  const ben = await person(browser, 'Photo Ben');
  await bridge([ada, ben]);
  await enter(ada);
  await enter(ben);
  for (const who of [ada, ben])
    await who.page.evaluate(() => {
      const counter = window as unknown as { __flashes: number };
      counter.__flashes = 0;
      new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.addedNodes) if (node instanceof HTMLElement && node.classList.contains('lounge-photo-flash')) counter.__flashes += 1;
      }).observe(document.body, { childList: true, subtree: true });
    });
  const flashes = (who: Person) => who.page.evaluate(() => (window as unknown as { __flashes: number }).__flashes);
  // Everything a photo sends goes through `say`: no picture, and nothing else, reaches the server.
  const sent: string[] = [];
  for (const who of [ada, ben])
    who.page.on('request', (request) => {
      if (request.url().includes('/api/backend/v1/') && request.method() !== 'GET') sent.push(`${new URL(request.url()).pathname} ${request.postData() ?? ''}`);
    });
  const status = (who: Person) => who.page.locator('.lounge-photo-status');
  const pictureOf = (who: Person) => who.page.getByRole('dialog', { name: 'Group photo' });
  async function callPhoto(who: Person) {
    await who.page.locator('[aria-controls="lounge-tray"]').click();
    await who.page.locator('#lounge-tray').getByRole('button', { name: 'Group photo' }).click();
    await expect(status(who)).toContainText(/Photo in \d+ · just you/);
    // The call's bubble over the caller leads with the same painted camera.
    const bubble = who.page.locator('.lounge-bubble[data-shown="true"][data-emote="photo"] .lounge-bubble-text').first();
    await expect(bubble).toBeAttached();
    expect(await paintedCell(bubble, '::before')).toEqual({ sheet: expect.stringContaining('emote-badges.webp'), x: 388, y: 132 });
  }
  async function getIn(who: Person, host: Person) {
    const chip = who.page.getByRole('button', { name: `Get in ${host.name}’s photo` });
    await expect(chip).toBeVisible({ timeout: 10000 });
    await chip.click();
    await expect(status(who)).toContainText('2 in it');
  }

  // Ada calls a photo; Ben, standing near, gets in. Both count two.
  await callPhoto(ada);
  await getIn(ben, ada);
  await expect(status(ada)).toContainText('2 in it', { timeout: 10000 });
  // When the countdown ends, each device draws its own picture of both, named and dated.
  for (const who of [ada, ben]) {
    const dialog = pictureOf(who);
    await expect(dialog).toBeVisible({ timeout: 20000 });
    const picture = dialog.getByRole('img');
    await expect(picture).toHaveAttribute('alt', /^Group photo in the salon of Photo Ada and Photo Ben, \w+day \d{1,2} \w+ \d{4}$/);
    expect(await picture.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1080, 1080]);
    await expect(dialog.getByRole('link', { name: 'Save picture' })).toHaveAttribute('download', /^salon-photo-\d{4}-\d{2}-\d{2}-\d{4}\.jpg$/);
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await expect(dialog).toBeHidden();
  }
  expect(await flashes(ada)).toBe(0);
  expect(await flashes(ben)).toBe(1);

  // Ben calls the next one; Ada gets in, then steps out. Ben's picture is of Ben alone; Ada gets none.
  await callPhoto(ben);
  await getIn(ada, ben);
  await status(ada).getByRole('button', { name: 'Step out of the photo' }).click();
  await expect(status(ada)).toBeHidden();
  await expect(status(ben)).toContainText('just you', { timeout: 10000 });
  await expect(pictureOf(ben)).toBeVisible({ timeout: 20000 });
  await expect(pictureOf(ben).getByRole('img')).toHaveAttribute('alt', /^Group photo in the salon of Photo Ben, /);
  await ada.page.waitForTimeout(2000);
  await expect(pictureOf(ada)).toBeHidden();
  await pictureOf(ben).getByRole('button', { name: 'Close dialog' }).click();

  // Ada calls again, Ben gets in, and Ada cancels: nobody gets a picture.
  await callPhoto(ada);
  await getIn(ben, ada);
  await status(ada).getByRole('button', { name: 'Cancel the photo' }).click();
  await expect(status(ada)).toBeHidden();
  await expect(status(ben)).toBeHidden({ timeout: 10000 });
  await ada.page.waitForTimeout(14000);
  for (const who of [ada, ben]) await expect(pictureOf(who)).toBeHidden();

  // The server only ever passed on the photo's chat messages.
  expect(sent.length).toBeGreaterThanOrEqual(8);
  for (const request of sent) expect(request).toMatch(/\/lounge\/zones\/salon\/say \{"body":"\/(?:photo|(?:join|leave)-photo [0-9a-f-]{36})"\}$/);
  await close(ada, ben);
});
