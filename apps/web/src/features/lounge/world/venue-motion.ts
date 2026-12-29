import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Matrix4,
} from 'three';
import { Masonry } from './venue-architecture';

type Point = [number, number, number];
type Pose = (matrix: Matrix4, seconds: number, active: boolean) => void;
type Part = { pivot: Point; pose: Pose; start: number; end: number };
export type VenueUpdate = (seconds: number, still: boolean, active: boolean) => void;

/**
 * Keep a moving prop in the indexed mesh that owns its taps. Author the moving
 * parts together at the end of the batch, so a pennant never uploads the room.
 * Bind only the animated rest positions, leaving the construction data behind.
 */
export class KineticSet extends Masonry {
  private offset = 0;
  private translation: Point = [0, 0, 0];
  private triangles = 0;

  get faceCount() {
    return this.triangles;
  }

  // Batch static models in local coordinates, while retaining each station's
  // triangle range for ray-picking. Animation pivots share the same offset.
  place(origin: Point, build: () => void) {
    const prior = this.translation;
    this.translation = origin;
    build();
    this.translation = prior;
  }

  private world([x, y, z]: Point): Point {
    return [x + this.translation[0], y + this.translation[1], z + this.translation[2]];
  }

  private readonly parts: Part[] = [];

  override add(geometry: BufferGeometry, paint: string, at: Point, tip?: string) {
    super.add(geometry, paint, this.world(at), tip);
    this.triangles += geometry.index!.count / 3;
    this.offset += geometry.getAttribute('position').count * 3;
  }

  part(pivot: Point, build: () => void, pose: Pose) {
    const start = this.offset;
    build();
    this.parts.push({ start, end: this.offset, pivot: this.world(pivot), pose });
  }

  assemble(updates: VenueUpdate[]) {
    const geometry = this.bake();
    if (this.parts.length) {
      const position = geometry.getAttribute('position');
      if (!(position instanceof BufferAttribute)) throw new Error('Expected packed XYZ positions');
      updates.push(bind(position, this.parts));
      // Keep broad-phase ray and frustum checks conservative at the top of
      // a flip. The final triangle test still uses the exact posed surface.
      geometry.computeBoundingSphere();
      geometry.boundingSphere!.radius += 1.6;
    }
    return geometry;
  }
}

function bind(position: BufferAttribute, parts: Part[]): VenueUpdate {
  position.setUsage(DynamicDrawUsage);
  const start = parts[0].start;
  const end = parts[parts.length - 1].end;
  const rest = position.array.slice(start, end);
  const range = { start, count: end - start };
  const matrix = new Matrix4();
  let prior = -2;
  let wasActive = false;

  return (seconds, still, active) => {
    const frame = still ? -1 : Math.floor(seconds * 30);
    if (frame === prior && active === wasActive) return;
    prior = frame;
    wasActive = active;
    const time = still ? 0 : frame / 30;
    const out = position.array;
    for (const part of parts) {
      part.pose(matrix.identity(), time, active);
      const m = matrix.elements;
      const [px, py, pz] = part.pivot;
      for (let i = part.start; i < part.end; i += 3) {
        const j = i - start;
        const x = rest[j] - px;
        const y = rest[j + 1] - py;
        const z = rest[j + 2] - pz;
        out[i] = px + m[0] * x + m[4] * y + m[8] * z + m[12];
        out[i + 1] = py + m[1] * x + m[5] * y + m[9] * z + m[13];
        out[i + 2] = pz + m[2] * x + m[6] * y + m[10] * z + m[14];
      }
    }
    // The renderer only consumes ranges for visible meshes. Replace the
    // previous request when a station stays off screen for several frames.
    position.clearUpdateRanges();
    position.updateRanges.push(range);
    position.needsUpdate = true;
  };
}

const turn = Math.PI * 2;

/** One tongue of fire: a teardrop that curls as it rises. Its foot is at the origin. */
function tongue(radius: number, height: number, curl: number) {
  const sides = 6;
  const xyz: number[] = [];
  const index: number[] = [];
  const rings = [
    [0, 0.5],
    [0.17, 1],
    [0.4, 0.86],
    [0.66, 0.46],
    [0.87, 0.17],
    [1, 0.01],
  ];
  for (const [j, [up, wide]] of rings.entries())
    for (let i = 0; i < sides; i++) {
      const a = (turn * i) / sides + up * 1.3;
      const bend = radius * 0.75 * up * up;
      xyz.push(
        radius * wide * Math.sin(a) + bend * Math.sin(curl),
        up * height,
        radius * wide * Math.cos(a) + bend * Math.cos(curl),
      );
      if (!j) continue;
      const at = j * sides + i;
      const next = j * sides + ((i + 1) % sides);
      index.push(at - sides, next - sides, at, at, next - sides, next);
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** A fire that leans and licks: long orange tongues round a short bright heart. */
export function flames(m: KineticSet, [x, y, z]: Point, radius: number, height: number) {
  for (let i = 0; i < 7; i++) {
    const heart = i > 3;
    const a = (turn * i) / (heart ? 3 : 4) + (heart ? 0.7 : 0);
    const out = radius * (heart ? 0.2 : 0.42);
    const foot: Point = [x + out * Math.sin(a), y, z + out * Math.cos(a)];
    const tall = height * (heart ? 0.62 : 0.84 + 0.16 * Math.cos(i * 2.2));
    m.part(
      foot,
      () =>
        m.add(
          tongue(radius * (heart ? 0.3 : 0.4), tall, a + 2),
          heart ? '#fff3b8' : '#ffc24a',
          foot,
          heart ? '#ffb02e' : '#f2501d',
        ),
      (matrix, t, active) => {
        const lick = 0.16 * Math.sin(t * 7.3 + i * 1.9) + 0.1 * Math.sin(t * 11.9 + i * 4.1);
        matrix.makeScale(1 + lick * 0.3, 1 + lick + (active ? 0.32 : 0), 1 - lick * 0.3);
        // The foot stays on the coals while the tip sways.
        matrix.elements[4] = 0.17 * Math.sin(t * 3.1 + i * 1.3);
        matrix.elements[6] = 0.12 * Math.sin(t * 2.6 + i * 2.3);
      },
    );
  }
}

// Each ember shrinks into the air before its next pass. The kettle's
// plumes expand at the mouth and drift more slowly across the awning.
export function wisps(m: KineticSet, origin: Point, steam: boolean) {
  for (let i = 0; i < 6; i++) {
    const r = steam ? 0.085 : 0.045;
    const tint = steam ? '#ffedcd' : i % 2 ? '#ffc34e' : '#ff8050';
    m.part(
      origin,
      () => m.oval(tint, origin, [r, r * 1.25, r], 0, 0, 6),
      (matrix, t) => {
        const u = (t * (steam ? 0.52 : 0.84) + i / 6) % 1;
        const size = Math.max(0.01, Math.sin(u * Math.PI) * (steam ? 1.4 : 1));
        const drift = Math.sin(i * 2.4 + t * 2) * u;
        matrix
          .makeScale(size, size, size)
          .setPosition(
            u * (steam ? -0.54 : 0.16) + drift * 0.15,
            u * 1.11,
            (steam ? 0 : 0.14 * Math.cos(i)) + u * 0.13,
          );
      },
    );
  }
}

// An attract loop, entirely inside the table. One short rebound off each
// end, with the shadow landing at precisely the same point as the ball.
export function pong(m: KineticSet) {
  const court: Point = [0, 1.197, 0];
  for (const shadow of [true, false]) {
    m.part(
      court,
      () =>
        m.oval(
          shadow ? '#7a3d2d' : '#fff4c9',
          court,
          shadow ? [0.115, 0.007, 0.089] : [0.103, 0.103, 0.103],
          0,
          0,
          8,
        ),
      (matrix, t) => {
        const flight = t / 1.16;
        const a = flight % 1;
        const side = flight % 2 < 1 ? 1 : -1;
        const h = 4 * a * (1 - a);
        const k = shadow ? 1 - 0.46 * h : 1;
        matrix
          .makeScale(k, k, k)
          .setPosition(
            side * (2 * a - 1) * 0.87,
            shadow ? 0 : 0.1 + 1.1 * h,
            side * (1 - 2 * a) * 0.49,
          );
      },
    );
  }
}

// One cup turns at a time. Inverted cups rest on their rims, then turn back
// to restore the formation. The pivots are halfway up each cup.
export function cupPose(side: number, index: number): Pose {
  return (matrix, t) => {
    const u = (t + 0.79 + index * 1.74 + (side < 0 ? 0.87 : 0)) % 10.44;
    const arc = Math.min(1, (u % 5.22) / 0.67);
    const flight = 4 * arc * (1 - arc);
    const inverted = u >= 5.22 ? 1 : 0;
    matrix
      .makeRotationX(side * Math.PI * (arc + inverted))
      .setPosition(0, 0.86 * flight, -side * 0.22 * flight);
  };
}

// Pluck individual pennants from the cord on a travelling gust. A house
// cheer or beacon call also changes the static reduced-motion pose.
export function wind(side: number, index: number, lantern: boolean): Pose {
  return (matrix, t, active) => {
    const phase = t * 1.61 - side * index * 0.41;
    const sway = Math.sin(phase) * 0.16 + Math.sin(2.17 * phase) * 0.055;
    if (lantern) matrix.makeRotationZ(sway * 1.3 + (active ? side * 0.36 : 0));
    else matrix.makeRotationX(-0.31 - sway - (active ? 0.53 : 0));
  };
}

export function levels(m: KineticSet, palace: boolean) {
  const accent = palace ? '#ffa84c' : '#56dac9';
  const base = palace ? '#49bfae' : '#f78263';
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.24;
    m.part(
      [x, 0.74, 0.75],
      () => {
        m.box(i % 2 ? accent : base, x, 1.013, 0.745, 0.129, 0.546, 0.028);
        m.box('#fff2be', x, 1.35, 0.745, 0.13, 0.062, 0.028);
      },
      (matrix, t, active) => {
        const beat = t * turn * (palace ? 1.92 : 2.17);
        const crest = 0.45 + 0.28 * Math.cos(beat - i * 0.32) + 0.13 * Math.sin(i * 2.61 + t * 4.8);
        matrix.makeScale(1, crest + 0.17 + (active ? 0.21 : 0), 1);
      },
    );
  }
}

export function performer(m: KineticSet, palace: boolean) {
  const skin = '#e39b5b';
  const suit = palace ? '#225162' : '#692d47';
  const brass = '#ffc16f';
  const iron = '#201831';
  const frequency = turn * (palace ? 1.92 : 2.17);
  m.oval(suit, [0, 1.74, -0.31], [0.4, 0.5, 0.31]);
  m.part(
    [0, 2.06, -0.31],
    () => {
      m.oval(skin, [0, 2.26, -0.306], [0.26, 0.32, 0.237]);
      m.oval(iron, [0, 2.47, -0.36], [0.3, 0.205, 0.285]);
      m.oval(iron, [0, 2.3, -0.091], [0.232, 0.063, 0.051]);
      for (const side of [-1, 1]) {
        m.oval(brass, [side * 0.27, 2.31, -0.32], [0.077, 0.17, 0.166]);
        m.branch(brass, [side * 0.284, 2.36, -0.342], [side * 0.19, 2.624, -0.342], 0.038, 0.035);
      }
      m.branch(brass, [-0.19, 2.624, -0.342], [0.19, 2.624, -0.342], 0.04, 0.04);
    },
    (matrix, t) => {
      const beat = t * frequency;
      matrix
        .makeRotationX(0.16 * Math.cos(beat))
        .setPosition(0.05 * Math.sin(beat / 2), 0.075 * Math.sin(beat), 0);
    },
  );
  for (const side of [-1, 1]) {
    const elbow: Point = [side * 0.51, 1.96, -0.13];
    m.branch(suit, [side * 0.27, 1.95, -0.22], elbow, 0.124, 0.093);
    m.part(
      elbow,
      () => {
        m.branch(skin, elbow, [side * 0.56, 1.81, 0.21], 0.088, 0.078);
        m.oval(brass, [side * 0.56, 1.84, 0.15], [0.091, 0.09, 0.05], 0, 0.37, 6);
        m.oval(skin, [side * 0.59, 1.794, 0.27], [0.109, 0.073, 0.112]);
      },
      (matrix, t, active) => {
        const phrase = Math.sin((t * frequency) / 4 + (side * Math.PI) / 2);
        if (side === 1) matrix.makeRotationX(-(active ? 1.73 : 0.95) * Math.max(0, phrase) ** 3);
        else matrix.makeRotationY(0.42 * phrase);
      },
    );
  }
}

// A slow practice bank along the left rail. The pale patch on a coloured
// ball rotates by distance / radius. Keep the rack and cue stick stationary.
export function bankShot(m: KineticSet) {
  const origin: Point = [-0.85, 1.27, -0.35];
  const roll: Pose = (matrix, t) => {
    const travel = (t / 2.3) % 2;
    const u = travel > 1 ? 2 - travel : travel;
    // Ease at the cushion, with a small velocity step on the rebound.
    const x = 2.34 * (u - (0.19 * Math.sin(u * turn)) / turn) - 1.15;
    matrix.makeRotationZ(-x / 0.1).setPosition(x, 0, 0);
  };
  m.part(
    origin,
    () => {
      m.oval('#f2c466', origin, [0.1, 0.1, 0.1]);
      m.oval('#fff6da', [-0.85, 1.362, -0.35], [0.055, 0.014, 0.055], 0, 0, 6);
    },
    roll,
  );
}

// Staggered flights land inside the face. A damped oscillation is pivoted
// at each point so the brass shafts settle without sliding in the board.
export function darts(m: KineticSet) {
  for (const [i, [x, y]] of [
    [-0.47, 2.49],
    [0.51, 1.47],
    [0.039, 1.86],
  ].entries()) {
    const point: Point = [x, y, 0.42];
    const fletching = ['#ffbf53', '#81cecc', '#f36f50'][i];
    m.part(
      point,
      () => {
        m.branch('#ffebc2', point, [x, y + 0.11, 0.87], 0.018, 0.031);
        m.box(fletching, x, y + 0.15, 0.935, 0.18, 0.026, 0.169);
        m.box(fletching, x, y + 0.15, 0.935, 0.027, 0.19, 0.169);
      },
      (matrix, t) => {
        const age = (t + 1.25 + i * 2.3) % 6.9;
        const approach = Math.max(0, (0.22 - age) / 0.22);
        const wobble = Math.sin(36 * age) * Math.exp(-6 * age);
        const size = age < 0.14 ? age / 0.14 : Math.min(1, (6.9 - age) / 0.23);
        matrix
          .makeRotationX(0.21 * wobble)
          .multiplyScalar(size)
          .setPosition(0, 0.22 * approach, 0.61 * approach);
      },
    );
  }
}
