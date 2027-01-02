import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import { instrument, auxiliaryInstrument } from './Instrument';
import { hasEngineeringPanels, type Car } from './model';

type Point = [number, number, number];
type Mat = T.MeshStandardMaterial;
// Each plane is positioned in the decoded body frame, before ride height.
// A positive angle leans the top of the face towards the windscreen.
type Mount = [Point, number];
type Layout = {
  cluster: Mount;
  stack: Mount;
  vent: Mount;
  wheel: Mount;
  spoke: [number, number];
  span: [number, number];
};
const mounts: Partial<Record<string, Layout>> = {
  toyaris10: {
    cluster: [[-0.835, 0.999, 0], 0.22],
    stack: [[-0.607, 0.782, 0], 0.36],
    vent: [[-0.738, 0.886, 0.594], 0.17],
    wheel: [[-0.476, 0.898, 0.313], 0.37],
    spoke: [-0.02, 0.006],
    span: [0.128, 0.498],
  },
  toycamry12: {
    cluster: [[-0.695, 0.939, 0.362], 0.17],
    stack: [[-0.65, 0.791, 0], 0.22],
    vent: [[-0.726, 0.872, 0.63], 0.17],
    wheel: [[-0.426, 0.924, 0.362], 0.29],
    spoke: [-0.034, -0.009],
    span: [0.17, 0.554],
  },
  nisrogue20: {
    cluster: [[-0.642, 1.093, 0.354], 0.25],
    stack: [[-0.588, 0.932, 0], 0.41],
    vent: [[-0.602, 1.036, 0.617], 0.29],
    wheel: [[-0.443, 1.064, 0.354], 0.5],
    spoke: [-0.01, 0.012],
    span: [0.168, 0.54],
  },
};
function paint(color: string, metalness = 0.07, roughness = 0.48, light = 0) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: color,
    emissiveIntensity: light,
  });
}
function place(parent: T.Group, name: string, p: Point, tilt = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(...p);
  g.rotation.z = tilt;
  parent.add(g);
  return g;
}
function piece(parent: T.Group, name: string, g: T.BufferGeometry, mat: Mat, p: Point) {
  const m = new T.Mesh(g, mat);
  m.name = name;
  m.userData.tab = 'Cabin';
  m.position.set(...p);
  parent.add(m);
  return m;
}
function shell(parent: T.Group, name: string, mat: Mat, p: Point, size: Point, r: number) {
  return piece(parent, name, new RoundedBoxGeometry(...size, 3, r), mat, p);
}
function ring(parent: T.Group, mat: Mat, p: Point, r: number, bore: number) {
  return piece(
    parent,
    'Polished bead',
    new T.TorusGeometry(r, bore, 6, 44).rotateY(Math.PI / 2),
    mat,
    p,
  );
}
function tones(c: Car) {
  return {
    black: paint('#090c11', 0.1, 0.38),
    graphite: paint('#22262c', 0.15, 0.37),
    alloy: paint('#c6c9ca', 0.76, 0.26),
    satin: paint('#727a82', 0.55, 0.34),
    dash: paint(c.dash),
    trim: paint(c.leather),
    wheel: paint(c.steering, 0.12, 0.47),
    signal: paint(c.gauge.needle, 0.1, 0.42, c.lamps ? 1.1 : 0.39),
    ink: paint(c.gauge.marks, 0.1, 0.46, c.lamps ? 0.84 : 0.33),
    accent: paint(c.ambient, 0.13, 0.36, c.lamps ? 0.74 : 0.23),
    display: paint('#0a141d', 0.17, 0.21),
    lcd: paint('#89cbdf', 0.17, 0.39, c.lamps ? 1.1 : 0.58),
    red: paint('#de412b', 0.03, 0.53, 0.29),
  };
}
type Colors = ReturnType<typeof tones>;

function digits(m: Pick<Hardware, 'box'>, mat: Mat, p: Point, text: string, size: number) {
  let z = p[2];
  for (const digit of text) {
    if (digit === '.' || digit === ':') {
      m.box(
        mat,
        [p[0], p[1] - size * (digit === '.' ? 0.41 : 0.21), z],
        [0.001, size * 0.1, size * 0.1],
      );
      if (digit === ':') m.box(mat, [p[0], p[1] + size * 0.21, z], [0.001, size * 0.1, size * 0.1]);
      z -= size * 0.36;
      continue;
    }
    const mask = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111][Number(digit)];
    for (let i = 0; i < 7; i++) {
      if (!(mask & (1 << i))) continue;
      const y = [0.5, 0.25, -0.25, -0.5, -0.25, 0.25, 0][i];
      const v = [0, -0.277, -0.277, 0, 0.277, 0.277, 0][i];
      m.box(
        mat,
        [p[0], p[1] + size * y, z + size * v],
        [0.001, size * (v ? 0.42 : 0.079), size * (v ? 0.076 : 0.49)],
      );
    }
    z -= 0.846 * size;
  }
}

// An independent three-digit readout shares the physical scale's test
// speed. One instanced batch keeps material and geometry fixed on scrubs.
function readout(parent: T.Group, mat: Mat, anchor: Point, size: number) {
  const meter = new T.InstancedMesh(new T.BoxGeometry(), mat, 21);
  meter.name = 'Speed readout';
  meter.userData.tab = 'Cabin';
  parent.add(meter);
  const transform = new T.Matrix4();
  const lines: Pick<Hardware, 'box'> = {
    box(_, point, dims) {
      transform.makeScale(...dims).setPosition(...point);
      meter.setMatrixAt(meter.count++, transform);
    },
  };
  const draw = (speed: number | null) => {
    const text = String(Math.round(T.MathUtils.clamp(speed ?? 0, 0, 300)));
    const h = text.length === 3 ? Math.min(0.014, size) : size;
    meter.count = 0;
    digits(lines, mat, [anchor[0], anchor[1], anchor[2] + (text.length - 1) * h * 0.423], text, h);
    meter.instanceMatrix.needsUpdate = true;
    meter.boundingSphere = null;
  };
  meter.userData.previewSpeed = draw;
  draw(null);
}

function binnacle(body: T.Group, c: Car, t: Colors, layout: Layout) {
  const panel = place(body, 'Instrument hood', ...layout.cluster);
  const twin = layout !== mounts.toyaris10;
  const w = twin ? 0.368 : 0.34,
    h = twin ? 0.177 : 0.133;
  shell(panel, 'Cluster surround', t.dash, [-0.081, 0, 0], [0.158, h + 0.024, w + 0.024], 0.048);
  shell(panel, 'Instrument recess', t.black, [-0.026, 0, 0], [0.071, h, w], 0.033);
  const m = new Hardware(panel, 'Cabin');
  // Keep the Yaris instruments together under its original central visor.
  // The Camry and Rogue clusters sit in the line of sight through the rim.
  const rogue = layout === mounts.nisrogue20;
  const offset = rogue ? 0.078 : 0.072,
    radius = rogue ? 0.054 : 0.059;
  const gauges = twin
    ? [
        [offset, radius, 0.09],
        [-offset, radius, 0],
      ]
    : [
        [0.051, 0.054, 0],
        [-0.067, 0.042, 0.09],
      ];
  for (const [z, r, f] of gauges) {
    m.rod(t.graphite, [0.009, 0, z], r + 0.006, 0.012, 'x');
    (f === 0 ? instrument : auxiliaryInstrument)(
      panel,
      [0.016, 0, z],
      r,
      0,
      f,
      c.gauge.needle,
      c.gauge,
    );
  }
  if (rogue) {
    // Vertical information screen between the T32 dials. A parked vehicle
    // glyph sits between the lane marks below the speed readout.
    m.box(t.graphite, [0.011, 0, 0], [0.008, 0.088, 0.047]);
    m.box(t.display, [0.015, 0, 0], [0.003, 0.084, 0.044]);
    readout(panel, t.ink, [0.017, 0.018, 0], 0.022);
    m.box(t.accent, [0.017, 0, 0], [0.001, 0.0013, 0.036]);
    m.box(t.satin, [0.017, -0.021, 0], [0.001, 0.014, 0.019]);
    m.box(t.black, [0.018, -0.018, 0], [0.001, 0.005, 0.015]);
    for (const s of [-1, 1]) {
      m.box(t.red, [0.018, -0.025, 0.006 * s], [0.001, 0.002, 0.005]);
      m.box(t.lcd, [0.017, -0.021, 0.014 * s], [0.001, 0.024, 0.0013], [-0.34 * s, 0, 0]);
      for (let i = 0; i < 8; i++)
        m.box(
          i < 5 ? t.ink : t.graphite,
          [0.012, -0.03 + i * 0.008, 0.154 * s],
          [0.004, 0.005, 0.009],
        );
    }
  } else if (twin) {
    m.box(t.display, [0.011, -0.002, 0], [0.008, 0.066, 0.038]);
    readout(panel, t.lcd, [0.016, 0.016, 0], 0.015);
    for (let i = 0; i < 6; i++)
      m.box(i < 4 ? t.ink : t.graphite, [0.017, -0.019, -0.012 + i * 0.005], [0.002, 0.006, 0.003]);
    for (const z of [-0.149, 0.149]) {
      m.rod(t.satin, [0.011, 0, z], 0.018, 0.007, 'x');
      m.rod(t.black, [0.014, 0, z], 0.016, 0.005, 'x');
      for (let i = -2; i <= 2; i++)
        m.box(
          t.ink,
          [0.017, 0.01 * Math.cos(i * 0.63), z + 0.01 * Math.sin(i * 0.63)],
          [0.001, 0.004, 0.0014],
          [i * 0.63, 0, 0],
        );
      m.box(t.signal, [0.018, 0.003, z - 0.002], [0.001, 0.016, 0.0017], [-0.47, 0, 0]);
    }
  } else {
    shell(panel, 'Pod side return', t.dash, [-0.123, -0.02, 0], [0.115, 0.125, 0.408], 0.037);
    m.box(t.display, [0.012, 0, -0.133], [0.009, 0.045, 0.039]);
    digits(m, t.lcd, [0.017, 0.008, -0.122], '12:00', 0.0074);
    for (let i = 0; i < 5; i++)
      m.box(i < 3 ? t.lcd : t.graphite, [0.017, -0.009, -0.122 - 0.005 * i], [0.001, 0.004, 0.003]);
    m.box(t.display, [0.012, 0, 0.135], [0.009, 0.044, 0.037]);
    readout(panel, t.lcd, [0.018, 0, 0.138], 0.018);
  }
  m.flush();
}

function louvres(m: Hardware, t: Colors, p: Point, w: number, h: number) {
  const [x, y, z] = p;
  m.box(t.satin, [x, y, z], [0.022, h + 0.006, w + 0.006]);
  m.box(t.black, [x + 0.003, y, z], [0.021, h, w]);
  for (let i = -2; i <= 2; i++) {
    m.box(t.graphite, [x + 0.015, y + h * i * 0.178, z], [0.01, 0.0036, w - 0.006], [0, 0, -0.26]);
    m.box(t.satin, [x + 0.02, y + h * i * 0.178 + 0.0008, z], [0.001, 0.001, w - 0.008]);
  }
  m.box(t.alloy, [x + 0.022, y, z + 0.006], [0.006, 0.009, 0.024]);
  m.box(t.black, [x + 0.025, y, z + 0.006], [0.002, 0.003, 0.017]);
}

function heater(m: Hardware, t: Colors, p: Point, r: number, angle: number, heat = false) {
  const [x, y, z] = p;
  m.rod(t.black, [x, y, z], r + 0.006, 0.01, 'x');
  m.rod(t.alloy, [x + 0.004, y, z], r, 0.014, 'x');
  m.rod(t.graphite, [x + 0.011, y, z], r - 0.003, 0.008, 'x');
  for (let i = -5; i <= 5; i++) {
    const a = 0.45 * i;
    m.box(
      heat ? (a < 0 ? t.lcd : t.red) : t.ink,
      [x + 0.006, y + (r + 0.003) * Math.cos(a), z - (r + 0.003) * Math.sin(a)],
      [0.001, 0.003, 0.0014],
      [-a, 0, 0],
    );
  }
  m.box(t.black, [x + 0.016, y, z], [0.01, r * 1.53, r * 0.45], [angle, 0, 0]);
  m.box(
    t.signal,
    [x + 0.022, y + 0.54 * r * Math.cos(angle), z + 0.54 * r * Math.sin(angle)],
    [0.002, 0.009, 0.0024],
    [angle, 0, 0],
  );
}

function consolePanel(body: T.Group, t: Colors, layout: Layout) {
  const root = place(body, 'Centre stack', ...layout.stack);
  const wide = layout !== mounts.toyaris10;
  const m = new Hardware(root, 'Cabin');
  const half = wide ? 0.162 : 0.158;
  shell(root, 'Stack surround', t.dash, [-0.107, -0.021, 0], [0.215, 0.425, 0.368], 0.047);
  shell(root, 'Stack fascia', t.graphite, [-0.024, -0.005, 0], [0.072, 0.364, 2 * half], 0.022);
  for (const s of [-1, 1]) {
    m.box(t.satin, [0.009, 0.008, s * (half - 0.006)], [0.015, 0.327, 0.013], [s * 0.025, 0, 0]);
    m.box(t.alloy, [0.016, 0.014, s * (half - 0.012)], [0.003, 0.31, 0.002], [s * 0.025, 0, 0]);
    louvres(m, t, [0.009, 0.135, 0.078 * s], 0.12, 0.057);
  }
  m.box(t.black, [0.015, 0.135, 0], [0.01, 0.048, 0.03]);
  for (const s of [-1, 1])
    m.box(t.red, [0.021, 0.136, 0.005 * s], [0.002, 0.019, 0.002], [s * -0.53, 0, 0]);
  m.box(t.red, [0.021, 0.128, 0], [0.002, 0.002, 0.02]);

  const radio = wide ? 0.017 : 0.02;
  shell(root, 'Stereo', t.black, [0.011, radio, 0], [0.019, 0.148, 0.273], 0.009);
  m.box(t.graphite, [0.021, radio + 0.057, 0], [0.002, 0.009, 0.211]);
  m.box(t.black, [0.023, radio + 0.057, 0], [0.003, 0.005, 0.199]);
  m.box(t.satin, [0.022, radio + 0.004, 0], [0.005, wide ? 0.097 : 0.069, 0.175]);
  m.box(t.display, [0.025, radio + 0.004, 0], [0.003, wide ? 0.093 : 0.065, 0.17]);
  const radioInk = wide ? t.lcd : t.accent;
  // FM indicator and the illuminated station scale.
  const letterY = radio + 0.012;
  for (const z of [0.073, 0.064, 0.055])
    m.box(radioInk, [0.027, letterY, z], [0.001, 0.009, 0.0014]);
  for (const h of [0, 0.004]) m.box(radioInk, [0.027, letterY + h, 0.07], [0.001, 0.0013, 0.005]);
  for (const s of [-1, 1])
    m.box(
      radioInk,
      [0.027, letterY + 0.002, 0.0595 + 0.002 * s],
      [0.001, 0.006, 0.0013],
      [s * 0.72, 0, 0],
    );
  digits(m, radioInk, [0.027, radio + 0.011, 0.036], '101.7', wide ? 0.023 : 0.018);
  for (let i = 0; i < 14; i++)
    m.box(
      i === 8 ? t.signal : t.satin,
      [0.027, radio - 0.016, 0.063 - 0.0098 * i],
      [0.001, i % 3 === 0 ? 0.008 : 0.004, 0.0015],
    );
  if (wide) {
    digits(m, t.lcd, [0.027, radio + 0.039, -0.047], '12:00', 0.006);
    for (let i = 0; i < 5; i++)
      m.box(
        i === 1 ? t.lcd : t.graphite,
        [0.027, radio - 0.034, 0.056 - 0.028 * i],
        [0.002, 0.008, 0.023],
      );
    for (let i = 0; i < 4; i++)
      m.box(
        t.lcd,
        [0.027, radio + 0.033 + 0.001 * i, 0.073 - 0.004 * i],
        [0.001, 0.003 + 0.002 * i, 0.002],
      );
  }
  for (const s of [-1, 1]) {
    const z = 0.111 * s;
    m.rod(t.satin, [0.024, radio - 0.039, z], 0.019, 0.015, 'x');
    m.rod(t.black, [0.033, radio - 0.039, z], 0.016, 0.008, 'x');
    m.box(t.ink, [0.037, radio - 0.028, z], [0.001, 0.005, 0.002]);
    for (let j = 0; j < 3; j++) {
      m.box(t.graphite, [0.023, radio + 0.032 - 0.019 * j, z], [0.006, 0.017, 0.037]);
      m.box(t.ink, [0.027, radio + 0.032 - 0.019 * j, z], [0.001, 0.0017, 0.009 + 0.003 * j]);
    }
  }
  for (let k = 0; k < 6; k++) {
    m.box(t.graphite, [0.023, radio - 0.058, 0.067 - 0.027 * k], [0.006, 0.014, 0.024]);
    digits(m, t.ink, [0.027, radio - 0.058, 0.067 - 0.027 * k], String(k + 1), 0.006);
  }
  if (wide) {
    shell(root, 'Dual zone climate', t.black, [0.012, -0.113, 0], [0.017, 0.084, 0.262], 0.008);
    for (const s of [-1, 1]) {
      heater(m, t, [0.023, -0.112, 0.099 * s], 0.025, -0.57, true);
      digits(m, t.lcd, [0.021, -0.096, 0.034 * s + 0.007], s === 1 ? '21' : '22', 0.014);
    }
    for (let i = -2; i <= 2; i++) {
      m.box(t.graphite, [0.022, -0.131, 0.024 * i], [0.008, 0.019, 0.021]);
      m.box(i === 1 ? t.accent : t.ink, [0.027, -0.131, 0.024 * i], [0.002, 0.002, 0.01]);
    }
  } else {
    for (const s of [-1, 1]) heater(m, t, [0.015, -0.092, 0.055 * s], 0.029, s * 0.76, s === 1);
    heater(m, t, [0.015, -0.153, 0], 0.026, 0.08);
    for (const s of [-1, 1]) {
      m.box(t.black, [0.015, -0.147, s * 0.069], [0.012, 0.018, 0.046]);
      m.box(t.ink, [0.022, -0.147, s * 0.069], [0.002, 0.002, 0.015]);
    }
  }
  m.flush();
}

function sideTrim(body: T.Group, t: Colors, layout: Layout) {
  const m = new Hardware(body, 'Cabin');
  const [[x, y, z], tilt] = layout.vent;
  for (const s of [-1, 1]) {
    const hood = place(body, 'Outboard register', [x, y, s * z], tilt);
    hood.rotation.y = s * 0.19;
    shell(hood, 'Vent plinth', t.dash, [-0.074, 0, 0], [0.16, 0.161, 0.197], 0.034);
    const side = new Hardware(hood, 'Cabin');
    if (layout !== mounts.toyaris10) louvres(side, t, [0.01, 0, 0], 0.131, 0.085);
    else {
      side.rod(t.black, [0.009, 0, 0], 0.056, 0.022, 'x');
      ring(hood, t.alloy, [0.018, 0, 0], 0.054, 0.0035);
      for (let i = -3; i <= 3; i++) {
        const z = 0.013 * i;
        side.box(
          t.graphite,
          [0.024, 0, z],
          [0.009, 2 * Math.sqrt(0.051 ** 2 - z * z), 0.004],
          [0, 0.16, 0],
        );
      }
      side.box(t.satin, [0.03, 0, 0], [0.011, 0.026, 0.009]);
    }
    side.flush();
  }
  // The engineering shells leave the lower bolsters and the end of the
  // dashboard open. Fit a dark return behind them rather than across the glass.
  if (layout === mounts.nisrogue20) {
    // The T32 has its own padded dash and glovebox. Close the column
    // opening behind the wheel and follow the passenger-side trim line.
    shell(body, 'Stack upper return', t.dash, [-0.77, 1.117, 0], [0.152, 0.09, 0.428], 0.025);
    shell(body, 'Column return', t.black, [-0.719, 0.915, 0.354], [0.123, 0.205, 0.27], 0.042);
    m.box(t.satin, [-0.594, 0.955, -0.369], [0.022, 0.012, 0.386]);
    m.box(t.accent, [-0.584, 0.949, -0.369], [0.004, 0.003, 0.371]);
    m.box(t.trim, [-0.63, 0.85, -0.381], [0.06, 0.071, 0.283], [0, 0, 0.47]);
    m.box(t.black, [-0.592, 0.859, -0.381], [0.017, 0.026, 0.119]);
    m.box(t.satin, [-0.583, 0.862, -0.381], [0.005, 0.006, 0.107]);
  } else if (layout === mounts.toycamry12) {
    shell(body, 'Driver bolster', t.dash, [-0.779, 0.734, 0.446], [0.212, 0.301, 0.539], 0.045);
    shell(body, 'Passenger bolster', t.trim, [-0.784, 0.74, -0.438], [0.207, 0.324, 0.545], 0.049);
    shell(body, 'Dash cap', t.dash, [-0.89, 0.928, 0.2], [0.279, 0.084, 0.952], 0.039);
    shell(body, 'Lower fascia', t.trim, [-0.754, 0.602, 0.014], [0.235, 0.223, 0.417], 0.038);
    shell(
      body,
      'Driver footwell return',
      t.black,
      [-0.835, 0.523, 0.541],
      [0.173, 0.342, 0.352],
      0.037,
    );
    m.box(t.graphite, [-0.649, 0.797, 0.318], [0.07, 0.134, 0.286]);
    m.box(t.satin, [-0.673, 0.81, -0.438], [0.017, 0.013, 0.495]);
    m.box(t.black, [-0.669, 0.796, -0.423], [0.012, 0.006, 0.453]);
    m.box(t.graphite, [-0.666, 0.759, -0.426], [0.014, 0.029, 0.095]);
    m.box(t.satin, [-0.657, 0.764, -0.426], [0.005, 0.005, 0.078]);
  } else {
    m.box(t.graphite, [-0.728, 0.861, 0.333], [0.039, 0.009, 0.319]);
    m.box(t.satin, [-0.706, 0.86, 0.333], [0.004, 0.004, 0.291]);
    m.box(t.satin, [-0.687, 0.841, -0.425], [0.012, 0.009, 0.434], [0, 0.035, 0]);
  }
  m.flush();
}

function steering(body: T.Group, t: Colors, layout: Layout) {
  // Retain the steering casting and seat the buttons against its spoke roots.
  const wheel = place(body, 'Steering inserts', ...layout.wheel);
  const m = new Hardware(wheel, 'Cabin');
  const [x, y] = layout.spoke;
  for (const s of [-1, 1]) {
    const z = 0.113 * s;
    m.box(t.wheel, [x - 0.02, y - 0.005, z], [0.054, 0.061, 0.09], [0.075 * s, 0, 0]);
    m.box(t.satin, [x + 0.006, y, z], [0.014, 0.049, 0.079], [0.075 * s, 0, 0]);
    m.box(t.black, [x + 0.01, y + 0.002, z], [0.012, 0.038, 0.068], [0.075 * s, 0, 0]);
    for (const j of [-1, 0, 1]) {
      const v = z + j * 0.021;
      m.box(t.graphite, [x + 0.016, y + 0.002, v], [0.004, 0.031, 0.018]);
      m.box(t.ink, [x + 0.018, y + 0.003, v], [0.001, 0.0014, 0.008]);
      if (j === 0)
        for (const line of [-0.004, 0.004])
          m.box(t.ink, [x + 0.018, y + 0.003 + line, v], [0.001, 0.0013, 0.008]);
      if (j === s) m.box(t.ink, [x + 0.018, y + 0.003, v], [0.001, 0.008, 0.0016]);
    }
    m.box(t.alloy, [x + 0.012, y - 0.02, z], [0.003, 0.002, 0.06], [0.075 * s, 0, 0]);
  }
  const rogue = layout === mounts.nisrogue20;
  if (rogue) {
    // The lower spoke splits around the horn and lands on the flat
    // portion of the rim. Keep the satin inlays inside the molded edges.
    for (const s of [-1, 1]) {
      m.box(t.satin, [-0.005, -0.066, 0.054 * s], [0.017, 0.117, 0.019], [0.509 * s, 0, 0]);
      m.box(t.alloy, [0.004, -0.066, 0.054 * s], [0.002, 0.113, 0.003], [0.509 * s, 0, 0]);
    }
  }
  const edge = layout === mounts.toycamry12 ? -0.005 : 0.003;
  m.box(t.satin, [edge, -0.098, 0], [0.016, 0.074, 0.053]);
  m.box(t.black, [edge + 0.007, -0.087, 0], [0.011, 0.054, 0.039]);
  m.box(t.alloy, [edge + 0.013, -0.109, 0], [0.002, 0.003, 0.028]);
  const pad = piece(wheel, 'Horn pad', new T.SphereGeometry(1, 40, 18), t.wheel, [0, 0, 0]);
  pad.scale.set(0.017, 0.064, 0.077);
  const centre = piece(
    wheel,
    'Horn centre',
    new T.SphereGeometry(1, 24, 12),
    t.black,
    [0.016, 0, 0],
  );
  centre.scale.set(0.003, rogue ? 0.024 : 0.017, rogue ? 0.024 : 0.026);
  const surround = ring(wheel, t.alloy, [0.017, 0, 0], rogue ? 0.024 : 0.017, 0.0015);
  if (!rogue) surround.scale.z = 1.51;
  for (const z of [-0.007, 0, 0.007])
    m.box(t.alloy, [0.0195, 0, z], [0.002, 0.014, 0.0027], [0.27, 0, 0]);
  m.flush();
}

export function dressSedanDash(body: T.Group, c: Car) {
  const layout = mounts[c.model];
  if (!hasEngineeringPanels(c.model) || !layout || !body.getObjectByName('dash_facade')) return;
  const steeringMesh = body.getObjectByName('steering_wheel');
  if (!(steeringMesh instanceof T.Mesh)) return;
  const bounds = new T.Box3().setFromBufferAttribute(steeringMesh.geometry.attributes.position);
  if (
    Math.abs(bounds.min.z - layout.span[0]) > 0.006 ||
    Math.abs(bounds.max.z - layout.span[1]) > 0.006
  )
    return;
  const t = tones(c);
  const cabin = place(body, 'Sedan controls', [0, 0, 0]);
  sideTrim(cabin, t, layout);
  binnacle(cabin, c, t, layout);
  consolePanel(cabin, t, layout);
  steering(cabin, t, layout);
}
