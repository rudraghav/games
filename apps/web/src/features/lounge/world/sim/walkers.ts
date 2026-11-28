import { between, pick, seeded, type Random } from './random';
import type { Point, Zone } from './layout';
import { buildGrid, findPath, randomFreePoint, type NavGrid } from './navigation';

/** Walking pace of simulated people, in world units a second. */
export const WALK_SPEED = 1.5;
/** Fixed simulation step: the same seed and the same number of steps give the same room. */
export const SIM_STEP = 1 / 30;

const firstNames = [
  'Aarav', 'Leila', 'Kofi', 'Mina', 'Tomás', 'Yuki', 'Priya', 'Omar', 'Sofia', 'Daniel',
  'Ananya', 'Farid', 'Chloé', 'Ravi', 'Nadia', 'Jonas', 'Amara', 'Kenji', 'Zara', 'Mateo',
  'Ishaan', 'Roya', 'Lucas', 'Meera', 'Hassan', 'Elif', 'Noah', 'Aisha', 'Arjun', 'Shirin',
  'Kai', 'Lina', 'Vikram', 'Darya', 'Felix', 'Nia', 'Rohan', 'Parisa', 'Emil', 'Tara',
  'Sami', 'Ines', 'Dev', 'Golnar', 'Theo', 'Asha', 'Bilal', 'Maya', 'Cyrus', 'Hana',
];
const lastInitials = 'ABCDEFGHJKLMNPRSTVW';
const frames = ['frame-gold', 'frame-laurel', 'frame-flame', 'frame-confetti', 'frame-crown'];
const lines = [
  'Anyone for Uno?',
  'Good game!',
  'One more round?',
  'This tea is perfect',
  'Saving you a seat',
  'Who is dealing?',
  'Hi all',
  'Back in a minute',
];

export interface Walker {
  id: string;
  name: string;
  /** Avatar colour index, as `Avatar`'s `seed`. */
  avatar: number;
  /** Index into the portrait strip, or null for initials. */
  picture: number | null;
  frame: string | null;
  x: number;
  z: number;
  state: 'walking' | 'sitting' | 'idle';
  path: Point[];
  timer: number;
  /** The seat this walker holds or is walking to: `${tableId}:${index}`. */
  seat: string | null;
  sayIn: number;
}

export interface Simulation {
  zone: Zone;
  grid: NavGrid;
  random: Random;
  walkers: Walker[];
  /** Seat key → walker id. */
  seats: Map<string, string>;
  steps: number;
}

export interface SimEvent {
  kind: 'say';
  id: string;
  text: string;
}

export function createSimulation(zone: Zone, seed: number, count: number, grid = buildGrid(zone)): Simulation {
  const random = seeded(seed);
  const walkers: Walker[] = Array.from({ length: count }, (_, index) => {
    const point = randomFreePoint(grid, random);
    const round = Math.floor(index / firstNames.length);
    const name = `${firstNames[index % firstNames.length]} ${pick(random, [...lastInitials])}.${round ? ` ${round + 1}` : ''}`;
    return {
      id: `sim-${index}`,
      name,
      avatar: Math.floor(random() * 8),
      picture: random() < 0.18 ? Math.floor(random() * 6) : null,
      frame: random() < 0.35 ? pick(random, frames) : null,
      x: point.x,
      z: point.z,
      state: 'idle',
      path: [],
      timer: between(random, 0, 3),
      seat: null,
      sayIn: between(random, 6, 40),
    };
  });
  return { zone, grid, random, walkers, seats: new Map(), steps: 0 };
}

function freeSeats(sim: Simulation) {
  const free: { key: string; point: Point }[] = [];
  for (const table of sim.zone.tables) {
    table.seats.forEach((point, index) => {
      const key = `${table.id}:${index}`;
      if (!sim.seats.has(key)) free.push({ key, point });
    });
  }
  return free;
}

function decide(sim: Simulation, walker: Walker) {
  const { random } = sim;
  if (walker.seat) {
    sim.seats.delete(walker.seat);
    walker.seat = null;
  }
  const seats = freeSeats(sim);
  if (seats.length && random() < 0.5) {
    const seat = pick(random, seats);
    sim.seats.set(seat.key, walker.id);
    walker.seat = seat.key;
    walker.path = findPath(sim.grid, walker, seat.point);
    // If the cushion's own cell is not walkable, the last leg goes straight to it.
    const last = walker.path[walker.path.length - 1];
    if (last && (last.x !== seat.point.x || last.z !== seat.point.z)) walker.path.push(seat.point);
  } else {
    walker.path = findPath(sim.grid, walker, randomFreePoint(sim.grid, random));
  }
  walker.state = walker.path.length ? 'walking' : 'idle';
  walker.timer = between(random, 1, 3);
}

/** Advance every walker by one fixed step. Returns what they said during it. */
export function stepSimulation(sim: Simulation, dt = SIM_STEP): SimEvent[] {
  const events: SimEvent[] = [];
  sim.steps += 1;
  for (const walker of sim.walkers) {
    walker.sayIn -= dt;
    if (walker.sayIn <= 0) {
      walker.sayIn = between(sim.random, 25, 70);
      events.push({ kind: 'say', id: walker.id, text: pick(sim.random, lines) });
    }
    if (walker.state === 'walking') {
      let budget = WALK_SPEED * dt;
      while (budget > 0 && walker.path.length) {
        const next = walker.path[0];
        const dx = next.x - walker.x;
        const dz = next.z - walker.z;
        const distance = Math.hypot(dx, dz);
        if (distance <= budget) {
          walker.x = next.x;
          walker.z = next.z;
          walker.path.shift();
          budget -= distance;
        } else {
          walker.x += (dx / distance) * budget;
          walker.z += (dz / distance) * budget;
          budget = 0;
        }
      }
      if (!walker.path.length) {
        walker.state = walker.seat ? 'sitting' : 'idle';
        walker.timer = walker.seat ? between(sim.random, 10, 30) : between(sim.random, 1.5, 6);
      }
    } else {
      walker.timer -= dt;
      if (walker.timer <= 0) decide(sim, walker);
    }
  }
  return events;
}

/** How many people sit (or are on their way to sit) at a table. */
export function seatedAt(sim: Simulation, tableId: string) {
  let count = 0;
  for (const [key, id] of sim.seats) {
    if (!key.startsWith(`${tableId}:`)) continue;
    const walker = sim.walkers.find((entry) => entry.id === id);
    if (walker?.state === 'sitting') count += 1;
  }
  return count;
}
