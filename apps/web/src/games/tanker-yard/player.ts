// The player's body and hands: walking, breath, healing, repairs and buying ammunition.
import { COUNTER, clamp, settle } from './room';
import { GUN, RULES, emit, type Game, type GameEntry, type Input } from './state';

const RADIUS = 0.3;
/** Closer than this, a zombie shoves the player aside. */
const SHOVE = 0.55;

export function movePlayer(game: Game, input: Input, dt: number) {
  const { p } = game;
  let mx = input.mx || 0;
  let mz = input.mz || 0;
  const push = Math.hypot(mx, mz);
  if (push > 1) {
    mx /= push;
    mz /= push;
  }
  p.ads = !!input.ads && !p.reload;

  const wantsSprint = !!input.sprint && mz > 0.3 && !p.ads && !p.reload && !input.fire;
  if (p.stam <= 0) p.winded = true;
  if (p.stam > 0.3) p.winded = false;
  p.sprinting = wantsSprint && !p.winded && !p.held;
  p.stam = clamp(p.stam + (p.sprinting ? -dt / RULES.sprintFor : dt / 5), 0, 1);

  const speed =
    (p.sprinting ? RULES.sprint : RULES.walk) *
    (p.ads ? 0.55 : 1) *
    (p.held ? 0.3 : 1) *
    (mz < -0.1 ? 0.85 : 1);
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  const targetX = (mx * cos - mz * sin) * speed;
  const targetZ = (-mx * sin - mz * cos) * speed;
  const ease = Math.min(1, dt * 12);
  p.vx += (targetX - p.vx) * ease;
  p.vz += (targetZ - p.vz) * ease;
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  for (const zombie of game.zombies) {
    if (zombie.state === 'dead' || zombie.y > 0.1) continue;
    const dx = p.x - zombie.x;
    const dz = p.z - zombie.z;
    const distance = Math.hypot(dx, dz);
    if (distance < SHOVE && distance > 1e-4) {
      p.x += (dx / distance) * (SHOVE - distance) * 0.5;
      p.z += (dz / distance) * (SHOVE - distance) * 0.5;
    }
  }
  settle(p, RADIUS);
  p.moving = Math.hypot(p.vx, p.vz) / RULES.walk;
  if (game.time - p.hurtAt > RULES.heal) p.hp = Math.min(100, p.hp + 32 * dt);
}

export type Offer =
  | { kind: 'repair'; entry: GameEntry; d: number }
  | { kind: 'ammo'; cost: number; full: boolean; can: boolean };

/** What the use key would do here. */
export function offer(game: Game): Offer | null {
  const { p } = game;
  let nearest: { kind: 'repair'; entry: GameEntry; d: number } | null = null;
  for (const entry of game.entries) {
    if (entry.boards >= entry.full) continue;
    for (const lane of entry.lanes) {
      const d = Math.hypot(p.x - lane.ix, p.z - lane.iz);
      if (d < 1.35 && (!nearest || d < nearest.d)) nearest = { kind: 'repair', entry, d };
    }
  }
  if (nearest) return nearest;
  if (Math.hypot(p.x - COUNTER.x, p.z - COUNTER.z) >= 1.9) return null;
  const full = p.reserve >= GUN.reserve;
  return {
    kind: 'ammo',
    cost: RULES.ammoCost,
    full,
    can: p.cash >= RULES.ammoCost && !full,
  };
}

export function stepUse(game: Game, input: Input, dt: number) {
  const { p } = game;
  const choice = offer(game);
  if (!input.use || !choice) {
    p.useT = 0;
    return;
  }
  p.useT += dt;
  if (choice.kind === 'repair' && p.useT >= RULES.repair) {
    const { entry } = choice;
    p.useT = 0;
    entry.boards++;
    entry.hitT = Math.max(entry.hitT, 0.6);
    p.cash += 10;
    emit(game, { type: 'repair', entry: entry.id, left: entry.boards });
  }
  if (choice.kind === 'ammo' && choice.can && p.useT >= 0.35) {
    // Starting below zero stops a held key from buying twice in a row.
    p.useT = -0.5;
    p.cash -= choice.cost;
    p.reserve = GUN.reserve;
    emit(game, { type: 'ammo' });
  }
}
