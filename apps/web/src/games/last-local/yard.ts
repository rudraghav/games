import { cue, type SimState } from './sim-model';
import { inside } from './sim-geometry';
import type { Point } from './types';

type Doors = NonNullable<SimState['doors']>;

// Slats stop bodies, not projectiles. Keep them out of the visibility graph:
// enemies commit to the short route and attack the boards along it.
export function holdDoor(doors: Doors, p: Point, previousX: number) {
  for (const d of doors) {
    if (!d.hp || Math.abs(p.y - d.y) >= 2.42 || Math.abs(p.x - d.x) >= 0.92) continue;
    p.x = d.x + (previousX < d.x ? -0.92 : 0.92);
  }
}

export function updateDoors(s: SimState, dt: number) {
  if (!s.doors) return;
  for (const d of s.doors) {
    let pressure = 0,
      occupied = false;
    for (const e of s.enemies) {
      if (e.hp <= 0 || Math.abs(e.x - d.x) > 1.09 || Math.abs(e.y - d.y) > 2.42) continue;
      occupied = true;
      if (!d.hp || e.frozen > 0) continue;
      pressure += e.kind === 'boss' ? 48 : e.kind === 'brute' ? 20 : e.kind === 'charger' ? 16 : 7;
    }
    if (occupied) {
      d.repair = 0;
      if (d.hp > 0 && pressure >= 1) {
        d.hp = Math.max(0, d.hp - Math.min(48, pressure) * dt);
        if (!d.hp) cue(s, 'message', d, d.x < 20 ? 'West breach' : 'East breach');
      }
      continue;
    }
    // Stand beside the jamb, leaving the opening unobstructed. Never rebuild
    // across an occupied tile or collect a repair by running through the gap.
    const dx = Math.abs(s.player.x - d.x);
    if (d.hp < 100 && dx >= 0.92 - 1e-6 && dx < 2.4 && Math.abs(s.player.y - d.y) < 2.1) {
      d.repair += dt / 1.2;
      if (d.repair >= 1 - 1e-8) {
        d.hp = 100;
        d.repair = 0;
        cue(s, 'message', d, 'Boards repaired');
      }
    } else d.repair = 0;
  }
}

// Queue attackers outside the workshop in compact, irregular files.
// The open south passage prevents a player from defending both flanks forever.
export function yardRanks(s: SimState, count: number, place: (s: SimState, q: Point) => void) {
  const start = s.portal++ % 5;
  const size = count;
  for (let i = 0; i < 125 && count > 0; i++) {
    const j = (i + start) % 5,
      side = j % 2 === 0 ? 1 : -1;
    const k = Math.floor(i / 5);
    const south = j === 4;
    const row = Math.floor(k / 5);
    const d = 10.25 + row * 1.82 + (j > 1 ? 0.91 : 0);
    const q = south
      ? { x: 20 + ((k % 5) - 2) * 1.05 + (row % 2) * 0.43, y: 25.45 + row * 0.98 }
      : {
          x: 20 + side * d,
          y:
            15 +
            ((k % 5) - 2) * 1.12 +
            (j > 1 ? 0.46 : 0) +
            (row % 2 ? 0.24 : -0.24) +
            Math.sin(i * 1.7) * 0.1,
        };
    if (south && s.gateOpen && k % 2) q.y = 30 - q.y;
    if (
      q.x < 0.6 ||
      q.x > 39.4 ||
      q.y < 0.6 ||
      q.y > 29.4 ||
      Math.hypot(q.x - s.player.x, q.y - s.player.y) < 5.8
    )
      continue;
    if (s.nav.walls.some((w) => inside(q, w, 0.45))) continue;
    if (s.enemies.some((e) => Math.abs(e.x - q.x) < 0.91 && Math.abs(e.y - q.y) < 0.91)) continue;
    place(s, q);
    count--;
  }
  return size - count;
}
