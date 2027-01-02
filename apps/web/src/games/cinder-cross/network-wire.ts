import { idle, type Input, type World } from './model';

export const lanPath = '/cinder/run';
export const maxPlayers = 4;

// Controls only. Movement is local to each player's view. The server chooses
// seats, tick length, weapon cadence, hit detection, purchases and progression.
export function encodeInput(input: Input) {
  const axis = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 1000);
  const flags =
    Number(input.fire) |
    (Number(input.aim) << 1) |
    (Number(input.sprint) << 2) |
    (Number(input.swap) << 3) |
    (Number(input.reload) << 4) |
    (Number(input.use) << 5);
  return [
    axis(input.forward),
    axis(input.right),
    Math.round((input.yaw % (2 * Math.PI)) * 10000),
    Math.round(input.pitch * 10000),
    flags,
  ];
}

export function decodeInput(data: unknown): Input | undefined {
  if (!Array.isArray(data) || data.length !== 5 || !data.every(Number.isInteger)) return;
  const [forward, right, yaw, pitch, flags] = data;
  if (
    Math.abs(forward) > 1000 ||
    Math.abs(right) > 1000 ||
    Math.abs(yaw) > 62832 ||
    Math.abs(pitch) > 15708 ||
    flags < 0 ||
    flags > 63
  )
    return;
  return {
    forward: forward / 1000,
    right: right / 1000,
    yaw: yaw / 10000,
    pitch: pitch / 10000,
    fire: !!(flags & 1),
    aim: !!(flags & 2),
    sprint: !!(flags & 4),
    swap: !!(flags & 8),
    reload: !!(flags & 16),
    use: !!(flags & 32),
  };
}

// A tap and release may arrive before the next frame. Keep it for exactly
// one sample, then hold only continuous actions. Never build a queue of clicks.
export function inputBuffer() {
  let held = idle();
  let pending: Input | undefined;
  return {
    push(input: Input) {
      pending = {
        ...input,
        fire: input.fire || !!pending?.fire,
        swap: input.swap || !!pending?.swap,
        reload: input.reload || !!pending?.reload,
        use: input.use || !!pending?.use,
      };
      held = { ...input, swap: false, reload: false, use: false };
    },
    take() {
      const result = pending ?? held;
      pending = undefined;
      return result;
    },
    stop() {
      pending = undefined;
      held = idle(held.yaw, held.pitch);
    },
  };
}

// LAN runs publish the same public scene used by the renderer. Engine
// navigation, future spawns and random state never enter this type.
export function isFrame(value: unknown, count: number): value is World {
  if (!value || typeof value !== 'object') return false;
  const world = value as Partial<World>;
  const finite = (...ns: unknown[]) => ns.every(Number.isFinite);
  const body = (b: World['players'][number] | World['zombies'][number]) =>
    b && finite(b.id, b.x, b.y, b.z, b.yaw, b.walk, b.hp, b.hit);
  return (
    finite(world.time, world.round, world.remaining, world.rest) &&
    typeof world.gate === 'boolean' &&
    typeof world.over === 'boolean' &&
    Array.isArray(world.players) &&
    world.players.length === count &&
    world.players.every(
      (p) =>
        body(p) &&
        finite(
          p.pitch,
          p.mag,
          p.reserve,
          p.pistol,
          p.reload,
          p.cooldown,
          p.shots,
          p.lastHitYaw,
          p.kills,
          p.cash,
          p.forge,
          p.revive,
          p.hurt,
          p.hitmark,
        ) &&
        typeof p.upgraded === 'boolean' &&
        typeof p.perk === 'boolean' &&
        typeof p.head === 'boolean' &&
        (p.primary === 'rifle' || p.primary === 'shotgun') &&
        (p.gun === 'pistol' || p.gun === p.primary),
    ) &&
    Array.isArray(world.zombies) &&
    world.zombies.length <= 128 &&
    world.zombies.every((z) => body(z) && finite(z.attack, z.fall, z.speed, z.target))
  );
}
