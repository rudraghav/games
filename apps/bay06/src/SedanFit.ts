import * as T from 'three';
import type { AeroKey } from './AeroFields';
import { fortwoInsert } from './SedanGrille';
import { truckBumper } from './PickupFit';
import { pickup } from './TruckSpecs';
import { bumperShoulder } from './Replace';

type Point = [number, number, number];
type Strip = { points: number[]; indices: number[] };
type Face = (u: number, v: number, d: number) => Point;
const { clamp, lerp, smoothstep } = T.MathUtils;

// The section must cross a single unbroken strip between the lamp pockets
// and the lower openings. Heights in car coordinates from the decoded shells.
const joins: Record<string, [number, number]> = {
  taurus: [0.51927, 0.58027],
  venza: [0.55227, 0.60527],
  f250: [0.70427, 0.71427],
  explorer: [0.70427, 0.66927],
  nisrogue20: [0.67127, 0.60247],
  toyaris10: [0.50347, 0.54827],
  toycamry12: [0.51827, 0.51827],
};

function retire(mesh: T.Mesh) {
  mesh.visible = false;
  mesh.userData.removedTriangles =
    (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
}

export function retireInserts(body: T.Group, names: string[]) {
  for (const name of names) {
    const mesh = body.getObjectByName(name);
    if (mesh instanceof T.Mesh) retire(mesh);
  }
}

// Follow the edge graph, not a sort by lateral position. At a wheel well
// the original skin curls back on itself before it ends at the inner return.
function contour(geometry: T.BufferGeometry, height: number) {
  const p = geometry.attributes.localCar ?? geometry.attributes.position;
  const ix = geometry.index;
  if (!ix) return;
  const links = new Map<string, Set<string>>();
  const points = new Map<string, Point>();
  const key = (i: number) => {
    const x = p.getX(i),
      z = p.getZ(i);
    const k = x + '/' + z;
    if (!links.has(k)) {
      points.set(k, [x, p.getY(i), z]);
      links.set(k, new Set());
    }
    return k;
  };
  for (let i = 0; i < ix.count; i += 3) {
    let prev = ix.getX(i + 2);
    for (let j = i; j < i + 3; j++) {
      const next = ix.getX(j);
      if (p.getY(prev) === height && p.getY(next) === height) {
        const a = key(prev),
          b = key(next);
        if (a !== b) {
          links.get(a)!.add(b);
          links.get(b)!.add(a);
        }
      }
      prev = next;
    }
  }
  const ends = [...links.keys()].filter((k) => links.get(k)!.size === 1);
  // On the Rogue two small tooling slots live under the grille frame.
  // Close only these opposed interruptions. Never bridge a wheel well.
  if (height === Math.fround(0.67127) && ends.length === 6) {
    ends.sort((a, b) => points.get(a)![2] - points.get(b)![2]);
    for (const i of [1, 3]) {
      const a = points.get(ends[i])!,
        b = points.get(ends[i + 1])!;
      if (
        Math.abs(a[2]) < 0.21 ||
        Math.abs(b[2]) > 0.29 ||
        Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.055
      )
        return;
      links.get(ends[i])!.add(ends[i + 1]);
      links.get(ends[i + 1])!.add(ends[i]);
    }
    ends.splice(1, 4);
  }
  if (ends.length !== 2) return;
  const arc: Point[] = [];
  let cursor = ends[0];
  while (links.has(cursor)) {
    const neighbours = links.get(cursor)!;
    arc.push(points.get(cursor)!);
    links.delete(cursor);
    if (!neighbours.size) break;
    if (neighbours.size > 1) return;
    const next = neighbours.values().next().value!;
    links.get(next)?.delete(cursor);
    cursor = next;
  }
  if (links.size || arc.length < 30) return;
  if (arc[0][2] > arc.at(-1)![2]) arc.reverse();
  if (arc[0][2] > -0.6 || arc.at(-1)![2] < 0.6) return;
  return arc;
}

// Retain the actual section vertices, including ones much closer together
// than the grid of the new valance. Join each unequal pair of rows exactly.
function seam(arc: Point[], at: number[]) {
  const sample = (s: number): Point => {
    let a = 0,
      b = at.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (s < at[m]) b = m;
      else a = m;
    }
    const t = at[b] === at[a] ? 1 : clamp((s - at[a]) / (at[b] - at[a]), 0, 1);
    return [
      lerp(arc[a][0], arc[b][0], t),
      lerp(arc[a][1], arc[b][1], t),
      lerp(arc[a][2], arc[b][2], t),
    ];
  };
  function bridge(
    batch: Strip,
    steps: number,
    point: (i: number) => Point,
    distance: (i: number) => number,
  ) {
    const low = batch.points.length / 3,
      high = low + steps + 1;
    for (let k = 0; k <= steps; k++) batch.points.push(...point(k));
    for (const p of arc) batch.points.push(...p);
    let i = 0,
      j = 0;
    while (i < steps || j + 1 < arc.length) {
      const a = low + i,
        b = high + j;
      if (j + 1 === arc.length || (i < steps && distance(i + 1) - at[j] <= at[j + 1] - distance(i)))
        batch.indices.push(a, low + ++i, b);
      else batch.indices.push(a, high + ++j, b);
    }
  }
  return { sample, bridge };
}

// Follow the original wheel cutouts all the way down to the lower return.
// At each height the closest edge to the axle is the inner arc. The furthest
// lateral point beside it is the outside of the arch, including folded lips.
function archReturns(source: T.BufferGeometry, arc: Point[]) {
  const top = arc[0][1],
    step = 0.024;
  const p = source.attributes.localCar ?? source.attributes.position;
  const ix = source.index!;
  const ends = [arc[0], arc.at(-1)!];
  const rows = ends.map(() => Array.from({ length: 17 }, () => ({ x: Infinity, z: 0 })));
  for (let i = 0; i < ix.count; i++) {
    const a = ix.getX(i),
      b = ix.getX(i % 3 === 2 ? i - 2 : i + 1);
    const side = p.getZ(a) > 0 ? 1 : 0;
    const limit = Math.abs(ends[side][0]) + 0.16;
    if (Math.abs(p.getX(a)) > limit || Math.abs(p.getZ(a)) < 0.6) continue;
    const a0 = (top - p.getY(a)) / step,
      b0 = (top - p.getY(b)) / step;
    if (a0 === b0) continue;
    const first = Math.max(0, Math.ceil(Math.min(a0, b0))),
      last = Math.min(rows[side].length - 1, Math.max(a0, b0));
    for (let j = first; j <= last; j++) {
      const t = (j - a0) / (b0 - a0);
      const row = rows[side][j];
      row.x = Math.min(row.x, Math.abs(lerp(p.getX(a), p.getX(b), t)));
      row.z = Math.max(row.z, Math.abs(lerp(p.getZ(a), p.getZ(b), t)));
    }
  }
  for (const line of rows) {
    if (!Number.isFinite(line[0].x)) return;
    // Below the factory panel continue the last measured section. Discard
    // isolated returns that turn abruptly inwards underneath the car.
    for (let i = 1; i < line.length; i++)
      if (
        Math.abs(line[i].x - line[i - 1].x) > 0.032 ||
        Math.abs(line[i].z - line[i - 1].z) > 0.027
      )
        line[i] = line[i - 1];
  }
  return (side: number, y: number) => {
    const line = rows[side > 0 ? 1 : 0];
    const t = clamp((top - y) / step, 0, line.length - 1);
    const i = Math.min(Math.floor(t), line.length - 2);
    return {
      x: lerp(line[i].x, line[i + 1].x, t - i) - line[0].x,
      z: lerp(line[i].z, line[i + 1].z, t - i) - line[0].z,
    };
  };
}

function pattern(geometry: T.BufferGeometry, height: number, source: T.BufferGeometry) {
  const arc = contour(geometry, height);
  if (!arc) return;
  const at = [0];
  let mid = 0;
  for (let i = 1; i < arc.length; i++) {
    const [x, , z] = arc[i],
      [xx, , zz] = arc[i - 1];
    at.push(at[i - 1] + Math.hypot(x - xx, z - zz));
    if (zz <= 0 && z > 0) mid = lerp(at[i - 1], at[i], -zz / (z - zz));
  }
  const total = at.at(-1)!;
  if (mid < 0.8 || total - mid < 0.8) return;
  const { sample, bridge } = seam(arc, at);
  // Keep the main ports on the outward-facing section. Turn the last
  // fifth of the skin towards the wheel, including the folded return.
  const distance = (u: number) => {
    const span = u < 0 ? mid : total - mid;
    const half = Math.abs((u < 0 ? arc[0] : arc.at(-1)!)[2]);
    return mid + half * u + (span - half) * u ** 9;
  };
  if (!source.index) return;
  const arch = archReturns(source, arc);
  if (arch) return { sample, bridge, distance, arch };
}

const patterns = new WeakMap<T.BufferGeometry, ReturnType<typeof pattern>>();

export function sedanBumper(body: T.Group, id: string, front: boolean) {
  const truck = truckBumper(id, front);
  if (truck) {
    const main = front ? 'body_front_bumper' : 'body_rear_bumper';
    if (!(body.getObjectByName(main) instanceof T.Mesh)) return;
    retireInserts(body, [
      main,
      ...(front ? ['trim_front_bumper', 'trim_lower'] : ['trim_rear_bumper', 'trim_rear']),
    ]);
    return truck;
  }
  const join = joins[id];
  if (!join) return;
  const mesh = body.getObjectByName(front ? 'body_front_bumper' : 'body_rear_bumper');
  if (!(mesh instanceof T.Mesh) || !mesh.visible) return;
  const height = Math.fround(join[front ? 0 : 1]);
  const cut = bumperShoulder(body, mesh, height);
  if (!cut.geometry) return;
  if (!patterns.has(cut.geometry))
    patterns.set(cut.geometry, pattern(cut.geometry, height, mesh.geometry));
  const shape = patterns.get(cut.geometry);
  if (!shape) return;
  mesh.geometry = cut.geometry;
  mesh.userData.removedTriangles = cut.removed;
  if (id === 'nisrogue20') {
    retireInserts(
      body,
      front ? ['grill_front', 'trim_lower'] : ['taillight_reflectors', 'trim_rear'],
    );
    // The V-shaped surround continues below the new valance. Finish
    // its lower tips on the same shoulder, preserving the upper socket.
    if (front)
      for (const name of ['chrome_grille', 'trim_grille', 'grill_upper']) {
        const insert = body.getObjectByName(name);
        if (!(insert instanceof T.Mesh && insert.visible)) continue;
        const part = bumperShoulder(body, insert, height);
        if (part.geometry) {
          insert.geometry = part.geometry;
          insert.userData.removedTriangles = part.removed;
        }
      }
  } else if (id === 'explorer') {
    if (front) retireInserts(body, ['trim_grill_lower', 'trim_grille_fins_lower']);
  } else if (id === 'venza') {
    retireInserts(
      body,
      front
        ? [
            'trim_grill_lower',
            'trim_grille_fins_lower',
            'chrome_grille_lower',
            'trim_fog',
            'chrome_fog',
            'headlight_fog',
            'trim_front_lip',
          ]
        : ['taillight_reflector', 'trim_rear_valance', 'chrome_rear'],
    );
  } else if (id === 'f250' || (id === 'taurus' && front)) {
    // The truck's step plates wrap over the shoulder. The Taurus grille
    // backing includes the ten lower intakes. Keep only the upper portions.
    if (id === 'f250' && front) retireInserts(body, ['trim_lower']);
    const name = id === 'taurus' ? 'trim_grill' : front ? 'trim_front_bumper' : 'trim_rear_bumper';
    const insert = body.getObjectByName(name);
    if (insert instanceof T.Mesh && insert.visible) {
      const cut = bumperShoulder(body, insert, height);
      if (cut.geometry) {
        insert.geometry = cut.geometry;
        insert.userData.removedTriangles = cut.removed;
      } else if (cut.removed) retire(insert);
    }
  } else if (front) retireInserts(body, ['grill_lower', 'trim_fog_l', 'trim_fog_r']);
  const { sample, bridge, distance, arch } = shape;
  const sign = front ? -1 : 1;
  const top = height - 0.008;
  function surface(
    u: number,
    v: number,
    bow: number,
    d: number,
    base: number,
    kick: number,
  ): Point {
    const t = Math.abs(u),
      side = Math.sign(u);
    let [x, , z] = sample(distance(u));
    if (front && id === 'nisrogue20' && t < 0.72) {
      // Pass a smooth valance below the two interrupted chrome returns.
      // Blend back into the precise cut contour across the top flange.
      const w = (1 - smoothstep(t, 0.42, 0.72)) * (1 - smoothstep(v, 0.855, 1));
      z = lerp(z, 0.912 * u, w);
      x = lerp(x, -2.315 + 0.435 * z * z, w);
    }
    const y = lerp(base + kick, top, v);
    const curl = smoothstep(t, 0.78, 1);
    const sweep = 1 - smoothstep(v, 0.38, 1);
    const tip = curl ? arch(side, y + (height - top) * v) : undefined;
    const run = sign * x + bow * sweep * (1 - curl);
    return [
      sign * (run + curl * (tip?.x ?? 0) + d * (1 - curl)),
      y,
      z + side * curl * (d + (tip?.z ?? 0)),
    ];
  }
  const stitch = (batch: Strip, face: Face) =>
    bridge(
      batch,
      80,
      (i) => face(i / 40 - 1, 1, 0),
      (i) => distance(i / 40 - 1),
    );
  const roll = ([x, y, z]: Point, u: number): Point => [
    x + sign * 0.005 * u * u,
    y,
    z - Math.sign(z) * 0.032 * u,
  ];
  return { top, surface, stitch, roll };
}

// The detached rocker is cut at the bottom of the door opening. Read the
// actual left and right rails separately, including the slight crown at B-pillar.
function sill(body: T.Group, name: string, side: number, id: string) {
  const camry = id === 'toycamry12',
    rogue = id === 'nisrogue20';
  const mesh = body.getObjectByName(name);
  if (!(mesh instanceof T.Mesh) || !mesh.visible) return;
  const p = mesh.geometry.attributes.localCar ?? mesh.geometry.attributes.position;
  let top = -Infinity,
    inner = Infinity;
  for (let i = 0; i < p.count; i++) {
    top = Math.max(top, p.getY(i));
    inner = Math.min(inner, side * p.getZ(i));
  }
  const edge: Point[] = [];
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) === top) edge.push([p.getX(i), top, p.getZ(i)]);
  }
  edge.sort((a, b) => a[0] - b[0] || side * (a[2] - b[2]));
  const rail = edge.filter((p, i) => !i || p[0] !== edge[i - 1][0] || p[2] !== edge[i - 1][2]);
  if (rail.length < 20 || inner < 0.4 || top < 0.195) return;
  const start = rail[0][0],
    end = rail.at(-1)![0];
  if (
    end - start < 1 ||
    rail.some(([x, , z], i) => side * z < 0.58 || (i && x - rail[i - 1][0] > 0.095))
  )
    return;
  const { sample, bridge } = seam(
    rail,
    rail.map((p) => p[0]),
  );
  const xAt = (i: number) => lerp(start, end, i / 44);
  function surface(
    u: number,
    v: number,
    flare: number,
    step: boolean,
    base: number,
    styleHeight: number,
  ) {
    const x = lerp(start, end, u);
    // On the Camry, the door overlaps the mounting flange by 4 cm.
    // Bring the visible step outward below its lower edge (262–270 mm).
    // The T32 rocker trim sits outboard of the bare sill by 66 mm.
    // The Explorer flange is recessed behind the door shells. Return
    // over that stamped edge, keeping the visible rail 8–12 mm proud
    // of the lower doors as they narrow towards the rear wheel.
    const explorer = id === 'explorer';
    const z = explorer ? 0.879 - 0.027 * u ** 3 : rogue
      ? 0.886 - 0.015 * (2 * u - 1) ** 2
      : camry
        ? 0.884 - 0.017 * (2 * u - 1) ** 2
        : side * sample(x)[2];
    const upper = explorer ? top + 0.009 : rogue ? 0.366 : camry ? 0.255 : top - 0.006;
    const y = lerp(
      Math.min(base, upper - 0.075) + 0.12 * (0.146 - styleHeight),
      upper - (step && !explorer ? 0.025 : 0),
      v,
    );
    const lip = step ? 0.089 : 0;
    const taper = 0.6 + 0.4 * smoothstep(Math.min(u, 1 - u), 0, 0.12);
    return { y, z: z + lip + flare * taper * Math.max(0, 1 - v) ** 1.45 };
  }
  const stitch = (batch: Strip, face: Face, step: boolean) => {
    bridge(batch, 44, (i) => face(i / 44, 1, step ? -0.089 : 0), xAt);
  };
  return { start, end, mesh, inner, surface, stitch };
}

// The Taurus engineering shell ends at the stamped flange. Bridge the
// exposed fastener holes with a rolled cover following the lower doors.
// A replacement uses its own edge strip and the same paint material.
export function dressStockSills(body: T.Group, id: string, style: string) {
  if (id !== 'taurus' || style !== 'Stock' || body.getObjectByName('Rocker cover')) return;
  for (const side of [-1, 1]) {
    const source = body.getObjectByName(side === 1 ? 'body_sill_l' : 'body_sill_r');
    if (!(source instanceof T.Mesh) || !source.visible) continue;
    const position: number[] = [],
      index: number[] = [];
    const section = [
      [0.188, 0.746],
      [0.186, 0.803],
      [0.19, 0.816],
      [0.204, 0.829],
      [0.217, 0.832],
      [0.249, 0.832],
      [0.26, 0.827],
      [0.26, 0.788],
    ];
    for (let i = 0; i <= 48; i++) {
      const u = i / 48,
        x = lerp(-1.011, 0.893, u);
      const roll = 0.011 * (u * 2 - 1) ** 2 + 0.009 * Math.max(0, 1 - 20 * Math.min(u, 1 - u));
      for (const [j, [y, z]] of section.entries()) {
        position.push(x, y, side * (z - roll));
        const k = i * section.length + j;
        if (i && j)
          index.push(
            k - section.length - 1,
            k - 1,
            k,
            k - section.length - 1,
            k,
            k - section.length,
          );
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('localCar', geometry.attributes.position.clone());
    geometry.setIndex(side > 0 ? index : index.reverse());
    geometry.computeVertexNormals();
    const m = new T.Mesh(geometry, source.material);
    m.name = 'Rocker cover';
    m.userData = {
      tab: 'Parts',
      partRanges: [{ part: 'skirtStyle', first: 0, end: index.length / 3 }],
    };
    body.add(m);
  }
}
export function sedanSills(body: T.Group, id: string) {
  if (!joins[id] && !pickup(id)) return;
  const left = sill(body, 'body_sill_l', 1, id),
    right = sill(body, 'body_sill_r', -1, id);
  if (
    !left ||
    !right ||
    Math.abs(left.start - right.start) > 0.01 ||
    Math.abs(left.end - right.end) > 0.001
  )
    return;
  if (id === 'nisrogue20') retireInserts(body, ['trim_sill_l', 'trim_sill_r']);
  retire(left.mesh);
  retire(right.mesh);
  return { span: [left.start, left.end], side: (side: number) => (side === 1 ? left : right) };
}

const panels: Record<string, AeroKey> = {
  body_front_bumper: 'frontBumper',
  body_rear_bumper: 'rearBumper',
  body_sill_l: 'skirtStyle',
  body_sill_r: 'skirtStyle',
  grill_lower: 'frontBumper',
  grill_front: 'frontBumper',
  trim_lower: 'frontBumper',
  trim_front_bumper: 'frontBumper',
  trim_rear_bumper: 'rearBumper',
  trim_rear: 'rearBumper',
  trim_sill_l: 'skirtStyle',
  trim_sill_r: 'skirtStyle',
  trim_grille: 'grilleStyle',
  trim_grille_fins: 'grilleStyle',
  trim_badge: 'grilleStyle',
  trim_front_lip: 'frontBumper',
  trim_grill_lower: 'frontBumper',
  trim_grille_fins_lower: 'frontBumper',
  chrome_grille_lower: 'frontBumper',
  trim_rear_valance: 'rearBumper',
  chrome_rear: 'rearBumper',
  chrome_grille: 'grilleStyle',
  trim_fog_l: 'frontBumper',
  trim_fog_r: 'frontBumper',
  grill_upper: 'grilleStyle',
  body_humvee_bars: 'grilleStyle',
  chrome_upper: 'grilleStyle',
};
export const isSedanInsert = (key: string) => Object.hasOwn(panels, key);

// A shoulder cut can shorten the index buffer. Associate clicks and
// framing with the resulting geometry, never the count on the source.
const priusPanels: Record<string, AeroKey> = {
  body_front_bumper_17: 'frontBumper',
  body_rear_bumper_18: 'rearBumper',
  body_sill_24: 'skirtStyle',
  trim_grille_mesh_3: 'grilleStyle',
};
const fortwoPanels: Record<string, AeroKey> = {
  body_front_bumper_20: 'frontBumper',
  body_rear_bumper_21: 'rearBumper',
  chrome_grille_17: 'grilleStyle',
};
for (const name of fortwoInsert) fortwoPanels[name] = 'grilleStyle';

export function pickSedanPanels(body: T.Group, id?: string) {
  for (const [name, part] of Object.entries(
    id === 'fuelprius' ? priusPanels : id === 'scsmart16' ? fortwoPanels : panels,
  )) {
    const m = body.getObjectByName(name);
    if (!(m instanceof T.Mesh) || !m.visible) continue;
    const g = m.geometry;
    m.userData.tab = 'Parts';
    m.userData.partRanges = [
      { part, first: 0, end: (g.index?.count ?? g.attributes.position.count) / 3 },
    ];
  }
}
