import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { requestAs, type RoomView } from './helpers';

/**
 * Closes a real room: the host (the first actor) abandons a running match, then
 * everyone leaves. The room is closed once none of them can open it any more.
 */
export async function closeRoom(id: string, actors: Page[]): Promise<void> {
  const [host] = actors;
  const response = await requestAs(host, `rooms/${id}`);
  if (response.status() === 404) return;
  expect(response.status()).toBe(200);
  if (((await response.json()) as RoomView).status === 'playing')
    expect((await requestAs(host, `rooms/${id}/abandon`, 'POST')).status()).toBe(200);
  // Everyone leaves before any answer is checked: a friend who never got in must
  // not keep the host in the room.
  const answers: number[] = [];
  for (const actor of [...actors].reverse())
    answers.push((await requestAs(actor, `rooms/${id}/leave`, 'POST')).status());
  for (const answer of answers) expect([200, 404]).toContain(answer);
  for (const actor of actors) expect((await requestAs(actor, `rooms/${id}`)).status()).toBe(404);
}

export type OwnedRun = { id?: string; players: Page[]; contexts: BrowserContext[] };

/**
 * Call once at the top of a spec. Each test then registers itself with the returned
 * function and fills in the room id, friends and contexts as it makes them. The hook
 * closes them afterwards with time of its own, also when the test failed or timed out.
 */
export function ownRooms(timeout = 60_000): (page: Page) => OwnedRun {
  const runs = new WeakMap<Page, OwnedRun>();
  test.afterEach(async ({ page }) => {
    test.setTimeout(timeout);
    const run = runs.get(page);
    if (!run) return;
    try {
      if (run.id) await closeRoom(run.id, run.players);
    } finally {
      for (const context of run.contexts) await context.close();
    }
  });
  return (page) => {
    const run: OwnedRun = { players: [page], contexts: [] };
    runs.set(page, run);
    return run;
  };
}

/** Joins with a room code from the home page, the way a friend does. */
export async function joinRoom(
  friend: Page,
  code: string,
  name: string,
  url: string | RegExp,
  options?: { timeout?: number },
): Promise<void> {
  await friend.goto('/');
  await friend.getByRole('button', { name: 'Join a room', exact: true }).click();
  await friend.getByRole('textbox', { name: 'Your name', exact: true }).fill(name);
  await friend.getByRole('textbox', { name: 'Room code', exact: true }).fill(code);
  await friend.getByRole('button', { name: 'Join the room', exact: true }).click();
  await expect(friend).toHaveURL(url, options);
}

/** A separate browser session on the same kind of device as the running project. */
export function friendContext(browser: Browser, page: Page): Promise<BrowserContext> {
  const use = test.info().project.use;
  return browser.newContext({
    baseURL: use.baseURL,
    viewport: page.viewportSize()!,
    userAgent: use.userAgent,
    deviceScaleFactor: use.deviceScaleFactor,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
  });
}

/** A friend on their own device joins the host's lobby; the run closes both afterwards. */
export async function seatFriend(
  browser: Browser,
  page: Page,
  run: OwnedRun,
  name: string,
): Promise<Page> {
  const code = await page.locator('.room-code').innerText();
  const context = await friendContext(browser, page);
  run.contexts.push(context);
  const friend = await context.newPage();
  run.players.push(friend);
  await joinRoom(friend, code, name, page.url());
  return friend;
}
