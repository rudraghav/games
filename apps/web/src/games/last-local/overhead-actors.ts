import { gaits } from './actor-gait';
import { recoil, footwork, actionTravel } from './combat-motion';
import { falls, type splatter } from './splatter';
import { outliner } from './threat-roles';
import type { Cue, EnemyKind, Player, Point } from './types';
import { carried, fittings, flare } from './carried-art';
import { infected } from './threat-art';
import { suit, helmet, forearm, trail, glove, contact, boot, aqua, crew } from './operator-art';
import { brushes, type Brush, type Canvas } from './actor-paint';
import { bossFor, bossPhase } from './bosses';
import type { Mob, SimState } from './sim-model';
import type { View } from './world';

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
  a: '#736276',
  b: '#aa9a9e',
  d: '#382e40',
};

// Substitute local workwear only for common walkers. Specialist colours
// stay constant from the first wave in the grass to the final tour stop.
function skins(color: string, map: string) {
  const palette = [
    infectedInk,
    { ...infectedInk, a: '#426f85', b: '#87bdbf', s: '#85acaa', p: '#b8d4ca' },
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
    { ...infectedInk, a: '#bc4839', b: '#ff9962', i: '#ffaf87', d: '#7d3645' },
    { ...infectedInk, a: '#3476ac', b: '#94c8e3', i: '#adf3ff', d: '#233856' },
    { ...infectedInk, a: '#db922a', b: '#ffda6b', i: '#ffe080', d: '#754029' },
    { ...infectedInk, a: '#543f37', b: '#b06c45', s: '#a77064', p: '#f1b285', i: '#ffbf5f' },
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

// Each page is independent and allocated only when needed. The hero benefits
// from a 2.5x source. A separate 2x cache keeps the horde cheap. Three status
// washes share geometry with the base pose, so a hit never rebuilds the art.
const cols = 8,
  count = cols * cols;
function page(edge: number) {
  const image = document.createElement('canvas');
  image.width = image.height = edge * cols;
  const c = image.getContext('2d')!;
  c.lineCap = c.lineJoin = 'round';
  return { image, pen: brushes(c) };
}
type Cell = { image: HTMLCanvasElement; x: number; y: number; edge: number };
function atlas(edge: number, limit: number) {
  const pages: ReturnType<typeof page>[] = [];
  const cached = new Map<string | number, Cell>();
  const owners: (string | number)[] = [];
  const edges = outliner(edge);
  let next = 0,
    reserved = 0;
  function get(
    id: string | number,
    paint: (b: Brush) => void,
    tint?: string,
    source?: Cell,
    role?: EnemyKind,
  ) {
    const saved = cached.get(id);
    if (saved) return saved;
    // If a tinted version is requested just as its source comes up for
    // eviction, skip it so the wash can still copy the source rectangle.
    const advance = () => {
      if (++next === limit * count) next = reserved;
    };
    if (source && cached.get(owners[next]) === source) advance();
    const slot = next;
    advance();
    const index = Math.floor(slot / count);
    const { image, pen } = pages[index] ?? (pages[index] = page(edge));
    const cell = {
      image,
      x: (slot % cols) * edge,
      y: Math.floor((slot % count) / cols) * edge,
      edge,
    };
    cached.delete(owners[slot]);
    owners[slot] = id;
    cached.set(id, cell);
    const c = pen.c;
    c.save();
    c.translate(cell.x, cell.y);
    c.clearRect(0, 0, edge, edge);
    c.beginPath();
    c.rect(0, 0, edge, edge);
    c.clip();
    if (source) c.drawImage(source.image, source.x, source.y, edge, edge, 0, 0, edge, edge);
    else {
      c.save();
      c.translate(edge / 2, edge / 2);
      c.scale(edge / 48, edge / 48);
      paint(pen);
      c.restore();
    }
    if (tint) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = tint;
      c.fillRect(0, 0, edge, edge);
    }
    c.restore();
    if (role) edges.paint(c, cell.x, cell.y, role, edge / 48);
    return cell;
  }
  return {
    get,
    peek: (id: number) => cached.get(id),
    reserve() {
      reserved = next;
    },
    draw(dest: Canvas, n: Cell, x: number, y: number, u: number) {
      dest.drawImage(n.image, n.x, n.y, n.edge, n.edge, x - 24 * u, y - 24 * u, 48 * u, 48 * u);
    },
    dispose() {
      cached.clear();
      edges.dispose();
      for (const p of pages) p.image.width = p.image.height = 0;
      pages.length = owners.length = 0;
    },
  };
}

type Visible = { mob: Mob; at: Point; unit: number };
/** Where a name was written, and how wide it is. */
type Named = Point & { wide: number };
const depth = (a: Visible, b: Visible) => a.at.y - b.at.y;
const tints = ['', '#fff5d4b5', '#60dbffe0', '#f9762e82'];

const eliteSkin = { mortar: 14, guard: 15, caller: 16 };
function skinIndex(m: NonNullable<Cue['fallen']> & Pick<Mob, 'elite' | 'shoulder'>, phase: number) {
  if (m.elite) return eliteSkin[m.elite];
  if (m.shoulder) return 17;
  if (m.strain === 'crawler') return 10;
  if (m.strain === 'sprinter') return 11;
  if (m.strain === 'armored') return m.plate ? 12 : 13;
  return m.kind === 'walker' ? m.id % 4 : m.kind === 'boss' ? 7 + phase : variants[m.kind];
}

// Crawlers and shielded walkers are walkers; sprinters rush like runners.
function skinRole(skin: number): EnemyKind {
  if (skin === 4 || skin === 11) return 'runner';
  if (skin === 5) return 'spitter';
  if (skin === 6) return 'brute';
  if (skin === 7 || skin === 17) return 'charger';
  return skin === 8 || skin === 9 ? 'boss' : 'walker';
}

export function overheadActors(stains?: ReturnType<typeof splatter>) {
  const feet = footwork();
  const bank = atlas(120, 1),
    crowd = atlas(96, 5);
  const visible: Visible[] = [];
  let colors: ReturnType<typeof skins> | undefined;
  const shadow = bank.get('shadow', contact);
  const boots = bank.get('boot', boot);
  const gloveSlot = bank.get('glove', glove);
  const normal = bank.get('operator', (b) => suit(b, false));
  const hurt = bank.get('wounded', (b) => suit(b, false), '#ff502b66');
  const second = bank.get('ally', (b) => suit(b, true));
  const secondHurt = bank.get('allyHit', (b) => suit(b, true), '#ff67477f');
  const shell = bank.get('shell', (b) => helmet(b, false));
  const shellHit = bank.get('shellHit', (b) => helmet(b, false), '#ff704163');
  const medic = bank.get('medic', (b) => helmet(b, true));
  const medicHit = bank.get('medicHit', (b) => helmet(b, true), '#ff704163');
  const scarf = bank.get('scarf', (b) => trail(b, false));
  const ribbon = bank.get('ribbon', (b) => trail(b, true));
  const sleeve = bank.get('sleeve', forearm);
  bank.reserve();

  function reach(c: Canvas, ox: number, oy: number, x: number, y: number) {
    const dx = x - ox;
    const dy = y - oy;
    const length = Math.max(0.1, Math.hypot(dx, dy));
    c.save();
    c.transform(dx / 10, dy / 10, -dy / length, dx / length, ox, oy);
    bank.draw(c, sleeve, 0, 0, 1);
    c.restore();
  }

  function operator(c: Canvas, s: SimState, p: Player, at: Point, u: number, still: boolean) {
    const buddy = p !== s.player;
    const down = !!s.team && p.hp <= 0;
    const { gun, upgraded } = p.sidearm || !p.primary ? p.backup : p.primary;
    const age = gun.id === p.lastShotGun ? s.time - (p.lastShotAt ?? -Infinity) : Infinity;
    const kick = recoil(gun, age, still || down);
    const swap = still || down ? 0 : Math.min(1, p.reload / (p.reloadTotal || gun.reload));
    const reload = Math.sin(Math.PI * swap);
    const running = !down && Math.abs(p.vx) + Math.abs(p.vy) > 0.1;
    const dash = still || down ? 0 : Math.sin(Math.PI * Math.min(1, p.dashTime / 0.18));
    const walk = feet.sample(p, s.time, still || down, 2.12);
    const gait = Math.sin(walk.phase) * walk.effort * (1 - dash);
    const lift = Math.cos(walk.phase) * walk.effort * (1 - dash);
    const move = running ? Math.atan2(p.vy, p.vx) : p.angle;
    const tuck = 4 * dash;
    const { length, height, pistol, glow, arc, fan } = fittings(gun);
    const weapon = bank.get(gun.id + upgraded, (b) => carried(b, gun, upgraded));
    c.save();
    c.translate(at.x, at.y);
    c.scale(u, u);
    c.save();
    c.rotate(down ? p.angle + 0.4 : dash ? p.dashAngle : move);
    bank.draw(c, boots, down ? -16 : -4 + 8 * gait - tuck, -4 - dash * 2 - lift, 1 + 0.1 * lift);
    bank.draw(c, boots, down ? -12 : -4 - 8 * gait + tuck, 4 + dash * 2 - lift, 1 - 0.1 * lift);
    c.restore();
    const bearing = p.angle + reload * 0.65;
    c.rotate(bearing);
    const x = down ? -4 : 4.8 - 2.25 * kick - 3 * reload;
    const magY = -Math.ceil(height / 2) - Math.min(1, reload * 1.5) * 7;
    const finger = x + (pistol ? 4 : 7) - 3 * reload;
    const rack =
      gun.family === 'Shotgun' && !still && age >= 0.08 && age <= 0.35
        ? Math.sin(((age - 0.08) * Math.PI) / 0.27) * 4
        : 0;

    // The rifle and the hands stay on the sight line while a hit pushes
    // the shoulders back on the shot vector. The helmet lags the harness.
    const hit = still || down ? 0 : Math.min(1, p.hit / 0.21) ** 2;
    const side = (p.impactAngle ?? bearing + Math.PI) - bearing;
    const push = hit * Math.cos(side);
    const roll = hit * Math.sin(side);
    const rise = gait * gait;
    const tx = -1.45 * kick - reload + 2.25 * push + 0.68 * rise;
    const ty = 0.88 * gait + 2.6 * roll;
    const turn = down ? -0.13 : gait * 0.095 - 0.08 * kick - dash * 0.26 + roll * 0.24;
    const size = 1 - dash * 0.09;
    const torso = buddy ? (hit ? secondHurt : second) : hit ? hurt : normal;
    const head = buddy ? (hit ? medicHit : medic) : hit ? shellHit : shell;
    c.save();
    c.translate(tx, ty);
    c.rotate(turn);
    c.translate(-5, -7);
    c.rotate(0.08 + 0.22 * lift + 0.34 * Math.sin(move - bearing) * walk.effort + 0.26 * dash);
    bank.draw(c, buddy ? ribbon : scarf, 0, 0, down ? 0.73 : 0.91 + 0.14 * rise + 0.26 * dash);
    c.restore();
    if (!down) {
      const sx = 8 * size * Math.sin(turn);
      const sy = 8 * size * Math.cos(turn);
      reach(c, tx + sx, ty - sy, finger - rack, magY - 1);
      reach(c, tx - sx, ty + sy, x + 3, 4);
    }
    c.save();
    c.translate(tx, ty);
    c.rotate(turn);
    if (down) c.scale(0.96, 0.78);
    bank.draw(c, torso, 0, 0, size);
    c.restore();
    c.save();
    c.translate(tx * 0.67 - 0.75, ty * 0.48);
    c.rotate(turn * 0.28 - reload * 0.31);
    bank.draw(c, head, 0, 0, down ? 0.93 : 1 + 0.038 * rise);
    c.restore();
    if (down) {
      c.translate(4, 8);
      c.rotate(0.3);
      bank.draw(c, weapon, 4, 0, 0.96);
      c.restore();
      return;
    }

    // The detached magazine follows the supporting hand back to the receiver.
    if (reload > 0.18) {
      c.fillStyle = '#11131a';
      c.fillRect(finger - 2, magY - 1, 5, 8);
      c.fillStyle = gun.color;
      c.fillRect(finger - 1, magY, 3, glow ? 5 : 2);
      c.fillStyle = '#dac796';
      c.fillRect(finger - 1, magY + 5, 3, 1);
    }
    bank.draw(c, gloveSlot, x + 3, 4, 1);
    bank.draw(c, gloveSlot, finger - rack, magY - 1, 1);
    // Set the grip between the hands while the barrel stays on the aim axis.
    bank.draw(c, weapon, x + 11, 0, 1);
    const slide = actionTravel(gun, age, still);
    if (slide > 0) {
      const bolt = x + (pistol ? 5 : 8) - 3.4 * slide;
      c.fillStyle = '#17212b';
      c.fillRect(bolt, -1.9, 3.6, 3.8);
      c.fillStyle = glow ? gun.color : '#fee4af';
      c.fillRect(bolt + 0.6, -1.35, 1.4, 2.7);
    }
    if (kick && age < 0.065) {
      const flash = bank.get('flash:' + (glow ? gun.id : fan ? 'shot' : 'jet'), (b) =>
        flare(b, gun),
      );
      bank.draw(c, flash, x + length - (arc ? 6 : 1), 0, 0.55 + kick * 0.6);
    }
    c.restore();
  }

  // Always upright. Separate the ally's health from the cool-coloured
  // armour arcs and put the downed cross where a teammate can see it
  // even when the two operators occupy the same patch of ground.
  function status(c: Canvas, at: Point, p: Player, u: number) {
    const x = Math.round(at.x),
      y = Math.round(at.y - 20 * u);
    c.save();
    c.fillStyle = '#0d1922';
    c.fillRect(x - 13 * u, y - 2 * u, 26 * u, 6 * u);
    c.fillRect(x - 3 * u, y + 3 * u, 6 * u, 3 * u);
    c.fillStyle = crew[p.id];
    c.fillRect(x - u, y + 3 * u, 2 * u, 2 * u);
    c.fillStyle = p.hp <= p.maxHp / 4 ? '#ff8b6c' : crew[p.id];
    for (let i = 0; i < 5; i++) {
      const h = Math.min(1, (5 * p.hp) / p.maxHp - i);
      if (h > 0) c.fillRect(x + (i * 5 - 12) * u, y, 4 * u * h, 2 * u);
    }
    c.restore();
  }

  function aid(c: Canvas, at: Point, progress: number, u: number) {
    const x = Math.round(at.x),
      y = Math.round(at.y - 24 * u);
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    c.fillStyle = '#101924';
    c.fillRect(-7, -6, 14, 13);
    c.fillRect(-6, -7, 12, 15);
    c.fillRect(-13, 6, 26, 5);
    c.fillStyle = progress ? aqua : '#ff745c';
    c.fillRect(-5, -2, 10, 4);
    c.fillRect(-2, -5, 4, 10);
    c.fillStyle = '#465265';
    c.fillRect(-12, 7, 24, 3);
    c.fillStyle = aqua;
    c.fillRect(-12, 7, Math.round(24 * progress), 3);
    c.restore();
  }

  function label(c: Canvas, at: Point, p: Player, u: number, drawn: Named[]) {
    const size = Math.max(11, Math.round(5 * u));
    c.save();
    c.font = 'bold ' + size + 'px system-ui';
    c.textAlign = 'center';
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.strokeStyle = '#0d1922';
    c.fillStyle = crew[p.id];
    const x = Math.round(at.x);
    let y = Math.round(at.y - (p.hp > 0 ? 25 : 34) * u);
    // Friends often stand together. Stack their names instead of running them into one.
    const wide = c.measureText(p.name!).width;
    while (
      drawn.some((d) => Math.abs(d.y - y) < size && Math.abs(d.x - x) < (d.wide + wide) / 2 + 4)
    )
      y -= size;
    drawn.push({ x, y, wide });
    c.strokeText(p.name!, x, y);
    c.fillText(p.name!, x, y);
    c.restore();
  }

  return {
    draw(c: Canvas, v: View, s: SimState, still: boolean) {
      const boss = bossFor(s.map);
      colors ??= skins(boss.color, s.map.id);
      c.imageSmoothingEnabled = true;
      const palette = colors;
      const figure = (skin: number, pose: number, effect: number) => {
        // Eight strides, windup, charge and two shoulder reactions.
        const key = (skin * 12 + pose) * 4;
        const cached = crowd.peek(key + effect);
        if (cached) return cached;
        const paint = (b: Brush) => infected(b, palette[skin], skin, pose, s.map.id, boss.id);
        const base = crowd.get(key, paint, undefined, undefined, skinRole(skin));
        return effect ? crowd.get(key + effect, paint, tints[effect], base) : base;
      };
      const u = v.scale / 25;
      const margin = 2 * v.scale;
      // A victim is purely visual from the kill tick on. Draw it behind the
      // live pack, sliding in the actual direction of impact, then leave the
      // existing ground debris. Limit work on a single mass detonation.
      if (!still)
        falls(stains, s.time, 24, (a, x, y, turn, drop, t) => {
          const at = v.project({ x, y });
          if (
            at.x < -margin ||
            at.y < -margin ||
            at.x > v.width + margin ||
            at.y > v.height + margin
          )
            return;
          const n = figure(skinIndex(a, a.kind === 'boss' ? 2 : 1), t < 0.35 ? 8 : 9, 0);
          c.save();
          c.translate(at.x, at.y);
          c.rotate(a.angle + turn);
          c.globalAlpha = 0.9 * (1 - t * t);
          c.scale(1 - 0.14 * t, 1 - 0.56 * drop);
          crowd.draw(c, n, 0, 0, (u * a.radius) / 0.42);
          c.restore();
        });
      let count = 0;
      for (const mob of s.enemies) {
        const x = v.width / 2 + (mob.x - v.x) * v.scale;
        const y = v.height / 2 + (mob.y - v.y) * v.scale * v.squash;
        if (x < -margin || y < -margin || x > v.width + margin || y > v.height + margin) continue;
        const unit = u * (mob.radius / 0.42);
        const slot = visible[count] ?? (visible[count] = { mob, at: { x, y }, unit });
        slot.mob = mob;
        slot.at.x = x;
        slot.at.y = y;
        slot.unit = unit;
        count++;
        bank.draw(c, shadow, x + unit, y + 2 * unit, 1.2 * unit);
      }
      visible.length = count;
      const at = v.project(s.player);
      bank.draw(c, shadow, at.x + u, at.y + 2 * u, 1.5 * u);
      const mates = (s.team ?? []).map((mate) => ({ mate, at: v.project(mate) }));
      for (const { at } of mates) bank.draw(c, shadow, at.x + u, at.y + 2 * u, 1.5 * u);
      visible.sort(depth);
      for (const { mob, at, unit } of visible) {
        const skin = skinIndex(mob, mob.kind === 'boss' ? bossPhase(mob) : 1);
        const effect = !still && mob.hit > 0 ? 1 : mob.frozen > 0 ? 2 : mob.burn > 0 ? 3 : 0;
        const gait = gaits[mob.kind];
        const stride = skin === 11 ? 1.38 : skin === 10 ? 0.94 : gait.stride;
        const resting = mob.shoulder === 'recover';
        const locked = mob.charge > 0 || mob.windup > 0 || resting;
        const walk = feet.sample(mob, s.time, still || locked || mob.frozen > 0, stride);
        const cycle = walk.phase;
        const flinch = effect === 1 ? Math.min(1, mob.hit / 0.11) ** 2 : 0;
        const angle = mob.impactAngle ?? mob.angle + Math.PI;
        const shield = !!mob.plate || mob.elite === 'guard';
        const braced = locked || shield || mob.frozen > 0;
        const heavy = mob.kind === 'boss' || mob.kind === 'brute';
        const lateral = flinch && !braced ? Math.sin(angle - mob.angle) : 0;
        // A centred hit tips toward the same weak shoulder throughout
        // its recovery. Lateral hits take priority over that handedness.
        const side = Math.abs(lateral) < 0.15 ? (mob.id % 2 ? 1 : -1) : Math.sign(lateral);
        const pose = resting
          ? 10
          : mob.charge > 0
            ? 9
            : mob.windup > 0
              ? 8
              : flinch > 0.13 && !braced && mob.kind !== 'boss'
                ? side < 0
                  ? 10
                  : 11
                : walk.effort < 0.1
                  ? 0
                  : Math.round((cycle * 4) / Math.PI) % 8;
        const n = figure(skin, pose, effect);
        c.save();
        const impulse = unit * flinch * (braced ? 0.65 : heavy ? 1.35 : skin === 4 ? 4 : 3.4);
        if (impulse)
          c.translate(at.x + impulse * Math.cos(angle), at.y + impulse * Math.sin(angle));
        else c.translate(at.x, at.y);
        // A locked rush and a shield must always face the actual attack.
        const sway = Math.sin(cycle) * walk.effort;
        const limping = mob.hp < mob.maxHp * 0.4 && !mob.plate && !mob.elite;
        const lean = braced
          ? 0
          : sway * gait.twist * 0.75 + (limping ? 0.12 * Math.max(0, sway) : 0);
        const twist = braced ? 0 : side * flinch * (heavy ? 0.08 : 0.23);
        c.rotate(mob.angle + lean + twist);
        // Shift the weight toward the planted foot without inflating the
        // sprite or moving a locked bearing. Keep the hit circle fixed.
        if (!braced && walk.effort > 0) {
          const weight = Math.cos(cycle) * walk.effort;
          c.translate(
            unit * Math.abs(sway) * (limping ? 1.14 : 0.57),
            unit * weight * gait.roll * 7,
          );
        }
        crowd.draw(c, n, 0, 0, unit);
        if (limping && skin < 5) {
          // Broken shoulder strap with exposed backing. A persistent cue
          // below 40% health even with motion and blood turned off.
          c.scale(unit, unit * (mob.id % 2 ? 1 : -1));
          c.fillStyle = '#271f28';
          c.fillRect(-5, 4, 7, 3.5);
          c.fillStyle = '#dbc090';
          c.fillRect(-5, 4, 2, 3.5);
          c.fillRect(0, 5, 2, 2);
        }
        c.restore();
      }
      for (const { mate, at } of mates) operator(c, s, mate, at, 1.13 * u, still);
      operator(c, s, s.player, at, 1.13 * u, still);
      feet.finish(s.time);
      for (const { mate, at } of mates) if (mate.hp > 0) status(c, at, mate, u);
      const names: Named[] = [];
      for (const { mate, at } of mates) if (mate.name) label(c, at, mate, u, names);
      // Draw calls for help last, over everything else.
      for (const { mate, at } of mates) if (mate.hp <= 0) aid(c, at, mate.revive ?? 0, u);
      if (s.team && s.player.hp <= 0) aid(c, at, s.player.revive ?? 0, u);
    },
    dispose() {
      visible.length = 0;
      bank.dispose();
      crowd.dispose();
    },
  };
}
