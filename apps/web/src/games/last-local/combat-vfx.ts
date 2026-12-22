import { recoil } from './combat-motion';
import { crossing, clamp } from './sim-geometry';
import { held, type Bullet, type SimState } from './sim-model';
import type { Cue, Point } from './types';
import type { View } from './world';

type Canvas = CanvasRenderingContext2D;
type Timed = Cue & { at: number; life: number };
const tau = 2 * Math.PI;
const ink = '#0b101be6';
const ivory = '#fff5d9';
const gold = '#ffcb70';
const height = 1.04;

// A centre line, up to the first obstruction. Spread, ricochets and seeking
// can change individual pellets' paths. Use the current gate state every frame.
export function sightLine(s: SimState, from: Point, angle: number, range: number, pad = 0) {
  const dx = Math.cos(angle) * range,
    dy = Math.sin(angle) * range;
  let t = 1;
  if (dx) t = Math.min(t, ((dx > 0 ? 40 - pad : pad) - from.x) / dx);
  if (dy) t = Math.min(t, ((dy > 0 ? 30 - pad : pad) - from.y) / dy);
  for (const wall of s.nav.walls) t = Math.min(t, Math.abs(crossing(from, dx, dy, wall, pad)));
  return { x: from.x + dx * t, y: from.y + dy * t };
}

function stroke(c: Canvas, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function disc(c: Canvas, x: number, y: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
}

function bolt(c: Canvas, x: number, y: number, dx: number, dy: number, color: string) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + dx * 0.35 + dy * 0.07, y + dy * 0.35 - dx * 0.07);
  c.lineTo(x + dx * 0.6 - dy * 0.055, y + dy * 0.6 + dx * 0.055);
  c.lineTo(x + dx, y + dy);
  stroke(c, color, 3.8);
  stroke(c, ivory, 1.25);
}

// The payload stays identifiable after swapping weapons. Fragments inherit the
// family, but the simulation tags them "plain" so they don't spawn full discs.
function payload(
  c: Canvas,
  b: Bullet,
  x: number,
  y: number,
  dx: number,
  dy: number,
  still: boolean,
) {
  const { effect, color } = b;
  if (effect === 'burn') {
    stroke(c, '#ff682b83', still ? 5 : 8);
    stroke(c, color, 3.6);
    disc(c, x, y, 2.4, ivory);
    if (!still) disc(c, x + dx * 1.26 - dy * 0.19, y + dy * 1.26 + dx * 0.19, 1.65, '#ffbb56');
    return;
  }
  stroke(c, color, 2.6);
  if (effect === 'plain') return disc(c, x, y, 2.2, ivory);
  c.save();
  c.translate(x, y);
  // Remaining distance, rather than display time, drives rotation. A paused
  // or reduced-motion view never spins the projectile.
  if (!still) c.rotate(-b.range * 0.82);
  if (effect === 'splash') {
    c.fillStyle = ink;
    c.fillRect(-5, -7, 10, 14);
    c.fillStyle = color;
    c.fillRect(-4, -5, 8, 10);
    c.fillStyle = ivory;
    c.fillRect(-3.5, -6, 7, 1.25);
    c.fillRect(-3.5, 4.75, 7, 1.25);
    c.rotate(-0.45);
    c.fillRect(-3.5, -1.25, 7, 2.5);
  } else if (effect === 'bounce') {
    // Serrated cutter with a dark hub. Cache no bitmaps or animation frames.
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      c.lineTo(5.1 * Math.cos(a), 5.1 * Math.sin(a));
      c.lineTo(7.6 * Math.cos(a + 0.19), 7.6 * Math.sin(a + 0.19));
    }
    c.closePath();
    stroke(c, ink, 2.5);
    c.fillStyle = ivory;
    c.fill();
    disc(c, 0, 0, 3.9, color);
    disc(c, 0, 0, 1.9, ink);
  } else if (effect === 'vortex') {
    disc(c, 0, 0, 6, ink);
    c.beginPath();
    c.arc(0, 0, 7, 0, 3.5);
    c.arc(0, 0, 4, 3.5, 6.6);
    stroke(c, color, 2.6);
    disc(c, 0, 0, 1.8, ivory);
  } else {
    disc(c, 0, 0, 7, color);
    disc(c, 0, 0, 6, '#141220');
    c.beginPath();
    c.arc(0, 0, 4.45, 0.2, 1.4);
    c.moveTo(-4.36, -0.88);
    c.arc(0, 0, 4.45, Math.PI + 0.2, Math.PI + 1.4);
    stroke(c, '#aaa5c0', 1.25);
    disc(c, 0, 0, 3, color);
    disc(c, 0, 0, 1, ivory);
  }
  c.restore();
}

// Widths are CSS pixels. Scale length with the projected velocity, even on a
// ricochet. Keep the family of an in-flight round through weapon swaps.
function round(c: Canvas, v: View, b: Bullet, still: boolean, s: SimState) {
  const { x, y } = v.project(b, height);
  const margin = b.family === 'Laser' ? 240 : 70;
  if (x < -margin || x > v.width + margin || y < -margin || y > v.height + margin) return;
  if (b.hostile) {
    // A short tail distinguishes incoming fire from stationary drops and shows travel direction.
    const tail = (still ? 7 : 13) / Math.max(1, Math.hypot(b.vx, b.vy * v.squash));
    c.beginPath();
    c.moveTo(x - b.vx * tail, y - b.vy * v.squash * tail);
    c.lineTo(x, y);
    stroke(c, ink, 6);
    stroke(c, '#ff8765', 3);
    disc(c, x, y, 8, ink);
    disc(c, x, y, 6.4, '#fe5234');
    disc(c, x, y, 3, ivory);
    return;
  }
  const { family, color } = b;
  if (family === 'Laser') {
    // A short pulse trails the simulated cutting head. Trim the tail against
    // cover after a ricochet, and avoid projecting it behind the firing hand.
    const speed = Math.hypot(b.vx, b.vy) || 1;
    const source = s.partner && b.owner === s.partner.id ? s.partner : s.player;
    const ahead = ((b.x - source.x) * b.vx + (b.y - source.y) * b.vy) / speed;
    const length = Math.min(speed * (still ? 0.018 : 0.055), 240 / v.scale);
    const returning = (b.effect === 'bounce' || b.extra === 'bounce') && !b.bounce;
    const span = returning ? length : Math.min(length, Math.max(0.14, ahead - 0.83));
    const tail = v.project(sightLine(s, b, Math.atan2(-b.vy, -b.vx), span), height);
    c.beginPath();
    c.moveTo(tail.x, tail.y);
    c.lineTo(x, y);
    stroke(c, ink, 6);
    stroke(c, color, 4.6);
    stroke(c, '#f7ffff', 1.55);
    disc(c, x, y, 3, color);
    disc(c, x, y, 1.8, ivory);
    return;
  }
  const fan = family === 'Shotgun' || family === 'Scatter';
  const rail = family === 'Rail' || family === 'Marksman';
  const heavy = family === 'Revolver' || family === 'LMG';
  const scale =
    Math.min(v.scale, 60) *
    (still || fan ? 0.011 : rail ? 0.028 : family === 'SMG' ? 0.016 : 0.022);
  const dx = -b.vx * scale,
    dy = -b.vy * scale * v.squash;
  if (family === 'Arc') return bolt(c, x, y, dx, dy, color);
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + dx, y + dy);
  if (family === 'Oddity') return payload(c, b, x, y, dx, dy, still);
  if (family === 'Pistol') {
    stroke(c, ink, 4.7);
    stroke(c, color, 2.9);
    disc(c, x, y, b.effect === 'shove' ? 3.8 : 2.8, color);
    disc(c, x, y, 1.45, ivory);
  } else if (family === 'Ray') {
    // Retro plasma with a tilted orbital ring and a glass highlight.
    stroke(c, color, 4.3);
    const radius = b.effect === 'splash' || b.effect === 'vortex' ? 7 : 5.4;
    disc(c, x, y, radius + 1.4, ink);
    disc(c, x, y, radius, color);
    c.beginPath();
    c.ellipse(x, y, radius + 4, radius * 0.47, -0.63, 0, tau);
    stroke(c, ivory, 1.25);
    disc(c, x - 1, y - 1.3, 2.1, ivory);
  } else if (family === 'Launcher') {
    stroke(c, '#e2c19988', 3);
    disc(c, x, y, 5.7, color);
    disc(c, x, y, 3.6, ink);
    disc(c, x, y, 1.7, ivory);
  } else if (family === 'Flame') {
    stroke(c, '#ff713072', 7);
    disc(c, x, y, 4.4, color);
    disc(c, x, y, 2, '#ffe9a0');
  } else if (family === 'Frost') {
    stroke(c, color, 3);
    c.beginPath();
    c.moveTo(x - 4, y);
    c.lineTo(x, y + 5);
    c.lineTo(x + 4, y);
    c.lineTo(x, y - 5);
    c.closePath();
    stroke(c, color, 2.5);
    c.fillStyle = '#d8fcff';
    c.fill();
  } else {
    stroke(c, color, fan ? 2.6 : heavy || rail ? 4.9 : 3.6);
    if (fan) disc(c, x, y, 1.5, ivory);
    else stroke(c, ivory, rail ? 2.15 : 1.45);
  }
}

function impact(c: Canvas, v: View, f: Timed, age: number, still: boolean) {
  const { x, y } = v.project(f, height);
  const color = f.color ?? gold;
  const u = clamp(v.scale, 25, 64);
  const margin = u * 2.4;
  if (
    f.type !== 'link' &&
    (x < -margin || x > v.width + margin || y < -margin || y > v.height + margin)
  )
    return;
  c.globalAlpha = 1 - age * age;
  if (f.type === 'link' && f.to) {
    const p = v.project(f.to, height);
    bolt(c, x, y, p.x - x, p.y - y, color);
    return;
  }
  if (f.type === 'blast') {
    const r = u * (still ? 1.55 : (1 - (1 - age) ** 3) * 2.2);
    c.beginPath();
    c.ellipse(x, y, r, r * v.squash, 0, 0, tau);
    stroke(c, color, 2.5 - age);
    return;
  }
  // A body hit fans sparks along the contact normal. Ricochets and
  // armour use the separate radial chips below.
  if (f.type === 'hit' && !still && f.to && Math.hypot(f.to.x - f.x, f.to.y - f.y) > 0.02) {
    const heading = Math.atan2(f.to.y - f.y, f.to.x - f.x);
    const heavy =
      f.family === 'Rail' ||
      f.family === 'Marksman' ||
      f.family === 'Shotgun' ||
      f.family === 'Revolver';
    const reach = u * (heavy ? 0.85 : 0.56);
    const length = reach * (1 - (1 - age) ** 2);
    c.save();
    c.translate(x, y);
    c.scale(1, v.squash);
    c.rotate(heading);
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(0.37 * length, side * length * 0.43);
      c.lineTo(0.54 * length + (1 - age) * reach * 0.18, side * (length * 0.68 + 2));
      c.moveTo(-length * 0.68, side * length * 0.33);
      c.lineTo(-length * 0.68 - (1 - age) * reach * 0.25, side * (length * 0.4 + 1));
    }
    stroke(c, color, heavy ? 2.4 : 1.65);
    if (age < 0.6) disc(c, 0, 0, (heavy ? 5 : 3) * (1 - age), ivory);
    c.restore();
    return;
  }
  const kill = f.type === 'kill';
  if (kill && !f.fallen) {
    // A split mask briefly marks the defeat without covering the dropped item.
    const size = clamp(0.3 * u, 8, 14) * (still ? 1 : 1 - age * 0.48);
    for (const side of [-1, 1]) {
      const d = side * size;
      const x0 = x + (still ? 0.1 : age * 1.3) * d;
      const y0 = y + (still ? 0 : age * (age - 0.5) * u);
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(x0, y0 - size);
      c.lineTo(x0 + d, y0 - 0.6 * size);
      c.lineTo(x0 + d * 0.75, y0 + 0.5 * size);
      c.lineTo(x0, y0 + size);
      c.closePath();
      c.fill();
      stroke(c, color, 1.45);
      c.beginPath();
      c.moveTo(x0 + 0.2 * d, y0);
      c.lineTo(x0 + 0.62 * d, y0 - 0.2 * size);
      stroke(c, ivory, 2);
    }
  } else if (age < 0.48 && !still) {
    disc(c, x, y, f.to ? 4 : 2, ivory);
  }
  if (still && kill) return;
  const radius = u * (f.fallen ? 0.61 : kill ? 0.95 : f.to ? 0.5 : 0.29);
  // Seed spokes in world space. Moving the camera must not spin the sparks.
  const n = still ? 4 : kill ? 7 : f.to ? 5 : 3;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = f.x * 4 + f.y + (i * tau) / n;
    const dx = Math.cos(a) * radius,
      dy = Math.sin(a) * radius * v.squash;
    const d = still ? 0.37 : (kill ? 0.46 : 0.12) + age * (i % 2 ? 0.7 : 0.45);
    c.moveTo(x + dx * d, y + dy * d);
    c.lineTo(x + dx * (d + 0.26), y + dy * (d + 0.26));
  }
  stroke(c, color, f.fallen ? 1.65 : kill ? 2.8 : f.to ? 2.15 : 1.4);
}

function reticle(c: Canvas, x: number, y: number, hit: boolean, kill: boolean, kick = 0) {
  const r = (kill ? 13 : 10) + kick,
    gap = 4 + kick;
  const color = kill ? gold : ivory;
  c.save();
  c.translate(x, y);
  if (hit) c.rotate(Math.PI / 4);
  c.beginPath();
  for (const sign of [-1, 1]) {
    c.moveTo(gap * sign, 0);
    c.lineTo(r * sign, 0);
    c.moveTo(0, gap * sign);
    c.lineTo(0, r * sign);
  }
  stroke(c, ink, 4.3);
  stroke(c, color, hit ? 2.6 : 1.55);
  disc(c, 0, 0, 2, ink);
  disc(c, 0, 0, 1.3, color);
  c.restore();
}

export function combatVfx(c: Canvas) {
  const queue: Timed[] = [];
  let shotAt = -Infinity,
    hitAt = -Infinity,
    killAt = -Infinity;
  let dash: Point | undefined;
  return {
    clear() {
      queue.length = 0;
      dash = undefined;
      shotAt = hitAt = killAt = -Infinity;
    },
    add(f: Cue, at: number) {
      if (f.type === 'shot') {
        shotAt = at;
        return;
      }
      if (f.type === 'dash') {
        dash = f;
        return;
      }
      if (f.type !== 'kill' && f.type !== 'hit' && f.type !== 'link' && f.type !== 'blast') return;
      if (f.type === 'hit') {
        // Only enemy contacts have a target. A round stopping at a wall still
        // sparks but must never award a hit marker.
        if (f.to) hitAt = at;
        const prev = queue[queue.length - 1];
        if (
          prev?.type === 'hit' &&
          prev.at === at &&
          !!f.to === !!prev.to &&
          Math.hypot(prev.x - f.x, prev.y - f.y) < 0.35
        )
          return;
      }
      if (f.type === 'kill' && at === hitAt) killAt = at;
      if (queue.length === 72) queue.shift();
      queue.push({ ...f, at, life: f.type === 'hit' ? 0.14 : f.type === 'link' ? 0.18 : 0.32 });
    },
    draw(v: View, s: SimState, still: boolean, cursor?: Point) {
      const p = s.player;
      const here = v.project(p, height);
      c.save();
      c.lineJoin = c.lineCap = 'round';
      if (p.dashTime > 0 && dash && !still) {
        const start = v.project(dash, height);
        c.beginPath();
        c.moveTo(start.x, start.y);
        c.lineTo(here.x, here.y);
        stroke(c, '#70f9f33d', v.scale * 0.46);
        stroke(c, '#acfffc9e', 2.1);
      }

      const end = v.project(sightLine(s, p, p.angle, held(s).gun.range), height);
      const dx = end.x - here.x,
        dy = end.y - here.y;
      const distance = Math.hypot(dx, dy);
      const start = Math.min(1, v.scale / (distance || 1));
      if (p.hp > 0 && start < 1) {
        c.beginPath();
        c.moveTo(here.x + dx * start, here.y + dy * start);
        c.lineTo(end.x, end.y);
        c.setLineDash([2, 7]);
        stroke(c, p.reload ? '#ffcf7f80' : '#f5fbff83', 1.4);
        c.setLineDash([]);
      }
      if (p.hp > 0) {
        disc(c, end.x, end.y, 3.5, ink);
        disc(c, end.x, end.y, 2.1, gold);
      }
      let kept = 0;
      for (const f of queue) {
        const age = (s.time - f.at) / f.life;
        if (age >= 1) continue;
        queue[kept++] = f;
        impact(c, v, f, age, still);
      }
      queue.length = kept;
      c.globalAlpha = 1;
      for (const b of s.shots) if (!b.hostile && b.delay <= 0) round(c, v, b, still, s);
      for (const b of s.shots) if (b.hostile && b.delay <= 0) round(c, v, b, still, s);
      if (p.hp <= 0) {
        c.restore();
        return;
      }
      const kill = s.time - killAt < 0.16,
        hit = kill || s.time - hitAt < 0.11;
      const gun = held(s).gun;
      const kick =
        4 * recoil(gun, s.time - shotAt, still || (!!p.lastShotGun && gun.id !== p.lastShotGun));
      if (cursor) reticle(c, cursor.x, cursor.y, hit, kill, kick);
      else if (hit || kick > 0) {
        const t = Math.min(1, (3.25 * v.scale) / (distance || 1));
        reticle(c, here.x + t * dx, here.y + t * dy, hit, kill, kick);
      }
      c.restore();
    },
  };
}
