import { drawFinish } from './kill-art';
import { blastRadius, collapseDamage } from './blast';
import { drawBlast } from './blast-art';
import { drawFracture } from './fracture-art';
import { canShatter } from './ice';
import { recoil } from './combat-motion';
import { roaming, crossing, clamp } from './sim-geometry';
import { held, operatorOf, type Bullet, type SimState } from './sim-model';
import type { Cue, Gun, Point } from './types';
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
  if (!roaming(s) && dx) t = Math.min(t, ((dx > 0 ? 40 - pad : pad) - from.x) / dx);
  if (!roaming(s) && dy) t = Math.min(t, ((dy > 0 ? 30 - pad : pad) - from.y) / dy);
  for (const wall of s.nav.walls) t = Math.min(t, Math.abs(crossing(from, dx, dy, wall, pad)));
  return { x: from.x + dx * t, y: from.y + dy * t };
}

// First contact along the unassisted centre ray. Test the hull the simulation
// uses for a direct shot, stopping at cover. This never changes the aim vector,
// predicts a moving target, or selects a target for the player.
export function firstContact(s: SimState, end: Point) {
  const p = s.player;
  const dx = end.x - p.x,
    dy = end.y - p.y;
  let nearest = Math.sqrt(dx * dx + dy * dy);
  if (nearest <= 0) return;
  const ux = dx / nearest,
    uy = dy / nearest;
  let target: SimState['enemies'][number] | undefined;
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const x = e.x - p.x,
      y = e.y - p.y;
    const r = e.radius + 0.07;
    const ahead = x * ux + y * uy;
    if (ahead <= 0 || ahead - r >= nearest) continue;
    const cross = x * uy - y * ux;
    if (cross < -r || cross > r) continue;
    const entry = ahead - Math.sqrt(Math.max(0, r * r - cross * cross));
    if (entry < nearest) {
      target = e;
      nearest = entry;
    }
  }
  return target;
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
    const way = v.bend(b, b.vx, b.vy, height);
    const tail = (still ? 7 : 13) / Math.max(1, Math.hypot(way.x, way.y));
    c.beginPath();
    c.moveTo(x - way.x * tail, y - way.y * tail);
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
    const source = operatorOf(s, b.owner);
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
  const short = family === 'SMG';
  const scale =
    Math.min(v.scale, 60) * (still || fan ? 0.011 : rail ? 0.032 : short ? 0.014 : 0.022);
  const way = v.bend(b, b.vx, b.vy, height);
  const dx = -way.x * scale,
    dy = -way.y * scale;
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
    if (fan) {
      stroke(c, color, 2.6);
      disc(c, x, y, 1.5, ivory);
      return;
    }
    // Shape each tracer around the projected velocity so a deflection also
    // turns its jacket. Keep the high-rate SMG to two simple strokes.
    if (short) {
      stroke(c, ink, 4.6);
      stroke(c, color, 2.2);
      return;
    }
    const heavy = family === 'Revolver' || family === 'LMG';
    const half = heavy ? 2.75 : rail ? 2.15 : 1.8;
    const width = half / Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const nx = -dy * width,
      ny = dx * width;
    // Tapered tails and a bright leading edge give a heading even on pause.
    c.lineTo(x + nx, y + ny);
    c.lineTo(x - nx, y - ny);
    c.lineTo(x + dx, y + dy);
    c.fillStyle = color;
    c.fill();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(
      x + dx * (rail ? 0.75 : heavy ? 0.23 : 0.48),
      y + dy * (rail ? 0.75 : heavy ? 0.23 : 0.48),
    );
    stroke(c, ivory, heavy ? 2.65 : 1.5);
    if (family === 'Rail') {
      // Parallel induction marks framing the slug.
      c.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        const ax = x + nx * 2.2 * side,
          ay = y + ny * 2.2 * side;
        c.moveTo(ax + dx * 0.16, ay + dy * 0.16);
        c.lineTo(ax + dx * 0.5, ay + dy * 0.5);
      }
      stroke(c, color, 1.35);
    } else if (family === 'Revolver') {
      disc(c, x, y, 3.7, color);
      disc(c, x, y, 2.1, ivory);
    }
  }
}

// Contact signatures are anchored to the actual impact normal. Keep the
// cluster small so sustained fire never hides adjacent enemies or drops.
function energyHit(c: Canvas, family: string | undefined, color: string, age: number, u: number) {
  const r = (0.1 + 0.34 * (1 - (1 - age) ** 2)) * u;
  if (family === 'Ray' || family === 'Laser') {
    // A ray pops like a bubble, a laser cuts a thin plane through the surface.
    const width = family === 'Ray' ? 0.76 : 0.21;
    c.beginPath();
    c.ellipse(0, 0, r * width, r, 0, 0.3, Math.PI - 0.3);
    c.moveTo(-r * width * Math.cos(0.3), -r * Math.sin(0.3));
    c.ellipse(0, 0, r * width, r, 0, Math.PI + 0.3, tau - 0.3);
    stroke(c, color, 2.6 - age);
    stroke(c, ivory, 0.9);
  } else if (family === 'Arc') {
    bolt(c, -0.21 * r, -r, 0.42 * r, 2 * r, color);
  } else if (family === 'Frost') {
    c.beginPath();
    for (let i = -1; i < 2; i++) {
      const tip = i ? r * 0.82 : r * 1.32,
        base = age * tip;
      const y = i * r;
      c.moveTo(base, y * 0.45 - 2.1);
      c.lineTo(tip, y);
      c.lineTo(base, y * 0.45 + 2.1);
      c.closePath();
    }
    c.fillStyle = color;
    c.fill();
    stroke(c, '#d8fcff', 1);
  } else return false;
  return true;
}

function impact(c: Canvas, v: View, f: Timed, age: number, still: boolean) {
  const { x, y } = v.project(f, f.blast ? 0 : height);
  const color = f.color ?? gold;
  const u = clamp(v.scale, 25, 64);
  const margin = f.blast
    ? v.scale * (f.blast === 'splash' ? blastRadius.splash : blastRadius.vortex) + 6
    : u * 2.4;
  if (
    f.type !== 'link' &&
    (x < -margin || x > v.width + margin || y < -margin || y > v.height + margin)
  )
    return;
  c.globalAlpha = 1 - age * age;
  if (f.contact && f.contact !== 'cache') {
    drawFracture(c, v, f, age, still);
    return;
  }
  if (f.type === 'link' && f.to) {
    const p = v.project(f.to, height);
    bolt(c, x, y, p.x - x, p.y - y, color);
    return;
  }
  if (f.type === 'blast') {
    if (f.blast) {
      drawBlast(c, v, x, y, f.blast, age, still, f);
      if (f.collapsed) {
        // One number per blast, even if it catches a dozen enemies.
        const label = 'Collapse +' + f.collapsed * collapseDamage;
        const top = y - clamp(v.scale * 1.85, 32, 90) - (still ? 0 : 12 * age);
        c.save();
        c.font = 'bold 13px system-ui';
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = ink;
        c.strokeText(label, x, top);
        c.fillStyle = '#e0caff';
        c.fillText(label, x, top);
        c.restore();
      }
      return;
    }
    const r = u * (still ? 1.55 : (1 - (1 - age) ** 3) * 2.2);
    c.beginPath();
    c.ellipse(x, y, r, r * v.squash, 0, 0, tau);
    stroke(c, color, 2.5 - age);
    return;
  }
  // A body hit fans sparks along the contact normal. Ricochets and
  // armour use the separate radial chips below.
  if (f.type === 'hit' && !still && f.to && Math.hypot(f.to.x - f.x, f.to.y - f.y) > 0.02) {
    const heading = f.angle ?? Math.atan2(f.to.y - f.y, f.to.x - f.x);
    const heavy =
      f.family === 'Rail' ||
      f.family === 'Marksman' ||
      f.family === 'Shotgun' ||
      f.family === 'Revolver';
    const reach = u * (heavy ? 0.85 : 0.56);
    const length = reach * (1 - (1 - age) ** 2);
    c.save();
    v.flat(c, f, height);
    c.rotate(heading);
    if (energyHit(c, f.family, color, age, u)) {
      if (age < 0.5) disc(c, 0, 0, 3 * (1 - age), ivory);
      c.restore();
      return;
    }
    c.beginPath();
    for (let side = -1; side <= 1; side += 2) {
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
  if (kill && f.fallen?.finish) {
    if (!still) {
      const a = f.fallen;
      drawFinish(
        c,
        f.fallen.finish,
        a.id,
        a.impactAngle ?? a.angle + Math.PI,
        x,
        y,
        u,
        v.squash,
        age,
      );
    }
    return;
  }
  if (kill && !f.fallen) {
    // A split mask briefly marks the defeat without covering the dropped item.
    const size = clamp(0.3 * u, 8, 14) * (still ? 1 : 1 - age * 0.48);
    for (let side = -1; side <= 1; side += 2) {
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

function reticle(
  c: Canvas,
  x: number,
  y: number,
  hit: boolean,
  kill: boolean,
  kick: number,
  gun: Gun,
) {
  const r = (kill ? 13 : 10) + kick,
    gap = 4 + kick;
  const color = kill ? gold : ivory;
  c.save();
  c.translate(x, y);
  if (hit) c.rotate(Math.PI / 4);
  c.beginPath();
  for (let sign = -1; sign <= 1; sign += 2) {
    if (!hit && (gun.family === 'Shotgun' || gun.family === 'Scatter')) {
      // Wide bores have an open cup. The gap still expands with recoil.
      const angle = sign < 0 ? Math.PI : 0;
      const radius = r + Math.min(5, gun.spread * 6);
      c.moveTo(sign * radius * Math.cos(0.64), -sign * radius * Math.sin(0.64));
      c.arc(0, 0, radius, angle - 0.64, angle + 0.64);
      continue;
    }
    c.moveTo(gap * sign, 0);
    c.lineTo(r * sign, 0);
    c.moveTo(0, gap * sign);
    c.lineTo(0, r * sign);
    if (kill) {
      c.moveTo(r * sign, -2.1);
      c.lineTo(r * sign, 2.1);
      c.moveTo(-2.1, r * sign);
      c.lineTo(2.1, r * sign);
    }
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
  let dash: Point | undefined, lastHit: Point | undefined;
  return {
    clear() {
      queue.length = 0;
      dash = lastHit = undefined;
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
      // Swarm overpenetration can place multiple contacts within a single
      // body. Keep one fresh visual per nearby cluster. Damage and suction
      // are still applied separately to every contact in the simulation.
      let collapsed = f.collapsed;
      if (f.blast) {
        for (let i = queue.length - 1; i >= 0; i--) {
          const prior = queue[i];
          if (at - prior.at > 0.15) break;
          if (prior.blast === f.blast && (f.x - prior.x) ** 2 + (f.y - prior.y) ** 2 < 1.45 ** 2) {
            if (prior.collapsed) collapsed = (collapsed ?? 0) + prior.collapsed;
            queue.splice(i, 1);
            break;
          }
        }
      }
      if (f.type === 'hit') {
        // Only enemy contacts have a target. A round stopping at a wall still
        // sparks but must never award a hit marker.
        if (f.to) {
          hitAt = at;
          lastHit = f.to;
        }
        const prev = queue[queue.length - 1];
        if (
          prev?.type === 'hit' &&
          prev.at === at &&
          f.contact === prev.contact &&
          !!f.to === !!prev.to &&
          Math.hypot(prev.x - f.x, prev.y - f.y) < 0.35
        )
          return;
      }
      // A burn or a second pellet can kill a different target in the same tick.
      if (f.type === 'kill' && at === hitAt && lastHit?.x === f.x && lastHit.y === f.y) killAt = at;
      if (queue.length === 72) queue.shift();
      const burst = f.contact === 'ice' || f.contact === 'breach';
      queue.push({
        ...f,
        collapsed,
        at,
        life: f.fallen?.finish
          ? 0.23
          : collapsed
            ? 0.58
            : f.blast && f.blast !== 'splash'
              ? 0.46
              : burst
                ? 0.34
                : f.type === 'hit'
                  ? 0.14
                  : f.type === 'link'
                    ? 0.18
                    : 0.32,
      });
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

      const gun = held(s).gun;
      const sight = sightLine(s, p, p.angle, gun.range);
      const target = p.hp > 0 && !p.reload ? firstContact(s, sight) : undefined;
      const end = v.project(sight, height);
      const dx = end.x - here.x,
        dy = end.y - here.y;
      const distance = Math.hypot(dx, dy);
      const start = Math.min(1, v.scale / (distance || 1));
      // Keep the target brackets on the silhouette, even when the centre
      // ray grazes an edge. The dotted guide itself stays on the bore axis.
      const mark = target ? v.project(target, height) : undefined;
      const radius = target ? clamp(target.radius * v.scale * 1.14, 9, 54) : 0;
      const stop =
        mark && distance > 0
          ? clamp(
              (((mark.x - here.x) * dx + (mark.y - here.y) * dy) / distance - radius) / distance,
              0,
              1,
            )
          : 1;
      if (p.hp > 0 && start < stop) {
        c.beginPath();
        c.moveTo(here.x + dx * start, here.y + dy * start);
        c.lineTo(here.x + dx * stop, here.y + dy * stop);
        c.setLineDash([2, 7]);
        stroke(c, p.reload ? '#ffcf7f80' : mark ? '#ffda859c' : '#f5fbff83', 1.4);
        c.setLineDash([]);
      }
      if (mark) {
        c.beginPath();
        for (let side = -1; side <= 1; side += 2) {
          const x = mark.x + radius * side;
          c.moveTo(x - side * 2.8, mark.y - 6);
          c.lineTo(x, mark.y - 4);
          c.lineTo(x, mark.y + 4);
          c.lineTo(x - side * 2.8, mark.y + 6);
        }
        stroke(c, ink, 3.5);
        const ready =
          target &&
          (!target.plate ||
            gun.effect === 'pierce' ||
            (held(s).upgraded && gun.evoEffect === 'pierce') ||
            Math.cos(p.angle - target.angle) >= -0.5) &&
          !s.team &&
          target.frozen > 0 &&
          canShatter({
            family: gun.family,
            effect: gun.effect,
            extra: held(s).upgraded ? gun.evoEffect : undefined,
          });
        const well = !s.team && (target?.gravityUntil ?? 0) > s.time;
        stroke(c, ready ? '#adf3fa' : well ? '#d7b4ff' : gold, 1.55);
        if (well && !ready) {
          // One orbit above the aimed enemy. A gold centre signals a loaded blast.
          const y = mark.y - radius - 6;
          c.beginPath();
          c.ellipse(mark.x, y, 7, 3.5, -0.45, 0, tau);
          stroke(c, ink, 4);
          stroke(c, '#d7b4ff', 1.75);
          const loaded =
            gun.effect === 'splash' || (held(s).upgraded && gun.evoEffect === 'splash');
          disc(c, mark.x, y, 2.1, loaded ? gold : ink);
        }
        if (ready) {
          // A cut gem instead of a label leaves the sight and threat readable.
          const y = mark.y - radius - 5;
          c.beginPath();
          c.moveTo(mark.x, y - 5);
          c.lineTo(mark.x + 3.6, y);
          c.lineTo(mark.x, y + 5);
          c.lineTo(mark.x - 3.6, y);
          c.closePath();
          stroke(c, ink, 3);
          c.fillStyle = '#adf3fa';
          c.fill();
        }
      } else if (p.hp > 0) {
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
      const kill = killAt === hitAt && s.time - killAt < 0.16,
        hit = kill || s.time - hitAt < 0.11;
      const kick =
        4 * recoil(gun, s.time - shotAt, still || (!!p.lastShotGun && gun.id !== p.lastShotGun));
      if (cursor) reticle(c, cursor.x, cursor.y, hit, kill, kick, gun);
      else if (hit && lastHit) {
        // On touch, keep confirmations on the hit even if aim has turned.
        // Off-screen hits use a short cue along the same bearing.
        const point = v.project(lastHit, height);
        if (point.x < 14 || point.x > v.width - 14 || point.y < 14 || point.y > v.height - 14) {
          const bx = point.x - here.x,
            by = point.y - here.y;
          const t = Math.min(1, (2.5 * v.scale) / (Math.hypot(bx, by) || 1));
          point.x = clamp(here.x + t * bx, 14, v.width - 14);
          point.y = clamp(here.y + t * by, 14, v.height - 14);
        }
        reticle(c, point.x, point.y, true, kill, 0, gun);
      } else if (kick > 0 && !mark) {
        const t = Math.min(1, (3.25 * v.scale) / (distance || 1));
        reticle(c, here.x + t * dx, here.y + t * dy, false, false, kick, gun);
      }
      c.restore();
    },
  };
}
