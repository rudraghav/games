import * as T from 'three';
import { pickup } from './TruckSpecs';
import { adapterContact, obstructed, raceWingSpacing } from './WingBacking';
import { isStockSurface, stockCoordinates } from './Replace';
import { hasRaceMast, mastContact } from './RaceWingMast';
import { fitPlates, plateAngle, type DeckSeat as Seat } from './WingPlate';

type Contact = Seat['left'];

// Probe matching pairs on the closed shell, independently of the live boot
// pivot. An indexed triangle can cover both pads with no vertices near them.
export function deckContact(
  parent: T.Group,
  target: number,
  deck: number,
  feet: number,
  roof?: { height: number; type: string },
) {
  // Preserve existing mounts wherever their intended spacing fits. On shorter
  // boots, try intermediate rows and up to 20% symmetric movement per foot.
  const seat = scan(parent, target, deck, feet, false) ?? scan(parent, target, deck, feet, true);
  if (seat || !roof) return seat;
  const high = ['SUV', 'Wagon', 'Hatchback', 'Van'].includes(roof.type);
  if (high) {
    // Some importers measure the rear deck below a vertical tailgate. A
    // roof-edge spoiler needs two continuous landing pads above the glass.
    const top = scan(parent, target - 0.104, roof.height * 0.94, feet, true, roof.height * 0.855);
    if (top) return top;
  }
  // Short tailgate caps and sloping hatches can fall between sample rows.
  // Probe a finer grid, keeping the same 64 mm of backing at both feet.
  // Some rear panels are separate pieces of moulded or metallic trim.
  parent.updateWorldMatrix(true, true);
  const pose = parent.matrixWorld.clone().invert();
  if (high) {
    const top = scan(
      parent,
      target - 0.15,
      roof.height * 0.94,
      feet,
      true,
      roof.height * 0.855,
      pose,
    );
    if (top) return top;
  }
  if (roof.type === 'Truck') {
    // Look for the bed rail, excluding the floor and bumper step.
    return scan(parent, target, roof.height * 0.66, feet, true, roof.height * 0.5, pose);
  }
  return scan(parent, target, deck, feet, true, Math.max(deck * 0.75, roof.height * 0.46), pose);
}

function scan(
  parent: T.Group,
  target: number,
  deck: number,
  nominal: number,
  adjusted: boolean,
  minHeight = deck * 0.66,
  pose?: T.Matrix4,
) {
  const step = pose ? 0.016 : 0.032;
  const first = pose ? -31 : adjusted ? -13 : -7;
  const last = pose ? 16 : adjusted ? 6 : 7;
  const widths = pose
    ? [1, 0.95, 1.05, 0.9, 1.1, 0.85, 1.15, 0.8, 1.2]
    : adjusted
      ? [1, 0.9, 1.1, 0.8, 1.2]
      : [1];
  const rows = Array.from({ length: last - first + 1 }, (_, i) => ({
    x: target + (first + i) * step,
    pairs: widths.map((factor) => ({
      feet: nominal * factor,
      left: { y: -Infinity, dx: 0, dz: 0 },
      right: { y: -Infinity, dx: 0, dz: 0 },
    })),
  }));
  const lower = minHeight;
  const upper = deck + 0.302;
  parent.traverse((node) => {
    if (!(node instanceof T.Mesh) || !node.visible) return;
    const shell = /^body/i.test(node.name);
    if (!shell && !(pose && isStockSurface(node.name) && /^(trim|metal)/i.test(node.name))) return;
    const geometry: T.BufferGeometry = node.geometry;
    const pos = shell ? geometry.attributes.localCar : stockCoordinates(node, pose!);
    if (!pos) return;
    const idx = geometry.index?.array;
    const count = idx?.length ?? pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = idx?.[i] ?? i,
        b = idx?.[i + 1] ?? i + 1,
        c = idx?.[i + 2] ?? i + 2;
      const ax = pos.getX(a),
        bx = pos.getX(b),
        cx = pos.getX(c);
      const x0 = Math.min(ax, bx, cx),
        x1 = Math.max(ax, bx, cx);
      if (x1 < rows[0].x || x0 > rows[rows.length - 1].x) continue;
      const az = pos.getZ(a),
        bz = pos.getZ(b),
        cz = pos.getZ(c);
      const z0 = Math.min(az, bz, cz),
        z1 = Math.max(az, bz, cz);
      if (z0 > nominal * 1.2 || z1 < -nominal * 1.2 || (z0 > -nominal * 0.8 && z1 < nominal * 0.8))
        continue;
      const ux = bx - ax,
        uz = bz - az,
        vx = cx - ax,
        vz = cz - az;
      const det = ux * vz - uz * vx;
      if (Math.abs(det) < 1e-10) continue;
      const ay = pos.getY(a),
        uy = pos.getY(b) - ay,
        vy = pos.getY(c) - ay;
      const dx = (uy * vz - vy * uz) / det,
        dz = (ux * vy - vx * uy) / det;
      if (Math.abs(dx) > 0.52 || Math.abs(dz) > 0.45) continue;
      for (const row of rows) {
        if (row.x < x0 || row.x > x1) continue;
        for (const pair of row.pairs) {
          for (const z of [-pair.feet, pair.feet]) {
            if (z < z0 || z > z1) continue;
            const u = ((row.x - ax) * vz - (z - az) * vx) / det;
            const v = ((z - az) * ux - (row.x - ax) * uz) / det;
            if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
            const y = ay + u * uy + v * vy;
            const pad = z < 0 ? pair.left : pair.right;
            if (y > pad.y && y >= lower && y <= upper) Object.assign(pad, { y, dx, dz });
          }
        }
      }
    }
  });
  let best: Seat | undefined;
  let cost = Infinity;
  for (const [rowIndex, { x, pairs }] of rows.entries()) {
    for (const [pairIndex, { feet, left, right }] of pairs.entries()) {
      if (!Number.isFinite(left.y + right.y)) continue;
      const difference = Math.abs(left.y - right.y);
      if (difference > 0.033) continue;
      // Keep original mounting stations on 64 mm centres and use the
      // in-between samples to check the backing under the pad.
      if (!adjusted && (rowIndex + first) % 2) continue;
      {
        // An isolated contact may be a trim strip or the edge of a recess.
        // Require supporting shell on both sides of the pad's centreline.
        const before = rows[rowIndex - 1]?.pairs[pairIndex];
        const after = rows[rowIndex + 1]?.pairs[pairIndex];
        if (!before || !after) continue;
        const stable = (a: Contact, b: Contact, c: Contact, distance = step) =>
          Math.abs(a.y - b.y + b.dx * distance) <= 0.012 &&
          Math.abs(c.y - b.y - b.dx * distance) <= 0.012;
        if (pose) {
          const lo = rows[rowIndex - 2]?.pairs[pairIndex],
            hi = rows[rowIndex + 2]?.pairs[pairIndex];
          if (
            !lo ||
            !hi ||
            !stable(lo.left, left, hi.left, step * 2) ||
            !stable(lo.right, right, hi.right, step * 2)
          )
            continue;
        }
        if (!stable(before.left, left, after.left) || !stable(before.right, right, after.right))
          continue;
      }
      const y = Math.max(left.y, right.y);
      const score =
        Math.abs(x - target) +
        1.3 * Math.abs(feet - nominal) +
        difference +
        0.33 * Math.abs(deck - y) +
        0.11 * Math.max(Math.abs(left.dx), Math.abs(right.dx)) -
        0.45 * y;
      if (score < cost) {
        best = { x, y, feet, adjusted, left, right };
        cost = score;
      }
    }
  }
  return best;
}

// Align a pad's local up axis to the triangle normal. Blend the correction
// out before the top so that the blade stays level across unequal mounts.
export function mountContact(side: number, seat: Seat | undefined, height: number) {
  const pad = seat && (side < 0 ? seat.left : seat.right);
  const offset = pad && seat ? pad.y - seat.y : 0;
  const turn = plateAngle(pad);
  const rotation = new T.Euler(...turn);
  return {
    offset,
    turn,
    bolt(x: number): [number, number, number] {
      const p = new T.Vector3(x, 0.019, 0).applyEuler(rotation);
      return [p.x, p.y + offset, p.z];
    },
    fit(geometry: T.BufferGeometry) {
      if (!pad) return;
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const lift = offset + pos.getX(i) * pad.dx + pos.getZ(i) * pad.dz;
        const influence = 1 - T.MathUtils.smoothstep(y, 0, height);
        pos.setY(i, y + Math.min(height * 0.38, lift) * influence);
      }
      geometry.computeVertexNormals();
    },
  };
}

// The contact test and rendered hardware use the same physical envelope.
export const crossbar = {
  halfDepth: 0.083,
  overhang: 0.024,
  height: 0.038,
  footLength: 0.108,
} as const;
type Bed = { length: number; height: number; width: number; type: string; id?: string };
type RailPair = {
  x: number;
  y: number;
  radius: number;
  padWidth: number;
  splay?: number;
  left: Contact;
  right: Contact;
};
type Surface = {
  position: T.BufferAttribute | T.InterleavedBufferAttribute;
  index: T.BufferAttribute | null;
  structural: boolean;
  version: number;
  indexVersion: number;
};
const bedCache = new WeakMap<T.Group, { size: string; parts: Surface[]; locations: RailPair[] }>();

// A transverse bridge sits on the bed sides, never on an inferred floor or
// the moving tailgate. Keep the player's stand spacing on top of the bridge.
export function railContact(parent: T.Group, info: Bed, feet: number, flatbed = false) {
  if (info.type !== 'Truck' || !(feet > 0 && feet < info.width / 2)) return;
  parent.updateWorldMatrix(true, true);
  const pose = parent.matrixWorld.clone().invert();
  const parts: Surface[] = [];
  parent.traverseVisible((node) => {
    if (!(node instanceof T.Mesh)) return;
    const structural = isStockSurface(node.name) && /^(body|trim|metal)/i.test(node.name);
    if (!structural && !/^(window|glass|chrome|interior|cargo|rack)/i.test(node.name)) return;
    const geometry: T.BufferGeometry = node.geometry;
    const position =
      geometry.attributes.localCar ??
      (geometry.attributes.position && stockCoordinates(node, pose));
    if (!position) return;
    const index = geometry.index;
    parts.push({
      position,
      index,
      structural,
      version: 'data' in position ? position.data.version : position.version,
      indexVersion: index?.version ?? 0,
    });
  });
  if (!parts.length) return;
  // The span slider changes foot spacing but not the bed. Discard cached
  // samples when a stock buffer, trim pose, or visible panel changes.
  const size = [info.id, info.length, info.width, info.height, flatbed].join('/');
  let cache = bedCache.get(parent);
  if (
    !cache ||
    cache.size !== size ||
    cache.parts.length !== parts.length ||
    parts.some((p, i) => {
      const prev = cache!.parts[i];
      return (
        p.position !== prev.position ||
        p.index !== prev.index ||
        p.structural !== prev.structural ||
        p.version !== prev.version ||
        p.indexVersion !== prev.indexVersion
      );
    })
  ) {
    cache = { size, parts, locations: bedRails(parts, info, flatbed) };
    bedCache.set(parent, cache);
  }
  const pair = cache.locations.find((p) => p.radius >= feet + 0.05);
  if (pair) return { ...pair, feet };
}

// Pad samples span 108 x 40 mm or 108 x 20 mm on a narrow rail. Each cell is an actual vertical ray hit,
// with no interpolation across holes, wheel tubs, or narrow decorative trim.
function bedRails(parts: Surface[], info: Bed, flatbed: boolean) {
  const sx = crossbar.footLength / 6,
    sz = flatbed ? 0.006 : 0.01,
    rows = 39;
  // A drop-side tray can extend outside the cab and have a rounded rail
  // with barely 15 mm of level crest. A 12 mm foot must still pass every ray.
  const mid = Math.ceil((info.width / 2 + (flatbed ? 0.14 : 0)) / sz),
    cols = 2 * mid + 1;
  const origin = info.length / 2 - 0.1 - (rows - 1) * sx;
  const heights = new Float32Array(rows * cols);
  const backing = new Uint8Array(heights.length);
  // Keep even vertical faces and slim cargo bars. They may lie entirely
  // between rays, but will still intersect the solid beam.
  const faces: { p: Surface['position']; a: number; b: number; c: number; peak: number }[] = [];

  // Antennas can make the imported height much taller than the actual cab.
  const low = Math.min(info.height * 0.515, info.width * 0.555),
    high = info.height * 0.84;
  for (const { position: p, index, structural } of parts) {
    const idx = index?.array;
    const count = idx?.length ?? p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = idx?.[i] ?? i,
        b = idx?.[i + 1] ?? i + 1,
        c = idx?.[i + 2] ?? i + 2;
      const ax = (p.getX(a) - origin) / sx,
        bx = (p.getX(b) - origin) / sx,
        cx = (p.getX(c) - origin) / sx;
      const from = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        to = Math.min(rows - 1, Math.floor(Math.max(ax, bx, cx)));
      if (to < 0 || from >= rows) continue;
      const ay = p.getY(a),
        by = p.getY(b),
        cy = p.getY(c);
      const peak = Math.max(ay, by, cy);
      if (peak < low) continue;
      faces.push({ p, a, b, c, peak });
      if (from > to) continue;
      const az = p.getZ(a) / sz + mid,
        bz = p.getZ(b) / sz + mid,
        cz = p.getZ(c) / sz + mid;
      const first = Math.max(0, Math.ceil(Math.min(az, bz, cz))),
        last = Math.min(cols - 1, Math.floor(Math.max(az, bz, cz)));
      const ux = bx - ax,
        uz = bz - az,
        vx = cx - ax,
        vz = cz - az,
        det = ux * vz - uz * vx;
      if (Math.abs(det) < 1e-9) continue;
      for (let x = from; x <= to; x++)
        for (let z = first; z <= last; z++) {
          const u = ((x - ax) * vz - (z - az) * vx) / det,
            v = ((z - az) * ux - (x - ax) * uz) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          const y = ay + u * (by - ay) + v * (cy - ay),
            k = x * cols + z;
          if (y > heights[k]) {
            heights[k] = y;
            backing[k] = Number(structural);
          }
        }
    }
  }
  function pad(at: number, edge: number): Contact | undefined {
    const y = heights[at];
    if (y < low || y > high) return;
    const dx = (heights[at + 3 * cols] - heights[at - 3 * cols]) / (6 * sx);
    const dz = (heights[at + edge] - heights[at - edge]) / (2 * edge * sz);
    if (Math.abs(dx) > 0.21 || Math.abs(dz) > 0.26) return;
    for (let i = -3; i <= 3; i++)
      for (let j = -edge; j <= edge; j++) {
        const k = at + i * cols + j;
        if (!backing[k] || Math.abs(heights[k] - y - i * dx * sx - j * dz * sz) > 0.005) return;
      }
    return { y, dx, dz };
  }
  // The Model B's steps and fenders extend beyond the narrow box sides.
  const minRadius = info.id === 'fordmodelbpickup' ? 0.62 : 0.68;
  const choices: (RailPair & { cost: number })[] = [];
  for (let i = 5; i < rows - 5; i++) {
    const row = i * cols + mid,
      x = origin + i * sx;
    for (let j = Math.ceil(mid * minRadius); j <= mid - 2; j++) {
      for (const edge of [2, 1]) {
        const left = pad(row - j, edge);
        if (!left) continue;
        const right = pad(row + j, edge);
        if (!right || Math.abs(left.y - right.y) > 0.031) continue;
        const top = Math.max(left.y, right.y);
        // Require an open bed as well as clear space under the crossbar.
        if (heights[row] > top - 0.105) continue;
        let clear = true;
        for (let a = -5; a <= 5 && clear; a++) {
          for (let b = -j - 2; b <= j + 2; b++) {
            if (heights[row + a * cols + b] > top + 0.026) {
              clear = false;
              break;
            }
          }
        }
        if (!clear) continue;
        const cost =
          (edge === 1 ? 0.11 : 0) +
          Math.abs(x - (info.length / 2 - 0.259)) +
          0.11 * (Math.abs(left.dx) + Math.abs(right.dx) + Math.abs(left.dz) + Math.abs(right.dz)) +
          Math.abs(left.y - right.y) -
          0.26 * top -
          0.06 * j * sz;
        choices.push({
          x,
          y: top + 0.076,
          radius: j * sz,
          padWidth: edge * 2 * sz,
          left,
          right,
          cost,
        });
        break;
      }
    }
  }
  const beam = new T.Box3(),
    triangle = new T.Triangle();
  const clear: RailPair[] = [];
  // Once a span fits, a costlier pair with a smaller radius can never
  // improve support at any nominal stand spacing.
  let widest = 0;
  for (const choice of choices.sort((a, b) => a.cost - b.cost)) {
    if (choice.radius <= widest) continue;
    const { cost: _, ...pair } = choice;
    beam.min.set(
      pair.x - crossbar.halfDepth,
      pair.y - crossbar.height,
      -pair.radius - crossbar.overhang,
    );
    beam.max.set(pair.x + crossbar.halfDepth, pair.y, pair.radius + crossbar.overhang);
    const blocked = faces.some(({ p, a, b, c, peak }) => {
      if (peak < beam.min.y) return false;
      triangle.a.fromBufferAttribute(p, a);
      triangle.b.fromBufferAttribute(p, b);
      triangle.c.fromBufferAttribute(p, c);
      return beam.intersectsTriangle(triangle);
    });
    if (blocked) continue;
    clear.push(pair);
    widest = pair.radius;
  }
  return clear;
}

// The YJ's cargo bay is open. Each diagonal steel stay runs outboard
// by 26.7 mm over the length of the shoe. Probe the steel underneath
// the padded cover, including the corners of the splayed footprint.
function wranglerBridge(parent: T.Group, feet: number): (RailPair & { feet: number }) | undefined {
  const radius = 0.602,
    x = 1.26,
    splay = 0.247,
    padWidth = 0.016;
  if (!(feet > 0 && feet + 0.05 <= radius)) return;
  const bar = parent.getObjectByName('body_bar');
  if (!(bar instanceof T.Mesh)) return;
  for (let node: T.Object3D | null = bar; node; node = node.parent) if (!node.visible) return;
  const g: T.BufferGeometry = bar.geometry;
  const p = g.attributes.localCar,
    ids = g.index?.array;
  if (!p || !ids) return;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const sx = crossbar.footLength / 6,
    sz = padWidth / 4;
  const saddle = (side: number): Contact | undefined => {
    const heights = new Float64Array(35);
    for (let i = 0; i < ids.length; i += 3) {
      a.fromBufferAttribute(p, ids[i]);
      b.fromBufferAttribute(p, ids[i + 1]);
      c.fromBufferAttribute(p, ids[i + 2]);
      if (
        Math.max(a.y, b.y, c.y) < 1.66 ||
        Math.max(a.x, b.x, c.x) < x - 3 * sx ||
        Math.min(a.x, b.x, c.x) > x + 3 * sx ||
        Math.max(a.z * side, b.z * side, c.z * side) < 0.57
      )
        continue;
      for (let j = -3; j <= 3; j++)
        for (let k = -2; k <= 2; k++) {
          const index = (j + 3) * 5 + k + 2;
          ray.origin.set(x + j * sx, 2, side * (radius + splay * j * sx) + k * sz);
          if (ray.intersectTriangle(a, b, c, false, hit))
            heights[index] = Math.max(heights[index], hit.y);
        }
    }
    if (heights.some((h) => h < 1.66 || h > 1.74)) return;
    // The longitudinal gradient follows the shoe. Convert it back to
    // body axes before machining the underside in bedBridge.
    const dz = (heights[19] - heights[15]) / padWidth;
    const along = (heights[32] - heights[2]) / crossbar.footLength;
    const dx = along - side * splay * dz;
    const levels = heights.map(
      (h, i) => h - (Math.floor(i / 5) - 3) * sx * along - ((i % 5) - 2) * sz * dz,
    );
    const high = Math.max(...levels),
      low = Math.min(...levels);
    // The 5 mm embed must touch metal even at the edge of the round tube.
    if (high - low > 0.008 || Math.abs(along) > 0.32 || Math.abs(dz) > 0.8) return;
    return { y: (low + high) / 2, dx, dz };
  };
  const left = saddle(-1),
    right = saddle(1);
  if (!left || !right || Math.abs(left.y - right.y) > 0.006) return;
  const y = Math.max(left.y, right.y) + 0.102;
  // Clear the cage, its padded sleeve and any cargo. Include the full
  // beam and the swept envelope above it, independently of blade span.
  parent.updateWorldMatrix(true, true);
  const worldToBody = parent.matrixWorld.clone().invert();
  const parts: Pick<Surface, 'position' | 'index'>[] = [];
  parent.traverseVisible((node) => {
    if (
      !(node instanceof T.Mesh) ||
      !/^(body_bar|trim_padding|trim_spare|rack|cargo)/.test(node.name)
    )
      return;
    const geometry: T.BufferGeometry = node.geometry;
    const position = geometry.attributes.localCar ?? stockCoordinates(node, worldToBody);
    parts.push({ position, index: geometry.index });
  });
  const edge = radius + crossbar.overhang;
  if (
    obstructed(parts, [
      new T.Box3(
        new T.Vector3(x - crossbar.halfDepth, y - crossbar.height, -edge),
        new T.Vector3(x + crossbar.halfDepth, y, edge),
      ),
      new T.Box3(
        new T.Vector3(x - 0.245, y - 0.025, -1.05),
        new T.Vector3(x + 0.3, y + 0.85, 1.05),
      ),
    ])
  )
    return;
  return { x, y, left, right, feet, radius, padWidth, splay };
}

// Both vertical fins survive the original Lola wing removal. Their
// rounded 5 mm upper edges need a narrow saddle, not a boot-mounted pad.
// Probe each rail at seven stations over the full length of its shoe.
function lolaBridge(parent: T.Group, feet: number) {
  const panel = parent.getObjectByName('body_0');
  const radius = 0.501,
    x = 2.156,
    half = crossbar.footLength / 2;
  if (!(panel instanceof T.Mesh) || !panel.visible || !(feet > 0 && feet + 0.05 <= radius)) return;
  const g: T.BufferGeometry = panel.geometry;
  const p = g.attributes.localCar;
  const ids = g.index?.array;
  if (!p || !ids) return;
  const heights = [new Float64Array(7), new Float64Array(7)];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  for (let i = 0; i < ids.length; i += 3) {
    a.fromBufferAttribute(p, ids[i]);
    if (a.x < 1.8 || a.y < 0.85 || Math.abs(a.z) < 0.49) continue;
    b.fromBufferAttribute(p, ids[i + 1]);
    c.fromBufferAttribute(p, ids[i + 2]);
    const row = heights[a.z < 0 ? 0 : 1];
    for (let j = 0; j < row.length; j++) {
      ray.origin.set(x + ((j - 3) * half) / 3, 1.1, Math.sign(a.z) * radius);
      if (ray.intersectTriangle(a, b, c, false, hit)) row[j] = Math.max(row[j], hit.y);
    }
  }
  const contact = (row: Float64Array) => {
    const y = row[3],
      dx = (row[6] - row[0]) / (2 * half);
    if (
      row.some(
        (h, j) => h < 0.94 || h > 0.96 || Math.abs(h - y - (dx * (j - 3) * half) / 3) > 0.0015,
      )
    )
      return;
    return { y, dx, dz: 0 };
  };
  const left = contact(heights[0]),
    right = contact(heights[1]);
  if (!left || !right) return;
  return { left, right, x, y: Math.max(left.y, right.y) + 0.063, feet, radius, padWidth: 0.014 };
}

// One decision path for the garage, the span picker and the fleet audit.
// Preserve the original mount or measured bed bridge wherever possible.
export function uprightSupport(parent: T.Group, info: Bed & { deck: number }, feet: number) {
  if (hasRaceMast(info.id)) {
    const mast = mastContact(parent, info.id, feet);
    if (mast) return { seat: mast, direct: mast, mast };
    return;
  }
  if (info.id && raceWingSpacing(info.id) !== undefined) {
    // Only the measured bolt pattern may carry these stays. A low
    // surface hidden under the cowling cannot substitute for it.
    const adapter = adapterContact(parent, info, feet);
    if (adapter) return { seat: adapter, adapter };
    return;
  }
  if (info.id === 'lola05study' || info.id === 'wrangleryj') {
    const rail = info.id === 'wrangleryj' ? wranglerBridge(parent, feet) : lolaBridge(parent, feet);
    if (rail) return { seat: rail, rail };
    return;
  }
  // The thin top of a closed, hinged gate can pass the deck test. Never
  // attach a fixed wing there. Both shoes must land on the bed sides.
  if ((info.id && pickup(info.id)) || info.id === 'c10step66' || info.id === 'fordmodelbpickup') {
    const rail = railContact(parent, info, feet) ?? railContact(parent, info, feet, true);
    if (rail) return { seat: rail, rail };
    return;
  }
  // The Speedster's overhanging bumper ends well behind its tapered tail.
  const deckTarget = info.id === 'duessj' ? 1.86 : info.length / 2 - 0.259;
  const direct = deckContact(parent, deckTarget, info.deck, feet, info);
  if (direct) {
    // A broad bed floor can pass every contact check while hiding the
    // entire wing below the tailgate. Prefer a verified bridge above it.
    if (info.type === 'Truck' && direct.y < info.deck - 0.2) {
      const rail = railContact(parent, info, feet, true);
      if (rail && Math.min(rail.left.y, rail.right.y) > direct.y + 0.2) return { seat: rail, rail };
    }
    const fitted = fitPlates(parent, deckTarget, feet, direct);
    // A shaped saddle follows contours the full flat plate cannot span.
    if (!fitted.footprint) {
      const adapter = adapterContact(parent, info, feet);
      if (adapter) return { seat: adapter, adapter };
    }
    return { seat: fitted, direct: fitted };
  }
  const rail = railContact(parent, info, feet);
  if (rail) return { seat: rail, rail };
  const adapter = adapterContact(parent, info, feet);
  if (adapter) return { seat: adapter, adapter };
}
