import { angledPart } from './angled-art';
import { flare } from './carried-art';
import { brushes } from './actor-paint';
import { falls, type splatter } from './splatter';
import { recoil, footwork } from './combat-motion';
import { parts, weapons } from './arcade-sprites';
import { bossFor, bossPhase } from './bosses';
import { held, type SimState, type Mob } from './sim-model';
import type { Point, Enemy } from './types';
import { tilt, type View } from './world';

type Canvas = CanvasRenderingContext2D;
type Palette = Record<string, string>;
type Piece = keyof typeof parts;
type Stamp = (piece: Piece | string[], x: number, y: number) => void;
type Boss = ReturnType<typeof bossFor>;

// Rags, trim and a local accessory. Mix exposed heads with costumed walkers.
const wardrobe: Record<string, [string, string, Piece | string[]]> = {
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
  bangkok: [
    '#28766c',
    '#ffbf69',
    [
      '.......###.......',
      '.....##YbY##.....',
      '...##YbbbYbY##...',
      '.##YbYbYbYbYbY##.',
      '#YYYYYYYYYYYYYYY#',
      '.##aaaaaaaaaaa##.',
      '...###########...',
    ],
  ],
  vegas: [
    '#b83262',
    '#efbd62',
    [
      '....#########....',
      '...#Gggggggkk#...',
      '...#Ggggkkkkk#...',
      '...#Ggggkkkkk#...',
      '...#baaaaaaaa#...',
      '.###bYbbbbbba###.',
      '#ggggkkkkkkkkkkk#',
      '.###############.',
    ],
  ],
  antarctica: [
    '#d35a3a',
    '#aadae2',
    [
      '....#######....',
      '..##WWWbbba##..',
      '.#bbbaaaaaaaW#.',
      '#baaaaaaaaaaab#',
      '#aWWWWbbbbbbbW#',
      '#W###########b#',
      '#b#.........#b#',
      '#b#.........#b#',
      '.#...........#.',
    ],
  ],
  filmcity: ['#683652', '#ff914b', 'cap'],
  singapore: ['#287463', '#d38fe8', 'fins'],
  berlin: ['#544568', '#f04b65', 'headphones'],
  kyoto: [
    '#9e423f',
    '#ffb397',
    [
      '.##......#..##.',
      '#Wb#....#b##WW#',
      '#ba#....#Ya#ab#',
      '.#ab#####bYaY#.',
      '..#abbbbbba##..',
      '...#aaaaaa#....',
      '....######.....',
    ],
  ],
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
  cell = size * density,
  columns = 20,
  capacity = columns * columns;

// Batch each full enemy pose into a single blit. The same bounded sheet also
// keeps the separate operator layers so aim and running never lock together.
function sheet() {
  const page = document.createElement('canvas');
  page.width = page.height = columns * cell;
  const c = page.getContext('2d')!;
  const b = brushes(c);
  c.lineCap = c.lineJoin = 'round';
  const slots = new Map<string, number>();
  const owners: string[] = [];
  let next = 0;
  function get(key: string, paint: () => void) {
    const found = slots.get(key);
    if (found !== undefined) return found;
    const slot = next;
    next = (next + 1) % capacity;
    if (owners[slot]) slots.delete(owners[slot]);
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
    return slot;
  }
  function stamps(palette: Palette): Stamp {
    return (piece, x, y) => {
      if (typeof piece === 'string' && angledPart(b, palette, piece, x, y)) return;
      const rows = typeof piece === 'string' ? parts[piece] : piece;
      const left = Math.round(x) - Math.floor(rows[0].length / 2);
      for (let j = 0; j < rows.length; j++) {
        const line = rows[j];
        for (let i = 0; i < line.length;) {
          const code = line[i],
            start = i++;
          while (line[i] === code) i++;
          if (code === '.') continue;
          c.fillStyle = palette[code];
          c.fillRect(left + start, Math.round(y) + j, i - start, 1);
        }
      }
    };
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
    get,
    stamps,
    wash,
    draw,
    dispose() {
      page.width = page.height = 0;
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
  hat: Piece | string[] | undefined,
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
    const swing = sign * gait * 2;
    const x = tx + sign * (e.kind === 'boss' ? 9 : big ? 7 : 6);
    const ax = Math.min(20, x + dx * (3 + reach + swing));
    const ay = ty + 4 + (dy || 0.5) * (reach + swing) - (rusher ? 1 : 0);
    stamp('sleeve', x, ty + 1);
    if (dx) stamp('claw', x + dx * (2 + reach * 0.5), ay + 1);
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
  if (e.elite === 'caller') {
    stamp(
      ['.......##', '....###b#', '####Wbaa#', '#baaaagd#', '####dddg#', '....###d#', '.......##'],
      tx + 8,
      ty - 2,
    );
  } else if (e.elite === 'guard') {
    stamp(
      [
        '.#########.',
        '#WWbbbbbbg#',
        '#Gaaaaaaag#',
        '#gaaakkiag#',
        '#gagkiWiag#',
        '#gagaakiag#',
        '#gagaaaaag#',
        '#gaggaaagg#',
        '.#gaggaag#.',
        '..#gaagg#..',
        '...#ggg#...',
        '....###....',
      ],
      tx + 6,
      ty + 3,
    );
  } else if (e.elite === 'mortar') {
    for (const side of [-1, 1])
      stamp(
        ['.#####.', '#bbbbb#', '#gkaaag', '#gaaiag', '#gaaaag', '#ggggg#', '.#####.'],
        tx + side * 8,
        ty - 6,
      );
  }
}

const scale = { walker: 1, runner: 0.94, spitter: 1.04, charger: 1.13, brute: 1.36, boss: 1.67 };
type Visible = { e: Mob; p: Point };
const byDepth = (a: Visible, b: Visible) => a.p.y - b.p.y;

export function arcadeActors(stains?: ReturnType<typeof splatter>) {
  const feet = footwork();
  const bank = sheet(),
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
    const vx = Math.cos(e.angle),
      vy = Math.sin(e.angle);
    const turn = Math.round((Math.atan2(vy, Math.abs(vx)) * 4) / Math.PI);
    const flip = vx < 0;
    const skin = e.kind === 'walker' ? e.id % 5 : 1;
    const phase = e.kind === 'boss' && bossPhase(e) === 2;
    const effect = e.hit > 0 && !still ? 'hit' : e.frozen > 0 ? 'ice' : e.burn > 0 ? 'burn' : '';
    const walk = feet.sample(
      e,
      s.time,
      still || e.frozen > 0 || e.hp <= 0,
      e.kind === 'runner' ? 1.3 : 1.08,
    );
    const gait = Math.sin(walk.phase) * walk.effort;
    // The cached stance supplies the feet. Continuously offset its centre
    // so the head doesn't jump one pixel when a boot touches down.
    const frame = Math.round(gait * 2) / 2;
    const attack = e.windup > 0 ? 1 : e.charge > 0 ? 2 : 0;
    const key = [s.map.id, e.kind, skin, turn, +flip, frame, attack, e.elite, +phase, effect].join(
      ':',
    );
    const idx = bank.get(key, () => {
      const [shirt, trim, hat] = wardrobe[s.map.id] ?? wardrobe.wedding;
      const palette = { ...sick, ...costumes[e.kind] };
      let accessory: Piece | string[] | undefined;
      if (e.kind === 'walker') {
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
        bank.wash(effect === 'hit' ? '#ffe6d6a8' : effect === 'ice' ? '#6feaff99' : '#fa69275e');
    });
    const unit = u * scale[e.kind];
    const stagger = e.hp > 0 && e.hp < e.maxHp * 0.4 ? Math.max(0, gait) : 0;
    const sway = (flip ? -1 : 1) * (gait - frame + stagger) * unit;
    const bob = (Math.abs(gait) - Math.abs(frame) + 1.6 * stagger) * unit;
    const impulse = effect === 'hit' ? unit * 3.8 * Math.min(1, e.hit / 0.11) ** 2 : 0;
    const angle = e.impactAngle ?? e.angle + Math.PI;
    bank.draw(
      c,
      idx,
      p.x + sway + impulse * Math.cos(angle),
      p.y + bob + impulse * Math.sin(angle) * tilt,
      unit,
    );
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
    const weapon = weapons[gun.family] ?? weapons.Rifle;
    const gunIndex = bank.get(gun.id + upgraded, () => {
      const pen = bank.stamps({
        ...steel,
        a: gun.color,
        b: upgraded ? '#66fff6' : '#f0e8bc',
        d: '#96523b',
        i: upgraded ? '#e0fffc' : gun.color,
      });
      pen(weapon, 0, -Math.floor(weapon.length / 2));
      if (upgraded) pen(['#Y#Y#', '#i#i#'], 4, -4);
    });
    const fire = () => {
      c.save();
      c.translate(center.x, center.y);
      c.scale(sign, 1);
      c.rotate(Math.atan2(Math.sin(angle) * tilt, Math.abs(Math.cos(angle))));
      const end = Math.floor(weapon[0].length / 2);
      const anchor = (end + 3 - kick * 3) * gunUnit;
      const arm = bank.get('arm', () => paint('arm', 0, -3));
      const glove = bank.get('glove', () => paint('glove', 0, -2));
      bank.draw(c, arm, (3 - kick) * u, 3 * u, u);
      bank.draw(c, gunIndex, anchor, 0, gunUnit);
      bank.draw(c, glove, (7 - kick * 2) * u, 2.5 * u, u);
      if (reload > 0.15) {
        const clip = bank.get('mag:' + gun.id, () => {
          const pen = bank.stamps({ ...steel, a: gun.color });
          pen(['.###.', '#Gaa#', '#aaa#', '#gkg#', '#gkg#', '#kkk#', '.###.'], 0, -3);
        });
        bank.draw(c, clip, anchor - 2 * u, (5 + reload * 4) * u, gunUnit);
        bank.draw(c, glove, anchor - 4 * u, (4 + reload * 5) * u, gunUnit);
      }
      if (kick > 0.2) {
        const flash = bank.get('spark:' + gun.id, () => {
          bank.c.save();
          bank.c.translate(0, -1);
          bank.c.scale(0.87, 0.87);
          flare(brushes(bank.c), gun);
          bank.c.restore();
        });
        bank.draw(c, flash, anchor + end * gunUnit, 0, gunUnit * (kick + 0.36));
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
    const bodyY = foot.y + u * (Math.abs(gait) - 0.82 * kick);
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
      bank.draw(c, rim, foot.x, bodyY, u);
    } else {
      const light = bank.get('light' + turn + sign, () => {
        bank.c.scale(sign, 1);
        torso(edge, -1, 0);
        torso(edge, 1, 0);
        torso(edge, 0, -1);
      });
      bank.draw(c, light, foot.x, bodyY, u);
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
    bank.draw(c, body, foot.x, bodyY, u);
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
