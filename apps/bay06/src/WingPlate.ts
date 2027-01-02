import * as T from 'three';
import { shellParts } from './WingBacking';

type Contact = { y: number; dx: number; dz: number };
export type DeckSeat = {
  x: number;
  y: number;
  feet: number;
  adjusted: boolean;
  left: Contact;
  right: Contact;
  footprint?: boolean;
};

export function plateAngle(pad?: Contact): [number, number, number] {
  const rx = -Math.atan(pad?.dz ?? 0);
  return [rx, 0, Math.atan((pad?.dx ?? 0) * Math.cos(rx))];
}

// Index only the portion of the shell that can carry both upright feet.
// A cell stores candidate triangles, not an interpolated height map. Each
// probe still needs to hit solid material at its actual rotated position.
type Parts = ReturnType<typeof shellParts>;
const cell = 0.065;
function buildIndex(parts: Parts, target: number) {
  const bins = new Map<number, number[]>();
  const low = target - 1.0,
    high = target + 0.68;
  const col = (x: number) => Math.floor((x - low) / cell);
  const row = (z: number) => Math.floor(z / cell);
  for (let part = 0; part < parts.length; part++) {
    const { position: p, index } = parts[part];
    const idx = index?.array;
    const count = idx?.length ?? p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = idx?.[i] ?? i,
        b = idx?.[i + 1] ?? i + 1,
        c = idx?.[i + 2] ?? i + 2;
      const x0 = Math.max(low, Math.min(p.getX(a), p.getX(b), p.getX(c)));
      const x1 = Math.min(high, Math.max(p.getX(a), p.getX(b), p.getX(c)));
      if (x1 < x0) continue;
      const z0 = Math.max(-1.1, Math.min(p.getZ(a), p.getZ(b), p.getZ(c)));
      const z1 = Math.min(1.1, Math.max(p.getZ(a), p.getZ(b), p.getZ(c)));
      if (z1 < z0) continue;
      for (let x = col(x0); x <= col(x1); x++)
        for (let z = row(z0); z <= row(z1); z++) {
          const k = x + z * 64;
          const list = bins.get(k);
          if (list) list.push(part, i);
          else bins.set(k, [part, i]);
        }
    }
  }
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const hit = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  return (x: number, z: number) => {
    const list = bins.get(col(x) + row(z) * 64);
    if (!list || x < low || x > high || Math.abs(z) > 1.1) return NaN;
    let top = -Infinity,
      solid = false;
    ray.origin.set(x, 10, z);
    for (let j = 0; j < list.length; j += 2) {
      const { position: p, index, backing } = parts[list[j]],
        i = list[j + 1],
        idx = index?.array;
      a.fromBufferAttribute(p, idx?.[i] ?? i);
      b.fromBufferAttribute(p, idx?.[i + 1] ?? i + 1);
      c.fromBufferAttribute(p, idx?.[i + 2] ?? i + 2);
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
      if (hit.y > top) {
        top = hit.y;
        solid = !!backing;
      }
    }
    return solid ? top : NaN;
  };
}

const previous = new WeakMap<
  T.Group,
  { parts: Parts; target: number; sample: ReturnType<typeof buildIndex> }
>();
function probe(parent: T.Group, target: number) {
  const parts = shellParts(parent);
  const cached = previous.get(parent);
  if (
    cached?.target === target &&
    parts.length === cached.parts.length &&
    parts.every((p, i) => {
      const old = cached.parts[i];
      return (
        p.position === old.position &&
        p.index === old.index &&
        p.backing === old.backing &&
        p.version === old.version &&
        p.indexVersion === old.indexVersion
      );
    })
  )
    return cached.sample;
  const sample = buildIndex(parts, target);
  previous.set(parent, { parts, target, sample });
  return sample;
}

// Match the 155 × 81 mm plate in hardware.rearWing. Include the bolt
// stations, corners and centre. Six mm leaves at least 3 mm of the 36 mm
// plate above the skin, given the 9 mm embed at its centre.
function backed(sample: ReturnType<typeof buildIndex>, x: number, z: number, pad: Contact) {
  const angle = new T.Euler(...plateAngle(pad));
  const at = new T.Vector3();
  for (const u of [-0.0775, 0.0775, 0, -0.055, 0.055, -0.028, 0.028]) {
    for (const v of [0, -0.0405, 0.0405]) {
      at.set(u, 0, v).applyEuler(angle);
      const y = sample(x + at.x, z + at.z);
      if (!(Math.abs(y - (pad.y + at.y)) <= 0.006)) return false;
    }
  }
  return true;
}

export function fitPlates(
  parent: T.Group,
  target: number,
  nominal: number,
  seat: DeckSeat,
): DeckSeat {
  const sample = probe(parent, target);
  if (
    backed(sample, seat.x, -seat.feet, seat.left) &&
    backed(sample, seat.x, seat.feet, seat.right)
  )
    return { ...seat, footprint: true };
  // The centreline can sit on a trim edge, lamp, recessed channel or even
  // the underside of a rear window. Search nearby on the same deck only.
  function pad(x: number, z: number) {
    const y = sample(x, z);
    if (!(Math.abs(y - seat.y) <= 0.105)) return;
    const dx = (sample(x + 0.028, z) - sample(x - 0.028, z)) / 0.056;
    const dz = (sample(x, z + 0.024) - sample(x, z - 0.024)) / 0.048;
    if (!(Math.abs(dx) <= 0.52 && Math.abs(dz) <= 0.45)) return;
    const contact = { y, dx, dz };
    if (backed(sample, x, z, contact)) return contact;
  }
  let best: DeckSeat | undefined;
  let cost = Infinity;
  for (let i = 0; i <= 30; i++) {
    const delta = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.016;
    if (Math.abs(delta) >= cost) break;
    const x = seat.x + delta;
    for (let j = 0; j <= 16; j++) {
      const feet = seat.feet + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * 0.016;
      if (feet < nominal * 0.8 - 1e-6 || feet > nominal * 1.2 + 1e-6) continue;
      const distance = Math.abs(delta) + 1.2 * Math.abs(feet - seat.feet);
      if (distance >= cost) break;
      const left = pad(x, -feet);
      if (!left) continue;
      const right = pad(x, feet);
      if (!right || Math.abs(left.y - right.y) > 0.033) continue;
      const score =
        distance + Math.abs(left.y - right.y) + 0.05 * (Math.abs(left.dx) + Math.abs(right.dx));
      if (score >= cost) continue;
      cost = score;
      best = {
        x,
        y: Math.max(left.y, right.y),
        feet,
        left,
        right,
        adjusted: true,
        footprint: true,
      };
    }
  }
  return best ?? { ...seat, footprint: false };
}
