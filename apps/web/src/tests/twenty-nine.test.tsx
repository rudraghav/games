import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapRoom } from '@games/api-client/mappers';
import { twentyNineDetails, type Card } from '@games/api-client';
import { midgameScenarios } from '@/stories/generated/midgame-scenarios';
import { fixtures } from '@/stories/generated/rooms';
import { mapScreen } from '@games/api-client/mappers';
import { screens } from '@/stories/generated/screens';
import { tableRegistry } from '@/games/registry';
import { TwentyNineTable } from '@/games/twenty-nine/TwentyNineTable';
import { describeMove } from '@/features/room/move-description';
import { games } from '@games/api-client/catalog';
import { findGames } from '@/features/lounge/catalogue-search';
import { occasionGames } from '@/features/lounge/occasions';
import {
  bidAction,
  bidRange,
  cardStates,
  clampBid,
  dealSummary,
  handPoints,
  handRule,
  seatPositions,
  sortHand,
} from '@/games/twenty-nine/twenty-nine-view';
import type { TableProps } from '@/games/types';

type Wire = Parameters<typeof mapRoom>[0];
const scenario = (id: string) => midgameScenarios.find((item) => item.id === id)!;
function props(wire: Wire, selfId: string): TableProps {
  const room = mapRoom(wire);
  return { room, match: room.game!, selfId, pending: false, onAction: () => undefined };
}
const render = (table: TableProps) => renderToStaticMarkup(<TwentyNineTable {...table} />);
const card = (id: string): Card => {
  const [face] = id.split(':');
  const value = face[0] === 'T' ? '10' : face[0];
  const suit = { S: '♠', H: '♥', D: '♦', C: '♣' }[face[1]]!;
  return {
    id,
    label: `${value} ${suit}`,
    value,
    suit,
    color: 'HD'.includes(face[1]) ? 'red' : 'ink',
    subtitle: '',
    colors: [],
    effect: '',
    setName: null,
    setSize: null,
    rentLadder: [],
  };
};
const wireCard = (id: string) => {
  const { setName, setSize, rentLadder, ...rest } = card(id);
  return { ...rest, set_name: setName, set_size: setSize, rent_ladder: rentLadder };
};
/** A copy of a scenario's room with its game changed. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a test edits the wire projection freely
type Loose = Record<string, any>;
function changed(id: string, change: (game: Loose) => void): Wire {
  const room = structuredClone(scenario(id).room) as Wire;
  change(room.game as Loose);
  return room;
}

const originalWindow = (globalThis as { window?: unknown }).window;
afterEach(() => {
  (globalThis as { window?: unknown }).window = originalWindow;
});

describe('29 detail parser', () => {
  it('accepts every generated projection with exactly the README keys', () => {
    const views = [
      ...midgameScenarios.filter((item) => item.game === 'twenty-nine').map((item) => item.room),
      ...fixtures.filter((item) => item.room.game_id === 'twenty-nine').map((item) => item.room),
      ...screens.filter((item) => item.screen.game_id === 'twenty-nine').map((item) => item.screen),
    ] as { game: { detail: Record<string, unknown> } | null }[];
    expect(views.length).toBeGreaterThan(8);
    for (const view of views) {
      const data = twentyNineDetails(view.game!.detail);
      expect(data.teams.flat()).toHaveLength(4);
      expect(Object.keys(view.game!.detail).sort()).toEqual(
        [
          'deal',
          'dealer',
          'teams',
          'game_points',
          'match_target',
          'settings',
          'bids',
          'high_bid',
          'passed',
          'bidder',
          'bid',
          'target',
          'trump_set_aside',
          'trump_revealed',
          'trump_suit',
          'trump_card',
          'concealed_trump',
          'revealed_by',
          'revealed_in_trick',
          'must_trump',
          'leader',
          'trick',
          'tricks',
          'last_trick',
          'points',
          'pair',
          'last_deal',
        ].sort(),
      );
    }
  });

  it('rejects extra keys, other hands and malformed values', () => {
    const detail = scenario('twenty-nine-4-17-6').room.game!.detail as Record<string, unknown>;
    expect(() => twentyNineDetails({ ...detail, deck: [] })).toThrow();
    expect(() => twentyNineDetails({ ...detail, hands: {} })).toThrow();
    expect(() => twentyNineDetails({ ...detail, settings: { short_match: true, x: 1 } })).toThrow();
    expect(() => twentyNineDetails({ ...detail, match_target: 5 })).toThrow();
    expect(() => twentyNineDetails({ ...detail, trump_suit: 'Hearts' })).toThrow();
    expect(() =>
      twentyNineDetails({ ...detail, pair: { player: 'a', team: 0, change: -4, by: 'b' } }),
    ).toThrow();
    expect(() => twentyNineDetails({ ...detail, bids: [{ player: 'a', amount: 15 }] })).toThrow();
    const missing = { ...detail };
    delete missing.last_deal;
    expect(() => twentyNineDetails(missing)).toThrow();
  });
});

describe('29 view helpers', () => {
  it('sorts a hand by suit, then by 29 rank J 9 A 10 K Q 8 7', () => {
    const hand = ['7H', 'QS', '9S', 'JC', 'TH', 'AS', 'KD', 'JH'].map((id) => card(`${id}:0`));
    expect(sortHand(hand).map((c) => c.id.slice(0, 2))).toEqual([
      '9S',
      'AS',
      'QS',
      'JH',
      'TH',
      '7H',
      'KD',
      'JC',
    ]);
    expect(handPoints(hand)).toBe(2 + 1 + 3 + 1 + 3);
  });

  it('offers only the legal bid range and keeps a chosen amount inside it', () => {
    const { match } = props(
      scenario('twenty-nine-4-17-2').room,
      scenario('twenty-nine-4-17-2').selfId,
    );
    const range = bidRange(match.actions)!;
    expect([range.min, range.max]).toEqual([17, 28]);
    expect(clampBid(null, range.min, range.max)).toBe(17);
    expect(clampBid(12, range.min, range.max)).toBe(17);
    expect(clampBid(40, range.min, range.max)).toBe(28);
    expect(clampBid(21, range.min, range.max)).toBe(21);
    expect(bidAction(range.option, 21)).toMatchObject({ type: 'bid', amount: 21 });
    expect(bidRange([])).toBeNull();
  });

  it('marks legal cards and says why the others cannot be played', () => {
    const hand = ['AS:0', 'QS:0', '9C:0', 'TC:0'].map(card);
    const plays = ['9C:0', 'TC:0'].map((id) => ({
      label: `Play ${id}`,
      value: { type: 'play', card: id } as never,
      input: null,
      minimum: null,
      maximum: null,
      step: 1,
      eligibleCards: [],
    }));
    const led = { trick: [{ player: 'x', card: card('JC:0') }], mustTrump: null, trumpSuit: null };
    const states = cardStates(hand, plays, led, 'me');
    expect(states.map((s) => s.playable)).toEqual([false, false, true, true]);
    expect(states[0].reason).toBe('Follow clubs');
    expect(handRule(states)).toBe('Follow clubs');
    const asked = cardStates(
      hand,
      plays,
      { trick: [{ player: 'x', card: card('JD:0') }], mustTrump: 'me', trumpSuit: '♣' },
      'me',
    );
    expect(asked[0].reason).toBe('You asked for the trump: play clubs');
  });

  it('seats the viewer at the bottom with the partner opposite and play going clockwise', () => {
    const seats = seatPositions(['a', 'b', 'c', 'd'], 'b');
    expect(Object.fromEntries(seats)).toEqual({ b: 'bottom', c: 'left', d: 'top', a: 'right' });
    expect(seatPositions(['a', 'b', 'c', 'd'], '').get('a')).toBe('bottom');
  });

  it('says a deal summary in words', () => {
    const side = (team: 0 | 1) => (team === 0 ? 'Your team' : 'Opponents');
    const name = (id: string) => id;
    const base = { deal: 1, bidder: 'Ada', bid: 18, target: 18, team: 0 as const };
    expect(
      dealSummary({ ...base, result: 'failed', points: [15, 13], change: -1 }, side, name),
    ).toEqual({
      title: 'Your team missed the bid',
      lines: [
        'Ada bid 18. Target 18; the bidders took 15 of 28 points, 3 short.',
        'Your team: −1 game point.',
      ],
    });
    expect(
      dealSummary({ ...base, target: 22, result: 'made', points: [22, 6], change: 1 }, side, name)
        .lines[0],
    ).toBe('Ada bid 18. Target 22 (bid 18); the bidders took 22 of 28 points, exactly.');
    expect(
      dealSummary({ ...base, result: 'annulled', points: [4, 3], change: 0 }, side, name).title,
    ).toBe('The deal does not count');
  });
});

describe('29 table', () => {
  it('is the registered table for the trick family', () => {
    expect(tableRegistry['twenty-nine']).toBe(TwentyNineTable);
  });

  it('bids within the offered range, with Pass beside it', () => {
    const item = scenario('twenty-nine-4-17-2');
    const html = render(props(item.room, item.selfId));
    expect(html).toContain('>Bid 17</button>');
    expect(html).toContain('>Pass</button>');
    expect(html).toContain('17 to 28');
    expect(html).toMatch(/aria-label="Lower the bid"[^>]*disabled/);
    expect(html).toContain('Bids so far');
  });

  it('asks the bidder to tap a card, then confirm it as trump', () => {
    const item = scenario('twenty-nine-4-17-5');
    const table = props(item.room, item.selfId);
    const before = render(table);
    expect(before).toContain('Tap a card in your hand to set it aside as trump.');
    expect(before).not.toMatch(/Make \w+ trump with/);
    // A card chosen earlier in this tab (the table's draft) shows the confirm step.
    const chosen = table.match.actions[1];
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: () => JSON.stringify({ amount: null, trump: chosen.value.card }),
        setItem: () => undefined,
        removeItem: () => undefined,
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      matchMedia: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    };
    const after = render(table);
    expect(after).toContain(`>${chosen.label}</button>`);
    expect(after).toContain('>Choose another</button>');
    expect(after).toContain('Only you will see this card.');
  });

  it('dims cards that do not follow suit and says why', () => {
    const item = scenario('twenty-nine-4-31-6');
    const wire = changed('twenty-nine-4-31-6', (game) => {
      game.detail.trick = [{ player: game.detail.teams[1][1], card: wireCard('JC:0') }];
      game.detail.leader = game.detail.teams[1][1];
      game.community = [wireCard('JC:0')];
      game.actions = game.actions.filter((option: { action: { card: string } }) =>
        option.action.card.endsWith('C:0'),
      );
    });
    const html = render(props(wire, item.selfId));
    expect(html).toContain(
      'Follow clubs.<span class="trick-rule__more"> Dimmed cards can’t be played now.</span>',
    );
    expect(html).toMatch(/data-playable="false"[^>]*aria-label="A ♠"/);
    expect(html).toMatch(/data-playable="true"[^>]*aria-label="9 ♣"/);
    expect(html).toContain('Led</span>');
  });

  it('shows the concealed trump only to the bidder and never another hand', () => {
    const bidder = scenario('twenty-nine-4-17-6');
    const own = props(bidder.room, bidder.selfId);
    const concealed = twentyNineDetails(own.match.detail).concealedTrump!;
    const html = render(own);
    expect(html).toContain('Your trump (hidden)');
    expect(html).toContain(`aria-label="Your trump (hidden): ${concealed.label}"`);
    expect(html).toContain('>Hidden</strong>');

    const other = scenario('twenty-nine-4-31-6');
    const theirs = props(other.room, other.selfId);
    const view = twentyNineDetails(theirs.match.detail);
    expect(view.concealedTrump).toBeNull();
    const page = render(theirs);
    expect(page).not.toContain('Your trump (hidden)');
    expect(page).toContain('The trump card, face down');
    // Every face drawn is one of the viewer's own cards; others are only counts.
    const faces = [...page.matchAll(/role="img" aria-label="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((label) => /^(J|9|A|10|K|Q|8|7) [♠♥♦♣]$/.test(label));
    const own8 = theirs.match.hand.map((c) => c.label);
    for (const label of faces) expect(own8).toContain(label);
    expect(page).toContain('8 cards');
  });

  it('draws the big screen with no hand and no hidden trump', () => {
    for (const item of screens.filter((f) => f.screen.game_id === 'twenty-nine')) {
      const room = mapScreen(item.screen as Parameters<typeof mapScreen>[0]);
      const html = renderToStaticMarkup(
        <TwentyNineTable room={room} match={room.game!} selfId="" pending onAction={() => {}} />,
      );
      expect(html).not.toContain('Your hand');
      expect(html).not.toContain('Your trump (hidden)');
      expect(html).toContain('Team 1');
    }
  });

  it('summarises a scored deal with the next hand button for the next dealer', () => {
    const item = scenario('twenty-nine-4-17-39');
    const html = render(props(item.room, item.selfId));
    expect(html).toMatch(/made the bid|missed the bid/);
    expect(html).toContain('>Deal the next hand</button>');
    expect(html).toMatch(/<\/span>(Spades|Hearts|Diamonds|Clubs)<\/strong>/);
  });

  it('describes public 29 moves with the card first and the trick’s fate', () => {
    const item = scenario('twenty-nine-4-17-6');
    const room = mapRoom(item.room);
    const [a, b] = room.game!.players.map((player) => player.id);
    const name = (id: string) => room.members.find((member) => member.id === id)!.name;
    const move = (type: string, label: string, targets: string[] = []) => ({
      version: 9,
      actorId: a,
      type,
      label,
      targets,
      amount: null,
      cards: [card('JH:0')],
      destination: null,
      count: 1,
    });
    expect(describeMove(room, move('play', 'Played'), b)).toBe(`${name(a)} played: J ♥`);
    expect(describeMove(room, move('play', 'Played and won the trick'), b)).toBe(
      `${name(a)} played: J ♥ and won the trick`,
    );
    expect(describeMove(room, move('play', 'Played; the trick went to', [b]), b)).toBe(
      `${name(a)} played: J ♥ · the trick went to you`,
    );
    expect(describeMove(room, move('ask_trump', 'Asked for the trump: Hearts'), b)).toBe(
      `${name(a)} asked for the trump: Hearts · J ♥ turned up`,
    );
    expect(describeMove(room, { ...move('bid', 'Bid 18'), cards: [], count: null }, b)).toBe(
      `${name(a)} bid 18`,
    );
  });

  it('is found as 29, twenty nine, trick and Indian card games, and sits in With friends only', () => {
    for (const query of ['29', 'twenty nine', 'trick', 'Indian card games'])
      expect(
        findGames(games, query, 0, 'all').map((game) => game.id),
        query,
      ).toContain('twenty-nine');
    const ids = (occasion: Parameters<typeof occasionGames>[0]) =>
      occasionGames(occasion, games).map((game) => game.id);
    expect(ids('friends')).toContain('twenty-nine');
    expect(ids('quick-bots')).not.toContain('twenty-nine');
    expect(ids('two-players')).not.toContain('twenty-nine');
  });
});
