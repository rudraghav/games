import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import HouseGame from './HouseGame';
import {
  cloth,
  distance,
  guide,
  lineUp,
  radius,
  rack,
  spotCue,
  strike,
  unit,
  type Ball,
} from './pool';
import {
  angleOf,
  bull,
  cups,
  dartsScore,
  games,
  houseShot,
  initialAim,
  nudge,
  numbers,
  start,
  tablePoint,
  takeShot,
  timing,
  type Game,
} from './rules';

const gamesList = Object.keys(games) as Game[];
describe('Frat House table games', () => {
  it.each(gamesList)('draws a labelled, immediately playable %s table', (game) => {
    const output = renderToStaticMarkup(<HouseGame game={game} onExit={() => {}} />);
    expect(output).toContain(games[game].title);
    expect(output).toContain('Back to Frat House');
    expect(output).toContain('Your turn');
    expect(output).toContain('Restart game');
    expect(output).toContain('Game rules');
    expect(output).toContain('Switch to two players');
    expect(output).toContain(games[game].action);
    expect(output).not.toMatch(/NaN|Infinity/);
    const ids = [...output.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const targets = [...output.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    expect(new Set(ids).size).toEqual(ids.length);
    expect(targets.every((target) => ids.includes(target))).toBe(true);
  });
  it.each(gamesList)('replays %s from public state without changing previous positions', (game) => {
    const state = start(game);
    const saved = structuredClone(state);
    const attempt = houseShot(state);
    const a = takeShot(state, attempt);
    const b = takeShot(state, attempt);
    expect(a).toEqual(b);
    expect(state).toEqual(saved);
    expect(a.next.turns).toEqual(1);
    expect(a.duration).toBeGreaterThan(0);
    expect(a.duration).toBeLessThan(5.2);
  });
  it.each(gamesList)('can finish %s against the house and restart in one device', (game) => {
    let s = start(game);
    for (let i = 0; i < 60 && s.result === null; i++) {
      const target = (game === 'pong' ? cups[s.cups[s.turn][0]] : initialAim(s)) ?? bull;
      const attempt = s.turn || game === 'pool' ? houseShot(s) : { aim: target, force: 0.5 };
      const shot = takeShot(s, attempt);
      expect(shot.next.scores[s.turn]).toBe(s.scores[s.turn] + shot.points);
      expect(shot.next.scores[1 - s.turn]).toBe(s.scores[1 - s.turn]);
      s = shot.next;
    }
    expect(s.result).not.toBeNull();
    expect(() => takeShot(s, houseShot(s))).toThrow('complete');
    expect(start(game).scores).toEqual([0, 0]);
  });
  it('clears cups once per player, with rim bounces and undershoots', () => {
    const s = start('pong');
    const clean = takeShot(s, { aim: cups[5], force: 0.5 });
    expect(clean.points).toEqual(1);
    expect(clean.next.cups[0]).not.toContain(5);
    expect(clean.next.cups[1]).toEqual([0, 1, 2, 3, 4, 5]);
    const rim = takeShot(clean.next, { aim: { x: cups[5].x + 31, y: cups[5].y }, force: 0.5 });
    expect(rim.rim).toEqual(cups[5]);
    expect(rim.next.scores).toEqual([1, 0]);
    expect(takeShot(rim.next, { aim: cups[5], force: 0.5 }).points).toBe(0);
    expect(takeShot(s, { aim: cups[5], force: 0 }).next.last).toEqual('Too short');
    expect(takeShot(s, { aim: cups[0], force: 1 }).next.last).toEqual('Too long');
  });
  it('requires a new aim after the opening cup, with each player keeping their rack', () => {
    const s = start('pong');
    const first = takeShot(s, { aim: initialAim(s), force: 0.5 }).next;
    const second = takeShot(first, { aim: initialAim(first), force: 0.5 }).next;
    expect(second.scores).toEqual([1, 1]);
    expect(takeShot(second, { aim: initialAim(second), force: 0.5 }).points).toBe(0);
    expect(takeShot(second, { aim: cups[4], force: 0.5 }).points).toBe(1);
  });
  it('leaves the winning rack on the table and the winning cup upside down', () => {
    for (const game of ['flip', 'pong'] as const) {
      let s = start(game);
      for (let turn = 0; turn < 12 && s.result === null; turn++) {
        s = takeShot(s, { aim: cups[s.cups[s.turn][0]], force: 0.5 }).next;
      }
      expect(s.result).toBe(0);
      expect(s.turn).toBe(s.result);
      if (game === 'pong') expect(s.cups[s.turn]).toEqual([]);
    }
  });
  it('uses the timing band for a stable upside down landing and the next cup spins faster', () => {
    const s = start('flip');
    const ideal = Math.PI / 2 / 2.75;
    expect(timing(s, ideal)).toBeCloseTo(0.5);
    const spin = takeShot(s, { aim: bull, force: timing(s, ideal) });
    expect(spin.flip?.rotation).toBeCloseTo(Math.PI);
    for (const force of [0, 0.23, 0.73, 1])
      expect(takeShot(s, { aim: bull, force }).points).toBe(0);
    for (const force of [0.38, 0.49, 0.62])
      expect(takeShot(s, { aim: bull, force }).points).toBe(1);
    const next = takeShot(spin.next, { aim: bull, force: 0.87 }).next;
    expect(timing(next, ideal)).toBeGreaterThan(0.5);
    expect(next.scores).toEqual([1, 0]);
  });
  it('scores every sector at the drawn angle, including doubles, trebles and bull', () => {
    expect(dartsScore(bull).points).toEqual(50);
    expect(dartsScore({ ...bull, x: bull.x + 12 }).points).toEqual(25);
    expect(dartsScore({ ...bull, y: 0 }).points).toEqual(0);
    numbers.forEach((n, i) => {
      for (const [r, mul] of [
        [64, 1],
        [103, 3],
        [141, 1],
        [169, 2],
      ]) {
        const a = (i * Math.PI) / 10;
        expect(
          dartsScore({ x: bull.x + Math.sin(a) * r, y: bull.y - Math.cos(a) * r }).points,
        ).toEqual(n * mul);
      }
    });
  });
  it('counts exactly three throws a seat and settles a tie', () => {
    let s = start('darts');
    for (let i = 0; i < 6; i++) {
      expect(s.result).toBeNull();
      s = takeShot(s, { aim: bull, force: 0.5 }).next;
    }
    expect(s.result).toBe('draw');
    expect(s.scores).toEqual([150, 150]);
    expect(s.darts).toHaveLength(6);
  });
  it('keeps keyboard and pointer aim within reach and supports fine adjustments', () => {
    const s = start('pool');
    const aim = initialAim(s);
    expect(Math.abs(angleOf(s, nudge(s, aim, -1, 0, true)))).toBeLessThan(
      Math.abs(angleOf(s, nudge(s, aim, -1, 0))),
    );
    expect(nudge(start('darts'), bull, 0, -1, true).y).toBe(bull.y - 1);
    expect(tablePoint('pong', { x: 0, y: 500 })).toMatchObject({ x: 113, y: 310 });
    expect(tablePoint('darts', { x: 900, y: 500 })).toMatchObject({ x: 455, y: 421 });
  });
});
describe('seven ball physics', () => {
  const clearPot: Ball[] = [
    { id: 0, x: 370, y: 255 },
    { id: 1, x: 370, y: 111 },
  ];
  it('traces first impact and the cushion, even for a near miss', () => {
    expect(guide(rack(), 0).contact?.id).toBe(1);
    expect(guide(clearPot, -Math.PI / 2).end.y).toBeCloseTo(139);
    expect(guide(clearPot, Math.PI / 2).end.y).toBeCloseTo(cloth.bottom - radius);
    expect(guide([clearPot[0], { ...clearPot[1], x: 399 }], -Math.PI / 2).contact).toBeUndefined();
  });
  it('a clean pot keeps the turn while a scratch passes and re-spots the cue', () => {
    const state = { ...start('pool'), balls: clearPot };
    const shot = takeShot(state, { aim: { x: 370, y: 36 }, force: 0.51 });
    expect(shot.next.turn).toBe(0);
    expect(shot.pool?.potted).toEqual([1]);
    expect(shot.next.scores).toEqual([1, 0]);
    const foul = takeShot(state, { aim: { x: 370, y: 400 }, force: 0.54 });
    expect(foul.pool?.scratch).toBe(true);
    expect(foul.next.turn).toBe(1);
    expect(foul.next.balls[0]).toEqual({ x: 205, y: 202, id: 0 });
    expect(foul.next.scores).toEqual([0, 0]);
    expect(spotCue([{ x: 205, y: 202, id: 1 }]).y).not.toBe(202);
  });
  it('uses a viable path to the middle pocket for an unobstructed ball', () => {
    const suggestion = lineUp(clearPot, 5);
    expect(strike(clearPot, unit(suggestion.angle), suggestion.power).potted).toEqual([1]);
  });
  it('limits replay size, keeps balls inside the cushions and tracks all potted IDs across varied breaks', () => {
    const initial = rack();
    for (let n = 0; n < 45; n++) {
      const shot = strike(initial, unit((n * 2.38) % 6.28), 0.33 + ((n * 11) % 68) / 100);
      expect(shot.frames.length).toBeLessThanOrEqual(301);
      expect(shot.end[0].id).toBe(0);
      expect([...shot.potted.filter(Boolean), ...shot.end.map((b) => b.id)].sort()).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7,
      ]);
      expect(shot.end.every((b) => b.x >= 54 && b.x <= 686 && b.y >= 51 && b.y <= 353)).toBe(true);
      for (const a of shot.end)
        for (const b of shot.end) {
          if (a.id < b.id) expect(distance(a, b)).toBeGreaterThan(27.95);
        }
    }
  });
});
