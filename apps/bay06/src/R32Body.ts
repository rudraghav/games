import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matchesCut, splitReviewedParts } from './FactorySpoiler';
import type { Car } from './model';

const skyline = 'nissskyliner32gt-r';

// The first eight triangles of the grey glazing material face rearwards
// inside the mirror housings. Name them before the window UV pass so they
// get silvering and never receive tint, heater lines or decals.
export function bindR32Windows(scene: T.Group, id: string) {
  if (id !== skyline || scene.getObjectByName('glass_r32')) return;
  if (!splitReviewedParts(scene, [['trim_4', 170, 86, 1137852971, { glass_r32: [8, 86] }]])) return;
  const mirror = scene.getObjectByName('trim_4') as T.Mesh;
  mirror.name = 'mirror_glass_r32';
  const shell = scene.getObjectByName('body_0');
  if (
    shell instanceof T.Mesh &&
    matchesCut(shell.geometry, ['body_0', 3386, 1708, 616841766, []])
  ) {
    // Scale the casing and its silvering about the stalk, keeping the
    // door attachment stationary and the original spoiler indices intact.
    for (const m of [shell, mirror]) {
      const g = m.geometry,
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x < -0.52 || x > -0.43 || y < 0.901 || y > 0.974 || Math.abs(z) < 0.778) continue;
        p.setXYZ(
          i,
          -0.478 + (x + 0.478) * 1.48,
          0.904 + (y - 0.904) * 1.45,
          Math.sign(z) * (0.78 + (Math.abs(z) - 0.78) * 1.5),
        );
      }
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  }

  // All six sheets are disjoint. The wraparound corners of these screens
  // split up to four normals at one point, beyond the generic 11 degree
  // smoothing limit. Average only coincident vertices on this known mesh.
  const { position, normal } = (scene.getObjectByName('glass_r32') as T.Mesh).geometry.attributes;
  const corners = new Map<string, T.Vector3>();
  const keys = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join('/');
    const axis = corners.get(key) ?? new T.Vector3();
    corners.set(key, axis.add(new T.Vector3().fromBufferAttribute(normal, i)));
    return key;
  });
  for (const axis of corners.values()) axis.normalize();
  for (const [i, key] of keys.entries()) {
    const n = corners.get(key)!;
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

type XY = [number, number];
const finish = (color: string, roughness = 0.66, metalness = 0.04) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });

function cabin(root: T.Group, c: Car) {
  const cloth = finish(c.seats, c.fabric === 'Leather' ? 0.42 : 0.83);
  const dash = finish(c.dash),
    wheel = finish(c.steering),
    lining = finish(c.leather);
  function pad(
    name: string,
    material: T.Material,
    at: [number, number, number],
    size: [number, number, number],
    radius: number,
    rake = 0,
  ) {
    const m = new T.Mesh(new RoundedBoxGeometry(...size, 2, radius), material);
    m.name = name;
    m.position.set(...at);
    m.rotation.z = rake;
    m.userData.tab = 'Cabin';
    root.add(m);
  }
  // The donor has no interior. Enclose the wheel wells and boot below
  // the beltline before adding the silhouettes visible through the screens.
  pad('Cabin lining', lining, [0.24, 0.522, 0], [2.04, 0.23, 1.49], 0.05);
  pad('Parcel shelf', lining, [1.19, 0.836, 0], [0.78, 0.146, 1.38], 0.05);
  pad('Rear bench', cloth, [0.916, 0.789, 0], [0.176, 0.387, 1.31], 0.071, -0.27);
  pad('Dashboard', dash, [-0.573, 0.794, 0], [0.58, 0.161, 1.402], 0.063);
  pad('Instrument binnacle', dash, [-0.442, 0.876, -0.355], [0.252, 0.14, 0.404], 0.068);
  pad('Headliner', lining, [0.35, 1.221, 0], [1.108, 0.024, 1.092], 0.011);
  pad('Steering hub', wheel, [-0.207, 0.798, -0.355], [0.1, 0.105, 0.327], 0.044, 0.427);
  pad('Rear view mirror', wheel, [-0.245, 1.157, 0], [0.052, 0.065, 0.223], 0.018);
  pad('Mirror stalk', wheel, [-0.216, 1.19, 0], [0.041, 0.091, 0.021], 0.008, -0.78);
  for (const side of [-1, 1]) {
    const z = side * 0.355;
    pad('Seat back', cloth, [0.308, 0.735, z], [0.145, 0.562, 0.461], 0.068, -0.245);
    pad('Head restraint', cloth, [0.392, 1.064, z], [0.136, 0.167, 0.275], 0.053, -0.164);
    pad('Door card', lining, [0.073, 0.708, side * 0.718], [1.343, 0.313, 0.069], 0.032);
  }
  const rim = new T.Mesh(new T.TorusGeometry(0.169, 0.016, 10, 48), wheel);
  rim.name = 'RHD steering wheel';
  rim.position.set(-0.178, 0.811, -0.355);
  rim.rotation.set(0, Math.PI / 2, 0.427, 'ZYX');
  rim.userData.tab = 'Cabin';
  root.add(rim);
}

// The exported floor turns down below the wheel centre but the rear
// face of each front arch is open above it. Carry the flange to the
// 450 mm inner shield, staying aft of the tyre on both sides.
function archReturns(root: T.Group) {
  const rim = [
    [-923, 196, 896],
    [-927, 218, 896],
    [-930, 251, 896],
    [-934, 274, 896],
    [-935, 285, 896],
    [-968, 427, 898],
    [-969, 430, 899],
    [-1035, 541, 899],
    [-1135, 628, 900],
  ];
  const xyz: number[] = [],
    indices: number[] = [];
  for (const side of [-1, 1])
    for (const [i, [x, y, z]] of rim.entries()) {
      const n = xyz.length / 3;
      xyz.push(x / 1000, y / 1000, (side * (z - 2)) / 1000, (x + 15) / 1000, y / 1000, side * 0.45);
      if (i) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  const g = new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    .setIndex(indices);
  g.computeVertexNormals();
  const m = finish('#0e0e10', 0.9);
  m.side = T.DoubleSide;
  const mesh = new T.Mesh(g, m);
  mesh.name = 'Front arch returns';
  mesh.userData.tab = 'Body';
  root.add(mesh);
}

// Clip each projected strip to the retained shell triangles. Interpolating
// Z at each crossing follows the flare and stops at a replacement skirt.
// Coordinates are millimetres in the levelled body frame.
function mouldings(root: T.Group, skin: T.Mesh, trim: T.Mesh, c: Car) {
  const gaps: number[] = [],
    reveals: number[] = [];
  const strokes: { a: XY; b: XY; radius: number; out: number[] }[] = [];
  function line(points: XY[], width: number, out = gaps) {
    for (let i = 1; i < points.length; i++)
      strokes.push({ a: points[i - 1], b: points[i], radius: width / 2, out });
  }
  // R32 coupe. Follow the rear edge behind the flush handle, then turn
  // forward at the kick-up in the lower pressing.
  line(
    [
      [-624, 872],
      [-666, 783],
      [-681, 668],
      [-683, 462],
      [-670, 313],
      [-659, 291],
      [-639, 286],
      [435, 278],
      [455, 283],
      [481, 317],
      [527, 405],
      [548, 448],
      [554, 654],
      [545, 789],
      [538, 888],
    ],
    6,
  );
  line(
    [
      [-808, 451],
      [-686, 449],
      [548, 439],
      [877, 438],
    ],
    4,
  );
  if (c.skirtStyle === 'Stock') {
    line(
      [
        [-858, 231],
        [462, 220],
        [812, 220],
      ],
      8,
    );
    line(
      [
        [-858, 225],
        [462, 214],
        [812, 214],
      ],
      5,
      reveals,
    );
  }

  for (const mesh of [skin, trim]) {
    const {
      index,
      attributes: { position: p },
    } = mesh.geometry;
    const read = (i: number) =>
      new T.Vector3().fromBufferAttribute(p, index ? index.getX(i) : i).multiplyScalar(1000);
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      const a = read(i),
        b = read(i + 1),
        d = read(i + 2);
      const side = Math.sign(a.z);
      if (
        Math.min(side * a.z, side * b.z, side * d.z) < 720 ||
        T.Triangle.getNormal(a, b, d, new T.Vector3()).z * side < 0.35
      )
        continue;
      const left = Math.min(a.x, b.x, d.x),
        right = Math.max(a.x, b.x, d.x),
        low = Math.min(a.y, b.y, d.y),
        high = Math.max(a.y, b.y, d.y);
      for (const {
        a: [x, y],
        b: [u, v],
        radius: r,
        out,
      } of strokes) {
        if (
          Math.min(u, x) > right + 2 * r ||
          Math.max(u, x) < left - 2 * r ||
          Math.min(y, v) > high + 2 * r ||
          Math.max(y, v) < low - 2 * r
        )
          continue;
        const len = Math.hypot(u - x, v - y),
          dx = (u - x) / len,
          dy = (v - y) / len;
        let poly = [a, b, d];
        for (const [nx, ny, limit] of [
          [dx, dy, len + 1],
          [-dx, -dy, 1],
          [dy, -dx, r],
          [-dy, dx, r],
        ]) {
          const next: T.Vector3[] = [];
          const dist = (p: T.Vector3) => (p.x - x) * nx + (p.y - y) * ny - limit;
          let last = poly[poly.length - 1],
            prev = dist(last);
          for (const point of poly) {
            const cur = dist(point);
            if (cur > 0 !== prev > 0) next.push(last.clone().lerp(point, prev / (prev - cur)));
            if (cur <= 0) next.push(point);
            last = point;
            prev = cur;
          }
          poly = next;
          if (poly.length < 3) break;
        }
        for (let k = 2; k < poly.length; k++)
          for (const p of [poly[0], poly[k - 1], poly[k]])
            out.push(p.x / 1000, p.y / 1000, (p.z + side * 1.2) / 1000);
      }
    }
  }
  for (const [out, name, mat] of [
    [gaps, 'Door shuts', finish('#13161a', 0.78)],
    [reveals, 'Sill reveal', finish(c.skirtPaint || c.paint, 0.26, 0.47)],
  ] as const) {
    if (!out.length) continue;
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.name = name;
    m.userData.tab = 'Body';
    root.add(m);
  }
}

export function dressR32Body(body: T.Group, c: Car) {
  if (
    c.model !== skyline ||
    !body.getObjectByName('glass_r32') ||
    body.getObjectByName('R32 details')
  )
    return;
  const trim = body.getObjectByName('trim_1'),
    skin = body.getObjectByName('body_0');
  if (!(trim instanceof T.Mesh && skin instanceof T.Mesh)) return;
  const root = new T.Group();
  root.name = 'R32 details';
  body.add(root);
  if (c.trim === '#242830') {
    trim.material = finish('#14161a', 0.48, 0.13);
    trim.material.side = T.DoubleSide;
  }
  cabin(root, c);
  archReturns(root);
  mouldings(root, skin, trim, c);
}
