import type { Gun } from './types';

// Shared by the armory and combat. Temporary perks and map buffs apply afterwards.
export function shotPower(g: Gun, swarm: boolean, forged: boolean, burst: boolean) {
  return g.damage * (swarm ? 1.24 : 1) * (forged ? 1.38 : 1) * (burst ? 0.52 : 1);
}
export function triggerRate(g: Gun, swarm: boolean) {
  return g.rate * (swarm ? 1.18 : 1);
}
export function reloadSeconds(g: Gun, swarm: boolean, forged: boolean) {
  return g.reload * (swarm ? 0.7 : 1) * (forged ? 0.82 : 1);
}
