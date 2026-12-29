import { grass } from './maps';
import { createArena } from './simulation';
import { guns, pistol } from './weapons';
import type { SimState, Mob, Bullet } from './sim-model';
import type { Input, Player, Slot, Cue } from './types';

export type Pace = 'classic' | 'swarm' | 'siege';
export const duoPath = '/last-local/duo';
export const validInvite = /^[A-HJ-NP-Z2-9]{12}$/;
export const idle: Input = {
  mx: 0,
  my: 0,
  ax: 0,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
export const edge = (i: Input) => i.pressed || i.dash || i.interact || i.swap || i.reload;

const axis = (value: number) => Math.round(Math.max(-1, Math.min(1, value)) * 1000);
export function encodeInput(i: Input) {
  const flags =
    (i.fire ? 1 : 0) |
    (i.dash ? 2 : 0) |
    (i.interact ? 4 : 0) |
    (i.swap ? 8 : 0) |
    (i.reload ? 16 : 0) |
    (i.assist ? 32 : 0) |
    (i.pressed ? 64 : 0);
  return [
    axis(i.mx),
    axis(i.my),
    axis(i.ax),
    axis(i.ay),
    flags,
    i.dashAngle === undefined ? null : Math.round(i.dashAngle * 1000),
  ];
}
// Exactly six scalars. Nothing the client sends can replace positions,
// health, magazine counts, the firing rate, the clock or another seat's input.
export function decodeInput(v: unknown): Input | undefined {
  if (
    !Array.isArray(v) ||
    v.length !== 6 ||
    v.slice(0, 4).some((n) => !Number.isInteger(n) || Math.abs(n) > 1000) ||
    !Number.isInteger(v[4]) ||
    v[4] < 0 ||
    v[4] > 127 ||
    (v[5] !== null && (!Number.isInteger(v[5]) || Math.abs(v[5]) > 3142))
  )
    return;
  const [mx, my, ax, ay, f, angle] = v;
  return {
    mx: mx / 1000,
    my: my / 1000,
    ax: ax / 1000,
    ay: ay / 1000,
    fire: !!(f & 1),
    dash: !!(f & 2),
    interact: !!(f & 4),
    swap: !!(f & 8),
    reload: !!(f & 16),
    assist: !!(f & 32),
    pressed: !!(f & 64),
    dashAngle: angle === null ? undefined : angle / 1000,
  };
}

const roster = new Map([...guns, pistol].map((gun) => [gun.id, gun]));
function magazine(slot: Slot) {
  return { id: slot.gun.id, ammo: slot.ammo, reserve: slot.reserve };
}
function slot(m: ReturnType<typeof magazine>, prior?: Slot | null): Slot {
  const gun = roster.get(m.id);
  if (!gun) throw new Error('Unknown loadout.');
  if (prior?.gun === gun) {
    prior.ammo = m.ammo;
    prior.reserve = m.reserve;
    return prior;
  }
  return { gun, ammo: m.ammo, reserve: m.reserve, upgraded: false };
}
function operator(p: Player) {
  const {
    id,
    x,
    y,
    vx,
    vy,
    angle,
    hp,
    maxHp,
    hit,
    dashTime,
    dashAngle,
    dashPeriod,
    dashCooldown,
    reload,
    reloadTotal,
    reloadTried,
    invulnerable,
    cooldown,
    lastShotAt,
    lastShotGun,
    sidearm,
    revive,
  } = p;
  return {
    id,
    x,
    y,
    vx,
    vy,
    angle,
    hp,
    maxHp,
    hit,
    dashTime,
    dashAngle,
    dashPeriod,
    dashCooldown,
    reload,
    reloadTotal,
    reloadTried,
    invulnerable,
    cooldown,
    lastShotAt,
    lastShotGun,
    sidearm,
    revive,
    primary: p.primary && magazine(p.primary),
    backup: magazine(p.backup),
  };
}
function unpack(p: ReturnType<typeof operator>, prior?: Player): Player {
  return {
    ...p,
    radius: 0.42,
    scrap: 0,
    perk: false,
    primary: p.primary && slot(p.primary, prior?.primary),
    backup: slot(p.backup, prior?.backup),
    name: prior?.name,
  };
}
const kinds = ['walker', 'runner', 'brute'] as const;
const strains = [undefined, 'crawler', 'sprinter', 'armored'] as const;
const q = (n: number) => Math.round(n * 1000);
// Enemy tuples dominate the traffic. Preserve subpixel positions without
// serializing long floats, future waves, target choices or random state.
function packMob(m: Mob) {
  return [
    m.id,
    kinds.indexOf(m.kind as (typeof kinds)[number]),
    strains.indexOf(m.strain),
    q(m.x),
    q(m.y),
    q(m.vx),
    q(m.vy),
    q(m.angle),
    q(m.radius),
    q(m.hp),
    m.maxHp,
    q(m.hit),
    q(m.windup),
    q(m.charge),
    q(m.frozen),
    q(m.burn),
    q(m.plate ?? 0),
    m.impactAngle === undefined ? null : q(m.impactAngle),
  ] as const;
}
function unpackMob(a: ReturnType<typeof packMob>): Mob {
  const [
    id,
    k,
    t,
    x,
    y,
    vx,
    vy,
    angle,
    r,
    hp,
    maxHp,
    hit,
    windup,
    charge,
    frozen,
    burn,
    plate,
    impact,
  ] = a;
  return {
    id,
    kind: kinds[k],
    strain: strains[t],
    x: x / 1000,
    y: y / 1000,
    vx: vx / 1000,
    vy: vy / 1000,
    angle: angle / 1000,
    radius: r / 1000,
    hp: hp / 1000,
    maxHp,
    hit: hit / 1000,
    windup: windup / 1000,
    charge: charge / 1000,
    frozen: frozen / 1000,
    burn: burn / 1000,
    plate: plate / 1000,
    impactAngle: impact === null ? undefined : impact / 1000,
    speed: 0,
    special: 0,
    impulseX: 0,
    impulseY: 0,
    burnDps: 0,
  };
}
function visibleShot(b: Bullet) {
  const { x, y, vx, vy, family, color, effect, extra, range, bounce, owner } = b;
  return { x, y, vx, vy, family, color, effect, extra, range, bounce, owner };
}
export function projectDuo(s: SimState, events: Cue[] = s.cues) {
  if (!s.team || s.map.id !== 'field') throw new Error('Expected an Open Field team.');
  const { time, over, remaining, wave, kills, intermission, swarm, siege } = s;
  const { lastKillAt, streak, bestStreak, volleys, hits, quickLoads } = s.run;
  return {
    time,
    over,
    remaining,
    wave,
    kills,
    intermission,
    swarm,
    siege,
    run: { lastKillAt, streak, bestStreak, volleys, hits, quickLoads },
    players: [s.player, ...s.team].map(operator),
    enemies: s.enemies.map(packMob),
    shots: s.shots.filter((b) => b.delay <= 0).map(visibleShot),
    items: s.pickups.map((p) => ({
      x: p.x,
      y: p.y,
      id: p.id,
      ttl: p.ttl,
      gun: p.gun?.id,
      dropped: s.gunBag[p.id] ? magazine(s.gunBag[p.id]) : undefined,
    })),
    cues: events.map(({ type, x, y, text, to, signal, color, owner, fallen }) => ({
      type,
      x,
      y,
      text,
      to: to && { x: to.x, y: to.y },
      signal,
      color,
      owner,
      fallen: fallen && {
        angle: fallen.angle,
        radius: fallen.radius,
        kind: fallen.kind,
        id: fallen.id,
        strain: fallen.strain,
        plate: fallen.plate,
        impactAngle: fallen.impactAngle,
      },
    })),
  };
}
export type DuoFrame = ReturnType<typeof projectDuo>;
export function visibleCues<T extends Pick<Cue, 'owner' | 'type'>>(
  { cues }: { cues: T[] },
  seat: number,
) {
  return cues.filter(
    (c) =>
      c.owner === undefined || c.owner === seat || !['hurt', 'pickup', 'message'].includes(c.type),
  );
}
// A fresh local presentation shell gives the renderer its required constants.
// The same projection is used for the bot, with no reference to the server's
// simulation, hidden loot or random generator. No game rules run on this copy.
export function receiveDuo(f: DuoFrame, seat: number, s?: SimState): SimState {
  s ??= createArena(grass, guns[0], 1, f.swarm, f.siege);
  const { time, over, remaining, wave, kills, intermission } = f;
  Object.assign(s, { time, over, remaining, wave, kills, intermission });
  Object.assign(s.run, f.run);
  const before = [s.player, ...(s.team ?? [])];
  const team: Player[] = [];
  for (const p of f.players) {
    const next = unpack(
      p,
      before.find((q) => q.id === p.id),
    );
    if (p.id === seat) s.player = next;
    else team.push(next);
  }
  s.team = team;
  s.enemies = f.enemies.map(unpackMob);
  s.shots = f.shots.map((b) => ({ ...b, hostile: false, delay: 0, hitId: -1, damage: 0 }));
  s.gunBag = {};
  const dropped = s.gunBag;
  s.pickups = f.items.map(({ id, x, y, ttl, gun, dropped: mag }) => {
    if (mag) dropped[id] = slot(mag);
    return { id, x, y, ttl, kind: gun ? 'gun' : 'ammo', gun: gun ? roster.get(gun) : undefined };
  });
  s.cues = visibleCues(f, seat);
  return s;
}
