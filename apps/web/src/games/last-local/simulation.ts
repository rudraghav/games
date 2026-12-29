import { holdDoor } from './yard';
import { cyclePrimary } from './inventory';
import { setupCache } from './cache';
// Deterministic offline practice. No network, profile, persistent result or reward.
import type { Arena, Gun, Input, Player } from './types';
import { dodge, aim, record } from './survival';
import { handling } from './weapon-jobs';
import { tuned } from './upgrades';
import { unleash } from './special';
import { pistol } from './weapons';
import { roaming, buildNav, move } from './sim-geometry';
import { cue, loadGun, perk, type SimState } from './sim-model';
import { interact, supplies, updateMarket } from './sim-market';
import { environment, harvest, horde, startWave } from './sim-horde';
import { scoreRun } from './score-run';
import { streets } from './street-push';
import { advanceShots, shoot } from './sim-ballistics';

export type { SimState } from './sim-model';
export { prompt } from './sim-market';
export { phase } from './sim-horde';

/** `street` sends rounds through the gates of a street map. `score` is an endless field run. */
export type RunStyle = 'street' | 'score';

export function createState(
  map: Arena,
  gun: Gun,
  seed: number,
  swarm = false,
  siege = false,
  style?: RunStyle,
): SimState {
  const s = createArena(map, gun, seed, swarm, siege);
  if (style === 'street' && map.street) s.streets = streets();
  if (style === 'score' && map.id === 'field') s.score = scoreRun();
  startWave(s);
  setupCache(s);
  return s;
}

function createPlayer(map: Arena, gun: Gun, id: number): Player {
  return {
    ...map.spawn,
    id,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 0.42,
    hp: 100,
    maxHp: 100,
    hit: 0,
    // Avoid changing the actor shape in the middle of a crowded wave.
    impactAngle: undefined,
    lastShotAt: undefined,
    lastShotGun: undefined,
    dashTime: 0,
    dashPeriod: 2.6,
    dashCooldown: 0,
    dashAngle: 0,
    primary: loadGun(gun),
    backup: loadGun(pistol),
    sidearm: false,
    cooldown: 0,
    reload: 0,
    scrap: 0,
    perk: false,
    invulnerable: 0,
  };
}

export function createArena(
  map: Arena,
  gun: Gun,
  seed: number,
  swarm: boolean,
  siege: boolean,
  teamGuns?: Gun[],
): SimState {
  const player = createPlayer(map, gun, 0);
  const s: SimState = {
    map,
    doors: map.id === 'yard' ? [11, 29].map((x) => ({ x, y: 15, hp: 100, repair: 0 })) : undefined,
    swarm: swarm || siege,
    siege,
    stragglerTime: 0,
    supplyCache: undefined,
    special: { usedAt: -100, spent: 0, x: 0, y: 0, aim: 0 },
    player,
    enemies: [],
    shots: [],
    pickups: [],
    time: 0,
    wave: 0,
    kills: 0,
    remaining: 0,
    intermission: 0,
    over: false,
    gateOpen: false,
    forging: null,
    forgeTime: 0,
    cues: [],
    seed: seed >>> 0 || 0x91416eb5,
    nextId: 0,
    nav: buildNav(map.id === 'field' ? [] : [...map.blocks, map.gate]),
    toSpawn: 0,
    untilSpawn: 0,
    portal: 0,
    forgeGuests: 0,
    gunBag: {},
    run: {
      mods: [],
      luck: seed >>> 0,
      lastDecision: 0,
      extracted: false,
      lastKillAt: -10,
      streak: 0,
      bestStreak: 0,
      forged: 0,
      bosses: 0,
      volleys: 0,
      hits: 0,
    },
  };
  s.team = teamGuns?.map((g, i) => createPlayer(map, g, i + 1));
  supplies(s);
  return s;
}

/** Walk, dodge and turn. A co-op guest's browser runs this at once, before the host answers. */
export function stride(s: SimState, input: Input, dt: number, sprint: number, pace = 1) {
  const p = s.player;
  const scale =
    (5.8 *
      handling(p, input.fire).walk *
      tuned(s, 'speed') *
      (perk(s, 'speed') ? 1.2 : 1) *
      pace) /
    Math.max(1, Math.hypot(input.mx, input.my));
  const ox = p.x,
    oy = p.y;
  if (sprint > 0)
    move(
      p,
      Math.cos(p.dashAngle) * sprint,
      Math.sin(p.dashAngle) * sprint,
      s.nav.walls,
      roaming(s),
    );
  else move(p, input.mx * scale * dt, input.my * scale * dt, s.nav.walls, roaming(s));
  if (s.doors) holdDoor(s.doors, p, ox);
  p.vx = (p.x - ox) / dt;
  p.vy = (p.y - oy) / dt;
  if (input.ax || input.ay) p.angle = aim(s, input);
  else if (!input.fire && (input.mx || input.my)) p.angle = Math.atan2(input.my, input.mx);
}

// Each living player moves and shoots. In co-op, floor pickups age only once.
export function tickPlayer(s: SimState, input: Input, dt: number, pickupTime = dt) {
  const p = s.player;
  p.hit = Math.max(0, p.hit - dt);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  const sprint = dodge(s, input, dt);
  if (input.interact) interact(s);
  else if (input.cycle && !input.swap) cyclePrimary(s, input.cycle);
  const { pace, haste } = environment(s, dt);
  if (p.hp > 0) {
    stride(s, input, dt, sprint, pace);
    if (input.special) unleash(s);
    updateMarket(s, pickupTime);
    shoot(s, input, dt, haste);
  }
}

function tick(s: SimState, input: Input, dt: number) {
  const p = s.player;
  s.time += dt;
  tickPlayer(s, input, dt);
  if (p.hp > 0) {
    advanceShots(s, dt);
    const previousWave = s.wave;
    if (p.hp > 0) horde(s, dt);
    if (s.wave !== previousWave) setupCache(s);
    if (s.wave !== previousWave && s.run.mods.includes('bulwark'))
      p.invulnerable = Math.max(5, p.invulnerable);
    const before = s.kills;
    harvest(s);
    record(s, s.kills - before);
  }
  if (p.hp <= 0) {
    s.over = true;
    cue(s, 'over', p, 'Round ' + s.wave);
  }
}

// One-shot actions only apply once even if the caller submits a longer frame.
// Bound catch-up to prevent background tabs from fast-forwarding a whole wave.
export function step(s: SimState, input: Input, dt: number): void {
  s.cues.length = 0;
  if (s.over || !(dt > 0)) return;
  dt = Math.min(0.25, dt);
  const count = Math.ceil(dt * 60);
  tick(s, input, dt / count);
  if (count === 1) return;
  const held = heldInput(input);
  for (let i = 1; i < count && !s.over; i++) tick(s, held, dt / count);
}

export function heldInput(input: Input) {
  return {
    ...input,
    cycle: undefined,
    interact: false,
    swap: false,
    reload: false,
    dash: false,
    special: false,
  };
}
