import type { SimState } from './sim-model';
import type { Gun, Pickup, Point } from './types';
import type { View } from './world';

type Pen = CanvasRenderingContext2D;
const trim = { gun: '#6cf7ff', health: '#82fbaa', ammo: '#ffdf73', shield: '#90ccff', scrap: '#ffd074' };
const deep = '#191d30';
const white = '#fff9e6';

// Keep vector paths independent of pixel ratio, and lazy for non-browser imports.
const paths = new Map<string, Path2D>();
function plate(c: Pen, d: string, color: string, rim = deep, width = 0) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = rim;
    c.stroke(path);
  }
  c.fillStyle = color;
  c.fill(path);
}

// The shared lid and clasps let the player read both cases as supplies.
// Use shape as well as colour to distinguish rounds and health.
function supply(c: Pen, medical: boolean) {
  const edge = medical ? trim.health : trim.ammo;
  plate(c, 'M-15 -8L-11 -12H11L15 -8V8L11 12H-11L-15 8Z', edge, deep, 3.5);
  plate(c, 'M-14 5H14V8L11 11H-11L-14 8Z', medical ? '#175947' : '#93411c');
  plate(c, 'M-14 -7L-11 -10H11L14 -7V5L12 7H-12L-14 5Z', medical ? '#229c61' : '#d77a1d');
  plate(c, 'M-10 -10H9L12 -8H-12Z', medical ? '#43db84' : '#f6ac3d');
  for (const x of [-11, 9]) {
    c.fillStyle = deep;
    c.fillRect(x, 5, 2.5, 6);
    c.fillStyle = white;
    c.fillRect(x, 5.5, 2.5, 2);
  }
  if (medical) {
    plate(c, 'M-2.4 -8H2.4V-3.8H7V1H2.4V5.5H-2.4V1H-7V-3.8H-2.4Z', white);
  } else {
    for (const x of [-5, 0, 5]) {
      c.save();
      c.translate(x, -1);
      plate(c, 'M-1.6 -2L0 -6L1.6 -2V3H-1.6ZM-1.6 4H1.6V5.4H-1.6Z', white);
      c.restore();
    }
  }
}

function badge(c: Pen, shield: boolean) {
  if (shield) {
    plate(c, 'M0 -15L13 -10L12 1Q10 10 0 15Q-10 10 -12 1L-13 -10Z', trim.shield, deep, 3);
    plate(c, 'M0 -11L10 -7L9 1Q7 8 0 11Q-7 8 -9 1L-10 -7Z', '#2955ae');
    plate(c, 'M0 -11L10 -7L9 1Q7 8 0 11Z', '#477eea');
    plate(c, 'M-6 -3L0 -7L6 -3V1L0 -2L-6 1Z', white);
  } else {
    plate(c, 'M-13 -7L0 -14L13 -7V7L0 14L-13 7Z', '#a2541b', deep, 3);
    plate(c, 'M-13 -7L0 -14L13 -7V4L0 11L-13 4Z', trim.scrap);
    plate(c, 'M-10 -6L0 -11L10 -6V3L0 8L-10 3Z', '#c37021');
    plate(c, 'M1 -9L-6 0H-1L-3 7L6 -3H1Z', white);
  }
}

// At pickup size the identifying feature needs to read in silhouette.
const outlines: Record<string, string> = {
  Rifle: 'M-22 -5H-9L-6 -8H2V-6H10V-4H20V-5H23V0H20V-1H9V1H4L7 7L3 8L0 2H-5L-8 8H-12L-10 1H-15L-22 6Z',
  SMG: 'M-20 -4H-10V-6H-4V-9H2V-6H13V-4H20V0H12V4H8V1H3L2 10H-2V1H-7L-10 7H-14L-12 0H-17V5H-20Z',
  Marksman:
    'M-22 -5H-10V-7H-13V-10H0V-7H-4V-5H8V-4H20V-5H23V0H20V-1H10L8 1H0V5H-4V1H-8L-11 7H-15L-13 1L-22 6Z',
  Rail: 'M-23 -5H-12L-10 -8H4V-6H23V-3H12V0H23V3H0L-4 1H-7L-11 8H-16L-13 1L-23 4Z',
  Revolver: 'M-16 -6H-11L-8 -9H0L3 -6H17L20 -8V0H2L0 3H-4L-9 11H-17L-12 1H-16Z',
  Launcher: 'M-22 -4H-14V-8H4L8 -6H17L18 -8H23V4H18V2H8L5 6H0V2H-6L-9 9H-14L-12 2H-17L-22 5Z',
  LMG: 'M-23 -4H-11L-8 -8H2L4 -6H15V-4H23V0H15V2H8V9H-2V2H-6L-9 8H-14L-12 2L-23 6Z',
  Arc: 'M-21 -4H-13L-9 -7H9L14 -10H19L23 -6H15L12 -2L15 2H23L19 6H14L9 3H-5L-9 9H-13L-11 2L-21 4Z',
  Flame: 'M-22 -4H-19V-10H-10V-6H6V-4H14L21 -7V3L14 0H10Q0 13 -10 3L-13 8H-18L-16 2L-22 5Z',
  Frost: 'M-22 -4H-11L-6 -6H3L6 -10H14L17 -5H22V1H17L14 5H6L3 2H-5L-9 9H-14L-12 1L-22 6Z',
  Shotgun: 'M-22 -3H-12L-8 -6H19L22 -8V-2H14V2H3V0H-5L-7 5H-11V1L-22 7Z',
  Scatter: 'M-22 -3H-12L-8 -6H11L19 -10H23V4H19L11 1H5V4H0V1H-5L-8 7H-13L-12 1L-22 7Z',
};

function weapon(c: Pen, gun: Gun, forged: boolean) {
  const cls = gun.family;
  const shape = outlines[cls] ?? outlines.Revolver;
  const heavy = cls === 'Launcher' || cls === 'Frost' || cls === 'LMG';
  c.rotate(-0.32);
  // Dual outlines stay legible over both snow and dark asphalt.
  plate(c, shape, deep, deep, 5.4);
  plate(c, shape, deep, forged ? trim.ammo : trim.gun, 3.2);
  c.fillStyle = forged ? trim.gun : gun.color;
  c.fillRect(-9, -4.4, 12, 4);
  c.fillRect(5, -4, heavy ? 10 : 5, heavy ? 5 : 2.1);
  c.fillStyle = white;
  c.fillRect(-9, -4.8, 11, 1.2);
  if (shape !== outlines.Revolver) c.fillRect(-20, cls === 'Shotgun' || cls === 'Scatter' ? -2 : -3, 7, 1.8);
  if (forged) {
    plate(c, 'M-7 -13L-4 -12L-6 -8L-9 -9ZM-1 -13L2 -12L0 -8L-3 -9Z', trim.ammo);
  }
}

function mark(
  c: Pen,
  v: View,
  s: SimState,
  still: boolean,
  position: Point,
  kind: Pickup['kind'],
  id: number,
  ttl: number,
  gun?: Gun,
  atForge = false,
) {
  if (kind === 'gun' && !gun) return;
  const forged = atForge || (kind === 'gun' && !!s.gunBag[id]?.upgraded);
  const pixel = v.project(position, atForge ? 0.28 : 0);
  if (pixel.x < -60 || pixel.x > v.width + 60 || pixel.y < -60 || pixel.y > v.height + 140) return;
  const scale = Math.min(1.55, Math.max(kind === 'gun' ? 1 : 0.81, v.scale / 39));
  const ring = forged ? trim.ammo : trim[kind];
  const bob = still ? 0 : Math.sin(3.7 * s.time + id * 1.91);
  const rx = kind === 'gun' ? 23 : 16;
  c.save();
  c.translate(pixel.x, pixel.y);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Unclaimed items stay visible underfoot without concealing the tiny player.
  const operator = v.project(s.player, 1.04);
  if (
    Math.abs(pixel.x - operator.x) < (rx + 3) * scale + v.scale * 0.47 &&
    Math.abs(pixel.y - 12 * scale - operator.y) < 16 * scale + v.scale * 0.52
  )
    c.globalAlpha *= 0.18;
  // An enemy standing over supplies is still a threat. Fade just the obscured
  // pickup, measuring in screen space because icons have a minimum pixel size.
  const extent = (rx + 4) * scale;
  for (const e of s.enemies) {
    if (Math.abs(e.x - position.x) * v.scale > extent + e.radius * v.scale) continue;
    const torso = v.project(e, 1.04);
    if (Math.abs(torso.y - (pixel.y - 12 * scale)) < 15 * scale + e.radius * v.scale) {
      c.globalAlpha *= 0.24;
      break;
    }
  }
  if (!still && ttl < 2.5) c.globalAlpha *= 0.76 + 0.22 * Math.sin(ttl * 10);
  c.beginPath();
  c.ellipse(0, 0, rx, rx * 0.39, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(16,20,34,.58)';
  c.fill();
  c.strokeStyle = ring;
  c.lineWidth = 1.6;
  c.stroke();
  // Place the forged gun inside the press, below the Collect prompt.
  const lift = atForge ? (pixel.y - v.project(position, 0.89).y) / scale : 14;
  c.translate(0, -lift - bob * 2.5);
  if (kind === 'gun' && gun) weapon(c, gun, forged);
  else if (kind === 'health' || kind === 'ammo') supply(c, kind === 'health');
  else badge(c, kind === 'shield');
  c.restore();
}

export function drawLoot(ctx: CanvasRenderingContext2D, v: View, s: SimState, still: boolean): void {
  for (const p of s.pickups) mark(ctx, v, s, still, p, p.kind, p.id, p.ttl, p.gun);
  if (s.forging && s.forgeTime <= 0) {
    mark(ctx, v, s, still, s.map.press, 'gun', 0, Infinity, s.forging.gun, true);
  }
}
