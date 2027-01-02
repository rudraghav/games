import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import type { Car } from './model';

type Vec = [number, number, number];

function mount(parent: T.Group, name: string, position: Vec, rake = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(...position);
  g.rotation.z = rake;
  parent.add(g);
  return g;
}

function part(
  g: T.Group,
  name: string,
  geometry: T.BufferGeometry,
  mat: T.Material,
  position: Vec,
) {
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = name;
  mesh.userData.tab = 'Cabin';
  mesh.position.set(...position);
  g.add(mesh);
  return mesh;
}

function shell(
  g: T.Group,
  name: string,
  mat: T.Material,
  position: Vec,
  size: Vec,
  fillet: number,
) {
  return part(g, name, new RoundedBoxGeometry(...size, 2, fillet), mat, position);
}

function paint(color: string, metalness = 0.08, roughness = 0.47) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}

function finishes(c: Car) {
  return {
    dash: paint(c.dash),
    leather: paint(c.leather),
    steering: paint(c.steering),
    steel: paint('#b7c1c9', 0.76, 0.28),
    pearl: paint('#d3d6d5', 0.37, 0.25),
    rubber: paint('#101318'),
    vents: paint('#32383e', 0.17),
    piano: paint('#090e15', 0.19, 0.17),
    lens: paint(c.gauge.face, 0.11, 0.31),
    blue: paint('#1468b4', 0.48, 0.23),
    lamp: new T.MeshBasicMaterial({ color: c.ambient }),
    hazard: new T.MeshBasicMaterial({ color: '#e94f38' }),
    marks: new T.MeshBasicMaterial({ color: c.gauge.marks }),
  };
}
type Finish = ReturnType<typeof finishes>;

// Flat lit markings in millimetres, batched into a single geometry per
// display. Positive horizontal distances point to the driver's right.
class Display {
  private points: number[] = [];
  private colors: number[] = [];
  private depth = 0;
  line(color: string, x: number, y: number, u: number, v: number, width: number) {
    const d = Math.hypot(u - x, v - y);
    if (d === 0) return;
    const dx = ((y - v) * width) / (2 * d),
      dy = ((u - x) * width) / (2 * d);
    const ink = new T.Color(color);
    for (const [a, b] of [
      [x - dx, y - dy],
      [u - dx, v - dy],
      [u + dx, v + dy],
      [x - dx, y - dy],
      [u + dx, v + dy],
      [x + dx, y + dy],
    ]) {
      this.points.push(this.depth, b * 0.001, -a * 0.001);
      this.colors.push(ink.r, ink.g, ink.b);
    }
  }
  layer() {
    this.depth += 0.00018;
  }
  number(color: string, x: number, y: number, size: number, value: string) {
    for (const ch of value) {
      if (ch === ':') {
        for (const side of [-1, 1])
          this.line(
            color,
            x,
            y + side * 0.21 * size,
            x + 0.09 * size,
            y + side * 0.21 * size,
            0.1 * size,
          );
        x += 0.39 * size;
        continue;
      }
      const bits = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111][Number(ch)];
      const ends = [
        [0, 1, 0.55, 1],
        [0.55, 1, 0.55, 0.5],
        [0.55, 0.5, 0.55, 0],
        [0, 0, 0.55, 0],
        [0, 0, 0, 0.5],
        [0, 0.5, 0, 1],
        [0, 0.5, 0.55, 0.5],
      ];
      ends.forEach(([a, b, c, d], i) => {
        if (bits & (1 << i))
          this.line(
            color,
            x + a * size,
            y + (b - 0.5) * size,
            x + c * size,
            y + (d - 0.5) * size,
            0.093 * size,
          );
      });
      x += 0.87 * size;
    }
  }
  finish(root: T.Group, name: string, x: number) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.computeVertexNormals();
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    part(root, name, g, new T.MeshBasicMaterial({ vertexColors: true }), [x, 0, 0]);
    return g;
  }

  // Reserve space for the widest three-digit reading. Reuse the same
  // attributes as the slider moves, keeping the fixed legends in the batch.
  speedDigits(color: string) {
    const start = this.points.length;
    this.number(color, -151, 5, 30, '888');
    const end = this.points.length;
    return (geometry: T.BufferGeometry, value: number | null) => {
      const digits = String(Math.round(T.MathUtils.clamp(value ?? 0, 0, 300)));
      const height = digits.length === 3 ? 30 : 41;
      const x = digits.length === 1 ? -112 : digits.length === 2 ? -149 : -151;
      this.points.length = this.colors.length = start;
      this.number(color, x, 5, height, digits);
      const p = geometry.getAttribute('position') as T.BufferAttribute;
      p.array.set(this.points.slice(start), start);
      p.array.fill(0, this.points.length, end);
      p.needsUpdate = true;
      geometry.boundingSphere = null;
    };
  }
}

function instruments(body: T.Group, c: Car, t: Finish) {
  // The original transverse shelf is 1.01–1.03 m high. Tuck the
  // binnacle into its return, clear of the windscreen and steering rim.
  const g = mount(body, 'Prius instrument pod', [-0.91, 1.065, 0], 0.115);
  shell(g, 'Meter hood', t.dash, [-0.049, -0.005, 0], [0.144, 0.137, 0.517], 0.042);
  shell(g, 'Instrument recess', t.rubber, [0.015, 0.001, 0], [0.029, 0.098, 0.465], 0.014);
  shell(g, 'Digital meter', t.lens, [0.028, 0, 0], [0.009, 0.083, 0.449], 0.004);
  shell(g, 'Meter brow', t.piano, [0.029, 0.046, 0], [0.042, 0.009, 0.464], 0.004);
  const d = new Display();
  const { marks, needle } = c.gauge;
  const blue = '#68c5ea',
    green = '#77d8b5',
    dim = '#415765';
  // The digital pod always keeps the factory speed readout on its left.
  // km/h, aligned with the bottom edge of the speed numerals.
  for (const [x, y, u, v] of [
    [-76, -14, -76, -2],
    [-76, -10, -70, -5],
    [-74, -8, -69, -14],
    [-66, -14, -66, -6],
    [-66, -6, -56, -6],
    [-61, -6, -61, -14],
    [-56, -6, -56, -14],
    [-53, -15, -48, -2],
    [-45, -14, -45, -2],
    [-45, -6, -39, -6],
    [-39, -6, -39, -14],
  ])
    d.line(marks, x, y, u, v, 1.5);
  // Park indicator and segmented fuel bar, with an illuminated reserve mark.
  d.line(blue, -174, -4, -174, 19, 3);
  d.line(blue, -174, 18, -161, 18, 3);
  d.line(blue, -161, 18, -161, 7, 3);
  d.line(blue, -161, 7, -174, 7, 3);
  for (let i = 0; i < 12; i++)
    d.line(i === 0 ? needle : i < 9 ? marks : dim, -150 + i * 9, -29, -144 + i * 9, -29, 5);
  d.line(marks, -168, -32, -168, -22, 2);
  d.line(marks, -159, -32, -159, -22, 2);
  for (const y of [-22, -28]) d.line(marks, -168, y, -159, y, 2);
  d.line(marks, -160, -24, -154, -27, 2);
  d.line(marks, -154, -27, -154, -32, 2);
  d.line(dim, -17, -31, -17, 31, 1);
  d.number(marks, 16, 21, 13, '12:00');
  d.number(marks, 156, 21, 13, '21');
  const style = c.gauge.style;
  // Adapt the selected face to the wide right-hand hybrid monitor. The
  // clock, temperature, gear, fuel and speed occupy separate fixed zones.
  if (style === 'Touring') {
    for (let i = 0; i < 23; i++) {
      const x = 14 + i * 7;
      d.line(i < 5 ? blue : i < 15 ? green : dim, x, -11, x + 3, -2, 4);
    }
    d.layer();
    d.line(needle, 60, -16, 60, 3, 2.7);
  } else if (style === 'Seven segment' || style === 'Drum') {
    if (style === 'Drum') for (const x of [50, 71, 92, 113, 134]) d.line(dim, x, -20, x, 7, 17);
    d.layer();
    if (style === 'Drum') d.number(marks, 45, -6, 24, '00000');
    else {
      // State of charge in the same seven-segment script as the speed.
      d.number(marks, 60, -6, 23, '72');
      d.line(needle, 104, -15, 118, 4, 2.3);
      d.line(marks, 104, 3, 104, 0, 4);
      d.line(marks, 118, -15, 118, -12, 4);
    }
  } else if (style === 'Heritage' || style === 'Orbit' || style === 'Dual scale') {
    const rings = style === 'Dual scale' ? [56, 142] : [98];
    for (const center of rings) {
      const radius = rings.length === 2 ? 35 : 72;
      for (let i = -14; i <= 14; i++) {
        const a = (i * Math.PI) / 31,
          u = Math.sin(a),
          v = Math.cos(a);
        const x = center + radius * u,
          y = 26 * v - 20;
        const major = i % 4 === 0;
        d.line(
          i > 10 ? needle : marks,
          x,
          y,
          x - u * (major ? 6 : 2),
          y - v * (major ? 7 : 3),
          major ? 2.4 : 1.4,
        );
        if (style === 'Orbit') d.line(blue, x - u * 10, y - 10 * v, x - u * 15, y - 16 * v, 3);
      }
      d.layer();
      d.line(needle, center, -19, center + (center > 100 ? 0.49 : -0.35) * radius, -2, 3);
    }
  } else {
    const rally = style === 'Rally',
      shift = style === 'Shift lights';
    for (let i = 0; i < 21; i++) {
      const x = 14 + i * 8,
        ink = i >= 16 ? needle : marks;
      if (style === 'Ribbon') d.line(i < 12 ? marks : dim, x, -11, x + 6, -11, 9);
      else if (shift) d.line(i < 7 ? green : ink, x, -9, x, -5, 6);
      else d.line(ink, x, -17, x, rally ? (i % 5 === 0 ? 4 : -9) : -12 + 0.93 * i, rally ? 2 : 5);
    }
    d.layer();
    if (!shift) d.line(needle, 85, -19, 85, 4, 3.6);
  }
  d.line(dim, 12, -21, 178, -21, 1);
  for (const x of [12, 50, 137, 178]) d.line(marks, x, -26, x, -20, 1.3);
  const update = d.speedDigits(marks);
  const geometry = d.finish(g, 'Hybrid speed and fuel', 0.033);
  g.userData.previewSpeed = (value: number | null) => update(geometry, value);
  g.userData.previewSpeed(null);
}

function vent(m: Hardware, t: Finish, z: number, y: number, width: number) {
  m.box(t.steel, [0.002, y, z], [0.021, 0.061, width]);
  m.box(t.rubber, [0.007, y, z], [0.016, 0.055, width - 0.006]);
  for (const i of [-2, -1, 0, 1, 2])
    m.box(t.vents, [0.017, y + i * 0.009, z], [0.008, 0.003, width - 0.014], [0, 0, -0.27]);
  m.box(t.steel, [0.023, y, z], [0.007, 0.007, 0.023]);
}

function stack(body: T.Group, c: Car, t: Finish) {
  // The interior shell includes the glovebox and top of the fascia. The
  // broad glass screen occupies the vacant area above the tunnel.
  const g = mount(body, 'Prius centre stack', [-0.792, 0.846, 0], 0.225);
  const m = new Hardware(g, 'Cabin');
  shell(g, 'Stack return', t.dash, [-0.065, -0.012, 0], [0.142, 0.372, 0.364], 0.037);
  shell(g, 'Piano bezel', t.piano, [0.007, -0.018, 0], [0.035, 0.254, 0.312], 0.016);
  shell(g, 'Screen glass', t.lens, [0.024, 0.009, 0], [0.005, 0.129, 0.211], 0.002);
  for (const s of [-1, 1]) {
    vent(m, t, 0.083 * s, 0.143, 0.126);
    const z = 0.131 * s;
    m.rod(t.steel, [0.028, -0.041, z], 0.016, 0.012, 'x');
    m.rod(t.rubber, [0.035, -0.041, z], 0.013, 0.009, 'x');
    m.box(t.marks, [0.04, -0.032, z], [0.001, 0.005, 0.0016]);
    for (let i = 0; i < 4; i++) {
      m.box(t.vents, [0.027, 0.068 - i * 0.024, z], [0.006, 0.02, 0.033]);
      m.box(t.marks, [0.031, 0.068 - i * 0.024, z], [0.001, 0.0016, 0.013 - i * 0.0014]);
    }
    m.box(t.hazard, [0.022, 0.145, 0.005 * s], [0.002, 0.019, 0.002], [-0.53 * s, 0, 0]);
    m.box(t.steel, [0.02, -0.01, 0.155 * s], [0.004, 0.218, 0.005]);
  }
  m.box(t.hazard, [0.022, 0.137, 0], [0.002, 0.002, 0.02]);
  const d = new Display();
  const { marks, needle } = c.gauge;
  // Schematic navigation view with a route, heading marker and clock.
  const road = '#46596b';
  for (let i = -2; i <= 2; i++) {
    d.line(road, -90, 2 + 15 * i, 49, 9 + 15 * i, 1.8);
    d.line(road, -40 + 24 * i, -42, -10 + 24 * i, 56, 1.8);
  }
  d.layer();
  d.line('#7cd4df', -50, -37, -26, 9, 4);
  d.line('#7cd4df', -27, 8, 24, 11, 4);
  d.line('#7cd4df', 23, 10, 11, 51, 4);
  d.layer();
  d.line(needle, -50, -24, -42, -12, 4);
  d.line(needle, -42, -12, -37, -26, 4);
  d.line(marks, 54, -42, 54, 55, 1);
  d.number(marks, 62, 43, 8, '12:00');
  for (let i = 0; i < 4; i++) d.line(i === 1 ? needle : road, 63, 18 - 14 * i, 92, 18 - 14 * i, 5);
  d.line(road, -125, -69, 125, -69, 1.3);
  d.number(marks, -99, -99, 14, '21');
  d.number(marks, 78, -99, 14, '22');
  for (let i = 0; i < 9; i++)
    d.line(i < 5 ? '#68c5ea' : road, -33 + 8 * i, -104, -33 + 8 * i, -98 + i, 5);
  d.finish(g, 'Navigation and climate', 0.027);
  shell(g, 'Selector bridge', t.pearl, [-0.028, -0.199, 0], [0.16, 0.123, 0.273], 0.039);
  m.rod(t.rubber, [0.052, -0.194, 0.04], 0.035, 0.013, 'x');
  m.rod(t.steel, [0.081, -0.187, 0.04], 0.011, 0.066, 'x');
  shell(g, 'Hybrid selector', t.blue, [0.118, -0.18, 0.04], [0.043, 0.049, 0.059], 0.017);
  m.box(t.steel, [0.14, -0.178, 0.04], [0.002, 0.004, 0.029]);
  for (let i = 0; i < 3; i++)
    m.box(t.rubber, [0.052, -0.172 - i * 0.023, -0.055], [0.009, 0.019, 0.05]);
  m.box(t.lamp, [0.057, -0.172, -0.055], [0.002, 0.003, 0.027]);
  m.flush();
}

function steering(body: T.Group, t: Finish) {
  // Fit to the existing 361 mm rim. The hub projects 26 mm ahead of
  // its plane and both switch shelves are 13 mm proud of the spokes.
  const g = mount(body, 'Prius wheel inserts', [-0.662, 0.972, 0.3605], 0.263);
  const m = new Hardware(g, 'Cabin');
  shell(g, 'Horn pad', t.steering, [0.021, -0.007, 0], [0.035, 0.142, 0.161], 0.017);
  for (const s of [-1, 1]) {
    const z = s * 0.114;
    m.box(t.steel, [0.013, 0, z], [0.016, 0.063, 0.077]);
    m.box(t.rubber, [0.02, 0, z], [0.007, 0.056, 0.069]);
    m.rod(t.vents, [0.024, 0, z], 0.021, 0.007, 'x');
    m.rod(t.rubber, [0.028, 0, z], 0.012, 0.006, 'x');
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      m.box(
        t.marks,
        [0.028, 0.016 * Math.cos(a), z + 0.016 * Math.sin(a)],
        [0.001, 0.0018, 0.006],
        [a, 0, 0],
      );
    }
    m.box(t.pearl, [0.027, -0.097, s * 0.052], [0.017, 0.118, 0.019], [s * 0.38, 0, 0]);
  }
  m.box(t.pearl, [0.03, -0.146, 0], [0.015, 0.021, 0.078]);
  const bead = part(
    g,
    'Horn bezel',
    new T.TorusGeometry(0.019, 0.002, 8, 48).rotateY(Math.PI / 2),
    t.steel,
    [0.04, 0, 0],
  );
  bead.scale.z = 1.45;
  m.rod(t.rubber, [0.04, 0, 0], 0.016, 0.006, 'x');
  for (const i of [-1, 0, 1])
    m.box(t.steel, [0.044, 0, i * 0.006], [0.002, 0.014, 0.002], [0.28, 0, 0]);
  m.flush();
}

export function dressPriusDash(body: T.Group, c: Car) {
  if (c.model !== 'fuelprius' || body.getObjectByName('Prius cockpit')) return;
  const wheel = body.getObjectByName('steering_33');
  if (
    !(wheel instanceof T.Mesh) ||
    !body.getObjectByName('dash_32') ||
    !body.getObjectByName('interior_30')
  )
    return;
  const b = new T.Box3().setFromBufferAttribute(wheel.geometry.attributes.position);
  if (
    b.min.distanceTo(new T.Vector3(-0.726, 0.798, 0.18)) > 0.005 ||
    b.max.distanceTo(new T.Vector3(-0.598, 1.146, 0.541)) > 0.005
  )
    return;
  const root = mount(body, 'Prius cockpit', [0, 0, 0]);
  const t = finishes(c);
  instruments(root, c, t);
  stack(root, c, t);
  steering(root, t);
  for (const s of [-1, 1]) {
    const g = mount(root, 'Side outlet', [-0.679, 0.943, s * 0.609], 0.26);
    g.rotation.y = s * 0.49;
    shell(g, 'Vent mount', t.leather, [-0.053, 0, 0], [0.121, 0.113, 0.155], 0.024);
    const m = new Hardware(g, 'Cabin');
    vent(m, t, 0, 0, 0.119);
    m.flush();
  }
}
