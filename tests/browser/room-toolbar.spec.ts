import { expect, test, type Locator, type Page } from '@playwright/test';
import catalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };
import {
  attachPreviewAccess,
  entryAction,
  hideDevIndicator,
  requestAs,
  roomAs,
  roomTool,
  startBotTable,
  type RoomView,
} from './helpers';

test.use({ trace: 'off', screenshot: 'only-on-failure', reducedMotion: 'reduce' });

const sizes = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

/** The room's tools, the name each button has while folded and its panel's title. */
const tools = [
  { name: 'Rules & tutorial', open: 'Rules & tutorial', title: 'How to play Uno' },
  { name: 'Open chat', open: 'Close chat', title: 'Chat' },
  { name: 'Open game activity', open: 'Close game activity', title: 'Game activity' },
  { name: 'Invite friends', open: 'Invite friends', title: 'Invite friends' },
  { name: 'Room options', open: 'Room options', title: 'Your room' },
];

async function botTable(page: Page, game: string) {
  await attachPreviewAccess(page);
  await page.goto(`/games/${game}`);
  const manifest = catalogue.find((entry) => entry.id === game)!;
  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith(`/games/${game}/play`),
  );
  await page.getByRole('button', { name: entryAction(manifest), exact: true }).click();
  if (manifest.bots_supported && manifest.min_players < manifest.max_players)
    await startBotTable(page);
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

/** Every pinned part of the viewer's area is wholly on screen and clear of the sheet. */
async function dockInView(page: Page) {
  const parts = page.locator('.room-table-frame [data-room-pin]');
  await expect.poll(() => parts.count()).toBeGreaterThan(0);
  // Pinning settles on the next frame after a panel opens or the window resizes.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheet = document.querySelector('.room-tools[data-layout="sheet"]');
        const floor = sheet?.getBoundingClientRect().height
          ? sheet.getBoundingClientRect().top
          : innerHeight;
        return [...document.querySelectorAll('.room-table-frame [data-room-pin]')].every((part) => {
          const box = part.getBoundingClientRect();
          return box.top >= -1 && box.bottom <= floor + 1;
        });
      }),
    )
    .toBe(true);
}

async function fitsWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

/** Escape folds the panel: back to the toolbar on wide screens, the peek bar on phones. */
async function minimiseWithEscape(page: Page, panel: Locator, tool: string, rail: boolean) {
  await panel.getByRole('button', { name: 'Minimise panel', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  if (rail)
    await expect(
      page.getByRole('toolbar', { name: 'Room tools' }).getByRole('button', { name: tool }),
    ).toBeFocused();
  else await expect(page.getByRole('button', { name: /^Expand / })).toBeFocused();
}

test('room tools open, fold, widen and remember their state while the dock stays in view', async ({
  page,
}, info) => {
  test.setTimeout(300000);
  const room = await botTable(page, 'uno');
  try {
    for (const size of sizes) {
      await page.setViewportSize(size);
      const rail = size.width >= 1100;
      const toolbar = page.getByRole('toolbar', { name: 'Room tools', exact: true });
      await expect(page.locator('.room-tools')).toHaveAttribute(
        'data-layout',
        rail ? 'rail' : 'sheet',
      );
      if (rail) {
        await expect(toolbar).toBeVisible();
        await expect(toolbar).toHaveAttribute('aria-orientation', 'vertical');
        await expect(page.getByRole('button', { name: 'Room tools', exact: true })).toHaveCount(0);
        await expect(page.locator('.room-tools-status').getByTitle(/./)).toBeVisible();
      } else {
        // Phones and tablets: Back, the title and one button in the header.
        await expect(toolbar).toBeHidden();
        const header = page.locator('.room-header');
        await expect(header.getByRole('link', { name: 'Back to Uno', exact: true })).toBeVisible();
        await expect(header.getByRole('button').filter({ visible: true })).toHaveCount(1);
      }
      for (const tool of tools) {
        const button = await roomTool(page, tool.name);
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await button.click();
        const panel = page.getByRole('dialog', { name: tool.title, exact: true });
        await expect(panel).toBeVisible();
        await expect(toolbar.getByRole('button', { name: tool.open, exact: true })).toHaveAttribute(
          'aria-expanded',
          'true',
        );
        await dockInView(page);
        await fitsWidth(page);
        if (tool.name === 'Open chat') {
          await page.screenshot({ path: info.outputPath(`chat-${size.width}.png`) });
          if (rail) {
            const table = page.locator('.room-table-frame');
            const before = (await table.boundingBox())!.width;
            await panel.getByRole('button', { name: 'Maximise panel', exact: true }).click();
            await expect(page.locator('.room-tools')).toHaveAttribute('data-maximised', 'true');
            await expect.poll(async () => (await table.boundingBox())!.width).toBeLessThan(before);
            const panelBox = (await panel.boundingBox())!;
            const tableBox = (await table.boundingBox())!;
            // The table reflows beside the panel; nothing sits under it.
            expect(tableBox.x + tableBox.width).toBeLessThanOrEqual(panelBox.x + 1);
            await dockInView(page);
            await fitsWidth(page);
            await panel.getByRole('button', { name: 'Restore panel', exact: true }).click();
            await expect(page.locator('.room-tools')).not.toHaveAttribute('data-maximised');
          } else {
            await expect(
              panel.getByRole('button', { name: 'Maximise panel', exact: true }),
            ).toHaveCount(0);
          }
        }
        await minimiseWithEscape(page, panel, tool.name, rail);
        await dockInView(page);
        if (!rail) {
          // The peek bar names the folded panel; closing it gives the screen back.
          const peek = page.locator('.room-tools-peek');
          await expect(peek).toContainText(tool.title);
          await peek.getByRole('button', { name: 'Close room tools', exact: true }).click();
          await expect(page.locator('.room-tools')).toHaveAttribute('data-sheet', 'closed');
        }
      }
    }

    // The toolbar is one tab stop with arrow-key movement between tools.
    await page.setViewportSize({ width: 1280, height: 800 });
    const rules = page.getByRole('button', { name: 'Rules & tutorial', exact: true });
    await rules.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('button', { name: 'Open chat', exact: true })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('link', { name: 'Open big screen', exact: true })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(rules).toBeFocused();

    // Open, widened and folded states survive a reload of this tab.
    await (await roomTool(page, 'Open chat')).click();
    await page
      .getByRole('dialog', { name: 'Chat' })
      .getByRole('button', { name: 'Maximise panel' })
      .click();
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Chat', exact: true })).toBeVisible();
    await expect(page.locator('.room-tools')).toHaveAttribute('data-maximised', 'true');
    // Reduced motion: the panel appears without sliding.
    expect(
      await page
        .locator('.room-tools-panel')
        .evaluate((node) => getComputedStyle(node).animationName),
    ).toBe('none');
    await page
      .getByRole('dialog', { name: 'Chat' })
      .getByRole('button', { name: 'Minimise panel' })
      .click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.locator('.room-tools')).toHaveAttribute('data-sheet', 'peek');
    await page.getByRole('button', { name: /^Expand Chat/ }).click();
    await expect(page.getByRole('dialog', { name: 'Chat', exact: true })).toBeVisible();
    await dockInView(page);
    // Screen-reader order: header, table, then the toolbar and its panel.
    expect(
      await page.evaluate(() => {
        const order = ['.room-header', '.room-table-frame', '#room-tools'].map((selector) =>
          document.querySelector(selector),
        );
        return order.every(
          (node, index) =>
            index === 0 ||
            Boolean(
              order[index - 1]!.compareDocumentPosition(node!) & Node.DOCUMENT_POSITION_FOLLOWING,
            ),
        );
      }),
    ).toBe(true);
  } finally {
    await close(page, room);
  }
});

for (const game of ['quiz-night', 'housie', 'deal', 'liars-dice', 'holdem']) {
  test(`${game} keeps the viewer's own pieces and moves pinned with a panel open`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const room = await botTable(page, game);
    try {
      for (const size of [sizes[1], sizes[3]]) {
        await page.setViewportSize(size);
        await expect(page.locator('.room-tools')).toHaveAttribute(
          'data-layout',
          size.width >= 1100 ? 'rail' : 'sheet',
        );
        await (await roomTool(page, /^Rules|^Game rules/)).click();
        await expect(page.locator('.room-tools-panel')).toBeVisible();
        await dockInView(page);
        await fitsWidth(page);
        await page.keyboard.press('Escape');
        await expect(page.locator('.room-tools-panel')).toHaveCount(0);
        // Scrolled to the end of a long table, the pinned parts are still on screen.
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await dockInView(page);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    } finally {
      await close(page, room);
    }
  });
}

/*
 * On a phone the pinned stack sits where it fits without hiding what it pins or what
 * the table shows: a pinned hand keeps its heading, the dock leaves Rummy's cut card
 * (the wild rank) visible, labels are whole, and Bluff's rank picker is never under
 * its own Play bar. Each size reloads so the stack settles as it does when a turn starts.
 */
for (const game of ['rummy', 'bluff']) {
  test(`${game} pins the viewer's moves without covering the hand's heading, the key card or a choice`, async ({
    page,
  }) => {
    test.setTimeout(150000);
    const room = await botTable(page, game);
    try {
      const turn = game === 'rummy' ? 'draw_stock' : 'play';
      await expect
        .poll(
          async () =>
            Boolean(
              (await roomAs(page, room.id)).game?.actions.some(
                (option) => option.action.type === turn,
              ),
            ),
          { timeout: 90000 },
        )
        .toBe(true);
      for (const size of [sizes[0], sizes[1]]) {
        await page.setViewportSize(size);
        await page.reload();
        await expect(
          page.locator('.room-table-frame [data-decision-actions], .rummy-dock'),
        ).not.toHaveCount(0);
        // The viewer sits first, so the first turn starts a round and names its rank.
        if (game === 'bluff') await expect(page.locator('.bluff-rank')).toHaveCount(13);
        await dockInView(page);
        await fitsWidth(page);
        const faults = await page.evaluate(() => {
          const box = (node: Element) => node.getBoundingClientRect();
          const shown = (node: Element) =>
            (node as HTMLElement).checkVisibility() && box(node).height > 0;
          const overlap = (a: DOMRect, b: DOMRect) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          const pins = [...document.querySelectorAll('.room-table-frame [data-room-pin]')];
          const under = (node: Element) =>
            pins.some((pin) => !pin.contains(node) && overlap(box(pin), box(node)));
          const found: string[] = [];
          // A pinned hand's heading is pinned with it, never under it.
          for (const pin of pins)
            if (pin.querySelector('.playing-card'))
              for (const heading of document.querySelectorAll(
                '.room-table-frame :is(.bluff-heading, .hand-heading) :is(h2, h3)',
              ))
                if (under(heading)) found.push(`heading “${heading.textContent}” covered`);
          // Pinned parts never sit over one another.
          pins.forEach((pin, index) =>
            pins
              .slice(index + 1)
              .filter((other) => !pin.contains(other) && !other.contains(pin))
              .forEach((other) => {
                if (overlap(box(pin), box(other))) found.push('pinned parts overlap');
              }),
          );
          // No empty band: a pinned dock's first words or controls start at its top.
          for (const dock of document.querySelectorAll(
            '.room-table-frame .decision-dock[data-room-pin]',
          )) {
            const style = getComputedStyle(dock);
            const top =
              box(dock).top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop);
            const first = Math.min(
              ...[...dock.querySelectorAll('p, span, strong, button, svg')]
                .filter((node) =>
                  (node as HTMLElement).checkVisibility({ visibilityProperty: true }),
                )
                .map((node) => box(node).top),
            );
            if (first - top > 16) found.push(`empty band of ${Math.round(first - top)}px`);
          }
          // The cut card that names the wild rank stays above the dock.
          for (const card of document.querySelectorAll('.rummy-wild-card'))
            if (under(card)) found.push('cut card covered');
          // Labels are whole: no clipped text and no trailing ellipsis.
          for (const button of document.querySelectorAll(
            '.room-table-frame [data-room-pin] button',
          ))
            if (
              shown(button) &&
              ((button as HTMLElement).scrollWidth > (button as HTMLElement).clientWidth + 1 ||
                /…$/.test((button as HTMLElement).innerText.trim()))
            )
              found.push(`label “${(button as HTMLElement).innerText}” cut`);
          // Every rank is on screen and clear of the Play bar.
          const bar = document.querySelector('.bluff-actions');
          for (const rank of document.querySelectorAll('.bluff-rank')) {
            const r = box(rank);
            if (r.top < 0 || r.bottom > innerHeight + 1 || (bar && overlap(box(bar), r)))
              found.push(`rank ${rank.textContent} hidden`);
          }
          return found;
        });
        expect(faults, `${size.width}×${size.height}`).toEqual([]);
      }
    } finally {
      await close(page, room);
    }
  });
}
