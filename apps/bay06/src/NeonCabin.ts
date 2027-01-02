import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { auxiliaryInstrument, instrument } from './Instrument';
import { Hardware } from './hardware';
import type { Car } from './model';

type Point = [number, number, number];
const finish = (color: string, roughness = 0.66, metalness = 0.025) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });

function part(
  parent: T.Group,
  name: string,
  shape: T.BufferGeometry,
  material: T.Material,
  at: Point,
) {
  const mesh = new T.Mesh(shape, material);
  mesh.name = name;
  mesh.position.set(...at);
  mesh.userData.tab = 'Cabin';
  parent.add(mesh);
  return mesh;
}

// Horizontal sections of the reclining front seat, in millimetres.
// The shoulder narrows under the headrest as the side glass curves inward.
const sections = [
  [405, 62, 98, 198],
  [462, 67, 104, 230],
  [544, 76, 92, 233],
  [607, 84, 84, 230],
  [676, 101, 75, 227],
  [793, 134, 69, 219],
  [905, 163, 67, 219],
  [939, 172, 64, 214],
  [973, 182, 57, 193],
  [991, 187, 38, 156],
  [996, 187, 4, 105],
];

function frontBackrest() {
  const xyz: number[] = [],
    rgb: number[] = [],
    faces: number[] = [];
  const count = 64;
  const soften = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.58);
  for (const [i, [y, x, depth, width]] of sections.entries()) {
    const inset = T.MathUtils.smoothstep(y, 430, 595) * (1 - T.MathUtils.smoothstep(y, 896, 981));
    for (let j = 0; j < count; j++) {
      const a = (2 * Math.PI * j) / count;
      const z = soften(Math.sin(a));
      const front = Math.max(0, Math.cos(a));
      const bolster = Math.exp(-(((Math.abs(z) - 0.83) / 0.142) ** 2));
      const seam = Math.exp(-(((Math.abs(z) - 0.61) / 0.064) ** 2));
      const relief = front * inset * (45 * bolster - 7 * seam);
      const tone = 0.72 + inset * front * (0.53 - 0.8 * seam);
      xyz.push((x - depth * soften(Math.cos(a)) - relief) / 1000, y / 1000, (width * z) / 1000);
      rgb.push(tone, tone, tone);
      const k = i * count + j,
        next = i * count + ((j + 1) % count);
      if (i) faces.push(k - count, next - count, k, next - count, next, k);
    }
  }
  const top = (sections.length - 1) * count;
  for (let j = 1; j < count - 1; j++) {
    faces.push(0, j + 1, j, top, top + j, top + j + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// The NCAC speaker support has open cutouts and no trunk partition.
// Wrap the shelf down behind the bench, narrowing between the rear arches.
// Its aft corners follow the curved lower edge of the rear window.
function parcelShelf() {
  const g = new T.BoxGeometry(1, 1, 1, 12, 1, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = 2 * p.getZ(i);
    const upper = p.getY(i) > 0;
    const x = 1.055 + u * (0.516 - 0.116 * v * v);
    const y = upper ? 1.005 + u * (0.038 - 0.02 * v * v) : 0.65;
    const z = v * (upper ? 0.655 - 0.095 * u : 0.572);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// The outboard lamp backs lie beyond the shelf. Line the trunk under the
// compound curve of the boot lid, dropping at the quarter-panel shoulders.
function trunkLiner() {
  const g = new T.BoxGeometry(1, 1, 1, 1, 1, 32);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = 2 * p.getZ(i);
    const top = 1.017 - 0.06 * v ** 2 - 0.076 * v ** 10 - 0.12 * v ** 24;
    p.setXYZ(i, 1.39 + u * 0.39, p.getY(i) > 0 ? top : 0.718 - u * 0.09, 0.784 * v);
  }
  g.computeVertexNormals();
  return g;
}

export function dressNeonCabin(body: T.Group, c: Car) {
  if (c.model !== 'neon' || body.getObjectByName('Neon cabin')) return;
  const shell = body.getObjectByName('interior_bulkheads');
  if (!(shell instanceof T.Mesh) || shell.geometry.attributes.position.count !== 13972) return;

  const root = new T.Group();
  root.name = 'Neon cabin';
  body.add(root);
  const hardware = new Hardware(root, 'Cabin');
  const dark = finish('#14161a'),
    nickel = finish('#898d95', 0.33, 0.76);
  const carpet = finish(c.carpet, 0.95),
    trim = finish(c.leather),
    dash = finish(c.dash, 0.72);
  const cloth = finish(c.seats, c.fabric === 'Leather' ? 0.42 : c.fabric === 'Suede' ? 0.88 : 0.75);
  const inset = cloth.clone();
  inset.vertexColors = true;
  const pad = (name: string, at: Point, size: Point, material: T.Material, radius: number) =>
    part(root, name, new RoundedBoxGeometry(...size, 2, radius), material, at);

  part(root, 'Parcel shelf', parcelShelf(), carpet, [0, 0, 0]);
  part(root, 'Trunk lining', trunkLiner(), dark, [0, 0, 0]);
  pad('Rear bench', [0.718, 0.49, 0], [0.456, 0.171, 1.222], cloth, 0.072);
  pad('Rear backrest', [0.992, 0.782, 0], [0.175, 0.542, 1.235], cloth, 0.078).rotation.z = -0.362;
  const back = frontBackrest();
  const cushion = new RoundedBoxGeometry(0.475, 0.146, 0.459, 2, 0.068);
  const headrest = new RoundedBoxGeometry(0.126, 0.151, 0.252, 3, 0.059);
  for (const sign of [-1, 1]) {
    const z = 0.354 * sign;
    part(root, 'Front cushion', cushion, cloth, [-0.103, 0.41, z]).rotation.z = -0.088;
    part(root, 'Front backrest', back, inset, [0, 0, z]);
    part(root, 'Front headrest', headrest, cloth, [0.215, 1.091, z]).rotation.z = -0.215;
    for (const offset of [-1, 1]) {
      hardware.rod(nickel, [0.196, 1.01, z + offset * 0.067], 0.007, 0.084, [0, 0, -0.215]);
      hardware.box(dark, [-0.072, 0.29, z + offset * 0.135], [0.377, 0.134, 0.043]);
    }
    hardware.box(trim, [1.182, 0.808, sign * 0.711], [0.62, 0.163, 0.127]);
    hardware.box(trim, [0.056, 0.568, sign * 0.705], [1.614, 0.497, 0.055]);
    hardware.box(trim, [-0.052, 0.637, sign * 0.653], [0.443, 0.064, 0.093]);
    hardware.box(nickel, [-0.272, 0.735, sign * 0.671], [0.105, 0.015, 0.021]);
    hardware.box(dark, [1.29, 1.024, z], [0.174, 0.015, 0.226], [0, 0, 0.08]);
  }
  hardware.box(carpet, [-0.236, 0.231, 0], [1.283, 0.046, 1.308]);
  pad('Console', [-0.105, 0.366, 0], [0.82, 0.247, 0.213], trim, 0.061);
  const folds = [
    [0.079, 0],
    [0.081, 0.009],
    [0.058, 0.022],
    [0.062, 0.029],
    [0.039, 0.045],
    [0.044, 0.052],
    [0.021, 0.073],
    [0.018, 0.087],
    [0.012, 0.088],
  ].map(([r, y]) => new T.Vector2(r, y));
  part(root, 'Shift boot', new T.LatheGeometry(folds, 28), dark, [-0.166, 0.487, 0]);
  hardware.rod(nickel, [-0.166, 0.574, 0], 0.019, 0.009);
  hardware.rod(dark, [-0.166, 0.541, 0], 0.014, 0.119);
  part(root, 'Gear selector', new T.SphereGeometry(0.034, 16, 10), dark, [-0.166, 0.611, 0]);

  // The foot of the windscreen drops to 843 mm at the two outboard edges.
  pad('Dashboard', [-0.743, 0.706, 0], [0.468, 0.268, 1.333], dash, 0.078);
  pad('Instrument hood', [-0.609, 0.841, 0.354], [0.254, 0.151, 0.443], dash, 0.068);
  hardware.box(dark, [-0.487, 0.83, 0.354], [0.027, 0.119, 0.361]);
  for (const offset of [-0.112, 0, 0.112]) {
    (offset === 0 ? instrument : auxiliaryInstrument)(
      root,
      [-0.469, 0.83, 0.354 + offset],
      offset === 0 ? 0.055 : 0.041,
      3,
      offset === 0 ? 0 : 0.4,
      c.gauge.needle,
      c.gauge,
    );
  }
  for (const z of [-0.531, -0.075, 0.075, 0.589]) {
    hardware.box(dark, [-0.506, 0.765, z], [0.016, 0.058, 0.118]);
    for (const y of [0.75, 0.765, 0.78]) hardware.box(trim, [-0.495, y, z], [0.009, 0.006, 0.108]);
  }

  // Raked centre stack with a cassette deck, radio presets and three rotary controls.
  const stack = new T.Group();
  stack.position.set(-0.464, 0.598, 0);
  stack.rotation.z = 0.25;
  root.add(stack);
  const controls = new Hardware(stack, 'Cabin');
  const graphite = finish('#34363a');
  const indicator = finish('#7bc7b8');
  indicator.emissive.copy(indicator.color);
  indicator.emissiveIntensity = c.lamps ? 1.1 : 0.3;
  part(
    stack,
    'Centre stack',
    new RoundedBoxGeometry(0.164, 0.28, 0.25, 2, 0.028),
    dash,
    [-0.079, 0, 0],
  );
  part(
    stack,
    'Radio',
    new RoundedBoxGeometry(0.019, 0.091, 0.217, 2, 0.008),
    dark,
    [0.008, 0.072, 0],
  );
  controls.box(graphite, [0.019, 0.096, 0], [0.006, 0.024, 0.124]);
  controls.box(dark, [0.023, 0.096, 0], [0.004, 0.009, 0.111]);
  controls.box(indicator, [0.018, 0.072, 0], [0.003, 0.008, 0.103]);
  for (let i = -2; i <= 2; i++)
    controls.box(graphite, [0.021, 0.047, i * 0.024], [0.012, 0.014, 0.02]);
  for (const side of [-1, 1])
    controls.rod(graphite, [0.022, 0.076, side * 0.084], 0.014, 0.015, 'x');
  controls.box(dark, [0.005, -0.018, 0], [0.014, 0.071, 0.209]);
  for (const i of [-1, 0, 1]) {
    controls.rod(graphite, [0.015, -0.018, 0.063 * i], 0.024, 0.012, 'x');
    controls.rod(dark, [0.024, -0.018, 0.063 * i], 0.019, 0.018, 'x');
    controls.box(nickel, [0.034, -0.007, 0.068 * i], [0.002, 0.012, 0.003], [0.42 * i, 0, 0]);
  }
  controls.box(dark, [0.003, -0.091, 0], [0.017, 0.043, 0.195]);
  controls.flush();
  hardware.box(trim, [-0.51, 0.702, -0.349], [0.012, 0.006, 0.343]);
  hardware.box(dark, [-0.505, 0.682, -0.33], [0.014, 0.019, 0.087]);

  // A bonded windscreen mount and a short stem carry the rear-view mirror.
  hardware.rod(dark, [-0.425, 1.179, 0], 0.009, 0.103, [0, 0, 1.035]);
  pad('Rear-view mirror', [-0.38, 1.152, 0], [0.033, 0.067, 0.237], dark, 0.014);
  hardware.box(nickel, [-0.363, 1.152, 0], [0.004, 0.053, 0.218]);

  const column = new T.Group();
  column.position.set(-0.302, 0.799, 0.354);
  column.rotation.z = 0.354;
  root.add(column);
  const wheel = finish(c.steering, 0.46);
  const rim = new T.TorusGeometry(0.168, 0.017, 10, 56).rotateY(Math.PI / 2);
  part(column, 'Steering rim', rim, wheel, [0, 0, 0]);
  const spokes = new Hardware(column, 'Cabin');
  spokes.rod(dark, [-0.133, 0, 0], 0.039, 0.27, 'x');
  spokes.box(wheel, [0, 0, 0], [0.036, 0.052, 0.338]);
  spokes.box(wheel, [0, -0.098, 0], [0.033, 0.138, 0.049]);
  part(
    column,
    'Horn pad',
    new RoundedBoxGeometry(0.066, 0.119, 0.166, 2, 0.032),
    wheel,
    [0.012, 0, 0],
  );
  spokes.flush();
  hardware.flush();
}
