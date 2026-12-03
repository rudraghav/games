import { expect, test } from '@playwright/test';
import { requestAs, type RoomView } from './helpers';

test.skip(Boolean(process.env.GAMES_TEST_URL), 'Uses the local dev session.');

// House-party C9: someone who joins while a match runs can watch the public table and save
// the next seat; when the match ends they sit down. The server's seating order and the
// end of a real match are covered by backend/tests/test_late_arrivals_rooms.py.
test('a late arrival watches the table, saves the next seat, and sits down when the round ends', async ({
  browser,
  page: late,
}) => {
  const hostContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const host = await hostContext.newPage();
  let roomId: string | null = null;
  try {
    for (const who of [host, late])
      expect((await who.request.post('/api/dev-session')).status()).toBe(200);
    const created = await requestAs(host, 'rooms', 'POST', {
      name: 'Hosta',
      game_id: 'uno',
      capacity: 3,
      bots: 1,
      room_name: 'Late table',
    });
    expect(created.status()).toBe(201);
    const room = (await created.json()) as RoomView & { code: string };
    roomId = room.id;
    expect((await requestAs(host, `rooms/${room.id}/start`, 'POST')).status()).toBe(200);

    // Lata arrives mid-match: no seat, nothing of anyone's cards.
    const joined = await requestAs(late, 'rooms/join', 'POST', { invite: room.code, name: 'Lata' });
    expect(joined.status()).toBe(200);
    await late.goto(`/games/uno/rooms/${room.id}`);
    await expect(late.getByRole('heading', { name: 'You’re next in.' })).toBeVisible();
    const line = late.locator('.late-arrival [role="status"]');
    await expect(line).toHaveText(
      'This round is already underway. Save the next seat, and watch while you wait.',
    );
    // Watch now: the table everyone can see, on the same page.
    await late.getByRole('button', { name: 'Watch now' }).click();
    const table = late.locator('#late-arrival-table');
    await expect(table).toContainText('Hosta', { timeout: 15000 });
    await expect(table.locator('.screen-table, .screen-generic').first()).toBeVisible();
    await expect(late.getByRole('group', { name: 'Your hand' })).toHaveCount(0);
    await expect(late.getByRole('button', { name: 'Hide the table' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // Save me the next seat: a free seat waits for the end of the round.
    await late.getByRole('button', { name: 'Save me the next seat' }).click();
    await expect(line).toHaveText('Your seat is saved. You’ll sit down when this round ends.');
    await expect(late.getByRole('button', { name: 'Don’t save my seat' })).toBeVisible();

    // The round ends (the host puts it away): Lata is seated at the table's lobby.
    expect((await requestAs(host, `rooms/${room.id}/abandon`, 'POST')).status()).toBe(200);
    await expect(late.getByRole('heading', { name: 'You’re next in.' })).toHaveCount(0, {
      timeout: 20000,
    });
    const after = (await (await requestAs(late, `rooms/${room.id}`)).json()) as RoomView;
    expect(after.status).toBe('lobby');
    expect(after.members.find((member) => member.name === 'Lata')?.seated).toBe(true);
  } finally {
    if (roomId) {
      await requestAs(late, `rooms/${roomId}/leave`, 'POST').catch(() => undefined);
      await requestAs(host, `rooms/${roomId}/leave`, 'POST').catch(() => undefined);
    }
    await hostContext.close();
  }
});
