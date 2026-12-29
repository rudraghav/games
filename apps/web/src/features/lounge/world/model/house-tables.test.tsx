import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { mapHouseTable, type HouseTableView } from '@games/api-client/house-party';
import PartyGame from '../commons-games/PartyGame';
import { start, takeShot } from '../commons-games/rules';
import { HouseSession, tableLine, type HouseDoor } from './house-tables';

const [me, mira, tara] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
const people = [
  { id: me, name: 'Ravi' },
  { id: mira, name: 'Mira' },
  { id: tara, name: 'Tara' },
];
function table(over: Partial<HouseTableView> = {}): HouseTableView {
  const match = start('flip');
  return {
    table: 'flip',
    seats: [me, mira],
    queue: [],
    round: 1,
    scores: match.scores,
    turn: match.turn,
    over: false,
    match,
    shot: null,
    idle: false,
    ...over,
  };
}
const alone = (who: string, round = 1) =>
  table({ seats: [who, null], match: null, turn: null, round });
const party = (view: HouseTableView | null, open = false) => ({
  house: view ? [view] : [],
  houseTable: open ? view : null,
});
const draw = (session: HouseSession) =>
  renderToStaticMarkup(
    <PartyGame game="flip" session={session} people={people} onExit={() => undefined} />,
  ).replace(/<svg[\s\S]*?<\/svg>/g, '');

describe('the house tables at a party', () => {
  it('asks you to play once, and tells you when your turn in the line comes', async () => {
    const door = vi.fn<HouseDoor>(async () => table());
    const session = new HouseSession(me, door);
    expect(session.accept(party(alone(mira)), 1, people)).toEqual({
      message: 'Mira wants a game of flip cup.',
      play: 'flip',
    });
    expect(session.accept(party(alone(mira)), 2, people)).toBeUndefined();
    // Two others start a game. That is not a request.
    expect(
      session.accept(party(table({ seats: [mira, tara], queue: [me], round: 2 })), 3, people),
    ).toBeUndefined();
    expect(session.accept(party(table({ round: 3 })), 4, people)?.message).toBe(
      'You’re up at flip cup.',
    );
    // Claiming the seat starts the clock, exactly once.
    expect(door.mock.calls).toEqual([['flip', { action: 'sit' }]]);
  });

  it('keeps an old pulse from undoing a throw', async () => {
    const after = { ...table(), match: { ...start('flip'), turns: 1, turn: 1 as const } };
    const session = new HouseSession(me, async () => after);
    session.look('flip');
    session.accept(party(table(), true), 0, people);
    await session.act('flip', { action: 'sit' });
    const sent = performance.now();
    const throwing = session.act('flip', {
      action: 'shoot',
      round: 1,
      turns: 0,
      aim: { x: 1, y: 1 },
      force: 0.5,
    });
    session.accept(party(table(), true), performance.now(), people);
    await throwing;
    session.accept(party(table(), true), sent, people);
    expect(session.snapshot().table?.match?.turns).toBe(1);
    session.accept(party(null), performance.now() + 1, people);
    expect(session.snapshot().table).toBeNull();
  });

  it('asks before leaving a game, and always stands up after it', async () => {
    let answer: (view: HouseTableView | null) => void = () => undefined;
    const door = vi.fn<HouseDoor>(() => new Promise((done) => (answer = done)));
    const session = new HouseSession(me, door);
    session.look('flip');
    session.accept(party(table(), true), 1, people);
    // Leaving waits for the answer that is still on its way.
    expect(session.exit()).toBe(false);
    expect(draw(session)).toContain('Leave this game?');
    session.stay();
    expect(draw(session)).not.toContain('Leave this game?');
    expect(session.exit(true)).toBe(true);
    expect(door).toHaveBeenCalledTimes(1);
    answer(table());
    await vi.waitFor(() => expect(door).toHaveBeenLastCalledWith('flip', { action: 'leave' }));
    // From the line you may wander off without asking and without losing your place.
    const line = new HouseSession(tara, vi.fn<HouseDoor>());
    line.look('flip');
    line.accept(party(table({ queue: [tara] }), true), 1, people);
    expect(line.exit()).toBe(true);
  });

  it('shows whose table it is and what you can do there', () => {
    const at = (self: string, view: HouseTableView | null) => {
      const session = new HouseSession(self, async () => view);
      session.look('flip');
      session.accept(party(view, true), 1, people);
      return draw(session);
    };
    expect(at(me, null)).toContain('Play a friend');
    expect(at(me, alone(me))).toContain('Waiting for a friend.');
    expect(at(me, alone(mira))).toContain('Play Mira');
    expect(at(me, table())).toContain('Mira is here. You start.');
    const watching = at(tara, table());
    expect(watching).toContain('You’re watching.');
    expect(watching).toContain('Play the winner');
    // A person watching has nothing to throw.
    expect(watching).not.toMatch(/hg-action"/);
    let match = start('flip');
    while (match.result === null)
      match = takeShot(match, { aim: { x: 250, y: 200 }, force: match.turn ? 0 : 0.5 }).next;
    const over = table({ match, over: true, queue: [tara], scores: match.scores });
    expect(at(me, over)).toContain('Play Tara');
    expect(at(mira, over)).toContain('Give up seat');
    expect(at(tara, over)).toContain('Play now');
    expect(at(mira, table({ idle: true }))).toContain('Skip Ravi');
    expect(at(me, table({ idle: true }))).not.toContain('Skip');
  });

  it('describes a table in the guide', () => {
    expect(tableLine(undefined, me, people)).toBeUndefined();
    expect(tableLine(alone(mira), me, people)).toBe('Mira is waiting for a game');
    expect(tableLine(alone(me), me, people)).toBe('You are waiting for a game');
    expect(tableLine(table(), me, people)).toBe('You and Mira are playing');
  });

  it('refuses a table the server could not have sent', () => {
    const wire = { ...table() } as Parameters<typeof mapHouseTable>[0];
    expect(mapHouseTable(wire)?.table).toBe('flip');
    expect(() => mapHouseTable({ ...wire!, seats: [me, null] })).toThrow();
    expect(() => mapHouseTable({ ...wire!, table: 'pool' })).toThrow();
  });
});
