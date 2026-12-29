// House rules, with no accounts, purchases or drinks. A game between friends is decided by the
// server with the same rules in `backend/app/rooms/house_rules.py`; this file draws it.
// `house-shots.test.tsx` holds both to one answer sheet.
import { clamp, distance, lineUp, rack, strike, toward, type Ball, type Point } from './pool';

import type { HouseTable } from '../model/venues';
export type Game = HouseTable;
export type Seat = 0 | 1;
export interface Match {
  game: Game;
  turn: Seat;
  scores: [number, number];
  turns: number;
  result: Seat | 'draw' | null;
  cups: [number[], number[]];
  darts: { seat: Seat; at: Point }[];
  balls: Ball[];
  last: string;
}
export interface Attempt {
  aim: Point;
  // Normalised from zero (short) to one (long).
  force: number;
}
export interface Shot {
  next: Match;
  points: number;
  end: Point;
  duration: number;
  pool?: ReturnType<typeof strike>;
  flip?: { rotation: number; landing: number };
  rim?: Point;
  force: number;
}
export const games = {
  pong: { title: 'Beer Pong', target: 'Clear six cups', action: 'Throw' },
  flip: { title: 'Flip Cup', target: 'First to three', action: 'Flip' },
  darts: { title: 'Darts', target: 'Three darts each', action: 'Throw' },
  pool: { title: 'Pool', target: 'First to four', action: 'Shoot' },
};
export const cups: Point[] = [
  { x: 178, y: 113 },
  { x: 250, y: 113 },
  { x: 322, y: 113 },
  { x: 211, y: 175 },
  { x: 289, y: 175 },
  { x: 250, y: 240 },
];
export const bull = { x: 250, y: 216 };
export const dartRadius = 175;
export const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const rings = [0.047, 0.104, 0.556, 0.62, 0.925, 1];

export function dartsScore(p: Point) {
  const d = distance(p, bull) / dartRadius;
  if (d > 1) return { points: 0, label: 'Off the board' };
  if (d <= rings[0]) return { points: 50, label: 'Bullseye' };
  if (d <= rings[1]) return { points: 25, label: 'Outer bull' };
  const angle = Math.atan2(p.x - bull.x, bull.y - p.y);
  const n = numbers[(Math.round((angle * 10) / Math.PI) + 20) % 20];
  if (d > rings[4]) return { points: 2 * n, label: 'Double ' + n };
  if (d > rings[2] && d <= rings[3]) return { points: 3 * n, label: 'Treble ' + n };
  return { points: n, label: 'Single ' + n };
}

export function start(game: Game, first: Seat = 0): Match {
  return {
    game,
    turn: first,
    scores: [0, 0],
    turns: 0,
    result: null,
    last: '',
    balls: rack(),
    darts: [],
    cups: [cups.map((_, i) => i), cups.map((_, i) => i)],
  };
}

export function initialAim(s: Match) {
  switch (s.game) {
    case 'pong':
      // Give new players one lined-up throw. Clearing the front cup opens up the rack.
      return s.cups[s.turn].includes(5) ? cups[5] : { x: 250, y: 175 };
    case 'darts':
      return bull;
    case 'pool': {
      const [cue, ...balls] = s.balls;
      return balls.sort((a, b) => distance(cue, a) - distance(cue, b))[0] ?? bull;
    }
    case 'flip':
      return { x: 206, y: 240 };
  }
}

export function tablePoint(game: Game, p: Point) {
  switch (game) {
    case 'pong':
      return { x: clamp(p.x, 113, 387), y: clamp(p.y, 62, 310) };
    case 'pool':
      return { x: clamp(p.x, 0, 740), y: clamp(p.y, 0, 404) };
    default:
      return { x: clamp(p.x, 45, 455), y: clamp(p.y, 11, 421) };
  }
}

export function angleOf(s: Match, aim: Point) {
  return Math.atan2(aim.y - s.balls[0].y, aim.x - s.balls[0].x);
}

export function nudge(s: Match, p: Point, x: number, y: number, fine = false) {
  if (s.game === 'pool') {
    const a = angleOf(s, p) + (x || y) * (fine ? 0.002 : Math.PI / 90);
    return { x: s.balls[0].x + 95 * Math.cos(a), y: s.balls[0].y + 95 * Math.sin(a) };
  }
  const speed = fine ? 1 : 6;
  return tablePoint(s.game, { x: p.x + x * speed, y: p.y + y * speed });
}

export function timing(s: Match, seconds: number) {
  const rate = s.game === 'flip' ? 2.75 + s.scores[s.turn] * 0.35 : 2.2;
  return 0.5 - 0.5 * Math.cos(seconds * rate);
}

export function landing(s: Match, shot: Attempt) {
  const { x, y } = shot.aim;
  const miss = shot.force - 0.5;
  if (s.game === 'darts') {
    const offset = miss * 124;
    return { x: x + Math.sin(s.turns * 1.57 + 0.5) * offset, y: y - offset };
  }
  return { x: x + 26 * miss * Math.sin(s.turns * 1.6), y: y - 140 * miss };
}
export const flipTolerance = 0.129;

export function takeShot(s: Match, attempt: Attempt): Shot {
  if (s.result !== null) throw new Error('The match is complete');
  const seat = s.turn,
    nextSeat = (1 - seat) as Seat;
  const force = clamp(attempt.force, 0, 1);
  const next: Match = {
    ...s,
    scores: [...s.scores],
    turns: s.turns + 1,
    turn: nextSeat,
    cups: [...s.cups],
  };
  const shot: Shot = { next, force, points: 0, end: attempt.aim, duration: 0.86 };
  switch (s.game) {
    case 'pong': {
      const p = (shot.end = landing(s, { ...attempt, force }));
      const hit = s.cups[seat].find((id) => distance(cups[id], p) <= 22);
      const rim = s.cups[seat].find((id) => distance(cups[id], p) <= 35);
      if (hit !== undefined) {
        shot.points = 1;
        shot.end = cups[hit];
        next.cups[seat] = s.cups[seat].filter((id) => id !== hit);
        next.last = distance(cups[hit], p) < 9 ? 'Clean shot' : 'Cup in';
      } else if (rim !== undefined) {
        shot.rim = cups[rim];
        next.last = 'Off the rim';
        shot.duration = 1.03;
      } else next.last = force > 0.5 ? 'Too long' : force < 0.5 ? 'Too short' : 'Missed';
      break;
    }
    case 'flip': {
      const error = force - 0.5;
      shot.flip = { rotation: Math.PI * (1 + error * 1.42), landing: 314 + error * 168 };
      shot.duration = 0.71 + 0.28 * force;
      if (Math.abs(error) <= flipTolerance) {
        shot.points = 1;
        next.last = 'Landed';
      } else next.last = error < 0 ? 'Too soft' : 'Too hard';
      break;
    }
    case 'darts': {
      const p = (shot.end = landing(s, { ...attempt, force }));
      const hit = dartsScore(p);
      shot.points = hit.points;
      next.darts = [...s.darts, { at: p, seat }];
      next.last = hit.label;
      shot.duration = 0.5;
      break;
    }
    case 'pool': {
      const run = (shot.pool = strike(s.balls, toward(s.balls[0], attempt.aim), force));
      next.balls = run.end;
      shot.duration = 0.12 + (run.frames.length - 1) / 60;
      shot.points = run.potted.length - Number(run.scratch);
      if (shot.points && !run.scratch) next.turn = seat;
      next.last = run.scratch
        ? shot.points
          ? 'Scratch · pass'
          : 'Scratch'
        : shot.points
          ? 'Potted ' + shot.points
          : 'No pot';
      break;
    }
  }
  next.scores[seat] += shot.points;
  if (s.game === 'darts') {
    if (next.turns === 6) {
      const [a, b] = next.scores;
      next.result = a === b ? 'draw' : a > b ? 0 : 1;
    }
  } else if (next.scores[seat] >= (s.game === 'pool' ? 4 : s.game === 'pong' ? 6 : 3)) {
    next.result = seat;
    next.turn = seat;
  }
  return shot;
}

// Every choice depends only on the visible layout and how many turns have
// elapsed. The house gets the same release offsets and collision rules.
export function houseShot(s: Match): Attempt {
  if (s.game === 'pool') {
    const { angle, power } = lineUp(s.balls, s.turns);
    return {
      aim: { x: s.balls[0].x + Math.cos(angle) * 100, y: s.balls[0].y + Math.sin(angle) * 100 },
      force: power,
    };
  }
  const turn = 1 + Math.floor(s.turns / 2);
  const wobble = Math.sin(turn * 1.17 + 1);
  if (s.game === 'darts') return { aim: { x: 250, y: 106 }, force: 0.5 + wobble * 0.25 };
  const aim = s.game === 'pong' ? cups[s.cups[s.turn].at(-1) ?? 5] : initialAim(s);
  return { aim, force: 0.5 + wobble * 0.21 };
}
