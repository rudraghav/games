import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import { instrument, auxiliaryInstrument } from './Instrument';
import type { Car } from './model';

type Point = [number, number, number];
type View = [Point, Point];
export const chevelleViews: { Cabin: View; Driver: View } = {
  Cabin: [
    [-0.67, 1.068, 0],
    [0.252, 0.784, 0],
  ],
  Driver: [
    [0.174, 1.085, 0.388],
    [-0.544, 0.736, 0.295],
  ],
};

const finish = (color: string, metalness = 0.035, roughness = 0.52) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
function piece(parent: T.Group, name: string, g: T.BufferGeometry, m: T.Material, at: Point) {
  const mesh = new T.Mesh(g, m);
  mesh.name = name;
  mesh.position.set(...at);
  mesh.userData.tab = 'Cabin';
  parent.add(mesh);
  return mesh;
}

// The cushion curves up around the hips, then turns back into the shoulder.
// Each row contains X, Y and the half width at the side seams in millimetres.
const rows: Point[] = [
  [-292, 385, 200],
  [-295, 428, 225],
  [-282, 465, 242],
  [-257, 482, 248],
  [-187, 485, 250],
  [-70, 472, 251],
  [31, 463, 251],
  [104, 467, 248],
  [119, 483, 244],
  [121, 515, 241],
  [132, 560, 239],
  [146, 621, 237],
  [165, 720, 238],
  [185, 816, 235],
  [199, 896, 231],
  [209, 968, 218],
  [220, 987, 201],
  [241, 994, 181],
  [283, 992, 184],
  [301, 973, 201],
  [288, 884, 216],
  [249, 697, 231],
  [219, 509, 233],
  [202, 393, 225],
  [166, 378, 218],
];
function bucket() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const n = 64;
  for (const [i, [x, y, width]] of rows.entries()) {
    const pad = i >= 2 && i <= 16;
    const recline = T.MathUtils.smoothstep(i, 6, 10);
    for (let j = 0; j <= n; j++) {
      const u = (j / n) * 2 - 1,
        a = Math.abs(u);
      const seam = Math.sin((Math.PI * j) / 6);
      const roll = T.MathUtils.smoothstep(a, 0.62, 0.84) * (1 - T.MathUtils.smoothstep(a, 0.89, 1));
      const relief = pad ? (a < 0.656 ? Math.abs(seam) * 5 : roll * 32) : 0;
      vertices.push(
        (x - relief * recline) / 1000,
        (y + relief * (1 - recline)) / 1000,
        (width * u) / 1000,
      );
      const tint = pad ? (a < 0.656 ? 0.58 + 0.42 * Math.abs(seam) : 0.57 + roll * 0.4) : 0.51;
      colors.push(tint, tint, tint);
      const k = i * (n + 1) + j;
      if (i && j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  }
  // Close each end with a fan inside the side panel. Close the base along
  // the same perimeter to avoid showing a hollow shell above the rails.
  const last = (rows.length - 1) * (n + 1);
  for (let j = 0; j < n; j++) indices.push(last + j, last + j + 1, j + 1, last + j, j + 1, j);
  for (const side of [0, n]) {
    const centre = vertices.length / 3;
    vertices.push(0.156, 0.518, (side ? 1 : -1) * 0.24);
    colors.push(0.52, 0.52, 0.52);
    for (let i = 0; i < rows.length; i++)
      indices.push(centre, i * (n + 1) + side, ((i + 1) % rows.length) * (n + 1) + side);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function dressChevelle(body: T.Group, car: Car) {
  if (car.model !== 'chechevelle' || body.getObjectByName('Chevelle cabin')) return;
  const root = new T.Group();
  root.name = 'Chevelle cabin';
  body.add(root);
  const hardware = new Hardware(root, 'Cabin');
  const dark = finish('#111214'),
    bright = finish('#c0bab2', 0.86, 0.24);
  const dash = finish(car.dash),
    trim = finish(car.leather),
    floor = finish(car.carpet, 0.02, 0.93);
  const rough = car.fabric === 'Leather' ? 0.41 : car.fabric === 'Suede' ? 0.79 : 0.623;
  const seats = finish(car.seats, 0.025, rough),
    thread = finish(car.stitch);
  const fronts = seats.clone();
  fronts.vertexColors = true;
  fronts.side = T.DoubleSide;
  const pad = (name: string, at: Point, dimensions: Point, m: T.Material, r = 0.03) =>
    piece(root, name, new RoundedBoxGeometry(...dimensions, 2, r), m, at);

  // Chevelle glass starts at 933 mm. The rear arches begin just past X=.9
  // and rise to .68 near the sides. Tuck the bottom of the bench between them.
  hardware.box(floor, [-0.07, 0.262, 0], [1.77, 0.046, 1.52]);
  hardware.box(floor, [0.966, 0.346, 0], [0.462, 0.16, 1.052]);
  hardware.box(trim, [0.987, 0.49, 0], [0.384, 0.151, 1.052]);
  pad('Rear cushion', [0.674, 0.538, 0], [0.434, 0.155, 1.374], seats, 0.066);
  pad('Rear backrest', [1.012, 0.817, 0], [0.172, 0.504, 1.294], seats, 0.073).rotation.z = -0.345;
  hardware.box(trim, [1.319, 0.931, 0], [0.481, 0.067, 1.426]);
  // The headliner curves down at the edges, following the fastback roof.
  const liner = new T.PlaneGeometry(1.276, 1.116, 20, 14).rotateX(Math.PI / 2);
  const surface = liner.attributes.position;
  for (let i = 0; i < surface.count; i++) {
    const x = surface.getX(i),
      z = surface.getZ(i);
    surface.setY(i, 1.328 - 0.089 * (x + 0.152) ** 2 - 0.162 * z * z);
  }
  liner.computeVertexNormals();
  const lining = trim.clone();
  lining.side = T.DoubleSide;
  piece(root, 'Headliner', liner, lining, [0.276, 0, 0]);
  // A pair of folded lap belts and pleated inserts on the second row.
  for (let i = -10; i <= 10; i++) {
    const z = i * 0.051;
    hardware.box(seats, [0.936, 0.844, z], [0.036, 0.339, 0.048], [0, 0, -0.345]);
    hardware.box(seats, [0.679, 0.604, z], [0.302, 0.034, 0.048]);
  }
  for (const sign of [-1, 1]) {
    hardware.box(trim, [0.736, 0.631, sign * 0.143], [0.179, 0.02, 0.049], [0, sign * 0.245, 0]);
    hardware.box(bright, [0.66, 0.643, sign * 0.16], [0.052, 0.021, 0.055], [0, sign * 0.245, 0]);
  }
  const bucketShell = bucket();
  for (const sign of [-1, 1]) {
    const z = sign * 0.388;
    piece(root, 'Front bucket', bucketShell, fronts, [0, 0, z]);
    for (const d of [-0.129, 0.129]) {
      hardware.box(dark, [-0.016, 0.336, z + d], [0.434, 0.12, 0.049]);
      hardware.rod(bright, [0.262, 1.02, z + d * 0.56], 0.009, 0.104);
      const path = new T.CatmullRomCurve3(
        rows
          .slice(3, 18)
          .map(
            ([x, y, w], i) =>
              new T.Vector3(
                (x - (i > 4 ? 4 : 0)) * 0.001,
                (y + (i < 6 ? 4 : 0)) * 0.001,
                z + Math.sign(d) * w * 0.00066,
              ),
          ),
      );
      piece(root, 'Seat piping', new T.TubeGeometry(path, 28, 0.0024, 5), thread, [0, 0, 0]);
    }
    pad('Head restraint', [0.264, 1.104, z], [0.126, 0.144, 0.291], seats, 0.049).rotation.z =
      -0.156;
    hardware.box(trim, [-0.015, 0.62, sign * 0.762], [1.68, 0.576, 0.054]);
    hardware.box(trim, [0.832, 0.77, sign * 0.707], [0.45, 0.248, 0.102]);
    hardware.box(bright, [0.015, 0.87, sign * 0.735], [1.613, 0.012, 0.012]);
    hardware.box(trim, [-0.081, 0.688, sign * 0.703], [0.517, 0.056, 0.095]);
    hardware.box(bright, [-0.247, 0.75, sign * 0.728], [0.151, 0.022, 0.031]);
    for (let i = 0; i < 11; i++)
      hardware.box(seats, [0.019 * i - 0.05, 0.577, sign * 0.735], [0.012, 0.14, 0.018]);
    hardware.box(dark, [1.314, 0.966, sign * 0.378], [0.164, 0.015, 0.235]);
    for (let i = -4; i <= 4; i++)
      hardware.box(trim, [1.315 + i * 0.015, 0.975, sign * 0.378], [0.007, 0.01, 0.2]);
  }
  pad('Tunnel', [-0.074, 0.388, 0], [1.108, 0.264, 0.23], trim, 0.062);
  hardware.box(bright, [-0.152, 0.522, 0], [0.352, 0.012, 0.155]);
  hardware.box(dark, [-0.152, 0.532, 0], [0.325, 0.014, 0.129]);
  hardware.rod(bright, [-0.119, 0.614, 0], 0.009, 0.183, [0, 0, -0.22]);
  piece(root, 'Shift knob', new T.SphereGeometry(0.037, 20, 12), dark, [-0.098, 0.7, 0]);

  hardware.box(dark, [-0.813, 0.571, 0], [0.052, 0.643, 1.547]);
  // Extend a dark cowl under the base of the windscreen and above the firewall.
  hardware.box(dash, [-0.902, 0.905, 0], [0.231, 0.047, 1.32]);
  for (const sign of [-1, 1]) {
    hardware.box(dark, [-0.752, 0.928, sign * 0.374], [0.051, 0.011, 0.405]);
    for (let i = -6; i <= 6; i++)
      hardware.box(dash, [-0.752, 0.935, sign * 0.374 + i * 0.03], [0.045, 0.005, 0.006]);
  }
  for (const [z, h] of [
    [0.493, 0.422],
    [0.363, 0.422],
    [0.23, 0.388],
  ]) {
    hardware.box(dark, [-0.74, h, z], [0.031, 0.103, 0.072], [0, 0, 0.18]);
    hardware.rod(bright, [-0.765, h + 0.102, z], 0.008, 0.216, [0, 0, 0.26]);
    for (let i = -2; i <= 2; i++)
      hardware.box(
        trim,
        [-0.723 - i * 0.003, h + 0.016 * i, z],
        [0.006, 0.008, 0.066],
        [0, 0, 0.18],
      );
  }
  pad('Dashboard', [-0.716, 0.774, 0], [0.33, 0.283, 1.516], dash, 0.05);
  pad('Dash cap', [-0.686, 0.902, 0], [0.332, 0.055, 1.47], dash, 0.024);
  hardware.box(trim, [-0.553, 0.808, 0], [0.034, 0.176, 1.433]);
  for (const height of [0.725, 0.895])
    hardware.box(bright, [-0.532, height, 0], [0.016, 0.008, 1.42]);
  hardware.box(dark, [-0.532, 0.811, 0.388], [0.027, 0.158, 0.425]);
  for (const offset of [-0.138, 0, 0.138]) {
    (offset === 0 ? instrument : auxiliaryInstrument)(
      root,
      [-0.507, 0.811, 0.388 + offset],
      offset === 0 ? 0.074 : 0.055,
      8,
      offset === 0 ? 0 : 0.36,
      car.gauge.needle,
      car.gauge,
    );
  }
  for (const z of [-0.629, 0.658, 0]) {
    hardware.box(bright, [-0.526, 0.827, z], [0.03, 0.078, z === 0 ? 0.216 : 0.081]);
    hardware.box(dark, [-0.511, 0.827, z], [0.011, 0.066, z === 0 ? 0.204 : 0.069]);
    for (let i = -2; i <= 2; i++)
      hardware.box(dash, [-0.503, 0.828 + i * 0.012, z], [0.012, 0.006, z === 0 ? 0.198 : 0.064]);
  }
  hardware.box(bright, [-0.533, 0.733, 0], [0.045, 0.091, 0.264]);
  hardware.box(dark, [-0.505, 0.733, 0], [0.02, 0.076, 0.25]);
  for (let i = -3; i <= 3; i++)
    hardware.box(bright, [-0.489, 0.717, 0.021 * i], [0.02, 0.014, 0.016]);
  for (const s of [-1, 1]) hardware.rod(bright, [-0.484, 0.736, s * 0.097], 0.018, 0.031, 'x');
  hardware.box(bright, [-0.523, 0.831, -0.32], [0.015, 0.021, 0.113]);
  hardware.flush();

  const steering = new T.Group();
  steering.name = 'Chevelle wheel';
  steering.position.set(-0.248, 0.8, 0.388);
  steering.rotation.z = 0.36;
  root.add(steering);
  const rim = finish(car.steering, 0.075, 0.39);
  piece(
    steering,
    'Steering rim',
    new T.TorusGeometry(0.18, 0.015, 10, 72).rotateY(Math.PI / 2),
    rim,
    [0, 0, 0],
  );
  const spokes = new Hardware(steering, 'Cabin');
  spokes.rod(dark, [-0.166, 0, 0], 0.041, 0.36, 'x');
  for (const angle of [0, Math.PI / 2, Math.PI]) {
    const along = (r: number, x: number): Point => [x, -Math.sin(angle) * r, Math.cos(angle) * r];
    spokes.box(bright, along(0.108, 0), [0.012, 0.035, 0.15], [angle, 0, 0]);
    for (const r of [0.079, 0.112, 0.145]) spokes.rod(dark, along(r, 0.006), 0.008, 0.003, 'x');
  }
  spokes.rod(bright, [0.012, 0, 0], 0.057, 0.03, 'x');
  spokes.rod(rim, [0.032, 0, 0], 0.049, 0.016, 'x');
  spokes.rod(bright, [0.041, 0, 0], 0.022, 0.003, 'x');
  spokes.rod(dark, [0.044, 0, 0], 0.018, 0.005, 'x');
  spokes.flush();
}
