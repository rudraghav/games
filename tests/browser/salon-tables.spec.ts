import { expect, test, type Page } from '@playwright/test';
import catalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };
import {
  attachPreviewAccess,
  entryAction,
  hideDevIndicator,
  requestAs,
  roomAs,
  type RoomView,
} from './helpers';

/*
 * The Persian salon look (apps/web/src/games/table-themes.ts, salon-table.css) on the
 * three salon tables at phone and desktop widths, the earned card back winning over the
 * Persian one, and an ordinary felt table (Uno) left as it was. SALON_SHOTS=<dir> also
 * saves the craft-check screenshots there.
 */
test.use({ trace: 'off', screenshot: 'only-on-failure', reducedMotion: 'reduce' });

const salon = [
  { game: 'teen-patti', bots: 5 },
  { game: 'rummy', bots: 3 },
  { game: 'bluff', bots: 3 },
] as const;
const sizes = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];
const PERSIAN = 'persian-salon-v1/card-back.webp';

async function botTable(page: Page, game: string, bots: number) {
  await attachPreviewAccess(page);
  await page.goto(`/games/${game}`);
  const manifest = catalogue.find((entry) => entry.id === game)!;
  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith(`/games/${game}/play`),
  );
  await page.getByRole('button', { name: entryAction(manifest), exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Play with bots', exact: true });
  await dialog.getByRole('combobox').selectOption({ label: `${bots} bots` });
  await dialog.getByRole('button', { name: 'Start game', exact: true }).click();
  const response = await created;
  expect(response.ok()).toBe(true);
  const room = (await response.json()) as RoomView;
  await expect(page.locator('.room-table-frame')).toBeVisible();
  await hideDevIndicator(page);
  return room;
}

async function close(page: Page, room: RoomView) {
  if ((await roomAs(page, room.id)).status === 'playing')
    expect((await requestAs(page, `rooms/${room.id}/abandon`, 'POST')).ok()).toBe(true);
  expect((await requestAs(page, `rooms/${room.id}/leave`, 'POST')).ok()).toBe(true);
}

/** One legal move by the viewer, so the table is mid-game: a blind bet, a draw, a play. */
async function playOnce(page: Page, id: string) {
  let view: RoomView | undefined;
  await expect
    .poll(
      async () => {
        view = await roomAs(page, id);
        return Boolean(view.game?.actions.length);
      },
      { timeout: 45000 },
    )
    .toBe(true);
  const options = view!.game!.actions;
  const pick =
    options.find((option) => option.action.type === 'bet') ??
    options.find((option) => option.action.type === 'draw_stock') ??
    options.find((option) => option.action.type === 'play')!;
  const action = { ...pick.action };
  if (action.type === 'bet') action.amount = pick.minimum ?? 1;
  if (action.type === 'play') action.cards = (pick.eligible_cards ?? []).slice(0, 1);
  const response = await requestAs(page, `rooms/${id}/actions`, 'POST', {
    match_id: view!.match_id,
    expected_version: view!.match_version,
    action_id: crypto.randomUUID(),
    action,
  });
  expect(response.status()).toBeLessThan(300);
}

/** What the salon draws at this size: every check the spec makes, as data. */
async function salonReport(page: Page) {
  return page.evaluate((persian) => {
    const frame = document.querySelector('.room-table-frame')!;
    const box = (node: Element) => node.getBoundingClientRect();
    const shown = (node: Element) =>
      (node as HTMLElement).checkVisibility() && box(node).width > 0 && box(node).height > 0;
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const decor = [...frame.querySelectorAll('.table-decor > [data-decor]')].filter(shown);
    // Props never sit under anything a player reads or uses. Diwans are seating: seats and
    // their cards rest on them, but nothing else does.
    const everything =
      '.playing-card, .seat, .seat-bet, button, select, input, .pot, .casino-felt-head, .casino-table-meta, .card-pile, .bluff-claim, .bluff-aside, .bluff-plays, .table-detail, .private-hand, [data-room-pin], .player-strip-seat, h2, h3';
    const notSeating =
      'button, select, input, .pot, .casino-felt-head, .card-pile, .bluff-claim, .bluff-aside, .bluff-plays, .table-detail, .private-hand, [data-room-pin]';
    const covered = decor.flatMap((piece) => {
      const kind = piece.getAttribute('data-decor')!;
      const guard = kind === 'diwan' ? notSeating : everything;
      return [...document.querySelectorAll(guard)]
        .filter(shown)
        .filter((node) => overlap(box(piece), box(node)))
        .filter((node) => !(kind === 'diwan' && node.closest('.casino-seat')))
        .map((node) => {
          const [a, b] = [box(piece), box(node)].map(
            (r) =>
              `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`,
          );
          return `${kind} (${a}) over ${node.className || node.tagName} (${b})`;
        });
    });
    const backs = [
      ...frame.querySelectorAll('.playing-card--back:not(.playing-card--empty) .card-back-pattern'),
    ].filter(shown);
    const seats = [...frame.querySelectorAll('.player-strip-seat, .casino-seat-surface')].filter(
      shown,
    );
    const carpet = [...frame.querySelectorAll('.felt-table, .casino-felt, .bluff-felt')].filter(
      shown,
    );
    return {
      theme: frame.getAttribute('data-table-theme'),
      cardBack: document.querySelector('.room-page')?.getAttribute('data-card-back') ?? null,
      sideways: document.documentElement.scrollWidth - innerWidth,
      decor: decor.map((piece) => piece.getAttribute('data-decor')),
      covered,
      backs: backs.map((node) => getComputedStyle(node).backgroundImage.includes(persian)),
      backColour: backs[0] ? getComputedStyle(backs[0]).backgroundColor : null,
      faces: [...frame.querySelectorAll('.playing-card--standard:not(.playing-card--back) image')]
        .filter((node) => shown(node.closest('.playing-card')!))
        .map((node) => node.getAttribute('href')?.includes('persian-salon-v1/cards/standard/')),
      chips: [...frame.querySelectorAll('[data-chip] > .token-art')]
        .filter(shown)
        .map((node) => /persian-salon-v1\/chip/.test(getComputedStyle(node).backgroundImage)),
      cushions: seats.map(
        (seat) =>
          /cushion-[a-z-]+\.webp/.exec(getComputedStyle(seat, '::after').borderImageSource)?.[0] ??
          null,
      ),
      carpet: carpet.map((node) =>
        getComputedStyle(node).borderImageSource.includes('carpet.webp'),
      ),
      decorAria: [...frame.querySelectorAll('.table-decor')].every(
        (node) => node.getAttribute('aria-hidden') === 'true',
      ),
      targets: [...frame.querySelectorAll('button:not(:disabled)')]
        .filter(shown)
        .filter((node) => !node.closest('.playing-card, .card-hand'))
        .filter((node) => box(node).height < 43.5 || box(node).width < 43.5)
        .map((node) => node.getAttribute('aria-label') || node.textContent?.trim()),
    };
  }, PERSIAN);
}

/**
 * Bluff's face-down pile, once one is on the table. A bot may already have called the
 * viewer's play, so its cards are face up, or every bot passed and the pile was set aside.
 * Then the table can wait on the viewer: press Continue after the reveal, or play one card
 * to start the next round.
 */
async function faceDownPile(page: Page, id: string) {
  const started = Date.now();
  for (;;) {
    const { backs } = await salonReport(page);
    if (backs.length) return backs;
    expect(Date.now() - started, 'A face-down pile within 45 seconds').toBeLessThan(45000);
    const view = await roomAs(page, id);
    if (!view.game?.actions.length) {
      await page.waitForTimeout(400);
      continue;
    }
    if (view.game.actions.some((option) => option.action.type === 'continue'))
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
    else await playOnce(page, id);
    await expect
      .poll(async () => (await roomAs(page, id)).match_version, { timeout: 15000 })
      .not.toBe(view.match_version);
  }
}

for (const { game, bots } of salon) {
  test(`${game} sits in the Persian salon at phone and desktop widths`, async ({ page }) => {
    test.setTimeout(150000);
    const room = await botTable(page, game, bots);
    try {
      await playOnce(page, room.id);
      const widths =
        test.info().project.name === 'phone' ? sizes.filter((size) => size.width < 800) : sizes;
      let sawBacks = false;
      for (const size of widths) {
        await page.setViewportSize(size);
        await expect(page.locator('.room-table-frame')).toHaveAttribute(
          'data-table-theme',
          'salon',
        );
        await expect(page.locator('.room-page')).toHaveAttribute('data-card-back', 'salon-persian');
        // Pinning and the strip settle on the next frame after a resize.
        await expect.poll(async () => (await salonReport(page)).sideways).toBeLessThanOrEqual(0);
        const report = await salonReport(page);
        const at = `${game} at ${size.width}`;
        expect(report.covered, at).toEqual([]);
        expect(report.decorAria, at).toBe(true);
        expect(report.carpet.length, at).toBeGreaterThan(0);
        expect(report.carpet.every(Boolean), at).toBe(true);
        // Bluff's pile is face down only while it holds cards; a called bluff turns it up.
        if (game !== 'bluff' || report.backs.length) {
          expect(report.backs.length, `${at}: face-down cards`).toBeGreaterThan(0);
          sawBacks = true;
        }
        expect(report.backs.every(Boolean), `${at}: Persian backs`).toBe(true);
        // Face-up standard cards wear the salon deck; the viewer's own hand is face up in
        // Rummy and Bluff (Teen Patti starts blind).
        if (game !== 'teen-patti') expect(report.faces.length, `${at}: faces`).toBeGreaterThan(0);
        expect(report.faces.every(Boolean), `${at}: salon faces`).toBe(true);
        if (game === 'teen-patti') {
          expect(report.chips.length, `${at}: chips`).toBeGreaterThan(0);
          expect(report.chips.every(Boolean), `${at}: salon chips`).toBe(true);
        }
        expect(report.cushions.length, at).toBeGreaterThan(1);
        expect(report.cushions.every(Boolean), `${at}: a cushion under every seat`).toBe(true);
        expect(new Set(report.cushions).size, at).toBe(Math.min(4, report.cushions.length));
        expect(report.targets, `${at}: 44px targets`).toEqual([]);
        if (size.width < 800) expect(report.decor, `${at}: no props on phones`).toEqual([]);
        else {
          expect(report.decor, at).toEqual(expect.arrayContaining(['diwan', 'lamp', 'tray']));
        }
        // The legal moves stay on screen, pinned.
        await expect(page.locator('.room-table-frame [data-room-pin]').first()).toBeInViewport();
        const shots = process.env.SALON_SHOTS;
        if (shots) {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: `${shots}/${game}-${size.width}.png` });
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await page.screenshot({ path: `${shots}/${game}-${size.width}-end.png` });
          await page.evaluate(() => window.scrollTo(0, 0));
        }
      }
      if (!sawBacks) {
        // Bluff showed no face-down pile at any size: get one, then check its backs.
        const backs = await faceDownPile(page, room.id);
        expect(backs.every(Boolean), 'Persian backs on the pile').toBe(true);
      }
    } finally {
      await close(page, room);
    }
  });
}

test('an earned card back wins over the Persian back at a salon table', async ({ page }) => {
  test.setTimeout(90000);
  // Only this viewer's own profile says they wear the midnight back.
  await page.route('**/api/backend/v1/me', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.profile) body.profile.card_back = 'back-midnight';
    await route.fulfill({ response, json: body });
  });
  const room = await botTable(page, 'teen-patti', 2);
  try {
    await expect(page.locator('.room-page')).toHaveAttribute('data-card-back', 'back-midnight');
    await expect(page.locator('.room-table-frame')).toHaveAttribute('data-table-theme', 'salon');
    await expect.poll(async () => (await salonReport(page)).backs.length).toBeGreaterThan(0);
    const report = await salonReport(page);
    expect(report.backs.some(Boolean)).toBe(false);
    expect(report.backColour).toBe('rgb(29, 37, 71)');
    // Still the salon: carpet and cushions stay.
    expect(report.carpet.every(Boolean)).toBe(true);
    expect(report.cushions.every(Boolean)).toBe(true);
  } finally {
    await close(page, room);
  }
});

test('a table outside the salon keeps its felt and standard back', async ({ page }) => {
  test.setTimeout(90000);
  const room = await botTable(page, 'uno', 3);
  try {
    await expect(page.locator('.room-table-frame')).not.toHaveAttribute('data-table-theme', /.*/);
    await expect(page.locator('.room-page')).not.toHaveAttribute('data-card-back', /.*/);
    await expect.poll(async () => (await salonReport(page)).backs.length).toBeGreaterThan(0);
    const report = await salonReport(page);
    expect(report.backs.some(Boolean)).toBe(false);
    expect(report.decor).toEqual([]);
    expect(report.faces.some(Boolean)).toBe(false);
    expect(report.cushions.every((cushion) => cushion === null)).toBe(true);
    const felt = await page
      .locator('.room-table-frame .felt-table')
      .first()
      .evaluate((node) => [
        getComputedStyle(node).backgroundImage,
        getComputedStyle(node).borderImageSource,
      ]);
    expect(felt[0]).toContain('table-surfaces-v1.webp');
    expect(felt[1]).toBe('none');
    const requested = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => name.includes('persian-salon-v1')),
    );
    expect(requested).toEqual([]);
  } finally {
    await close(page, room);
  }
});
