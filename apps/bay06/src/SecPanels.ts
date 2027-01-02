import * as T from 'three';
import { splitReviewedParts } from './FactorySpoiler';
import type { AeroKey } from './AeroFields';
import roles from './SecFaces.json';

// The five swatches in body_8 mix paint, hardware and window trim. The
// paired door, bonnet and boot skins have independent indexed edges even
// where the seam coordinates coincide. The same sill runs through both
// meshes. Only split the pair when both decoded topologies match.
export function bindSecPanels(scene: T.Group) {
  if (
    !splitReviewedParts(scene, [
      ['body_8', 9332, 10802, 2930861179, roles.skin],
      ['trim_9', 926, 1088, 873190145, roles.fascia],
    ])
  )
    return false;
  scene.getObjectByName('trim_9')!.name = 'trim_sec_rocker_plastic';
  return true;
}

type Point = [number, number, number];
type Panels = {
  part: AeroKey;
  patch: (
    finish: 'shadow' | 'trim',
    across: number,
    up: number,
    at: (u: number, v: number) => Point,
  ) => void;
};

// Measured paths around the inside of the upper chrome return in mm.
// The centre stands 40 mm ahead of the corners. The perimeter has a
// small step at 229 mm that a symmetric rectangle would cut through.
function path(points: Point[], axis: 1 | 2) {
  const start = points[0][axis],
    span = points.at(-1)![axis] - start;
  return (t: number): Point => {
    const d = start + span * t;
    let i = 1;
    while (i < points.length - 1 && points[i][axis] < d) i++;
    const a = points[i - 1],
      b = points[i];
    const k = (d - a[axis]) / (b[axis] - a[axis]);
    return [
      T.MathUtils.lerp(a[0], b[0], k),
      T.MathUtils.lerp(a[1], b[1], k),
      T.MathUtils.lerp(a[2], b[2], k),
    ];
  };
}
const bottom = path(
  [
    [-2360, 646, 0],
    [-2347, 648, 213],
    [-2346, 645, 229],
    [-2340, 649, 322],
    [-2320, 660, 438],
  ],
  2,
);
const top = path(
  [
    [-2306, 839, 0],
    [-2293, 829, 224],
    [-2292, 825, 241],
    [-2286, 824, 339],
    [-2277, 805, 458],
  ],
  2,
);
const side = path(
  [
    [-2320, 660, 438],
    [-2321, 688, 463],
    [-2300, 759, 475],
    [-2277, 805, 458],
  ],
  1,
);
const spine = path(
  [
    [-2360, 646, 0],
    [-2361, 689, 0],
    [-2346, 759, 0],
    [-2306, 839, 0],
  ],
  1,
);

function opening(u: number, v: number, depth: number): Point {
  const t = 2 * u - 1,
    q = Math.abs(t),
    mix = T.MathUtils.lerp;
  const a = bottom(q),
    b = top(q),
    r = side(v);
  const centreBend = spine(v)[0] - mix(-2360, -2306, v);
  const edgeBend = r[0] - mix(-2320, -2277, v);
  return [
    (mix(a[0], b[0], v) + mix(centreBend, edgeBend, q)) / 1000 - depth,
    mix(a[1], b[1], v) / 1000,
    (t * r[2]) / 1000,
  ];
}

// Remove only the grille pack on the live clone. The chrome rim stays
// on the bonnet and the low slats remain attached to the front bumper.
export function openSecGrille(body: T.Group, panels: Panels) {
  const slats = body.getObjectByName('chrome_sec_slats');
  const plate = body.getObjectByName('grill_sec_back');
  if (!(slats instanceof T.Mesh) || !slats.visible || !(plate instanceof T.Mesh) || !plate.visible)
    return;
  for (const mesh of [slats, plate]) {
    mesh.visible = false;
    mesh.userData.removedTriangles = mesh.geometry.index.count / 3;
  }
  panels.part = 'grilleStyle';
  // Recess the new core 10 mm. Give it a dark backing and side walls
  // that run slightly into the lip to seal the sub-millimetre rounding.
  panels.patch('shadow', 56, 16, (u, v) => opening(u, v, -0.038));
  for (const t of [0, 1]) {
    for (const across of [true, false]) {
      panels.patch('trim', across ? 56 : 24, 2, (u, v) => {
        const x = across ? u : t,
          y = across ? t : u;
        return opening(x + (x - 0.5) * 0.005 * v, y + (y - 0.5) * 0.026 * v, -0.038 + 0.041 * v);
      });
    }
  }
  return (u: number, v: number, depth: number) => opening(u, v, depth - 0.01);
}
