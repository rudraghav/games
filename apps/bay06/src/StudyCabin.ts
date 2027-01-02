import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dashboard, seatBuilder } from './CaravanCabin';
import { ranger } from './TruckSpecs';
import { Hardware } from './hardware';
import { auxiliaryInstrument, instrument } from './Instrument';
import { hasStudyCabin, type Car } from './model';

type Point = [number, number, number];
type View = [Point, Point];
export const studyViews: Record<string, { Driver: View; Cabin: View }> = {
  eld73: {
    Driver: [
      [-0.11, 1.105, 0.514],
      [-0.76, 0.969, 0.311],
    ],
    Cabin: [
      [-0.53, 1.212, -0.433],
      [0.302, 0.635, 0.13],
    ],
  },
  duessj: {
    Driver: [
      [0.31, 1.4, 0.13],
      [-0.375, 1.211, 0.016],
    ],
    Cabin: [
      [-0.165, 1.751, -0.364],
      [0.337, 0.916, 0.061],
    ],
  },
  must65: {
    Driver: [
      [0.227, 1.151, 0.366],
      [-0.421, 0.828, 0.241],
    ],
    Cabin: [
      [-0.37, 1.139, -0.318],
      [0.29, 0.568, 0.114],
    ],
  },
  wrangleryj: {
    Driver: [
      [0.313, 1.688, 0.275],
      [-0.388, 1.247, 0.185],
    ],
    Cabin: [
      [-0.235, 1.631, -0.422],
      [0.33, 0.926, 0.073],
    ],
  },
  fer550: {
    Driver: [
      [0.472, 1.019, 0.416],
      [-0.363, 0.853, 0.284],
    ],
    Cabin: [
      [-0.207, 1.049, -0.429],
      [0.542, 0.524, 0.118],
    ],
  },
  xkss: {
    Driver: [
      [0.465, 1.055, -0.335],
      [-0.22, 0.765, -0.208],
    ],
    Cabin: [
      [0.032, 1.45, 0.509],
      [0.301, 0.615, -0.09],
    ],
  },
  alfa33: {
    Driver: [
      [0.23, 0.843, 0.258],
      [-0.49, 0.676, 0.15],
    ],
    Cabin: [
      [-0.45, 0.826, -0.238],
      [0.22, 0.47, 0.09],
    ],
  },
  f800: {
    Driver: [
      [-2.158, 1.992, 0.47],
      [-2.806, 1.723, 0.324],
    ],
    Cabin: [
      [-2.826, 1.962, -0.341],
      [-2.034, 1.624, 0.12],
    ],
  },
  rangerxp: {
    Driver: [
      [0.067, 1.59, 0.44],
      [-0.642, 1.306, 0.222],
    ],
    Cabin: [
      [-0.694, 1.605, -0.368],
      [0.115, 1.078, 0.08],
    ],
  },
  rangerev: {
    Driver: [
      [0.093, 1.56, 0.3],
      [-0.505, 1.23, 0.101],
    ],
    Cabin: [
      [-0.699, 1.528, -0.278],
      [0.121, 1.038, 0.115],
    ],
  },
  patrol: {
    Driver: [
      [-0.327, 1.34, 0.471],
      [-1.331, 1.207, 0.405],
    ],
    Cabin: [
      [-0.823, 1.612, -0.047],
      [0.301, 1.139, 0],
    ],
  },
  hmmwv: {
    Driver: [
      [-0.115, 1.51, 0.695],
      [-1.1, 0.947, 0.352],
    ],
    Cabin: [
      [-0.6, 1.67, -0.47],
      [0.19, 1.075, 0.61],
    ],
  },
  explorer: {
    Driver: [
      [0.005, 1.32, 0.386],
      [-0.716, 1.145, 0.366],
    ],
    Cabin: [
      [-0.712, 1.377, -0.047],
      [0.37, 0.981, 0.0],
    ],
  },
  taurus: {
    Driver: [
      [-0.157, 1.174, 0.366],
      [-0.776, 0.876, 0.343],
    ],
    Cabin: [
      [-0.706, 1.141, 0],
      [0.332, 0.825, 0],
    ],
  },
  venza: {
    Driver: [
      [-0.107, 1.287, 0.396],
      [-0.804, 1.001, 0.31],
    ],
    Cabin: [
      [-0.696, 1.26, -0.026],
      [0.495, 0.884, 0.02],
    ],
  },
  f250: {
    Driver: [
      [-0.357, 1.656, 0.44],
      [-1.073, 1.32, 0.383],
    ],
    Cabin: [
      [-0.958, 1.706, -0.02],
      [0.19, 1.199, 0],
    ],
  },
};

type Finish = T.MeshStandardMaterial;
const mat = (color: string, roughness = 0.59, metalness = 0.039) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
function pad(
  root: T.Group,
  name: string,
  material: Finish,
  location: Point,
  size: Point,
  r: number,
) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(...size, 3, r), material);
  mesh.name = name;
  mesh.userData.tab = 'Cabin';
  mesh.position.set(...location);
  root.add(mesh);
  return mesh;
}

// Ford supplied the Taurus seat mouldings, column, fascia and the
// gauge recess. Keep these faces intact and fit instruments into the
// cut-out between the panel (270) and the back of the cluster (257).
function taurus(root: T.Group, c: Car, dark: Finish, steel: Finish) {
  const cluster = new T.Group();
  root.add(cluster);
  cluster.position.set(-0.747, 0.894, 0.36);
  cluster.rotation.z = 0.37;
  pad(cluster, 'Instrument surround', dark, [-0.008, 0, 0], [0.016, 0.103, 0.291], 0.008);
  // Bridge the recessed cluster to the shroud and cover the exposed
  // structural flange at the forward edge of each front door.
  pad(cluster, 'Cluster shroud', dark, [-0.05, -0.014, 0], [0.092, 0.156, 0.356], 0.035);
  const cover = mat(c.leather);
  for (const s of [-1, 1]) {
    const panel = new RoundedBoxGeometry(1, 1, 1, 4, 0.109);
    const p = panel.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = p.getY(i) + 0.5;
      const y = 0.722 + v * 0.38;
      const forward = -1.029 + Math.max(0, y - 0.895) * 1.36;
      const aft = -0.657 + (y - 0.89) * 0.16;
      const z = 0.753 - (y - 0.814) * 0.28 + p.getZ(i) * 0.055;
      p.setXYZ(i, T.MathUtils.lerp(forward, aft, u), y, z);
    }
    panel.computeVertexNormals();
    const m = new T.Mesh(panel, cover);
    m.name = 'Door end trim';
    m.scale.z = s;
    m.userData.tab = 'Cabin';
    root.add(m);
  }
  for (const s of [-1, 0, 1]) {
    (s === 0 ? instrument : auxiliaryInstrument)(
      cluster,
      [0.001, 0, s * 0.087],
      s ? 0.035 : 0.049,
      0,
      s === 0 ? 0 : s < 0 ? 0.72 : 0.32,
      c.gauge.needle,
      c.gauge,
    );
  }
  const column = new T.Group();
  root.add(column);
  column.position.set(-0.488, 0.882, 0.364);
  column.rotation.z = 0.37;
  const h = new Hardware(column, 'Cabin');
  for (const s of [-1, 1]) {
    h.rod(dark, [-0.097, 0.008, s * 0.11], 0.01, 0.202, 'z');
    h.rod(steel, [-0.097, 0.008, s * 0.186], 0.014, 0.012, 'z');
    h.rod(dark, [-0.097, 0.008, s * 0.214], 0.017, 0.049, 'z');
  }
  // The three missing air vents in panel 270 leave open sightlines
  // all the way to the front bulkhead. Fit the vanes within the lips.
  const wells = mat('#0c0e12'),
    blade = mat('#353942');
  const fittings = new Hardware(root, 'Cabin');
  const vent = (x: number, y: number, z: number, width: number, tilt: number) => {
    const rim = new T.Group();
    root.add(rim);
    rim.position.set(x, y, z);
    rim.rotation.z = tilt;
    const slats = new Hardware(rim, 'Cabin');
    pad(rim, 'Vent recess', wells, [-0.026, 0, 0], [0.06, 0.09, width], 0.014);
    for (let i = -3; i <= 3; i++)
      slats.box(blade, [0.005, 0.011 * i, 0], [0.009, 0.004, width - 0.012]);
    slats.box(steel, [0.013, 0.002, 0], [0.011, 0.009, 0.025]);
    slats.flush();
  };
  for (const side of [-1, 1]) {
    vent(-0.657, 0.897, side * 0.071 - 0.01, 0.14, 0.398);
    vent(-0.634, 0.804, side * 0.598, 0.121, 0.08);
  }
  // Follow the original oval radio face. Leave the perimeter visible.
  const radio = new T.Group();
  root.add(radio);
  radio.position.set(-0.603, 0.757, -0.01);
  radio.rotation.set(0, 0.059, 0.106);
  const stereo = new Hardware(radio, 'Cabin');
  pad(radio, 'Receiver', blade, [-0.014, 0, 0], [0.035, 0.142, 0.235], 0.017);
  pad(radio, 'Tuner display', wells, [0.005, 0.038, 0], [0.007, 0.039, 0.134], 0.003);
  const green = mat('#7becc4', 0.38);
  green.emissive.copy(green.color);
  green.emissiveIntensity = c.lamps ? 0.95 : 0.34;
  for (let i = -9; i <= 9; i++)
    stereo.box(green, [0.01, 0.039, 0.006 * i], [0.002, i % 3 === 0 ? 0.013 : 0.007, 0.0015]);
  stereo.box(steel, [0.006, 0.007, 0], [0.006, 0.006, 0.137]);
  stereo.box(wells, [0.009, 0.007, 0], [0.003, 0.003, 0.132]);
  for (let i = 0; i < 6; i++) {
    const z = 0.019 * (i - 2.5);
    stereo.box(dark, [0.008, -0.013, z], [0.011, 0.014, 0.017]);
    stereo.box(steel, [0.014, -0.013, z], [0.002, 0.003, 0.005]);
  }
  for (const s of [-1, 1]) {
    stereo.rod(dark, [0.01, 0.026, s * 0.092], 0.017, 0.02, 'x');
    stereo.rod(steel, [0.02, 0.026, s * 0.092], 0.013, 0.003, 'x');
  }
  for (const i of [-1, 0, 1]) {
    stereo.rod(wells, [0.009, -0.044, i * 0.066], 0.02, 0.016, 'x');
    stereo.rod(blade, [0.019, -0.044, i * 0.066], 0.017, 0.018, 'x');
    stereo.box(steel, [0.029, -0.034, i * 0.066], [0.002, 0.009, 0.002]);
  }
  stereo.flush();
  pad(root, 'Rear-view mirror', dark, [-0.537, 1.219, 0], [0.038, 0.073, 0.236], 0.017);
  fittings.box(steel, [-0.517, 1.219, 0], [0.003, 0.059, 0.217]);
  fittings.rod(dark, [-0.567, 1.25, 0], 0.011, 0.086, [0, 0, 0.757]);
  fittings.box(dark, [-0.593, 1.278, 0], [0.036, 0.015, 0.03], [0, 0, 0.445]);
  fittings.flush();
  h.flush();
}

// Dimensions in the two shells' own level frames. The truck's rear
// jump seats sit up against the back of the extended cab. The crossover
// has a raised centre console, selector and a full second row.
function furnish(root: T.Group, c: Car, dark: Finish, steel: Finish) {
  const truck = c.model === 'f250';
  const trim = mat(c.leather),
    carpet = mat(c.carpet, 0.95);
  const h = new Hardware(root, 'Cabin');
  const seat = seatBuilder(root, c, h, trim, dark, steel);
  const frontX = truck ? -0.43 : -0.202,
    frontY = truck ? 0.984 : 0.594;
  const rearX = truck ? 0.158 : 0.814,
    rearY = truck ? 0.971 : 0.724;
  const spacing = truck ? 0.458 : 0.414;
  for (const side of [-1, 1])
    seat(frontX, side * spacing, false, frontY, [1, truck ? 1.089 : 0.963, 1.034], false);
  for (const side of [-1, 0, 1])
    seat(
      rearX,
      side * spacing,
      true,
      rearY,
      [truck ? 0.816 : 0.96, truck ? 0.985 : 0.839, truck ? 0.91 : 0.824],
      false,
    );
  pad(
    root,
    'Bench base',
    trim,
    [rearX, rearY - 0.153, 0],
    [truck ? 0.387 : 0.484, 0.176, spacing * 2.96],
    0.049,
  );
  const foot = frontY - 0.255;
  if (!truck) {
    pad(root, 'Front seat plinth', carpet, [frontX, 0.29, 0], [0.49, 0.115, 1.355], 0.022);
    pad(root, 'Rear seat plinth', carpet, [rearX, 0.43, 0], [0.471, 0.12, 1.236], 0.022);
  }
  pad(
    root,
    'Floor mat',
    carpet,
    [truck ? -0.432 : -0.19, foot, 0],
    [truck ? 1.36 : 1.344, 0.036, truck ? 1.544 : 1.42],
    0.014,
  );
  for (const s of [-1, 1]) {
    const z = (truck ? 0.821 : 0.778) * s;
    const y = truck ? 1.053 : 0.762;
    for (const [x, length] of truck
      ? [
          [-0.683, 0.901],
          [0.154, 0.589],
        ]
      : [
          [-0.389, 0.865],
          [0.63, 0.918],
        ]) {
      pad(root, 'Door trim', trim, [x, y, z], [length, 0.394, 0.081], 0.038);
      pad(
        root,
        'Armrest',
        trim,
        [x, y + 0.023, z - s * 0.064],
        [length * 0.71, 0.081, 0.112],
        0.034,
      );
      h.box(dark, [x - 0.09, y + 0.123, z - s * 0.039], [0.156, 0.05, 0.029]);
      h.box(steel, [x - 0.107, y + 0.125, z - s * 0.055], [0.101, 0.019, 0.014]);
      for (const k of [-1, 1])
        h.box(dark, [x - 0.082 + 0.028 * k, y + 0.064, z - s * 0.076], [0.043, 0.007, 0.032]);
    }
  }
  const boxX = truck ? -0.41 : -0.129,
    boxY = frontY + 0.05;
  pad(root, 'Console', trim, [boxX, boxY - 0.08, 0], [0.492, 0.362, 0.292], 0.044);
  pad(
    root,
    'Storage lid',
    mat(c.seats, 0.45),
    [boxX + 0.018, boxY + 0.116, 0],
    [0.425, 0.067, 0.288],
    0.03,
  );
  for (const s of [-1, 1])
    h.box(mat(c.stitch), [boxX + 0.018, boxY + 0.149, s * 0.111], [0.375, 0.002, 0.003]);
  if (!truck) {
    pad(root, 'Shift console', trim, [-0.496, 0.566, 0], [0.423, 0.217, 0.291], 0.032);
    pad(root, 'Selector surround', steel, [-0.489, 0.68, 0], [0.174, 0.016, 0.16], 0.008);
    pad(root, 'Selector track', dark, [-0.489, 0.689, 0.018], [0.141, 0.005, 0.039], 0.002);
    h.rod(steel, [-0.49, 0.732, 0.018], 0.011, 0.1, [0, 0, -0.14]);
    pad(
      root,
      'Selector knob',
      mat(c.steering),
      [-0.482, 0.792, 0.018],
      [0.058, 0.065, 0.07],
      0.025,
    );
  }
  h.flush();

  const dash = new T.Group();
  root.add(dash);
  // Place the upper pad behind the glass foot, with the column centred
  // on the driver's seat. Express the mirror socket in this local frame.
  dash.scale.set(...(truck ? ([1, 1.019, 1.106] as Point) : ([0.955, 0.939, 1.019] as Point)));
  dash.position.set(...(truck ? ([-0.045, 0.275, 0] as Point) : ([0.222, 0.019, 0] as Point)));
  const socket = truck ? [-1.086, 1.814] : [-0.764, 1.355];
  const dh = new Hardware(dash, 'Cabin');
  dashboard(dash, c, dh, trim, dark, steel, [
    (socket[0] - dash.position.x) / dash.scale.x,
    (socket[1] - dash.position.y) / dash.scale.y,
    0,
  ]);
  dh.flush();
}

// Keep the supplied seats, dashboard and column. The utility truck has
// its speedometer to the right of the steering rim. The Ford cluster
// sits in the recess behind the wheel, between two smaller instruments.
function clusterPanel(root: T.Group, c: Car, dark: Finish, steel: Finish) {
  const utility = c.model === 'hmmwv';
  const patrol = c.model === 'patrol';
  const panel = new T.Group();
  panel.name = 'Gauge panel';
  root.add(panel);
  panel.position.set(...((utility ? [-0.601, 1.188, 0.33] : [-0.716, 1.129, 0.386]) as Point));
  if (patrol) panel.position.set(-0.902, 1.265, 0.491);
  if (!utility) panel.scale.setScalar(patrol ? 0.72 : 0.8);
  panel.rotation.z = utility ? 0.094 : patrol ? 0.188 : 0.28;
  if (c.model === 'f800') {
    panel.position.set(-2.514, 1.704, 0.048);
    panel.rotation.z = 0.235;
    panel.scale.setScalar(0.91);
  }
  if (ranger(c.model)) {
    // Inboard of the steering rim, on the raised flat of the dash.
    if (c.model === 'rangerxp') panel.position.set(-0.591, 1.287, 0.115);
    else panel.position.set(-0.486, 1.224, -0.012);
    panel.rotation.z = 0.38;
    panel.scale.setScalar(0.69);
  }
  const size = utility ? 0.285 : 0.338;
  pad(panel, 'Cluster shroud', dark, [-0.039, 0, 0], [0.076, 0.146, size], 0.014);
  pad(panel, 'Face plate', mat(c.dash, 0.47), [-0.003, 0, 0], [0.007, 0.137, size - 0.008], 0.003);
  const radius = utility ? 0.052 : 0.061;
  instrument(panel, [0.002, 0, 0], radius, 0, 0, c.gauge.needle, c.gauge);
  for (const s of [-1, 1]) {
    auxiliaryInstrument(
      panel,
      [0.002, 0, s * (utility ? 0.093 : 0.109)],
      utility ? 0.032 : 0.042,
      0,
      s < 0 ? 0.72 : 0.39,
      c.gauge.needle,
      c.gauge,
    );
    for (const t of [-1, 1]) {
      pad(
        panel,
        'Panel screw',
        steel,
        [0.001, t * 0.055, s * (size / 2 - 0.016)],
        [0.004, 0.006, 0.006],
        0.002,
      );
    }
  }
}

// The Eldorado's long horizontal window has a slightly angled backing.
// Print the fixed marks once and move just the pointer during a speed test.
function ribbon(root: T.Group, c: Car) {
  const strip = new T.Group();
  strip.name = 'Speed strip';
  strip.position.set(-0.688, 0.921, 0.395);
  strip.rotation.set(0, 0.03, 0.21, 'YZX');
  root.add(strip);
  const ink = mat(c.gauge.marks);
  ink.emissive.copy(ink.color);
  ink.emissiveIntensity = 0.47;
  const signal = mat(c.gauge.needle);
  signal.emissive.copy(signal.color);
  signal.emissiveIntensity = 0.68;
  const rail = mat('#c4bbab', 0.25, 0.79);
  pad(strip, 'Instrument bezel', rail, [-0.009, 0, 0], [0.014, 0.054, 0.335], 0.005);
  pad(strip, 'Instrument face', mat(c.gauge.face), [-0.003, 0, 0], [0.006, 0.049, 0.328], 0.002);
  const marks = new Hardware(strip, 'Cabin');
  const position = (speed: number) => 0.132 - speed * 0.00088;
  const segments = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  for (let speed = 0; speed <= 300; speed += 5) {
    const z = position(speed),
      major = speed % 50 === 0;
    const h = major ? 0.014 : speed % 10 ? 0.004 : 0.008;
    marks.box(ink, [0.0006, -0.017 + h / 2, z], [0.001, h, major ? 0.0019 : 0.001]);
    if (!major) continue;
    const text = String(speed);
    for (let j = 0; j < text.length; j++) {
      const x = z + (0.5 * (text.length - 1) - j) * 0.0106;
      for (let k = 0; k < 7; k++) {
        if (!(segments[Number(text[j])] & (1 << k))) continue;
        const dz = [0, -1, -1, 0, 1, 1, 0][k];
        const dy = [2, 1, -1, -2, -1, 1, 0][k];
        marks.box(
          ink,
          [0.0006, 0.009 + 0.0034 * dy, x + 0.0038 * dz],
          [0.001, dz ? 0.0059 : 0.0014, dz ? 0.0014 : 0.0068],
        );
      }
    }
  }
  marks.flush();
  const needle = pad(
    strip,
    'Linear needle',
    signal,
    [0.0025, -0.007, position(0)],
    [0.002, 0.029, 0.003],
    0.0007,
  );
  strip.userData.previewSpeed = (speed: number | null) => {
    needle.position.z = position(
      speed !== null && Number.isFinite(speed) ? T.MathUtils.clamp(speed, 0, 300) : 0,
    );
  };
}

// Fit instruments to the original lens seats. The Jaguar's inboard pod
// turns towards its right-hand driving position, independently of the dash.
function fitClassicDials(body: T.Group, c: Car) {
  const lenses = body.getObjectByName('trim_gaugeglass');
  if (
    (c.model !== 'fer550' && !(lenses instanceof T.Mesh)) ||
    !['steering_wheel', 'dash_panel', 'seat_seats', 'trim_gauges'].every(
      (name) => body.getObjectByName(name) instanceof T.Mesh,
    )
  )
    return;
  const root = new T.Group();
  root.name = 'Study cabin';
  if (lenses) lenses.visible = false;
  body.add(root);
  const gauge = c.gauge;
  const dial = (center: Point, radius: number, tilt: number, rest = 0) =>
    (rest ? auxiliaryInstrument : instrument)(
      root,
      center,
      radius,
      tilt,
      rest,
      gauge.needle,
      gauge,
    );
  if (c.model === 'eld73') {
    ribbon(root, c);
  } else if (c.model === 'must65') {
    dial([-0.436, 0.7625, 0.438], 0.033, 23);
    dial([-0.436, 0.7625, 0.295], 0.033, 23, 0.38);
  } else if (c.model === 'fer550') {
    dial([-0.286, 0.836, 0.335], 0.049, 12);
    dial([-0.286, 0.836, 0.506], 0.049, 12, 0.18);
    dial([-0.28, 0.79, 0.246], 0.025, 12, 0.72);
    dial([-0.28, 0.79, 0.592], 0.025, 12, 0.43);
  } else if (c.model === 'wrangleryj') {
    // The stock deep bezels project forward of the recessed glass.
    dial([-0.307, 1.165, 0.493], 0.046, 12);
    dial([-0.307, 1.165, 0.246], 0.046, 12, 0.13);
    for (let i = -2; i <= 2; i++) dial([-0.319, 1.182, i * 0.0716], 0.029, 12, 0.52 + i * 0.12);
  } else if (c.model === 'duessj') {
    // Rake the whole column at its lower joint. The lowered eye clears
    // the cowl lip and sees the two rows of gauges over the rim.
    const wheel = body.getObjectByName('steering_wheel')!;
    const joint = new T.Vector3(-1.07, 0.612, 0);
    wheel.rotation.z = -0.15;
    wheel.position.copy(joint).sub(joint.clone().applyQuaternion(wheel.quaternion));
    // Offset the small dial within its surround to clear the left steering spoke.
    dial([-0.333, 1.22, -0.004], 0.02, 20, 0.62);
    dial([-0.306, 1.141, 0], 0.017, 20, 0.39);
    for (const s of [-1, 1]) {
      dial([-0.328, 1.2, 0.317 * s], 0.015, 20, 0.46 + s * 0.19);
      dial([-0.309, 1.148, 0.292 * s], 0.015, 20, 0.52 - s * 0.1);
      dial([-0.305, 1.142, 0.162 * s], 0.017, 20, 0.47 + s * 0.21);
      dial([-0.331, 1.21, 0.147 * s], 0.031, 20, 0.58 - s * 0.21);
      dial([-0.335, 1.219, 0.074 * s], 0.017, 20, 0.49 + s * 0.24);
      dial([-0.305, 1.14, 0.079 * s], 0.036, 20, s === 1 ? 0 : 0.21);
    }
  } else if (c.model === 'xkss') {
    instrument(root, [-0.175, 0.7393, -0.1997], 0.061, 6, 0, gauge.needle, gauge);
    const angled = new T.Group();
    angled.position.set(-0.156, 0.74115, -0.02935);
    angled.rotation.y = 0.23;
    root.add(angled);
    auxiliaryInstrument(angled, [0, 0, 0], 0.061, 6, 0.49, gauge.needle, gauge);
    auxiliaryInstrument(root, [-0.171, 0.7645, -0.436], 0.0253, 6, 0.81, gauge.needle, gauge);
    auxiliaryInstrument(root, [-0.164, 0.6987, -0.436], 0.0253, 6, 0.42, gauge.needle, gauge);
  } else {
    instrument(root, [-0.475, 0.679, 0.255], 0.05, 11, 0, gauge.needle, gauge);
    for (const s of [-1, 0, 1])
      auxiliaryInstrument(
        root,
        [-0.46, 0.7007, 0.0624 * s],
        0.0232,
        11,
        0.59 + s * 0.21,
        gauge.needle,
        gauge,
      );
    for (const s of [-1, 1])
      auxiliaryInstrument(
        root,
        [-0.453, 0.6487, 0.0315 * s],
        0.0232,
        11,
        0.51 + s * 0.17,
        gauge.needle,
        gauge,
      );
  }
}

// The wooden rim and drilled metal spokes share a single material slot.
// Measure around the tilted shaft in the model's unscaled coordinates.
export function jaguarSteering(colour: string) {
  const rim = new T.MeshStandardMaterial({
    color: colour,
    roughness: 0.32,
    metalness: 0.09,
    side: T.DoubleSide,
  });
  rim.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 wheelPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n wheelPoint=position;',
      );
    shader.fragmentShader =
      'varying vec3 wheelPoint;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 axis=wheelPoint-vec3(-.034,.762,-.335);
        vec2 radial=vec2(dot(axis.xy,vec2(-.226,.974)),axis.z);
        float radius=length(radial);
        float wood=smoothstep(.187,.192,radius);
        float grain=sin(3200.*radius+3.*sin(24.*radial.x)+sin(46.*radial.y));
        vec3 hub=radius<.029?vec3(.025):vec3(.57,.59,.61);
        diffuseColor.rgb=mix(hub,diffuseColor.rgb*(1.+.064*grain),wood);
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor=mix(.91,metalnessFactor,wood);',
        );
  };
  return rim;
}

export function dressStudyCabin(body: T.Group, c: Car) {
  if (!hasStudyCabin(c.model) || body.getObjectByName('Study cabin')) return;
  if (['xkss', 'alfa33', 'eld73', 'duessj', 'must65', 'wrangleryj', 'fer550'].includes(c.model))
    return fitClassicDials(body, c);
  const needs =
    ranger(c.model) || c.model === 'f800'
      ? ['dash_main', 'steering_wheel', 'seat_back']
      : c.model === 'patrol'
        ? ['interior_steering', 'seat_front_l', 'dash_cluster']
        : c.model === 'hmmwv'
          ? ['seat_cushions', 'steering_wheel', 'dash_panel']
          : c.model === 'explorer'
            ? ['dash_speedometer', 'body_roof']
            : c.model === 'taurus'
              ? ['dash_speedometer', 'dash_panel', 'interior_steering', 'seat_front_l']
              : ['glass_front', 'glass_rear', 'glass_sides', 'interior_floor', 'body_roof'];
  if (!needs.every((name) => body.getObjectByName(name) instanceof T.Mesh)) return;
  const root = new T.Group();
  root.name = 'Study cabin';
  const dark = mat('#15171d'),
    steel = mat('#b6b8bf', 0.268, 0.846);
  if (
    ranger(c.model) ||
    c.model === 'f800' ||
    c.model === 'hmmwv' ||
    c.model === 'explorer' ||
    c.model === 'patrol'
  )
    clusterPanel(root, c, dark, steel);
  else if (c.model === 'taurus') taurus(root, c, dark, steel);
  else furnish(root, c, dark, steel);
  body.add(root);
}
