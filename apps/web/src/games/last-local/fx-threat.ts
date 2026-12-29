import { BOSS_RUSH_RANGE, BOSS_SHOT_RANGE, bossRushing, bossWarnings } from './bosses';
import { sightLine } from './combat-vfx';
import { LUNGE_RANGE } from './field-lunge';
import { clamp } from './sim-geometry';
import type { Mob, SimState } from './sim-model';
import type { Point } from './types';
import type { View } from './world';

type Lane = {
  source: Mob;
  length: number;
  angle: number;
  rush: boolean;
  radius: number;
  eta: number;
};

// Emphasis only. An attack keeps its committed path as the player dodges.
// Compare the leading edge of each hit volume, rather than the nearest body.
function arrival(e: Mob, p: Point, angle: number, length: number, radius: number, speed: number) {
  const x = p.x - e.x,
    y = p.y - e.y;
  const along = x * Math.cos(angle) + y * Math.sin(angle);
  const across = x * Math.sin(angle) - y * Math.cos(angle);
  const disc = radius * radius - across * across;
  if (disc < 0) return Infinity;
  const half = Math.sqrt(disc);
  if (along + half < 0 || along - half > length) return Infinity;
  return e.windup + Math.max(0, along - half) / speed;
}

export function attackLanes(s: SimState, lanes: Lane[] = []) {
  lanes.length = 0;
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.windup <= 0 || e.elite) continue;
    const boss = e.kind === 'boss';
    const rush = boss
      ? bossRushing(s.map, e)
      : e.kind === 'charger' || e.strain === 'sprinter' || !!e.shoulder;
    const range = !rush
      ? BOSS_SHOT_RANGE
      : boss
        ? BOSS_RUSH_RANGE
        : e.strain === 'sprinter'
          ? 4.5
          : e.shoulder
            ? LUNGE_RANGE
            : 6.5;
    const radius = s.player.radius + (rush ? e.radius + 0.06 : 0.07);
    const angles = boss ? bossWarnings(s.map, e) : [e.angle];
    for (const angle of angles) {
      const end = sightLine(s, e, angle, range, rush ? 0.42 - 1e-6 : 0);
      const length = Math.hypot(end.x - e.x, end.y - e.y);
      if (length < 1e-5) continue;
      // Always show the full boss pattern and the single leading field lunge.
      // Ordinary charges travel at 10 units/s, spitter bolts at 6.6.
      const eta =
        boss || e.shoulder ? 0 : arrival(e, s.player, angle, length, radius, rush ? 10 : 6.6);
      lanes.push({ source: e, length, angle, rush, radius, eta });
    }
  }
  // Only active windups are sorted. Paint immediate contacts last.
  return lanes.sort((a, b) => b.eta - a.eta || b.source.id - a.source.id);
}

export function threatOverlay(c: CanvasRenderingContext2D) {
  const lanes: Lane[] = [];
  return (v: View, s: SimState, hero: Point) => {
    attackLanes(s, lanes);
    if (!lanes.length) return;
    c.save();
    // The same cutout protects the player in both projections. Clip only
    // incoming windups, leaving the reticle, impacts and real shots untouched.
    const gap = Math.max(15, v.scale * (s.map.overhead ? 0.79 : 0.72));
    c.beginPath();
    c.rect(0, 0, v.width, v.height);
    c.moveTo(hero.x + gap, hero.y);
    c.arc(hero.x, hero.y, gap, 0, Math.PI * 2);
    c.clip('evenodd');
    c.lineCap = c.lineJoin = 'round';
    const size = clamp(v.scale * 0.17, 4, 7);
    // Boss fans are guaranteed a full pattern. They do not use either of
    // the two bright ordinary attack slots.
    let first = lanes.length;
    while (first && lanes[first - 1].eta === 0) first--;
    for (let i = 0; i < lanes.length; i++) {
      const { source, angle, rush, radius, eta } = lanes[i];
      const boss = source.kind === 'boss';
      const focus = i >= first - 2 && eta < Infinity;
      const height = rush ? 0 : 1.04;
      const a = v.project(source, height);
      // A straight lane stays straight with depth, so measure it on screen there.
      const end = v.lens && {
        x: source.x + Math.cos(angle) * lanes[i].length,
        y: source.y + Math.sin(angle) * lanes[i].length,
      };
      const b = end && v.project(end, height);
      const length = b ? Math.hypot(b.x - a.x, b.y - a.y) : lanes[i].length * v.scale;
      const distance = Math.hypot(hero.x - a.x, (hero.y - a.y) / (b ? 1 : v.squash));
      const tail = !boss && !rush && eta < Infinity && distance < length;
      const color = source.shoulder ? '#ffdc92' : rush ? '#ffad75' : '#ff7358';
      c.save();
      c.translate(a.x, a.y);
      if (b) c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      else {
        c.scale(1, v.squash);
        c.rotate(angle);
      }
      // The bright part of a bolt ends at the operator. Leave the
      // continuation faint in case a dodge lets the bolt travel further.
      if (tail) {
        c.beginPath();
        c.moveTo(distance, 0);
        c.lineTo(length, 0);
        c.strokeStyle = '#ff79523d';
        c.lineWidth = 1;
        c.stroke();
      }
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(tail ? distance : length, 0);
      if (rush) {
        // Ground-space capsule preserves the exact dodge width in perspective.
        c.strokeStyle = source.shoulder ? '#ffa32b35' : focus ? '#ff55272b' : '#ff552715';
        if (end) {
          // The same lane on the ground: wider near the camera, narrower far away.
          c.restore();
          c.save();
          const px = -Math.sin(angle) * radius,
            py = Math.cos(angle) * radius;
          c.beginPath();
          for (const [q, side] of [
            [source, 1],
            [end, 1],
            [end, -1],
            [source, -1],
          ] as const) {
            const edge = v.project({ x: q.x + px * side, y: q.y + py * side });
            c.lineTo(edge.x, edge.y);
          }
          c.closePath();
          c.fillStyle = source.shoulder ? '#ffa32b35' : focus ? '#ff55272b' : '#ff552715';
          c.fill();
          c.translate(a.x, a.y);
          c.rotate(Math.atan2(b!.y - a.y, b!.x - a.x));
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(tail ? distance : length, 0);
        } else {
          c.lineWidth = 2 * radius * v.scale;
          c.stroke();
        }
      }
      c.globalAlpha = focus ? 0.86 : eta < Infinity ? 0.5 : 0.32;
      c.strokeStyle = '#300b15';
      c.lineWidth = focus ? 3.4 : 2.25;
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = focus ? 1.65 : 1.15;
      c.stroke();

      // One barb denotes a projectile, two a body charge. Keep the mark
      // close to the attacker, clear of the head and away from lane crossings.
      const offscreen = a.x < 0 || a.y < 0 || a.x > v.width || a.y > v.height;
      const tip = Math.min(
        length,
        offscreen && eta < Infinity
          ? distance - gap - 2 * size
          : source.radius * v.scale + 2.8 * size,
      );
      if (tip > size * 2 && (!boss || rush)) {
        c.globalAlpha = focus ? 1 : 0.8;
        c.beginPath();
        for (let j = 0; j < (rush ? 2 : 1); j++) {
          const x = tip - j * size * 1.24;
          c.moveTo(x - size, -size);
          c.lineTo(x, 0);
          c.lineTo(x - size, size);
        }
        c.strokeStyle = '#24101a';
        c.lineWidth = 4.5;
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = 2.2;
        c.stroke();
      }
      c.restore();
    }
    c.restore();
  };
}
