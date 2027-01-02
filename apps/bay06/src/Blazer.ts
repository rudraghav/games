import * as T from 'three';
import { Hardware } from './hardware';
import type { Car } from './model';

// Outside skin at 1034 mm above the ground, measured independently on
// both sides. Split the bright channel at each door shut. The rear stops
// before the lamp return. Its lower leg beds into the panel under the bead.
type Rail = [x: number, left: number, right: number][];
const profiles: Rail[] = [
  [
    [-2215, 984, 983],
    [-2010, 982, 981],
    [-1945, 990, 989],
    [-1320, 993, 992],
    [-1140, 993, 992],
    [-1065, 985, 984],
    [-770, 988, 987],
  ],
  [
    [-736, 986, 986],
    [-650, 987, 986],
    [235, 987, 986],
    [310, 987, 986],
  ],
  [
    [345, 987, 985],
    [720, 988, 986],
    [910, 983, 981],
    [1570, 983, 981],
    [1730, 990, 987],
    [2000, 989, 987],
    [2090, 987, 985],
  ],
];

function moulding(side: number, path: Rail, strip: boolean, pin: boolean) {
  const section = strip
    ? [
        [-8, 7],
        [-8, 11],
        [-6, 13],
        [6, 13],
        [8, 11],
        [8, 7],
      ]
    : [
        [-16, -9],
        [-16, 5],
        [-14, 9],
        [-11, 10],
        [11, 10],
        [14, 9],
        [16, 5],
        [16, -9],
      ];
  const xyz: number[] = [],
    indices: number[] = [];
  const count = section.length;
  for (const [i, [x, left, right]] of path.entries()) {
    const edge = strip ? (i === 0 ? 6 : i === path.length - 1 ? -6 : 0) : 0;
    const seat = side > 0 ? left : right;
    for (const [j, [h, d]] of section.entries()) {
      const height = pin ? h * 0.35 : h;
      const z = seat - height * 0.22 + (pin && d > 0 ? d * 0.63 : d);
      xyz.push((x + edge) / 1000, (1034 + height) / 1000, (side * z) / 1000);
      const a = i * count + j,
        b = i * count + ((j + 1) % count);
      if (i) indices.push(a - count, a, b, b, b - count, a - count);
      if ((i === 0 || i === path.length - 1) && j >= 2) {
        const start = i * count;
        if (i) indices.push(start, a, a - 1);
        else indices.push(start, a - 1, a);
      }
    }
  }
  if (side < 0) indices.reverse();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function sideTrim(parent: T.Group, car: Car, metal: T.Material, trim: T.Material) {
  const style = car.arches.moulding;
  if (!style || style === 'Delete') return;
  const centre =
    style === 'Trim colour' || style === 'Pinstripe'
      ? trim
      : new T.MeshStandardMaterial({
          color: style === 'Body colour' ? car.paint : '#131619',
          metalness: style === 'Body colour' ? 0.48 : 0.05,
          roughness: style === 'Body colour' ? 0.25 : 0.54,
        });
  const rails = new T.Group();
  rails.name = 'Blazer side mouldings';
  for (const side of [-1, 1])
    for (const path of profiles) {
      const add = (insert: boolean, material: T.Material) => {
        const mesh = new T.Mesh(moulding(side, path, insert, style === 'Pinstripe'), material);
        mesh.name = insert ? 'Moulding insert' : 'Moulding channel';
        mesh.userData.tab = 'Body';
        rails.add(mesh);
      };
      add(false, style === 'Trim colour' ? trim : metal);
      if (style !== 'Pinstripe') add(true, centre);
    }
  parent.add(rails);
}

// Finishing parts sit on the surveyed K5 stampings. Keep them separate
// from the original cuttable panels and render only the current assembly.
export function dressBlazer(body: T.Group, c: Car) {
  if (c.model !== 'cheblazerk5' || !body.getObjectByName('chrome_light_surround')) return;
  const metal = new T.MeshStandardMaterial({ color: 0xced5dc, metalness: 0.91, roughness: 0.21 });
  const satin = new T.MeshStandardMaterial({ color: 0x9ba2a7, metalness: 0.76, roughness: 0.35 });
  const black = new T.MeshStandardMaterial({ color: c.trim, metalness: 0.16, roughness: 0.46 });
  const recess = new T.MeshStandardMaterial({ color: 0x101215, metalness: 0.2, roughness: 0.68 });
  const amber = new T.MeshPhysicalMaterial({
    color: 0xf38a1f,
    metalness: 0.31,
    roughness: 0.21,
    clearcoat: 1,
    emissive: 0xe86009,
    emissiveIntensity: c.lamps ? 1.3 : 0.07,
  });
  const fittings = new T.Group();
  fittings.name = 'Blazer brightwork';
  const shell = new Hardware(fittings, 'Body'),
    lamps = new Hardware(fittings, 'Lights');
  sideTrim(fittings, c, metal, black);
  // The five removable bars are part of the source. A radiator in shadow
  // and five narrow uprights remain visible between them only at Stock.
  if (c.grilleStyle === 'Stock') {
    shell.box(recess, [-2.214, 1.014, 0], [0.012, 0.273, 1.203]);
    for (let i = -2; i <= 2; i++)
      shell.box(satin, [-2.229, 1.014, 0.227 * i], [0.012, 0.257, 0.012]);
    for (let i = -12; i <= 12; i++)
      shell.box(black, [-2.222, 1.014, 0.047 * i], [0.004, 0.248, 0.006]);
  }
  for (const y of [0.88, 1.148]) shell.box(metal, [-2.242, y, 0], [0.014, 0.014, 1.214]);
  for (const sign of [-1, 1]) {
    const z = sign * 0.7656 + 0.0014;
    shell.box(metal, [-2.242, 1.014, sign * 0.601], [0.014, 0.264, 0.014]);
    if (c.headlightStyle === 'Stock') {
      for (const [radius, tube, material] of [
        [0.088, 0.007, metal],
        [0.097, 0.003, black],
      ] as const) {
        const ring = new T.Mesh(new T.TorusGeometry(radius, tube, 8, 48), material);
        ring.name = 'Sealed beam retaining ring';
        ring.userData.tab = 'Lights';
        ring.position.set(-2.236, 1.012, z);
        ring.rotation.y = Math.PI / 2;
        fittings.add(ring);
      }
    }
    // The position lamps stay on the upper fascia during bumper swaps.
    lamps.box(black, [-2.242, 0.818, z], [0.014, 0.062, 0.209]);
    lamps.box(metal, [-2.248, 0.818, z], [0.008, 0.053, 0.199]);
    lamps.box(amber, [-2.254, 0.818, z], [0.014, 0.043, 0.186]);
    for (const off of [-0.081, 0.081])
      lamps.rod(metal, [-2.261, 0.818, z + off], 0.003, 0.003, 'x');
    // The two amber side markers sit on the wing, below the belt moulding.
    const flank = sign * 0.991;
    lamps.box(recess, [-2.125, 0.903, flank], [0.156, 0.064, 0.014]);
    lamps.box(metal, [-2.125, 0.903, flank + sign * 0.008], [0.148, 0.057, 0.008]);
    lamps.box(amber, [-2.125, 0.903, flank + sign * 0.013], [0.133, 0.046, 0.007]);
    for (let k = -5; k <= 5; k++)
      lamps.box(amber, [-2.125 + k * 0.011, 0.903, flank + sign * 0.017], [0.003, 0.04, 0.002]);
    // Edge trim follows the side returns of the original tall lenses.
    const tz = 0.001 + sign * 0.9235;
    if (c.tailStyle === 'Stock') {
      for (const y of [0.837, 1.045]) lamps.box(metal, [2.249, y, tz], [0.012, 0.009, 0.136]);
      for (const edge of [-0.063, 0.063])
        lamps.box(metal, [2.247, 0.941, tz + edge], [0.012, 0.208, 0.008]);
      lamps.box(black, [2.247, 0.889, tz], [0.009, 0.006, 0.12]);
      lamps.box(satin, [2.249, 0.864, tz], [0.009, 0.04, 0.113]);
      for (let i = -2; i <= 2; i++)
        lamps.box(metal, [2.255, 0.864, tz + i * 0.021], [0.003, 0.039, 0.002]);
      for (const y of [0.903, 1.029]) lamps.rod(satin, [2.247, y, tz], 0.004, 0.011, 'x');
    } else {
      // A replacement module attaches to a dark bucket, never to a red
      // stock lens. Fill the same return into the rear quarter panel.
      lamps.box(recess, [2.181, 0.9405, tz], [0.119, 0.207, 0.133]);
    }
    // Both polished bumper rails are actual source meshes. Bolt heads
    // and impact rubbers must leave the chassis with their respective rail.
    if (c.frontBumper === 'Stock') {
      for (const off of [0.39, 0.82])
        shell.rod(metal, [-2.35, 0.661, sign * off], 0.014, 0.012, 'x');
      shell.box(black, [-2.347, 0.596, sign * 0.528], [0.018, 0.037, 0.796]);
    }
    if (c.rearBumper === 'Stock') {
      for (const off of [0.277, 0.74])
        shell.rod(metal, [2.349, 0.634, sign * off], 0.014, 0.013, 'x');
      shell.box(black, [2.341, 0.552, sign * 0.549], [0.016, 0.033, 0.726]);
    }
    // Seat the pull and cylinder on the sloping upper door skin.
    shell.box(black, [0.165, 1.134, sign * 0.962], [0.177, 0.036, 0.015], [-0.29 * sign, 0, 0]);
    shell.box(metal, [0.165, 1.138, sign * 0.973], [0.159, 0.023, 0.019], [-0.29 * sign, 0, 0]);
    shell.rod(satin, [0.217, 1.068, sign * 0.98], 0.014, 0.016, 'z');
  }
  shell.box(black, [2.219, 1.222, 0.001], [0.014, 0.056, 0.243]);
  shell.box(metal, [2.23, 1.231, 0.001], [0.022, 0.021, 0.205]);
  shell.rod(metal, [2.229, 1.167, 0.001], 0.016, 0.011, 'x');
  for (const y of [0.851, 1.048]) shell.box(metal, [2.25, y, 0.001], [0.012, 0.011, 1.71]);
  shell.flush();
  lamps.flush();
  body.add(fittings);
}
