import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapRoom } from '@games/api-client/mappers';
import {
  readWouldRatherChoice,
  twoTruthsDetails,
  wouldRatherChoice,
  wouldRatherDetails,
  type Action,
  type ActionOption,
  type Room,
} from '@games/api-client';
import { games } from '@games/api-client/catalog';
import { fixtures } from '@/stories/generated/rooms';
import { midgameScenarios } from '@/stories/generated/midgame-scenarios';
import { screens } from '@/stories/generated/screens';
import { tableRegistry } from '@/games/registry';
import { PartyTable } from '@/games/party/PartyTable';
import { splitView } from '@/games/party/would-rather-view';
import { TwoTruthsTable } from '@/games/two-truths/TwoTruthsTable';
import { checkStatement, flatten, sameStatement } from '@/games/two-truths/statement-rules';
import { fieldErrors, nextWritingMove } from '@/games/two-truths/writing-outbox';
import { pendingPlayerIds, turnState } from '@/games/shared/turn-state';
import { describeMove } from '@/features/room/move-description';
import { screenLayout } from '@/features/room/screen/screen-layout';
import { TwoTruthsScreen, WouldYouRatherScreen } from '@/features/room/screen/IcebreakerScreen';
import { mapScreen } from '@games/api-client/mappers';
import { findGames, teamGames } from '@/features/lounge/catalogue-search';
import { occasionGames } from '@/features/lounge/occasions';
import { tutorialLessons } from '@/shared/tutorial/lessons';

const scenario = (id: string) => {
  const found = midgameScenarios.find((item) => item.id === id)!;
  return { room: mapRoom(found.room), selfId: found.selfId };
};
const option = (label: string, value: Partial<Action>): ActionOption => ({
  label,
  value: {
    type: '',
    card: '',
    target: '',
    color: '',
    choice: '',
    amount: 0,
    slot: 0,
    cards: [],
    groups: [],
    ...value,
  } as Action,
  input: value.type === 'write' ? 'text' : null,
  minimum: value.type === 'write' ? 3 : null,
  maximum: value.type === 'write' ? 100 : null,
  step: 1,
  eligibleCards: [],
});
function table(room: Room, selfId: string, change?: Partial<NonNullable<Room['game']>>) {
  const match = { ...room.game!, ...change };
  const Table = tableRegistry[room.gameId];
  return renderToStaticMarkup(
    <Table room={room} match={match} selfId={selfId} pending={false} onAction={() => undefined} />,
  );
}
const limits = { minLength: 3, maxLength: 100 };

describe('Would you rather projection', () => {
  const pick = scenario('would-you-rather-3-17-2');
  const reveal = scenario('would-you-rather-3-17-4');

  it('accepts the README contract and refuses extras', () => {
    for (const fixture of fixtures.filter((item) => item.room.game_id === 'would-you-rather')) {
      const data = wouldRatherDetails(fixture.room.game!.detail);
      expect(data.options).toHaveLength(2);
      expect(data.result).toBeNull();
    }
    const detail = pick.room.game!.detail;
    const result = reveal.room.game!.detail.result as Record<string, unknown>;
    expect(wouldRatherDetails(reveal.room.game!.detail).result?.answer).toBe('a');
    // Another seat's pick, a tally while collecting, an unknown choice or mode.
    expect(() => wouldRatherDetails({ ...detail, picks: {} })).toThrow();
    expect(() => wouldRatherDetails({ ...detail, own_choice: 'a' })).toThrow();
    expect(() => wouldRatherDetails({ ...detail, mode: 'hot-seat' })).toThrow();
    expect(() =>
      wouldRatherDetails({ ...reveal.room.game!.detail, result: { ...result, secret: 1 } }),
    ).toThrow();
    expect(() =>
      wouldRatherDetails({
        ...reveal.room.game!.detail,
        result: { ...result, tallies: { a: 1, b: 1, pass: 0, c: 1 } },
      }),
    ).toThrow();
  });

  it('encodes a side and a guess as the pick choice and reads it back', () => {
    expect(wouldRatherChoice('a', 'a')).toBe('a:a');
    expect(wouldRatherChoice('a', 'b')).toBe('a:b');
    expect(wouldRatherChoice('b', 'a')).toBe('b:a');
    expect(wouldRatherChoice('b', 'b')).toBe('b:b');
    expect(wouldRatherChoice('pass', null)).toBe('pass');
    expect(wouldRatherChoice('a', null)).toBeNull();
    for (const choice of ['a:a', 'a:b', 'b:a', 'b:b', 'pass'] as const) {
      const read = readWouldRatherChoice(choice);
      expect(wouldRatherChoice(read.pick, read.guess)).toBe(choice);
    }
    // Every encoded choice is one the server offers.
    const offered = pick.room.game!.actions.map((item) => item.value.choice).sort();
    expect(offered).toEqual(['a:a', 'a:b', 'b:a', 'b:b', 'pass']);
  });

  it('draws two equal side buttons, a guess step, Pass and one filled Lock in', () => {
    const html = table(pick.room, pick.selfId);
    expect(html).toContain('Your pick');
    expect(html).toContain('Which will most people pick?');
    expect(html.match(/class="wyr-side"/g)).toHaveLength(2);
    expect(html).toContain('Most pick A');
    expect(html).toContain('Most pick B');
    expect(html).toContain('>Pass</button>');
    expect(html.match(/button--primary/g)).toHaveLength(1);
    expect(html).toContain('Lock in');
    expect(html).toMatch(/1 of 3 decided/);
    // The options appear once, as the choice buttons.
    const [a] = (pick.room.game!.detail.options as string[]) ?? [];
    expect(html.split(a).length - 1).toBe(1);
  });

  it('reveals the split with names, the majority in words and who guessed right', () => {
    const html = table(reveal.room, reveal.selfId);
    expect(html).toContain('Most picked A');
    expect(html).toContain('(2 to 1)');
    expect(html).toContain('Guessed right:');
    expect(html).toContain('· majority');
    expect(html).toContain('2 picks');
    expect(html).toContain('1 pick');
    const result = wouldRatherDetails(reveal.room.game!.detail).result!;
    const split = splitView(result, reveal.room.game!.players, reveal.selfId);
    expect(split.sides.a).toHaveLength(2);
    expect(split.sides.b).toHaveLength(1);
    expect(split.headline(() => 'x')).toContain('Most picked A');
    const even = splitView(
      { ...result, answer: null, tallies: { a: 1, b: 1, pass: 1 } },
      reveal.room.game!.players,
      reveal.selfId,
    );
    expect(even.headline(() => 'x')).toBe('An even split, 1 each. No points this round.');
    expect(even.rightLine(() => 'x')).toBe('With no majority, nobody scores.');
  });

  it('marks who has decided without saying what, and says the round count', () => {
    expect(pendingPlayerIds(pick.room.game!)).toHaveLength(2);
    const html = table(pick.room, pick.selfId);
    expect(html).toContain('Round 1 of 6 · 5 rounds left');
    expect(turnState(pick.room.game!, pick.room, pick.selfId).label).toBe('Your decision');
    // A seat that has locked in reads as locked.
    const own = renderToStaticMarkup(
      <PartyTable
        room={pick.room}
        match={{
          ...pick.room.game!,
          actions: [],
          detail: {
            ...pick.room.game!.detail,
            own_choice: 'b:a',
            submitted: [...(pick.room.game!.detail.submitted as string[]), pick.selfId],
          },
        }}
        selfId={pick.selfId}
        pending={false}
        onAction={() => undefined}
      />,
    );
    expect(own).toContain('You picked B and guessed most pick A.');
    expect(own).toContain('2 of 3 decided');
  });
});

describe('Two truths and a lie projection', () => {
  const writing = scenario('two-truths-3-17-2');
  const voting = scenario('two-truths-3-17-16');
  const reveal = scenario('two-truths-3-17-18');

  it('accepts the README contract and refuses a lie in a round or extras', () => {
    for (const fixture of fixtures.filter((item) => item.room.game_id === 'two-truths'))
      expect(twoTruthsDetails(fixture.room.game!.detail).own?.statements).toEqual(['', '', '']);
    const detail = voting.room.game!.detail;
    const round = detail.round as Record<string, unknown>;
    expect(twoTruthsDetails(detail).round?.statements).toHaveLength(3);
    expect(() => twoTruthsDetails({ ...detail, round: { ...round, lie: 1 } })).toThrow();
    expect(() => twoTruthsDetails({ ...detail, drafts: {} })).toThrow();
    expect(() => twoTruthsDetails({ ...detail, votes: {} })).toThrow();
    expect(() =>
      twoTruthsDetails({ ...detail, own: { statements: ['a', 'b'], lie: 0, locked: false } }),
    ).toThrow();
    const revealed = reveal.room.game!.detail;
    expect(() =>
      twoTruthsDetails({
        ...revealed,
        reveal: { ...(revealed.reveal as object), shuffle: [0, 1, 2] },
      }),
    ).toThrow();
  });

  it('mirrors the server statement rules', () => {
    expect(checkStatement('  I   have two cats ').value).toBe('I have two cats');
    expect(checkStatement('Hi').error).toBe('Write at least 3 characters.');
    expect(checkStatement('x'.repeat(101)).error).toBe('Keep it to 100 characters.');
    expect(checkStatement('x'.repeat(100)).error).toBeNull();
    expect(checkStatement('I run example.com').error).toBe('A statement can’t contain a link.');
    expect(checkStatement('see www.cats').error).toBe('A statement can’t contain a link.');
    expect(checkStatement('https://cats').error).toBe('A statement can’t contain a link.');
    expect(checkStatement('I moved to Delhi in 2019').error).toBeNull();
    expect(checkStatement('two\nlines').error).toBe('Remove line breaks and hidden characters.');
    expect(checkStatement('zero​width').error).toBe('Remove line breaks and hidden characters.');
    expect(checkStatement('flip ‮ text').error).toBe('Remove line breaks and hidden characters.');
    // Indic text and emoji joiners are kept; code points are counted, not UTF-16 units.
    expect(checkStatement('मैं क्षत्रिय हूँ').error).toBeNull();
    expect(checkStatement('👩‍💻 at work').error).toBeNull();
    expect(checkStatement('😀'.repeat(100)).error).toBeNull();
    expect(sameStatement('I  LOVE chai', 'i love chai')).toBe(true);
    expect(flatten('one\r\ntwo')).toBe('one two');
  });

  it('shows a field problem before anything is sent, and only once Lock in for empty fields', () => {
    expect(fieldErrors(['', '', ''], limits, false)).toEqual([null, null, null]);
    expect(fieldErrors(['', '', ''], limits, true)).toEqual([
      'Write this statement before locking in.',
      'Write this statement before locking in.',
      'Write this statement before locking in.',
    ]);
    expect(fieldErrors(['I love chai', 'i  love CHAI', 'ok'], limits, false)).toEqual([
      'Each statement needs to be different.',
      'Each statement needs to be different.',
      'Write at least 3 characters.',
    ]);
  });

  it('sends writes, then the lie, then Lock in, one at a time from what was asked for', () => {
    const actions = writing.room.game!.actions;
    const own = { statements: ['', '', ''], lie: null, locked: false };
    const texts = ['I can juggle', 'I met a tiger', 'I hate  chai'];
    const refused = [null, null, null];
    const first = nextWritingMove(own, { texts, lie: 1, lock: true }, actions, limits, refused);
    expect(first?.action).toMatchObject({ type: 'write', slot: 0, choice: 'I can juggle' });
    const saved = { ...own, statements: ['I can juggle', 'I met a tiger', 'I hate chai'] };
    // The collapsed text equals the saved one, so nothing is resent.
    const lie = nextWritingMove(saved, { texts, lie: 1, lock: true }, actions, limits, refused);
    expect(lie?.action).toMatchObject({ type: 'mark_lie', slot: 1 });
    const lock = option('Lock in', { type: 'lock' });
    expect(
      nextWritingMove({ ...saved, lie: 1 }, { texts, lie: 1, lock: true }, [lock], limits, refused)
        ?.action.type,
    ).toBe('lock');
    // Not before the person presses Lock in, never with a problem, never a refused text again.
    expect(
      nextWritingMove(
        { ...saved, lie: 1 },
        { texts, lie: 1, lock: false },
        [lock],
        limits,
        refused,
      ),
    ).toBeNull();
    expect(
      nextWritingMove(
        own,
        { texts: ['a', '', ''], lie: null, lock: false },
        actions,
        limits,
        refused,
      ),
    ).toBeNull();
    expect(
      nextWritingMove(own, { texts, lie: null, lock: false }, actions, limits, [
        'I can juggle',
        null,
        null,
      ])?.action,
    ).toMatchObject({ slot: 1 });
    expect(
      nextWritingMove(
        { ...own, locked: true },
        { texts, lie: 1, lock: true },
        actions,
        limits,
        refused,
      ),
    ).toBeNull();
  });

  it('draws three labelled fields with counters, a lie radio each and one Lock in', () => {
    const html = table(writing.room, writing.selfId);
    expect(html.match(/<textarea/g)).toHaveLength(3);
    for (const slot of [1, 2, 3]) expect(html).toContain(`>Statement ${slot}</label>`);
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/This is the lie/g)).toHaveLength(3);
    expect(html).toContain('53 / 100');
    expect(html).toContain('0 / 100');
    expect(html).toContain('Saved');
    expect(html.match(/button--primary/g)).toHaveLength(1);
    expect(html).toContain('Lock in');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });

  it('prints typed text as text and never as markup', () => {
    const own = {
      statements: ['<img src=x onerror=alert(1)>', 'I&amp;you', ''],
      lie: 0,
      locked: false,
    };
    const html = table(writing.room, writing.selfId, {
      detail: { ...writing.room.game!.detail, own },
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('I&amp;amp;you');
  });

  it('votes by tapping a statement and maps each to the shown index', () => {
    const html = table(voting.room, voting.selfId);
    const shown = (voting.room.game!.detail.round as { statements: string[] }).statements;
    expect(html.match(/<button type="button" class="tt-statement__body"/g)).toHaveLength(3);
    expect(html.match(/I think this is the lie: /g)).toHaveLength(3);
    for (const [index, text] of shown.entries()) {
      const vote = voting.room.game!.actions.find((item) => item.value.choice === String(index));
      expect(vote?.value.type).toBe('vote');
      expect(vote?.label).toBe(text);
    }
    expect(html).toContain('0 of 2 voted');
    // Nobody has voted yet, so nobody can reveal.
    expect(html).not.toContain('Reveal now');
  });

  it('gives the spotlight their round to watch, with their lie marked and no vote', () => {
    const detail = voting.room.game!.detail;
    const round = detail.round as { spotlight: string };
    const spotlight = round.spotlight;
    const match = {
      ...voting.room.game!,
      actions: [option('Reveal the lie', { type: 'reveal' })],
      detail: { ...detail, my_lie: 2, voted: [voting.selfId] },
    };
    const html = renderToStaticMarkup(
      <TwoTruthsTable
        room={voting.room}
        match={match}
        selfId={spotlight}
        pending={false}
        onAction={() => undefined}
      />,
    );
    expect(html).toContain('Your statements');
    expect(html).toContain('Your lie');
    expect(html).not.toContain('<button type="button" class="tt-statement__body"');
    expect(html).toContain('Reveal now');
    expect(html).toContain('1 player still voting would score nothing');
    const notice = turnState(match, voting.room, spotlight);
    expect(notice.label).toBe('Your round');
    expect(notice.message).toContain('Waiting for votes from');
    expect(pendingPlayerIds(match)).toHaveLength(1);
  });

  it('reveals the lie in words and style, each vote and the points', () => {
    const html = table(reveal.room, reveal.selfId);
    expect(html).toContain('data-state="lie"');
    expect(html).toContain('The lie');
    expect(html.match(/>True</g)).toHaveLength(2);
    expect(html).toMatch(/fooled 2 players \(\+2\)/);
    expect(html).toContain('2 votes:');
    expect(html).toContain('This round');
    expect(html).toContain('Next player');
    expect(html.match(/button--primary/g)).toHaveLength(1);
  });

  it('keeps typed text out of move descriptions', () => {
    const room = {
      ...voting.room,
      activity: ['Worked on their statements', 'Is ready', 'Voted', 'Revealed the lie'].map(
        (label, index) => ({
          version: index + 1,
          actorId: voting.selfId,
          type: 'write',
          label,
          cards: [],
          targets: [],
          amount: null,
          destination: null,
          count: null,
        }),
      ),
    } as unknown as Room;
    const lines = room.activity.map((move) => describeMove(room, move, voting.selfId));
    expect(lines).toEqual([
      'You worked on your statements',
      'You are ready',
      'You voted',
      'You revealed the lie',
    ]);
    const statements = (voting.room.game!.detail.round as { statements: string[] }).statements;
    for (const line of lines) for (const text of statements) expect(line).not.toContain(text);
  });
});

describe('icebreakers around the table', () => {
  it('routes Two truths to its own table and both to their own big-screen layouts', () => {
    expect(tableRegistry['two-truths']).toBe(TwoTruthsTable);
    expect(tableRegistry['would-you-rather']).toBe(PartyTable);
    for (const item of screens.filter((entry) =>
      ['two-truths', 'would-you-rather'].includes(entry.screen.game_id),
    )) {
      const room = mapScreen(item.screen as Parameters<typeof mapScreen>[0]);
      expect(screenLayout(room)).toBe(room.gameId);
      const Screen = room.gameId === 'two-truths' ? TwoTruthsScreen : WouldYouRatherScreen;
      const html = renderToStaticMarkup(<Screen room={room} match={room.game!} />);
      expect(html).not.toContain('<button');
      if (room.gameId === 'two-truths') {
        expect(html).toContain('Everyone is writing two truths and a lie.');
        expect(html).toMatch(/\d+ of \d+ ready/);
      } else expect(html).toMatch(/\d+ of \d+ decided/);
    }
  });

  it('lists both for friends and for teams and finds them by their common names', () => {
    const catalogue = games;
    for (const id of ['would-you-rather', 'two-truths']) {
      expect(teamGames).toContain(id);
      expect(occasionGames('friends', catalogue).map((game) => game.id)).toContain(id);
      // 10–25 minutes is longer than Quick with bots allows.
      expect(occasionGames('quick-bots', catalogue).map((game) => game.id)).not.toContain(id);
      expect(tutorialLessons[id].rules).toHaveLength(3);
    }
    const find = (query: string) => findGames(catalogue, query, 0, 'all').map((game) => game.id);
    expect(find('WYR')).toContain('would-you-rather');
    expect(find('2 truths 1 lie')).toContain('two-truths');
    expect(find('icebreaker')).toEqual(expect.arrayContaining(['would-you-rather', 'two-truths']));
    expect(Object.keys(tutorialLessons['two-truths'].actions).sort()).toEqual(
      ['lock', 'mark_lie', 'next', 'reveal', 'vote', 'write'].sort(),
    );
    expect(Object.keys(tutorialLessons['would-you-rather'].actions).sort()).toEqual([
      'next_prompt',
      'pick',
    ]);
  });
});
