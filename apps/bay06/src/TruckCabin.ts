import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import { auxiliaryInstrument, instrument } from './Instrument';
import type { Car } from './model';

type Point = [number, number, number];
type View = [Point, Point];
type Fixture = [Point, number];
type Cab = {
  pad: string;
  seat: string;
  wheel: Fixture;
  rim: number;
  pod: Fixture;
  stack: Fixture;
  vent: Fixture;
};

// The steering columns extend well beyond the rim. Use the wheel centre
// from its outer arc and the tilt fitted to the two sides of that arc.
const trucks: Record<string, Cab> = {
  ram150018: {
    pad: 'dash_facade',
    seat: 'seat_pads',
    rim: 0.197,
    wheel: [[-0.861, 1.316, 0.49], 0.436],
    pod: [[-1.092, 1.311, 0.49], 0.235],
    stack: [[-0.953, 1.173, 0], 0.174],
    vent: [[-1.039, 1.209, 0.747], 0.224],
  },
  chesilverado14: {
    pad: 'dash_pad',
    seat: 'seat_cushions',
    rim: 0.18,
    wheel: [[-0.867, 1.265, 0.4248], 0.347],
    pod: [[-1.018, 1.281, 0.4248], 0.229],
    stack: [[-0.974, 1.123, 0], 0.183],
    vent: [[-1.0, 1.143, 0.724], 0.134],
  },
};

// Look into the front row through the passenger window. The driver lens
// sits just ahead of the measured headrest and looks through the rim.
export const truckViews: Record<string, { Driver: View; Cabin: View }> = {
  ram150018: {
    Driver: [
      [-0.373, 1.584, 0.49],
      [-1.105, 1.268, 0.366],
    ],
    Cabin: [
      [-0.376, 1.623, -1.382],
      [-0.709, 1.226, 0.245],
    ],
  },
  chesilverado14: {
    Driver: [
      [-0.406, 1.555, 0.425],
      [-1.082, 1.217, 0.295],
    ],
    Cabin: [
      [-0.396, 1.601, -1.366],
      [-0.7, 1.189, 0.265],
    ],
  },
};

function finish(color: string, metalness = 0.09, roughness = 0.44, emission = 0) {
  return new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: color,
    emissiveIntensity: emission,
  });
}
function palette(c: Car) {
  const lit = c.lamps ? 0.86 : 0.37;
  return {
    dash: finish(c.dash),
    hide: finish(c.leather, 0.02, 0.57),
    wheel: finish(c.steering, 0.04, 0.56),
    stitch: finish(c.stitch, 0.03, 0.6),
    accent: finish(c.ambient, 0.09, 0.4, lit),
    ink: finish(c.gauge.marks, 0.05, 0.44, lit),
    carpet: finish(c.carpet, 0.01, 0.9),
    nickel: finish('#92999f', 0.68, 0.27),
    bright: finish('#cbd1d5', 0.81, 0.19),
    dark: finish('#0b0e11', 0.06, 0.36),
    graphite: finish('#232831', 0.16, 0.4),
    screen: finish('#101d2b', 0.25, 0.2, 0.27),
    grid: finish('#33485b', 0.04, 0.44, 0.52),
    route: finish('#62c9ee', 0.12, 0.34, 0.87),
    red: finish('#e33e3d', 0.05, 0.41, 0.42),
  };
}
type Trim = ReturnType<typeof palette>;

function mount(body: T.Group, name: string, [point, tilt]: Fixture) {
  const g = new T.Group();
  g.position.set(...point);
  g.rotation.z = tilt;
  g.name = name;
  body.add(g);
  return g;
}

function trim(g: T.Group, name: string, mat: T.Material, p: Point, b: T.BufferGeometry) {
  const mesh = new T.Mesh(b, mat);
  mesh.position.set(...p);
  mesh.name = name;
  mesh.userData.tab = 'Cabin';
  g.add(mesh);
  return mesh;
}
function pad(g: T.Group, name: string, mat: T.Material, p: Point, size: Point, r: number) {
  return trim(g, name, mat, p, new RoundedBoxGeometry(...size, 2, r));
}

function pod(root: T.Group, c: Car, t: Trim, cab: Cab, ram: boolean) {
  const g = mount(root, 'Truck binnacle', cab.pod);
  const h = new Hardware(g, 'Cabin');
  const width = ram ? 0.366 : 0.342;
  pad(g, 'Upper visor', t.dash, [-0.09, 0.003, 0], [0.19, 0.202, width + 0.04], 0.052);
  pad(g, 'Instrument lip', t.nickel, [0.001, 0, 0], [0.034, 0.172, width + 0.011], 0.016);
  pad(g, 'Instrument inset', t.dark, [0.006, 0, 0], [0.031, 0.162, width], 0.015);
  const r = ram ? 0.056 : 0.052;
  for (const sign of [-1, 1]) {
    const z = sign * (ram ? 0.086 : 0.078);
    h.rod(t.graphite, [0.023, 0.005, z], r + 0.005, 0.012, 'x');
    (sign < 0 ? instrument : auxiliaryInstrument)(
      g,
      [0.032, 0.005, z],
      r,
      0,
      sign < 0 ? 0 : 0.095,
      c.gauge.needle,
      c.gauge,
    );
    // Small fuel and temperature scales at the outer edges.
    const edge = sign * (width / 2 - 0.022);
    for (let i = -3; i <= 3; i++) {
      const point: Point = [0.023, 0.006 + 0.011 * i, edge + sign * (0.005 - 0.00074 * i * i)];
      h.box(
        i === 3 ? t.red : i < 2 ? t.ink : t.graphite,
        point,
        [0.003, 0.004, 0.011],
        [sign * i * 0.109, 0, 0],
      );
    }
  }
  // Four graduated auxiliary readouts flank the centre transfer-case glyph.
  h.box(t.screen, [0.023, 0.004, 0], [0.003, 0.103, 0.044]);
  for (const sign of [-1, 1]) {
    h.box(t.nickel, [0.026, sign * 0.009, 0], [0.001, 0.0017, 0.02]);
    for (const side of [-1, 1]) {
      h.box(t.ink, [0.026, sign * 0.009, side * 0.009], [0.001, 0.008, 0.004]);
      for (let j = 0; j < 6; j++)
        h.box(
          j < (sign === side ? 4 : 2) ? t.accent : t.grid,
          [0.026, sign * (0.025 + j * 0.0035), side * 0.009],
          [0.001, 0.002, 0.012],
        );
    }
  }
  h.box(t.ink, [0.026, 0, 0], [0.001, 0.02, 0.0018]);
  h.flush();
}

function vent(h: Hardware, t: Trim, y: number, z: number, w: number, height: number) {
  h.box(t.nickel, [0, y, z], [0.036, height, w]);
  h.box(t.dark, [0.008, y, z], [0.029, height - 0.008, w - 0.009]);
  for (let i = -5; i <= 5; i++)
    h.box(
      t.graphite,
      [0.024, y + (i * (height - 0.024)) / 11, z],
      [0.009, 0.004, w - 0.013],
      [0, 0, 0.41],
    );
  h.box(t.dark, [0.028, y - 0.004, z], [0.013, 0.019, 0.034]);
  h.box(t.bright, [0.035, y - 0.004, z], [0.002, 0.006, 0.03]);
}

function dial(h: Hardware, t: Trim, y: number, z: number, r: number, angle: number) {
  h.rod(t.dark, [0.028, y, z], r + 0.006, 0.012, 'x');
  h.rod(t.nickel, [0.037, y, z], r, 0.022, 'x');
  h.rod(t.graphite, [0.043, y, z], r * 0.84, 0.016, 'x');
  h.box(
    t.ink,
    [0.052, y + r * 0.59 * Math.cos(angle), z + r * 0.59 * Math.sin(angle)],
    [0.002, r * 0.32, 0.002],
    [angle, 0, 0],
  );
  for (let j = -4; j <= 4; j++) {
    const a = j * 0.43;
    h.box(
      j === 4 ? t.red : j === -4 ? t.route : t.ink,
      [0.035, y + (r + 0.003) * Math.cos(a), z + (r + 0.003) * Math.sin(a)],
      [0.001, 0.003, 0.0016],
      [a, 0, 0],
    );
  }
}

function mapPanel(h: Hardware, t: Trim, y: number, ram: boolean) {
  // Inset infotainment panel with an offset road grid and highlighted route.
  h.box(t.dark, [0.017, y, 0], [0.018, 0.146, 0.204]);
  h.box(t.screen, [0.025, y, 0], [0.004, 0.127, 0.19]);
  if (ram) {
    // A rotary tuner and spectrum display on the Quad Cab.
    for (let i = -10; i <= 10; i++) {
      const bars = 1 + Math.round(3.7 + 2.2 * Math.sin(i * 0.75) + 1.5 * Math.cos(i * 0.94));
      const z = 0.0076 * i;
      for (let j = 0; j < bars; j++)
        h.box(
          j >= 6 ? t.accent : t.route,
          [0.028, -0.039 + y + j * 0.0077, z],
          [0.001, 0.005, 0.0056],
        );
    }
    h.box(t.ink, [0.028, y + 0.039, 0], [0.001, 0.002, 0.16]);
    h.box(t.red, [0.029, y + 0.039, 0.033], [0.001, 0.015, 0.003]);
  } else {
    for (let i = -3; i <= 3; i++)
      h.box(t.grid, [0.0275, y, i * 0.024], [0.001, 0.105, 0.0018], [-0.21, 0, 0]);
    for (let i = -2; i <= 2; i++)
      h.box(t.grid, [0.0276, y + i * 0.017, 0], [0.001, 0.0015, 0.177], [0.17, 0, 0]);
    const route = [
      [0.053, -0.064],
      [0.024, -0.071],
      [-0.002, 0.012],
      [-0.05, 0.002],
    ];
    for (let i = 1; i < route.length; i++) {
      const [a, b] = route[i - 1],
        [d, e] = route[i];
      h.box(
        t.route,
        [0.029, y + (a + d) / 2, (b + e) / 2],
        [0.001, Math.hypot(a - d, b - e) + 0.002, 0.004],
        [Math.atan2(e - b, d - a), 0, 0],
      );
    }
    for (const s of [-1, 1])
      h.box(t.ink, [0.03, y - 0.022, 0.008 + s * 0.0025], [0.001, 0.013, 0.003], [-s * 0.51, 0, 0]);
  }
  h.box(t.graphite, [0.029, y + 0.053, 0], [0.002, 0.019, 0.188]);
  for (let i = 0; i < 4; i++)
    h.box(
      t.ink,
      [0.031, y + 0.05 + 0.001 * i, 0.077 + i * 0.004],
      [0.001, 0.003 + 0.002 * i, 0.002],
    );
  h.box(t.route, [0.031, y + 0.053, -0.062], [0.001, 0.003, 0.034]);
}

function stack(root: T.Group, t: Trim, cab: Cab, ram: boolean) {
  const g = mount(root, 'Truck centre stack', cab.stack);
  const h = new Hardware(g, 'Cabin');
  const w = ram ? 0.427 : 0.376;
  pad(g, 'Dash surround', t.dash, [-0.075, 0.016, 0], [0.163, 0.403, w], 0.042);
  pad(g, 'Satin edge', t.nickel, [-0.014, 0.01, 0], [0.056, 0.356, w - 0.022], 0.027);
  pad(g, 'Audio panel', t.graphite, [0, 0.008, 0], [0.033, 0.346, w - 0.032], 0.016);
  mapPanel(h, t, 0.056, ram);
  for (const side of [-1, 1]) {
    vent(h, t, 0.058, side * (ram ? 0.152 : 0.14), ram ? 0.074 : 0.058, 0.183);
    dial(h, t, -0.104, side * 0.088, 0.023, side * 0.49);
    for (let i = 0; i < 3; i++) {
      const z = side * (0.022 + i * 0.029);
      h.box(t.dark, [0.02, -0.04, z], [0.011, 0.023, 0.026]);
      h.box(i === 2 ? t.accent : t.ink, [0.026, -0.04, z], [0.001, 0.0018, 0.011]);
    }
    for (let i = 0; i < 2; i++) {
      const z = side * (0.031 + i * 0.013);
      h.box(t.dark, [0.021, -0.107, z], [0.009, 0.049, 0.011]);
      h.box(t.accent, [0.026, -0.094, z], [0.002, 0.016, 0.005]);
    }
  }
  dial(h, t, -0.104, 0, 0.018, -0.54);
  h.box(t.dark, [0.023, 0.147, 0], [0.018, 0.019, 0.046]);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3;
    h.box(
      t.red,
      [0.033, 0.147 - 0.003 * Math.cos(a), 0.003 * Math.sin(a)],
      [0.001, 0.0016, 0.011],
      [-a, 0, 0],
    );
  }
  h.flush();
}

function steering(root: T.Group, t: Trim, cab: Cab, ram: boolean) {
  const g = mount(root, 'Truck steering inserts', cab.wheel);
  const h = new Hardware(g, 'Cabin');
  // Relative depth of the castings differs. The Silverado pad is recessed
  // behind the rim plane, the Ram pad is almost level with it.
  const x = ram ? 0.021 : -0.012;
  const y = ram ? -0.018 : -0.033;
  pad(g, 'Horn pad', t.wheel, [x - 0.034, y, 0], [0.084, 0.125, 0.155], 0.036);
  const outer = trim(
    g,
    'Medallion',
    t.nickel,
    [x + 0.009, y, 0],
    new T.TorusGeometry(0.023, 0.002, 8, 44).rotateY(Math.PI / 2),
  );
  outer.scale.z = ram ? 1 : 1.39;
  const cap = trim(g, 'Centre', t.dark, [x + 0.009, y, 0], new T.SphereGeometry(1, 32, 12));
  cap.scale.set(0.003, 0.022, ram ? 0.022 : 0.031);
  for (const sign of [-1, 1]) {
    const z = sign * (ram ? 0.115 : 0.112);
    const a = sign * 0.094;
    h.box(t.wheel, [x - 0.033, y + 0.002, z], [0.055, 0.067, 0.096], [a, 0, 0]);
    h.box(t.nickel, [x - 0.006, y + 0.002, z], [0.016, 0.059, 0.087], [a, 0, 0]);
    h.box(t.dark, [x - 0.001, y + 0.002, z], [0.012, 0.047, 0.078], [a, 0, 0]);
    for (let j = -1; j <= 1; j++) {
      const v = z + 0.023 * j;
      const mid = y + 0.002 - j * 0.023 * a;
      h.box(t.graphite, [x + 0.005, mid, v], [0.009, 0.036, 0.021], [a, 0, 0]);
      h.box(t.ink, [x + 0.01, mid, v], [0.001, 0.0018, 0.009], [a, 0, 0]);
      if (j === sign) h.box(t.ink, [x + 0.01, mid, v], [0.001, 0.009, 0.0018]);
      if (j === 0)
        for (const n of [-1, 1])
          h.box(t.ink, [x + 0.01, mid + 0.005 * n, v], [0.001, 0.0014, 0.009]);
    }
    // Follow the tapered split into the rim, including the truck with
    // only a two-spoke casting. Both lower bridges terminate in rubber.
    h.box(
      t.wheel,
      [x - 0.012, -0.12, 0.052 * sign],
      [0.043, 0.143, 0.035],
      [sign * 0.35, 0, ram ? -0.06 : 0.18],
    );
    h.box(
      t.nickel,
      [x + 0.009, -0.112, 0.05 * sign],
      [0.013, 0.102, 0.022],
      [sign * 0.35, 0, ram ? -0.06 : 0.18],
    );
    h.box(
      t.stitch,
      [x + 0.016, -0.113, 0.05 * sign],
      [0.005, 0.089, 0.01],
      [sign * 0.35, 0, ram ? -0.06 : 0.18],
    );
    h.rod(t.graphite, [-0.123, 0, 0.123 * sign], 0.01, 0.142, 'z');
    h.rod(t.dark, [-0.123, 0, 0.2 * sign], 0.018, 0.064, 'z');
    h.rod(t.nickel, [-0.123, 0, 0.215 * sign], 0.0185, 0.004, 'z');
  }
  for (const off of [-0.007, 0, 0.007])
    h.box(t.bright, [x + 0.012, y, off], [0.002, 0.016, 0.003], [ram ? 0.28 : -0.28, 0, 0]);
  h.flush();
}

function fascia(root: T.Group, t: Trim, cab: Cab, ram: boolean) {
  const [[x, y, z], lean] = cab.vent;
  for (const sign of [-1, 1]) {
    const g = mount(root, 'Outboard register', [[x, y, z * sign], lean]);
    pad(g, 'Vent housing', t.dash, [-0.06, 0, 0], [0.137, 0.194, 0.121], 0.032);
    const h = new Hardware(g, 'Cabin');
    vent(h, t, 0, 0, 0.092, 0.161);
    if (sign === 1) {
      h.box(t.dash, [-0.045, -0.123, 0], [0.14, 0.134, 0.116]);
      dial(h, t, -0.138, 0, 0.021, 0.38);
    }
    h.flush();
  }
  const passenger = mount(root, 'Passenger fascia', [
    [ram ? -1.024 : -1.002, ram ? 1.168 : 1.135, -0.443],
    ram ? 0.19 : 0.087,
  ]);
  const h = new Hardware(passenger, 'Cabin');
  pad(passenger, 'Glove box', t.hide, [-0.055, -0.023, 0], [0.114, 0.254, 0.476], 0.021);
  h.box(t.dark, [0.002, 0.019, 0], [0.014, 0.013, 0.466]);
  h.box(t.accent, [0.01, 0.018, 0], [0.002, 0.0024, 0.453]);
  h.box(t.nickel, [0.007, 0.03, 0], [0.007, 0.009, 0.463]);
  h.box(t.dark, [0.007, -0.017, 0], [0.011, 0.04, 0.104]);
  h.box(t.nickel, [0.012, -0.009, 0], [0.006, 0.013, 0.093]);
  for (let i = 0; i < 58; i++)
    h.box(t.stitch, [0.0026, 0.068, -0.204 + i * 0.00715], [0.0015, 0.0014, 0.004]);
  h.flush();
  // The Silverado has a solid centre armrest. Add cup wells and a trimmed
  // lid to its 348 mm top. The Ram has an upright centre seat in this space.
  if (!ram) {
    pad(root, 'Console lid', t.hide, [-0.414, 1.016, 0], [0.411, 0.06, 0.324], 0.026);
    const wells = new Hardware(root, 'Cabin');
    for (const s of [-1, 1]) {
      wells.rod(t.nickel, [-0.742, 1.003, s * 0.081], 0.067, 0.009);
      wells.rod(t.dark, [-0.742, 1.008, s * 0.081], 0.062, 0.004);
    }
    wells.flush();
  }
}

function cards(root: T.Group, t: Trim, ram: boolean) {
  const h = new Hardware(root, 'Cabin');
  // The impact deck contains the perforated inner door sheet but no
  // finish panel on the Silverado. Use the cabin-facing side of the sill.
  for (const sign of [-1, 1]) {
    const z = ram ? 0.831 : 0.814;
    if (!ram) {
      pad(root, 'Door liner', t.hide, [-0.797, 0.938, 0.84 * sign], [1.017, 0.692, 0.077], 0.037);
      pad(
        root,
        'Padded armrest',
        t.dash,
        [-0.663, 1.058, 0.799 * sign],
        [0.61, 0.109, 0.086],
        0.036,
      );
      h.box(t.dark, [-0.688, 1.106, 0.781 * sign], [0.292, 0.02, 0.045]);
    }
    h.box(t.hide, [-0.685, 1.216, z * sign], [0.743, 0.14, 0.042]);
    h.box(t.graphite, [-0.928, 1.217, (z - 0.024) * sign], [0.193, 0.066, 0.018]);
    h.box(
      t.nickel,
      [-0.932, 1.222, (z - 0.036) * sign],
      [0.148, 0.022, 0.02],
      [0, sign * 0.082, 0],
    );
    h.box(t.accent, [-0.646, 1.164, (z - 0.022) * sign], [0.584, 0.0024, 0.003]);
    h.box(t.dark, [-1.158, 1.345, 0.843 * sign], [0.155, 0.204, 0.036], [-0.267 * sign, 0, -0.09]);
    for (let i = 0; i < 4; i++)
      h.box(t.graphite, [-0.797 + 0.037 * i, 1.116, 0.783 * sign], [0.029, 0.011, 0.026]);
  }
  // Driver footwell and transmission cover conceal the untrimmed floor.
  h.box(t.carpet, [-0.993, 0.774, 0], [0.377, 0.286, 1.54]);
  h.box(t.carpet, [-0.747, 0.745, 0], [0.696, 0.281, 0.363]);
  if (!ram) pad(root, 'Cowl seal', t.dark, [-1.444, 1.262, 0], [0.301, 0.088, 1.52], 0.041);
  else {
    pad(root, 'Upper storage tray', t.dash, [-1.135, 1.374, 0], [0.227, 0.076, 0.403], 0.037);
    h.box(t.dark, [-1.123, 1.411, 0], [0.174, 0.009, 0.333]);
  }
  h.flush();
}

export function dressTruckCabin(body: T.Group, c: Car) {
  if (!Object.hasOwn(trucks, c.model) || body.getObjectByName('Pickup controls')) return;
  const cab = trucks[c.model];
  const wheel = body.getObjectByName('steering_wheel');
  if (
    !(wheel instanceof T.Mesh) ||
    !body.getObjectByName(cab.pad) ||
    !body.getObjectByName(cab.seat)
  )
    return;
  const bounds = new T.Box3().setFromBufferAttribute(wheel.geometry.attributes.position);
  if (
    Math.abs(bounds.min.z - (cab.wheel[0][2] - cab.rim)) > 0.004 ||
    Math.abs(bounds.max.z - (cab.wheel[0][2] + cab.rim)) > 0.004
  )
    return;
  const ram = c.model === 'ram150018';
  const root = mount(body, 'Pickup controls', [[0, 0, 0], 0]);
  const t = palette(c);
  pod(root, c, t, cab, ram);
  steering(root, t, cab, ram);
  stack(root, t, cab, ram);
  fascia(root, t, cab, ram);
  cards(root, t, ram);
}
