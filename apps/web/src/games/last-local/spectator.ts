import { localX, localY } from './sim-geometry';
import type { SimState } from './sim-model';

// Opt-in Open Field broadcast. A public frame cannot initialise a simulation,
// post a score, identify a participant, or expose queued spawns and inputs.
export type SpectatorFrame = {
  wave: number;
  kills: number;
  hp: number;
  over: boolean;
  x: number;
  y: number;
  aim: number;
  firing: boolean;
  pack: string;
  loot: string;
  shots: string;
};

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const tau = Math.PI * 2;
const units = 1023;
const number = (n: number, cap: number) =>
  Number.isFinite(n) ? Math.min(cap, Math.max(0, Math.round(n))) : 0;
const xpos = (x: number) => number((x / 40) * units, units);
const ypos = (y: number) => number((y / 30) * units, units);
const bearing = (angle: number, bins: number) => Math.round((angle * bins) / tau) & (bins - 1);

// Four ASCII characters per public mark: one 4-bit class or heading and
// two 10-bit normalized coordinates in the moving 4:3 radar window.
function mark(type: number, x: number, y: number) {
  const word = (type << 20) | (xpos(x) << 10) | ypos(y);
  return (
    alphabet[word >>> 18] +
    alphabet[(word >>> 12) & 63] +
    alphabet[(word >>> 6) & 63] +
    alphabet[word & 63]
  );
}

const limits = { pack: 125, loot: 14, shots: 18 };

export function projectRun(s: SimState): SpectatorFrame {
  if (s.map.id !== 'field' || !s.swarm || s.siege || s.partner) {
    return {
      wave: 1,
      kills: 0,
      hp: 0,
      over: true,
      x: 512,
      y: 512,
      aim: 0,
      firing: false,
      pack: '',
      loot: '',
      shots: '',
    };
  }
  const center = s.player;
  const relative = (type: number, x: number, y: number) =>
    mark(type, localX(x, center.x), localY(y, center.y));
  let pack = '',
    loot = '',
    shots = '';
  for (const e of s.enemies) {
    if (pack.length >= limits.pack * 4) break;
    if (e.hp <= 0) continue;
    const kind =
      e.strain === 'crawler'
        ? 3
        : e.strain === 'sprinter'
          ? 4
          : e.strain === 'armored' && e.plate
            ? 5
            : e.kind === 'brute'
              ? 2
              : e.kind === 'runner'
                ? 1
                : 0;
    pack += relative(kind, e.x, e.y);
  }
  for (const p of s.pickups) {
    if (loot.length >= limits.loot * 4) break;
    if (p.kind === 'ammo' || p.kind === 'gun') loot += relative(p.kind === 'gun' ? 1 : 0, p.x, p.y);
  }
  for (const b of s.shots) {
    if (shots.length >= limits.shots * 4) break;
    if (!b.hostile && b.delay <= 0)
      shots += relative(bearing(Math.atan2(b.vy, b.vx), 16), b.x, b.y);
  }
  const p = s.player;
  const age = s.time - (p.lastShotAt ?? -Infinity);
  return {
    wave: Math.max(1, number(s.wave, 9999)),
    kills: number(s.kills, 9999999),
    hp: p.hp > 0 ? Math.max(1, number(p.hp, 100)) : 0,
    over: !!s.over,
    x: xpos(20),
    y: ypos(15),
    aim: bearing(p.angle, 256),
    firing: !s.over && p.hp > 0 && age >= 0 && age < 1 / 3,
    pack,
    loot,
    shots,
  };
}

function bounded(n: unknown, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;
}

function valid(s: unknown, max: number, kinds: number): s is string {
  if (typeof s !== 'string' || s.length > max * 4 || s.length % 4 !== 0) return false;
  for (let i = 0; i < s.length; i++) {
    const c = alphabet.indexOf(s[i]);
    if (c < 0 || (i % 4 === 0 && c >= kinds * 4)) return false;
  }
  return true;
}

export function readRun(value: unknown): SpectatorFrame | null {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Object.keys(value).length !== 11
  )
    return null;
  const { wave, kills, hp, over, x, y, aim, firing, pack, loot, shots } = value as Record<
    string,
    unknown
  >;
  if (
    !bounded(wave, 9999) ||
    wave === 0 ||
    !bounded(kills, 9999999) ||
    !bounded(hp, 100) ||
    !bounded(x, units) ||
    !bounded(y, units) ||
    !bounded(aim, 255) ||
    typeof over !== 'boolean' ||
    typeof firing !== 'boolean' ||
    ((over || !hp) && firing) ||
    !valid(pack, limits.pack, 6) ||
    !valid(loot, limits.loot, 2) ||
    !valid(shots, limits.shots, 16)
  )
    return null;
  // Rebuild rather than retaining the source object.
  return { wave, kills, hp, over, x, y, aim, firing, pack, loot, shots };
}

type Dot = { x: number; y: number; kind: number; dx: number; dy: number };

// Geometry is authored on a 400 × 300 chart, independent of its backing size.
function unpack(s: string) {
  const dots: Dot[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const word =
      (alphabet.indexOf(s[i]) << 18) |
      (alphabet.indexOf(s[i + 1]) << 12) |
      (alphabet.indexOf(s[i + 2]) << 6) |
      alphabet.indexOf(s[i + 3]);
    dots.push({
      x: (((word >>> 10) & units) * 400) / units,
      y: ((word & units) * 300) / units,
      kind: word >>> 20,
      dx: 0,
      dy: 0,
    });
  }
  return dots;
}

// Match to the closest unclaimed silhouette of the same class. No object IDs
// or exact velocities leave the host, and edge reinforcements appear in place.
function connect(previous: Dot[], next: Dot[], remaining: number) {
  const taken = new Set<Dot>();
  for (const dot of next) {
    let best: Dot | undefined;
    let distance = 20 * 20;
    for (const p of previous) {
      if (p.kind !== dot.kind || taken.has(p)) continue;
      const dx = p.x + remaining * p.dx - dot.x;
      const dy = p.y + remaining * p.dy - dot.y;
      const d = dx * dx + dy * dy;
      if (d >= distance) continue;
      distance = d;
      best = p;
      dot.dx = dx;
      dot.dy = dy;
    }
    if (best) taken.add(best);
  }
}

type Pen = CanvasRenderingContext2D;
const ink = '#0b171a';
const mint = '#74e4c1';
const brass = '#f6bf62';
const ivory = '#faf5d2';

function line(c: Pen, x: number, y: number, x2: number, y2: number) {
  c.moveTo(x, y);
  c.lineTo(x2, y2);
}
function circle(c: Pen, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
}

function field(c: Pen) {
  c.fillStyle = '#112524';
  c.fillRect(0, 0, 400, 300);
  c.beginPath();
  for (let x = 0; x <= 400; x += 25) line(c, x, 0, x, 300);
  for (let y = 0; y <= 300; y += 25) line(c, 0, y, 400, y);
  c.strokeStyle = '#28413b';
  c.lineWidth = 0.6;
  c.stroke();
  c.fillStyle = '#4d7063';
  for (let x = 50; x < 400; x += 50)
    for (let y = 50; y < 300; y += 50) c.fillRect(x - 1, y - 1, 2, 2);
  c.lineWidth = 1.5;
  c.beginPath();
  for (const x of [2, 398])
    for (const y of [2, 298]) {
      c.moveTo(x + (x < 200 ? 12 : -12), y);
      c.lineTo(x, y);
      c.lineTo(x, y + (y < 150 ? 12 : -12));
    }
  c.strokeStyle = '#759688';
  c.stroke();
}

function supplies(c: Pen, p: Dot) {
  c.save();
  c.translate(p.x, p.y);
  c.fillStyle = ink;
  c.strokeStyle = p.kind ? brass : mint;
  c.lineWidth = 1.35;
  c.beginPath();
  c.roundRect(-7, -5.5, 14, 11, 2);
  c.fill();
  c.stroke();
  c.fillStyle = c.strokeStyle;
  if (p.kind) {
    c.fillRect(-5, -2, 7, 2.8);
    c.fillRect(2, -1.6, 3.6, 1.4);
    c.fillRect(-3, 0, 2, 3);
    c.fillRect(0, 0, 2, 1.8);
  } else {
    for (let x = -3; x <= 3; x += 3) {
      c.fillRect(x - 0.9, -1.5, 1.8, 4.2);
      c.fillRect(x - 0.5, -3, 1, 1.5);
    }
  }
  c.restore();
}

function mob(c: Pen, p: Dot, remaining: number) {
  const x = p.x + remaining * p.dx,
    y = p.y + remaining * p.dy;
  c.fillStyle = p.kind === 2 ? '#f67344' : p.kind === 1 || p.kind === 4 ? '#ffb38d' : '#f27265';
  c.strokeStyle = ink;
  c.lineWidth = 1.1;
  if (p.kind === 1 || p.kind === 4) {
    c.beginPath();
    c.moveTo(x, y - 4.2);
    c.lineTo(x + 3.6, y);
    c.lineTo(x, y + 4.2);
    c.lineTo(x - 3.6, y);
    c.closePath();
  } else if (p.kind === 2) {
    c.beginPath();
    c.roundRect(x - 5, y - 4.6, 10, 9.2, 2);
  } else if (p.kind === 3) {
    c.beginPath();
    c.ellipse(x, y, 3.7, 1.9, 0, 0, tau);
  } else circle(c, x, y, p.kind === 5 ? 4 : 2.9);
  c.fill();
  c.stroke();
  if (p.kind === 5) {
    c.strokeStyle = '#accddd';
    c.lineWidth = 1.65;
    c.stroke();
  }
  if (p.kind === 4 || p.kind === 2) {
    c.fillStyle = ink;
    c.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
  }
}

function operator(c: Pen, x: number, y: number, angle: number, hp: number, firing: boolean) {
  c.save();
  c.translate(x, y);
  circle(c, 0, 0, 8.4);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, 8.4, -tau / 4, (hp / 100 - 0.25) * tau);
  c.strokeStyle = hp > 25 ? mint : brass;
  c.lineWidth = 2.1;
  c.stroke();
  c.rotate(angle);
  c.fillStyle = ink;
  c.fillRect(-5, -4.3, 10, 8.6);
  c.fillStyle = ivory;
  c.fillRect(-3, -4.7, 5, 9.4);
  circle(c, 0, 0, 3.4);
  c.fillStyle = mint;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = ivory;
  c.fillRect(3, -1.25, 10, 2.5);
  if (firing) {
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(18, -3.4);
    c.lineTo(17, 0);
    c.lineTo(18, 3.4);
    c.closePath();
    c.fillStyle = brass;
    c.fill();
  }
  c.restore();
}

export function watchRun(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let latest: SpectatorFrame | undefined;
  let pack: Dot[] = [],
    loot: Dot[] = [],
    shots: Dot[] = [];
  let x = 0,
    y = 0,
    angle = 0,
    dx = 0,
    dy = 0,
    da = 0;
  let started = 0,
    duration = 0,
    task = 0,
    lastDraw = -Infinity;
  let disposed = false;
  let width = 0,
    height = 0;
  const remaining = (now: number) =>
    duration ? Math.max(0, 1 - (now - started) / duration) ** 1.4 : 0;

  function draw(now: number) {
    if (disposed || !latest || !c || !width || !height) return;
    const r = remaining(now);
    const px = x + dx * r,
      py = y + dy * r,
      heading = angle + da * r;
    const u = Math.min(width / 400, height / 300);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = ink;
    c.fillRect(0, 0, width, height);
    c.save();
    c.translate((width - 400 * u) / 2, (height - 300 * u) / 2);
    c.scale(u, u);
    c.beginPath();
    c.rect(0, 0, 400, 300);
    c.clip();
    field(c);
    c.lineCap = c.lineJoin = 'round';
    if (!latest.over) {
      for (const radius of [32, 64, 96]) {
        circle(c, px, py, radius);
        c.strokeStyle = '#68d2ae42';
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.beginPath();
      line(c, px, py, px + Math.cos(heading) * 116, py + Math.sin(heading) * 116);
      c.setLineDash([2, 5]);
      c.strokeStyle = '#d5f8cf8f';
      c.stroke();
      c.setLineDash([]);
    }
    for (const p of pack) mob(c, p, r);
    for (const p of loot) supplies(c, p);
    c.beginPath();
    for (const p of shots) {
      const a = (p.kind * tau) / 16;
      line(c, p.x - 8 * Math.cos(a), p.y - 8 * Math.sin(a), p.x, p.y);
    }
    c.lineWidth = 1.8;
    c.strokeStyle = ivory;
    c.stroke();
    operator(c, px, py, heading, latest.hp, latest.firing);
    if (latest.over) {
      c.fillStyle = '#08101673';
      c.fillRect(0, 0, 400, 300);
    }
    c.restore();
    lastDraw = now;
  }
  function animate() {
    task = 0;
    const now = performance.now();
    if (disposed || !width || !height || !c) return;
    const moving = remaining(now) > 0;
    if (!moving || now - lastDraw >= 31) draw(now);
    if (moving) task = requestAnimationFrame(animate);
  }
  function resize() {
    if (disposed) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) {
      width = height = 0;
      return;
    }
    const ratio = Math.min(2.5, window.devicePixelRatio || 1, 1280 / w, 960 / h);
    width = Math.max(1, Math.round(w * ratio));
    height = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    draw(performance.now());
  }
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
  observer?.observe(canvas);
  window.addEventListener('resize', resize);
  resize();
  return {
    push(frame: SpectatorFrame) {
      if (disposed) return;
      const now = performance.now(),
        age = now - started;
      const blend =
        latest &&
        !frame.over &&
        !latest.over &&
        latest.wave === frame.wave &&
        age > 0 &&
        age < 800 &&
        !reduced.matches;
      const r = remaining(now);
      const next = unpack(frame.pack);
      if (blend) connect(pack, next, r);
      pack = next;
      loot = unpack(frame.loot);
      shots = unpack(frame.shots);
      const nx = (frame.x * 400) / units,
        ny = (frame.y * 300) / units,
        na = (frame.aim * tau) / 256;
      dx = blend ? x + dx * r - nx : 0;
      dy = blend ? y + dy * r - ny : 0;
      const difference = angle + da * r - na;
      da = blend ? Math.atan2(Math.sin(difference), Math.cos(difference)) : 0;
      x = nx;
      y = ny;
      angle = na;
      started = now;
      duration = blend ? Math.min(247, age * 0.78) : 0;
      latest = frame;
      if (task) cancelAnimationFrame(task);
      task = 0;
      draw(now);
      if (duration && width && height && c) task = requestAnimationFrame(animate);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      if (task) cancelAnimationFrame(task);
      latest = undefined;
      pack = [];
      loot = [];
      shots = [];
      c?.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
