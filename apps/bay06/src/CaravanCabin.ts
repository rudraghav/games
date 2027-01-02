import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import { auxiliaryInstrument, instrument } from './Instrument';
import type { Car } from './model';

type Point = [number, number, number];
type Finish = T.MeshStandardMaterial;

function finish(color: string, roughness = 0.62, metalness = 0.045) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
function part(root: T.Group, name: string, geo: T.BufferGeometry, mat: Finish, position: Point) {
  const m = new T.Mesh(geo, mat);
  m.name = name;
  m.position.set(...position);
  m.userData.tab = 'Cabin';
  root.add(m);
  return m;
}

// Seat back sections in millimetres, relative to the cushion. The middle
// of the back bows out towards the lumbar support, just inside the piping.
const sections = [
  [8, 181, 62, 201],
  [38, 189, 79, 234],
  [86, 199, 84, 247],
  [149, 211, 89, 249],
  [196, 225, 86, 249],
  [255, 240, 76, 247],
  [329, 254, 70, 240],
  [406, 270, 67, 233],
  [488, 287, 68, 231],
  [530, 297, 63, 218],
  [554, 305, 45, 195],
  [562, 307, 26, 161],
];
function upholstery() {
  const pos: number[] = [],
    tone: number[] = [],
    idx: number[] = [];
  const columns = 56;
  const seams = [new Array<T.Vector3>(), new Array<T.Vector3>()];
  const rounded = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.57);
  for (const [i, [y, x, d, w]] of sections.entries()) {
    const fade = T.MathUtils.smoothstep(y, 8, 130) * (1 - T.MathUtils.smoothstep(y, 480, 562));
    for (let j = 0; j < columns; j++) {
      const a = (2 * Math.PI * j) / columns,
        t = rounded(Math.sin(a));
      const front = Math.max(Math.cos(a), 0);
      const rib = Math.exp(-(((Math.abs(t) - 0.825) / 0.117) ** 2));
      const valley = Math.exp(-(((Math.abs(t) - 0.574) / 0.052) ** 2));
      const depth = x - d * rounded(Math.cos(a)) - fade * front * (41 * rib - 5 * valley);
      const shade =
        0.93 + fade * front * (0.21 * rib - 0.29 * valley - 0.13 * Math.cos(23 * t) ** 10);
      pos.push(depth / 1000, y / 1000, (w * t) / 1000);
      tone.push(shade, shade, shade);
      if (j === 3 || j === columns - 3)
        seams[j === 3 ? 0 : 1].push(new T.Vector3(depth / 1000 - 0.001, y / 1000, (w * t) / 1000));
      const k = i * columns + j,
        next = i * columns + ((j + 1) % columns);
      if (i) idx.push(k - columns, next - columns, k, k, next - columns, next);
    }
  }
  const start = (sections.length - 1) * columns;
  for (let j = 1; j < columns - 1; j++) idx.push(0, j + 1, j, start, start + j, start + j + 1);
  const back = new T.BufferGeometry();
  back.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  back.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
  back.setIndex(idx);
  back.computeVertexNormals();
  const piping = seams.map(
    (points) => new T.TubeGeometry(new T.CatmullRomCurve3(points), 32, 0.00235, 5, false),
  );
  return { back, piping };
}

// NCAC floor pan 91 climbs from 409 mm at the footwell to 549 mm at
// the rear closure. The third row narrows between the wheelhouses.
function floor(x: number) {
  return 0.462 + 0.047 * x;
}
export function seatBuilder(
  root: T.Group,
  c: Car,
  h: Hardware,
  trim: Finish,
  dark: Finish,
  metal: Finish,
) {
  const cloth = finish(c.seats, c.fabric === 'Leather' ? 0.41 : c.fabric === 'Suede' ? 0.9 : 0.74);
  const inset = cloth.clone();
  inset.vertexColors = true;
  const stitch = finish(c.stitch);
  const finishBuckle = finish('#b9392e');
  const { back, piping } = upholstery();
  const cushion = new RoundedBoxGeometry(0.49, 0.154, 0.503, 3, 0.068);
  const head = new RoundedBoxGeometry(0.138, 0.16, 0.246, 3, 0.058);
  const arm = new RoundedBoxGeometry(0.366, 0.072, 0.073, 2, 0.035);
  return function seat(
    x: number,
    z: number,
    rear: boolean,
    y = floor(x) + 0.266,
    scale: Point = rear ? [0.95, 0.965, 0.787] : [1, 1, 1],
    aisle = true,
  ) {
    const p = new T.Group();
    p.name = rear ? 'Bench seat' : aisle ? 'Captain’s chair' : 'Front seat';
    p.position.set(x, y, z);
    p.scale.set(...scale);
    root.add(p);
    part(p, 'Cushion', cushion, cloth, [0, 0, 0]).rotation.z = -0.077;
    part(p, 'Seat back', back, inset, [0, 0, 0]);
    for (const pipe of piping) part(p, 'Seat stitching', pipe, stitch, [0, 0, 0]);
    part(p, 'Head restraint', head, cloth, [0.32, 0.664, 0]).rotation.z = -0.195;
    for (const side of [-1, 1]) {
      h.rod(
        metal,
        [x + 0.307 * p.scale.x, y + 0.577 * p.scale.y, z + side * 0.062],
        0.0075,
        0.09,
        [0, 0, -0.16],
      );
      if (!rear) {
        h.box(dark, [x, y - 0.245, z + side * 0.137], [0.409, 0.043, 0.047], [0, 0, 0.047]);
        h.box(trim, [x, y - 0.147, z + side * 0.137], [0.338, 0.169, 0.039]);
        h.box(trim, [x + 0.063, y - 0.095, z + side * 0.221], [0.315, 0.088, 0.052]);
      }
    }
    if (!rear && aisle) {
      const inside = -Math.sign(z);
      part(p, 'Aisle armrest', arm, cloth, [0.102, 0.253, inside * 0.272]).rotation.z = -0.046;
      h.rod(trim, [x + 0.217, y + 0.248, z + inside * 0.249], 0.033, 0.057, 'z');
    }
    const buckle = z - Math.sign(z || 1) * (rear ? 0.22 : 0.227) * p.scale.z;
    h.box(dark, [x + 0.111, y + 0.064, buckle], [0.062, 0.073, 0.036], [0, 0, 0.19]);
    h.box(finishBuckle, [x + 0.101, y + 0.103, buckle], [0.04, 0.01, 0.028], [0, 0, 0.19]);
  };
}

function seating(root: T.Group, c: Car, h: Hardware, trim: Finish, dark: Finish, metal: Finish) {
  const seat = seatBuilder(root, c, h, trim, dark, metal);
  for (const x of [-0.492, 0.477]) for (const side of [-1, 1]) seat(x, side * 0.393, false);
  for (const z of [-0.396, 0, 0.396]) seat(1.398, z, true);
  h.box(trim, [1.4, 0.643, 0], [0.414, 0.163, 1.19]);
  const carpet = finish(c.carpet, 0.96);
  part(root, 'Carpet', new RoundedBoxGeometry(3.194, 0.043, 1.21, 1, 0.015), carpet, [
    0.575,
    floor(0.575) - 0.005,
    0,
  ]).rotation.z = 0.047;
  for (const side of [-1, 1]) {
    h.box(carpet, [-0.021, 0.45, side * 0.68], [1.799, 0.046, 0.205], [0, 0, 0.047]);
    h.box(trim, [-0.608, 0.783, side * 0.807], [0.955, 0.525, 0.087]);
    h.box(trim, [0.375, 0.782, side * 0.816], [0.954, 0.523, 0.106]);
    for (const x of [-0.59, 0.347]) {
      h.box(trim, [x, 0.865, side * 0.729], [0.488, 0.078, 0.108]);
      h.box(dark, [x - 0.122, 0.963, side * 0.758], [0.152, 0.047, 0.025]);
      h.box(metal, [x - 0.13, 0.963, side * 0.745], [0.108, 0.017, 0.014]);
    }
    h.box(trim, [1.539, 1.002, side * 0.727], [1.229, 0.165, 0.202]);
    for (const x of [1.231, 1.8]) {
      h.rod(dark, [x, 1.086, side * 0.716], 0.042, 0.005);
      h.rod(trim, [x, 1.088, side * 0.716], 0.035, 0.004);
    }
  }
}

// The front-door frames run forward of the side glass before meeting
// the sloping windscreen. Wrap the exposed corner and continue the rear
// headlining down to the curved top edge of hatch glass 431.
function pillars(root: T.Group, trim: Finish) {
  const cover = new RoundedBoxGeometry(1, 1, 1, 4, 0.064);
  const p = cover.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      y = 0.884 + 0.386 * (p.getY(i) + 0.5);
    const nose = -1.384 + 1.57 * Math.max(0, y - 1.074);
    const z = 0.773 - 0.284 * (y - 1.056) + p.getZ(i) * 0.062;
    p.setXYZ(i, T.MathUtils.lerp(nose, -1.018, u), y, z);
  }
  cover.computeVertexNormals();
  for (const side of [-1, 1]) part(root, 'Pillar trim', cover, trim, [0, 0, 0]).scale.z = side;
  const header = new RoundedBoxGeometry(0.131, 0.059, 1.16, 4, 0.027);
  const q = header.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const t = q.getZ(i) / 0.58;
    q.setY(i, q.getY(i) - 0.041 * t * t);
  }
  header.computeVertexNormals();
  part(root, 'Hatch header', header, trim, [1.886, 1.648, 0]);
}

export function dashboard(
  root: T.Group,
  c: Car,
  h: Hardware,
  trim: Finish,
  dark: Finish,
  metal: Finish,
  mirror: Point = [-0.922, 1.51, 0],
) {
  const paint = finish(c.dash),
    graphite = finish('#35373a'),
    rubber = finish('#0e1014');
  const pad = (name: string, mat: Finish, p: Point, size: Point, r: number) =>
    part(root, name, new RoundedBoxGeometry(...size, 3, r), mat, p);
  // The windscreen foot recedes about 210 mm from the middle to either
  // edge. Bend the forward surface and soften both passenger-side corners.
  const top = new RoundedBoxGeometry(0.472, 0.267, 1.55, 5, 0.092);
  const v = top.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i) / 0.472 + 0.5,
      t = v.getZ(i) / 0.775;
    v.setX(i, v.getX(i) + 0.17 * t * t * (1 - u) - 0.057 * t * t * u);
    v.setY(i, v.getY(i) - 0.035 * t * t);
  }
  top.computeVertexNormals();
  part(root, 'Dashboard', top, paint, [-1.276, 0.946, 0]);
  pad('Glove box', trim, [-1.095, 0.816, -0.426], [0.219, 0.256, 0.513], 0.057);
  h.box(dark, [-0.983, 0.883, -0.406], [0.006, 0.033, 0.145]);
  h.box(metal, [-0.978, 0.888, -0.406], [0.009, 0.017, 0.122]);
  pad('Knee bolster', trim, [-1.095, 0.816, 0.424], [0.212, 0.249, 0.527], 0.064);
  h.box(rubber, [-1.056, 0.947, -0.411], [0.012, 0.004, 0.363]);
  pad('Instrument hood', paint, [-1.129, 1.067, 0.393], [0.284, 0.202, 0.473], 0.081);
  pad(
    'Instrument surround',
    dark,
    [-0.986, 1.073, 0.393],
    [0.031, 0.149, 0.391],
    0.035,
  ).rotation.z = 0.18;
  for (const side of [-1, 0, 1]) {
    (side === 0 ? instrument : auxiliaryInstrument)(
      root,
      [-0.966, 1.076, 0.393 + side * 0.112],
      side === 0 ? 0.059 : 0.043,
      10,
      side === 0 ? 0 : side < 0 ? 0.71 : 0.35,
      c.gauge.needle,
      c.gauge,
    );
  }
  function vent(x: number, y: number, z: number) {
    h.box(dark, [x, y, z], [0.037, 0.071, 0.125]);
    for (let i = -2; i <= 2; i++)
      h.box(graphite, [x + 0.019, y + i * 0.011, z], [0.008, 0.005, 0.111]);
    h.box(metal, [x + 0.023, y, z], [0.008, 0.007, 0.029]);
  }
  for (const side of [-1, 1]) {
    vent(-1.086, 0.986, side * 0.683);
    vent(-1.02, 1.011, side * 0.072);
    for (let i = 0; i < 5; i++)
      h.box(dark, [-1.367 + 0.012 * i, 1.072, side * 0.368], [0.006, 0.004, 0.293]);
  }

  // The rotating faces share a slightly raked bracket in the middle of
  // the dashboard. The keyed radio display and preset row face the driver.
  const rack = new T.Group();
  rack.position.set(-0.969, 0.817, 0);
  rack.rotation.z = 0.205;
  root.add(rack);
  const r = new Hardware(rack, 'Cabin');
  const lcd = finish('#7fe4be', 0.35);
  lcd.emissive.copy(lcd.color);
  lcd.emissiveIntensity = c.lamps ? 0.85 : 0.26;
  const accent = finish(c.gauge.needle);
  const mark = finish(c.gauge.marks);
  part(
    rack,
    'Centre stack',
    new RoundedBoxGeometry(0.22, 0.347, 0.31, 3, 0.035),
    paint,
    [-0.108, 0, 0],
  );
  part(
    rack,
    'Radio',
    new RoundedBoxGeometry(0.018, 0.128, 0.26, 2, 0.008),
    rubber,
    [0.011, 0.079, 0],
  );
  r.box(graphite, [0.022, 0.112, 0], [0.012, 0.036, 0.152]);
  r.box(dark, [0.029, 0.112, 0], [0.003, 0.013, 0.116]);
  r.box(graphite, [0.021, 0.071, 0], [0.006, 0.032, 0.135]);
  // Four digits of the FM frequency. +Z is left when viewed from +X.
  for (const [index, segments] of ['bc', 'abcdef', 'bc', 'abc'].entries()) {
    const z = 0.037 - index * 0.015 - (index === 3 ? 0.007 : 0);
    for (const [k, letter] of ['a', 'g', 'd'].entries()) {
      if (segments.includes(letter))
        r.box(lcd, [0.025, 0.08 - k * 0.009, z], [0.002, 0.00175, 0.009]);
    }
    for (const [k, letter] of ['b', 'c', 'f', 'e'].entries()) {
      if (segments.includes(letter))
        r.box(
          lcd,
          [0.025, k % 2 ? 0.0665 : 0.0755, z + (k < 2 ? -0.005 : 0.005)],
          [0.002, 0.008, 0.00175],
        );
    }
  }
  r.box(lcd, [0.025, 0.063, -0.003], [0.002, 0.002, 0.002]);
  for (let i = 0; i < 6; i++) {
    r.box(graphite, [0.024, 0.036, 0.076 - 0.0304 * i], [0.014, 0.013, 0.026]);
    r.box(mark, [0.032, 0.036, 0.076 - 0.0304 * i], [0.002, 0.002, 0.005]);
  }
  for (const side of [-1, 1]) {
    r.rod(metal, [0.025, 0.093, side * 0.103], 0.02, 0.012, 'x');
    r.rod(graphite, [0.033, 0.093, side * 0.103], 0.018, 0.017, 'x');
    r.box(mark, [0.042, 0.103, side * 0.103], [0.002, 0.006, 0.002]);
  }
  r.box(dark, [0.005, -0.048, 0], [0.016, 0.099, 0.265]);
  for (const i of [-1, 0, 1]) {
    const z = i * 0.081;
    r.rod(metal, [0.014, -0.048, z], 0.029, 0.007, 'x');
    r.rod(graphite, [0.027, -0.048, z], 0.026, 0.025, 'x');
    r.box(mark, [0.04, -0.031, z + i * 0.009], [0.002, 0.011, 0.002], [0.48 * i, 0, 0]);
    for (let j = -4; j <= 4; j++) {
      const a = 0.48 * j;
      r.box(
        i === 0 && j < 0 ? accent : mark,
        [0.014, -0.048 + 0.035 * Math.cos(a), z + 0.035 * Math.sin(a)],
        [0.002, 0.004, 0.002],
        [a, 0, 0],
      );
    }
  }
  r.box(trim, [0.007, -0.125, 0], [0.012, 0.037, 0.252]);
  r.box(rubber, [0.014, -0.123, 0], [0.004, 0.023, 0.213]);
  r.flush();
  pad('Cup tray', trim, [-0.842, 0.614, 0], [0.221, 0.047, 0.258], 0.022);
  for (const side of [-1, 1]) {
    h.rod(dark, [-0.808, 0.639, side * 0.059], 0.046, 0.009);
    h.rod(rubber, [-0.808, 0.644, side * 0.059], 0.039, 0.004);
  }
  // Anchor the stalk against the middle of the windscreen.
  const [mx, my] = mirror;
  h.rod(dark, [mx + 0.025, my - 0.032, 0], 0.009, 0.081, [0, 0, 0.61]);
  h.box(dark, mirror, [0.044, 0.01, 0.034], [0, 0, 0.5]);
  pad('Rear-view mirror', dark, [mx + 0.059, my - 0.065, 0], [0.037, 0.073, 0.25], 0.017);
  h.box(metal, [mx + 0.078, my - 0.065, 0], [0.004, 0.057, 0.231]);
  const column = new T.Group();
  column.position.set(-0.77, 1.05, 0.393);
  column.rotation.z = 0.39;
  root.add(column);
  const wheel = finish(c.steering, 0.43);
  part(
    column,
    'Steering rim',
    new T.TorusGeometry(0.183, 0.018, 14, 64).rotateY(Math.PI / 2),
    wheel,
    [0, 0, 0],
  );
  const spokes = new Hardware(column, 'Cabin');
  spokes.rod(dark, [-0.147, 0, 0], 0.044, 0.303, 'x');
  for (const side of [-1, 1]) {
    spokes.box(wheel, [-0.005, -0.01, side * 0.134], [0.037, 0.05, 0.107], [0.185 * side, 0, 0]);
    spokes.box(wheel, [-0.006, -0.099, side * 0.073], [0.034, 0.136, 0.044], [-0.34 * side, 0, 0]);
    spokes.box(dark, [0.016, -0.009, side * 0.13], [0.012, 0.033, 0.048], [0.185 * side, 0, 0]);
    for (const k of [-1, 1])
      spokes.box(
        graphite,
        [0.023, -0.009 + k * 0.007, side * 0.13],
        [0.004, 0.01, 0.032],
        [0.185 * side, 0, 0],
      );
    spokes.rod(dark, [-0.096, 0.006, side * 0.11], 0.012, 0.22, 'z');
  }
  part(
    column,
    'Horn pad',
    new RoundedBoxGeometry(0.073, 0.131, 0.22, 3, 0.034),
    wheel,
    [0.012, -0.006, 0],
  );
  spokes.box(trim, [0.049, -0.015, 0], [0.003, 0.014, 0.075]);
  if (c.model !== 'venza') {
    spokes.rod(metal, [-0.098, 0.042, -0.218], 0.009, 0.091, 'y');
    part(
      column,
      'Column selector',
      new RoundedBoxGeometry(0.041, 0.071, 0.042, 2, 0.019),
      dark,
      [-0.098, 0.081, -0.218],
    );
  }
  spokes.rod(dark, [-0.097, 0.006, 0.207], 0.017, 0.06, 'z');
  spokes.flush();
}

export function dressCaravanCabin(body: T.Group, c: Car) {
  if (c.model !== 'caravan' || body.getObjectByName('Grand Caravan cabin')) return;
  if (
    !['interior_floor', 'glass_front', 'glass_sides', 'glass_rear', 'body_roof'].every(
      (name) => body.getObjectByName(name) instanceof T.Mesh,
    )
  )
    return;
  const root = new T.Group();
  root.name = 'Grand Caravan cabin';
  body.add(root);
  const trim = finish(c.leather),
    dark = finish('#17191e'),
    metal = finish('#a1a4a8', 0.26, 0.81);
  const h = new Hardware(root, 'Cabin');
  seating(root, c, h, trim, dark, metal);
  pillars(root, trim);
  dashboard(root, c, h, trim, dark, metal);
  h.flush();
}
