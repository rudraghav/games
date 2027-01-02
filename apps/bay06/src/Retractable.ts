import * as T from 'three';
import type { Car } from './model';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mountMiata, roadster } from './Miata';

export const fastback = 'niss240sxclassic';
export const diablo = 'lamdiablosv';
export const hasPopups = (id: string) => id === fastback || id === roadster || id === diablo;

// The S13 source has a folded 10-triangle lid on each side packed in the
// painted shell. Move those exact faces, including all four returns. Smooth
// and Crisp surfaces subdivide each source triangle into four.
function liftFastback(body: T.Group, covers: T.Group, paint: T.Material) {
  const mesh = body.getObjectByName('body_0');
  if (!(mesh instanceof T.Mesh)) return false;
  const source: T.BufferGeometry = mesh.geometry;
  const indices = source.index?.array,
    p = source.attributes.localCar ?? source.attributes.position;
  if (!indices) return false;
  const inside = (i: number) =>
    p.getX(i) > -2.022 &&
    p.getX(i) < -1.682 &&
    p.getY(i) > 0.606 &&
    p.getY(i) < 0.74 &&
    Math.abs(p.getZ(i)) > 0.449 &&
    Math.abs(p.getZ(i)) < 0.742;
  const keep: number[] = [],
    left: number[] = [],
    right: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (!inside(a) || !inside(b) || !inside(c)) {
      keep.push(a, b, c);
      continue;
    }
    const points = p.getZ(a) > 0 ? left : right;
    for (const j of [a, b, c]) points.push(p.getX(j), p.getY(j), p.getZ(j));
  }
  if ((left.length !== 90 && left.length !== 360) || right.length !== left.length) return false;
  const fixed = source.clone();
  fixed.userData = { ...source.userData, shared: false };
  fixed.setIndex(keep);
  mesh.geometry = fixed;
  for (const points of [left, right]) {
    const panel = new T.BufferGeometry();
    panel.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    panel.computeVertexNormals();
    const moving = new T.Mesh(panel, paint);
    moving.position.copy(covers.position).negate();
    moving.name = 'Retractable cover';
    moving.userData.tab = 'Lights';
    covers.add(moving);
  }
  return true;
}

function hardware(
  body: T.Group,
  covers: T.Group,
  mazda: boolean,
  sweep: number,
  rubber: T.Material,
  shallow: boolean,
) {
  const radius = mazda ? 0.012 : 0.005;
  const axle = new T.CylinderGeometry(radius, radius, mazda ? 0.174 : 0.314, 16);
  axle.rotateX(Math.PI / 2);
  // Slot in the inner wing supports the NA's initial rise before rotation.
  if (mazda) axle.scale(1, 2.4, 1).translate(0, 0.0175, 0);
  const socket = mazda
    ? new T.CylinderGeometry(0.066, 0.051, 0.053, 32).rotateZ(Math.PI / 2)
    : null;
  for (const side of [-1, 1]) {
    const pivot = new T.Mesh(axle, rubber);
    pivot.position.copy(covers.position);
    pivot.position.z = (mazda ? 0.543 : 0.593) * side;
    pivot.name = 'Lamp pivot';
    pivot.userData.tab = 'Lights';
    body.add(pivot);
    if (!socket && !shallow) continue;
    if (!socket) {
      // The thin replacement guides have a shallower return than the
      // original sealed beam. Seat it on a flanged box on the back plate.
      const tray = new T.Mesh(new RoundedBoxGeometry(0.047, 0.108, 0.246, 2, 0.009), rubber);
      tray.name = 'Guide carrier';
      tray.userData.tab = 'Lights';
      tray.position.set(-0.293, -0.019, 0.583 * side).applyAxisAngle(new T.Vector3(0, 0, 1), sweep);
      tray.rotation.z = sweep;
      covers.add(tray);
      continue;
    }
    // Stock NA sealed-beam rear cup overlaps both the light canister and
    // the original stamped bucket. Fit it in the fully raised frame.
    const cup = new T.Mesh(socket, rubber);
    cup.name = 'Sealed beam cup';
    cup.userData.tab = 'Lights';
    cup.position.set(-1.629, 0.777, 0.499 * side).sub(covers.position);
    cup.position.applyAxisAngle(new T.Vector3(0, 0, 1), sweep);
    cup.rotation.z = sweep;
    covers.add(cup);
  }
}

// Coordinates of the two lid edges are picked from the 240SX import.
// Build each top and both gussets around the same fixed hinge as the
// lamp, so the housing can rotate as one assembly without changing scale.
function lid(
  parent: T.Group,
  side: number,
  paint: T.Material | undefined,
  rubber: T.Material,
  sweep: number,
) {
  const a = new T.Vector3(0, 0.004, 0.45 * side);
  const b = new T.Vector3(0, 0.004, 0.74 * side);
  const c = new T.Vector3(-0.329, -0.116, 0.452 * side);
  const d = new T.Vector3(-0.299, -0.116, 0.713 * side);
  // The rear bulkhead must sit behind the reflector. Joining the lower
  // corners directly to the leading edge would close off the beam.
  const back = (y: number, z: number) =>
    new T.Vector3(-0.274, y, z * side).applyAxisAngle(new T.Vector3(0, 0, 1), sweep);
  const e = back(-0.087, 0.452),
    f = back(-0.087, 0.713);
  const i = back(0.039, 0.452),
    j = back(0.039, 0.713);
  function sheet(name: string, points: T.Vector3[], tris: number[], material: T.Material) {
    const g = new T.BufferGeometry().setFromPoints(points);
    g.setIndex(tris);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.name = name;
    mesh.userData.tab = 'Lights';
    parent.add(mesh);
  }
  if (paint) sheet('Retractable cover', [a, b, c, d], [0, 2, 1, 1, 2, 3], paint);
  sheet(
    'Lamp side plates',
    [a, b, c, d, e, f, i, j],
    [0, 2, 4, 1, 3, 5, 0, 4, 5, 0, 5, 1, 6, 7, 5, 6, 5, 4],
    rubber,
  );
}

export type LampMotion = {
  angle: number;
  target: number;
  start: (from: number, now: number) => void;
  tick: (now: number, instant: boolean) => boolean;
};

export function retractablePair(body: T.Group, c: Car): LampMotion {
  const mazda = c.model === roadster;
  const sv = c.model === diablo;
  const hinge = sv
    ? new T.Vector3(-1.817, 0.538, 0)
    : mazda
      ? new T.Vector3(-1.454, 0.68, 0)
      : new T.Vector3(-1.685, 0.732, 0);
  const sweep = sv ? 0.768 : mazda ? 0.886 : 0.496;
  const covers = new T.Group();
  covers.name = 'Headlamp hinges';
  covers.position.copy(hinge);
  body.add(covers);
  const rubber = new T.MeshStandardMaterial({
    color: 0x10121a,
    roughness: 0.48,
    side: T.DoubleSide,
  });
  if (sv) {
    // Both complete buckets, including the two painted covers, are one
    // independent part in the artist's file. Preserve the paint coordinates.
    const lid = body.getObjectByName('body_headlamp_doors');
    if (!(lid instanceof T.Mesh) || lid.parent !== body)
      throw Error('Missing Diablo headlamp doors');
    lid.position.sub(hinge);
    covers.add(lid);
  } else if (mazda) {
    if (!mountMiata(body, covers, hinge)) throw Error('MX-5 lamp geometry changed');
  } else {
    const paint = new T.MeshPhysicalMaterial({
      color: c.Bonnet || c.paint,
      metalness: 0.46,
      roughness: 0.21,
      clearcoat: 1,
      side: T.DoubleSide,
    });
    const moved = liftFastback(body, covers, paint);
    for (const side of [-1, 1]) lid(covers, side, moved ? undefined : paint, rubber, sweep);
  }
  if (!sv)
    hardware(
      body,
      covers,
      mazda,
      sweep,
      rubber,
      !!body.getObjectByName('front ' + c.headlightStyle)?.getObjectByName('Guide housing'),
    );
  // The replacement lens uses its measured deployed frame. Keep a second
  // group with that orientation as its rest pose so manual offsets survive.
  const lights = new T.Group();
  lights.position.copy(hinge);
  lights.name = 'Retractable buckets';
  const lenses = body.children.filter((o) => o.name === 'front ' + c.headlightStyle);
  for (const lens of lenses) {
    lens.position.sub(hinge);
    lights.add(lens);
  }
  body.add(lights);
  const target = c.lamps || c.headlightStyle !== 'Stock' ? sweep : 0;
  const pose = (angle: number) => {
    // A short cam stroke clears the rear lip on the Mazda. Both reflectors
    // tuck in behind the leading edge before they rotate through the opening.
    const t = T.MathUtils.clamp(angle / sweep, 0, 1);
    const rise = sv ? 0.008 * t : mazda ? 0.017 * Math.min(t / 0.04, 1) + 0.018 * t : 0;
    covers.position.y = lights.position.y = hinge.y + rise;
    covers.position.x = hinge.x - (mazda ? 0.0013 * Math.sin(Math.PI * Math.min(t / 0.05, 1)) : 0);
    lights.position.x = hinge.x + (mazda ? 0.022 : 0.032) * Math.sin(Math.PI * t ** 0.58);
    covers.rotation.z = -angle;
    lights.rotation.z = sweep - angle;
    lights.visible = angle > 0.02;
  };
  return animateLamps(target, pose);
}

// Five fixed reflectors behind a single drop panel. Keep both vent grilles
// on the panel and leave the light carriers in the bulkhead. The hinge axis
// follows the leading edge of the original panel, in vehicle coordinates.
export function dropPanel(body: T.Group, car: Car): LampMotion | undefined {
  const panel = body.getObjectByName('body_bonnet');
  if (!panel) return;
  const pivot = new T.Group();
  pivot.name = 'Headlight cover';
  pivot.position.set(-2.254, 0.42, 0);
  body.add(pivot);
  for (const part of [
    panel,
    body.getObjectByName('trim_screen'),
    body.getObjectByName('trim_vent'),
  ]) {
    if (part) pivot.attach(part);
  }
  // Upper edges are at 636 mm closed. With the carrier deployed they
  // fall below the bottom of the five lenses at 509 mm.
  return animateLamps(car.lamps || car.headlightStyle !== 'Stock' ? 0.29 : 0, (angle) => {
    pivot.rotation.z = -angle;
  });
}

function animateLamps(target: number, pose: (angle: number) => void): LampMotion {
  let from = target,
    started = 0;
  pose(target);
  const motion: LampMotion = {
    angle: target,
    target,
    start(a, time) {
      from = motion.angle = a;
      started = time;
      pose(a);
    },
    tick(time, instant) {
      if (motion.angle === target) return false;
      const t = instant ? 1 : T.MathUtils.clamp((time - started) / 350, 0, 1);
      motion.angle = t === 1 ? target : T.MathUtils.lerp(from, target, t * t * (3 - 2 * t));
      pose(motion.angle);
      return true;
    },
  };
  return motion;
}
