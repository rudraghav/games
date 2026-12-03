import { describe, expect, it } from 'vitest';
import { bubbleSpots, bubbleWords, holdInside, tailOffset } from './bubbles';
import { place } from './declutter';
import { keepInRoom } from './camera';
import { FUN_NAME_COUNT, funName } from './fun-names';
import { tablesChangingSoon } from './session-rules';
import { CLOSE_SHARE, closesOnRelease, sheetOffset } from './sheet-drag';
import { TOY_REVEAL_MS, toyCommand, toyPendingText } from './toys';
import { placeLine } from './whos-here';

describe('the camera stops at the walls', () => {
  it('keeps the view inside the room, and centres a room smaller than the view', () => {
    // A 36-wide room seen 24 units across: the target stays 12 (less the wall margin) from each end.
    expect(keepInRoom(17, -18, 18, 12)).toBeCloseTo(7.2);
    expect(keepInRoom(-17, -18, 18, 12)).toBeCloseTo(-7.2);
    expect(keepInRoom(3, -18, 18, 12)).toBe(3);
    // The whole room fits: it sits in the middle wherever you stand.
    expect(keepInRoom(17, -18, 18, 30)).toBe(0);
  });
});

describe('chat bubbles', () => {
  it('stay on screen, with the tail still pointing at the speaker', () => {
    expect(holdInside(200, 180, 390)).toEqual({ x: 200, tail: 0 });
    // By the left edge the bubble is held in and its tail slides left, toward the speaker.
    expect(holdInside(20, 180, 390)).toEqual({ x: 98, tail: -74 });
    expect(holdInside(385, 180, 390)).toEqual({ x: 292, tail: 74 });
    // A speaker off screen: the tail stops inside the rounded corner.
    expect(holdInside(-200, 180, 390).tail).toBe(-74);
    // Wider than the screen: centred.
    expect(holdInside(10, 420, 390).x).toBe(195);
  });

  it('step aside rather than hide the person standing behind the speaker', () => {
    // Ben (x 200) speaks; Mira's circle stands behind him and a little right, where his bubble would go.
    const [first, ...alternatives] = bubbleSpots(200, 300, 220, 40, 390);
    expect(first).toEqual({ x: 200, y: 300 });
    const mira = { id: 'circle:mira', x: 260, y: 300, width: 50, height: 56, priority: -100, fixed: true };
    const chosen = place([mira, { id: 'bubble:ben', ...first, width: 220, height: 40, priority: 0, alternatives, ignore: 'circle:ben' }], 6);
    const at = chosen.get('bubble:ben')!;
    // Slid left, clear of her circle, and the tail still reaches Ben.
    expect(at).toEqual({ x: 118, y: 300 });
    expect(at.x + tailOffset(200, at.x, 220)).toBe(200);
    // With the sides taken too, it goes one row higher, clear of every circle.
    const wall = (id: string, x: number) => ({ id, x, y: 300, width: 50, height: 56, priority: -100, fixed: true });
    const raised = place(
      [mira, wall('circle:a', 60), { id: 'bubble:ben', ...first, width: 220, height: 40, priority: 0, alternatives, ignore: 'circle:ben' }],
      6,
    );
    expect(raised.get('bubble:ben')).toEqual({ x: 200, y: 236 });
    // A wide bubble on a narrow phone cannot slide; with the rows above taken by other
    // bubbles it goes under the speaker instead of over the person behind.
    const wide = bubbleSpots(200, 300, 268, 56, 390, 420);
    const taken = (id: string, y: number) => ({ id, x: 200, y, width: 268, height: 56, priority: -100, fixed: true });
    const under = place(
      [{ ...mira, x: 205 }, taken('bubble:mira', 228), { id: 'bubble:ben', ...wide[0], width: 268, height: 56, priority: 0, alternatives: wide.slice(1), ignore: 'circle:ben' }],
      6,
    );
    expect(under.get('bubble:ben')).toEqual({ x: 200, y: 420 });
  });

  it('lead with the name for someone else’s action, and hold a toy’s result back for a beat', () => {
    const wave = { text: 'waves', at: 0, emote: 'wave', toy: null };
    expect(bubbleWords(wave, 'Ben', 100)).toBe('Ben waves');
    expect(bubbleWords(wave, null, 100)).toBe('waves');
    expect(bubbleWords({ text: 'Deal me in', at: 0, emote: null, toy: null }, 'Ben', 100)).toBe('Deal me in');
    const roll = { text: 'rolls a die: 4', at: 1000, emote: null, toy: { kind: 'roll' as const, value: 4 } };
    expect(bubbleWords(roll, 'Ben', 1000 + TOY_REVEAL_MS - 1)).toBe('Ben rolls a die…');
    expect(bubbleWords(roll, 'Ben', 1000 + TOY_REVEAL_MS)).toBe('Ben rolls a die: 4');
    expect(bubbleWords(roll, null, 1000)).toBe('rolls a die…');
  });

  it('know a toy from its bare command', () => {
    expect(toyCommand('/roll')).toBe('roll');
    expect(toyCommand(' /FLIP now')).toBe('flip');
    expect(toyCommand('/draw')).toBe('draw');
    expect(toyCommand('/rollercoaster')).toBeNull();
    expect(toyCommand('roll')).toBeNull();
    expect(toyPendingText('draw')).toBe('draws a card…');
  });
});

describe('dragging a sheet closed', () => {
  it('closes on a fast flick or a long drag, never on a tap or a small slow drag', () => {
    expect(closesOnRelease(60, 100, 400)).toBe(true); // 0.6 px/ms
    expect(closesOnRelease(40, 400, 400)).toBe(false); // slow and short
    expect(closesOnRelease(400 * CLOSE_SHARE + 1, 2000, 400)).toBe(true);
    expect(closesOnRelease(4, 5, 400)).toBe(false); // a tap that wobbled
    expect(closesOnRelease(-80, 50, 400)).toBe(false); // upward
  });

  it('follows the finger down and resists up', () => {
    expect(sheetOffset(120)).toBe(120);
    expect(sheetOffset(-9)).toBe(-6);
    expect(sheetOffset(-400)).toBe(-16);
  });
});

describe('arriving and finding something to do', () => {
  it('pre-fills a short two-word name', () => {
    expect(funName(0, 0)).toBe('Saffron Fox');
    expect(funName(0.999, 0.999)).toBe('Coral Gecko');
    expect(funName(1, -1)).toBe('Coral Fox');
    const names = new Set<string>();
    for (let a = 0; a < 12; a += 1) for (let b = 0; b < 12; b += 1) names.add(funName(a / 12, b / 12));
    expect(names.size).toBe(FUN_NAME_COUNT);
    expect([...names].every((name) => name.length <= 24 && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(name))).toBe(true);
  });

  it('reads the tables more often only while one is about to change', () => {
    expect(tablesChangingSoon([], [])).toBe(false);
    expect(tablesChangingSoon([{ status: 'playing', spot: 't1' }], ['t1'])).toBe(false);
    expect(tablesChangingSoon([{ status: 'open', spot: 't1' }], [])).toBe(true);
    // Someone sat down at a table with no game yet: they are probably starting one.
    expect(tablesChangingSoon([{ status: 'playing', spot: 't1' }], ['t1', 't4'])).toBe(true);
  });

  it('says what someone is doing in words that answer "can I play with them?"', () => {
    const uno = { gameName: 'Uno', status: 'open' as const, seatsTaken: 2, seatsTotal: 4 };
    expect(placeLine('table', uno)).toBe('At Uno · 2 seats free');
    expect(placeLine('table', { ...uno, seatsTaken: 3 })).toBe('At Uno · 1 seat free');
    expect(placeLine('table', { ...uno, seatsTaken: 4 })).toBe('At Uno, about to start');
    expect(placeLine('table', { ...uno, status: 'playing' })).toBe('Playing Uno');
    expect(placeLine('table', { ...uno, result: { winners: [] } })).toBe('Just finished Uno');
    expect(placeLine('table', null)).toBe('At an empty table');
    expect(placeLine('diwan', null)).toBe('On a diwan');
    expect(placeLine(null, null, { gameName: 'Rummy' })).toBe('Near Rummy');
    expect(placeLine(null, null)).toBe('Walking around');
  });
});
