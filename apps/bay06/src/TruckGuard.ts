import * as T from 'three';
import { Hardware } from './hardware';
import { pickup } from './TruckSpecs';
import type { Car } from './model';

type Point = [number, number, number];
const sides = [-1, 1] as const;

// Sample the actual visible pressed skin after a bumper swap. A line through
// a duct or a tow slot should not be used to seat a mounting bracket.
export function guardFeet(body: T.Group, c: Car) {
  if (!pickup(c.model)) return;
  const shell = body.getObjectByName(
    c.frontBumper === 'Stock' ? 'body_front_bumper' : 'aero_bumper',
  );
  if (!(shell instanceof T.Mesh && shell.visible)) return;
  const g: T.BufferGeometry = shell.geometry;
  const p = g.attributes.localCar,
    idx = g.index;
  if (!p || !idx) return;
  const a = new T.Vector3(),
    b = a.clone(),
    d = a.clone(),
    hit = a.clone();
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(1, 0, 0));
  const low = c.frontBumper === 'Stock' ? (c.model === 'ram150018' ? 0.446 : 0.481) : 0.49;
  const stations = [
    0.43, 0.38, 0.476, 0.515, 0.568, 0.332, 0.547, 0.495, 0.409, 0.449, 0.305,
  ].flatMap((z) =>
    [
      low,
      low + 0.06,
      low + 0.099,
      low - 0.046,
      low - 0.083,
      low + 0.027,
      low - 0.022,
      low + 0.08,
      low - 0.106,
      0.381,
      0.366,
      0.351,
      0.335,
      0.32,
      0.605,
      0.623,
    ].map((y) => ({ y, z, hits: [Infinity, Infinity] })),
  );
  let nose = Infinity;
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(p, idx.getX(i));
    if (a.x > -2.4) continue;
    b.fromBufferAttribute(p, idx.getX(i + 1));
    d.fromBufferAttribute(p, idx.getX(i + 2));
    nose = Math.min(nose, a.x, b.x, d.x);
    const loY = Math.min(a.y, b.y, d.y),
      hiY = Math.max(a.y, b.y, d.y);
    const loZ = Math.min(a.z, b.z, d.z),
      hiZ = Math.max(a.z, b.z, d.z);
    if (loY > 0.624 || hiY < 0.319 || loZ > 0.57 || hiZ < -0.57) continue;
    for (const q of stations) {
      if (q.y < loY || q.y > hiY) continue;
      for (let j = 0; j < 2; j++) {
        const z = sides[j] * q.z;
        if (z < loZ || z > hiZ) continue;
        ray.origin.set(-4, q.y, z);
        if (ray.intersectTriangle(a, b, d, false, hit)) q.hits[j] = Math.min(q.hits[j], hit.x);
      }
    }
  }
  // Stay close to the outer wall on each side even on an offset casting.
  const valid = stations.filter((q) => q.hits.every((x) => x < nose + 0.18));
  const cost = (q: (typeof stations)[number]) =>
    Math.max(...q.hits) - nose + Math.abs(q.y - low) * 0.54 + Math.abs(q.z - 0.43) * 0.45;
  const pair = valid.sort((a, b) => cost(a) - cost(b))[0];
  if (pair) return { ...pair, nose };
}

function metal(color: string, m = 0.66, r = 0.27) {
  return new T.MeshStandardMaterial({ color, metalness: m, roughness: r });
}
export function dressGuard(body: T.Group, c: Car) {
  const { style, light, finish, paint } = c.guard;
  if (style === 'None') return;
  const pad = guardFeet(body, c);
  if (!pad) return;
  const winch = style === 'Winch cradle',
    baja = style === 'Baja hoop',
    bull = style === 'Bull bar',
    eyes = style === 'Recovery eyes';
  const outer =
    finish === 'Chrome'
      ? metal('#e2e3e3', 0.96, 0.12)
      : finish === 'Brushed steel'
        ? metal('#aaacaf', 0.85, 0.36)
        : finish === 'Body paint'
          ? metal(c.paint, 0.45, 0.22)
          : metal(paint, 0.38, 0.47);
  const black = metal('#131517', 0.21, 0.51),
    steel = metal('#bec0c3', 0.88, 0.225);
  const red = metal('#c43116', 0.36, 0.3),
    frame = new T.Group();
  frame.name = style;
  const railY = T.MathUtils.clamp(pad.y, 0.445, 0.519);
  frame.position.set(Math.min(-2.927, pad.nose) - (winch ? 0.155 : 0.092), railY, 0);
  body.add(frame);
  const h = new Hardware(frame, 'Parts');
  const tube = (material: T.Material, r: number, points: Point[]) => {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const m = new T.Mesh(new T.TubeGeometry(path, 48, r, 20, false), material);
    frame.add(m);
  };
  const radius = pad.z;
  for (const [j, s] of sides.entries()) {
    const z = radius * s;
    const back = pad.hits[j] - frame.position.x + 0.021;
    // Broad GT ducts leave only the lower and upper webs. A stepped
    // mounting bracket reaches that web without lowering the guard.
    const step = pad.y - railY;
    h.box(black, [back * 0.5, step, z], [back, 0.051, 0.075]);
    if (Math.abs(step) > 0.021)
      h.box(outer, [0.021, step * 0.5, z], [0.059, Math.abs(step) + 0.038, 0.073]);
    h.box(outer, [0.006, -0.006, z], [0.104, 0.109, 0.099]);
    for (const q of sides) h.rod(steel, [-0.049, 0.03 * q, z], 0.009, 0.015, 'x');
    if (eyes || winch || bull) {
      h.box(black, [-0.018, -0.073, z], [0.047, 0.076, 0.032]);
      h.rod(steel, [-0.017, -0.095, z], 0.012, 0.091, 'z');
      tube(eyes ? outer : red, 0.012, [
        [-0.017, -0.095, z - 0.026],
        [-0.041, -0.137, z - 0.035],
        [-0.055, -0.153, z],
        [-0.041, -0.137, z + 0.035],
        [-0.017, -0.095, z + 0.026],
      ]);
    }
  }
  if (!eyes) {
    const span = radius + (baja ? 0.128 : 0.065);
    h.rod(outer, [0, 0, 0], 0.039, 2 * span, 'z');
    for (const s of sides) h.rod(black, [0, 0, s * span], 0.036, 0.014, 'z');
    const width = baja ? span - 0.05 : radius;
    const height = (bull ? 1.017 : baja ? 0.81 : winch ? 0.787 : 0.853) - railY;
    // The bends lean towards the hood, leaving the stock headlamps clear.
    const lean = baja ? 0.069 : 0.036;
    tube(outer, bull ? 0.039 : 0.033, [
      [0, 0, -width],
      [0, 0.055, -width],
      [lean * 0.79, height - 0.086, -width + 0.046],
      [lean, height - 0.018, -width + 0.092],
      [lean, height, -width + 0.163],
      [lean, height, width - 0.163],
      [lean, height - 0.018, width - 0.092],
      [lean * 0.79, height - 0.086, width - 0.046],
      [0, 0.055, width],
      [0, 0, width],
    ]);
    if (bull) {
      h.rod(outer, [0.018, height * 0.49, 0], 0.022, 2 * width - 0.056, 'z');
      for (const s of sides) {
        h.box(black, [-0.019, 0.144, s * (width - 0.02)], [0.047, 0.222, 0.085], [s * 0.15, 0, 0]);
        for (let j = 0; j < 5; j++)
          h.box(outer, [-0.044, 0.067 + j * 0.032, s * (width - 0.02)], [0.011, 0.013, 0.071]);
      }
    }
    if (winch) {
      h.box(outer, [0.018, 0.016, 0], [0.183, 0.178, 0.566]);
      h.box(black, [-0.079, 0.02, 0], [0.027, 0.116, 0.375]);
      for (const s of sides) {
        h.rod(steel, [-0.108, 0.02 + 0.037 * s, 0], 0.018, 0.282, 'z');
        h.rod(steel, [-0.111, 0.02, 0.149 * s], 0.019, 0.116);
        for (const q of sides)
          h.rod(steel, [-0.078, 0.02 + q * 0.046, 0.236 * s], 0.011, 0.018, 'x');
      }
      tube(red, 0.011, [
        [-0.085, 0.016, 0],
        [-0.144, 0.016, 0],
        [-0.155, -0.044, 0],
        [-0.131, -0.064, 0],
        [-0.121, -0.042, 0],
      ]);
    } else if (!baja) {
      h.box(outer, [0.034, -0.08, 0], [0.026, 0.154, 0.555], [0, 0, -0.54]);
      for (let i = -3; i <= 3; i++)
        h.box(black, [0.018, -0.08, 0.069 * i], [0.013, 0.076, 0.034], [0, 0, -0.54]);
    }
    if (light !== 'Off') {
      const y = winch ? 0.164 : 0.096;
      const lens = metal(light === 'Amber pods' ? '#efa12e' : '#e4edfa', 0.18, 0.19);
      lens.emissive.copy(lens.color);
      lens.emissiveIntensity = c.lamps ? 2.9 : 0.06;
      for (const s of sides) h.box(black, [0, y - 0.05, s * 0.178], [0.062, 0.072, 0.034]);
      if (light === 'White strip') {
        h.box(black, [0, y, 0], [0.074, 0.074, 0.572]);
        for (let j = -10; j <= 10; j++) h.box(lens, [-0.038, y, 0.025 * j], [0.008, 0.045, 0.02]);
      } else
        for (const s of sides) {
          h.rod(black, [0, y, s * 0.178], 0.073, 0.085, 'x');
          h.rod(steel, [-0.043, y, s * 0.178], 0.066, 0.009, 'x');
          h.rod(lens, [-0.049, y, s * 0.178], 0.057, 0.011, 'x');
          for (let i = -3; i <= 3; i++)
            h.box(black, [-0.055, y, s * 0.178 + 0.013 * i], [0.003, 0.103 - 0.004 * i * i, 0.002]);
        }
    }
  }
  h.flush();
  frame.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    m.userData.tab = 'Parts';
    m.userData.partRanges = [
      {
        part: 'frontBumper',
        first: 0,
        end: (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3,
      },
    ];
  });
}
