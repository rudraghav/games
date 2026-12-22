import { armor, athlete, crawler } from './strain-sprites';
import { recoil } from './combat-motion';
import type { splatter } from './splatter';
import type { Cue } from './types';
import { parts, weapons } from './arcade-sprites';
import { bossFor, bossPhase } from './bosses';
import { held, type Mob, type SimState } from './sim-model';
import type { Point } from './types';
import type { View } from './world';

type Canvas = CanvasRenderingContext2D;
type Ink = Record<string, string>;
type Stamp = (rows: string[], left: number, top: number) => void;

// The characters face east in the atlas. Aiming rotates the actual shoulders
// and weapon about the player's centre, independently from the running feet.
const shell = [
  '...YYYYYY......',
  '..Y#kkkkgY.....',
  '.Y#daaaaakY....',
  'Y#dabbbbaa#Y...',
  'Y#abbWWbbad#g#.',
  'Y#abbbaaaad#tk#',
  'Y#gkkaaaaaa#Tk#',
  'Y#gkkaaaaaa#Tk#',
  'Y#daaaaaaad#tk#',
  '.Y#ddaddddk#g#.',
  '..Y#kkkkkk#Y...',
  '...YYYYYYY.....',
];
const plate = [
  '..YYYYYYY...',
  '.YggGGGGgY..',
  'YgkkkdddagY.',
  'YkGG#abbaak#',
  'Ygkk#aaaak#.',
  '.Yggkdddkk#.',
  '..Ykkkkk#...',
];
const webbing = [
  '..YYYYYYYYY..',
  '.YgkkgGGgkk#.',
  'YgGg#kgkkggk#',
  'Yggk#kbakkgk#',
  'Ykdd#kaakkgk#',
  'YgGG#kddkkkk#',
  'Ygkk#kggkkgg#',
  'Yktt#kggkkgg#',
  'Yggk#kddkkkk#',
  'YgGG#kaakkgk#',
  'Ykdd#kbakkgk#',
  'Yggk#kgkkggk#',
  '.YgkkgGGgkk#.',
  '..YYYYYYYYY..',
];
const sleeve = [
  '.######....',
  '#Gggkgk##..',
  '#ggkgGggg##',
  '.#kkkgkgGg#',
  '..###kkkgk#',
  '.....#####.',
];
const glove = ['.####.', '#Gbbg#', '#kGGg#', '#kGgg#', '.#kk#.'];
const boot = ['..#######.', '.#ggggkgG#', '#kkkkgkgk#', '#kgkkgkkk#', '.########.'];
const helmet = {
  '#': '#0b1019',
  k: '#212833',
  g: '#494f51',
  G: '#9ba59f',
  b: '#ffd672',
  a: '#f5a020',
  d: '#9b501c',
  Y: '#ffd456',
  W: '#fffaec',
  t: '#35b7da',
  T: '#baffff',
};
const skull = [
  '...#####....',
  '.##spPps##..',
  '#mspPpsssm#.',
  '#sppsssg#iE#',
  '#psssmssm##m',
  '#ssmrmsmk#W#',
  '#msrrmsmk#W#',
  '#msmmsgsm##m',
  '.#mssssg#iE#',
  '..#mssmmm#..',
  '...######...',
];
const rags = [
  '..####..##..',
  '##bbba##aa#.',
  '#baagaaaadk#',
  '#aaakbdakkk#',
  '.#adkaaaam#.',
  '#ba#daadir#.',
  '#aakaaaakm#.',
  '.##daakdam#.',
  '#bakaaaakm#.',
  '#aadgdaaam#.',
  '.#dakbaakmk#',
  '#aadkgbaadk#',
  '#daaaaaddk#.',
  '.##dd##kd#..',
  '...##..##...',
];
const torn = ['...######.', '.##bbaaad#', '#baaaaask#', '#aaadrmk#.', '.#dadkk#..', '..###.....'];
const hand = ['.####..', '#pPsPp#', '#ssm##.', '#smspP#', '#mmk##.', '.#ssm#.', '..###..'];
const fist = [
  '..####...',
  '.#pPsps#.',
  '#pmsmsps#',
  '#sssrmmk#',
  '#rmsmspm#',
  '.#mmmms#.',
  '..#####..',
];
const pad = [
  '..##..##..',
  '.#p###p##.',
  '#ppabbbag#',
  '#bbaaakkg#',
  '#aadkgddg#',
  '.#ddkkgg#.',
  '..######..',
];
const crown = [
  '.##..##...#.',
  '#pb##ba###b#',
  '.#bbaaabbak#',
  '.#baa##akk#.',
  '..#ak##kd#..',
  '..#biEEib#..',
  '..#ak##kd#..',
  '.#baa##akk#.',
  '.#bbaaabbak#',
  '#pb##ba###b#',
  '.##..##...#.',
];
const sacs = ['..###..##.', '.#pEi##ip#', '#iiigpiig#', '#igmiigm#.', '.#miigmk#.', '..#####...'];
const hair = [
  '...#..##.',
  '.##g##gk#',
  '#gGgggk#.',
  '#Gggkkgk#',
  '#ggkkk#..',
  '#kgkgk#..',
  '.#kgkk#..',
  '#kkk#k#..',
  '.#k#.#...',
  '..#......',
];
const hood = [
  '..#####...',
  '.#bbbba##.',
  '#baaaaadd#',
  '#baad####.',
  '#aadk#....',
  '#aad#.....',
  '#aadk#....',
  '#ddad####.',
  '.#dddaaad#',
  '..##dddd#.',
  '....####..',
];
const infectedInk = {
  '#': '#100e17',
  k: '#272732',
  g: '#4b4b57',
  G: '#959498',
  W: '#fcf3c5',
  i: '#f64226',
  E: '#ffdb84',
  r: '#8f323d',
  m: '#516361',
  s: '#8ca686',
  p: '#bbcc9f',
  P: '#dfdfad',
  a: '#5a4d60',
  b: '#938099',
  d: '#382e40',
};

// Substitute local workwear only for common walkers. Specialist colours
// stay constant from the first wave in the grass to the final tour stop.
function skins(color: string, map: string) {
  const palette = [
    infectedInk,
    { ...infectedInk, a: '#376477', b: '#72a2aa', s: '#85acaa', p: '#b8d4ca' },
    { ...infectedInk, a: '#87424a', b: '#c36b5b', m: '#735b51', s: '#bb9c7a' },
    { ...infectedInk, a: '#87704e', b: '#b49c6c', s: '#96978a', p: '#c7cbbe' },
    { ...infectedInk, a: '#bc4037', b: '#ff7950', m: '#8a4241', s: '#cc7466', p: '#edb483' },
    { ...infectedInk, a: '#177864', b: '#4cbd8b', i: '#b8fa32', E: '#f2ff91', s: '#94be65' },
    { ...infectedInk, a: '#813c51', b: '#cc745a', m: '#69435a', s: '#ad7582', p: '#ebac97' },
    { ...infectedInk, a: '#de6c2a', b: '#ffc458', s: '#a87774', p: '#d4b39d' },
    { ...infectedInk, a: color, b: '#ffdfaf', m: '#7e3c58', s: '#d07c74', p: '#ffd4bd', i: color },
    {
      ...infectedInk,
      a: '#f12b36',
      b: '#ffbb3c',
      m: '#8c2641',
      s: '#d64e4e',
      p: '#ffb198',
      i: '#ffed62',
    },
    {
      ...infectedInk,
      m: '#286960',
      s: '#56b294',
      p: '#91e289',
      i: '#c2ff20',
      E: '#f4ff96',
      r: '#94453e',
    },
    {
      ...infectedInk,
      a: '#ec4025',
      b: '#ffb35e',
      d: '#842344',
      i: '#ff4623',
      s: '#e49665',
      p: '#ffcd92',
    },
    {
      ...infectedInk,
      a: '#486694',
      b: '#7394bc',
      g: '#324663',
      G: '#91bed6',
      W: '#b4eeff',
      E: '#ed6049',
    },
    {
      ...infectedInk,
      a: '#425b80',
      b: '#6c87ac',
      g: '#253856',
      G: '#72a0af',
      s: '#b09189',
      i: '#ed6049',
    },
  ];
  const uniform =
    map === 'ward'
      ? ['#449094', '#a1c9c4', '#286062']
      : map === 'base'
        ? ['#7d8259', '#c6bb85', '#464638']
        : map === 'farm'
          ? ['#a94332', '#e28a4d', '#603035']
          : map === 'hollow'
            ? ['#403b46', '#978c90', '#201f2b']
            : undefined;
  if (uniform)
    for (const i of [0, 2])
      palette[i] = { ...palette[i], a: uniform[0], b: uniform[1], d: uniform[2] };
  return palette;
}

const variants = { walker: 0, runner: 4, spitter: 5, brute: 6, charger: 7, boss: 8 };

function infected(stamp: Stamp, skin: number, pose: number, map: string) {
  const swing = [0, 1, 0, -1, 0, 0][pose];
  if (skin === 10) {
    crawler(stamp, swing);
    stamp(skull, 0, -5 + swing);
    return;
  }
  const heavy = skin >= 6 && skin !== 11;
  const reach = pose === 5 ? 4 : pose === 4 ? -3 : 0;
  for (const side of [-1, 1]) {
    const step = side * swing;
    stamp(boot, -6 - step * 5, side * 4 - 2);
    const elbow = 3 + step * 2 + reach;
    const spread = side * ((heavy ? 8 : 7) + (pose === 4 ? 3 : 0));
    stamp(torn, -4, side * 7 - 3);
    stamp(torn, elbow - 4, spread - 3);
    stamp(['#pppsm#', '#ssmrr#', '#mmmss#', '.#####.'], elbow + 2, spread - 2);
    stamp(heavy ? fist : hand, elbow + 6, spread - 3 - side);
    if (heavy) stamp(pad, -6, side * 8 - 3);
    if (skin === 5) stamp(sacs, -6, side * 7 - 3);
  }
  stamp(rags, -8, -7);
  if (skin === 11) athlete(stamp, swing, pose);
  const x = -3 + (reach ? Math.sign(reach) : 0) + (pose === 2 ? 1 : 0);
  const y = -5 + swing;
  stamp(skull, x, y);
  if (skin === 0) {
    if (map === 'ward')
      stamp(
        ['..######.', '.#bbWWbb#', '#bWWrrWW#', '#bWrrrrW#', '#bWWrrWW#', '.#bbbbbb#', '..######.'],
        x - 2,
        y + 2,
      );
    if (map === 'base')
      stamp(
        [
          '..######...',
          '.#bbbbba##.',
          '#babdaaaad#',
          '#aaabddadg#',
          '#daaaaabdg#',
          '#aaddaaadg#',
          '#aaaabdadg#',
          '#dadaaaadg#',
          '.##ddadd##.',
          '...#####...',
        ],
        x - 2,
        y,
      );
    if (map === 'farm')
      stamp(
        [
          '...####....',
          '..#WWbb##..',
          '.#bbaaaab#.',
          '#ba#ddddab#',
          '#ba#bbbadb#',
          '#ba#babadd#',
          '#ba#aaaddd#',
          '#da#ddddad#',
          '.#daaaaad#.',
          '..#dddd##..',
          '...####....',
        ],
        x - 3,
        y,
      );
    if (map === 'hollow')
      stamp(
        [
          '...######...',
          '..#WWWaag##.',
          '.#PppaWggga#',
          '#Waagaaaaaa#',
          '#aagaaakggk#',
          '#aagagkkgkk#',
          '#agkakkkggk#',
          '#kkgakkggak#',
          '.#kkgkkkka#.',
          '..#kkkkkk#..',
          '...######...',
        ],
        x - 3,
        y,
      );
  }
  if (skin === 1) stamp(hair, x - 1, y);
  if (skin === 2) stamp(hood, x - 1, y);
  if (skin === 3) stamp(['.smmm#..', 'sspPppss', 'pppssmmm', 'mmm#....'], x, y + 2);
  if (skin === 4) stamp(['.#r#..##.', 'ribrr#br#', '#bbbbbi#.', '.#arra#..'], x - 2, y + 3);
  if (skin === 5) stamp(sacs, x - 2, y + 2);
  if (skin === 7) stamp(hood, x, y);
  if (skin === 8 || skin === 9) stamp(crown, x - 4, y);
  if (skin === 11)
    stamp(['..#WWaaai#.', '#baaiiWWa#.', '.#aaaiiib#.', '..##ddd##..'], x - 2, y + 3);
  if (skin >= 12) armor(stamp, skin === 13, swing);
}

// Each enemy is one rotating blit, regardless of how many limbs are visible.
// The first six slots hold persistent operator layers. The rest cover all
// 336 enemy poses and two versions of each weapon, independent of mob IDs.
const cell = 48,
  cols = 24;
function atlas() {
  const page = document.createElement('canvas');
  page.width = page.height = cell * cols;
  const c = page.getContext('2d')!;
  const cached = new Map<string | number, number>();
  let next = 0;
  function get(id: string | number, colors: Ink, paint: (stamp: Stamp) => void, tint?: string) {
    const saved = cached.get(id);
    if (saved !== undefined) return saved;
    if (next === cols * cols) {
      // The operator draws by slot index even when the weapon list grows.
      for (const [key, slot] of cached) if (slot >= 6) cached.delete(key);
      next = 6;
    }
    const n = next++;
    cached.set(id, n);
    c.save();
    c.translate((n % cols) * cell + 24, Math.floor(n / cols) * cell + 24);
    c.clearRect(-24, -24, cell, cell);
    paint((rows, x, y) => {
      for (let j = 0; j < rows.length; j++) {
        const line = rows[j];
        for (let i = 0; i < line.length;) {
          const start = i,
            code = line[i++];
          while (line[i] === code) i++;
          if (code === '.') continue;
          c.fillStyle = colors[code];
          c.fillRect(x + start, y + j, i - start, 1);
        }
      }
    });
    if (tint) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = tint;
      c.fillRect(-24, -24, cell, cell);
    }
    c.restore();
    return n;
  }
  return {
    get,
    draw(dest: Canvas, n: number, x: number, y: number, u: number) {
      dest.drawImage(
        page,
        (n % cols) * cell,
        Math.floor(n / cols) * cell,
        cell,
        cell,
        x - 24 * u,
        y - 24 * u,
        cell * u,
        cell * u,
      );
    },
    dispose() {
      cached.clear();
      page.width = page.height = 0;
    },
  };
}

type Visible = { mob: Mob; at: Point; unit: number };
const depth = (a: Visible, b: Visible) => a.at.y - b.at.y;
const tints = ['', '#fff5d4b5', '#60dbffe0', '#f9762e82'];

function skinIndex(m: NonNullable<Cue['fallen']>, phase: number) {
  if (m.strain === 'crawler') return 10;
  if (m.strain === 'sprinter') return 11;
  if (m.strain === 'armored') return m.plate ? 12 : 13;
  return m.kind === 'walker' ? m.id % 4 : m.kind === 'boss' ? 7 + phase : variants[m.kind];
}

export function overheadActors(stains?: ReturnType<typeof splatter>) {
  const bank = atlas();
  const visible: Visible[] = [];
  let colors: ReturnType<typeof skins> | undefined;

  const shadow = bank.get('shadow', { '#': '#050609ca', h: '#07060c73' }, (stamp) => {
    stamp(parts.shadow, -10, -7);
    stamp(parts.shadow, -10, -1);
  });
  const flash = bank.get('flash', helmet, (stamp) => stamp(parts.spark, 0, -5));
  const boots = bank.get('boot', helmet, (stamp) => stamp(boot, -5, -2));
  const gloveSlot = bank.get('glove', helmet, (stamp) => stamp(glove, -3, -2));
  const body = (stamp: Stamp) => {
    stamp(webbing, -11, -7);
    stamp(sleeve, 2, -10);
    stamp(sleeve, 4, -8);
    stamp(sleeve, 0, 5);
    stamp(plate, -6, -12);
    stamp(plate, -6, 5);
    stamp(shell, -6, -6);
  };
  const normal = bank.get('operator', helmet, body);
  const hurt = bank.get('wounded', { ...helmet, Y: '#ff6042' }, body, '#ff502b66');

  function operator(c: Canvas, s: SimState, at: Point, u: number, still: boolean) {
    const p = s.player;
    const { gun, upgraded } = held(s);
    const age = gun.id === p.lastShotGun ? s.time - (p.lastShotAt ?? -Infinity) : Infinity;
    const kick = recoil(gun, age, still);
    const reload = still
      ? 0
      : Math.sin(Math.PI * Math.min(1, p.reload / (p.reloadTotal || gun.reload)));
    const running = Math.abs(p.vx) + Math.abs(p.vy) > 0.1;
    const dash = still ? 0 : Math.sin(Math.PI * Math.min(1, p.dashTime / 0.18));
    const gait = still || !running ? 0 : Math.sin(s.time * 17) * (1 - dash);
    const tuck = 4 * dash;
    const rows = weapons[gun.family] ?? weapons.Rifle;
    const weapon = bank.get(
      gun.id + upgraded,
      {
        ...helmet,
        a: gun.color,
        b: upgraded ? '#69fff2' : '#ccc4a5',
        i: upgraded ? '#ebfffa' : gun.color,
      },
      (stamp) => stamp(rows, -12, -Math.floor(rows.length / 2)),
    );
    c.save();
    c.translate(at.x, at.y);
    c.scale(u, u);
    c.save();
    c.rotate(dash ? p.dashAngle : running ? Math.atan2(p.vy, p.vx) : p.angle);
    bank.draw(c, boots, -4 + 8 * gait - tuck, -4 - dash * 2, 1);
    bank.draw(c, boots, -4 - 8 * gait + tuck, 4 + dash * 2, 1);
    c.restore();
    c.rotate(p.angle + reload * 0.68);
    const x = 5 - 2.5 * kick - 3 * reload;
    c.save();
    c.rotate(gait * 0.085 - 0.08 * kick - dash * 0.26);
    bank.draw(c, p.hit > 0 && !still ? hurt : normal, -1.45 * kick - reload, 0, 1 - dash * 0.09);
    c.restore();
    if (reload > 0.18) {
      const y = -8 * reload;
      c.fillStyle = '#11131a';
      c.fillRect(x + 5, y - 3, 5, 7);
      c.fillStyle = gun.color;
      c.fillRect(x + 6, y - 2, 3, 2);
    }
    // Keep the barrel near the simulation's 0.82 unit muzzle cue even on
    // long rifles, without losing the heavier profile of a launcher.
    const length = rows[0].length;
    const barrel = Math.min(length, 16 + (length - 16) * 0.32);
    c.save();
    c.translate(x, 0);
    c.scale(barrel / length, 1);
    bank.draw(c, weapon, 12, 0, 1);
    c.restore();
    bank.draw(c, gloveSlot, x + 4, 3, 1);
    bank.draw(c, gloveSlot, x + 9 - 2 * reload, -3 - 6 * reload, 1);
    if (kick && age < 0.065) {
      const light = ['Laser', 'Arc', 'Ray', 'Frost', 'Rail', 'Oddity'].includes(gun.family)
        ? bank.get('light:' + gun.family, { ...helmet, Y: gun.color, b: '#c3ffff' }, (stamp) =>
            stamp(parts.spark, 0, -5),
          )
        : flash;
      bank.draw(c, light, x + barrel - 1, 0, 0.43 + kick * 0.74);
    }
    c.restore();
  }

  return {
    draw(c: Canvas, v: View, s: SimState, still: boolean) {
      colors ??= skins(bossFor(s.map).color, s.map.id);
      const u = v.scale / 25;
      const margin = 2 * v.scale;
      // A victim is purely visual from the kill tick on. Draw it behind the
      // live pack, sliding in the actual direction of impact, then leave the
      // existing ground debris. Limit work on a single mass detonation.
      if (stains && !still) {
        const marks = stains.marks();
        let left = 24;
        for (let i = marks.length - 1; i >= 0 && left; i--) {
          const m = marks[i],
            a = m.victim,
            age = s.time - m.born;
          if (age > 0.44) break;
          if (!a) continue;
          const t = age / (a.strain === 'crawler' ? 0.22 : a.radius > 0.53 ? 0.44 : 0.34);
          if (t >= 1) continue;
          const at = v.project(m);
          if (
            at.x < -margin ||
            at.y < -margin ||
            at.x > v.width + margin ||
            at.y > v.height + margin
          )
            continue;
          left--;
          const roll = 1 - (1 - t) ** 3;
          const dir = a.impactAngle ?? m.angle;
          const skin = skinIndex(a, 1);
          const pose = t < 0.35 ? 4 : 5;
          const n = bank.get((skin * 6 + pose) * 4, colors[skin], (stamp) =>
            infected(stamp, skin, pose, s.map.id),
          );
          const push = roll * v.scale * (a.strain === 'armored' ? 0.24 : 0.44);
          c.save();
          c.translate(at.x + push * Math.cos(dir), at.y + push * Math.sin(dir));
          c.rotate(a.angle + roll * (a.id % 2 ? 1 : -1) * (a.strain === 'sprinter' ? 1.78 : 0.95));
          c.globalAlpha = 0.9 * (1 - t * t);
          c.scale(1 - 0.14 * t, 1 - 0.56 * roll);
          bank.draw(c, n, 0, 0, (u * a.radius) / 0.42);
          c.restore();
        }
      }
      let count = 0;
      for (const mob of s.enemies) {
        const at = v.project(mob);
        if (at.x < -margin || at.y < -margin || at.x > v.width + margin || at.y > v.height + margin)
          continue;
        const unit = u * (mob.radius / 0.42);
        const slot = visible[count] ?? (visible[count] = { mob, at, unit });
        slot.mob = mob;
        slot.at = at;
        slot.unit = unit;
        count++;
        bank.draw(c, shadow, at.x + unit, at.y + 2 * unit, 1.2 * unit);
      }
      visible.length = count;
      const at = v.project(s.player);
      bank.draw(c, shadow, at.x + u, at.y + 2 * u, 1.5 * u);
      visible.sort(depth);
      for (const { mob, at, unit } of visible) {
        const skin = skinIndex(mob, mob.kind === 'boss' ? bossPhase(mob) : 1);
        const effect = !still && mob.hit > 0 ? 1 : mob.frozen > 0 ? 2 : mob.burn > 0 ? 3 : 0;
        const resting = still || mob.frozen > 0 || Math.abs(mob.vx) + Math.abs(mob.vy) < 0.05;
        const pose =
          mob.charge > 0
            ? 5
            : mob.windup > 0
              ? 4
              : resting
                ? 0
                : skin === 10
                  ? Math.floor(((7.4 * s.time + mob.id) * 2) / Math.PI) % 4
                  : Math.floor(s.time * (skin === 11 ? 17 : skin === 4 ? 13 : 8) + mob.id * 1.7) %
                    4;
        const key = (skin * 6 + pose) * 4 + effect;
        const n = bank.get(
          key,
          colors[skin],
          (stamp) => infected(stamp, skin, pose, s.map.id),
          tints[effect],
        );
        c.save();
        const flinch = effect === 1 ? Math.min(1, mob.hit / 0.11) ** 2 : 0;
        const impulse = unit * flinch * (mob.plate ? 1 : 3.4);
        const angle = mob.impactAngle ?? mob.angle + Math.PI;
        c.translate(at.x + impulse * Math.cos(angle), at.y + impulse * Math.sin(angle));
        c.rotate(mob.angle + flinch * (mob.id % 2 ? 0.19 : -0.19));
        bank.draw(c, n, 0, 0, unit);
        c.restore();
      }
      operator(c, s, at, 1.13 * u, still);
    },
    dispose() {
      visible.length = 0;
      bank.dispose();
    },
  };
}
