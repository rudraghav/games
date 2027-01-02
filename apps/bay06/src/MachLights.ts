import * as T from 'three';
import type { Socket } from './OpticsFit';
import type { Aperture } from './OpticsReplace';
import { stockCoordinates } from './Replace';

// The open door changes the bounding-box centre. The round castings are
// 1341.26 mm apart, but in this GLB their midpoint is 274.04 mm off zero.
// Measure the two lamps independently so a recentered source still fits.
type Seat = { z: number; y: number; depth: number };
type Points = T.BufferAttribute | T.InterleavedBufferAttribute;
function dome(p: Points, indices: T.BufferAttribute, side: number): Seat | undefined {
  const box = new T.Box3();
  const point = new T.Vector3();
  let triangles = 0;
  for (let i = 0; i < indices.count; i += 3) {
    point.fromBufferAttribute(p, indices.getX(i));
    // The two rectangular grille lights sit another 80 mm forward. The
    // parking lights are below the bumper, at a height of 334–384 mm.
    if (point.z * side <= 0 || point.x < -2.169 || point.x > -2.155 || point.y < 0.54) continue;
    triangles++;
    for (let j = 0; j < 3; j++)
      box.expandByPoint(point.fromBufferAttribute(p, indices.getX(i + j)));
  }
  if (triangles !== 1408) return;
  const bounds = box.getSize(point);
  if (
    Math.abs(bounds.z - 0.167) > 0.001 ||
    Math.abs(bounds.y - 0.167) > 0.001 ||
    Math.abs(bounds.x - 0.01) > 0.001
  )
    return;
  const { y, z } = box.getCenter(point);
  if (Math.abs(y - 0.63005) > 0.001) return;
  return { z, y, depth: -box.max.x };
}

function backed(p: Points, indices: T.BufferAttribute, seat: Seat) {
  // Require a complete rolled return on the actual reflector cup. No part
  // of the wing, grille or old lens dome counts as the new module's seat.
  let arc = 0;
  for (let i = 0; i < indices.count; i++) {
    const k = indices.getX(i);
    if (Math.abs(p.getX(k) + seat.depth) > 0.003) continue;
    const y = p.getY(k) - seat.y,
      z = p.getZ(k) - seat.z;
    const radius = Math.hypot(y, z);
    if (radius < 0.083 || radius > 0.088) continue;
    arc |= 1 << (Math.round((Math.atan2(y, z) * 8) / Math.PI) & 15);
  }
  return arc === 0xffff;
}

function retainers(body: T.Group, seats: Seat[]) {
  // The OE bucket is 174.7 mm across its rolled edge. Seat each new
  // 168 mm module within it, against an annular stop with a turned bead.
  // The ring is fixed to the bucket, not to a manually displaced lamp.
  const section = [
    [0.0819, -0.018],
    [0.0845, -0.018],
    [0.0853, -0.003],
    [0.0874, -0.002],
    [0.0874, 0.002],
    [0.086, 0.004],
    [0.0845, 0.004],
    [0.0834, 0.0025],
    [0.0834, -0.004],
    [0.0819, -0.018],
  ].map(([r, d]) => new T.Vector2(r, d));
  const metal = new T.MeshStandardMaterial({
    color: '#acb2b9',
    metalness: 0.92,
    roughness: 0.21,
    side: T.DoubleSide,
  });
  for (const seat of seats) {
    const ring = new T.Mesh(new T.LatheGeometry(section, 72).rotateZ(Math.PI / 2), metal);
    ring.name = 'Sealed beam retainer';
    ring.position.set(-seat.depth, seat.y, seat.z);
    ring.userData.tab = 'Lights';
    body.add(ring);
  }
}

export function machLamp(body: T.Group) {
  const pane = body.getObjectByName('headlight_1');
  const cup = body.getObjectByName('headlight_0');
  if (!(pane instanceof T.Mesh) || !(cup instanceof T.Mesh) || !pane.visible || !cup.visible)
    return;
  const index = pane.geometry.index,
    rim = cup.geometry.index;
  if (!index || !rim || index.count !== 2936 * 3) return;
  body.updateWorldMatrix(true, true);
  const inv = body.matrixWorld.clone().invert();
  const points = stockCoordinates(pane, inv);
  const plus = dome(points, index, 1),
    minus = dome(points, index, -1);
  if (!plus || !minus || Math.abs(plus.z - minus.z - 1.34126) > 0.001) return;
  const reflector = stockCoordinates(cup, inv);
  if (!backed(reflector, rim, plus) || !backed(reflector, rim, minus)) return;
  const point = new T.Vector3();
  return {
    socket(side: number): Socket {
      const seat = side > 0 ? plus : minus;
      // Guide returns extend 18 mm aft. The seat lands inside the rolled
      // lip, and the front of the housing meets the original convex glass.
      return [seat.depth - 0.003, seat.y, Math.abs(seat.z), 0.168, 0.168];
    },
    replace(node: T.Mesh, opening: Aperture) {
      if (node !== pane || pane.geometry.index !== index) return;
      // The generic cutter mirrors about Z=0. Reflect inside the pair's
      // actual centre instead, then apply the full manual calibration.
      const covered = new Uint8Array(points.count);
      for (let i = 0; i < points.count; i++) {
        point.fromBufferAttribute(points, i);
        if (point.x < -2.169 || point.x > -2.155 || point.y < 0.54) continue;
        if (point.z < 0) point.z = minus.z + plus.z - point.z;
        point.applyMatrix4(opening.inverse);
        if (
          point.x >= -0.063 &&
          point.x <= 0.0145 &&
          Math.hypot(point.y, point.z) <= opening.height * 0.499
        )
          covered[i] = 1;
      }
      const keep: number[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i),
          b = index.getX(i + 1),
          c = index.getX(i + 2);
        if (!covered[a] || !covered[b] || !covered[c]) keep.push(a, b, c);
      }
      if (keep.length === index.count) return;
      const g = node.geometry.clone();
      g.userData = { ...node.geometry.userData, shared: false };
      g.clearGroups();
      g.setIndex(keep);
      node.geometry = g;
      if (index.count - keep.length === 2 * 1408 * 3) retainers(body, [plus, minus]);
    },
  };
}
