import type { Thumb } from './input';
import { clear, clamp } from './sim-geometry';
import { phase } from './sim-horde';
import { gunArt } from './weapon-art';
import type { SimState } from './sim-model';
import type { Gun, Pickup, Point } from './types';
import type { View } from './world';

type Pen = CanvasRenderingContext2D;
const trim = {
  gun: '#6cf7ff',
  health: '#82fbaa',
  ammo: '#ffdf73',
  shield: '#90ccff',
  scrap: '#ffd074',
};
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
  Rifle:
    'M-22 -5H-9L-6 -8H2V-6H10V-4H20V-5H23V0H20V-1H9V1H4L7 7L3 8L0 2H-5L-8 8H-12L-10 1H-15L-22 6Z',
  SMG: 'M-20 -4H-10V-6H-4V-9H2V-6H13V-4H20V0H12V4H8V1H3L2 10H-2V1H-7L-10 7H-14L-12 0H-17V5H-20Z',
  Marksman:
    'M-22 -5H-10V-7H-13V-10H0V-7H-4V-5H8V-4H20V-5H23V0H20V-1H10L8 1H0V5H-4V1H-8L-11 7H-15L-13 1L-22 6Z',
  Rail: 'M-23 -5H-12L-10 -8H4V-6H23V-3H12V0H23V3H0L-4 1H-7L-11 8H-16L-13 1L-23 4Z',
  Pistol: 'M-16 -7H-10L-8 -9H-6V-7H12V-9H15V-7H18V-1H7L4 4H-3L-5 10H-14L-10 0H-16Z',
  Laser:
    'M-23 -5H-10L-7 -9H4L9 -5H14L21 -10H24L19 -3H7V0H19L24 6H21L13 3H-3L-6 9H-13L-10 2H-16L-23 5Z',
  Ray: 'M-19 -2Q-14 -12 -3 -6H2V-10H5V-6H9V-9H12V-4H17L21 -7V2L17 0H12V5H9V1H5V6H2V2H-2L-7 11H-14L-11 3Z',
  Oddity:
    'M-22 -5H-12L-8 -8H5L9 -11L12 -8L16 -10L18 -6L22 -4L20 0L22 4L17 6L12 9L7 6L5 3H-5L-9 9H-16L-13 2L-22 4Z',
  Revolver: 'M-16 -6H-11L-8 -9H0L3 -6H17L20 -8V0H2L0 3H-4L-9 11H-17L-12 1H-16Z',
  Launcher: 'M-22 -4H-14V-8H4L8 -6H17L18 -8H23V4H18V2H8L5 6H0V2H-6L-9 9H-14L-12 2H-17L-22 5Z',
  LMG: 'M-23 -4H-11L-8 -8H2L4 -6H15V-4H23V0H15V2H8V9H-2V2H-6L-9 8H-14L-12 2L-23 6Z',
  Arc: 'M-21 -4H-13L-9 -7H9L14 -10H19L23 -6H15L12 -2L15 2H23L19 6H14L9 3H-5L-9 9H-13L-11 2L-21 4Z',
  Flame: 'M-22 -4H-19V-10H-10V-6H6V-4H14L21 -7V3L14 0H10Q0 13 -10 3L-13 8H-18L-16 2L-22 5Z',
  Frost: 'M-22 -4H-11L-6 -6H3L6 -10H14L17 -5H22V1H17L14 5H6L3 2H-5L-9 9H-14L-12 1L-22 6Z',
  Shotgun: 'M-22 -3H-12L-8 -6H19L22 -8V-2H14V2H3V0H-5L-7 5H-11V1L-22 7Z',
  Scatter: 'M-22 -3H-12L-8 -6H11L19 -10H23V4H19L11 1H5V4H0V1H-5L-8 7H-13L-12 1L-22 7Z',
};

function silhouette(c: Pen, gun: Gun, forged: boolean) {
  const cls = gun.family;
  const shape = outlines[cls] ?? outlines.Revolver;
  const heavy = cls === 'Launcher' || cls === 'Frost' || cls === 'LMG';
  c.scale(1.15, 1.15);
  // Dual outlines stay legible over both snow and dark asphalt.
  plate(c, shape, deep, deep, 5.4);
  plate(c, shape, deep, forged ? trim.ammo : trim.gun, 3.2);
  c.fillStyle = forged ? trim.gun : gun.color;
  c.fillRect(-9, -4.4, 12, 4);
  c.fillStyle = '#8898aa';
  c.fillRect(-8, -0.6, 6, 0.9);
  c.fillRect(-14, -3, 3, 1);
  c.fillStyle = forged ? trim.gun : gun.color;
  c.fillRect(5, -4, heavy ? 10 : 5, heavy ? 5 : 2.1);
  c.fillStyle = white;
  c.fillRect(-9, -4.8, 11, 1.2);
  if (cls !== 'Pistol' && cls !== 'Revolver')
    c.fillRect(-20, cls === 'Shotgun' || cls === 'Scatter' ? -2 : -3, 7, 1.8);
}

// Bake the armory drawing once per model. Until decode completes (or if it
// fails), draw the family's vector silhouette immediately. Both views share
// the same high-density stamp and its bounded cache.
const stamps = new Map<string, HTMLCanvasElement | null>();
function stamp(gun: Gun, forged: boolean) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  const key = gun.id + (forged ? ':forge' : '');
  if (stamps.has(key)) return stamps.get(key);
  if (stamps.size >= 24) stamps.delete(stamps.keys().next().value!);
  stamps.set(key, null);
  const image = new Image();
  image.onload = () => {
    if (!stamps.has(key)) return;
    const canvas = document.createElement('canvas');
    const ratio = 3;
    canvas.width = 72 * ratio;
    canvas.height = 32 * ratio;
    const brush = canvas.getContext('2d');
    if (!brush) return;
    brush.scale(ratio, ratio);
    // Offset copies of the alpha mask form a high-contrast rim, following
    // the actual stock, barrel, magazine and forged attachments.
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      brush.drawImage(image, 4 + Math.cos(angle) * 1.6, 5 + Math.sin(angle) * 1.6, 64, 22);
    }
    brush.globalCompositeOperation = 'source-in';
    brush.fillStyle = forged ? trim.ammo : trim.gun;
    brush.fillRect(0, 0, 72, 32);
    brush.globalCompositeOperation = 'source-over';
    brush.drawImage(image, 4, 5, 64, 22);
    stamps.set(key, canvas);
  };
  const svg = gunArt(gun, forged).replace('<svg ', '<svg width="320" height="112" ');
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function weapon(c: Pen, gun: Gun, forged: boolean, arcade: boolean) {
  const sprite = stamp(gun, forged);
  c.rotate(arcade ? -0.14 : -0.22);
  if (sprite) {
    c.imageSmoothingEnabled = true;
    c.drawImage(sprite, -36, -16, 72, 32);
  } else {
    silhouette(c, gun, forged);
  }
  // Keep the upgrade recognizable in monochrome and at pocket size.
  if (forged)
    plate(
      c,
      'M-24 -9L-19 -14L-14 -9V-6L-19 -10L-24 -6ZM-24 -15L-19 -20L-14 -15V-12L-19 -16L-24 -12Z',
      trim.ammo,
      deep,
      2,
    );
}

const gunScale = (v: View) => clamp(v.scale / 42, 1, 1.55);

// Bulky supply icons can mask a gun dropped at the same point. Keep the
// gun at its true position and hang a small supply badge below the ring.
// Screen-space separation also works when a phone compresses the playfield.
export function supplyOffset(v: View, s: SimState, position: Point) {
  const scale = gunScale(v);
  let offset = 0;
  for (const item of s.pickups) {
    if (item.kind !== 'gun' || !item.gun) continue;
    if (Math.abs(item.x - position.x) * v.scale > 52 * scale) continue;
    const dy = (item.y - position.y) * v.squash * v.scale;
    if (dy < -37 * scale || dy > 38 * scale) continue;
    offset = Math.max(offset, 24 * scale + dy, 14 * scale);
  }
  return offset;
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
  arcade: boolean,
  gun?: Gun,
  atForge = false,
) {
  if (kind === 'gun' && !gun) return;
  const forged = atForge || (kind === 'gun' && !!s.gunBag[id]?.upgraded);
  const pixel = v.project(position, atForge ? 0.28 : 0);
  if (pixel.x < -60 || pixel.x > v.width + 60 || pixel.y < -60 || pixel.y > v.height + 140) return;
  const offset = kind === 'gun' ? 0 : supplyOffset(v, s, position);
  const scale = offset
    ? 0.72 * gunScale(v)
    : kind === 'gun'
      ? gunScale(v)
      : clamp(v.scale / (arcade ? 46 : 39), arcade ? 0.68 : 0.81, 1.55);
  const ring = forged ? trim.ammo : trim[kind];
  const bob = still ? 0 : Math.sin(3.7 * s.time + id * 1.91);
  const rx = kind === 'gun' ? 31 : 16;
  c.save();
  if (arcade && !forged && !atForge) {
    const range = Math.hypot(position.x - s.player.x, position.y - s.player.y);
    if (range > 4.5)
      c.globalAlpha *= 1 - clamp((range - 4.5) * 0.085, 0, kind === 'gun' ? 0.35 : 0.46);
  }
  c.translate(pixel.x, pixel.y);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Unclaimed items stay visible underfoot without concealing the tiny player.
  const operator = v.project(s.player, 1.04);
  const center = offset ? pixel.y + offset : pixel.y - (kind === 'gun' ? 16 : 12) * scale;
  const height = (kind === 'gun' ? 21 : 16) * scale;
  if (
    Math.abs(pixel.x - operator.x) < (rx + 3) * scale + v.scale * 0.47 &&
    Math.abs(center - operator.y) < height + v.scale * 0.52
  )
    c.globalAlpha *= 0.18;
  // An enemy standing over supplies is still a threat. Fade just the obscured
  // pickup, measuring in screen space because icons have a minimum pixel size.
  const extent = (rx + 4) * scale;
  for (const e of s.enemies) {
    if (Math.abs(e.x - position.x) * v.scale > extent + e.radius * v.scale) continue;
    const torso = v.project(e, 1.04);
    if (Math.abs(torso.y - center) < height + e.radius * v.scale) {
      c.globalAlpha *= 0.24;
      break;
    }
  }
  if (!still && ttl < 2.5) c.globalAlpha *= 0.76 + 0.22 * Math.sin(ttl * 10);
  if (offset) {
    // A short leader still points to the exact pickup. Stay below the barrel.
    const y = offset / scale;
    c.beginPath();
    c.moveTo(0, Math.max(0, y - 21));
    c.lineTo(0, y);
    c.strokeStyle = ring;
    c.lineWidth = 2;
    c.stroke();
    c.translate(0, y);
    if (kind === 'health' || kind === 'ammo') supply(c, kind === 'health');
    else badge(c, kind === 'shield');
    c.restore();
    return;
  }
  c.beginPath();
  c.ellipse(0, 0, rx, rx * (kind === 'gun' ? 0.28 : 0.39), 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(16,20,34,.58)';
  c.fill();
  c.strokeStyle = ring;
  c.lineWidth = 1.6;
  c.stroke();
  // Place the forged gun inside the press, below the Collect prompt.
  const lift = atForge ? (pixel.y - v.project(position, 0.89).y) / scale : kind === 'gun' ? 17 : 14;
  c.translate(0, -lift - bob * 2.5);
  if (kind === 'gun' && gun) weapon(c, gun, forged, arcade);
  else if (kind === 'health' || kind === 'ammo') supply(c, kind === 'health');
  else badge(c, kind === 'shield');
  const visible = c.globalAlpha > 0.4;
  c.restore();
  return visible;
}

// Advertise one gun on approach. At arm's length the actual interaction
// button takes over, including the exact rounds left on a dropped weapon.
function nearbyGun(s: SimState) {
  if (s.forging) return;
  let chosen: Pickup | undefined;
  let nearest = 5.2 * 5.2;
  for (const p of s.pickups) {
    if (!p.gun || p.kind !== 'gun') continue;
    const d = (p.x - s.player.x) ** 2 + (p.y - s.player.y) ** 2;
    if (d >= nearest || !clear(s.player, p, s.nav.walls)) continue;
    if (d < 1.45 * 1.45) return;
    chosen = p;
    nearest = d;
  }
  return chosen;
}

function identify(c: Pen, v: View, s: SimState, item: Pickup, left?: Thumb, right?: Thumb) {
  if (!item.gun) return;
  const saved = s.gunBag[item.id];
  const name = saved?.upgraded ? item.gun.evo : item.gun.name;
  const title = saved && !saved.ammo && !saved.reserve ? name + ' · Empty' : name;
  const pos = v.project(item);
  if (pos.x < 0 || pos.x > v.width || pos.y < 0 || pos.y > v.height) return;
  const scale = gunScale(v);
  const compact = v.height <= 490;
  const top = compact ? 100 : 168;
  const bottom = v.height - (compact ? 112 : 195);
  c.save();
  c.font = 'bold 12px system-ui';
  const half = Math.ceil(c.measureText(title).width / 2) + 7;
  const hero = v.project(s.player, 1.04);
  // Try above and below the drop, leaving room for the HUD, the operator,
  // their reload meter, map labels, other supplies and the two active thumbs.
  const side = pos.x < hero.x ? -1 : 1;
  const center = clamp(pos.x, half + 10, v.width - half - 10);
  const above = pos.y - 38 * scale - 13;
  // A compact landscape HUD often leaves only a strip to the side.
  for (const [x, y] of [
    [center, above],
    [center, pos.y + 12 * scale + 14],
    [pos.x + side * (half + 37 * scale), pos.y - 32 * scale],
  ]) {
    if (y < top || y > bottom || x < half + 10 || x > v.width - half - 10) continue;
    if (compact && y > v.height - 190 && Math.min(x, v.width - x) < half + 130) continue;
    if (
      Math.abs(y - hero.y) < Math.max(v.scale, 68) &&
      Math.abs(x - hero.x) < half + 57 &&
      s.player.reload > 0
    )
      continue;
    const near = (p: Point, w: number, h: number) =>
      Math.abs(x - p.x) < half + w && Math.abs(y - p.y) < 12 + h;
    if ((left && near(left, 62, 62)) || (right && near(right, 62, 62))) continue;
    if (near(hero, Math.max(v.scale * 0.68, 19), v.scale * 0.92 + 8)) continue;
    const map = s.map;
    const station = (p: Point, height: number, width: number) => {
      const label = v.project(p, height);
      label.y -= 15;
      return near(label, width, 11);
    };
    if (
      station(map.press, 1.9, 32) ||
      station(map.shop, 1.8, 32) ||
      (!s.gateOpen && station(map.gate, 1.4, 46)) ||
      (s.supplyCache &&
        !s.supplyCache.opened &&
        near(v.project(s.supplyCache), 24 * scale, 24 * scale))
    )
      continue;
    if (
      s.pickups.some((p) => {
        if (p === item) return false;
        const anchor = v.project(p);
        if (near(anchor, (p.gun ? 34 : 16) * scale, (p.gun ? 38 : 30) * scale)) return true;
        if (p.gun) return false;
        const offset = supplyOffset(v, s, p);
        return offset > 0 && near({ x: anchor.x, y: anchor.y + offset }, 14 * scale, 14 * scale);
      })
    )
      continue;
    if (
      map.hazards.some(
        (h) => phase(h, s.time) !== 'off' && near(v.project({ x: h.x, y: h.y - h.h / 2 }), 75, 11),
      )
    )
      continue;
    // Hide the caption if a threat crosses it. Don't jump to the other side.
    if (
      s.enemies.some((e) =>
        near(v.project(e, 1.04), v.scale * e.radius + 3, v.scale * (e.radius + 0.32)),
      ) ||
      s.shots.some((b) => b.hostile && near(v.project(b, 1.04), 18, 18))
    )
      break;
    c.fillStyle = '#0a1018eb';
    c.fillRect(x - half, y - 10, 2 * half, 20);
    c.fillStyle = saved?.upgraded ? trim.ammo : white;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(title, x, y);
    break;
  }
  c.restore();
}

export function drawLoot(
  ctx: Pen,
  v: View,
  s: SimState,
  still: boolean,
  arcade = false,
  left?: Thumb,
  right?: Thumb,
): void {
  const nearest = nearbyGun(s);
  let identified = false;
  for (const p of s.pickups) {
    const visible = mark(ctx, v, s, still, p, p.kind, p.id, p.ttl, arcade, p.gun);
    if (visible && p === nearest) identified = true;
  }
  if (identified && nearest) identify(ctx, v, s, nearest, left, right);
  if (s.forging && s.forgeTime <= 0) {
    mark(ctx, v, s, still, s.map.press, 'gun', 0, Infinity, arcade, s.forging.gun, true);
  }
}
