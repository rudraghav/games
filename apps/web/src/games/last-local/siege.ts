import { clear, distance, inside } from './sim-geometry';
import { roundSize } from './pressure';
import { random, type SimState } from './sim-model';
import type { EnemyKind, Point } from './types';

type Formation = {
  name: string;
  hint: string;
  // Each rank repeats a short, predictable squad. A squad is counted by spawn
  // order, independent of how many simultaneous slots a player frees up.
  squad: string;
  lanes: number;
  batch: number;
  interval: number;
};
const formations: Formation[] = [
  {
    name: 'Flank rush',
    hint: 'Runners close from both sides. Break through an end.',
    squad: 'rwwwwrwww',
    lanes: 2,
    batch: 34,
    interval: 3.2,
  },
  {
    name: 'Iron wall',
    hint: 'Cut around the brutes. Fire down the columns behind them.',
    squad: 'bwwwwwrwwwwrwwwwww',
    lanes: 1,
    batch: 26,
    interval: 2.6,
  },
  {
    name: 'Crossfire',
    hint: 'Three squads of spitters. Use corners to break their sight.',
    squad: 'swwwwrwwwwwwwwrww',
    lanes: 3,
    batch: 24,
    interval: 2.1,
  },
  {
    name: 'Stampede',
    hint: 'Sidestep the charge, then turn and fire into the pack.',
    squad: 'cwwwrwwrwcwwwwwrww',
    lanes: 2,
    batch: 35,
    interval: 3.1,
  },
  {
    name: 'Twin siege',
    hint: 'Two bosses arrive in sequence. Focus down the first.',
    squad: 'rwwwrwwwcwwwwrwwswwwrwwwbwwww',
    lanes: 4,
    batch: 30,
    interval: 2.6,
  },
  {
    name: 'Red tide',
    hint: 'Fast packs arrive in short bursts. Keep a dodge in reserve.',
    squad: 'rrwwrwwrw',
    lanes: 3,
    batch: 17,
    interval: 1.5,
  },
  {
    name: 'Hammerfall',
    hint: 'Chargers break ahead of the brutes. Pull them into cover.',
    squad: 'bwwwcwwwrwwwcwww',
    lanes: 1,
    batch: 39,
    interval: 3.2,
  },
  {
    name: 'Dead angle',
    hint: 'Slip behind cover as the second firing line winds up.',
    squad: 'sswwwrwwwrwwwwrwwwwrwwww',
    lanes: 2,
    batch: 22,
    interval: 1.85,
  },
  {
    name: 'Whirlpool',
    hint: 'The next pack sweeps in from another angle. Keep turning.',
    squad: 'cwrwwrwwbwrrwwwrwwwrww',
    lanes: 4,
    batch: 24,
    interval: 1.8,
  },
  {
    name: 'Breach',
    hint: 'Save a power for the second boss and its armored escort.',
    squad: 'bwwwcwwwswwrwwrwwwrww',
    lanes: 3,
    batch: 32,
    interval: 2.4,
  },
  {
    name: 'Switchback',
    hint: 'Runners turn the corner with each pack. Move across their path.',
    squad: 'rrrwwwcwwwwwwrwww',
    lanes: 1,
    batch: 19,
    interval: 1.45,
  },
  {
    name: 'Barricade',
    hint: 'Brutes and spitters hold opposite ends. Slip out sideways.',
    squad: 'bbwwwswwwwrwwwwwwwrwwwwwww',
    lanes: 2,
    batch: 36,
    interval: 2.65,
  },
  {
    name: 'Blind spot',
    hint: 'Listen for runners behind your aim. Turn as the line breaks.',
    squad: 'rrwswwrwwwrwww',
    lanes: 1,
    batch: 23,
    interval: 1.75,
  },
  {
    name: 'Scissors',
    hint: 'Chargers cut across four lanes. Dodge through a gap.',
    squad: 'ccwwwwrwwwcwwwwwbwwwrwwww',
    lanes: 4,
    batch: 29,
    interval: 2.1,
  },
  {
    name: 'Last stand',
    hint: 'Pierce the first column. The second boss is flanked by runners.',
    squad: 'bwwwswwwwcwwrwwwwrwwrwww',
    lanes: 1,
    batch: 31,
    interval: 2.25,
  },
];
export function formation(s: SimState): Formation {
  return formations[(Math.max(1, s.wave) - 1) % formations.length];
}

export const siegeSize = (s: SimState) => roundSize(s, Math.min(340, 116 + 28 * s.wave));
const enemies: Record<string, EnemyKind> = {
  w: 'walker',
  c: 'charger',
  b: 'brute',
  r: 'runner',
  s: 'spitter',
};

export function siegeKind(s: SimState): EnemyKind {
  const size = siegeSize(s),
    n = size - s.toSpawn;
  if (s.wave % 5 === 0 && (n === Math.floor(size * 0.4) || n === Math.floor(size * 0.8))) return 'boss';
  // The second half of the finale opens into a pincer with a fast escort.
  const squad = s.wave % 15 === 0 && n >= size / 2 ? 'rrwwwcwwwrwwswwwrwwbwwww' : formation(s).squad;
  return enemies[squad[n % squad.length]];
}

// Give the player a visible exit on clear floor. A lane into a wall is a
// trap, especially when a round begins next to a shop or near a corner.
function escape(s: SimState, angle: number) {
  const p = s.player;
  let best = angle,
    far = 0;
  for (let i = 0; i < 32; i++) {
    const a = angle + (i * Math.PI) / 16,
      dx = Math.cos(a),
      dy = Math.sin(a);
    for (let length = 10; length > far; length--) {
      const q = { x: p.x + length * dx, y: p.y + length * dy };
      if (q.x < 0.5 || q.x > 39.5 || q.y < 0.5 || q.y > 29.5 || !clear(p, q, s.nav.walls, 0.41999)) continue;
      best = a;
      far = length;
      if (far === 10) return best;
      break;
    }
  }
  return best;
}

// A staggered grid spaces even a corner spawn. Sort by distance to the
// nearest flank, keeping candidates in reserve behind blocked approaches.
// No random retry loops. Only count an enemy after a legal placement.
export function siegeRanks(
  s: SimState,
  count: number,
  opening: boolean,
  place: (s: SimState, spot: Point) => void,
) {
  const p = s.player;
  const phase = s.wave % formations.length;
  const spawned = siegeSize(s) - s.toSpawn;
  const lanes = phase === 0 && spawned >= siegeSize(s) / 2 ? 2 : formation(s).lanes;
  // A single lane clusters opposite the axis. Keep a safe opening lane,
  // then advance around the compass or approach from behind the crosshair.
  let axis = random(s) * Math.PI * 2;
  if (!opening && phase === 11) axis = (Math.floor(spawned / formation(s).batch) * Math.PI) / 2;
  if (!opening && phase === 13) axis = p.angle;
  if (!opening && phase === 14) axis = (Math.floor(spawned / formation(s).batch) * Math.PI) / 4;
  const out = opening ? escape(s, axis) : axis;
  const dx = Math.cos(out),
    dy = Math.sin(out);
  const candidates: (Point & { score: number })[] = [];
  const min = opening ? 6.4 : 9.4;
  for (let j = 0; j < 30; j++) {
    const y = 0.75 + j * 0.98,
      py = y - p.y;
    for (let i = 0; i < 37; i++) {
      const x = 0.75 + i * 1.055 + (j % 2) * 0.5275,
        px = x - p.x;
      const distance2 = px * px + py * py;
      if (distance2 < min * min) continue;
      if (opening && distance2 < 121 && px * dx + py * dy > 0 && Math.abs(px * dy - py * dx) < 1.95) continue;
      const q = { x, y };
      if (s.nav.walls.some((w) => inside(q, w, 0.46))) continue;
      const radius = Math.sqrt(distance2);
      const a = Math.atan2(py, px) - out;
      // The chosen exit is between the two nearest prongs. Reinforcements
      // arrive in tighter groups to allow a short sweep with the right stick.
      const side = Math.cos(a * lanes);
      const edge = opening ? Math.max(0, Math.abs(py) - 6.45) + Math.max(0, Math.abs(px) - 9.7) : 0;
      candidates.push({ x, y, score: radius + side * (opening ? 2.8 : 4.6) + edge * 4 });
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  for (const q of candidates) {
    if (
      s.enemies.some((e) => Math.abs(e.x - q.x) < 0.95 && Math.abs(e.y - q.y) < 0.95 && distance(e, q) < 0.95)
    )
      continue;
    place(s, q);
    if (--count === 0) break;
  }
}
