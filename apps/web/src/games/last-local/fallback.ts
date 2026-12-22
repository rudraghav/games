import { recoil } from './combat-motion';
import { CanvasTexture, Mesh, MeshBasicMaterial, Scene } from 'three';
import { cap2d, costumes } from './actors-costume';
import { bossFor, bossPhase } from './bosses';
import { treatments, type Treatment } from './direction';
import { reflectedLights } from './scenery-motion';
import { buildScenery } from './scenery';
import { bake } from './scenery-bake';
import type { Arena, Body, Enemy, EnemyKind, Player, State } from './types';
import { machinery, tilt, worldResolution, type View } from './world';

const dark = '#121322';
const pearl = '#ffeccc';
const sides = [-1, 1];
const colours: Record<EnemyKind, [string, string, string]> = {
  walker: ['#655b99', '#bc4d66', '#ff536c'],
  runner: ['#97365a', '#f1545a', '#ffbb52'],
  spitter: ['#2e7991', '#58cda0', '#e1ff65'],
  charger: ['#77518b', '#ed8133', '#ff7049'],
  brute: ['#695384', '#c99250', '#ff4259'],
  boss: ['#894c98', '#ed477b', '#ffe061'],
};

type Canvas = CanvasRenderingContext2D;
const extent = { x: -3, y: -8, w: 46, h: 45 };
const handHeight = (Math.sqrt(1 - tilt * tilt) * 1.04) / tilt;

// Flatten the same world, including its machinery, once. Keep the gate
// separate so opening it never requires rendering a second map.
function backdrop(a: Arena, look: Treatment) {
  const scene = new Scene();
  buildScenery(scene, a);
  const gate = new Scene();
  gate.add(...machinery(scene, a));
  const g = a.gate;
  const door = { x: g.x - g.w / 2 - 1, y: g.y - g.h / 2 - 2, w: g.w + 2, h: g.h + 3 };
  const barrier = bake(gate, look, door);
  const base = bake(scene, look, extent);
  const paint = base.getContext('2d')!;
  paint.save();
  paint.scale(base.width / extent.w, base.height / extent.h);
  paint.translate(-extent.x, -extent.y);
  paint.globalCompositeOperation = 'destination-over';
  const textures = scene.children.filter(
    (o) => o instanceof Mesh && o.material.map instanceof CanvasTexture,
  );
  // Main surface before the lower, wider apron.
  textures.sort((a, b) => b.position.y - a.position.y);
  for (const obj of textures) {
    if (!(obj instanceof Mesh)) continue;
    const { width, height } = obj.geometry.parameters;
    const image = obj.material.map.image as HTMLCanvasElement;
    paint.drawImage(image, obj.position.x - width / 2, obj.position.z - height / 2, width, height);
    image.width = image.height = 0;
  }
  paint.restore();
  for (const obj of [...scene.children, ...gate.children]) {
    if (!(obj instanceof Mesh)) continue;
    obj.geometry.dispose();
    if (obj.material instanceof MeshBasicMaterial) obj.material.map?.dispose();
    obj.material.dispose();
  }
  return { base, door, barrier };
}

function ellipse(
  c: Canvas,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  outline = 0,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  if (outline) {
    c.lineWidth = outline;
    c.strokeStyle = dark;
    c.stroke();
  }
}
function plate(c: Canvas, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function fang(c: Canvas, x: number, y: number, dx: number, dy: number, color: string) {
  c.beginPath();
  c.moveTo(x, y - 0.11);
  c.lineTo(x + dx, y + dy);
  c.lineTo(x, y + 0.11);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Footfall follows travel direction even when strafing or backpedalling.
// The shoulders turn separately to keep the barrel exactly on the HUD ray.
function stride(c: Canvas, body: Body, time: number, size: number, still: boolean) {
  const speed = still ? 0 : Math.hypot(body.vx, body.vy);
  const step = Math.sin(body.id * 2.7 + time * (6 + speed * 1.85)) * Math.min(1, speed * 0.52);
  const heading = speed > 0.1 ? Math.atan2(body.vy, body.vx) : body.angle;
  c.save();
  c.translate(body.x, body.y);
  c.scale(size, size);
  ellipse(c, 0.04, 0.12, 0.65, 0.58, '#0b0d20a8');
  const dx = Math.cos(heading),
    dy = Math.sin(heading);
  for (const side of sides) {
    const x = side * (step * 0.32 * dx - 0.18 * dy);
    const y = side * (step * 0.32 * dy + 0.18 * dx);
    c.beginPath();
    c.moveTo(x * 0.54, -0.51);
    c.lineTo(x, y);
    c.lineWidth = 0.21;
    c.strokeStyle = '#232131';
    c.stroke();
    c.save();
    c.translate(x, y);
    c.rotate(heading);
    ellipse(c, 0, 0, 0.21, 0.12, '#564358', 0.055);
    plate(c, 0.08, -0.081, 0.07, 0.16, '#99806c');
    c.restore();
  }
  return step;
}

function hero(c: Canvas, p: Player, time: number, kick: number, still: boolean) {
  const step = stride(c, p, time, 1, still);
  c.beginPath();
  c.arc(0, 0, 0.73, 0, Math.PI * 2);
  c.strokeStyle = '#101218c0';
  c.lineWidth = 0.13;
  c.stroke();
  c.strokeStyle = p.hit ? '#ff734f' : p.invulnerable > 0 ? '#7de7ef' : pearl;
  c.lineWidth = 0.052;
  c.stroke();
  const active = p.sidearm || !p.primary ? p.backup : p.primary;
  const { color, reload, family } = active.gun;
  const sleeve = p.hit ? '#ff7652' : '#ffbe2e';
  c.translate(0, p.hp > 0 ? -handHeight : -0.07);
  c.rotate(p.angle);
  for (const side of sides)
    fang(
      c,
      -0.242,
      side * 0.14,
      -0.44 + side * 0.08,
      0.15 * side + 0.06 * step,
      side > 0 ? '#e74826' : '#ae2b2c',
    );
  ellipse(c, -0.07, 0, 0.38, 0.45 - Math.abs(step) * 0.038, sleeve, 0.071);
  plate(c, -0.48, -0.29, 0.26, 0.58, dark);
  for (const side of sides) {
    plate(c, -0.45, side * 0.133 - 0.09, 0.15, 0.18, '#eb5728');
    plate(c, -0.45, side * 0.133 - 0.03, 0.15, 0.06, pearl);
    ellipse(c, 0.16, side * 0.31, 0.28, 0.17, sleeve, 0.051);
    ellipse(c, 0.43, side * 0.16, 0.15, 0.13, '#3d4556', 0.054);
    plate(c, 0.19, side * 0.31 - 0.12, 0.076, 0.24, pearl);
  }
  c.save();
  c.translate(0.29 - 0.1 * kick, 0);
  if (!still)
    c.rotate(-0.68 * Math.sin(Math.PI * Math.min(1, p.reload / (p.reloadTotal || reload))));
  const length =
    family === 'Pistol'
      ? active === p.backup
        ? 0.57
        : 0.7
      : family === 'Marksman' || family === 'Rail' || family === 'Laser'
        ? 1.17
        : 0.94;
  const width = family === 'Launcher' || family === 'LMG' || family === 'Oddity' ? 0.19 : 0.125;
  plate(c, 0, -width, length, width * 2, dark);
  plate(c, 0.02, -width * 0.64, length - 0.06, width * 1.27, '#98a4b2');
  plate(c, 0.06, -width * 0.71, length * 0.56, width * 1.42, color);
  plate(c, length - 0.13, -width * 1.11, 0.15, width * 2.22, dark);
  const glow = active.upgraded ? '#75ffec' : color;
  if (family === 'Laser') {
    plate(c, 0.25, -0.056, length - 0.25, 0.112, glow);
    plate(c, 0.29, -0.018, length - 0.29, 0.036, pearl);
    for (const x of [0.67, 0.89]) plate(c, x, -0.166, 0.074, 0.332, dark);
  } else if (family === 'Ray') {
    ellipse(c, 0.375, 0, 0.293, 0.215, color, 0.055);
    ellipse(c, 0.33, -0.078, 0.104, 0.048, pearl);
    plate(c, 0.648, -0.225, 0.078, 0.45, dark);
    ellipse(c, 0.88, 0, 0.126, 0.126, glow, 0.038);
  } else if (family === 'Oddity') {
    const disc = active.gun.effect === 'bounce' || active.gun.effect === 'split';
    ellipse(c, 0.509, 0, 0.255, 0.255, disc ? dark : '#9396ad', 0.047);
    ellipse(c, 0.509, 0, disc ? 0.125 : 0.197, disc ? 0.125 : 0.197, color);
    ellipse(c, 0.509, 0, 0.069, 0.069, pearl);
  }
  if (active.upgraded) plate(c, length - 0.116, -width, 0.066, width * 2, '#fff3ae');
  if (kick > 0)
    fang(c, length, 0, kick * 0.55, 0, family === 'Laser' || family === 'Ray' ? glow : '#ffe48e');
  c.restore();
  ellipse(c, -0.073, 0, 0.31, 0.33, '#e47b21', 0.029);
  ellipse(c, 0.09, 0, 0.231, 0.228, '#d68956', 0.034);
  ellipse(c, -0.021, 0, 0.218, 0.22, '#302138', 0.028);
  ellipse(c, -0.093, -0.074, 0.09, 0.113, '#584152');
  for (const s of sides) ellipse(c, 0.219, s * 0.093, 0.034, 0.034, dark);
  c.restore();
}

// Readable boss silhouettes at phone scale. The crest, shoulders and
// back-plate follow the model's identity even in the monochrome treatment.
function crest(c: Canvas, boss: ReturnType<typeof bossFor>, time: number, angry: boolean) {
  const tint = boss.color;
  const edge = angry ? '#ffd4a5' : tint;
  if (boss.id === 'bellkeeper') {
    ellipse(c, -0.38, 0, 0.39, 0.38, '#a56235', 0.054);
    plate(c, -0.59, -0.35, 0.082, 0.7, edge);
    plate(c, -0.23, -0.45, 0.096, 0.9, tint);
    ellipse(c, -0.79, Math.sin(time * 6) * 0.13, 0.1, 0.1, tint, 0.04);
  } else if (boss.id === 'headliner') {
    for (const s of sides) {
      plate(c, -0.61, s * 0.424 - 0.18, 0.47, 0.36, dark);
      for (const x of [-0.48, -0.265]) {
        ellipse(c, x, s * 0.424, 0.118, 0.124, edge, 0.025);
        ellipse(c, x, s * 0.424, 0.076, 0.081, dark);
      }
    }
    for (const s of [-1, 0, 1]) fang(c, -0.28, s * 0.106, -0.61, s * 0.117, tint);
  } else if (boss.id === 'undertow') {
    for (const s of [-2, -1, 0, 1, 2])
      fang(c, -0.23, s * 0.15, -0.76 + Math.abs(s) * 0.114, s * 0.18, s % 2 ? '#238883' : edge);
  } else if (boss.id === 'breaker') {
    for (let i = 0; i < 3; i++) {
      const h = 0.62 - 0.12 * i;
      plate(c, -0.13 - i * 0.2, -h, 0.19, h * 2, dark);
      plate(c, -0.11 - i * 0.2, 0.05 - h, 0.12, 2 * h - 0.1, i % 2 ? '#973e34' : edge);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3 + time * 0.6);
      fang(c, 0.79, 0, -0.19, 0, '#518cbf');
      fang(c, 0.79, 0, 0.21, 0, edge);
      c.restore();
    }
  }
}

function infected(c: Canvas, e: Enemy, time: number, map: Arena, still: boolean) {
  const step = stride(c, e, time, e.radius / 0.44, still);
  const { kind, windup } = e;
  const [base, detail, eyes] = colours[kind];
  const costume = costumes[map.id];
  const skin = e.hit
    ? pearl
    : e.frozen
      ? '#8fcee7'
      : e.burn
        ? '#d86e41'
        : kind === 'walker' && costume
          ? costume.coat
          : base;
  const boss = kind === 'boss' ? bossFor(map) : null;
  const accent = windup ? '#ff9366' : (boss?.color ?? detail);
  const heavy = kind === 'boss' || kind === 'brute';
  c.translate(0, -0.49 + 0.054 * Math.abs(step));
  c.rotate(e.angle);
  ellipse(c, -0.075, 0, heavy ? 0.44 : 0.36, 0.46, skin, 0.066);
  if (boss) crest(c, boss, time, bossPhase(e) === 2);
  if (kind === 'runner') {
    for (const s of [-1, 0, 1]) fang(c, -0.31, s * 0.18, -0.44, s * 0.16, accent);
  }
  for (const s of sides) {
    const reach = (windup ? 0.24 : 0.44) + step * s * 0.13;
    plate(c, 0.12, s * 0.36 - 0.09, reach - 0.1, 0.18, dark);
    ellipse(c, 0.08, s * 0.384, 0.252, heavy ? 0.231 : 0.167, accent, 0.052);
    ellipse(c, reach, s * 0.354, heavy ? 0.24 : 0.179, heavy ? 0.208 : 0.13, skin, 0.047);
    ellipse(c, reach - 0.041, s * 0.354, 0.084, 0.046, '#fff2df48');
    if (kind === 'charger' || boss?.id === 'breaker')
      fang(c, 0.25, s * 0.441, boss ? 0.74 : 0.55, -s * 0.11, pearl);
    if (kind === 'spitter') ellipse(c, -0.305, s * 0.242, 0.122, 0.124, '#9ade6e', 0.046);
    if (heavy) plate(c, -0.07, s * 0.42 - 0.082, 0.24, 0.16, '#f7c28b');
  }
  ellipse(c, 0.14, 0, 0.308, 0.315, skin, 0.065);
  ellipse(c, 0.024, -0.078, 0.105, 0.129, '#ffe9f03a');
  if (costume && (kind === 'walker' || kind === 'brute' || kind === 'runner')) cap2d(c, costume);
  ellipse(c, 0.31, 0, 0.137, 0.267, '#241937');
  for (const s of sides) ellipse(c, 0.338, s * 0.119, 0.069, 0.091, eyes);
  if (kind === 'spitter') ellipse(c, 0.49, 0, 0.095, 0.083, eyes, 0.049);
  c.restore();
}

export function makeFallback(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d', { alpha: false })!;
  const animate = reflectedLights(c, Math.sqrt(1 - tilt * tilt) / tilt);
  let art: ReturnType<typeof backdrop> | undefined;
  const resolution = worldResolution(true);
  let sky = dark;
  function clear() {
    if (art) {
      for (const image of [art.base, art.barrier]) image.width = image.height = 0;
      art = undefined;
    }

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
  }
  return {
    setup(a: Arena, look: Treatment) {
      clear();
      sky = treatments[look].ink;
      canvas.style.filter = treatments[look].filter;
      art = backdrop(a, look);
      resolution.reset();
    },
    lower: resolution.lower,
    raise: resolution.raise,
    draw(v: View, s: State, still: boolean) {
      if (!art || v.width <= 0 || v.height <= 0) return;
      const ratio = resolution.ratio(v.width, v.height, devicePixelRatio);
      const w = Math.max(1, Math.floor(v.width * ratio)),
        h = Math.max(1, Math.floor(v.height * ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const p = v.project({ x: 0, y: 0 });
      const sx = w / v.width,
        sy = h / v.height;
      c.setTransform(1, 0, 0, 1, 0, 0);
      plate(c, 0, 0, w, h, sky);
      c.setTransform(sx * v.scale, 0, 0, sy * v.scale * tilt, p.x * sx, p.y * sy);
      c.drawImage(art.base, extent.x, extent.y, extent.w, extent.h);
      if (!s.gateOpen) {
        const d = art.door;
        c.drawImage(art.barrier, d.x, d.y, d.w, d.h);
      }
      animate(s, still);
      const time = still ? 0 : s.time;
      for (const enemy of s.enemies) {
        const q = v.project(enemy);
        const margin = 2.25 * v.scale;
        if (q.x > -margin && q.y > -margin && q.x < v.width + margin && q.y < v.height + margin)
          infected(c, enemy, time, s.map, still);
      }
      const player = s.player;
      const gun = (player.sidearm || !player.primary ? player.backup : player.primary).gun;
      hero(
        c,
        player,
        time,
        recoil(
          gun,
          s.time - (player.lastShotAt ?? -Infinity),
          still || gun.id !== player.lastShotGun,
        ),
        still,
      );
    },
    clear,
    dispose() {
      clear();
      canvas.width = canvas.height = 0;
    },
  };
}
