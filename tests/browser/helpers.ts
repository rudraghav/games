import { expect, test, type Locator, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import catalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };

export function entryAction(game: (typeof catalogue)[number]) {
  if (game.id === 'tarot') return 'Start reading';
  if (game.family === 'organiser') return 'Organise a draw';
  if (game.play_mode === 'solo') return 'Play solo';
  const count = game.max_players - 1;
  return game.min_players === game.max_players
    ? `Play with ${count} ${count === 1 ? 'bot' : 'bots'}`
    : 'Play with bots';
}

export async function startBotTable(page: Page) {
  await page
    .getByRole('dialog', { name: 'Play with bots', exact: true })
    .getByRole('button', { name: 'Start game', exact: true })
    .click();
}

/** The first activation lifts a back. A second activation on that back reveals it. */
const lastTarotDraw = new WeakMap<Page, number>();

export async function drawTarotCard(page: Page, index = 0) {
  const cards = page.getByRole('button', { name: /^Face-down card \d+ of \d+/ });
  const card = cards.nth(index);
  await expect(card).toBeVisible();
  const before = await cards.count();
  // The deck drops the rest of a tap burst for 400ms after a draw, so one gesture never
  // reveals two cards. A script draws faster than a person can: wait that window out.
  const wait = (lastTarotDraw.get(page) ?? 0) + 450 - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  // One tap or click reveals the card.
  await (test.info().project.use.hasTouch ? card.tap() : card.click());
  lastTarotDraw.set(page, Date.now());
  await expect(cards).not.toHaveCount(before);
}

// FastAPI emits response defaults, although OpenAPI marks defaulted fields optional.
export type RoomView = Omit<components['schemas']['RoomView'], 'game'> & {
  game: Required<components['schemas']['GameView']> | null;
};

const TRANSIENT_REASONS = [
  'ECONNRESET',
  'ERR_NETWORK_CHANGED',
  'ETIMEDOUT',
  'ERR_CONNECTION_RESET',
  'ERR_CONNECTION_CLOSED',
  'ERR_INTERNET_DISCONNECTED',
  'ENETUNREACH',
  'ECONNREFUSED',
  'EAI_AGAIN',
] as const;
type TransportReason = (typeof TRANSIENT_REASONS)[number] | 'OTHER' | 'COOKIE_SESSION';
const transportCounts = {
  retryAttempts: 0,
  recovered: 0,
  failed: 0,
  httpRequests: 0,
  httpFailures: 0,
};
const httpOperations = new Map<string, { count: number; totalMs: number; maxMs: number }>();
export function transportTelemetry() {
  return { ...transportCounts, httpOperations: Object.fromEntries(httpOperations) };
}

export class TestTransportError extends Error {
  constructor(
    method: string,
    path: string,
    readonly reason: TransportReason = 'OTHER',
  ) {
    const operation =
      path.startsWith('rooms/') && path.split('/').length === 2
        ? 'room snapshot'
        : path.split('/').at(-1);
    super(`Games test transport failed: ${method} ${operation} (${reason})`);
    this.name = 'TestTransportError';
  }
}

// Read only the session belonging to this isolated test context. Never log it.
export async function requestAs(page: Page, path: string, method = 'GET', data?: unknown) {
  let session;
  try {
    const parts = (await page.context().cookies())
      .filter((cookie) => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name))
      .sort((a, b) => a.name.localeCompare(b.name));
    const encoded = parts.map((part) => part.value).join('');
    session = encoded
      ? JSON.parse(
          encoded.startsWith('base64-')
            ? Buffer.from(encoded.slice(7), 'base64url').toString()
            : encoded,
        )
      : null;
  } catch {
    transportCounts.failed++;
    throw new TestTransportError(method, path, 'COOKIE_SESSION');
  }
  const safeToRepeat =
    method === 'GET' || (method === 'POST' && /^rooms\/[^/]+\/heartbeat$/.test(path));
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const started = performance.now();
      const response = await page.request.fetch(`/api/backend/v1/${path}`, {
        method,
        data,
        headers: {
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
          ...(process.env.VERCEL_OIDC_TOKEN && process.env.GAMES_TEST_URL
            ? { 'x-vercel-trusted-oidc-idp-token': process.env.VERCEL_OIDC_TOKEN }
            : {}),
        },
      });
      const duration = Math.round(performance.now() - started);
      const endpoint = path
        .replace(/(rooms\/)(?!join(?:\/|$))[^/]+/, '$1:room')
        .replace(/(members\/)[^/]+/, '$1:member');
      const key = `${method} ${endpoint} ${response.status()}`;
      const total = httpOperations.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
      httpOperations.set(key, {
        count: total.count + 1,
        totalMs: total.totalMs + duration,
        maxMs: Math.max(total.maxMs, duration),
      });
      transportCounts.httpRequests++;
      if (response.status() >= 400) transportCounts.httpFailures++;
      if (attempt) transportCounts.recovered++;
      return response; // HTTP errors are returned untouched and never retried.
    } catch (error) {
      // Retain only an allowlisted code. Playwright's full exception includes
      // authenticated headers/cookies and must never become a cause or output.
      const message = error instanceof Error ? error.message : '';
      const reason = TRANSIENT_REASONS.find((code) => message.includes(code)) || 'OTHER';
      if (safeToRepeat && attempt === 0 && reason !== 'OTHER') {
        transportCounts.retryAttempts++;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      transportCounts.failed++;
      throw new TestTransportError(method, path, reason);
    }
  }
  throw new TestTransportError(method, path);
}

export async function roomAs(page: Page, id: string): Promise<RoomView> {
  const response = await requestAs(page, `rooms/${id}`);
  expect(response.status()).toBe(200);
  return response.json();
}

/** The page has no sideways scroll; a failure says how wide it is. */
export async function expectPageFits(page: Page): Promise<void> {
  const { content, screen } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    screen: innerWidth,
  }));
  expect(content, `the page is ${content}px wide on a ${screen}px screen`).toBeLessThanOrEqual(
    screen,
  );
}

/** Explicit setup remains useful for saved-game fixtures with custom seats/rules.
 * Public game entry and quick play are exercised separately in game-entry.spec.
 */
export async function openGameSetup(page: Page, gameIdOrName: string) {
  const game = catalogue.find((item) => item.id === gameIdOrName || item.name === gameIdOrName);
  if (!game) throw new Error(`Unknown browser fixture game: ${gameIdOrName}`);
  const dialog = await openCreateRoom(page);
  await dialog.getByRole('combobox', { name: 'The game', exact: true }).selectOption(game.id);
  return dialog;
}

/**
 * The home page's Create room is in the header's More menu. Opens the menu,
 * chooses Create room and returns the setup dialog (the one with the game
 * picker). The dialog's own submit button is also named "Create room".
 */
export async function openCreateRoom(page: Page) {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Create room', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create room', exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function attachPreviewAccess(page: Page) {
  if (process.env.VERCEL_OIDC_TOKEN && process.env.GAMES_TEST_URL) {
    await page.context().route(`${new URL(process.env.GAMES_TEST_URL).origin}/**`, (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          'x-vercel-trusted-oidc-idp-token': process.env.VERCEL_OIDC_TOKEN!,
        },
      }),
    );
  }
}

/** Room setup progressively discloses optional names and game rules. */
export async function openRoomOptions(page: Page | Locator) {
  const options = page.locator('.room-extra-options');
  if (await options.count()) {
    if ((await options.getAttribute('open')) === null)
      await options.locator(':scope > summary').click();
  }
}

/**
 * A control in the room's toolbar. Wide screens show the toolbar on the right edge;
 * narrower ones keep it in a bottom sheet behind the header's one "Room tools"
 * button, which this opens when needed.
 */
const quietIndicator = new WeakSet<Page>();

/**
 * The Next.js development indicator floats over the bottom-left corner, where the
 * room's phone sheet puts its first tool. Production builds have no indicator.
 */
export async function hideDevIndicator(page: Page) {
  const css = 'nextjs-portal { display: none !important; }';
  if (!quietIndicator.has(page)) {
    quietIndicator.add(page);
    await page.addInitScript((rule) => {
      const add = () => {
        const style = document.createElement('style');
        style.textContent = rule;
        document.head.append(style);
      };
      if (document.head) add();
      else document.addEventListener('DOMContentLoaded', add);
    }, css);
  }
  await page.addStyleTag({ content: css }).catch(() => undefined);
}

export async function roomTool(
  page: Page,
  name: string | RegExp,
  role: 'button' | 'link' = 'button',
) {
  await hideDevIndicator(page);
  const tool = page
    .getByRole('toolbar', { name: 'Room tools', exact: true })
    .getByRole(role, { name, exact: typeof name === 'string' });
  const open = page.getByRole('button', { name: 'Room tools', exact: true });
  // After a resize the room may still be switching between the rail and the sheet.
  await expect(tool.or(open).first()).toBeVisible();
  if (!(await tool.isVisible())) {
    // A folded panel's peek bar is closed first, so the header shows the toolbar.
    const peek = page.getByRole('button', { name: 'Close room tools', exact: true });
    if (await peek.isVisible()) await peek.click();
    await open.click();
  }
  await expect(tool).toBeVisible();
  return tool;
}

/** A phone keeps the less used party actions behind one button. */
export async function showActions(page: Page) {
  await expect(page.locator('.house-actions')).toBeVisible();
  const more = page.getByRole('button', { name: 'More', exact: true });
  if (await more.isVisible()) await more.click();
}

/** One zoom step. A phone has no buttons for it: people pinch, and the keys do the same. */
export async function zoomStep(page: Page, way: 'in' | 'out') {
  const button = page.getByRole('button', { name: way === 'in' ? 'Zoom in' : 'Zoom out' });
  if (await button.isVisible()) await button.click();
  else await page.keyboard.press(way === 'in' ? '+' : '-');
}

/** Back to the default view, by the button this screen has. */
export async function resetView(page: Page) {
  const button = page.getByRole('button', { name: 'Fit: back to the default view' });
  if (await button.isVisible()) await button.click();
  else await page.keyboard.press('0');
}
