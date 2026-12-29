import { gaits } from './actor-gait';
import { angledPart, type Piece } from './angled-art';
import { carried, fittings, flare } from './carried-art';
import { brushes } from './actor-paint';
import { falls, type splatter } from './splatter';
import { recoil, footwork } from './combat-motion';
import { bossFor, bossPhase } from './bosses';
import { held, type SimState, type Mob } from './sim-model';
import { outliner } from './threat-roles';
import type { Point, Enemy, EnemyKind } from './types';
import { tilt, type View } from './world';

type Canvas = CanvasRenderingContext2D;
type Palette = Record<string, string>;
type Stamp = (piece: Piece, x: number, y: number, dx?: number, dy?: number) => void;
type Boss = ReturnType<typeof bossFor>;

// Rags, trim and a local accessory. Mix exposed heads with costumed walkers.
const wardrobe: Record<string, [string, string, Piece]> = {
  wedding: ['#b23f52', '#ffc14a', 'garland'],
  dubai: ['#357892', '#97cff0', 'cap'],
  bali: ['#2b8576', '#ffd371', 'garland'],
  moon: ['#913999', '#ff8dc9', 'headphones'],
  tokyo: ['#a33064', '#ffd1db', 'crest'],
  paris: ['#754663', '#df5860', 'cap'],
  rome: ['#85513f', '#efaf51', 'helmet'],
  london: ['#573e64', '#bf6481', 'cap'],
  venice: ['#276183', '#e8dbc6', 'fins'],
  depot: ['#207073', '#ee872e', 'cap'],
  seoul: ['#8b52ac', '#ed97fd', 'headphones'],
  miami: ['#378a95', '#f999b4', 'cap'],
  cairo: ['#a1633e', '#56d1bd', 'garland'],
  rio: ['#1c876a', '#ffff74', 'fins'],
  manhattan: ['#66465e', '#fb9359', 'cap'],
  santorini: ['#325799', '#ceeff1', 'garland'],
  jaipur: ['#bb4558', '#ff9254', 'helmet'],
  reykjavik: ['#397e88', '#c7deff', 'headphones'],
  sydney: ['#5c6191', '#e39154', 'cap'],
  mexico: ['#7c4275', '#ffa644', 'garland'],
  charminar: ['#873854', '#ffba74', 'garland'],
  bangkok: ['#28766c', '#ffbf69', 'straw'],
  vegas: ['#b83262', '#efbd62', 'fedora'],
  antarctica: ['#d35a3a', '#aadae2', 'hood'],
  filmcity: ['#683652', '#ff914b', 'cap'],
  singapore: ['#287463', '#d38fe8', 'fins'],
  berlin: ['#544568', '#f04b65', 'headphones'],
  kyoto: ['#9e423f', '#ffb397', 'comb'],
};
const steel = {
  '#': '#100e1c',
  k: '#28202d',
  g: '#474355',
  G: '#9098a3',
  Y: '#ffbf43',
  W: '#ffefd2',
  h: '#050411bc',
  r: '#c5353d',
  e: '#ac3813',
  E: '#fff6b8',
  i: '#ff3d44',
  w: '#fff7c2',
};
const amber = {
  ...steel,
  a: '#ffaf23',
  b: '#ffe574',
  r: '#fa441e',
  Y: '#ffbd32',
  W: '#fffbe3',
  d: '#b4571e',
  m: '#ad543b',
  s: '#e9975a',
  p: '#ffcf8b',
};
const sick = {
  ...steel,
  m: '#536260',
  s: '#92b18a',
  p: '#c6d49c',
  d: '#42304b',
  a: '#72476a',
  b: '#c99884',
};
const costumes: Record<string, Partial<typeof sick>> = {
  runner: { a: '#c4393b', b: '#ff764a', m: '#895453', s: '#cb9273', p: '#ffcf95' },
  spitter: { a: '#28816e', b: '#8adf67', m: '#276563', s: '#91cf73', p: '#d1f27a', i: '#dcff42' },
  brute: { a: '#72467c', b: '#da9974', m: '#684c70', s: '#ba8298', p: '#edbda6' },
  charger: { a: '#cb6931', b: '#fca640', m: '#725472', s: '#bd8a97', p: '#ecd4bc' },
  boss: { m: '#6d4565', s: '#c78294', p: '#ffd2ae' },
};
const size = 48,
  density = 2,
  cell = size * density;

// Batch each full enemy pose into a single blit. The same bounded sheet also
// keeps the separate operator layers so aim and running never lock together.
function sheet(columns: number) {
  const capacity = columns * columns;
  const page = document.createElement('canvas');
  page.width = page.height = columns * cell;
  const c = page.getContext('2d')!;
  const b = brushes(c);
  c.lineCap = c.lineJoin = 'round';
  const slots = new Map<string | number, number>();
  const edges = outliner(cell);
  const owners: (string | number)[] = [];
  let next = 0;
  function get(key: string | number, paint: () => void, role?: EnemyKind) {
    const found = slots.get(key);
    if (found !== undefined) return found;
    const slot = next;
    next = (next + 1) % capacity;
    if (owners[slot] !== undefined) slots.delete(owners[slot]);
    owners[slot] = key;
    slots.set(key, slot);
    c.save();
    c.translate((slot % columns) * cell, Math.floor(slot / columns) * cell);
    c.scale(density, density);
    c.beginPath();
    c.rect(0, 0, size, size);
    c.clip();
    c.clearRect(0, 0, size, size);
    c.translate(24, 37);
    paint();
    c.restore();
    if (role)
      edges.paint(c, (slot % columns) * cell, Math.floor(slot / columns) * cell, role, density);
    return slot;
  }
  function stamps(palette: Palette): Stamp {
    return (piece, x, y, dx, dy) => angledPart(b, palette, piece, x, y, dx, dy);
  }
  function wash(color: string) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = color;
    c.fillRect(-24, -37, size, size);
  }
  function draw(dest: Canvas, index: number, x: number, y: number, u: number) {
    dest.drawImage(
      page,
      (index % columns) * cell,
      Math.floor(index / columns) * cell,
      cell,
      cell,
      x - 24 * u,
      y - 37 * u,
      size * u,
      size * u,
    );
  }
  return {
    c,
    pen: b,
    get,
    peek: (key: number) => slots.get(key),
    stamps,
    wash,
    draw,
    dispose() {
      page.width = page.height = 0;
      edges.dispose();
      slots.clear();
      owners.length = next = 0;
    },
  };
}

function boots(stamp: Stamp, dx: number, dy: number, stride: number) {
  for (const side of [-1, 1]) {
    const forward = side * stride;
    const stance = side * (3 - Math.abs(dx) * 1.75);
    stamp('boot', stance + dx * forward * 4, -8 + dy * forward * 3 - (forward < 0 ? 2 : 0));
  }
}

function crown(stamp: Stamp, id: Boss['id'], x: number, y: number) {
  switch (id) {
    case 'bellkeeper':
      stamp('bell', x, y - 8);
      break;
    case 'headliner':
      stamp('crest', x, y - 6);
      stamp('headphones', x, y - 1);
      break;
    case 'breaker':
      stamp('helmet', x, y - 2);
      stamp('horns', x, y - 5);
      break;
    case 'mirage':
      stamp('crystal', x, y - 7);
      break;
    case 'undertow':
      stamp('fins', x, y - 6);
      break;
  }
}

type Figure = Enemy & Pick<Mob, 'elite' | 'impactAngle' | 'charge'>;
function infected(
  stamp: Stamp,
  e: Figure,
  boss: Boss,
  hat: Piece | undefined,
  turn: number,
  frame: number,
) {
  // Draw facing right, then reflect the whole pose for the western arc.
  const up = turn < 0,
    side = Math.abs(turn) < 2;
  const dx = side ? 1 : 0,
    dy = Math.sign(turn);
  const gait = frame;
  const reach = e.windup > 0 ? 3 : e.charge > 0 ? 6 : 0;
  const big = e.kind === 'boss' || e.kind === 'brute';
  const rusher = e.kind === 'runner' || e.kind === 'charger';
  const bob = Math.abs(gait) - 1;
  const lean = (rusher ? 3 : 2) * dx + (reach ? dx : 0);
  const tx = lean + gait,
    ty = -17 + bob;
  const hx = lean + dx * 2 + gait,
    hy = -26 + bob + (rusher ? 1 : 0) + dy;
  boots(stamp, dx, dy, gait);
  const arm = (sign: number) => {
    const swing = sign * gait * (e.kind === 'runner' ? 4 : big ? 1.35 : 2);
    const x = tx + sign * (e.kind === 'boss' ? 9 : big ? 7 : 6);
    const ax = Math.min(20, x + dx * (3 + reach + swing));
    const ay = ty + 4 + (dy || 0.5) * (reach + swing) - (rusher ? 1 : 0);
    // One hand per arm. Connect the end of each sleeve to its wrist
    // even when the forearm reaches past the chest during a rush.
    stamp('sleeve', x, ty + 1);
    stamp('reach', x, ty + 7, ax - x, ay + 4 - (ty + 7));
    stamp('claw', ax, ay + 2);
    if (e.kind === 'boss') stamp('mantle', x, ty - 5);
    else if (big || e.kind === 'charger') stamp('pauldron', x, ty - 1);
    if (e.kind === 'spitter') stamp('spray', x, ty - 2);
  };
  arm(1);
  if (up) arm(-1);
  stamp('rags', tx, ty);
  if (!up) arm(-1);
  if (big) stamp('garland', tx, ty + 4);
  stamp(up ? 'deadBack' : turn === 0 ? 'deadSide' : 'dead', hx, hy);
  if (e.kind === 'boss') crown(stamp, boss.id, hx, hy);
  else if (e.kind === 'runner') stamp('crest', hx, hy - 4);
  else if (e.kind === 'charger') stamp('helmet', hx, hy - 2);
  else if (e.kind === 'spitter') stamp('spray', hx, hy - 3);
  else if (e.kind === 'brute') stamp('horns', hx, hy - 2);
  else if (hat) stamp(hat, hx, hy - (hat === 'cap' ? 2 : 3));
  if (e.elite === 'caller') stamp('trumpet', tx + 8, ty - 2);
  else if (e.elite === 'guard') stamp('plate', tx + 6, ty + 3);
  else if (e.elite === 'mortar') {
    stamp('tube', tx - 8, ty - 6);
    stamp('tube', tx + 8, ty - 6);
  }
}

const scale = { walker: 0.98, runner: 0.96, spitter: 1.08, charger: 1.18, brute: 1.42, boss: 1.72 };
type Visible = { e: Mob; p: Point };
const costumesByRole = { runner: 5, spitter: 6, brute: 7, charger: 8, boss: 9 };
const eliteCostumes = { mortar: 11, guard: 12, caller: 13 };
const byDepth = (a: Visible, b: Visible) => a.p.y - b.p.y;

export function arcadeActors(stains?: ReturnType<typeof splatter>, compact = false) {
  const feet = footwork();
  const bank = sheet(compact ? 14 : 20),
    paint = bank.stamps(amber),
    edge = bank.stamps(Object.fromEntries(Object.keys(amber).map((key) => [key, '#ffe6a0'])));
  const visible: Visible[] = [];

  function drawMob(
    c: Canvas,
    e: Figure,
    p: Point,
    u: number,
    s: SimState,
    still: boolean,
    boss: Boss,
  ) {
    const bearing = Math.round((e.angle * 4) / Math.PI) & 7;
    const turn = bearing <= 2 ? bearing : bearing <= 6 ? 4 - bearing : bearing - 8;
    const flip = bearing > 2 && bearing < 6;
    const skin = e.kind === 'walker' ? e.id % 5 : 1;
    const phase = e.kind === 'boss' && bossPhase(e) === 2;
    const effect = e.hit > 0 && !still ? 'hit' : e.frozen > 0 ? 'ice' : e.burn > 0 ? 'burn' : '';
    const walk = feet.sample(
      e,
      s.time,
      still || e.frozen > 0 || e.hp <= 0 || e.windup > 0 || e.charge > 0,
      gaits[e.kind].stride,
    );
    const gait = Math.sin(walk.phase) * walk.effort;
    // The cached stance supplies the feet. Continuously offset its centre
    // so the head doesn't jump one pixel when a boot touches down.
    const frame = Math.round(gait * 2) / 2;
    const attack = e.windup > 0 ? 1 : e.charge > 0 ? 2 : 0;
    // One sheet per destination. Pack costume, octant, five stride
    // positions, three attack states and four washes without per-mob strings.
    const outfit = e.elite
      ? eliteCostumes[e.elite]
      : e.kind === 'walker'
        ? skin
        : costumesByRole[e.kind] + Number(phase);
    const wash = effect === 'hit' ? 1 : effect === 'ice' ? 2 : effect === 'burn' ? 3 : 0;
    const key = (((outfit * 8 + bearing) * 5 + 2 + frame * 2) * 3 + attack) * 4 + wash;
    const idx =
      bank.peek(key) ??
      bank.get(
        key,
        () => {
          const [shirt, trim, hat] = wardrobe[s.map.id] ?? wardrobe.wedding;
          const palette = { ...sick, ...costumes[e.kind] };
          let accessory: Piece | undefined;
          if (e.kind === 'walker' && !e.elite) {
            if (skin === 0) accessory = hat;
            palette.a = skin === 1 ? '#545577' : shirt;
            palette.b = skin === 1 ? '#8e9ca9' : trim;
            if (skin === 2) {
              palette.s = '#9cada4';
              palette.p = '#d4d6bc';
            } else if (skin === 3) {
              accessory = 'shag';
              palette.a = '#307574';
              palette.m = '#526773';
              palette.s = '#9bbabb';
              palette.p = '#d2dcdc';
            } else if (skin === 4) {
              accessory = 'wraps';
              palette.a = '#774756';
              palette.m = '#746558';
              palette.s = '#a9977c';
              palette.p = '#cbb896';
              palette.W = '#ebd6aa';
            }
          }
          if (e.elite) {
            const [cloth, trim] =
              e.elite === 'guard'
                ? ['#416c9d', '#88cbea']
                : e.elite === 'caller'
                  ? ['#cc7b29', '#ffe09b']
                  : ['#b64334', '#ff9973'];
            palette.a = cloth;
            palette.b = trim;
            accessory = 'helmet';
          }
          if (e.kind === 'boss') {
            palette.a = phase ? '#df3749' : boss.color;
            palette.b = phase ? '#ffbe69' : '#faedc7';
            palette.i = phase ? '#fff3a4' : boss.color;
          }
          if (flip) bank.c.scale(-1, 1);
          infected(bank.stamps(palette), e, boss, accessory, turn, frame);
          if (effect)
            bank.wash(
              effect === 'hit' ? '#ffe6d6a8' : effect === 'ice' ? '#6feaff99' : '#fa69275e',
            );
        },
        e.kind,
      );
    const unit = u * scale[e.kind];
    const stagger = e.hp > 0 && e.hp < e.maxHp * 0.4 ? Math.max(0, gait) : 0;
    const shift = Math.cos(walk.phase) * walk.effort * gaits[e.kind].roll * 6;
    const sway = (flip ? -1 : 1) * (gait - frame + stagger + shift) * unit;
    const bob = (Math.abs(gait) - Math.abs(frame) + 1.6 * stagger) * unit;
    if (effect !== 'hit') {
      bank.draw(c, idx, p.x + sway, p.y + bob, unit);
      return;
    }
    // Keep the front of an active shield and the bearing of a locked
    // attack fixed. The torso rolls over a planted foot on a side hit.
    const locked = attack !== 0 || e.elite === 'guard' || e.frozen > 0;
    const heavy = e.kind === 'boss' || e.kind === 'brute';
    const force = Math.min(1, e.hit / 0.11) ** 2 * (locked ? 0.2 : heavy ? 0.4 : 1);
    const angle = e.impactAngle ?? e.angle + Math.PI;
    const across = Math.cos(angle) * force;
    const depth = Math.sin(angle) * force;
    c.save();
    c.translate(p.x + sway + unit * across, p.y + bob + 2.8 * unit * depth * tilt);
    if (!locked) {
      c.rotate(across * 0.15);
      c.scale(1, 1 - depth * 0.096);
    }
    bank.draw(c, idx, 0, 0, unit);
    c.restore();
  }

  function operator(c: Canvas, v: View, s: SimState, still: boolean, crowded: boolean) {
    const p = s.player;
    const { gun, upgraded } = held(s);
    const kick = recoil(
      gun,
      s.time - (p.lastShotAt ?? -Infinity),
      still || gun.id !== p.lastShotGun,
    );
    const reload = still
      ? 0
      : Math.sin(Math.PI * Math.min(1, p.reload / (p.reloadTotal || gun.reload)));
    const angle = p.angle + 0.53 * reload;
    const up = Math.sin(angle) < -0.32,
      sign = Math.cos(angle) < 0 ? -1 : 1;
    const turn = up ? 'rear' : Math.abs(Math.sin(angle)) < 0.55 ? 'profile' : 'pilot';
    const walk = (Math.round((Math.atan2(p.vy, p.vx) * 4) / Math.PI) * Math.PI) / 4;
    const step = feet.sample(p, s.time, still, 2.13);
    const gait = Math.sin(step.phase) * step.effort;
    const stride = Math.round(gait * 4) / 4;
    // Enlarge the operator from the feet. Keep the barrel in projectile coordinates.
    const u = v.scale / 22;
    const gunUnit = v.scale / 25;
    const foot = v.project(p);
    const center = v.project(p, 1.04);
    // Match the overhead receiver and place the front sight on the aim
    // axis. The shared weapon brush starts eleven units behind its origin.
    const { length, pistol, arc } = fittings(gun);
    const gunIndex = bank.get('weapon:' + gun.id + upgraded, () => {
      if (!pistol) {
        bank.pen.shape('M-8 1L-4 1L-3 6L-7 6Z', '#344456');
        bank.pen.line(-6.5, 4.5, -4.5, 4.5, gun.color, 0.82);
      }
      carried(bank.pen, gun, upgraded);
    });
    const fire = () => {
      c.save();
      c.translate(center.x, center.y);
      c.scale(sign, 1);
      c.rotate(Math.atan2(Math.sin(angle) * tilt, Math.abs(Math.cos(angle))));
      const anchor = (4.5 - kick * 2.4) * gunUnit;
      const arm = bank.get('arm', () => paint('arm', 0, -3));
      const glove = bank.get('glove', () => paint('glove', 0, -2));
      bank.draw(c, arm, (3 - kick) * u, 3 * u, u);
      bank.draw(c, gunIndex, anchor + 11 * gunUnit, 0, gunUnit);
      bank.draw(c, glove, (7 - kick * 2) * u, 2.5 * u, u);
      if (reload > 0.15) {
        const clip = bank.get('mag:' + gun.id, () => {
          const pen = bank.stamps({ ...steel, a: gun.color, b: steel.G });
          pen('mag', 0, -3);
        });
        bank.draw(c, clip, anchor + 4 * u, (5 + reload * 4) * u, gunUnit);
        bank.draw(c, glove, anchor + 2 * u, (4 + reload * 5) * u, gunUnit);
      }
      if (kick > 0.2) {
        const flash = bank.get('spark:' + gun.id, () => {
          bank.c.save();
          bank.c.translate(0, -1);
          bank.c.scale(0.87, 0.87);
          flare(bank.pen, gun);
          bank.c.restore();
        });
        bank.draw(
          c,
          flash,
          anchor + (length - (arc ? 6 : 1)) * gunUnit,
          0,
          gunUnit * (kick + 0.36),
        );
      }
      c.restore();
    };
    // Keep the player's silhouette legible when surrounded. Cache each rim like
    // the underlying pose so even a full horde needs only two extra blits.
    const torso = (stamp: Stamp, x: number, y: number) => {
      stamp('sleeve', x + 7, y - 18);
      stamp(up ? 'pack' : 'jacket', x, y - 19);
      stamp('sleeve', x - 7, y - 18);
      if (turn === 'profile') stamp('arm', x - 2, y - 14);
      stamp(turn, x + (turn === 'profile' ? 2 : 0), y - 30);
    };
    const hit = still ? 0 : Math.min(1, p.hit / 0.21) ** 2;
    const bearing = p.impactAngle ?? p.angle + Math.PI;
    const bodyX = foot.x + u * (2.5 * hit * Math.cos(bearing) - 1.2 * kick * Math.cos(p.angle));
    const bodyY =
      foot.y + u * (Math.abs(gait) - 0.82 * kick + 2.5 * hit * Math.sin(bearing) * tilt);
    if (crowded) {
      const rim = bank.get('rim' + turn + sign, () => {
        bank.c.scale(sign, 1);
        for (const [x, y] of [
          [-2, 0],
          [2, 0],
          [0, -2],
          [0, 2],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          torso(edge, x, y);
      });
      const bootsRim = bank.get('rimLegs' + walk + ':' + stride, () => {
        const border: Stamp = (part, x, y) => {
          edge(part, x - 1, y);
          edge(part, x + 1, y);
          edge(part, x, y + 1);
        };
        boots(border, Math.cos(walk), Math.sin(walk), stride);
      });
      bank.draw(c, bootsRim, foot.x, foot.y, u);
      bank.draw(c, rim, bodyX, bodyY, u);
    } else {
      const light = bank.get('light' + turn + sign, () => {
        bank.c.scale(sign, 1);
        torso(edge, -1, 0);
        torso(edge, 1, 0);
        torso(edge, 0, -1);
      });
      bank.draw(c, light, bodyX, bodyY, u);
    }
    if (up) fire();
    const legs = bank.get('legs' + walk + ':' + stride, () =>
      boots(paint, Math.cos(walk), Math.sin(walk), stride),
    );
    bank.draw(c, legs, foot.x, foot.y, u);
    const hurt = p.hit > 0 && !still;
    const body = bank.get(turn + sign + hurt, () => {
      bank.c.scale(sign, 1);
      torso(paint, 0, 0);
      if (hurt) bank.wash('#ff795b7c');
    });
    bank.draw(c, body, bodyX, bodyY, u);
    if (!up) fire();
  }
  return {
    draw(c: Canvas, v: View, s: SimState, still: boolean) {
      c.imageSmoothingEnabled = true;
      const u = v.scale / 25;
      const boss = bossFor(s.map);
      const shadow = bank.get('shadow', () => paint('shadow', 0, -4));
      if (!still)
        falls(stains, s.time, 16, (a, x, y, turn, drop, t) => {
          const at = v.project({ x, y });
          if (
            at.x < -2 * v.scale ||
            at.y < -v.scale ||
            at.x > v.width + 2 * v.scale ||
            at.y > v.height + 3 * v.scale
          )
            return;
          c.save();
          c.translate(at.x, at.y);
          const angle = a.impactAngle ?? a.angle + Math.PI;
          c.rotate(Math.cos(angle) * drop * 1.4 + turn * 0.16);
          c.scale(1 - 0.23 * drop, 1 - 0.68 * drop);
          c.globalAlpha = 1 - t * t;
          drawMob(
            c,
            {
              ...a,
              hp: 0,
              maxHp: 1,
              x,
              y,
              vx: 0,
              vy: 0,
              frozen: 0,
              burn: 0,
              windup: 0,
              hit: 0,
              charge: 0,
            },
            { x: 0, y: 0 },
            u,
            s,
            true,
            boss,
          );
          c.restore();
        });
      let n = 0,
        close = 0;
      for (const e of s.enemies) {
        const p = v.project(e);
        if (
          p.x < -2 * v.scale ||
          p.x > v.width + 2 * v.scale ||
          p.y < -v.scale ||
          p.y > v.height + 3 * v.scale
        )
          continue;
        if (close < 2 && (e.x - s.player.x) ** 2 + (e.y - s.player.y) ** 2 < 2.4 ** 2) close++;
        const item = visible[n] ?? (visible[n] = { e, p });
        item.e = e;
        item.p = p;
        n++;
        bank.draw(c, shadow, p.x, p.y, u * scale[e.kind]);
      }
      visible.length = n;
      const hero = v.project(s.player);
      bank.draw(c, shadow, hero.x, hero.y, u * 1.37);
      visible.sort(byDepth);
      for (const { e, p } of visible) drawMob(c, e, p, u, s, still, boss);
      const ring = bank.get('ring', () => paint('operatorRing', 0, -6));
      bank.draw(c, ring, hero.x, hero.y, u);
      operator(c, v, s, still, close >= 2);
      feet.finish(s.time);
    },
    dispose() {
      visible.length = 0;
      bank.dispose();
    },
  };
}
