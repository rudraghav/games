import * as T from 'three';
import { Hardware } from './hardware';
import { instrument, auxiliaryInstrument } from './Instrument';
import type { Car } from './model';

type Point = [number, number, number];
const finish = (color: string, metalness = 0.06, roughness = 0.54) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });

function piece(
  root: T.Group,
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
  point: Point = [0, 0, 0],
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...point);
  root.add(mesh);
  return mesh;
}

function surround(root: T.Group, name: string, mat: T.Material, points: Point[], radius: number) {
  const line = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)));
  piece(root, name, new T.TubeGeometry(line, Math.max(12, points.length * 3), radius, 8), mat);
}

// Vertex colours follow the original upholstery islands. The shoulder
// bolsters take the interior trim, the cushion and headrests the seat finish.
// The 51-point dash cap shares a source mesh with the parcel shelf, mirror
// and headliner. Keep the original vertex order, UVs and normals on both.
function upholstery(mesh: T.Mesh, c: Car, seat: boolean) {
  const g = mesh.geometry.clone();
  g.userData.shared = false;
  const p = g.attributes.position,
    colors = new Float32Array(p.count * 3);
  const insert = new T.Color(c.seats),
    trim = new T.Color(c.leather),
    dash = new T.Color(c.dash),
    tone = new T.Color();
  for (let i = 0; i < p.count; i++) {
    if (!seat) tone.copy(i < 51 ? dash : trim);
    else {
      const front = (i >= 900 && i < 3657) || i >= 7106;
      const offset = Math.abs(Math.abs(p.getZ(i)) - 0.417);
      const bolster = front ? T.MathUtils.smoothstep(offset, 0.15, 0.192) : 0;
      tone.copy(insert).lerp(trim, bolster * 0.76);
      if (front) tone.multiplyScalar(1 - 0.3 * Math.exp(-(((offset - 0.168) / 0.009) ** 2)));
    }
    tone.toArray(colors, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  mesh.geometry = g;
  const roughness = seat
    ? c.fabric === 'Leather'
      ? 0.41
      : c.fabric === 'Suede'
        ? 0.89
        : 0.72
    : 0.62;
  const material = finish('#ffffff', 0.015, roughness);
  material.vertexColors = true;
  mesh.material = material;
  mesh.userData.tab = 'Cabin';
}

// Follow each vertex of the original double-binnacle top edge. Five
// stations turn the lip into the padded fascia above the knee bolster.
function fascia(root: T.Group, inner: T.Mesh, mat: T.Material) {
  const attr = inner.geometry.attributes.position;
  const edge = Array.from({ length: 51 }, (_, i) => new T.Vector3().fromBufferAttribute(attr, i))
    .filter((v) => v.x > -0.5)
    .sort((a, b) => a.z - b.z);
  const points: number[] = [],
    indices: number[] = [];
  for (const [i, v] of edge.entries()) {
    const rows = [
      [v.x, v.y],
      [v.x + 0.009, v.y - 0.003],
      [v.x + 0.014, v.y - 0.012],
      [v.x + 0.009, v.y - 0.024],
      [v.x - 0.012, 0.843],
      [v.x - 0.032, 0.817],
      [-0.63, 0.794],
    ];
    const n = rows.length;
    for (const [j, [x, y]] of rows.entries()) {
      const k = points.length / 3;
      points.push(x, y, v.z);
      if (i && j) indices.push(k - n - 1, k - n, k, k - n - 1, k, k - 1);
    }
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  piece(root, 'Double binnacle', geom, mat);
}

function steering(root: T.Group, c: Car, metal: T.Material, black: T.Material) {
  const leather = finish(c.steering, 0.08, 0.44);
  // The imported torus is inclined 19.6 degrees toward the windscreen.
  // Its centre line is x = -.3035 - .355 * (y - .8935).
  const column = new T.Group();
  column.name = 'Steering column';
  column.position.set(-0.3035, 0.8935, 0.417);
  column.rotation.z = 0.341;
  root.add(column);
  const stalks = new Hardware(column, 'Cabin');
  stalks.rod(black, [-0.131, 0, 0], 0.053, 0.2, 'x');
  stalks.rod(leather, [-0.078, 0, 0], 0.058, 0.066, 'x');
  for (const s of [-1, 1]) {
    stalks.box(black, [-0.06, 0.014, 0.143 * s], [0.048, 0.012, 0.012]);
    stalks.box(metal, [-0.037, 0.005, 0.143 * s], [0.007, 0.102, 0.024], [s * 0.14, 0, 0]);
    stalks.box(black, [-0.084, 0.013, 0.132 * s], [0.019, 0.021, 0.17], [s * -0.137, 0, 0]);
    stalks.box(black, [-0.084, 0.025, 0.202 * s], [0.027, 0.031, 0.067], [s * -0.137, 0, 0]);
  }
  stalks.flush();
  const centre = new T.Group();
  centre.name = 'Steering controls';
  centre.rotation.x = T.MathUtils.degToRad(c.steer * 5);
  column.add(centre);
  const m = new Hardware(centre, 'Cabin');
  for (const s of [-1, 1]) {
    m.box(leather, [0, -0.01, 0.132 * s], [0.034, 0.052, 0.122], [-s * 0.105, 0, 0]);
    m.box(metal, [0.017, -0.009, 0.122 * s], [0.006, 0.044, 0.088], [-s * 0.105, 0, 0]);
    m.box(black, [0.021, -0.009, 0.122 * s], [0.006, 0.037, 0.075], [-s * 0.105, 0, 0]);
    for (let j = 0; j < 3; j++) {
      const z = 0.101 + 0.022 * j,
        y = -0.011 + 0.002 * j;
      m.box(leather, [0.025, y, z * s], [0.005, 0.03, 0.019]);
      m.box(metal, [0.028, y, z * s], [0.001, 0.0015, 0.009]);
      if (j === 1) m.box(metal, [0.028, y, z * s], [0.001, 0.009, 0.0015]);
    }
  }
  m.box(leather, [0, -0.13, 0], [0.033, 0.133, 0.062]);
  m.box(metal, [0.016, -0.136, 0], [0.007, 0.109, 0.046]);
  m.box(black, [0.02, -0.132, 0], [0.004, 0.097, 0.032]);
  m.rod(black, [0.006, 0, 0], 0.079, 0.041, 'x');
  m.rod(leather, [0.026, 0, 0], 0.077, 0.023, 'x');

  const cap = piece(centre, 'Padded horn', new T.SphereGeometry(1, 40, 18), leather, [0.029, 0, 0]);
  cap.scale.set(0.015, 0.077, 0.077);
  // The raised centre pad is a plain enamel insert.
  m.rod(metal, [0.044, 0, 0], 0.025, 0.003, 'x');
  m.rod(black, [0.046, 0, 0], 0.022, 0.003, 'x');
  for (const [j, tint] of ['#4284c5', '#254272', '#c93837'].entries()) {
    m.box(finish(tint), [0.048, 0, 0.007 - j * 0.007], [0.001, 0.018, 0.0056], [-0.32, 0, 0]);
  }
  m.flush();
}

function instruments(root: T.Group, c: Car, black: T.Material, metal: T.Material) {
  const controls = new Hardware(root, 'Cabin');
  const lit = new T.MeshStandardMaterial({
    color: c.gauge.marks,
    emissive: c.gauge.marks,
    emissiveIntensity: c.lamps ? 0.84 : 0.25,
  });
  const signal = new T.MeshStandardMaterial({
    color: c.gauge.needle,
    emissive: c.gauge.needle,
    emissiveIntensity: c.lamps ? 0.86 : 0.31,
  });
  const panel = finish(c.gauge.face, 0.12, 0.32);
  controls.box(black, [-0.454, 0.966, 0.416], [0.032, 0.131, 0.273], [0, 0, 0.14]);
  for (const z of [0.348, 0.484]) {
    (z > 0.42 ? instrument : auxiliaryInstrument)(
      root,
      [-0.431, 0.976, z],
      0.054,
      8,
      z > 0.42 ? 0 : 0.095,
      c.gauge.needle,
      c.gauge,
    );
  }
  // Navigation display and bezel under the low central hood.
  const screen = new T.Group();
  screen.position.set(-0.435, 0.95, 0.007);
  screen.rotation.z = 0.124;
  root.add(screen);
  const lcd = new Hardware(screen, 'Cabin');
  lcd.box(black, [-0.018, 0, 0], [0.041, 0.115, 0.228]);
  lcd.box(metal, [0.002, 0, 0], [0.004, 0.09, 0.202]);
  lcd.box(panel, [0.005, 0, 0], [0.004, 0.084, 0.196]);
  const streets = finish('#3b4955', 0.03, 0.72);
  for (let i = -2; i <= 2; i++) {
    lcd.box(streets, [0.0075, i * 0.013, 0], [0.001, 0.0015, 0.177], [0.1, 0, 0]);
    lcd.box(streets, [0.0076, 0, i * 0.031], [0.001, 0.071, 0.0015], [-0.15, 0, 0]);
  }
  function route(a: number, b: number, y: number, z: number) {
    lcd.box(
      signal,
      [0.0088, (a + y) / 2, (b + z) / 2],
      [0.0015, 0.0027, Math.hypot(a - y, b - z)],
      [Math.atan2(a - y, z - b), 0, 0],
    );
  }
  route(-0.021, 0.069, -0.014, 0.008);
  route(-0.014, 0.008, 0.019, 0.002);
  route(0.019, 0.002, 0.024, -0.062);
  lcd.rod(lit, [0.01, -0.014, 0.008], 0.004, 0.002, 'x');
  lcd.flush();
  // Air outlets, fluted thumbwheels and centre controls.
  for (const z of [-0.662, -0.087, 0.089, 0.669]) {
    const outer = Math.abs(z) > 0.3;
    const x = outer ? -0.449 : -0.415,
      y = outer ? 0.884 : 0.847,
      w = outer ? 0.121 : 0.142;
    controls.box(metal, [x - 0.014, y, z], [0.04, 0.069, w]);
    controls.box(black, [x + 0.005, y, z], [0.007, 0.062, w - 0.006]);
    for (let i = -2; i <= 2; i++)
      controls.box(streets, [x + 0.01, y + 0.011 * i, z], [0.008, 0.003, w - 0.012], [0, 0, -0.24]);
    controls.box(metal, [x + 0.016, y, z], [0.007, 0.009, 0.03]);
  }
  controls.box(black, [-0.429, 0.846, 0], [0.046, 0.063, 0.031]);
  controls.box(signal, [-0.404, 0.855, 0], [0.003, 0.0018, 0.014]);
  for (const s of [-1, 1])
    controls.box(signal, [-0.404, 0.86, 0.0033 * s], [0.003, 0.012, 0.0018], [-0.56 * s, 0, 0]);
  controls.box(black, [-0.429, 0.745, 0], [0.082, 0.145, 0.325]);
  for (const z of [-0.113, 0, 0.113]) {
    controls.rod(metal, [-0.386, 0.757, z], 0.028, 0.021, 'x');
    controls.rod(black, [-0.374, 0.757, z], 0.024, 0.007, 'x');
    controls.box(lit, [-0.37, 0.774, z], [0.002, 0.007, 0.0018]);
    for (let j = -4; j <= 4; j++) {
      const angle = 0.56 * j;
      controls.box(
        j === 4 ? signal : lit,
        [-0.387, 0.757 + 0.034 * Math.cos(angle), z + 0.034 * Math.sin(angle)],
        [0.002, 0.004, 0.0014],
        [angle, 0, 0],
      );
    }
  }
  for (let i = -3; i <= 3; i++) {
    controls.box(streets, [-0.382, 0.705, i * 0.039], [0.014, 0.018, 0.035]);
    controls.box(i === 2 ? signal : lit, [-0.374, 0.705, i * 0.039], [0.002, 0.002, 0.009]);
  }
  controls.flush();
}

export function dressM6(body: T.Group, c: Car) {
  if (c.model !== 'bmwm6e63') return;
  const shell = body.getObjectByName('interior_5'),
    rim = body.getObjectByName('steering_54'),
    seats = body.getObjectByName('seat_55');
  if (
    !(shell instanceof T.Mesh && rim instanceof T.Mesh && seats instanceof T.Mesh) ||
    shell.geometry.attributes.position.count !== 1455 ||
    shell.geometry.index?.count !== 7818 ||
    rim.geometry.attributes.position.count !== 208 ||
    rim.geometry.index?.count !== 1248 ||
    seats.geometry.attributes.position.count !== 9863 ||
    seats.geometry.index?.count !== 57600
  )
    return;
  const root = new T.Group();
  root.name = 'M6 cabin';
  body.add(root);
  const black = finish('#13161b'),
    metal = finish('#b4b7bf', 0.79, 0.32);
  const leather = finish(c.leather, 0.04, 0.55);
  const pad = finish(c.dash, 0.055, 0.62);
  const carpet = finish(c.carpet, 0.01, 0.93);
  upholstery(shell, c, false);
  upholstery(seats, c, true);
  rim.material = finish(c.steering, 0.08, 0.44);
  rim.userData.tab = 'Cabin';
  fascia(root, shell, pad);
  const trim = new Hardware(root, 'Cabin');
  // Cowl, footwells and the tunnel under the original four-seat interior.
  trim.box(pad, [-0.798, 0.873, 0], [0.225, 0.088, 1.498]);
  trim.box(carpet, [0.259, 0.32, 0], [2.06, 0.066, 1.603]);
  trim.box(carpet, [-0.786, 0.582, 0], [0.082, 0.556, 1.585], [0, 0, 0.113]);
  trim.box(pad, [-0.59, 0.72, 0], [0.241, 0.204, 1.522]);
  trim.box(leather, [-0.493, 0.767, -0.37], [0.079, 0.182, 0.737]);
  trim.box(black, [-0.451, 0.787, -0.368], [0.007, 0.019, 0.128]);
  trim.box(leather, [-0.47, 0.865, -0.451], [0.081, 0.051, 0.602]);
  trim.box(metal, [-0.45, 0.832, -0.382], [0.015, 0.009, 0.728]);
  for (const s of [-1, 1]) {
    trim.box(carpet, [0.024, 0.382, 0.421 * s], [0.738, 0.068, 0.476]);
    trim.box(leather, [0.153, 0.647, 0.802 * s], [1.784, 0.566, 0.108]);
    trim.box(pad, [0.143, 0.889, 0.8 * s], [1.803, 0.075, 0.085]);
    trim.box(metal, [-0.065, 0.825, 0.745 * s], [1.297, 0.018, 0.012]);
    trim.box(black, [-0.284, 0.753, 0.743 * s], [0.209, 0.068, 0.021]);
    trim.box(metal, [-0.277, 0.756, 0.728 * s], [0.154, 0.024, 0.02], [0, 0, 0.103]);
    trim.box(leather, [0.015, 0.654, 0.726 * s], [0.571, 0.076, 0.084]);
    trim.rod(black, [-0.466, 0.551, 0.747 * s], 0.094, 0.018, 'z');
    trim.rod(metal, [-0.466, 0.551, 0.735 * s], 0.087, 0.008, 'z');
    trim.rod(carpet, [-0.466, 0.551, 0.73 * s], 0.083, 0.006, 'z');
    trim.box(black, [-0.745, 0.489, 0.398 + 0.104 * s], [0.095, 0.016, 0.021], [0, 0, -0.13]);
    trim.box(metal, [-0.701, 0.474, 0.398 + 0.104 * s], [0.027, 0.109, 0.063], [0, 0, 0.16]);
    for (let j = -2; j <= 2; j++)
      trim.box(black, [-0.684, 0.474 + 0.018 * j, 0.398 + 0.104 * s], [0.005, 0.004, 0.058]);
  }
  trim.box(carpet, [-0.071, 0.453, 0], [1.152, 0.26, 0.259]);
  trim.box(leather, [-0.38, 0.571, 0], [0.171, 0.18, 0.265], [0, 0, -0.29]);
  trim.box(metal, [-0.114, 0.574, 0], [0.502, 0.036, 0.232], [0, 0, -0.075]);
  trim.box(leather, [0.251, 0.587, 0], [0.372, 0.145, 0.236]);
  trim.rod(black, [-0.184, 0.606, 0], 0.061, 0.03);
  trim.rod(metal, [-0.184, 0.651, 0], 0.022, 0.108);
  const handle = piece(
    root,
    'Gear selector',
    new T.SphereGeometry(1, 28, 18),
    leather,
    [-0.18, 0.714, 0],
  );
  handle.scale.set(0.037, 0.043, 0.031);
  handle.rotation.z = -0.36;
  trim.rod(metal, [-0.146, 0.719, 0], 0.017, 0.005, 'x');
  trim.rod(black, [-0.143, 0.719, 0], 0.014, 0.004, 'x');
  trim.box(metal, [-0.14, 0.719, 0], [0.002, 0.018, 0.002]);
  trim.box(metal, [-0.14, 0.719, 0], [0.002, 0.002, 0.015]);
  trim.rod(metal, [0.009, 0.595, 0], 0.04, 0.047);
  trim.rod(black, [0.009, 0.62, 0], 0.034, 0.006);
  trim.flush();
  surround(
    root,
    'Fascia brightwork',
    metal,
    [
      [-0.43, 0.864, -0.753],
      [-0.43, 0.87, -0.36],
      [-0.43, 0.877, -0.151],
    ],
    0.004,
  );
  steering(root, c, metal, black);
  instruments(root, c, black, metal);
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.userData.tab = 'Cabin';
  });
}
