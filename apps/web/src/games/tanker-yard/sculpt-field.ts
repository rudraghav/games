// Signed-distance sculpting: bodies are blended capsules, turned into smooth meshes by surface nets.
import * as T from 'three';

export type Point = readonly [x: number, y: number, z: number];
type Rgb = [r: number, g: number, b: number];

export type Material =
  'skin' | 'top' | 'trousers' | 'hair' | 'collar' | 'shoe' | 'mouth' | 'socket';

/** Linear colour plus the roughness that the flesh shader reads as wetness. */
export type Paint = [...Rgb, roughness: number];
export type Painter = (x: number, y: number, z: number, material: Material) => Paint;

/** A rounded limb that can taper from one end to the other. */
export type Capsule = {
  from: Point;
  to: Point;
  fromRadius: number;
  toRadius: number;
  material: Material;
};

/** `material` describes the point that `distance` measured last. */
export type Surface = {
  distance: (x: number, y: number, z: number) => number;
  material: Material;
};

const fract = (value: number) => value - Math.floor(value);

/** Repeatable noise in 0..1 for a lattice point. */
export const hash = (x: number, y: number, z: number) =>
  fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);

export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

export const saturate = (value: number) => Math.min(1, Math.max(0, value));

export const ease = (t: number) => t * t * (3 - 2 * t);

export const smoothstep = (low: number, high: number, value: number) =>
  ease(saturate((value - low) / (high - low)));

export function valueNoise(x: number, y: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = ease(x - i);
  const v = ease(y - j);
  const w = ease(z - k);
  const near = lerp(
    lerp(hash(i, j, k), hash(i + 1, j, k), u),
    lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), u),
    v,
  );
  const far = lerp(
    lerp(hash(i, j, k + 1), hash(i + 1, j, k + 1), u),
    lerp(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u),
    v,
  );
  return lerp(near, far, w);
}

/** Joins two distances with a soft seam about `blend` wide. */
function smoothMin(a: number, b: number, blend: number) {
  const overlap = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.min(a, b) - overlap * overlap * blend * 0.25;
}

/** Cuts a hole out of a solid, rounding the rim. */
export const carve = (solid: number, hole: number, blend: number) =>
  -smoothMin(-solid, hole, blend);

export const capsule = (
  from: Point,
  to: Point,
  fromRadius: number,
  toRadius: number,
  material: Material = 'skin',
): Capsule => ({ from, to, fromRadius, toRadius, material });

function capsuleDistance(part: Capsule, x: number, y: number, z: number) {
  const { from, to, fromRadius, toRadius } = part;
  const axisX = to[0] - from[0];
  const axisY = to[1] - from[1];
  const axisZ = to[2] - from[2];
  const dx = x - from[0];
  const dy = y - from[1];
  const dz = z - from[2];
  const along = saturate(
    (dx * axisX + dy * axisY + dz * axisZ) / (axisX * axisX + axisY * axisY + axisZ * axisZ + 1e-9),
  );
  return (
    Math.hypot(dx - axisX * along, dy - axisY * along, dz - axisZ * along) -
    (fromRadius + (toRadius - fromRadius) * along)
  );
}

// Further than any point of a sculpture, so it never wins a comparison.
export const FAR_AWAY = 9;

/** Blends the capsules in order and remembers the material of the nearest one. */
export function union(parts: readonly Capsule[], blend: number): Surface {
  const surface: Surface = {
    material: 'skin',
    distance(x, y, z) {
      let blended = FAR_AWAY;
      let nearest = FAR_AWAY;
      let material: Material = 'skin';
      for (const part of parts) {
        const distance = capsuleDistance(part, x, y, z);
        if (distance < nearest) {
          nearest = distance;
          material = part.material;
        }
        blended = smoothMin(blended, distance, blend);
      }
      surface.material = material;
      return blended;
    },
  };
  return surface;
}

type CellEdge = { axis: number; start: Point; end: Point };

/** The twelve edges of a grid cell: four along x, then y, then z. */
const CELL_EDGES: readonly CellEdge[] = Array.from({ length: 12 }, (_, edge) => {
  const axis = edge >> 2;
  const start: [number, number, number] = [0, 0, 0];
  start[(axis + 1) % 3] = edge & 1;
  start[(axis + 2) % 3] = (edge >> 1) & 1;
  const end: [number, number, number] = [...start];
  end[axis] = 1;
  return { axis, start, end };
});

/**
 * Naive surface nets: one vertex per grid cell that the surface crosses, one quad per crossed grid
 * edge. `grain` adds fine noise to the normals only, so small pores need no extra vertices.
 */
export function surfaceNets(
  surface: Surface,
  low: Point,
  high: Point,
  step: number,
  paint: Painter,
  grain = 0,
) {
  const countX = Math.ceil((high[0] - low[0]) / step) + 1;
  const countY = Math.ceil((high[1] - low[1]) / step) + 1;
  const countZ = Math.ceil((high[2] - low[2]) / step) + 1;
  const at = (i: number, j: number, k: number) => i + countX * (j + countY * k);

  const samples = new Float32Array(countX * countY * countZ);
  for (let k = 0; k < countZ; k++) {
    for (let j = 0; j < countY; j++) {
      for (let i = 0; i < countX; i++) {
        samples[at(i, j, k)] = surface.distance(
          low[0] + i * step,
          low[1] + j * step,
          low[2] + k * step,
        );
      }
    }
  }

  const cellVertex = new Int32Array(samples.length).fill(-1);
  const positions: number[] = [];
  const indices: number[] = [];

  function addCellVertex(i: number, j: number, k: number) {
    let crossings = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    for (const { axis, start, end } of CELL_EDGES) {
      const a = samples[at(i + start[0], j + start[1], k + start[2])];
      const b = samples[at(i + end[0], j + end[1], k + end[2])];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      x += start[0] + (axis === 0 ? t : 0);
      y += start[1] + (axis === 1 ? t : 0);
      z += start[2] + (axis === 2 ? t : 0);
      crossings++;
    }
    if (!crossings) return;
    cellVertex[at(i, j, k)] = positions.length / 3;
    positions.push(
      low[0] + (i + x / crossings) * step,
      low[1] + (j + y / crossings) * step,
      low[2] + (k + z / crossings) * step,
    );
  }

  function addQuad(a: number, b: number, c: number, d: number, startsInside: boolean) {
    if (Math.min(a, b, c, d) < 0) return;
    if (startsInside) indices.push(a, b, c, a, c, d);
    else indices.push(a, c, b, a, d, c);
  }

  for (let k = 0; k < countZ - 1; k++) {
    for (let j = 0; j < countY - 1; j++) {
      for (let i = 0; i < countX - 1; i++) addCellVertex(i, j, k);
    }
  }

  for (let k = 1; k < countZ - 1; k++) {
    for (let j = 1; j < countY - 1; j++) {
      for (let i = 1; i < countX - 1; i++) {
        const inside = samples[at(i, j, k)] < 0;
        const here = cellVertex[at(i, j, k)];
        if (inside !== samples[at(i + 1, j, k)] < 0) {
          addQuad(
            cellVertex[at(i, j - 1, k - 1)],
            cellVertex[at(i, j, k - 1)],
            here,
            cellVertex[at(i, j - 1, k)],
            inside,
          );
        }
        if (inside !== samples[at(i, j + 1, k)] < 0) {
          addQuad(
            cellVertex[at(i - 1, j, k - 1)],
            cellVertex[at(i - 1, j, k)],
            here,
            cellVertex[at(i, j, k - 1)],
            inside,
          );
        }
        if (inside !== samples[at(i, j, k + 1)] < 0) {
          addQuad(
            cellVertex[at(i - 1, j - 1, k)],
            cellVertex[at(i, j - 1, k)],
            here,
            cellVertex[at(i - 1, j, k)],
            inside,
          );
        }
      }
    }
  }

  const normals: number[] = [];
  const colours: number[] = [];
  const wetness: number[] = [];
  const reach = step * 0.6;
  const grained = (x: number, y: number, z: number) =>
    surface.distance(x, y, z) + grain * valueNoise(x * 95, y * 95, z * 95);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const slopeX = grained(x + reach, y, z) - grained(x - reach, y, z);
    const slopeY = grained(x, y + reach, z) - grained(x, y - reach, z);
    const slopeZ = grained(x, y, z + reach) - grained(x, y, z - reach);
    const length = Math.hypot(slopeX, slopeY, slopeZ) || 1;
    normals.push(slopeX / length, slopeY / length, slopeZ / length);
    // Measure the vertex itself again, so the surface reports its material.
    surface.distance(x, y, z);
    const [r, g, b, roughness] = paint(x, y, z, surface.material);
    colours.push(r, g, b);
    wetness.push(roughness);
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('wetA', new T.Float32BufferAttribute(wetness, 1));
  geometry.setIndex(indices);
  return geometry;
}
