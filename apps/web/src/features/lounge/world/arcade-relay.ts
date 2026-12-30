import { canHear } from './model/hearing';
import type { ChatEvent } from './model/presence';
import type { LoungeWorld } from './lounge-world';
import type { SpectatorFrame } from '@/games/last-local/spectator';

// A server-accepted bubble is the invitation. The separate, ephemeral zone
// channel carries only an unranked radar and interest in an existing run.
export const call = 'Last Local at the arcade! Watch my run or try the same horde.';
export const challenge = 'Last Local at the arcade! Try my Open Field challenge.';
export const approach = { x: 15.65, z: 6.1 };
/** Where you stand at the cabinet. Rooms seen from above have it somewhere of their own. */
export const cabinetOf = ({ zone }: LoungeWorld) => zone.arcade ?? approach;
export type Offer = { id: string; userId: string; body: string; sentAt: number };
export type Relay =
  { run: string; watch: true } | { run: string; seq: number; frame: SpectatorFrame };

export function seedFor(id: string) {
  return [...id].reduce(
    (seed, ch) => Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );
}

export function nearby(world: LoungeWorld, id: string) {
  const position = world.peers.get(id)?.accepted;
  return Boolean(
    position &&
    world.shown(id) &&
    !world.muted.has(id) &&
    canHear(world.zone.id, world.position, position),
  );
}
export function offers(world: LoungeWorld, now: number): ChatEvent[] {
  const seen = new Set<string>();
  return world.heard
    .slice()
    .reverse()
    .filter((m) => {
      if (
        (m.body !== call && m.body !== challenge) ||
        seen.has(m.userId) ||
        !nearby(world, m.userId) ||
        now - m.sentAt > 120 ||
        m.sentAt > now + 30
      )
        return false;
      seen.add(m.userId);
      return true;
    })
    .slice(0, 4);
}

export function interested(value: unknown, run: string) {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.run === run && v.watch === true && Object.keys(v).length === 2;
}

export function nextFrame(value: unknown, run: string, last: number) {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    v.run !== run ||
    typeof v.seq !== 'number' ||
    !Number.isSafeInteger(v.seq) ||
    v.seq <= last ||
    v.seq > 1e7 ||
    Object.keys(v).length !== 3
  )
    return null;
  return { seq: v.seq, frame: v.frame };
}

/** Release both input sources when focus moves from the floor into the game. */
export function releaseMotion(world: LoungeWorld) {
  world.releaseKeys();
  world.joystick = { x: 0, z: 0 };
}
