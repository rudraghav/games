import { expect, test, type Page } from '@playwright/test';
import { midgameScenarios } from '../../apps/web/src/stories/generated/midgame-scenarios';
import {
  rummyDetails,
  skyjoDetails,
  teenPattiDetails,
  gangDetails,
} from '../../packages/api-client/src/index';
import { openGameSetup, openRoomOptions, requestAs, roomAs } from './helpers';

test.use({ reducedMotion: 'reduce', trace: 'off' });

async function scenario(page: Page, id: string) {
  test.skip(Boolean(process.env.GAMES_TEST_URL), 'Deterministic fixtures run on the local app.');
  const fixture = midgameScenarios.find((item) => item.id === id)!;
  await page.goto('/design/midgame');
  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption(fixture.game);
  await page.getByRole('combobox', { name: 'Mid-game scenario', exact: true }).selectOption(id);
  return fixture;
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('Rummy explains a legal declaration before committing and the resulting points after it', async ({
  page,
}) => {
  const fixture = midgameScenarios.find(
    (item) =>
      item.game === 'rummy' &&
      item.next.action.type === 'declare' &&
      rummyDetails(item.next.game.detail ?? {}).finish_reason === 'valid_declaration',
  )!;
  expect(fixture).toBeTruthy();
  await scenario(page, fixture.id);
  const card = fixture.room.game!.hand!.find((item) => item.id === fixture.next.action.card)!;
  // The winning card is marked before selection; its name says so.
  await page
    .getByRole('group', { name: 'Ungrouped', exact: true })
    .getByRole('button', { name: `${card.label} (discard it to declare)`, exact: true })
    .click();
  await expect(
    page.getByText(`Discarding ${card.label} leaves a valid hand. Declare to win this deal.`, {
      exact: true,
    }),
  ).toBeVisible();
  const witness = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: 'After discarding' }) });
  await witness.locator('summary').click();
  await expect(witness).toContainText('The sequence requirement is met');
  await expect(witness).toContainText('pure sequence');
  await fits(page);
  await page.getByRole('button', { name: `Declare · discard ${card.label}`, exact: true }).click();
  const ledger = page.getByRole('region', { name: 'Rummy score explanation', exact: true });
  await expect(ledger).toBeVisible();
  await expect(
    ledger.getByRole('heading', { name: 'Valid declaration', exact: true }),
  ).toBeVisible();
  await expect(ledger.getByRole('listitem')).toHaveCount(fixture.seats);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await fits(page);
});

test('Rummy warns before an invalid declaration and keeps the selection when cancelled', async ({
  page,
}) => {
  const fixture = midgameScenarios.find(
    (item) =>
      item.game === 'rummy' &&
      item.room.game!.phase === 'discard' &&
      Object.values(rummyDetails(item.room.game!.detail ?? {}).discard_analyses).some(
        (row) => !row.valid,
      ),
  )!;
  const data = rummyDetails(fixture.room.game!.detail ?? {});
  const id = Object.entries(data.discard_analyses).find(([, row]) => !row.valid)![0];
  const card = fixture.room.game!.hand!.find((item) => item.id === id)!;
  await scenario(page, fixture.id);
  // A card's name may add its role (wild joker, just drawn); it always starts with the card.
  await page
    .getByRole('group', { name: 'Ungrouped', exact: true })
    .getByRole('button', {
      name: new RegExp(`^${card.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( \\(|$)`),
    })
    .click();
  await expect(page.getByText(/Declaring now would be a false declaration/)).toBeVisible();
  await page.getByRole('button', { name: `Declare · discard ${card.label}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Declare an invalid hand?', exact: true });
  await expect(dialog).toContainText('80-point penalty');
  await dialog.getByRole('button', { name: 'Keep playing', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: `Discard ${card.label}`, exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Submitted action')).toHaveText('No action submitted');
  await fits(page);
});

test('Teen Patti names both sideshow parties and public seen status', async ({ page }) => {
  const fixture = midgameScenarios.find(
    (item) => item.game === 'teen-patti' && teenPattiDetails(item.room.game!.detail ?? {}).sideshow,
  )!;
  expect(fixture).toBeTruthy();
  await scenario(page, fixture.id);
  const data = teenPattiDetails(fixture.room.game!.detail ?? {});
  const name = (id: string) => fixture.room.members.find((member) => member.id === id)!.name;
  // The responder is addressed as "you"; both parties are also marked on their seats.
  expect(data.sideshow!.target).toBe(fixture.selfId);
  await expect(page.locator('.action-context')).toContainText(
    `${name(data.sideshow!.actor)} asks you for a sideshow`,
  );
  await expect(page.locator('.action-context')).toContainText(
    `equal hands: ${name(data.sideshow!.actor)} packs`,
  );
  await expect(
    page.locator(`.casino-seat[data-player-id="${data.sideshow!.actor}"] .casino-seat-flag`),
  ).toHaveText('Asked for sideshow');
  await expect(
    page.locator(`.casino-seat[data-player-id="${data.sideshow!.target}"] .casino-seat-flag`),
  ).toHaveText('Sideshow decision');
  for (const [id, seen] of Object.entries(data.seen)) {
    const player = fixture.room.game!.players!.find((person) => person.id === id)!;
    if (!player.folded)
      await expect(page.locator(`.casino-seat[data-player-id="${id}"] .seat`)).toContainText(
        seen ? 'Seen' : 'Blind',
      );
  }
  await fits(page);
});

test('casino docks show every choice, its cost and why a wager cannot be sent yet', async ({
  page,
}) => {
  const raise = midgameScenarios.find(
    (item) =>
      item.game === 'holdem' &&
      item.seats === 9 &&
      item.room.game!.actions!.some((option) => option.action.type === 'raise') &&
      item.room.game!.actions!.some((option) => option.action.type === 'all_in'),
  )!;
  expect(raise).toBeTruthy();
  await scenario(page, raise.id);
  const dock = page.getByRole('region', { name: 'Your actions' });
  // No inner scroll: every enabled control sits inside the dock's own box.
  expect(
    await dock.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return (
        node.scrollHeight <= node.clientHeight + 1 &&
        [...node.querySelectorAll('button:enabled, input:enabled')].every((control) => {
          const rect = control.getBoundingClientRect();
          return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
        })
      );
    }),
  ).toBe(true);
  await expect(dock.getByRole('button', { name: /^All in · \d+$/ })).toBeVisible();
  const option = raise.room.game!.actions!.find((item) => item.action.type === 'raise')!;
  await expect(dock).toContainText(`${option.minimum}–${option.maximum} chips`);
  const amount = dock.getByRole('spinbutton', { name: `${option.label} amount` });
  const commit = dock.getByRole('button', { name: option.label, exact: true });
  await amount.fill(String(option.minimum! - 1));
  await expect(dock).toContainText(`Enter at least ${option.minimum}.`);
  await expect(commit).toBeDisabled();
  await amount.fill(String(option.minimum! + 6));
  await expect(commit).toBeEnabled();
  await expect(commit).toHaveText(`${option.label} ${option.minimum! + 6}`);
  await dock.getByRole('button', { name: /^Min / }).click();
  await expect(amount).toHaveValue(String(option.minimum));
  await expect(dock.locator('.action-context')).not.toContainText(raise.room.game!.phase);
  await commit.click();
  await expect(page.getByLabel('Submitted action')).toHaveText(
    JSON.stringify({ ...option.action, amount: option.minimum }),
  );

  const split = midgameScenarios.find(
    (item) => item.game === 'blackjack' && item.next.action.type === 'split',
  )!;
  await scenario(page, split.id);
  const splitOption = split.room.game!.actions!.find((item) => item.action.type === 'split')!;
  const splitButton = dock.getByRole('button', { name: splitOption.label, exact: true });
  await expect(splitButton).toHaveText(/\+\d+$/);
  await expect(dock.locator('.action-context')).toContainText('Split adds');
  await fits(page);
});

test('casino chip previews stay local until a bet is committed', async ({ page }, info) => {
  if (info.project.use.hasTouch) await page.setViewportSize({ width: 320, height: 700 });
  const dock = page.getByRole('region', { name: 'Your actions' });
  const submitted = page.getByLabel('Submitted action');
  await scenario(page, 'holdem-2-17-2'); // The acting player has already posted two chips.
  const raise = dock.getByRole('spinbutton', { name: 'Raise to amount' });
  await raise.fill('10');
  await expect(dock).toContainText('Add 8 chips · 190 left unbet');
  await raise.fill('200');
  await expect(dock).toContainText('Add 198 chips · 0 left unbet');
  await dock.getByRole('button', { name: 'Min 4', exact: true }).click();
  await expect(dock).toContainText('Add 2 chips · 196 left unbet');
  await expect(submitted).toHaveText('No action submitted');
  await fits(page);

  await scenario(page, 'blackjack-7-31-2');
  const presets = dock.getByRole('group', { name: 'Place bet amounts' }).getByRole('button');
  if (info.project.use.hasTouch) {
    const boxes = await presets.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { top, height, width } = button.getBoundingClientRect();
        return { top, height, width };
      }),
    );
    expect(new Set(boxes.map((box) => box.top)).size).toBe(1);
    expect(boxes.every((box) => box.width >= 44 && box.height >= 44)).toBe(true);
  }
  await dock.getByRole('button', { name: '20', exact: true }).click();
  await expect(dock).toContainText('Add 20 chips · 180 left unbet');
  const amount = dock.getByRole('spinbutton', { name: 'Place bet amount' });
  await amount.fill('21');
  await expect(dock).toContainText('Use an even amount.');
  await expect(dock.getByText(/left unbet/)).toHaveCount(0);
  await amount.fill('50');
  await expect(submitted).toHaveText('No action submitted');
  await expect(dock).toContainText('Add 50 chips · 150 left unbet');
  await dock.getByRole('button', { name: 'Place bet', exact: true }).click();
  expect(JSON.parse((await submitted.textContent())!)).toMatchObject({ type: 'bet', amount: 50 });

  await scenario(page, 'teen-patti-2-17-3');
  const direct = dock.getByRole('button', { name: 'Blind bet 2 chips', exact: true });
  if (info.project.use.hasTouch) {
    const first = dock.getByRole('button', { name: 'Blind bet 1 chip', exact: true });
    expect((await first.boundingBox())!.y).toBe((await direct.boundingBox())!.y);
  }
  await expect(direct).toHaveAccessibleDescription('197 left unbet');
  await expect(dock).toContainText('Looking ends blind play. Your seen bet would cost 2–4 chips');
  await expect(dock.getByRole('button', { name: 'See my cards' })).toHaveAccessibleDescription(
    /2–4 chips/,
  );
  await fits(page);
  await direct.click();
  expect(JSON.parse((await submitted.textContent())!)).toMatchObject({ type: 'bet', amount: 2 });
});

test('Skyjo exposes remaining final turns and the settled round calculation', async ({ page }) => {
  const closing = midgameScenarios.find(
    (item) => item.game === 'skyjo' && skyjoDetails(item.room.game!.detail ?? {}).remaining.length,
  )!;
  await scenario(page, closing.id);
  await expect(page.getByRole('region', { name: 'Final turns', exact: true })).toContainText(
    'Final turns:',
  );
  const review = midgameScenarios.find(
    (item) =>
      item.game === 'skyjo' &&
      Object.keys(skyjoDetails(item.room.game!.detail ?? {}).round_ledger).length,
  )!;
  await scenario(page, review.id);
  const ledger = page.getByRole('region', { name: 'Skyjo round score explanation', exact: true });
  await expect(ledger.getByRole('listitem')).toHaveCount(review.seats);
  await expect(ledger).toContainText(/removed columns/i);
  await fits(page);
});

test('Gang switches privacy copy after reveal and explains the public hand order', async ({
  page,
}) => {
  const fixture = midgameScenarios.find(
    (item) =>
      item.game === 'the-gang' && gangDetails(item.room.game!.detail ?? {}).declared_order.length,
  )!;
  await scenario(page, fixture.id);
  await expect(
    page.getByText('These cards are now visible to the crew.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Only you can see these cards.', { exact: true })).toHaveCount(0);
  // The verdict comes first, then every hand in red-chip order with its comparison.
  await expect(page.getByRole('region', { name: 'Heist ranking explanation' })).toContainText(
    /Vault cracked|Alarm: hands out of order/,
  );
  await expect(
    page
      .getByRole('list', { name: 'Hands by red chip, weakest first', exact: true })
      .getByRole('listitem'),
  ).toHaveCount(fixture.seats);
  await page.getByText('Best five cards', { exact: true }).first().click();
  await expect(page.locator('.gang-revealed details[open] .playing-card')).toHaveCount(5);
  await fits(page);
});

test('a natural Blackjack round shows a saved per-hand ledger after refresh', async ({ page }) => {
  test.skip(
    Boolean(process.env.GAMES_TEST_URL) && process.env.GAMES_TEST_CASINO_SAVED !== '1',
    'Enable the saved Blackjack round explicitly for a hosted test.',
  );
  let id: string | undefined;
  try {
    await page.goto('/');
    await openGameSetup(page, 'Blackjack');
    await page
      .getByRole('textbox', { name: 'Your name', exact: true })
      .fill('Casino explanation QA');
    await openRoomOptions(page);
    await page.getByRole('combobox', { name: 'Seats', exact: true }).selectOption('1');
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/);
    id = new URL(page.url()).pathname.split('/').at(-1)!;
    const initial = await roomAs(page, id);
    if (initial.status === 'lobby') {
      await expect(page.getByRole('button', { name: /You’re ready/ })).toBeVisible();
      await page.getByRole('button', { name: 'Start game', exact: true }).click();
    }
    const dock = page.getByRole('region', { name: 'Your actions' });
    const quickBet = dock.getByRole('button', { name: '20', exact: true });
    await expect(quickBet).toBeEnabled();
    const betVersion = (await roomAs(page, id)).match_version;
    await quickBet.click();
    await expect(dock).toContainText('Add 20 chips · 180 left unbet');
    await page.reload();
    await expect(dock.getByRole('spinbutton', { name: 'Place bet amount' })).toHaveValue('20');
    await expect(dock).toContainText('Add 20 chips · 180 left unbet');
    expect((await roomAs(page, id)).match_version).toBe(betVersion);
    await page.getByRole('button', { name: 'Place bet', exact: true }).click();
    for (let step = 0; step < 5; step++) {
      const room = await roomAs(page, id);
      if (room.status === 'finished') break;
      if (room.game!.phase === 'insurance')
        await page.getByRole('button', { name: 'No insurance', exact: true }).click();
      else if (room.game!.phase === 'playing') {
        const hitPreview = page.locator('.blackjack-hit-preview');
        await hitPreview.locator('summary').click();
        await expect(hitPreview.getByText(/chance of busting/)).toBeVisible();
        expect((await roomAs(page, id)).match_version).toBe(room.match_version);
        await hitPreview.locator('summary').click();
        await page.getByRole('button', { name: 'Stand', exact: true }).click();
      }
      await expect
        .poll(async () => (await roomAs(page, id!)).match_version)
        .toBeGreaterThan(room.match_version!);
    }
    await expect.poll(async () => (await roomAs(page, id!)).status).toBe('finished');
    const ledger = page.getByRole('region', { name: 'Blackjack settlement', exact: true });
    await expect(ledger).toContainText('Hand 1:');
    await expect(ledger).toContainText('Insurance: 0 wagered');
    const text = await ledger.innerText();
    await page.reload();
    await expect(ledger).toHaveText(text, { useInnerText: true });
    await fits(page);
  } finally {
    if (id) {
      const room = await roomAs(page, id);
      if (room.status === 'playing')
        expect((await requestAs(page, `rooms/${id}/abandon`, 'POST')).ok()).toBe(true);
      expect((await requestAs(page, `rooms/${id}/leave`, 'POST')).ok()).toBe(true);
      expect((await requestAs(page, `rooms/${id}`)).status()).toBe(404);
    }
  }
});
