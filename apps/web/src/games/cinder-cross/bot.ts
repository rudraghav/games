import { chase, clearPath, distance } from './geometry';
import { idle, type Input, type World, type Zombie } from './model';

type Policy = (view: World, seat: number) => Input;

// Sample at 10 Hz with the same detached scene a teammate receives. No spawn,
// pathfinding state or future actions are available to the policy.
const partner: Policy = (view, seat) => {
  const player = view.players[seat];
  if (!player || player.hp <= 0 || view.over) return idle();
  const input = idle(player.yaw, player.pitch);
  let target: Zombie | undefined;
  // Cover close threats without clearing the human’s shooting lane across town.
  let range = 5;
  for (const enemy of view.zombies) {
    if (enemy.hp <= 0) continue;
    const gap = distance(player, enemy);
    if (
      gap >= range ||
      !clearPath(player.x, player.z, enemy.x, enemy.z, player.y + 1.58, enemy.y + 1.24, view.gate)
    )
      continue;
    range = gap;
    target = enemy;
  }

  let x = 0;
  let z = 0;
  const mates = view.players.filter((_, index) => index !== seat);
  const mate = mates.find((p) => p.hp <= 0) ?? mates[0];
  if (mate) {
    const gap = distance(player, mate);
    const rescue = mate.hp <= 0;
    if (
      gap > (rescue ? 0.85 : 2.6) ||
      Math.abs(mate.y - player.y) > 0.5 ||
      !clearPath(player.x, player.z, mate.x, mate.z, player.y + 0.6, mate.y + 0.6, view.gate)
    ) {
      const direction = chase(view.gate, player, mate);
      if (!target) {
        input.yaw = Math.atan2(direction.x, -direction.z);
        input.pitch = 0;
      }
      input.sprint = !target && (rescue || gap > 5);
      x = direction.x;
      z = direction.z;
    }
  }
  if (target) {
    const goal = Math.atan2(target.x - player.x, player.z - target.z);
    const delta = Math.atan2(Math.sin(goal - player.yaw), Math.cos(goal - player.yaw));
    input.yaw += Math.max(-0.2, Math.min(0.2, delta));
    input.pitch = Math.atan2(target.y - player.y - 0.34, range);
    input.fire = Math.abs(delta) <= 0.22;
  }
  // Navigate independently of aim. Convert the world heading into local axes.
  input.forward = x * Math.sin(input.yaw) - z * Math.cos(input.yaw);
  input.right = x * Math.cos(input.yaw) + z * Math.sin(input.yaw);
  if (player.gun === 'pistol') {
    input.swap = !player.forge && player.reserve > 0;
  } else {
    input.swap = !player.mag && !player.reserve;
    input.reload = !target && player.mag < 8 && player.reserve > 0;
  }
  return input;
};

export const botPolicies = { 'cinder-cross': partner } as const;
export const botInput = botPolicies['cinder-cross'];
