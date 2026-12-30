import { finishProfile } from './kill-art';
import { cacheStyle } from './cache';
import { heavyRound } from './ice';
import { battlefield } from './battlefield';
import { roaming, crossing, move } from './sim-geometry';
import { operatorOf, type SimState } from './sim-model';
import type { Cue, Point } from './types';
import type { View } from './world';

type Canvas = CanvasRenderingContext2D;
type Chip = Point & {
  born: number;
  airtime: number;
  life: number;
  dx: number;
  dy: number;
  kind:
    | 'drop'
    | 'shell'
    | 'metal'
    | 'petal'
    | 'paper'
    | 'shard'
    | 'bangle'
    | 'chip'
    | 'film'
    | 'leaf'
    | 'wire';
  size: number;
  spin: number;
  color: string;
};
type Mark = Point & {
  born: number;
  angle: number;
  size: number;
  life: number;
  variant: number;
  fallen: boolean;
  victim?: Cue['fallen'];
  landing?: Point;
  ink: boolean;
};
type Litter = [
  kind: Exclude<Chip['kind'], 'drop' | 'shell' | 'metal'>,
  first: string,
  second: string,
];

// The scraps match each district's breakable-looking surfaces, plants and decorations.
const streets: Record<string, Litter> = {
  ward: ['paper', '#93c7bd', '#cddacf'],
  base: ['wire', '#96866b', '#baa168'],
  farm: ['leaf', '#b58745', '#a89c41'],
  hollow: ['shard', '#696971', '#aaa9a3'],
  field: ['leaf', '#86894b', '#889e61'],
  wedding: ['petal', '#ffac21', '#ffc254'],
  dubai: ['shard', '#76dde6', '#83b8c9'],
  bali: ['petal', '#ffeac2', '#6bb981'],
  moon: ['paper', '#cd73f5', '#ffe38a'],
  tokyo: ['petal', '#ffc9e3', '#cf79bc'],
  paris: ['petal', '#e5ab72', '#95b577'],
  rome: ['shard', '#bfa98a', '#84715e'],
  london: ['paper', '#e8d6b8', '#98765b'],
  venice: ['shard', '#98e2bf', '#e8b67d'],
  depot: ['paper', '#ecad6c', '#cde4cb'],
  seoul: ['paper', '#83e8ed', '#dc84ff'],
  miami: ['shard', '#ffafbf', '#81d5f8'],
  cairo: ['shard', '#d6a760', '#c7a07d'],
  rio: ['paper', '#aae840', '#ffd86a'],
  manhattan: ['paper', '#fff1ab', '#9dbaa2'],
  santorini: ['shard', '#a4c8ed', '#cfdae2'],
  jaipur: ['petal', '#e977ae', '#ffbd73'],
  reykjavik: ['shard', '#a9def4', '#b2bcd4'],
  sydney: ['shard', '#e6dbb7', '#9accde'],
  mexico: ['petal', '#ffa128', '#ffc151'],
  charminar: ['bangle', '#efbd56', '#3bbaa1'],
  bangkok: ['leaf', '#87b64a', '#bbd052'],
  vegas: ['chip', '#e04747', '#2dba98'],
  antarctica: ['shard', '#dcf8ff', '#7fc3f2'],
  filmcity: ['film', '#e5ba7e', '#bb855a'],
  singapore: ['leaf', '#42bc96', '#59cd6e'],
  berlin: ['wire', '#c48de6', '#e59b54'],
  kyoto: ['petal', '#ffbac4', '#c37388'],
};
const tau = Math.PI * 2;

// Only the appearance depends on this sequence. Drawing, pausing and changing
// camera size never advance the simulation's random state or move old stains.
function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Eight ink and eight fallen-equipment stamps, drawn once for both renderers.
// The transparent edges let the surface show through even under a large pack.
const forms = 8;
function makeSheet() {
  const cell = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cell * forms;
  canvas.height = cell * 2;
  const c = canvas.getContext('2d')!;
  const rng = noise(4339);
  c.scale(cell / 32, cell / 32);
  function dab(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w / 2, h / 2, 0, 0, tau);
    c.fill();
  }
  for (let i = 0; i < forms; i++) {
    c.save();
    c.beginPath();
    c.rect(i * 32, 0, 32, 64);
    c.clip();
    c.translate(i * 32 + 11, 16);
    // The leading edge travels farther than the back spray.
    for (let j = 0; j < 24; j++) {
      const a = (rng() - 0.5) * (j % 4 === 0 ? tau : 2.1);
      const d = rng() * rng() * 14 + 3;
      const w = 0.65 + 1.6 * rng();
      dab(
        Math.cos(a) * d,
        Math.sin(a) * d * 0.87,
        w * (j % 3 === 0 ? 2.6 : 1),
        w,
        j % 3 ? '#8e102b' : '#560c23',
      );
    }
    dab(1, 0, 14, 9, '#360a20');
    for (let j = 0; j < 14; j++) {
      const t = rng() * tau;
      dab(
        Math.cos(t) * 5 + 1,
        Math.sin(t) * 3.8,
        2 + rng() * 6,
        1 + rng() * 4,
        j % 3 ? '#820e2d' : '#af1231',
      );
    }
    dab(0.5, 0, 11, 6, '#650c24');
    dab(-2, -2, 4, 0.72, '#bd2435');
    dab(2, 2, 2, 0.68, '#af1931');
    c.translate(0, 32);
    // A collapsed jacket, two boots, shoulder plates and an empty, cracked mask.
    // No glowing eyes or standing silhouette to confuse a downed foe with a target.
    const jacket = ['#493654', '#38405b', '#523044', '#384652'][i % 4];
    const dark = '#171623';
    const side = i % 2 === 0 ? 1 : -1;
    dab(2, 0.6, 21, 7, '#120c1ab8');
    for (const sign of [-1, 1]) {
      const k = sign * (2 + rng() * 2);
      dab(-2, k * 0.7, 6, 2.1, '#2b253b');
      dab(-5, k, 3.4, 2.6, dark);
      dab(4, sign * 3.4, 5, 2.5, jacket);
      dab(2 + sign * side * 2, k * 1.6, 4, 1.7, dark);
      dab(4, sign * 3.2, 2.4, 0.88, '#84717a');
    }
    dab(1, 0, 8, 7, dark);
    dab(2, 0, 6, 5, jacket);
    dab(0.4, 0, 1.8, 6, dark);
    dab(6.5, side, 5.6, 5.3, dark);
    dab(6.9, side, 4.7, 4.3, '#958287');
    dab(7.4, side + 0.6, 2.3, 1.53, '#302338');
    dab(6.3, side - 1, 0.8, 1.5, '#4e3b50');
    c.restore();
  }
  return { canvas, cell };
}

export function splatter() {
  const damage = battlefield();
  const marks: Mark[] = [];
  const chips: Chip[] = [];
  let sheet: ReturnType<typeof makeSheet> | undefined;
  let rand = noise(98177);
  let lastImpact = -Infinity,
    lastX = 0,
    lastY = 0;
  // A coarse coverage grid protects living figures in the modern HUD pass.
  const occupied = new Uint8Array(42 * 32);
  const index = (x: number, y: number) => Math.floor(y + 1) * 42 + Math.floor(x + 1);
  function protect(p: Point) {
    const k = index(p.x, p.y);
    for (let row = -1; row <= 1; row++) occupied.fill(1, k + row * 42 - 1, k + row * 42 + 2);
  }

  function toss(
    s: SimState,
    p: Point,
    kind: Chip['kind'],
    color: string,
    angle: number,
    range: number,
    size: number,
  ) {
    const drop = kind === 'drop',
      shell = kind === 'shell';
    const falling = kind === 'petal' || kind === 'paper' || kind === 'film' || kind === 'leaf';
    const dx = Math.cos(angle) * range,
      dy = Math.sin(angle) * range;
    let limit = 1;
    for (const wall of s.nav.walls) limit = Math.min(limit, Math.abs(crossing(p, dx, dy, wall)));
    const airtime = (drop ? 0.19 : shell ? 0.28 : falling ? 0.52 : 0.36) + rand() * 0.19;
    const life = airtime + (drop ? 0.9 : shell ? 3.2 : 2.6) + rand() * 0.55;
    if (chips.length >= 192) chips.shift();
    chips.push({
      kind,
      x: p.x,
      y: p.y,
      dx: dx * limit,
      dy: dy * limit,
      airtime,
      life,
      size,
      color,
      born: s.time,
      spin: (rand() - 0.5) * 21,
    });
  }

  function add(f: Cue, s: SimState) {
    damage.add(f, s);
    const hero = operatorOf(s, f.owner);
    if (f.contact === 'cache' || f.contact === 'breach' || f.contact === 'ice') {
      const style = cacheStyle(s.map.id);
      const [kind, a, b]: [Chip['kind'], string, string] =
        f.contact === 'breach'
          ? ['metal', '#7190a9', '#adcad7']
          : f.contact === 'ice'
            ? ['shard', '#6dafce', '#c3f7fa']
            : style === 'parcel'
              ? ['paper', '#eeaf82', '#b15c4b']
              : style === 'cooler'
                ? ['shard', '#c7eeef', '#6193a7']
                : style === 'trunk'
                  ? ['metal', '#7a9093', '#c8ae79']
                  : ['shard', '#b8844b', '#dfb97b'];
      const count = f.contact === 'cache' ? 10 : 5;
      const punch = heavyRound(f.family) || f.family === 'Launcher';
      for (let i = 0; i < count; i++) {
        const angle = (f.angle ?? 0) + (rand() - 0.5) * (i % 3 ? 2.65 : tau);
        toss(
          s,
          f,
          kind,
          i % 2 ? a : b,
          angle,
          (0.65 + rand() * 0.95) * (punch ? 1.42 : 1),
          0.11 + rand() * 0.21,
        );
      }
      if (f.contact !== 'ice') return;
    }
    if (f.type === 'shot') {
      const family = f.family ?? (hero.sidearm ? 'Pistol' : hero.primary?.gun.family);
      if (
        family === 'Arc' ||
        family === 'Frost' ||
        family === 'Flame' ||
        family === 'Launcher' ||
        family === 'Rail' ||
        family === 'Ray' ||
        family === 'Laser' ||
        family === 'Oddity'
      )
        return;
      const shotgun = family === 'Shotgun' || family === 'Scatter';
      toss(
        s,
        hero,
        'shell',
        shotgun ? '#c3783c' : '#dfb159',
        hero.angle + 1.87 + rand() * 0.82,
        0.54 + rand() * 0.67,
        shotgun ? 0.21 : 0.145,
      );
      return;
    }
    const fallen = f.type === 'kill';
    // A wall spark never produces a wound. Collapse pellets on the same body.
    if (!fallen && !(f.type === 'hit' && f.to)) return;
    const p = f.to ?? f;
    if (!fallen && lastImpact === s.time && Math.abs(p.x - lastX) + Math.abs(p.y - lastY) < 0.25)
      return;
    let angle = Math.atan2(p.y - hero.y, p.x - hero.x);
    if (!fallen) {
      lastImpact = s.time;
      lastX = p.x;
      lastY = p.y;
      // Surface normal at the entry point preserves deflection from bank shots.
      if (f.angle !== undefined) angle = f.angle;
      else if (Math.abs(p.x - f.x) + Math.abs(p.y - f.y) > 0.03)
        angle = Math.atan2(p.y - f.y, p.x - f.x);
    } else {
      for (let i = marks.length - 1; i >= 0; i--) {
        const prev = marks[i];
        if (s.time - prev.born > 0.12) break;
        if (!prev.fallen && Math.hypot(p.x - prev.x, p.y - prev.y) < 0.36) {
          angle = prev.angle;
          break;
        }
      }
    }
    const size = fallen ? (s.map.overhead ? 1.8 : 2.3) + rand() * 0.7 : 0.84 + rand() * 0.38;
    // Follow actual projectile heading on a bank shot, and stop at the
    // same barricade as a living body. The landing is fixed at impact.
    const profile = f.fallen?.finish && finishProfile(f.fallen.finish);
    let landing: Point | undefined;
    if (f.fallen) {
      angle = f.fallen.impactAngle ?? angle;
      const reach =
        f.fallen.radius > 0.54 || f.fallen.plate
          ? 0.25
          : f.fallen.strain === 'sprinter'
            ? 0.61
            : 0.44;
      landing = { x: p.x, y: p.y };
      const travel = reach * (profile?.push ?? 1);
      move(landing, travel * Math.cos(angle), travel * Math.sin(angle), s.nav.walls, roaming(s));
    }
    if (marks.length >= (s.map.overhead ? 125 : 72)) marks.shift();
    marks.push({
      x: p.x,
      y: p.y,
      angle,
      size,
      born: s.time,
      life: fallen ? (s.map.overhead ? 29 : 13) + rand() * 4 : 3.1,
      variant: Math.floor(rand() * forms),
      fallen,
      victim: f.fallen,
      landing,
      ink: true,
    });
    const drops = profile?.drops ?? (fallen ? 10 : 4);
    for (let j = 0; j < drops; j++) {
      const cone = profile ? 0.61 + profile.spread : 1.34;
      const heading = angle + (rand() - 0.5) * (j % 4 ? cone : 4.9);
      toss(
        s,
        p,
        'drop',
        j % 3 === 0 ? '#ff4052' : j % 3 === 1 ? '#be123c' : '#8d0c27',
        heading,
        (profile ? 0.6 + 1.32 * profile.reach : fallen ? 2.32 : 1.42) * (0.22 + rand() * 0.78),
        0.057 + rand() * 0.078,
      );
    }
    if (!fallen) return;
    const [kind, a, b] = streets[s.map.id] ?? streets.depot;
    for (let i = 0; i < 2; i++)
      toss(
        s,
        p,
        kind,
        i % 2 ? a : b,
        angle + rand() * tau,
        0.57 + rand() * 1.26,
        0.085 + rand() * 0.105,
      );
    if (f.fallen?.plate)
      toss(s, p, 'metal', '#687489', angle + 0.7 + rand() * 1.2, 0.56 + rand() * 0.83, 0.219);
  }

  function ground(
    c: Canvas,
    v: View,
    s: SimState,
    still: boolean,
    arcade: boolean,
    blood: boolean,
  ) {
    if (!marks.length) return;
    const { canvas, cell } = (sheet ??= makeSheet());
    if (!arcade) {
      occupied.fill(0);
      protect(s.player);
      for (const enemy of s.enemies) protect(enemy);
    }
    c.imageSmoothingEnabled = true;
    let keep = 0;
    for (const m of marks) {
      const age = s.time - m.born;
      if (!blood) m.ink = false;
      if (age > m.life || (!m.ink && !m.fallen)) continue;
      marks[keep++] = m;
      const p = v.project(m);
      const span = m.size * v.scale;
      if (p.x < -span || p.y < -span || p.x > v.width + span || p.y > v.height + span) continue;
      const fall = still ? 1 : Math.min(1, age * 5.4);
      const fade = Math.min(1, (m.life - age) * 0.54);
      const alpha = fade * (arcade ? 0.95 : occupied[index(m.x, m.y)] ? 0.17 : 0.68);
      const d = span * (0.58 + 0.42 * fall);
      if (v.covered(m, s.map.blocks)) continue;
      c.save();
      v.flat(c, m);
      c.rotate(m.angle);
      if (m.ink) {
        // Bright for a moment, then a quiet stain, so the living always stand out from the dead.
        const soak = 0.3 + 0.7 * Math.max(0, 1 - age / 2.5);
        c.globalAlpha = alpha * soak * (m.fallen ? 1 : 0.83);
        c.drawImage(canvas, m.variant * cell, 0, cell, cell, (-d * 11) / 32, -d / 2, d, d);
      }
      if (m.fallen && age < 6) {
        const settle = m.victim && !still ? Math.min(1, Math.max(0, (age - 0.12) * 5)) : 1;
        c.globalAlpha = alpha * settle * 0.94 * Math.min(1, (6 - age) / 3);
        if (m.landing) {
          c.rotate(-m.angle);
          c.translate((m.landing.x - m.x) * v.scale, (m.landing.y - m.y) * v.scale);
          c.rotate(m.angle);
        } else c.translate(span * 0.147 * fall, span * 0.031);
        c.rotate(((m.variant % 4) - 1.5) * 0.44 * fall);
        const body = span * (0.62 - 0.12 * fall);
        c.drawImage(
          canvas,
          m.variant * cell,
          cell,
          cell,
          cell,
          -body * 0.34,
          -body / 2,
          body,
          body,
        );
      }
      c.restore();
    }
    marks.length = keep;
  }

  function draw(
    c: Canvas,
    v: View,
    s: SimState,
    still: boolean,
    arcade: boolean,
    blood: boolean,
    layer: 'ground' | 'air',
  ) {
    const floor = layer === 'ground';
    if (still && !floor) return;
    c.save();
    if (floor) {
      if (!roaming(s) && !v.lens) {
        const start = v.project({ x: 0, y: 0 }),
          end = v.project({ x: 40, y: 30 });
        c.beginPath();
        c.rect(start.x, start.y, end.x - start.x, end.y - start.y);
        c.clip();
      }
      damage.draw(c, v, s, still);
      ground(c, v, s, still, arcade, blood);
    }
    let keep = 0;
    for (const chip of chips) {
      const age = s.time - chip.born;
      const drop = chip.kind === 'drop';
      if (age >= chip.life || (!blood && drop)) continue;
      chips[keep++] = chip;
      const landed = still || age >= chip.airtime;
      if (floor !== landed) continue;
      const t = landed ? 1 : age / chip.airtime;
      const flutter =
        chip.kind === 'petal' ||
        chip.kind === 'paper' ||
        chip.kind === 'film' ||
        chip.kind === 'leaf';
      const z = landed ? 0 : (1 - t) * (0.87 + 11 * chip.airtime * chip.airtime * t);
      const spot = v.project(chip, z);
      const dist = t * (1.22 - 0.22 * t);
      const step = v.bend(chip, chip.dx * dist, chip.dy * dist);
      const x =
        spot.x + step.x * v.scale + (flutter && !landed ? Math.sin(t * 8) * v.scale * 0.095 : 0);
      const y = spot.y + step.y * v.scale;
      if (x < -12 || y < -12 || x > v.width + 12 || y > v.height + 12) continue;
      const d = Math.max(1.4, chip.size * v.scale * v.near(chip));
      c.globalAlpha = landed ? (arcade ? 0.69 : 0.42) * Math.min(1, (chip.life - age) * 1.4) : 0.9;
      c.fillStyle = landed && drop ? '#7b122a' : chip.color;
      if (drop) {
        const r = d * (landed ? 0.63 : 1);
        // A short tapered streak along the actual screen velocity. Only
        // fresh droplets get a tail so a heavy volley never hides the pack.
        // Stretch droplets along their velocity, including the late fall.
        const vy =
          chip.dy * v.squash + 0.57 * (0.87 - 11 * chip.airtime * chip.airtime * (1 - 2 * t));
        c.beginPath();
        if (!landed && t < 0.6) {
          const k = (0.6 - t) * v.scale * 0.18;
          c.moveTo(x - chip.dx * k, y - vy * k);
          c.lineTo(x - vy * r * 0.29, y + chip.dx * r * 0.29);
          c.lineTo(x + vy * r * 0.29, y - chip.dx * r * 0.29);
          c.closePath();
          c.moveTo(x, y);
        }
        c.ellipse(
          x,
          y,
          r * (landed ? 0.81 : 1.25),
          r * (landed ? 0.58 : 0.46),
          Math.atan2(vy, chip.dx),
          0,
          tau,
        );
        c.fill();
        continue;
      }
      c.save();
      c.translate(x, y);
      const turn = chip.spin * t;
      c.rotate(turn);
      if (chip.kind === 'chip' || chip.kind === 'bangle') {
        // Keep a clear centre in bangles and narrow white edge inlays on chips.
        const radius = Math.max(2, d * 0.68);
        c.beginPath();
        c.arc(0, 0, radius, 0, tau);
        c.strokeStyle = chip.color;
        c.lineWidth = Math.max(1, radius * 0.36);
        if (chip.kind === 'bangle') c.stroke();
        else {
          c.fill();
          c.fillStyle = '#fff3da';
          for (const side of [-1, 1]) c.fillRect(side * radius - 0.5, -1, 1, 2);
        }
      } else if (chip.kind === 'film') {
        c.fillStyle = '#3a2830';
        c.fillRect(-d, -d * 0.42, 2 * d, d * 0.84);
        c.fillStyle = chip.color;
        c.fillRect(-d * 0.64, -d * 0.22, 0.5 * d, 0.44 * d);
        c.fillRect(d * 0.14, -d * 0.22, 0.5 * d, 0.44 * d);
      } else if (chip.kind === 'wire') {
        c.strokeStyle = chip.color;
        c.lineWidth = 1.25;
        c.beginPath();
        c.moveTo(-d, 0);
        c.lineTo(0, -d * 0.31);
        c.lineTo(0.3 * d, 0.26 * d);
        c.lineTo(0.7 * d, 0);
        c.stroke();
      } else if (flutter || chip.kind === 'shard') {
        const h = d * (0.31 + 0.39 * Math.abs(Math.cos(turn)));
        if (chip.kind === 'paper') c.fillRect(-d / 2, -h / 2, d, h);
        else {
          c.beginPath();
          c.moveTo(-d / 2, 0);
          c.lineTo(d * 0.14, -h * 0.61);
          c.lineTo(d / 2, chip.kind === 'shard' ? h * 0.5 : 0);
          c.lineTo(-d * 0.08, h / 2);
          c.fill();
        }
      } else {
        const shell = chip.kind === 'shell';
        c.fillStyle = '#1b1725';
        c.fillRect(-d * 0.58, -d * 0.27, d * 1.2, d * (shell ? 0.66 : 0.94));
        c.fillStyle = chip.color;
        c.fillRect(-d * 0.5, -d * 0.24, d, d * (shell ? 0.42 : 0.75));
        c.fillStyle = shell ? '#ffe297' : '#b4a291';
        c.fillRect(-d * 0.5, -d * 0.28, Math.max(1, d * 0.22), d * (shell ? 0.52 : 0.79));
      }
      c.restore();
    }
    chips.length = keep;
    c.restore();
  }

  function clear() {
    damage.clear();
    marks.length = 0;
    chips.length = 0;
    lastImpact = -Infinity;
    rand = noise(98177);
  }
  return { add, draw, clear, marks: () => marks as readonly Mark[] };
}

// A kill never contributes to targeting or collisions after its tick.
// The eased landing follows the projectile, then the body settles under
// gravity. All three renderers share this bounded pool of recent victims.
export function falls(
  stains: ReturnType<typeof splatter> | undefined,
  time: number,
  count: number,
  draw: (
    victim: NonNullable<Cue['fallen']>,
    x: number,
    y: number,
    turn: number,
    drop: number,
    t: number,
  ) => void,
) {
  if (!stains) return;
  const marks = stains.marks();
  for (let i = marks.length - 1; i >= 0 && count > 0; i--) {
    const m = marks[i],
      a = m.victim,
      age = time - m.born;
    if (age > 0.44) break;
    if (!a || !m.landing || age < 0) continue;
    const t = age / (a.strain === 'crawler' ? 0.22 : a.radius > 0.53 ? 0.44 : 0.34);
    if (t >= 1) continue;
    const travel = 1 - (1 - t) ** 3;
    const drop = t * t * (3 - 2 * t);
    const turn = travel * (a.id % 2 ? 1 : -1) * (a.strain === 'sprinter' ? 1.78 : 0.95);
    draw(a, m.x + (m.landing.x - m.x) * travel, m.y + (m.landing.y - m.y) * travel, turn, drop, t);
    count--;
  }
}
