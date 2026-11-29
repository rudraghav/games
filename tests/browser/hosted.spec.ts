import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { openGameSetup, requestAs, roomAs, openRoomOptions } from './helpers';
import type { components } from '../../packages/api-client/src/generated/schema';
import gameCatalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };

// An explicit live check, not part of routine local runs. Four guest identities
// are reused across the catalogue to respect Supabase's anonymous signup limit.
test.skip(!process.env.GAMES_TEST_URL, 'Set the exact hosted Games testing URL.');
test.use({ trace: 'off', screenshot: 'off' });

test('personal cloud: all games, private views, revisions and a saved reading', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(600000);
  const others = await Promise.all(
    Array.from({ length: 3 }, () =>
      browser.newContext({ baseURL, viewport: { width: 390, height: 844 } }),
    ),
  );
  const players = [page, ...(await Promise.all(others.map((context) => context.newPage())))];
  let id: string | undefined;
  let lastStartAt = 0;
  async function checked(player: Page, path: string, method = 'POST', data?: unknown) {
    if (method === 'POST' && path.endsWith('/start')) {
      const delay = Math.max(0, 3300 - (Date.now() - lastStartAt));
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      lastStartAt = Date.now();
    }
    const response = await requestAs(player, path, method, data);
    expect(response.ok(), `${method} ${path.split('/').at(-1)} status ${response.status()}`).toBe(
      true,
    );
    return response.json();
  }
  try {
    if (process.env.VERCEL_OIDC_TOKEN) {
      for (const player of players)
        await player.context().route(`${new URL(baseURL!).origin}/**`, (route) =>
          route.continue({
            headers: {
              ...route.request().headers(),
              'x-vercel-trusted-oidc-idp-token': process.env.VERCEL_OIDC_TOKEN!,
            },
          }),
        );
    }
    await page.goto('/');
    await expect(page.getByRole('link', { name: /^Open / })).toHaveCount(gameCatalogue.length);
    await openGameSetup(page, 'Word Agents');
    await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Cloud Test Host');
    await openRoomOptions(page);
    await page
      .getByRole('textbox', { name: 'Room name', exact: true })
      .fill('Automated preview verification');
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    await expect(page).toHaveURL(/\/rooms\/[\da-f-]+$/, { timeout: 45000 });
    id = new URL(page.url()).pathname.split('/').at(-1)!;
    const code = await page.locator('.room-code').innerText();
    for (const [index, friend] of players.slice(1).entries()) {
      await friend.goto('/');
      await friend.getByRole('button', { name: 'Join a room', exact: true }).click();
      await friend
        .getByRole('textbox', { name: 'Your name', exact: true })
        .fill(`Cloud Test Friend ${index + 1}`);
      await friend.getByRole('textbox', { name: 'Room code', exact: true }).fill(code);
      await friend.getByRole('button', { name: 'Join the room', exact: true }).click();
      await expect(friend).toHaveURL(page.url(), { timeout: 45000 });
    }
    const identities = await Promise.all(
      players.map(async (player) => (await checked(player, 'me', 'GET')).profile.id),
    );
    const catalogue: components['schemas']['GameManifest'][] = await checked(page, 'games', 'GET');
    for (const manifest of catalogue) {
      await checked(page, `rooms/${id}/settings`, 'PUT', {
        game_id: manifest.id,
        capacity: manifest.min_players,
        settings: {},
      });
      const lobby = await roomAs(page, id);
      for (const member of lobby.members.filter((member) => member.seated)) {
        const player = players[identities.indexOf(member.id)];
        await checked(player, `rooms/${id}/heartbeat`);
        await checked(player, `rooms/${id}/ready`, 'PUT', { ready: true });
      }
      const started = await checked(page, `rooms/${id}/start`);
      expect(started.game.game_id).toBe(manifest.id);
      // Unauthenticated requests never receive the personalized projection.
      const unauthorized = await page.request.get(`/api/backend/v1/rooms/${id}`, {
        headers: process.env.VERCEL_OIDC_TOKEN
          ? {
              'x-vercel-trusted-oidc-idp-token': process.env.VERCEL_OIDC_TOKEN,
            }
          : {},
        maxRedirects: 0,
      });
      expect(unauthorized.status()).toBe(401);
      await page.reload();
      const tableRoot =
        manifest.family === 'organiser'
          ? '.santa-table'
          : manifest.id === 'tarot'
            ? '.tarot-table'
            : '.table-announcement';
      await expect(page.locator(tableRoot)).toBeVisible();
      const actor = players[identities.indexOf(started.game.current_player)];
      const view = await roomAs(actor, id);
      const options = view.game!.actions;
      const option =
        options.find((option) =>
          [
            'draw',
            'check',
            'call',
            'stand',
            'fold',
            'flip',
            'drop',
            'place',
            'take',
            'choose',
          ].includes(option.action.type),
        ) || options[0];
      expect(option).toBeTruthy();
      const action = { ...option.action };
      if (option.input === 'amount') action.amount = option.minimum ?? 0;
      if (option.input === 'cards') {
        const eligible = option.eligible_cards || [];
        action.cards = eligible.slice(0, option.maximum ?? eligible.length);
      }
      if (option.input === 'text') action.choice = 'galactic';
      const payload = {
        match_id: view.match_id,
        action_id: randomUUID(),
        expected_version: view.match_version,
        action,
      };
      const moved = await checked(actor, `rooms/${id}/actions`, 'POST', payload);
      expect(moved.match_version).toBe(view.match_version! + 1);
      const retried = await checked(actor, `rooms/${id}/actions`, 'POST', payload);
      expect(retried.match_version).toBe(moved.match_version);
      const stale = await requestAs(actor, `rooms/${id}/actions`, 'POST', {
        ...payload,
        action_id: randomUUID(),
      });
      expect(stale.status()).toBe(409);
      if (manifest.id === 'word-agents') {
        const masters = view.game!.detail.spymasters;
        if (!Array.isArray(masters)) throw new Error('Spymaster roles missing from projection.');
        const spy = players[identities.indexOf(String(masters[0]))];
        const operative =
          players[
            identities.indexOf(
              view.game!.players.find((player) => !masters.includes(player.id))!.id,
            )
          ];
        expect(
          (await roomAs(spy, id)).game!.community.every((card) => card.color !== 'unknown'),
        ).toBe(true);
        expect(
          (await roomAs(operative, id)).game!.community.every((card) => card.color === 'unknown'),
        ).toBe(true);
      }
      if (['housie', 'liars-dice', 'bluff'].includes(manifest.id)) {
        // Each seat's ticket, dice or hand reaches only that seat's own projection.
        const room = id!;
        const seated = (await roomAs(page, room)).members.filter((member) => member.seated);
        const views = await Promise.all(
          seated.map(async (member) => {
            const json = JSON.stringify(
              (await roomAs(players[identities.indexOf(member.id)], room)).game,
            );
            const game = JSON.parse(json);
            const secret =
              manifest.id === 'housie'
                ? JSON.stringify(game.detail.ticket)
                : manifest.id === 'liars-dice'
                  ? null
                  : game.hand.map((card: { id: string }) => card.id);
            return { json, game, secret };
          }),
        );
        for (const [index, view] of views.entries()) {
          for (const [other, theirs] of views.entries()) {
            if (other === index) continue;
            if (manifest.id === 'housie')
              expect(theirs.json.includes(view.secret as string)).toBe(false);
            if (manifest.id === 'bluff')
              for (const card of view.secret as string[])
                expect(theirs.json.includes(`"${card}"`)).toBe(false);
          }
          if (manifest.id === 'liars-dice' && view.game.phase === 'bidding')
            expect(view.json.match(/"dice":/g)).toHaveLength(1);
          // The call order, the roll and the deal never leave the server.
          expect(view.json).not.toMatch(/"(bag|seed|tickets|hands|stock|pile)":/);
        }
      }
      if (manifest.id === 'quiz-night') {
        // One seat has answered: everyone sees that it did, nobody sees what or the right option.
        const room = id!;
        for (const member of (await roomAs(page, room)).members.filter((m) => m.seated)) {
          const seat = await roomAs(players[identities.indexOf(member.id)], room);
          const json = JSON.stringify(seat.game);
          expect(seat.game!.phase).toBe('question');
          expect(seat.game!.detail.answered).toEqual([started.game.current_player]);
          expect(seat.game!.detail.reveal).toBeNull();
          expect(json).not.toMatch(/"(correct|picks|questions|answer)":/);
          expect(seat.game!.detail.my_answer === null).toBe(
            member.id !== started.game.current_player,
          );
        }
      }
      if (manifest.id === 'two-truths') {
        // One seat has saved a statement: only that seat's own draft holds it; the others
        // and the big screen see nobody ready, no round and no lie.
        const room = id!;
        const writer = started.game.current_player;
        for (const member of (await roomAs(page, room)).members.filter((m) => m.seated)) {
          const seat = await roomAs(players[identities.indexOf(member.id)], room);
          const json = JSON.stringify(seat);
          expect(seat.game!.phase).toBe('writing');
          expect(seat.game!.detail.round).toBeNull();
          expect(seat.game!.detail.ready).toEqual([]);
          expect(json.includes('galactic')).toBe(member.id === writer);
          expect(json).not.toMatch(/"(drafts|shuffles|votes|lie_position)":/);
        }
        const screen = await requestAs(page, `rooms/${room}/screen`);
        expect(screen.status()).toBe(200);
        const screenJson = JSON.stringify(await screen.json());
        expect(screenJson.includes('galactic')).toBe(false);
        expect(screenJson).toContain('"own":null');
      }
      if (manifest.id === 'would-you-rather') {
        // One seat has locked a pick: everyone sees that it decided, nobody sees what.
        const room = id!;
        const decided = started.game.current_player;
        for (const member of (await roomAs(page, room)).members.filter((m) => m.seated)) {
          const seat = await roomAs(players[identities.indexOf(member.id)], room);
          expect(seat.game!.phase).toBe('pick');
          expect(seat.game!.detail.submitted).toEqual([decided]);
          expect(seat.game!.detail.result).toBeNull();
          expect(seat.game!.detail.own_choice === null).toBe(member.id !== decided);
          expect(JSON.stringify(seat.game)).not.toMatch(/"(choices|predictions|picks)":/);
        }
        const screen = await requestAs(page, `rooms/${room}/screen`);
        const screenGame = (await screen.json()).game;
        expect(screenGame.detail.own_choice).toBeNull();
        expect(screenGame.detail.result).toBeNull();
      }
      if (manifest.id === 'twenty-nine') {
        // After the opening bid the others pass and the bidder sets a trump face down:
        // each hand stays in its own seat's view, and the concealed trump is in the
        // bidder's view and page only (not another seat, its page or the big screen).
        const room = id!;
        for (let step = 0; step < 4; step++) {
          const current = await roomAs(page, room);
          if (current.game!.phase !== 'bidding') break;
          const seat = players[identities.indexOf(current.game!.current_player!)];
          const own = await roomAs(seat, room);
          const skip = own.game!.actions.find((option) => option.action.type === 'skip')!;
          await checked(seat, `rooms/${room}/actions`, 'POST', {
            match_id: own.match_id,
            action_id: randomUUID(),
            expected_version: own.match_version,
            action: skip.action,
          });
        }
        const chosen = await roomAs(page, room);
        expect(chosen.game!.phase).toBe('trump');
        const bidderId = chosen.game!.detail.bidder as string;
        const bidder = players[identities.indexOf(bidderId)];
        const own = await roomAs(bidder, room);
        const trump = own.game!.actions.find((option) => option.action.type === 'choose_trump')!;
        await checked(bidder, `rooms/${room}/actions`, 'POST', {
          match_id: own.match_id,
          action_id: randomUUID(),
          expected_version: own.match_version,
          action: trump.action,
        });
        const hidden = trump.action.card!;
        const seated = (await roomAs(page, room)).members.filter((member) => member.seated);
        const views = await Promise.all(
          seated.map(async (member) => ({
            member: member.id,
            game: (await roomAs(players[identities.indexOf(member.id)], room)).game!,
          })),
        );
        for (const view of views) {
          const json = JSON.stringify(view.game);
          expect(view.game.phase).toBe('playing');
          expect(json).not.toMatch(/"(deck|hands|concealed|order)":/);
          expect(json.includes(`"${hidden}"`)).toBe(view.member === bidderId);
          for (const other of views.filter((item) => item.member !== view.member))
            for (const card of other.game.hand) expect(json.includes(`"${card.id}"`)).toBe(false);
        }
        const screen = await requestAs(page, `rooms/${room}/screen`);
        expect(JSON.stringify(await screen.json()).includes(`"${hidden}"`)).toBe(false);
        for (const member of seated) {
          const viewer = players[identities.indexOf(member.id)];
          await viewer.reload();
          await expect(viewer.locator('.trick-game')).toBeVisible();
          await expect(viewer.locator('.trick-concealed')).toHaveCount(
            member.id === bidderId ? 1 : 0,
          );
        }
      }
      if (manifest.id === 'tarot') {
        for (let pick = 0; pick < 2; pick++) {
          const current = await roomAs(actor, id);
          await checked(actor, `rooms/${id}/actions`, 'POST', {
            match_id: current.match_id,
            action_id: randomUUID(),
            expected_version: current.match_version,
            action: current.game!.actions[pick].action,
          });
        }
        if (process.env.GAMES_TEST_AI === '1') {
          const reading = await checked(actor, `rooms/${id}/reading`, 'POST', {
            match_id: moved.match_id,
            question: 'How can I bring more creativity into my week?',
          });
          expect(reading.status).toBe('complete');
          await page.reload();
          expect((await checked(actor, `rooms/${id}/reading`, 'GET')).reading).toEqual(
            reading.reading,
          );
        }
      }
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        .toBe(true);
      console.log(`Hosted ${manifest.id}: create/start/action/retry/conflict/refresh passed`);
      if ((await roomAs(page, id)).status === 'playing') await checked(page, `rooms/${id}/abandon`);
    }
    const chat = await checked(page, `rooms/${id}/chat`, 'POST', {
      body: 'Cloud verification complete.',
      kind: 'message',
    });
    expect(
      chat.messages.some(
        (message: { body: string }) => message.body === 'Cloud verification complete.',
      ),
    ).toBe(true);
    // The compact phone header intentionally hides the status label. Its title
    // still follows the live subscription; realtime.spec verifies actual frames
    // and cross-player delivery independently of that visual treatment.
    await expect(page.getByTitle('Live updates connected')).toBeAttached();
  } finally {
    if (id) {
      const current = await roomAs(page, id);
      if (current.status === 'playing') await requestAs(page, `rooms/${id}/abandon`, 'POST');
      for (const player of players) await requestAs(player, `rooms/${id}/leave`, 'POST');
    }
    await Promise.all(others.map((context) => context.close()));
  }
});
