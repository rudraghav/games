import * as T from 'three';
import type { Car } from './model';
import { Hardware } from './hardware';
import { studyGrilleParts } from './SedanGrille';

// The lower door moulding follows the stamping, which bows out over the
// sill and turns back in by 13 mm near the front hinge. Sweep the ribbed
// section along those stations. The return behind each end meets the door.
function kickPanel(side: number, finish: T.Material) {
  const xyz: number[] = [],
    colours: number[] = [],
    indices: number[] = [];
  const rows: [number, number, number][] = [
    [311, 696, 0.31],
    [317, 709, 0.63],
    [324, 716, 1],
  ];
  for (let i = 0; i < 6; i++) {
    const y = 332 + 35 * i,
      z = 716 + 1.4 * i;
    rows.push([y, z, 1], [y + 6, z - 4, 0.53], [y + 11, z - 4, 0.44], [y + 17, z, 0.87]);
  }
  rows.push([542, 724, 1], [549, 717, 0.84], [550, 697, 0.39]);
  for (const [x, taper] of [
    [-591, 24],
    [-589, 7],
    [-583, 0],
    [-467, 0],
    [393, 0],
    [408, 1],
    [413, 8],
    [414, 24],
  ]) {
    for (const [y, z, shade] of rows) {
      const dip = 13 * T.MathUtils.smoothstep(y, 451, 554) * T.MathUtils.smoothstep(-x, 463, 589);
      const i = xyz.length / 3;
      xyz.push(x / 1000, y / 1000, (side * (z - dip - taper)) / 1000);
      colours.push(shade, shade, shade);
      if (i >= rows.length && i % rows.length !== 0) {
        const a = i - rows.length;
        indices.push(a - 1, i - 1, i, a - 1, i, a);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('localCar', geometry.attributes.position);
  geometry.computeVertexNormals();
  const node = new T.Mesh(geometry, finish);
  node.name = 'Panda ribbed moulding';
  node.userData = {
    tab: 'Parts',
    partRanges: [{ part: 'skirtStyle', first: 0, end: indices.length / 3 }],
  };
  return node;
}

export function dressPanda(body: T.Group, c: Car) {
  if (c.model !== 'fiapanda' || !body.getObjectByName('grill_panda')) return;
  for (const name of [...(studyGrilleParts(c.model) ?? []), 'trim_sill_pair']) {
    const mesh = body.getObjectByName(name);
    if (!(mesh instanceof T.Mesh) || !mesh.visible) continue;
    mesh.userData.tab = 'Parts';
    mesh.userData.partRanges = [
      {
        part: name === 'trim_sill_pair' ? 'skirtStyle' : 'grilleStyle',
        first: 0,
        end: mesh.geometry.index.count / 3,
      },
    ];
  }
  const parts = new T.Group();
  parts.name = 'Panda hardware';
  const black = new T.MeshStandardMaterial({ color: 0x15171b, metalness: 0.09, roughness: 0.52 });
  const trim = new T.MeshStandardMaterial({ color: c.trim, metalness: 0.16, roughness: 0.42 });
  const lock = new T.MeshStandardMaterial({ color: 0xbcc0c4, metalness: 0.86, roughness: 0.28 });
  const moulding =
    c.skirtStyle === 'Stock'
      ? new T.MeshStandardMaterial({
          color: c.skirtPaint || c.trim,
          metalness: 0.17,
          roughness: 0.53,
          side: T.DoubleSide,
          vertexColors: true,
        })
      : undefined;
  const hardware = new Hardware(parts, 'Body');
  for (const side of [-1, 1]) {
    if (moulding) parts.add(kickPanel(side, moulding));
    // The latch sits just below the front window. Its return is
    // buried in the taper of the door, including the steeper right edge.
    const angle: [number, number, number] = [-0.17 * side, -0.055 * side, 0];
    hardware.box(black, [0.318, 0.785, side * 0.687], [0.155, 0.056, 0.018], angle);
    hardware.box(trim, [0.311, 0.795, side * 0.699], [0.126, 0.021, 0.021], angle);
    hardware.rod(lock, [0.367, 0.736, side * 0.696], 0.012, 0.014, 'z');
    hardware.box(black, [0.367, 0.736, side * 0.703], [0.002, 0.011, 0.002]);
    // Wipe seals bridge the bottoms of the two glass apertures.
    hardware.box(
      black,
      [-0.075, 0.887, side * 0.649],
      [0.948, 0.018, 0.025],
      [-0.29 * side, -0.021 * side, 0],
    );
    hardware.box(
      black,
      [0.829, 0.904, side * 0.654],
      [0.71, 0.016, 0.023],
      [-0.29 * side, 0.011 * side, 0],
    );
  }
  hardware.box(black, [1.612, 0.765, 0], [0.023, 0.056, 0.235], [0, 0, -0.15]);
  hardware.box(trim, [1.626, 0.778, 0], [0.021, 0.022, 0.222]);
  hardware.rod(lock, [1.616, 0.711, 0], 0.014, 0.032, 'x');
  hardware.box(black, [1.632, 0.711, 0], [0.002, 0.012, 0.002]);
  // Resting rear wiper on the inclined hatch, clear of the window print.
  hardware.rod(black, [1.592, 0.892, 0.248], 0.021, 0.043, 'x');
  hardware.box(black, [1.587, 0.923, 0.093], [0.017, 0.016, 0.329], [0.19, 0.15, 0]);
  hardware.box(trim, [1.555, 0.955, -0.114], [0.021, 0.016, 0.489]);
  hardware.flush();
  body.add(parts);
}
