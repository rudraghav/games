// The dhaba as the rules see it: walls, solid furniture, openings, and where a body can stand.
// x runs right, z runs towards the back of the room, y is up. Metres and seconds.

export type Vec3 = [x: number, y: number, z: number];
export type FloorPoint = [x: number, z: number];
export type FloorSpot = { x: number; z: number };

/** The floor a body can walk on. */
export const ROOM = { x0: -4, x1: 4, z0: -4.28, z1: 5.4 };

/** The wall planes. The two side walls mirror each other. */
export const WALL = { front: -4.4, back: 5.5, side: 4.1 };

export type Box = readonly [x0: number, x1: number, z0: number, z1: number, height: number];

/** Solid furniture. */
export const BOXES: readonly Box[] = [
  [-4, -2.48, -2.87, -2.13, 1],
  [-1.2, 1.2, 1.1, 1.95, 0.95],
  [2.5, 3.75, 3.5, 4.35, 0.8],
];

/** Where ammunition is sold. */
export const COUNTER = { x: -3.2, z: -2.5 };

export type EntryId = 'window' | 'door' | 'side' | 'hatch';
export type EntryWall = 'front' | 'side' | 'back';

/** One zombie-wide way through an opening: a spot outside and the spot it lands on inside. */
export type Lane = {
  readonly ox: number;
  readonly oz: number;
  readonly ix: number;
  readonly iz: number;
};

export type Entry = {
  readonly id: EntryId;
  readonly name: string;
  readonly wall: EntryWall;
  /** The opening in its wall. */
  readonly hole: readonly [along0: number, along1: number, y0: number, y1: number];
  /** Height to climb over; 0 for a doorway. */
  readonly sill: number;
  /** Boards when fully repaired. */
  readonly full: number;
  readonly lanes: readonly Lane[];
};

const lane = (ox: number, oz: number, ix: number, iz: number): Lane => ({ ox, oz, ix, iz });

export const ENTRIES: readonly Entry[] = [
  {
    id: 'window',
    name: 'front window',
    wall: 'front',
    hole: [-2.55, 0.85, 0.92, 2.3],
    sill: 0.92,
    full: 5,
    lanes: [-1.95, -0.85, 0.28].map((x) => lane(x, -4.98, x, -3.75)),
  },
  {
    id: 'door',
    name: 'front door',
    wall: 'front',
    hole: [1.55, 2.75, 0, 2.2],
    sill: 0,
    full: 4,
    lanes: [lane(2.15, -5.0, 2.15, -3.7)],
  },
  {
    id: 'side',
    name: 'side window',
    wall: 'side',
    hole: [-0.1, 1.3, 0.92, 2.15],
    sill: 0.92,
    full: 4,
    lanes: [lane(4.72, 0.6, 3.42, 0.6)],
  },
  {
    id: 'hatch',
    name: 'kitchen hatch',
    wall: 'back',
    hole: [-2.6, -1.2, 0.92, 2.1],
    sill: 0.92,
    full: 4,
    lanes: [lane(-1.9, 6.1, -1.9, 4.8)],
  },
];

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Would a body of this radius overlap any furniture here? */
export function blocked(x: number, z: number, radius: number) {
  for (const [x0, x1, z0, z1] of BOXES) {
    const dx = x - clamp(x, x0, x1);
    const dz = z - clamp(z, z0, z1);
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/** Push a body out of the furniture and back inside the walls. */
export function settle(body: FloorSpot, radius: number) {
  for (const [x0, x1, z0, z1] of BOXES) {
    const nearestX = clamp(body.x, x0, x1);
    const nearestZ = clamp(body.z, z0, z1);
    const dx = body.x - nearestX;
    const dz = body.z - nearestZ;
    const distance = Math.hypot(dx, dz);
    if (distance >= radius) continue;
    if (distance > 1e-6) {
      body.x = nearestX + (dx / distance) * radius;
      body.z = nearestZ + (dz / distance) * radius;
      continue;
    }
    // The centre is inside the box, so leave through the closest side.
    const sides = [
      { depth: body.x - x0, outX: -1, outZ: 0 },
      { depth: x1 - body.x, outX: 1, outZ: 0 },
      { depth: body.z - z0, outX: 0, outZ: -1 },
      { depth: z1 - body.z, outX: 0, outZ: 1 },
    ];
    const exit = sides.sort((a, b) => a.depth - b.depth)[0];
    body.x += exit.outX * (exit.depth + radius);
    body.z += exit.outZ * (exit.depth + radius);
  }
  body.x = clamp(body.x, ROOM.x0 + radius, ROOM.x1 - radius);
  body.z = clamp(body.z, ROOM.z0 + radius, ROOM.z1 - radius);
}

/** Can a body of this radius walk straight from a to b? */
export function clearWalk(ax: number, az: number, bx: number, bz: number, radius: number) {
  const samples = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
  for (let i = 1; i < samples; i++) {
    const x = ax + ((bx - ax) * i) / samples;
    const z = az + ((bz - az) * i) / samples;
    if (blocked(x, z, radius)) return false;
  }
  return true;
}
