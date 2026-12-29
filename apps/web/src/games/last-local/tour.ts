import { maps, arcadeMaps } from './maps';
import { bossFor } from './bosses';
import { createArena } from './simulation';
import { streets } from './street-push';
import { choose, decision, type Choice } from './survival';
import { added } from './upgrades';
import type { SimState } from './sim-model';

export const tourStops = 3;
export const newMaps = maps.slice(maps.findIndex((a) => a.id === 'charminar'));

// Start anywhere and visit two of the new arenas. Avoid repeating bosses.
export function itinerary(origin: string) {
  const first = arcadeMaps.find((a) => a.id === origin && a.id !== 'field') ?? newMaps[0];
  const route = [first];
  const offset = first.overhead
    ? 0
    : newMaps.includes(first)
      ? newMaps.indexOf(first) + 1
      : maps.indexOf(first);
  for (let i = 0; i < newMaps.length && route.length < tourStops; i++) {
    const a = newMaps[(i + offset) % newMaps.length];
    if (route.every((b) => bossFor(a).name !== bossFor(b).name && a.location !== b.location))
      route.push(a);
  }
  return route;
}

// Keep the state reference held by the paused playfield. Only run-wide
// progress crosses the border. Each arena has its own clock, shop and power.
export function resolveChoice(s: SimState, choice: Choice) {
  const trip = s.tour;
  if (!trip || choice !== 'continue') return choose(s, choice);
  if (decision(s)?.kind !== 'exit' || trip.stage >= tourStops) return false;
  const next = itinerary(trip.origin)[trip.stage];
  const slot = s.forging ?? s.player.primary;
  if (!slot || !next || !choose(s, choice)) return false;
  const arrived = createArena(next, slot.gun, s.seed, s.swarm, s.siege);
  arrived.tour = { ...trip, stage: trip.stage + 1, elapsed: trip.elapsed + s.time };
  // Set either way. The state below is merged, so an old set of gates would survive the trip.
  arrived.streets = trip.modern && next.street ? streets() : undefined;
  arrived.wave = s.wave;
  arrived.intermission = 3.5;
  arrived.special.spent = arrived.kills = s.kills;
  arrived.run = { ...s.run, streak: 0, lastKillAt: -10 };
  const p = arrived.player;
  p.hp = p.maxHp = 100 + added(s, 'health');
  p.scrap = s.player.scrap;
  p.dashPeriod = s.player.dashPeriod;
  // Collected primaries stay with the operator, including any forged slots.
  // Only the selected gun receives the regular travel refill.
  if (s.player.stowed) {
    p.stowed = s.player.stowed;
    p.autoGuns = s.player.autoGuns;
    p.autoAmmo = s.player.autoAmmo;
  }
  // Boss clearance completes an outstanding, paid forge order.
  if (s.forging) arrived.run.forged++;
  p.primary!.upgraded = slot.upgraded || !!s.forging;
  Object.assign(s, arrived);
  return true;
}
